// Gestion des doublons (EF-06) — Les Full-Stackos — Licence MIT
// Squelette : le membre D remplit les fonctions
'use strict';

// Renvoie [{ importe, existants }] pour chaque fiche importée déjà présente (D-02, D-40)
function detecterDoublons(registre, prospectsImportes) {
  return [];
}

// Fusionne deux fiches : la vCard l'emporte, les remarques sont réunies (D-42)
function fusionner(existant, importe) {
  throw new Error('fusionner : non implémenté');
}

// Applique le choix du responsable : garder-base, garder-vcard, fusionner ou attente (D-41)
function appliquerDecision(registre, doublon, decision) {
  throw new Error('appliquerDecision : non implémenté');
}

module.exports = { detecterDoublons, fusionner, appliquerDecision };
