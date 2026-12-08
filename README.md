# GL02_SujetB_Les_Full-Stackos

Outil en ligne de commande pour gérer les prospects des commerciaux. Il importe dans BaseProspect les contacts
vCard venant des smartphones, repère les doublons, exporte les prospects d'un domaine en vCard et affiche des
statistiques (nombre de prospects par secteur, historique des contacts).

Projet GL02 à l'UTT, sujet B, équipe Les Full-Stackos. Le programme suit le cahier des charges écrit par
l'équipe DPLA (version 1.0 du 03/11/26), appelé "le CdC" dans la suite.

Le CdC liste ses besoins sous forme d'exigences fonctionnelles, numérotées de EF-01 à EF-09. Certaines sont
décrites plus en détail dans des spécifications détaillées, numérotées de SD1 à SD5 (par exemple, SD2 explique
comment traiter un doublon). Le README reprend ces numéros pour dire à quelle partie du CdC chaque commande ou
chaque choix correspond.

## Installation

Il faut Node.js 18 ou plus récent.

```
npm install
```

## Utilisation

Les commandes se lancent avec `node index.js <commande>`. Pour voir l'aide :
`node index.js --help`, ou `node index.js <commande> --help` pour une commande précise.

Le dossier `data/` contient les fichiers BaseProspect fournis (un fichier `.bp` par domaine) et un fichier
`exemple.vcf` que nous avons écrit pour tester : 2 nouveaux contacts, 2 doublons et 1 fiche invalide.

| Commande | Exigence | Rôle |
|---|---|---|
| `sync` | EF-01, EF-03, EF-04 | Importer un fichier vCard dans BaseProspect |
| `doublons` | EF-06 | Lister les doublons sans rien modifier |
| `export` | EF-05 | Exporter en vCard un ou plusieurs domaines |
| `vue-ensemble` | EF-07 | Nombre de prospects par secteur |
| `chronologie` | EF-08 | Historique des contacts avec un prospect |

La lecture des fichiers `.bp` (EF-02) est utilisée par toutes les commandes. L'interface elle-même répond à EF-09.

### sync

```
node index.js sync <fichier.vcf> <base.bp> [--responsable <nom>] [--sans-arbitrage]
```

Les fiches invalides sont rejetées et leur numéro de ligne est affiché. Les nouvelles fiches sont ajoutées dans
la section de leur domaine. Pour chaque doublon, le responsable choisit :

1. garder la fiche de BaseProspect
2. garder la fiche du vCard
3. fusionner les deux
4. laisser en attente

À la fin, un bilan donne le nombre de fiches validées, rejetées et en attente. Avant d'écrire, l'ancien fichier
est copié dans `<base.bp>.bak`.

`--sans-arbitrage` ne pose aucune question : tous les doublons restent en attente.

`sync` modifie un seul fichier `.bp`. Pour essayer sans toucher aux fichiers fournis, travaillez sur une copie :

```
cp data/PermanenceTelephonique.bp ma-base.bp
node index.js sync data/exemple.vcf ma-base.bp --responsable "Mme Durand"
```

### doublons

```
node index.js doublons data/exemple.vcf data/*.bp
```

Affiche les doublons entre le vCard et les fichiers `.bp`. Rien n'est modifié.

### export

```
node index.js export data/*.bp -d "Boissons et fontaine à eau,Portiques de sécurité" -o export.vcf
```

Plusieurs domaines se séparent par des virgules. Sans `-d`, tout est exporté.

### vue-ensemble

```
node index.js vue-ensemble data/*.bp
node index.js vue-ensemble data/*.bp -s "Boissons et fontaine à eau"
```

### chronologie

```
node index.js chronologie data/*.bp -p "Smith Dan" -p "Parc Marie"
```

En cas d'erreur, le message est en français et le programme s'arrête avec le code 1.

## Tests

```
npm test
```

Les tests sont écrits avec Jasmine. Ils couvrent la lecture et l'écriture des fichiers `.bp` et vCard, l'import,
les doublons, les statistiques, et chaque commande lancée comme le ferait un utilisateur. Les tests de commandes
travaillent sur des copies, les fichiers de `data/` ne sont jamais modifiés.

## Nos choix

Le CdC ne dit pas tout, et se contredit parfois. Quand il fallait décider, nous avons noté le choix ici avec un
numéro (D-xx). Ce numéro est repris dans les commentaires du code et dans le nom des tests.

