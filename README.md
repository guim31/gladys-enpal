# Enpal for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) integration that reads an
**Enpal** solar installation locally, from the InfluxDB 2 database of the
**Enpal Box**: solar production, home consumption, grid exchange, the battery
and the Enpal wallbox, with the cumulative indexes of energy tracking. No cloud,
no Enpal account.

> **Developed without the hardware: feedback welcome.** The data points come
> from the Home Assistant integration
> [derolli1976/enpal](https://github.com/derolli1976/enpal) and its real capture
> of an Enpal Box; the integration is tested against a real InfluxDB 2 filled
> with points in the Enpal format, not against a real box. Please open an
> [issue](https://github.com/guim31/gladys-enpal/issues) with what works and
> what does not.

This integration is not affiliated with Enpal B.V. or Enpal GmbH. Enpal is a
trademark of its owner.

## What it does

- **Installation**: solar production, home consumption, grid exchange (signed,
  import and export apart), today's solar production and home consumption,
  indexes of solar production, home consumption, grid import and export.
- **Battery** (when the box reports one): level, charge and discharge power,
  energy stored, charge and discharge indexes, temperature.
- **Enpal wallbox** (when the box reports one): charging power and energy
  charged, read only.
- A dashboard widget, scene triggers when the box stops or starts answering
  again, and a scene action that reads the box at once.

## Requirements

- Gladys Assistant 5.3.0 or later.
- An Enpal Box on the same network, with its InfluxDB on port 8086.
- The InfluxDB access token and organisation of the box: Enpal gives them on
  request (chatbot of the Enpal app). Organisation `enpal` and bucket `solar`
  are pre-filled. A read-only token is enough.

## Installation

In Gladys: **Integrations → Install from GitHub**, then enter
`https://github.com/guim31/gladys-enpal`. Fill in the configuration (address of
the box, token), press **Test the connection**, then add the devices from the
**Discovery** tab.

The full user documentation is in [`docs/en.md`](docs/en.md) (also in
[French](docs/fr.md), [German](docs/de.md) and [Spanish](docs/es.md)).

## Limits

- One Enpal Box per integration.
- The database of the box only holds numbers: no serial number, no status
  text, no wallbox control.
- Signs follow the Huawei convention relayed by Enpal (grid power positive when
  feeding the grid, battery power positive when charging): not verified on a
  real box.
- The data points can change with an Enpal firmware update.

## How it works

One Flux query per read (`POST /api/v2/query`): the last point of the series
the integration uses, over the last two hours. Only the values that change are
sent to Gladys, plus a reminder every 6 hours. The container reads the box at
the configured pace (15 s to 5 min); Gladys does not poll the devices. Nothing
but the equipment seen (battery, wallbox) is stored in `/data`.

## Development

```bash
npm ci
npm run format:check
npm run lint
npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

The tests run against the fake Gladys of the SDK and real InfluxDB answers
captured from an `influxdb:2` container (`test/fixtures/real/`). See
[`CLAUDE.md`](CLAUDE.md) for the project rules.

## Credits

- Data points, units and the real capture of an Enpal Box
  (`test/fixtures/real/enpal-box-last-values.csv`): the Home Assistant
  integration [derolli1976/enpal](https://github.com/derolli1976/enpal), MIT
  License, Copyright (c) 2025 derolli1976.
- Built from the official
  [JavaScript integration template](https://github.com/GladysAssistant/integration-template-js)
  of Gladys Assistant.

## License

[Apache-2.0](LICENSE).
