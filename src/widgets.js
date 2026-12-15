// -----------------------------------------------------------------------------
// The "Enpal overview" dashboard widget: solar, home, grid (and the battery
// level) as live tiles that follow the published states, plus what a device
// box cannot say in one line: today's energy balance, which way the battery
// goes, whether the wallbox charges, whether the box answers.
//
// Budget of the core: 8 components at most (6 tiles, 2 texts, 1 status).
// Here: 1 heading + 4 tiles + 1 status. Every optional block can be hidden in
// the widget settings (`hide`). The heading is the name given in Gladys.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { LANGUAGES, formatNumber, pick } from './i18n.js';
import { buildDevice } from './model.js';
import { WIDGET_TEXT as TEXT } from './texts.js';

export const WIDGET_KEY = 'energy_overview';
export const HIDE_OPTIONS = ['today', 'battery', 'wallbox'];

/**
 * The content of the widget.
 * @param {import('./hub.js').EnpalHub} hub
 * @param {{ language?: string, settings?: { hide?: string[] } }} request
 */
export function overviewContent(hub, { language = 'en', settings = {} } = {}) {
  const lang = LANGUAGES.includes(language) ? language : 'en';
  const hide = new Set(Array.isArray(settings?.hide) ? settings.hide : []);
  const installation = hub.target ? hub.createdDevice('installation') : null;
  if (!installation) {
    return {
      ttl_seconds: 300,
      components: [{ type: 'text', variant: 'body', text: TEXT.notReady }],
    };
  }
  const idOf = (type, key) =>
    `${buildDevice(hub.gladys, type, { deviceName: '', names: {} }).external_id}:${key}`;
  const components = [
    { type: 'text', variant: 'heading', text: truncate(installation.name ?? '', 40) },
  ];
  for (const [key, label] of [
    ['pv_power', TEXT.solar],
    ['house_power', TEXT.home],
    ['grid_power', TEXT.grid],
  ]) {
    components.push({ type: 'value', label, device_feature: idOf('installation', key) });
  }
  const battery = !hide.has('battery') && hub.equipment.battery && hub.createdDevice('battery');
  if (battery) {
    components.push({
      type: 'gauge',
      label: TEXT.battery,
      device_feature: idOf('battery', 'battery_level'),
    });
  }

  const v = hub.values;
  const kwh = (value) => `${formatNumber(value, lang, 1)} kWh`;
  const kw = (watts) => `${formatNumber(watts / 1000, lang, 1)} kW`;
  const items = [];
  if (!hide.has('today')) {
    for (const [name, label] of [
      ['pvToday', TEXT.producedToday],
      ['houseToday', TEXT.consumedToday],
      ['gridImportToday', TEXT.importedToday],
      ['gridExportToday', TEXT.exportedToday],
    ]) {
      if (v[name] !== undefined) {
        items.push({ label: pick(label, lang), value: kwh(v[name]) });
      }
    }
  }
  if (!hide.has('battery') && hub.equipment.battery && v.batteryPower !== undefined) {
    const power = v.batteryPower;
    items.push({
      label: pick(TEXT.battery, lang),
      value:
        power > 0
          ? TEXT.charging[lang](kw(power))
          : power < 0
            ? TEXT.discharging[lang](kw(-power))
            : pick(TEXT.idle, lang),
      color:
        power > 0 ? WIDGET_COLORS.SUCCESS : power < 0 ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
    });
  }
  if (!hide.has('wallbox') && hub.equipment.wallbox && v.wallboxPower !== undefined) {
    // Below 100 W, the wallbox only keeps itself awake.
    const charging = v.wallboxPower >= 100;
    items.push({
      label: pick(TEXT.wallbox, lang),
      value: charging ? TEXT.charging[lang](kw(v.wallboxPower)) : pick(TEXT.idle, lang),
      color: charging ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    });
  }
  if (hub.status.reachable === false) {
    items.push({
      label: pick(TEXT.link, lang),
      value: pick(TEXT.silent, lang),
      color: WIDGET_COLORS.DANGER,
    });
  }
  if (items.length > 0) {
    components.push({ type: 'status', items });
  }
  return { ttl_seconds: 60, components };
}

function truncate(text, max) {
  const value = String(text) || 'Enpal';
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}
