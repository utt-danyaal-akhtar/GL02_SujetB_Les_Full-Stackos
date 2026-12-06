// Lecture et écriture des fichiers vCard (RFC 6350 et 6868) — Les Full-Stackos — Licence MIT
'use strict';

const { creerProspect, validerProspect } = require('./Prospect');

const VERSIONS_ACCEPTEES = ['3.0', '4.0'];

// Recolle les lignes pliées : une ligne qui commence par un espace ou une tabulation
// continue la précédente (RFC 6350 §3.2). Garde le numéro de la première ligne.
function deplierLignes(texte) {
  const brutes = String(texte).replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  const lignes = [];
  brutes.forEach((brute, i) => {
    if ((brute.startsWith(' ') || brute.startsWith('\t')) && lignes.length > 0) {
      lignes[lignes.length - 1].texte += brute.slice(1);
    } else {
      lignes.push({ numero: i + 1, texte: brute });
    }
  });
  return lignes.filter((l) => l.texte.trim() !== '');
}

// Paramètres RFC 6868 : ^n = retour à la ligne, ^' = guillemet, ^^ = ^
function decoderParametre(valeur) {
  return valeur.replace(/\^(\^|n|N|')/g, (_, c) => {
    if (c === '^') return '^';
    if (c === "'") return '"';
    return '\n';
  });
}

// Découpe "groupe.NOM;PARAM=x;PARAM2=y:valeur" ; null si la ligne n'a pas de ":"
function decouperLigne(ligne) {
  let entreGuillemets = false;
  const morceaux = [];
  let debut = 0;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (c === '"') entreGuillemets = !entreGuillemets;
    else if (!entreGuillemets && c === ';') {
      morceaux.push(ligne.slice(debut, i));
      debut = i + 1;
    } else if (!entreGuillemets && c === ':') {
      morceaux.push(ligne.slice(debut, i));
      const [nomComplet, ...params] = morceaux;
      const nom = nomComplet.split('.').pop().trim().toUpperCase();
      const parametres = {};
      for (const p of params) {
        const [cle, ...reste] = p.split('=');
        const valeur = reste.join('=').replace(/^"|"$/g, '');
        // vCard 2.1/3.0 : "TEL;CELL:..." sans "TYPE=" -> TYPE=CELL
        if (reste.length === 0) parametres.TYPE = cle.trim();
        else parametres[cle.trim().toUpperCase()] = decoderParametre(valeur);
      }
      return { nom, parametres, valeur: ligne.slice(i + 1) };
    }
  }
  return null;
}

// Découpe une valeur sur un séparateur (";" ou ",") qui n'est pas échappé par "\"
function separer(valeur, separateur) {
  const parties = [];
  let courant = '';
  for (let i = 0; i < valeur.length; i++) {
    const c = valeur[i];
    if (c === '\\' && i + 1 < valeur.length) {
      courant += c + valeur[i + 1];
      i++;
    } else if (c === separateur) {
      parties.push(courant);
      courant = '';
    } else {
      courant += c;
    }
  }
  parties.push(courant);
  return parties;
}

