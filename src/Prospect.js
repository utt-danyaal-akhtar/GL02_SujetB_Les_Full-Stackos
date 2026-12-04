// Modèle commun d'une fiche prospect — Les Full-Stackos — Licence MIT
'use strict';

// Champs d'une fiche, tous en texte ("" si absent)
const CHAMPS = [
  'nom', 'prenom', 'domaine',
  'entreprise', 'fonction', 'email',
  'telephone1', 'telephone2', 'remarque',
];

const OBLIGATOIRES = ['nom', 'prenom', 'domaine'];

const LIBELLES = {
  nom: 'Nom',
  prenom: 'Prénom',
  domaine: 'Domaine',
  entreprise: 'Entreprise',
  fonction: 'Fonction',
  email: 'Email',
  telephone1: 'Téléphone1',
  telephone2: 'Téléphone2',
  remarque: 'Remarque',
};

// Domaines cités dans le sujet, utilisés seulement pour avertir (D-32)
const DOMAINES_CONNUS = [
  'Nettoyage de locaux',
  'Portiques de sécurité',
  'Sécurité électronique',
  'Transport (fret et express)',
  'Travaux et aménagement',
  'Véhicules Utilitaires Légers',
  'Transport',
  'Comptabilité et gestion',
  'Cession et transmission entreprise',
  'Permanence Téléphonique',
  'Recouvrement amiable et judiciaire',
  'Boissons et fontaine à eau',
  'Imprimante Multifonction & Photocopieur',
];

// Sans accents, en minuscules, espaces réduits : sert uniquement à comparer
function normaliserTexte(texte) {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Retire espaces, points, tirets ; +33 devient 0 (D-03)
function normaliserTelephone(tel) {
  let t = String(tel ?? '').replace(/[\s.\-()]/g, '');
  if (t.startsWith('+33')) t = '0' + t.slice(3);
  else if (t.startsWith('0033')) t = '0' + t.slice(4);
  return t;
}

// Crée une fiche complète et propre ; le téléphone 2 remonte si le 1 est vide (D-05)
function creerProspect(champs = {}) {
  const p = {};
  for (const c of CHAMPS) {
    const v = champs[c];
    p[c] = v === undefined || v === null ? '' : String(v).trim();
  }
  p.telephone1 = normaliserTelephone(p.telephone1);
  p.telephone2 = normaliserTelephone(p.telephone2);
  if (!p.telephone1 && p.telephone2) {
    p.telephone1 = p.telephone2;
    p.telephone2 = '';
  }
  return p;
}

// Renvoie la liste des erreurs (vide si la fiche est valide) — EF-04
function validerProspect(p) {
  const erreurs = [];
  for (const c of OBLIGATOIRES) {
    if (!p || !String(p[c] ?? '').trim()) {
      erreurs.push(`Champ obligatoire manquant : ${LIBELLES[c]}`);
    }
  }
  return erreurs;
}

// Identifie une personne : nom + prénom (vue d'ensemble, chronologie)
function clePersonne(p) {
  return `${normaliserTexte(p.nom)}|${normaliserTexte(p.prenom)}`;
}

// Critère de doublon : nom + prénom + domaine (D-02)
function cleDoublon(p) {
  return `${clePersonne(p)}|${normaliserTexte(p.domaine)}`;
}

function sontDoublons(a, b) {
  return cleDoublon(a) === cleDoublon(b);
}

function sontIdentiques(a, b) {
  return CHAMPS.every((c) => normaliserTexte(a[c]) === normaliserTexte(b[c]));
}

// Une note commence par JJ/MM/AA ou JJ/MM/AAAA ; les notes sont séparées par ";" (D-34)
const DATE_DEBUT =String.raw`(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})`;
const RE_NOTE = new RegExp(String.raw`^${DATE_DEBUT}(?!\d)\s*[-:]?\s*([\s\S]*)$`);
const RE_SEPARATEUR = new RegExp(String.raw`;\s*(?=\d{1,2}\/\d{1,2}\/(?:\d{4}|\d{2})(?!\d))`);

// "12/04/23" donne "2023-04-12" ; null si la date n'existe pas
function dateVersIso(jour, mois, annee) {
  const j = Number(jour);
  const m = Number(mois);
  const a = annee.length === 2 ? 2000 + Number(annee) : Number(annee);
  const d = new Date(Date.UTC(a, m - 1, j));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== j) {
    return null;
  }
  return `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
}

// Découpe une remarque en notes { date, dateTexte, texte } ; date = null si absente
function parseRemarques(remarque) {
  const brut = String(remarque ?? '').trim();
  if (!brut) return [];
  return brut
    .split(RE_SEPARATEUR)
    .map((morceau) => morceau.trim())
    .filter((morceau) => morceau.length > 0)
    .map((morceau) => {
      const m = morceau.match(RE_NOTE);
      if (m) {
        const date = dateVersIso(m[1], m[2], m[3]);
        if (date) {
          return { date, dateTexte: `${m[1]}/${m[2]}/${m[3]}`, texte: m[4].trim() };
        }
      }
      return { date: null, dateTexte: '', texte: morceau };
    });
}

// Trie par date croissante, les notes sans date à la fin
function trierNotes(notes) {
  return notes
    .map((n, i) => ({ n, i }))
    .sort((x, y) => {
      if (x.n.date && y.n.date && x.n.date !== y.n.date) return x.n.date < y.n.date ? -1 : 1;
      if (x.n.date && !y.n.date) return -1;
      if (!x.n.date && y.n.date) return 1;
      return x.i - y.i;
    })
    .map((e) => e.n);
}

function formaterRemarques(notes) {
  return notes
    .map((n) => (n.dateTexte ? `${n.dateTexte} - ${n.texte}` : n.texte))
    .join('; ');
}

// Réunit plusieurs remarques sans répétition, dans l'ordre des dates (D-42)
function fusionnerRemarques(...remarques) {
  const vues = new Set();
  const notes = [];
  for (const r of remarques) {
    for (const n of parseRemarques(r)) {
      const cle = `${n.date}|${normaliserTexte(n.texte)}`;
      if (!vues.has(cle)) {
        vues.add(cle);
        notes.push(n);
      }
    }
  }
  return formaterRemarques(trierNotes(notes));
}

module.exports = {
  CHAMPS,
  OBLIGATOIRES,
  LIBELLES,
  DOMAINES_CONNUS,
  normaliserTexte,
  normaliserTelephone,
  creerProspect,
  validerProspect,
  clePersonne,
  cleDoublon,
  sontDoublons,
  sontIdentiques,
  parseRemarques,
  trierNotes,
  formaterRemarques,
  fusionnerRemarques,
};
