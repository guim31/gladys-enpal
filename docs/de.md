# Enpal

Liest eine **Enpal**-Solaranlage lokal von der **Enpal Box**: Die Box speichert
die Werte der Anlage in einer InfluxDB-2-Datenbank in deinem Netz, und die
Integration liest sie dort. Ohne Cloud und ohne Enpal-Konto: Solarerzeugung,
Hausverbrauch, Netzaustausch, die Batterie und die Enpal-Wallbox erscheinen in
Gladys als Geräte, mit den Zählerständen der Energieerfassung.

> **Ohne die Hardware entwickelt: Rückmeldungen willkommen.** Die Integration
> folgt den Datenpunkten der Home-Assistant-Integration
> [derolli1976/enpal](https://github.com/derolli1976/enpal) und ihrer echten
> Aufzeichnung einer Enpal Box und wird gegen eine echte InfluxDB 2 mit Punkten
> im Enpal-Format getestet, nicht gegen eine echte Box. Melde, was funktioniert
> und was nicht, in den
> [Issues](https://github.com/guim31/gladys-enpal/issues), mit dem Ergebnis der
> Schaltfläche **Verbindung testen**.

Diese Integration ist nicht mit Enpal B.V. oder Enpal GmbH verbunden. Enpal ist
eine Marke ihres Inhabers.

## Was sie macht

- **Die Anlage**: Solarerzeugung, Hausverbrauch, Netzaustausch (mit Vorzeichen,
  dann Bezug und Einspeisung getrennt), Solarerzeugung und Hausverbrauch von
  heute, die Zählerstände (Solarerzeugung, Hausverbrauch, Netzbezug und
  Einspeisung).
- **Die Batterie**, wenn die Box eine meldet: Ladestand, Lade- und
  Entladeleistung, gespeicherte Energie, kumulierte Ladung und Entladung,
  Temperatur.
- **Die Enpal-Wallbox**, wenn die Box eine meldet: Ladeleistung und geladene
  Energie, nur lesend.
- Ein **Dashboard-Widget**, zwei **Szenen-Auslöser** (die Box antwortet nicht
  mehr, die Box antwortet wieder) und eine **Szenen-Aktion**, die die Box sofort
  liest.

## Voraussetzungen

- Eine Enpal Box im selben Netz wie Gladys, mit ihrer InfluxDB (Port 8086).
- Das InfluxDB-**Zugriffstoken** der Box und ihre **Organisation**.
- Gladys 5.3.0 oder neuer.

### Das InfluxDB-Token bekommen

Enpal gibt das Token auf Anfrage: Eröffne ein Ticket beim **Chatbot der
Enpal-App** und frag nach dem InfluxDB-Zugriffstoken und der Organisation
deiner Box. Die Organisation ist meist `enpal` und der Bucket `solar`: Beide
sind vorausgefüllt. Ein Nur-Lese-Token genügt; die Integration schreibt nie.

## Konfiguration

In Gladys, **Integrationen → Enpal → Konfiguration**:

- **Adresse der Enpal Box**: ihre IP-Adresse oder ihr Hostname (siehe deinen
  Router). Eine URL wie `http://192.168.178.50:8086` geht auch.
- **InfluxDB-Port**: 8086.
- **InfluxDB-Token**: das Token von Enpal (von Gladys als Geheimnis
  gespeichert).
- **Organisation** und **Bucket**: `enpal` und `solar`, außer Enpal sagt etwas
  anderes.
- **Lesen alle**: 15 Sekunden bis 5 Minuten (standardmäßig 1 Minute).
- **Sprache der Namen**: die Sprache der Geräte- und Funktionsnamen, beim
  Hinzufügen eines Geräts festgelegt.

Speichere, drück **Verbindung testen** und füge die Geräte im Tab **Entdecken**
hinzu.

## Geräte

### Die Anlage

Solarerzeugung, Hausverbrauch (aus Solar, Netz und Batterie berechnet, wenn
die Box keinen liefert) und Netzaustausch in W (Bezug positiv,
Einspeisung negativ), Bezug und Einspeisung getrennt, Solarerzeugung und
Hausverbrauch von heute in kWh und die Zählerstände in kWh: Solarerzeugung,
Hausverbrauch, Netzbezug, Einspeisung.

### Die Batterie

Angeboten, sobald ein Lesevorgang die Batterie gesehen hat: Ladestand (%),
Lade- und Entladeleistung (W), gespeicherte Energie (kWh), Zählerstände für
Ladung und Entladung (kWh), Temperatur (°C).

### Die Wallbox

Angeboten, sobald ein Lesevorgang die Enpal-Wallbox gesehen hat: Ladeleistung
(kW) und geladene Energie (kWh). Nur lesend: Die Box speichert weder die
Befehle noch den Statustext der Wallbox in ihrer Datenbank.

## Energieerfassung

Gladys berechnet den Verbrauch pro halbe Stunde und seine Kosten aus dem
**Zählerstand des Hausverbrauchs** und die Erzeugung aus dem **Zählerstand der
Solarerzeugung**. Die Zählerstände von Netz und Batterie haben eigene
Kategorien und zählen nie als Verbraucher. Ein Zählerstand wird nie niedriger
als zuvor veröffentlicht: Ein Wert, der kurz abfällt, zählt nicht als Energie.

## Aktionen

**Verbindung testen** prüft die InfluxDB der Box, liest sie einmal und sagt,
was gefunden wurde: InfluxDB-Version, Anzahl der Werte, Solar, Haus und Netz,
die Batterie und die Wallbox. Ein Fehler erscheint rot mit seinem Grund (Box
nicht erreichbar, Token abgelehnt, unbekannte Organisation oder unbekannter
Bucket, keine InfluxDB an diesem Port, keine Werte in den letzten zwei
Stunden).

## Dashboard-Widget

**Enpal-Übersicht**: der Name der Anlage, Live-Kacheln für Solar, Haus, Netz
und den Batterieladestand, dann die Energie von heute (erzeugt, verbraucht,
bezogen, eingespeist), die Richtung der Batterie, ob die Wallbox lädt, und eine
rote Zeile, wenn die Box nicht mehr antwortet. Die Einstellung **Ausblenden**
entfernt die Energie von heute, die Batterie oder die Wallbox.

## Szenen-Auslöser

- **Enpal Box antwortet nicht mehr**: zwei Lesevorgänge nacheinander sind
  fehlgeschlagen, nachdem die Box geantwortet hatte. Die Variable **Grund** sagt
  warum.
- **Enpal Box antwortet wieder**: Die Box antwortet, nachdem sie als nicht
  erreichbar galt.

## Szenen-Aktionen

**Enpal Box jetzt lesen** liest die Box sofort und gibt den nächsten Aktionen
der Szene die Solarerzeugung, den Hausverbrauch, den Netzaustausch (W, Bezug
positiv) und den Batterieladestand (%). Die Aktion schlägt fehl, wenn die Box
nicht antwortet.

## Aktualisierung und Datenregeln

- Eine Flux-Abfrage pro Lesevorgang: der letzte Punkt der verwendeten Reihen
  der letzten zwei Stunden. Die Box schreibt alle paar Sekunden; ein
  Lesevorgang pro Minute ist leicht für sie.
- Nur geänderte Werte gehen an Gladys, plus eine Erinnerung alle 6 Stunden.
- Gladys fragt die Geräte nicht ab: Die Integration liest die Box im gewählten
  Takt.
- Die Vorzeichen folgen der Huawei-Konvention, die Enpal weitergibt: Die
  Netzleistung ist positiv, wenn das Haus einspeist, die Batterieleistung
  positiv, wenn sie lädt.

## Fehlerbehebung

- **Token abgelehnt**: Prüfe das Token von Enpal und dass es den Bucket lesen
  darf.
- **Unbekannte Organisation** oder **Bucket nicht gefunden**: Prüfe sie mit
  Enpal (meist `enpal` und `solar`). Ein Token ohne Leserecht auf den Bucket
  gibt dieselbe Meldung.
- **Die Box antwortet nicht**: Prüfe ihre Adresse (sie kann sich ändern, wenn
  dein Router ihr eine andere gibt) und dass Port 8086 von Gladys aus
  erreichbar ist.
- **Keine Enpal-Werte in den letzten zwei Stunden**: Die Box antwortet,
  schreibt aber nichts in diesen Bucket.
- **Die Box schreibt keine Werte mehr**: ihr neuester Punkt ist älter als 15
  Minuten; die Box antwortet, aber ihre Datenerfassung steht.
- Für mehr Details setz `LOG_LEVEL=debug` für die Integration und lies ihre
  Protokolle: Das Token erscheint dort nie.

## Grenzen

- Eine Enpal Box pro Integration.
- Nur Werte: Die Datenbank der Box enthält nur Zahlen, keine Seriennummer und
  keinen Statustext; die Wallbox lässt sich nicht steuern.
- Die Datenpunkte können sich mit einem Enpal-Update ändern.
- Ohne die Hardware entwickelt: Die Bedeutung der Vorzeichen (Netz, Batterie)
  folgt der Huawei-Konvention und der Home-Assistant-Integration, nicht einem
  Test an einer echten Box.
- Danksagung: Datenpunkte und echte Aufzeichnung aus der
  Home-Assistant-Integration
  [derolli1976/enpal](https://github.com/derolli1976/enpal) (MIT-Lizenz).
