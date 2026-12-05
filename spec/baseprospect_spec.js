'use strict';

const fs = require('fs');
const path = require('path');
const { parseBaseProspect, lireFichiersBP } = require('../src/baseProspect');

const DATA = path.join(__dirname, '..', 'data');
const lire = (nom) => fs.readFileSync(path.join(DATA, nom), 'utf8');
const tousLesFichiers = () => fs.readdirSync(DATA)
  .filter((f) => f.endsWith('.bp'))
  .map((f) => path.join(DATA, f));

describe('BaseProspect - lecture des données de référence', () => {
  it('lit les 4 fiches de Boissons et fontaine à eau', () => {
    const { registre, erreurs } = parseBaseProspect(lire('BoissonsEtFontaineAEau.bp'));
    expect(erreurs).toEqual([]);
    expect(registre.taille()).toBe(4);
    expect(registre.domaines()).toEqual(['Boissons et fontaine à eau']);
    expect(registre.tous()[0]).toEqual(jasmine.objectContaining({
      nom: 'Alberti', prenom: 'Alexandre', entreprise: 'ClearWater', telephone1: '0998099877',
    }));
  });

  it('garde la remarque vide et le numéro à 11 chiffres de Snok (D-21)', () => {
    const { registre } = parseBaseProspect(lire('BoissonsEtFontaineAEau.bp'));
    const snok = registre.chercherPersonne('Snok', 'Jim')[0];
    expect(snok.remarque).toBe('');
    expect(snok.telephone1).toBe('06127269911');
  });

  it('garde le ":" à l\'intérieur d\'une remarque', () => {
    const { registre } = parseBaseProspect(lire('BoissonsEtFontaineAEau.bp'));
    expect(registre.tous()[0].remarque).toBe('12/10/25 : Relancer, souhaite intégrer l\'annuaire.');
  });

  it('accepte une section sans fiche (D-21)', () => {
    const { registre, erreurs } = parseBaseProspect(lire('CessionEtTransmissionEntreprise.bp'));
    expect(erreurs).toEqual([]);
    expect(registre.taille()).toBe(0);
    expect(registre.domaines()).toEqual(['Cession et transmission entreprise']);
  });

  it('lit les 6 fichiers de data/ sans erreur', () => {
    const { registre, erreurs } = lireFichiersBP(tousLesFichiers());
    expect(erreurs).toEqual([]);
    expect(registre.taille()).toBe(11);
    expect(registre.domaines().length).toBe(6);
  });
});

describe('BaseProspect - cas d\'erreur', () => {
  it('rejette une fiche sans prénom avec son numéro de ligne (D-22)', () => {
    const texte = '### Domaine : Transport\nNom : Smith\nEmail : a@b.fr\nNom : Balin\nPrénom : Noemie\nEND';
    const { registre, erreurs } = parseBaseProspect(texte);
    expect(registre.taille()).toBe(1);
    expect(erreurs.length).toBe(1);
    expect(erreurs[0].ligne).toBe(2);
    expect(erreurs[0].message).toContain('Prénom');
  });

  it('rejette une fiche placée avant toute section', () => {
    const { registre, erreurs } = parseBaseProspect('Nom : Smith\nPrénom : Dan\nEND');
    expect(registre.taille()).toBe(0);
    expect(erreurs[0].ligne).toBe(1);
  });

  it('commence une nouvelle fiche quand un champ est répété sans "Nom :"', () => {
    const texte = '### Domaine : Transport\nNom : Smith\nPrénom : Dan\nPrénom : Jim\nEND';
    const { registre, erreurs } = parseBaseProspect(texte);
    expect(registre.taille()).toBe(1);
    expect(erreurs[0].ligne).toBe(4);
  });

  it('signale une ligne non reconnue et continue', () => {
    const texte = '### Domaine : Transport\nNom : Smith\nPrénom : Dan\nn\'importe quoi\nEND';
    const { registre, erreurs } = parseBaseProspect(texte);
    expect(registre.taille()).toBe(1);
    expect(erreurs[0].ligne).toBe(4);
  });

  it('lit plusieurs sections dans un même fichier', () => {
    const texte = '### Domaine : Transport\nNom : A\nPrénom : B\n### Domaine : Nettoyage de locaux\nNom : C\nPrénom : D\nEND';
    const { registre } = parseBaseProspect(texte);
    expect(registre.parDomaine('Transport').length).toBe(1);
    expect(registre.parDomaine('Nettoyage de locaux').length).toBe(1);
  });

  it('signale un fichier introuvable', () => {
    expect(() => lireFichiersBP(['data/inexistant.bp'])).toThrowError(/introuvable/);
  });
});
