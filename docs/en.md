# Enpal

Reads an **Enpal** solar installation locally, from the **Enpal Box**: the box
keeps the values of the installation in an InfluxDB 2 database on your network,
and the integration reads it there. No cloud, no Enpal account: solar
production, home consumption, grid exchange, the battery and the Enpal wallbox
appear in Gladys as devices, with the cumulative indexes of energy tracking.

> **Developed without the hardware: feedback welcome.** The integration follows
> the data points of the Home Assistant integration
> [derolli1976/enpal](https://github.com/derolli1976/enpal) and its real
> capture of an Enpal Box, and is tested against a real InfluxDB 2 filled with
> points in the Enpal format, not against a real box. Please report what works
> and what does not in the
> [issues](https://github.com/guim31/gladys-enpal/issues), with the result of
> the **Test the connection** button.

This integration is not affiliated with Enpal B.V. or Enpal GmbH. Enpal is a
trademark of its owner.

## What it does

- **The installation**: solar production, home consumption, grid exchange
  (signed, then import and export apart), today's solar production and home
  consumption, the cumulative indexes (solar production, home consumption,
  grid import and export).
- **The battery**, when the box reports one: level, charge and discharge
  power, energy stored, cumulative charge and discharge, temperature.
- **The Enpal wallbox**, when the box reports one: charging power and energy
  charged, read only.
- A **dashboard widget**, two **scene triggers** (the box stops answering, the
  box answers again) and a **scene action** that reads the box at once.

## Requirements

- An Enpal Box on the same network as Gladys, with its InfluxDB (port 8086).
- Its InfluxDB **access token** and **organisation**.
- Gladys 5.3.0 or later.

### Get the InfluxDB token

Enpal gives the token on request: open a ticket with the **chatbot of the Enpal
app** and ask for the InfluxDB access token and the organisation of your box.
The organisation is usually `enpal` and the bucket `solar`: both are
pre-filled. A read-only token is enough; the integration never writes.

## Configuration

In Gladys, **Integrations → Enpal → Configuration**:

- **Address of the Enpal Box**: its IP address or host name (see your router).
  A URL such as `http://192.168.178.50:8086` is accepted too.
- **InfluxDB port**: 8086.
- **InfluxDB token**: the token given by Enpal (stored by Gladys as a secret).
- **Organisation** and **Bucket**: `enpal` and `solar` unless Enpal says
  otherwise.
- **Read every**: 15 seconds to 5 minutes (1 minute by default).
- **Language of the names**: the language of the device and feature names,
  fixed when you add a device.

Save, press **Test the connection**, then add the devices from the
**Discovery** tab.

## Devices

### The installation

Solar production, home consumption (computed from solar, grid and battery when
the box gives none) and grid exchange in W (import positive,
export negative), grid import and export apart, today's solar production and
home consumption in kWh, and the indexes in kWh: solar production, home
consumption, grid import, grid export.

### The battery

Offered once a read has seen the battery: level (%), charge power and discharge
power (W), energy stored (kWh), charge and discharge indexes (kWh),
temperature (°C).

### The wallbox

Offered once a read has seen the Enpal wallbox: charging power (kW) and energy
charged (kWh). Read only: the box does not keep the commands nor the status
text of the wallbox in its database.

## Energy tracking

Gladys computes the 30-minute consumption and its cost from the **home
consumption index**, and the production from the **solar production index**.
The grid and battery indexes have their own categories, so they are never
counted as consumers. An index is never published lower than before: a value
that drops for a moment does not count as energy.

## Actions

**Test the connection** checks the InfluxDB of the box, reads it once and says
what it found: the InfluxDB version, the number of values, solar, home and grid,
the battery and the wallbox. A failure is shown in red with its reason (box
unreachable, token refused, unknown organisation or bucket, no InfluxDB at this
port, no value in the last two hours).

## Dashboard widget

**Enpal overview**: the name of the installation, live tiles for solar, home,
grid and the battery level, then today's energy (produced, consumed, imported,
exported), which way the battery goes, whether the wallbox charges, and a red
line when the box no longer answers. The **Hide** setting removes today's
energy, the battery or the wallbox.

## Scene triggers

- **Enpal Box no longer answers**: two reads in a row failed after the box had
  answered. The variable **Reason** says why.
- **Enpal Box answers again**: the box answers after it was declared
  unreachable.

## Scene actions

**Read the Enpal Box now** reads the box at once and gives the next actions of
the scene the solar production, the home consumption, the grid exchange (W,
import positive) and the battery level (%). It fails when the box does not
answer.

## Refresh and data rules

- One Flux query per read: the last point of the series the integration uses,
  over the last two hours. The box writes every few seconds; a read every
  minute is light for it.
- Only the values that change are sent to Gladys, plus a reminder every 6
  hours.
- The devices are not polled by Gladys: the integration reads the box at the
  chosen pace.
- Signs follow the Huawei convention Enpal relays: the grid power is positive
  when the house feeds the grid, the battery power positive when it charges.

## Troubleshooting

- **Token refused**: check the token Enpal gave you, and that it reads the
  bucket.
- **Unknown organisation** or **bucket not found**: check them with Enpal
  (usually `enpal` and `solar`). A token without read access to the bucket
  gives the same message.
- **The box does not answer**: check its address (it may change if your router
  gives it another one) and that port 8086 is reachable from Gladys.
- **No Enpal value in the last two hours**: the box answers, but writes nothing
  in this bucket.
- **The box no longer writes its values**: its newest point is more than 15
  minutes old; the box answers but its data collection has stopped.
- For more detail, set `LOG_LEVEL=debug` on the integration and read its logs:
  the token never appears there.

## Limits

- One Enpal Box per integration.
- Values only: the database of the box holds numbers, no serial number nor
  status text; the wallbox cannot be controlled.
- The data points can change with an Enpal firmware update.
- Developed without the hardware: the meaning of the signs (grid, battery)
  follows the Huawei convention and the Home Assistant integration, not a test
  on a real box.
- Credits: data points and real capture from the Home Assistant integration
  [derolli1976/enpal](https://github.com/derolli1976/enpal) (MIT License).
