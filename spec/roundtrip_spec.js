'use strict';

const fs = require('fs');
const path = require('path');
const { creerProspect } = require('../src/Prospect');
const { lireFichiersBP } = require('../src/baseProspect');
const { ecrireVCard, parseVCard } = require('../src/vcard');

const DATA = path.join(__dirname, '..', 'data');
const fichiersData = () => fs.readdirSync(DATA)
  .filter((f) => f.endsWith('.bp'))
  .map((f) => path.join(DATA, f));

// Écrit les fiches en vCard puis les relit
const allerRetour = (prospects) => parseVCard(ecrireVCard(prospects));

describe('Aller-retour BaseProspect -> vCard -> BaseProspect', () => {
  it('ne perd rien sur chacun des fichiers de data/', () => {
    for (const fichier of fichiersData()) {
      const avant = lireFichiersBP([fichier]).registre.tous();
      if (avant.length === 0) continue; // section vide : rien à exporter en vCard
      const apres = allerRetour(avant);
      expect(apres.erreurs).withContext(fichier).toEqual([]);
      expect(apres.avertissements).withContext(fichier).toEqual([]);
      expect(apres.prospects).withContext(fichier).toEqual(avant);
    }
  });

  it('ne perd rien sur toutes les fiches de data/ réunies', () => {
    const avant = lireFichiersBP(fichiersData()).registre.tous();
    expect(avant.length).toBeGreaterThan(0);
    expect(allerRetour(avant).prospects).toEqual(avant);
  });

  it('garde une remarque longue avec accents, virgules et points-virgules', () => {
    const p = creerProspect({
      nom: 'Élise', prenom: 'Bérénice', domaine: 'Sécurité électronique',
      entreprise: 'Société, Fils & Cie', fonction: 'Directrice; achats',
      email: 'b.elise@exemple.fr', telephone1: '0612345678', telephone2: '0325487612',
      remarque: `12/04/23 - ${'Rappel très détaillé '.repeat(10)}; 20/05/23 - Contrat signé, à suivre`,
    });
    expect(allerRetour([p]).prospects).toEqual([p]);
  });

  it('garde une fiche avec seulement les champs obligatoires', () => {
    const p = creerProspect({ nom: 'Snok', prenom: 'Jim', domaine: 'Boissons et fontaine à eau' });
    expect(allerRetour([p]).prospects).toEqual([p]);
  });
});

describe('Format vCard écrit', () => {
  const texte = () => ecrireVCard(lireFichiersBP(fichiersData()).registre.tous());

  it('est en vCard 4.0 avec une carte par fiche', () => {
    const t = texte();
    const nombre = lireFichiersBP(fichiersData()).registre.taille();
    expect(t.match(/^BEGIN:VCARD$/gm).length).toBe(nombre);
    expect(t.match(/^VERSION:4\.0\r$/gm).length).toBe(nombre);
  });

  it('n\'a aucune ligne de plus de 75 octets (RFC 6350 §3.2)', () => {
    const p = creerProspect({
      nom: 'Long', prenom: 'Texte', domaine: 'Transport', remarque: 'é'.repeat(200),
    });
    const lignes = `${texte()}${ecrireVCard([p])}`.split('\r\n');
    for (const ligne of lignes) {
      expect(Buffer.byteLength(ligne, 'utf8')).withContext(ligne).toBeLessThanOrEqual(75);
    }
  });

  it('utilise des fins de ligne CRLF', () => {
    const t = texte();
    expect(t.endsWith('\r\n')).toBeTrue();
    expect(t.replace(/\r\n/g, '').includes('\n')).toBeFalse();
  });
});
