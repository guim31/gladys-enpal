// -----------------------------------------------------------------------------
// Every text the container produces, in the four languages of Gladys: device
// and feature names (fixed when the user adds a device, in the `language` of
// the configuration), the connection status, the configuration mistakes, the
// errors of the box, the "Test the connection" result, the widget.
// -----------------------------------------------------------------------------

import { localize } from './i18n.js';

export const DEVICE_NAMES = {
  installation: {
    en: 'Enpal installation',
    fr: 'Installation Enpal',
    de: 'Enpal-Anlage',
    es: 'Instalación Enpal',
  },
  battery: {
    en: 'Enpal battery',
    fr: 'Batterie Enpal',
    de: 'Enpal-Batterie',
    es: 'Batería Enpal',
  },
  wallbox: {
    en: 'Enpal wallbox',
    fr: 'Borne Enpal',
    de: 'Enpal-Wallbox',
    es: 'Wallbox Enpal',
  },
};

/** Feature names, by language then key (40 characters at most). */
export const NAMES = {
  en: {
    pv_power: 'Solar production',
    house_power: 'Home consumption',
    grid_power: 'Grid exchange',
    grid_import_power: 'Grid import',
    grid_export_power: 'Grid export',
    pv_today: 'Solar production today',
    house_today: 'Home consumption today',
    pv_index: 'Solar production index',
    house_index: 'Home consumption index',
    grid_import_index: 'Grid import index',
    grid_export_index: 'Grid export index',
    battery_level: 'Battery level',
    battery_charge_power: 'Battery charge power',
    battery_discharge_power: 'Battery discharge power',
    battery_energy_remaining: 'Energy stored',
    battery_charge_index: 'Battery charge index',
    battery_discharge_index: 'Battery discharge index',
    battery_temperature: 'Battery temperature',
    wallbox_power: 'Charging power',
    wallbox_energy: 'Energy charged',
  },
  fr: {
    pv_power: 'Production solaire',
    house_power: 'Consommation maison',
    grid_power: 'Échange réseau',
    grid_import_power: 'Import réseau',
    grid_export_power: 'Export réseau',
    pv_today: 'Production solaire du jour',
    house_today: 'Consommation du jour',
    pv_index: 'Index production solaire',
    house_index: 'Index consommation maison',
    grid_import_index: 'Index import réseau',
    grid_export_index: 'Index export réseau',
    battery_level: 'Charge de la batterie',
    battery_charge_power: 'Puissance de charge batterie',
    battery_discharge_power: 'Puissance de décharge batterie',
    battery_energy_remaining: 'Énergie stockée',
    battery_charge_index: 'Index charge batterie',
    battery_discharge_index: 'Index décharge batterie',
    battery_temperature: 'Température batterie',
    wallbox_power: 'Puissance de charge',
    wallbox_energy: 'Énergie chargée',
  },
  de: {
    pv_power: 'Solarerzeugung',
    house_power: 'Hausverbrauch',
    grid_power: 'Netzaustausch',
    grid_import_power: 'Netzbezug',
    grid_export_power: 'Netzeinspeisung',
    pv_today: 'Solarerzeugung heute',
    house_today: 'Hausverbrauch heute',
    pv_index: 'Zählerstand Solarerzeugung',
    house_index: 'Zählerstand Hausverbrauch',
    grid_import_index: 'Zählerstand Netzbezug',
    grid_export_index: 'Zählerstand Einspeisung',
    battery_level: 'Batterieladestand',
    battery_charge_power: 'Batterieladeleistung',
    battery_discharge_power: 'Batterieentladeleistung',
    battery_energy_remaining: 'Gespeicherte Energie',
    battery_charge_index: 'Zählerstand Batterieladung',
    battery_discharge_index: 'Zählerstand Batterieentladung',
    battery_temperature: 'Batterietemperatur',
    wallbox_power: 'Ladeleistung',
    wallbox_energy: 'Geladene Energie',
  },
  es: {
    pv_power: 'Producción solar',
    house_power: 'Consumo de la casa',
    grid_power: 'Intercambio con la red',
    grid_import_power: 'Importación de la red',
    grid_export_power: 'Exportación a la red',
    pv_today: 'Producción solar de hoy',
    house_today: 'Consumo de hoy',
    pv_index: 'Índice de producción solar',
    house_index: 'Índice de consumo de la casa',
    grid_import_index: 'Índice de importación',
    grid_export_index: 'Índice de exportación',
    battery_level: 'Carga de la batería',
    battery_charge_power: 'Potencia de carga de la batería',
    battery_discharge_power: 'Potencia de descarga de la batería',
    battery_energy_remaining: 'Energía almacenada',
    battery_charge_index: 'Índice de carga de la batería',
    battery_discharge_index: 'Índice de descarga de la batería',
    battery_temperature: 'Temperatura de la batería',
    wallbox_power: 'Potencia de carga',
    wallbox_energy: 'Energía cargada',
  },
};

