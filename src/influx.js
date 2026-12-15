// -----------------------------------------------------------------------------
// A minimal InfluxDB 2 client: the health check and one Flux query, over the
// HTTP API (`POST /api/v2/query`, CSV answer). No dependency: Node's fetch.
//
// Every failure becomes an InfluxError with a code the messages can explain
// (src/texts.js): unreachable, timeout, unauthorized, orgNotFound,
// bucketNotFound, notInflux, http. The token never appears in a message.
// -----------------------------------------------------------------------------

export const TIMEOUT_MS = 10_000;

export class InfluxError extends Error {
  /**
   * @param {string} code
   * @param {string} detail short technical detail (status, server message), no secret
   */
  constructor(code, detail = '') {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
    this.detail = detail;
  }
}

export class InfluxClient {
  /**
   * @param {object} options
   * @param {string} options.url base URL, e.g. http://192.168.1.50:8086
   * @param {string} options.token
   * @param {string} options.org
   * @param {typeof fetch} [options.fetch] test seam
   * @param {number} [options.timeoutMs]
   */
  constructor({ url, token, org, fetch: fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS }) {
    this.url = url;
    this.token = token;
    this.org = org;
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  /** `GET /health` (no token): the version of the server. */
  async health() {
    const response = await this.request('/health', { method: 'GET' });
    const body = await response.text();
    let json;
    try {
      json = JSON.parse(body);
    } catch {
      throw new InfluxError('notInflux', `HTTP ${response.status}`);
    }
    if (json?.name !== 'influxdb' && typeof json?.status !== 'string') {
      throw new InfluxError('notInflux', `HTTP ${response.status}`);
    }
    if (!response.ok || json.status !== 'pass') {
      throw new InfluxError('http', `health ${json.status ?? response.status}`);
    }
    return { version: typeof json.version === 'string' ? json.version.slice(0, 20) : '?' };
  }

  /**
   * Run a Flux query.
   * @param {string} flux
   * @returns {Promise<Array<Record<string, string>>>} the rows of every table
   */
  async query(flux) {
    const response = await this.request(`/api/v2/query?org=${encodeURIComponent(this.org)}`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${this.token}`,
        'Content-Type': 'application/vnd.flux',
        Accept: 'application/csv',
      },
      body: flux,
    });
    const body = await response.text();
    if (!response.ok) {
      throw errorOf(response.status, body);
    }
    return parseFluxCsv(body);
  }

  async request(path, init) {
    try {
      return await this.fetch(`${this.url}${path}`, {
        ...init,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        throw new InfluxError('timeout', `${this.timeoutMs / 1000} s`);
      }
      const cause = err?.cause?.code ?? err?.code ?? err?.message ?? 'error';
      throw new InfluxError('unreachable', String(cause).slice(0, 80));
    }
  }
}

/** The InfluxError of an HTTP error answer. */
export function errorOf(status, body) {
  let message;
  try {
    message = String(JSON.parse(body)?.message ?? '');
  } catch {
    message = ''; // not JSON
  }
  const detail = `HTTP ${status}${message ? ` ${message.slice(0, 120)}` : ''}`;
  if (status === 401 || status === 403) {
    return new InfluxError('unauthorized', detail);
  }
  // InfluxDB 2.x: an unknown organisation is a 400 "organization name ... not
  // found", an unknown (or unreadable) bucket a 404 "could not find bucket".
  if (/organization/i.test(message) && /not found/i.test(message)) {
    return new InfluxError('orgNotFound', detail);
  }
  if (/bucket/i.test(message) && /not found|could not find/i.test(message)) {
    return new InfluxError('bucketNotFound', detail);
  }
  if (!message) {
    // Not the JSON error of an InfluxDB: another web server answers there.
    return new InfluxError('notInflux', detail);
  }
  return new InfluxError('http', detail);
}

/**
 * Parse the CSV of a Flux answer: a header line, repeated when the columns
 * change (a new header is recognised by its "result" and "table" columns),
 * blank lines between tables (and between rows, as some boxes answer),
 * optional annotation lines starting with "#", RFC 4180 quoting.
 * @param {string} body
 * @returns {Array<Record<string, string>>}
 */
export function parseFluxCsv(body) {
  const rows = [];
  let header = null;
  for (const line of splitRecords(String(body ?? ''))) {
    if (line.every((field) => field.trim() === '') || line[0].startsWith('#')) {
      continue;
    }
    if (!header || (line.includes('result') && line.includes('table'))) {
      header = line;
      continue;
    }
    const row = {};
    header.forEach((name, index) => {
      if (name !== '') {
        row[name] = line[index] ?? '';
      }
    });
    rows.push(row);
  }
  return rows;
}

/** The records of a CSV text, each a list of fields (quotes handled). */
function splitRecords(text) {
  const records = [];
  let fields = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      fields.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      fields.push(field);
      records.push(fields);
      fields = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || fields.length > 0) {
    fields.push(field);
    records.push(fields);
  }
  return records;
}