// Retire les échappements du texte : \\ \, \; \n (RFC 6350 §3.4)
function desechapper(valeur) {
  return valeur.replace(/\\([\\,;nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

// Une valeur multi-lignes devient une seule ligne (BaseProspect n'a qu'une ligne par champ)
function surUneLigne(texte) {
  return texte.replace(/\s*\n\s*/g, ' ').trim();
}

// Transforme les propriétés d'une carte en fiche ; renvoie { prospect, erreurs, avertissements }
function carteVersProspect(carte) {
  const erreurs = [];
  const avertissements = [];
  const champs = {};
  const telephones = [];
  const categories = [];
  const notes = [];
  let aUnN = false;

  for (const { nom, valeur } of carte.proprietes) {
    switch (nom) {
      case 'VERSION':
        if (!VERSIONS_ACCEPTEES.includes(valeur.trim())) {
          avertissements.push(`Version vCard ${valeur.trim()} non prévue (3.0 ou 4.0 attendue)`);
        }
        break;
      case 'N': {
        aUnN = true;
        const [nomFamille = '', prenom = ''] = separer(valeur, ';').map(desechapper);
        champs.nom = surUneLigne(nomFamille);
        champs.prenom = surUneLigne(prenom);
        break;
      }
      case 'CATEGORIES':
        for (const c of separer(valeur, ',').map(desechapper).map(surUneLigne)) {
          if (c) categories.push(c);
        }
        break;
      case 'ORG':
        if (!champs.entreprise) champs.entreprise = surUneLigne(desechapper(separer(valeur, ';')[0]));
        break;
      case 'TITLE':
        if (!champs.fonction) champs.fonction = surUneLigne(desechapper(valeur));
        break;
      case 'EMAIL':
        if (!champs.email) champs.email = surUneLigne(desechapper(valeur));
        break;
      case 'TEL': {
        // vCard 4.0 peut écrire le numéro sous forme d'URI : "tel:+33..."
        const numero = desechapper(valeur).trim().replace(/^tel:/i, '');
        if (numero) telephones.push(numero);
        break;
      }
      case 'NOTE': {
        const note = surUneLigne(desechapper(valeur));
        if (note) notes.push(note);
        break;
      }
      default:
        break; // propriétés inconnues ignorées (D-11)
    }
  }

  // D-14 : sans N, la carte est rejetée ; D-13 : une seule catégorie gardée ; D-04 : deux téléphones au plus
  if (!aUnN) erreurs.push('Propriété N absente : Nom et Prénom obligatoires');
  if (categories.length > 1) {
    avertissements.push(`Plusieurs catégories (${categories.join(', ')}) : seule "${categories[0]}" est gardée`);
  }
  if (telephones.length > 2) {
    avertissements.push(`${telephones.length} téléphones : seuls les 2 premiers sont gardés`);
  }

  const prospect = creerProspect({
    ...champs,
    domaine: categories[0] || '',
    telephone1: telephones[0],
    telephone2: telephones[1],
    remarque: notes.join('; '),
  });
  if (aUnN) erreurs.push(...validerProspect(prospect));
  return { prospect, erreurs, avertissements };
}

// Lit le texte d'un fichier vCard ; renvoie { prospects, erreurs, avertissements } (EF-01, SD1)
// Une carte invalide va dans erreurs ; un contenu sans aucune carte provoque une exception.
function parseVCard(texte) {
  const prospects = [];
  const erreurs = [];
  const avertissements = [];
  let carte = null;
  let nombreCartes = 0;

  function terminerCarte() {
    const resultat = carteVersProspect(carte);
    for (const a of resultat.avertissements) avertissements.push({ ligne: carte.ligne, message: a });
    if (resultat.erreurs.length > 0) {
      erreurs.push({ ligne: carte.ligne, message: resultat.erreurs.join(', ') });
    } else {
      prospects.push(resultat.prospect);
    }
    carte = null;
  }

  for (const { numero, texte: ligne } of deplierLignes(texte)) {
    const propriete = decouperLigne(ligne);
    if (!propriete) {
      avertissements.push({ ligne: numero, message: `Ligne ignorée (pas de ":") : "${ligne.trim()}"` });
      continue;
    }

    const valeur = propriete.valeur.trim().toUpperCase();
    if (propriete.nom === 'BEGIN' && valeur === 'VCARD') {
      if (carte) {
        erreurs.push({ ligne: carte.ligne, message: 'Carte sans END:VCARD' });
      }
      carte = { ligne: numero, proprietes: [] };
      nombreCartes++;
    } else if (propriete.nom === 'END' && valeur === 'VCARD') {
      if (carte) terminerCarte();
      else avertissements.push({ ligne: numero, message: 'END:VCARD sans BEGIN:VCARD' });
    } else if (carte) {
      carte.proprietes.push(propriete);
    } else {
      avertissements.push({ ligne: numero, message: `Ligne hors d'une carte ignorée : "${ligne.trim()}"` });
    }
  }

  if (carte) erreurs.push({ ligne: carte.ligne, message: 'Carte sans END:VCARD' });
  if (nombreCartes === 0) {
    throw new Error('Contenu vCard inexploitable : aucune carte BEGIN:VCARD trouvée');
  }
  return { prospects, erreurs, avertissements };
}

// --- Écriture ---

const VERSION_ECRITE = '4.0';
const OCTETS_PAR_LIGNE = 75; // RFC 6350 §3.2 : lignes de 75 octets au plus, sans le CRLF

// Échappe un texte pour une valeur vCard : \ , ; et retour à la ligne (RFC 6350 §3.4)
function echapper(texte) {
  return String(texte ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
    .replace(/\r\n|\n|\r/g, '\\n');
}

// Coupe une ligne trop longue en morceaux de 75 octets au plus ; chaque suite commence
// par un espace (RFC 6350 §3.2). On coupe entre deux caractères, jamais au milieu d'un "é".
function plierLigne(ligne) {
  const morceaux = [];
  let courant = '';
  let octets = 0;
  for (const c of ligne) {
    const taille = Buffer.byteLength(c, 'utf8');
    if (octets + taille > OCTETS_PAR_LIGNE) {
      morceaux.push(courant);
      courant = ' ';
      octets = 1;
    }
    courant += c;
    octets += taille;
  }
  morceaux.push(courant);
  return morceaux;
}

// Transforme une fiche en lignes vCard 4.0 ; les champs vides ne sont pas écrits
// Ordre imposé par la grammaire du CdC : N, FN, CATEGORIES, puis les champs facultatifs (D-51)
function prospectVersCarte(p) {
  const lignes = [
    'BEGIN:VCARD',
    `VERSION:${VERSION_ECRITE}`,
    `N:${echapper(p.nom)};${echapper(p.prenom)};;;`,
    `FN:${echapper(`${p.prenom} ${p.nom}`.trim())}`,
    `CATEGORIES:${echapper(p.domaine)}`,
  ];
  if (p.entreprise) lignes.push(`ORG:${echapper(p.entreprise)}`);
  if (p.fonction) lignes.push(`TITLE:${echapper(p.fonction)}`);
  // Format du CdC : "TEL:" suivi du numéro
  for (const tel of [p.telephone1, p.telephone2]) {
    if (tel) lignes.push(`TEL:${tel}`);
  }
  if (p.email) lignes.push(`EMAIL:${echapper(p.email)}`);
  if (p.remarque) lignes.push(`NOTE:${echapper(p.remarque)}`);
  lignes.push('END:VCARD');
  return lignes;
}

// Écrit des fiches au format vCard 4.0 (EF-05, SD3) : une carte par fiche, fins de ligne CRLF
function ecrireVCard(prospects) {
  const lignes = prospects.flatMap(prospectVersCarte).flatMap(plierLigne);
  return `${lignes.join('\r\n')}\r\n`;
}

module.exports = { parseVCard, ecrireVCard };