/** Configuration mistakes. */
export const CONFIG_ERRORS = {
  noHost: {
    en: 'Enter the address of your Enpal Box.',
    fr: 'Saisissez l’adresse de votre Enpal Box.',
    de: 'Gib die Adresse deiner Enpal Box ein.',
    es: 'Introduzca la dirección de su Enpal Box.',
  },
  badHost: {
    en: ({ host }) => `“${host}” is not an address: enter an IP address or a host name.`,
    fr: ({ host }) =>
      `« ${host} » n’est pas une adresse : saisissez une adresse IP ou un nom d’hôte.`,
    de: ({ host }) => `„${host}“ ist keine Adresse: Gib eine IP-Adresse oder einen Hostnamen ein.`,
    es: ({ host }) =>
      `«${host}» no es una dirección: introduzca una dirección IP o un nombre de host.`,
  },
  badPort: {
    en: ({ port }) => `The port ${port} is not valid (1 to 65535, usually 8086).`,
    fr: ({ port }) => `Le port ${port} n’est pas valide (1 à 65535, en général 8086).`,
    de: ({ port }) => `Der Port ${port} ist ungültig (1 bis 65535, meist 8086).`,
    es: ({ port }) => `El puerto ${port} no es válido (1 a 65535, normalmente 8086).`,
  },
  noToken: {
    en: 'Enter the InfluxDB token of your box (Enpal gives it on request).',
    fr: 'Saisissez le jeton InfluxDB de votre box (Enpal le donne sur demande).',
    de: 'Gib das InfluxDB-Token deiner Box ein (Enpal gibt es auf Anfrage).',
    es: 'Introduzca el token InfluxDB de su box (Enpal lo da previa solicitud).',
  },
  badOrg: {
    en: 'The organisation may not contain quotes or backslashes.',
    fr: 'L’organisation ne peut pas contenir de guillemets ni de barres obliques inverses.',
    de: 'Die Organisation darf keine Anführungszeichen oder Backslashes enthalten.',
    es: 'La organización no puede contener comillas ni barras invertidas.',
  },
  badBucket: {
    en: 'The bucket may not contain quotes or backslashes.',
    fr: 'Le bucket ne peut pas contenir de guillemets ni de barres obliques inverses.',
    de: 'Der Bucket darf keine Anführungszeichen oder Backslashes enthalten.',
    es: 'El bucket no puede contener comillas ni barras invertidas.',
  },
};

