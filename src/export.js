// Export des prospects d'un ou plusieurs domaines (EF-05, SD3) — Les Full-Stackos — Licence MIT
'use strict';

const { normaliserTexte } = require('./Prospect');

// Fiches des domaines demandés ; tous les domaines si la liste est vide (D-50)
// Erreur si un domaine n'existe pas, avec la liste des domaines disponibles (D-52)
function filtrerParDomaines(registre, domaines = []) {
  if (domaines.length === 0) return registre.tous();

  const disponibles = registre.domaines();
  const inconnus = domaines.filter((d) =>
    !disponibles.some((dispo) => normaliserTexte(dispo) === normaliserTexte(d)));
  if (inconnus.length > 0) {
    throw new Error(`Domaine inconnu : ${inconnus.join(', ')}. Domaines disponibles : ${disponibles.join(', ')}`);
  }

  const cles = domaines.map(normaliserTexte);
  return registre.tous().filter((p) => cles.includes(normaliserTexte(p.domaine)));
}

// Texte vCard des fiches sélectionnées ; erreur si aucune fiche (D-52)
// ecrireVCard vient de vcard.js (partie A) ; on peut en passer une autre pour les tests
function exporterVCard(registre, domaines = [], ecrireVCard = null) {
  const fiches = filtrerParDomaines(registre, domaines);
  if (fiches.length === 0) {
    throw new Error('Aucune fiche à exporter pour ce(s) domaine(s)');
  }
  const ecrire = ecrireVCard || require('./vcard').ecrireVCard;
  return { texte: ecrire(fiches), nombre: fiches.length };
}

module.exports = { filtrerParDomaines, exporterVCard };
