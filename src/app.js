// -----------------------------------------------------------------------------
// Registers every SDK handler on a GladysIntegration (or the SDK's fake
// Gladys) and returns the pieces, so index.js stays a few lines and the tests
// drive the very same wiring.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ACTION_KEYS, SCENE_ACTION_KEYS, readNow, testConnection } from './actions.js';
import { normalizeConfig } from './config.js';
import { EnpalHub } from './hub.js';
import { createPoller } from './poller.js';
import { Store } from './store.js';
import { STATUS } from './texts.js';
import { WIDGET_KEY, overviewContent } from './widgets.js';

const logger = createLogger({ name: 'enpal-app' });

/**
 * @param {object} gladys GladysIntegration instance
 * @param {object} [options] test seams: store, fetch, timers, now (timer), clock (data age), timeoutMs
 */
export function registerHandlers(gladys, options = {}) {
  const refreshWidget = () => gladys.requestWidgetRefresh(WIDGET_KEY);
  const hub = new EnpalHub({
    gladys,
    store: options.store ?? new Store(),
    fetch: options.fetch,
    timeoutMs: options.timeoutMs,
    onChange: refreshWidget,
    ...(options.clock ? { now: options.clock } : {}),
  });
  const poller = createPoller({
    gladys,
    hub,
    timers: options.timers ?? true,
    now: options.now,
    // A device just added: its tiles exist now, the open widgets re-pull.
    onDeviceRead: refreshWidget,
  });

  // Resolved once the first configuration is applied: a request arriving
  // during the first read waits for it instead of finding no box.
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  const whenReady =
    (fn) =>
    async (...args) => {
      await ready;
      return fn(...args);
    };

  gladys.on('connected', async () => {
    try {
      await hub.configure(normalizeConfig(await gladys.getConfig()));
      await poller.restart();
      refreshWidget();
    } catch (err) {
      logger.error('Initialization failed', err);
      await gladys.setConnectionStatus(false, STATUS.initFailed).catch(() => {});
    } finally {
      resolveReady();
    }
  });

  gladys.on('disconnected', () => {
    poller.stop();
  });

  gladys.onConfigUpdated(
    whenReady(async (newConfig) => {
      logger.info('Configuration updated');
      poller.stop();
      await hub.configure(normalizeConfig(newConfig));
      await poller.restart();
      refreshWidget();
    }),
  );

  gladys.onScanRequest(whenReady(() => hub.publishDevices()));

  // onPoll (fallback), onDeviceCreated, onDeviceUpdated.
  poller.register();
  gladys.onDeviceDeleted(async () => refreshWidget());

  gladys.onAction(
    ACTION_KEYS.TEST_CONNECTION,
    whenReady(() => testConnection(hub, { fetch: options.fetch })),
  );

  gladys.onSceneAction(
    SCENE_ACTION_KEYS.READ_NOW,
    whenReady(() => readNow(hub, poller)),
  );

  gladys.onWidgetGet(
    WIDGET_KEY,
    whenReady(async (request) => overviewContent(hub, request)),
  );

  return {
    hub,
    poller,
    ready,
    async stop() {
      poller.stop();
      hub.stop();
      await hub.store.flush?.();
    },
  };
}