/** What a failed read means, for the user. */
export const READ_ERRORS = {
  unreachable: {
    en: 'the box does not answer (check its address and the port)',
    fr: 'la box ne répond pas (vérifiez son adresse et le port)',
    de: 'die Box antwortet nicht (prüfe ihre Adresse und den Port)',
    es: 'la box no responde (compruebe su dirección y el puerto)',
  },
  timeout: {
    en: 'the box does not answer in time',
    fr: 'la box ne répond pas à temps',
    de: 'die Box antwortet nicht rechtzeitig',
    es: 'la box no responde a tiempo',
  },
  unauthorized: {
    en: 'token refused: check the token Enpal gave you',
    fr: 'jeton refusé : vérifiez le jeton donné par Enpal',
    de: 'Token abgelehnt: Prüfe das Token, das Enpal dir gegeben hat',
    es: 'token rechazado: compruebe el token que le dio Enpal',
  },
  orgNotFound: {
    en: 'unknown organisation (usually “enpal”)',
    fr: 'organisation inconnue (en général « enpal »)',
    de: 'unbekannte Organisation (meist „enpal“)',
    es: 'organización desconocida (normalmente «enpal»)',
  },
  bucketNotFound: {
    en: 'bucket not found, or not readable with this token (usually “solar”)',
    fr: 'bucket introuvable, ou illisible avec ce jeton (en général « solar »)',
    de: 'Bucket nicht gefunden oder mit diesem Token nicht lesbar (meist „solar“)',
    es: 'bucket no encontrado, o no legible con este token (normalmente «solar»)',
  },
  notInflux: {
    en: 'no InfluxDB at this address and port (usually port 8086)',
    fr: 'pas d’InfluxDB à cette adresse et ce port (en général le port 8086)',
    de: 'keine InfluxDB unter dieser Adresse und diesem Port (meist Port 8086)',
    es: 'no hay InfluxDB en esta dirección y puerto (normalmente el puerto 8086)',
  },
  http: {
    en: 'the InfluxDB of the box refused the query',
    fr: 'l’InfluxDB de la box a refusé la requête',
    de: 'die InfluxDB der Box hat die Abfrage abgelehnt',
    es: 'el InfluxDB de la box rechazó la consulta',
  },
  stale: {
    en: 'the box no longer writes its values',
    fr: 'la box n’écrit plus ses valeurs',
    de: 'die Box schreibt keine Werte mehr',
    es: 'la box ya no escribe sus valores',
  },
  noData: {
    en: 'no Enpal value in the last two hours',
    fr: 'aucune valeur Enpal ces deux dernières heures',
    de: 'keine Enpal-Werte in den letzten zwei Stunden',
    es: 'ningún valor Enpal en las dos últimas horas',
  },
};

/** The read error of an InfluxError (or any error), as a four-language text. */
export function readErrorText(err) {
  const text = READ_ERRORS[err?.code] ?? READ_ERRORS.http;
  const detail = err?.detail ? ` (${err.detail})` : '';
  return localize({
    en: `${text.en}${detail}`,
    fr: `${text.fr}${detail}`,
    de: `${text.de}${detail}`,
    es: `${text.es}${detail}`,
  });
}

/** The connection status shown in the Configuration screen. */
export const STATUS = {
  notConfigured: {
    en: 'Enter the address, the token and the organisation of your Enpal Box, then save.',
    fr: 'Saisissez l’adresse, le jeton et l’organisation de votre Enpal Box, puis enregistrez.',
    de: 'Gib die Adresse, das Token und die Organisation deiner Enpal Box ein und speichere.',
    es: 'Introduzca la dirección, el token y la organización de su Enpal Box y guarde.',
  },
  notAnswering: {
    en: (error) => `Enpal Box: ${error}.`,
    fr: (error) => `Enpal Box : ${error}.`,
    de: (error) => `Enpal Box: ${error}.`,
    es: (error) => `Enpal Box: ${error}.`,
  },
  answering: {
    en: (count) => `Enpal Box: connected, ${count} values read.`,
    fr: (count) => `Enpal Box : connectée, ${count} valeurs lues.`,
    de: (count) => `Enpal Box: verbunden, ${count} Werte gelesen.`,
    es: (count) => `Enpal Box: conectada, ${count} valores leídos.`,
  },
  initFailed: {
    en: 'The integration could not start: see its logs.',
    fr: 'L’intégration n’a pas pu démarrer : consultez ses journaux.',
    de: 'Die Integration konnte nicht starten: Sieh dir ihre Protokolle an.',
    es: 'La integración no pudo iniciarse: consulte sus registros.',
  },
};

