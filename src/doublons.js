// Gestion des doublons (EF-06, SD2) — Les Full-Stackos — Licence MIT
// La détection est faite par preparerImport (import.js) ; ce module applique les choix du responsable.
'use strict';

const {
  CHAMPS, LIBELLES, creerProspect, fusionnerRemarques,
} = require('./Prospect');

const DECISIONS = ['garder-base', 'garder-vcard', 'fusionner', 'attente'];

// Fusionne une fiche de la base et une fiche importée (D-42) :
// la valeur non vide du vCard l'emporte, les remarques sont réunies dans l'ordre des dates,
// le domaine de la base est gardé.
function fusionner(existant, importe) {
  const champs = {};
  for (const c of CHAMPS) {
    champs[c] = importe[c] || existant[c];
  }
  champs.domaine = existant.domaine;
  champs.remarque = fusionnerRemarques(existant.remarque, importe.remarque);
  return creerProspect(champs);
}

// Applique le choix du responsable pour un doublon { importe, existants } (D-41, D-46).
// Renvoie une nouvelle liste ; seule la première fiche existante est remplacée,
// les autres doublons internes de la base restent inchangés (D-23).
function appliquerDecision(base, doublon, decision) {
  if (!DECISIONS.includes(decision)) {
    throw new Error(`Décision inconnue : ${decision} (attendu : ${DECISIONS.join(', ')})`);
  }
  if (decision === 'garder-base' || decision === 'attente') return [...base];

  const cible = doublon.existants[0];
  const position = base.indexOf(cible);
  if (position === -1) {
    throw new Error(`Fiche introuvable dans la base : ${cible ? `${cible.nom} ${cible.prenom}` : '(aucune)'}`);
  }

  const nouvelle = decision === 'garder-vcard'
    ? creerProspect({ ...doublon.importe, domaine: cible.domaine })
    : fusionner(cible, doublon.importe);

  const resultat = [...base];
  resultat[position] = nouvelle;
  return resultat;
}

// Lignes de texte d'une fiche : seulement les champs remplis
function lignesFiche(p) {
  return CHAMPS
    .filter((c) => p[c])
    .map((c) => `${LIBELLES[c]} : ${p[c]}`);
}

// Présente un doublon pour le responsable (SD2) : la fiche du vCard puis les fiches de la base.
// Renvoie du texte ; l'affichage est fait par index.js (ENF-01).
function formaterDoublon(doublon, numero, total) {
  const { importe, existants } = doublon;
  const lignes = [`Doublon ${numero}/${total} : ${importe.nom} ${importe.prenom} (${importe.domaine})`];
  lignes.push('  Fiche du vCard :');
  lignes.push(...lignesFiche(importe).map((l) => `    ${l}`));
  existants.forEach((p, i) => {
    const titre = existants.length > 1
      ? `Fiche ${i + 1}/${existants.length} dans BaseProspect${i === 0 ? ' (celle qui sera modifiée)' : ''}`
      : 'Fiche dans BaseProspect';
    lignes.push(`  ${titre} :`);
    lignes.push(...lignesFiche(p).map((l) => `    ${l}`));
  });
  return lignes.join('\n');
}

module.exports = {
  DECISIONS, fusionner, appliquerDecision, formaterDoublon,
};