'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  parseBaseProspect, lireFichiersBP, formaterBaseProspect, ecrireBaseProspect,
} = require('../src/baseProspect');
const Registre = require('../src/Registre');
const { creerProspect } = require('../src/Prospect');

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

describe('BaseProspect - écriture', () => {
  const registreExemple = () => new Registre(
    [creerProspect({ nom: 'Balin', prenom: 'Noemie', domaine: 'Permanence Téléphonique', telephone1: '0325487612' })],
    ['Cession et transmission entreprise'],
  );

  it('écrit les sections, les champs dans l\'ordre et END', () => {
    const texte = formaterBaseProspect(registreExemple());
    expect(texte).toBe([
      '### Domaine : Cession et transmission entreprise',
      '### Domaine : Permanence Téléphonique',
      'Nom : Balin',
      'Prénom : Noemie',
      'Entreprise :',
      'Fonction :',
      'Email :',
      'Téléphone1 : 0325487612',
      'Téléphone2 :',
      'Remarque :',
      'END',
      '',
    ].join('\r\n'));
  });

  it('utilise des fins de ligne Windows (ENF-03)', () => {
    const texte = formaterBaseProspect(registreExemple());
    expect(texte.split('\n').every((l, i, t) => i === t.length - 1 || l.endsWith('\r'))).toBeTrue();
  });

  it('relit sans perte ce qu\'elle a écrit, sur toutes les données de data/', () => {
    const avant = lireFichiersBP(tousLesFichiers()).registre;
    const apres = parseBaseProspect(formaterBaseProspect(avant));
    expect(apres.erreurs).toEqual([]);
    expect(apres.registre.domaines()).toEqual(avant.domaines());
    expect(apres.registre.tous()).toEqual(avant.tous());
  });

  describe('dans un fichier', () => {
    let dossier;
    beforeEach(() => { dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); });
    afterEach(() => { fs.rmSync(dossier, { recursive: true, force: true }); });

    it('crée le fichier sans sauvegarde s\'il n\'existait pas', () => {
      const chemin = path.join(dossier, 'base.bp');
      const resultat = ecrireBaseProspect(registreExemple(), chemin);
      expect(resultat.sauvegarde).toBeNull();
      expect(fs.existsSync(chemin)).toBeTrue();
      expect(fs.existsSync(`${chemin}.bak`)).toBeFalse();
    });

    it('copie l\'ancien fichier en .bak avant de le réécrire (D-31)', () => {
      const chemin = path.join(dossier, 'base.bp');
      fs.writeFileSync(chemin, 'ancien contenu');
      const resultat = ecrireBaseProspect(registreExemple(), chemin);
      expect(resultat.sauvegarde).toBe(`${chemin}.bak`);
      expect(fs.readFileSync(`${chemin}.bak`, 'utf8')).toBe('ancien contenu');
      expect(fs.readFileSync(chemin, 'utf8')).toContain('Nom : Balin');
    });
  });
});