/** The "Test the connection" button. */
export const ACTION_TEXT = {
  notConfigured: STATUS.notConfigured,
  failed: {
    en: (error) => `Connection failed: ${error}.`,
    fr: (error) => `Échec de la connexion : ${error}.`,
    de: (error) => `Verbindung fehlgeschlagen: ${error}.`,
    es: (error) => `Fallo de la conexión: ${error}.`,
  },
  connected: {
    en: (version, count) => `Connected to InfluxDB ${version}: ${count} Enpal values read.`,
    fr: (version, count) => `Connecté à InfluxDB ${version} : ${count} valeurs Enpal lues.`,
    de: (version, count) => `Mit InfluxDB ${version} verbunden: ${count} Enpal-Werte gelesen.`,
    es: (version, count) => `Conectado a InfluxDB ${version}: ${count} valores Enpal leídos.`,
  },
  power: {
    en: (pv, house, grid) => `Solar ${pv}, home ${house}, grid ${grid}.`,
    fr: (pv, house, grid) => `Solaire ${pv}, maison ${house}, réseau ${grid}.`,
    de: (pv, house, grid) => `Solar ${pv}, Haus ${house}, Netz ${grid}.`,
    es: (pv, house, grid) => `Solar ${pv}, casa ${house}, red ${grid}.`,
  },
  battery: {
    en: (level) => `Battery found (${level}).`,
    fr: (level) => `Batterie trouvée (${level}).`,
    de: (level) => `Batterie gefunden (${level}).`,
    es: (level) => `Batería encontrada (${level}).`,
  },
  wallbox: {
    en: 'Wallbox found.',
    fr: 'Borne de recharge trouvée.',
    de: 'Wallbox gefunden.',
    es: 'Wallbox encontrada.',
  },
};

/** The scene action "Read the installation now". */
export const SCENE_TEXT = {
  failed: {
    en: (error) => `Enpal Box not read: ${error}.`,
    fr: (error) => `Enpal Box non lue : ${error}.`,
    de: (error) => `Enpal Box nicht gelesen: ${error}.`,
    es: (error) => `Enpal Box no leída: ${error}.`,
  },
};

/** The widget. */
export const WIDGET_TEXT = {
  notReady: {
    en: 'No data yet: configure the integration, then add the installation from the Discovery tab.',
    fr: 'Pas encore de données : configurez l’intégration, puis ajoutez l’installation depuis l’onglet Découverte.',
    de: 'Noch keine Daten: Konfiguriere die Integration und füge die Anlage im Tab „Entdecken“ hinzu.',
    es: 'Aún no hay datos: configure la integración y añada la instalación desde la pestaña Descubrimiento.',
  },
  solar: { en: 'Solar', fr: 'Solaire', de: 'Solar', es: 'Solar' },
  home: { en: 'Home', fr: 'Maison', de: 'Haus', es: 'Casa' },
  grid: { en: 'Grid', fr: 'Réseau', de: 'Netz', es: 'Red' },
  battery: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
  wallbox: { en: 'Wallbox', fr: 'Borne', de: 'Wallbox', es: 'Wallbox' },
  producedToday: {
    en: 'Produced today',
    fr: 'Produit aujourd’hui',
    de: 'Heute erzeugt',
    es: 'Producido hoy',
  },
  consumedToday: {
    en: 'Consumed today',
    fr: 'Consommé aujourd’hui',
    de: 'Heute verbraucht',
    es: 'Consumido hoy',
  },
  importedToday: {
    en: 'Imported today',
    fr: 'Importé aujourd’hui',
    de: 'Heute bezogen',
    es: 'Importado hoy',
  },
  exportedToday: {
    en: 'Exported today',
    fr: 'Exporté aujourd’hui',
    de: 'Heute eingespeist',
    es: 'Exportado hoy',
  },
  charging: {
    en: (kw) => `Charging, ${kw}`,
    fr: (kw) => `En charge, ${kw}`,
    de: (kw) => `Lädt, ${kw}`,
    es: (kw) => `Cargando, ${kw}`,
  },
  discharging: {
    en: (kw) => `Discharging, ${kw}`,
    fr: (kw) => `En décharge, ${kw}`,
    de: (kw) => `Entlädt, ${kw}`,
    es: (kw) => `Descargando, ${kw}`,
  },
  idle: { en: 'Idle', fr: 'Au repos', de: 'Ruht', es: 'En reposo' },
  link: { en: 'Enpal Box', fr: 'Enpal Box', de: 'Enpal Box', es: 'Enpal Box' },
  silent: { en: 'Not answering', fr: 'Ne répond pas', de: 'Antwortet nicht', es: 'No responde' },
};
