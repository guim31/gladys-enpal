# Enpal

Lit une installation solaire **Enpal** en local, sur l'**Enpal Box** : la box
garde les valeurs de l'installation dans une base InfluxDB 2 sur votre réseau,
et l'intégration la lit là. Sans cloud ni compte Enpal : production solaire,
consommation de la maison, échange avec le réseau, batterie et borne Enpal
apparaissent dans Gladys comme des appareils, avec les index du suivi de
l'énergie.

> **Développée sans le matériel : vos retours sont les bienvenus.**
> L'intégration suit les points de données de l'intégration Home Assistant
> [derolli1976/enpal](https://github.com/derolli1976/enpal) et sa capture réelle
> d'une Enpal Box, et elle est testée contre une vraie base InfluxDB 2 remplie
> de points au format Enpal, pas contre une vraie box. Dites ce qui marche et
> ce qui ne marche pas dans les
> [issues](https://github.com/guim31/gladys-enpal/issues), avec le résultat du
> bouton **Tester la connexion**.

Cette intégration n'est pas affiliée à Enpal B.V. ni à Enpal GmbH. Enpal est
une marque de son propriétaire.

## Ce qu'elle fait

- **L'installation** : production solaire, consommation de la maison, échange
  avec le réseau (signé, puis import et export séparés), production solaire et
  consommation du jour, index cumulés (production solaire, consommation de la
  maison, import et export réseau).
- **La batterie**, si la box en signale une : niveau, puissances de charge et
  de décharge, énergie stockée, charge et décharge cumulées, température.
- **La borne Enpal**, si la box en signale une : puissance de charge et
  énergie chargée, en lecture seule.
- Un **widget** de tableau de bord, deux **déclencheurs de scène** (la box ne
  répond plus, la box répond de nouveau) et une **action de scène** qui lit la
  box tout de suite.

## Prérequis

- Une Enpal Box sur le même réseau que Gladys, avec son InfluxDB (port 8086).
- Son **jeton d'accès** InfluxDB et son **organisation**.
- Gladys 5.3.0 ou plus récent.

### Obtenir le jeton InfluxDB

Enpal donne le jeton sur demande : ouvrez un ticket avec le **chatbot de
l'appli Enpal** et demandez le jeton d'accès InfluxDB et l'organisation de
votre box. L'organisation est en général `enpal` et le bucket `solar` : les
deux sont préremplis. Un jeton en lecture seule suffit ; l'intégration n'écrit
jamais.

## Configuration

Dans Gladys, **Intégrations → Enpal → Configuration** :

- **Adresse de l'Enpal Box** : son adresse IP ou son nom d'hôte (voir votre
  box internet). Une URL comme `http://192.168.178.50:8086` est acceptée aussi.
- **Port InfluxDB** : 8086.
- **Jeton InfluxDB** : le jeton donné par Enpal (gardé par Gladys comme
  secret).
- **Organisation** et **Bucket** : `enpal` et `solar`, sauf indication
  contraire d'Enpal.
- **Lire toutes les** : de 15 secondes à 5 minutes (1 minute par défaut).
- **Langue des noms** : la langue des noms d'appareils et de fonctionnalités,
  figée à l'ajout d'un appareil.

Enregistrez, appuyez sur **Tester la connexion**, puis ajoutez les appareils
depuis l'onglet **Découverte**.

## Appareils

### L'installation

Production solaire, consommation de la maison (calculée à partir du solaire,
du réseau et de la batterie si la box n'en donne pas) et échange réseau en W (import
positif, export négatif), import et export séparés, production solaire et
consommation du jour en kWh, et les index en kWh : production solaire,
consommation de la maison, import réseau, export réseau.

### La batterie

Proposée dès qu'une lecture a vu la batterie : niveau (%), puissances de charge
et de décharge (W), énergie stockée (kWh), index de charge et de décharge
(kWh), température (°C).

### La borne

Proposée dès qu'une lecture a vu la borne Enpal : puissance de charge (kW) et
énergie chargée (kWh). En lecture seule : la box ne garde dans sa base ni les
commandes ni l'état texte de la borne.

## Suivi de l'énergie

Gladys calcule la consommation par demi-heure et son coût à partir de l'**index
de consommation de la maison**, et la production à partir de l'**index de
production solaire**. Les index du réseau et de la batterie ont leurs propres
catégories : ils ne sont jamais comptés comme consommateurs. Un index n'est
jamais publié plus bas qu'avant : une valeur qui chute un instant ne compte pas
comme de l'énergie.

## Actions

**Tester la connexion** vérifie l'InfluxDB de la box, la lit une fois et dit ce
qu'elle a trouvé : version d'InfluxDB, nombre de valeurs, solaire, maison et
réseau, la batterie et la borne. Un échec s'affiche en rouge avec sa raison
(box injoignable, jeton refusé, organisation ou bucket inconnu, pas d'InfluxDB
à ce port, aucune valeur ces deux dernières heures).

## Widget du tableau de bord

**Aperçu Enpal** : le nom de l'installation, des tuiles en direct pour le
solaire, la maison, le réseau et le niveau de la batterie, puis l'énergie du
jour (produite, consommée, importée, exportée), le sens de la batterie, la
charge de la borne, et une ligne rouge quand la box ne répond plus. Le réglage
**Masquer** retire l'énergie du jour, la batterie ou la borne.

## Déclencheurs de scène

- **L'Enpal Box ne répond plus** : deux lectures de suite ont échoué alors que
  la box répondait. La variable **Raison** dit pourquoi.
- **L'Enpal Box répond de nouveau** : la box répond après avoir été déclarée
  injoignable.

## Actions de scène

**Lire l'Enpal Box maintenant** lit la box tout de suite et donne aux actions
suivantes de la scène la production solaire, la consommation de la maison,
l'échange réseau (W, import positif) et le niveau de la batterie (%). Elle
échoue si la box ne répond pas.

## Rafraîchissement et règles des données

- Une requête Flux par lecture : le dernier point des séries utilisées, sur les
  deux dernières heures. La box écrit toutes les quelques secondes ; une
  lecture par minute est légère pour elle.
- Seules les valeurs qui changent partent vers Gladys, plus un rappel toutes
  les 6 heures.
- Gladys n'interroge pas les appareils : l'intégration lit la box au rythme
  choisi.
- Les signes suivent la convention Huawei que relaie Enpal : la puissance
  réseau est positive quand la maison injecte, celle de la batterie positive
  quand elle charge.

## Dépannage

- **Jeton refusé** : vérifiez le jeton donné par Enpal, et qu'il lit le bucket.
- **Organisation inconnue** ou **bucket introuvable** : vérifiez-les auprès
  d'Enpal (en général `enpal` et `solar`). Un jeton sans droit de lecture sur
  le bucket donne le même message.
- **La box ne répond pas** : vérifiez son adresse (elle peut changer si votre
  box internet lui en donne une autre) et que le port 8086 est joignable depuis
  Gladys.
- **Aucune valeur Enpal ces deux dernières heures** : la box répond, mais
  n'écrit rien dans ce bucket.
- **La box n'écrit plus ses valeurs** : son point le plus récent date de plus
  de 15 minutes ; la box répond mais sa collecte de données s'est arrêtée.
- Pour plus de détails, réglez `LOG_LEVEL=debug` sur l'intégration et lisez ses
  journaux : le jeton n'y apparaît jamais.

## Limites

- Une Enpal Box par intégration.
- Des valeurs seulement : la base de la box ne garde que des nombres, ni numéro
  de série ni état texte ; la borne ne se commande pas.
- Les points de données peuvent changer avec une mise à jour d'Enpal.
- Développée sans le matériel : le sens des signes (réseau, batterie) suit la
  convention Huawei et l'intégration Home Assistant, pas un essai sur une vraie
  box.
- Crédits : points de données et capture réelle de l'intégration Home Assistant
  [derolli1976/enpal](https://github.com/derolli1976/enpal) (licence MIT).
