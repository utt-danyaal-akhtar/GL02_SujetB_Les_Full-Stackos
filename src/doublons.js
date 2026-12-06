// Gestion des doublons (EF-06, SD2) — Les Full-Stackos — Licence MIT
// La détection est faite par preparerImport (import.js) ; ce module applique les choix du responsable.
'use strict';

const { CHAMPS, creerProspect, fusionnerRemarques } = require('./Prospect');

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

module.exports = { DECISIONS, fusionner, appliquerDecision };