### Fiche prospect

Le CdC parle des types "Prospect" et "Registre" sans les définir, nous les avons donc écrits nous-mêmes
(`src/Prospect.js` et `src/Registre.js`). Une fiche a 9 champs : nom, prénom et domaine (obligatoires),
entreprise, fonction, email, deux téléphones et une remarque.

- D-01 : la remarque est gardée telle quelle, pour ne rien perdre entre un import et un export.
- D-02 : deux fiches sont des doublons si elles ont le même nom, prénom et domaine, sans tenir compte des
  majuscules ni des accents. Le CdC donne trois définitions différentes (SD2 : nom, prénom et secteur ; SD4 :
  nom et prénom ; conclusion : nom, prénom et entreprise). Nous avons pris celle de SD2, qui parle justement
  des doublons.
- D-03 : les numéros de téléphone sont nettoyés (espaces, points, tirets enlevés, `+33` remplacé par `0`),
  comme le conseille la conclusion du CdC.
- D-04 : si un contact a plus de deux téléphones, on garde les deux premiers et on prévient l'utilisateur.
- D-05 : si seul le téléphone 2 est rempli, il passe en téléphone 1.
- D-06 : "secteur" et "domaine" veulent dire la même chose, le CdC utilise les deux mots.

### Lecture des vCard

- D-10 : les vCard 3.0 sont acceptés en plus des 4.0. Beaucoup de téléphones exportent en 3.0, et le CdC
  rappelle lui-même que les exports changent selon la marque du téléphone.
- D-11 : la lecture suit les normes vCard citées par le CdC (RFC 6350 et 6868) : lignes coupées, caractères
  échappés, propriétés dans n'importe quel ordre, propriétés inconnues ignorées.
- D-12 : la règle `Texte = 1*(ALPHA)` du CdC n'est pas appliquée, elle interdit les espaces et les accents.
- D-13 : un contact sans catégorie est rejeté. S'il en a plusieurs, on garde la première.
- D-14 : un contact sans nom (propriété `N`) est rejeté.
- D-15 : une remarque sur plusieurs lignes est remise sur une seule ligne.
- D-16 : un numéro écrit `tel:+33...` est accepté.
- D-17 : un fichier sans aucun contact donne une erreur. Un contact mal fermé est rejeté, les autres sont gardés.

### Fichiers BaseProspect

- D-20 : BaseProspect est représenté par des fichiers texte `.bp`, au format des fichiers fournis.
- D-21 : on accepte ce que contiennent les fichiers fournis même quand la grammaire du CdC l'interdit :
  sections vides, champs vides, numéros de n'importe quelle longueur.
- D-22 : une fiche sans nom ou sans prénom est rejetée, et la lecture continue.
- D-23 : les doublons déjà présents dans les fichiers fournis ne sont pas supprimés.
- D-24 : à l'écriture, chaque fiche garde ses 8 lignes dans le même ordre que les fichiers fournis.

### Import

- D-30 : l'import se fait avec la commande `sync`.
- D-31 : une copie `.bak` est faite avant chaque écriture.
- D-32 : une fiche va dans la section de son domaine. Un domaine qui n'existe pas encore crée une nouvelle
  section, avec un avertissement.
- D-33 : le bilan donne le nombre de fiches validées, rejetées et en attente.
- D-34 : les dates sont acceptées en `JJ/MM/AA` (comme dans les fichiers fournis) et en `JJ/MM/AAAA` (comme dans
  le CdC). Une remarque sans date n'entraîne pas de rejet.

### Doublons

- D-40 : on cherche les doublons entre le vCard et BaseProspect, et à l'intérieur du vCard.
- D-41 : le responsable décide pour chaque doublon dans le terminal. Une fiche laissée en attente ne change rien.
- D-42 : en cas de fusion, ce qui est rempli dans le vCard remplace l'ancienne valeur, car le CdC demande de
  garder l'information la plus récente. Les remarques des deux fiches sont gardées, dans l'ordre des dates,
  comme le propose SD2.
- D-43 : `--sans-arbitrage` laisse tous les doublons en attente.
- D-44 : `--responsable` donne le nom du responsable, que SD2 demande en entrée. Il apparaît dans le bilan.
- D-45 : la commande `doublons` affiche les doublons sans rien modifier.
- D-46 : si la personne est plusieurs fois dans BaseProspect, seule la première fiche est modifiée.
- D-47 : une mauvaise réponse fait reposer la question. Sans réponse, le doublon reste en attente.
- D-48 : si rien n'a changé, le fichier `.bp` n'est pas réécrit.
- D-49 : si la même personne est deux fois dans le vCard, les deux décisions s'appliquent à la suite.

