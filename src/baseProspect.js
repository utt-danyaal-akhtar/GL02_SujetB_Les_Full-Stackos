// Lecture des fichiers BaseProspect (.bp) — Les Full-Stackos — Licence MIT
'use strict';

const fs = require('fs');
const Registre = require('./Registre');
const { creerProspect, validerProspect, normaliserTexte } = require('./Prospect');

// Libellé dans le fichier (sans accents, minuscules) -> champ de la fiche
const CHAMPS_BP = {
  nom: 'nom',
  prenom: 'prenom',
  entreprise: 'entreprise',
  fonction: 'fonction',
  email: 'email',
  telephone1: 'telephone1',
  telephone2: 'telephone2',
  remarque: 'remarque',
};

const RE_DOMAINE = /^###\s*Domaine\s*:\s*(.*)$/i;
const RE_CHAMP = /^([^:]+?)\s*:\s?(.*)$/;

// Lit le texte d'un fichier .bp ; renvoie { registre, erreurs } (EF-02, D-21, D-22)
function parseBaseProspect(texte) {
  const registre = new Registre();
  const erreurs = [];
  const lignes = String(texte).replace(/^\uFEFF/, '').split(/\r?\n/);
  let domaine = null;
  let fiche = null; // { ligne, champs } : fiche en cours de lecture

  // Termine la fiche en cours : ajout au registre si valide, sinon erreur
  function terminerFiche() {
    if (!fiche) return;
    if (!domaine) {
      erreurs.push({ ligne: fiche.ligne, message: 'Fiche placée avant toute section "### Domaine"' });
    } else {
      const p = creerProspect({ ...fiche.champs, domaine });
      const problemes = validerProspect(p);
      if (problemes.length > 0) {
        erreurs.push({ ligne: fiche.ligne, message: problemes.join(', ') });
      } else {
        registre.ajouter(p);
      }
    }
    fiche = null;
  }

  for (let i = 0; i < lignes.length; i++) {
    const numero = i + 1;
    const ligne = lignes[i].trim();
    if (!ligne) continue;

    if (ligne === 'END') break;

    const mDomaine = ligne.match(RE_DOMAINE);
    if (mDomaine) {
      terminerFiche();
      const nom = mDomaine[1].trim();
      if (nom) {
        domaine = registre.ajouterDomaine(nom);
      } else {
        domaine = null;
        erreurs.push({ ligne: numero, message: 'Section "### Domaine" sans nom' });
      }
      continue;
    }

    const mChamp = ligne.match(RE_CHAMP);
    const champ = mChamp && CHAMPS_BP[normaliserTexte(mChamp[1])];
    if (!champ) {
      erreurs.push({ ligne: numero, message: `Ligne non reconnue : "${ligne}"` });
      continue;
    }

    // "Nom :" ou un champ déjà rempli = début d'une nouvelle fiche (D-22)
    if (champ === 'nom' || !fiche || fiche.champs[champ] !== undefined) {
      terminerFiche();
      fiche = { ligne: numero, champs: {} };
    }
    fiche.champs[champ] = mChamp[2].trim();
  }
  terminerFiche();

  return { registre, erreurs };
}

// Lit un ou plusieurs fichiers .bp et les réunit dans un seul registre
function lireFichiersBP(chemins) {
  const registre = new Registre();
  const erreurs = [];
  for (const chemin of chemins) {
    if (!fs.existsSync(chemin)) throw new Error(`Fichier introuvable : ${chemin}`);
    const resultat = parseBaseProspect(fs.readFileSync(chemin, 'utf8'));
    for (const d of resultat.registre.domaines()) registre.ajouterDomaine(d);
    for (const p of resultat.registre.tous()) registre.ajouter(p);
    for (const e of resultat.erreurs) erreurs.push({ fichier: chemin, ...e });
  }
  return { registre, erreurs };
}

// Ordre et libellés des champs écrits pour chaque fiche (comme dans data/)
const CHAMPS_ECRITS = [
  ['nom', 'Nom'],
  ['prenom', 'Prénom'],
  ['entreprise', 'Entreprise'],
  ['fonction', 'Fonction'],
  ['email', 'Email'],
  ['telephone1', 'Téléphone1'],
  ['telephone2', 'Téléphone2'],
  ['remarque', 'Remarque'],
];

// Transforme un registre en texte .bp ; les domaines vides gardent leur section (D-21)
function formaterBaseProspect(registre) {
  const lignes = [];
  for (const domaine of registre.domaines()) {
    lignes.push(`### Domaine : ${domaine}`);
    for (const p of registre.parDomaine(domaine)) {
      for (const [champ, libelle] of CHAMPS_ECRITS) {
        lignes.push(`${libelle} : ${p[champ] ?? ''}`.trimEnd());
      }
    }
  }
  lignes.push('END');
  // Fins de ligne Windows, comme les fichiers de référence (ENF-03)
  return `${lignes.join('\r\n')}\r\n`;
}

// Réécrit un fichier .bp ; copie d'abord l'ancien en .bak s'il existe
// Renvoie { chemin, sauvegarde } (sauvegarde = null si rien à sauvegarder)
function ecrireBaseProspect(registre, chemin) {
  let sauvegarde = null;
  if (fs.existsSync(chemin)) {
    sauvegarde = `${chemin}.bak`;
    fs.copyFileSync(chemin, sauvegarde);
  }
  fs.writeFileSync(chemin, formaterBaseProspect(registre), 'utf8');
  return { chemin, sauvegarde };
}

module.exports = {
  parseBaseProspect, lireFichiersBP, formaterBaseProspect, ecrireBaseProspect,
};