### Export

- D-50 : plusieurs domaines s'écrivent dans un seul `-d`, séparés par des virgules.
- D-51 : le fichier produit est en vCard 4.0, avec les propriétés dans l'ordre donné par le CdC.
- D-52 : un domaine inconnu donne une erreur avec la liste des domaines existants. Si rien n'est à exporter,
  aucun fichier n'est créé.
- D-53 : l'outil crée un fichier `.vcf`, c'est au commercial de le mettre sur son téléphone.

### Vue d'ensemble

- D-60 : `vue-ensemble` affiche un tableau avec deux colonnes, Secteur et Nombre de prospects, comme dans
  SD4. Les secteurs vides sont affichés avec 0.
- D-61 : on compte des personnes, pas des fiches. Une personne en double dans un secteur compte une fois.
- D-62 : un secteur qui n'existe pas donne l'erreur "secteur non trouvé".
- D-63 : si les fichiers lus ne contiennent aucune fiche, l'erreur "aucune donnée exploitable" est affichée
  (erreur demandée par SD4).

### Chronologie

- D-70 : `chronologie` accepte plusieurs prospects et regroupe toutes les fiches d'une même personne.
- D-71 : les remarques sont triées par date. Celles sans date sont affichées à part.
- D-72 : un prospect introuvable est signalé, les autres sont quand même affichés.

### Interface

- D-80 : l'interface est faite avec Caporal, une commande par besoin.
- D-81 : le programme renvoie 0 quand tout va bien et 1 en cas d'erreur.

## Exigences non fonctionnelles

Le tableau des exigences non fonctionnelles du CdC est vide. Nous en avons ajouté trois, à partir des conseils
donnés à la fin du CdC et des fichiers fournis.

| Réf. | Exigence | Pourquoi |
|---|---|---|
| ENF-01 | Le code de `src/` n'affiche rien, seul `index.js` parle à l'utilisateur. | Le CdC conseille de séparer le métier de l'interface, pour un futur portail web. |
| ENF-02 | BaseProspect n'est jamais modifié sans sauvegarde, ni sans l'accord du responsable pour les doublons. | Le CdC conseille de ne jamais supprimer sans validation. |
| ENF-03 | Les fichiers sont en UTF-8, et les `.bp` gardent les fins de ligne Windows. | C'est le format des fichiers fournis. |

## Écarts avec le CdC

Quelques demandes du CdC ne peuvent pas être faites telles quelles. Voici ce que fait l'outil à la place.

Prévenir le responsable et lui envoyer les fichiers (SD2). Il faudrait un système de mail ou de messagerie, que
le CdC ne décrit pas. Le responsable décide donc directement dans le terminal pendant `sync`, et peut voir les
doublons à l'avance avec la commande `doublons` (D-41, D-44, D-45).

Se connecter au smartphone (SD3). Ça dépend du modèle de téléphone, et le CdC n'en dit rien. L'outil crée un
fichier `.vcf` que le commercial importe sur son téléphone comme n'importe quel fichier de contacts (D-53).

Nettoyer les doublons déjà présents dans BaseProspect. Les fichiers fournis contiennent déjà des doublons
(Smith Dan deux fois, Parc Marie trois fois). Le CdC précise que leur nettoyage est un travail à part,
distinct de l'import (SD1) et de la gestion des doublons (SD2). Nous les laissons donc tels quels. Si un import
concerne une de ces personnes, seule la première de ses fiches est modifiée (D-23, D-46).

Respecter les grammaires à la lettre. Elles refusent les fichiers fournis par le client : accents et espaces
interdits, sections et champs vides interdits, dates en `JJ/MM/AAAA` alors que les fichiers sont en `JJ/MM/AA`.
Nous gardons leur structure (champs, ordre, propriétés obligatoires) mais acceptons ce que contiennent les vrais
fichiers (D-12, D-21, D-34). Les vCard 3.0 sont aussi acceptés en lecture alors que la grammaire demande du 4.0,
car le CdC dit lui-même que les exports varient selon les téléphones (D-10). L'export, lui, est bien en 4.0.

## Licence

MIT, voir `LICENSE`.