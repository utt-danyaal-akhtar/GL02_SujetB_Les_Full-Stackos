'use strict';

const { parseVCard } = require('../src/vcard');

// Construit un texte vCard avec des fins de ligne Windows
const vcf = (...lignes) => `${lignes.join('\r\n')}\r\n`;

const carteSmith = () => vcf(
  'BEGIN:VCARD',
  'VERSION:4.0',
  'N:Smith;Dan;;;',
  'FN:Dan Smith',
  'CATEGORIES:Boissons et fontaine à eau',
  'ORG:Sodexim',
  'TITLE:Conseiller clientèle',
  'EMAIL:smithd@centre.fr',
  'TEL:0612001133',
  'NOTE:12/04/23 - OK\\, transfert service contrat; 20/05/23 - Contrat',
  'END:VCARD',
);

describe('vCard - lecture d\'une carte', () => {
  it('lit tous les champs d\'une carte 4.0', () => {
    const { prospects, erreurs } = parseVCard(carteSmith());
    expect(erreurs).toEqual([]);
    expect(prospects).toEqual([{
      nom: 'Smith',
      prenom: 'Dan',
      domaine: 'Boissons et fontaine à eau',
      entreprise: 'Sodexim',
      fonction: 'Conseiller clientèle',
      email: 'smithd@centre.fr',
      telephone1: '0612001133',
      telephone2: '',
      remarque: '12/04/23 - OK, transfert service contrat; 20/05/23 - Contrat',
    }]);
  });

  it('accepte une carte 3.0 avec des paramètres sans TYPE= (D-10)', () => {
    const { prospects, avertissements } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:3.0', 'N:Balin;Noemie;;;', 'CATEGORIES:Permanence Téléphonique',
      'TEL;CELL:03 25 48 76 12', 'END:VCARD',
    ));
    expect(prospects[0].telephone1).toBe('0325487612');
    expect(avertissements).toEqual([]);
  });

  it('accepte les fins de ligne Linux', () => {
    const texte = carteSmith().replace(/\r\n/g, '\n');
    expect(parseVCard(texte).prospects.length).toBe(1);
  });
});

describe('vCard - format (D-11)', () => {
  it('recolle une ligne pliée', () => {
    const { prospects } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Smith;Dan;;;', 'CATEGORIES:Boissons et fon',
      ' taine à eau', 'END:VCARD',
    ));
    expect(prospects[0].domaine).toBe('Boissons et fontaine à eau');
  });

  it('lit les paramètres, les groupes et les numéros en URI', () => {
    const { prospects } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Parc;Marie;;;', 'CATEGORIES:Portiques de sécurité',
      'item1.EMAIL;TYPE=work:marie.parc@direct.com.uk',
      'TEL;VALUE=uri;TYPE="voice,cell":tel:+33612000033',
      'END:VCARD',
    ));
    expect(prospects[0].email).toBe('marie.parc@direct.com.uk');
    expect(prospects[0].telephone1).toBe('0612000033');
  });

  it('retire les échappements \\, \\; et \\\\', () => {
    const { prospects } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Dalin;Isabelle;;;', 'CATEGORIES:Transport',
      'ORG:Air\\;Pack;Export', 'NOTE:Chemin C:\\\\dossier\\, à voir', 'END:VCARD',
    ));
    expect(prospects[0].entreprise).toBe('Air;Pack');
    expect(prospects[0].remarque).toBe('Chemin C:\\dossier, à voir');
  });

  it('met une note sur plusieurs lignes sur une seule ligne', () => {
    const { prospects } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Snok;Jim;;;', 'CATEGORIES:Transport',
      'NOTE:12/04/23 - appel\\nrappeler lundi', 'END:VCARD',
    ));
    expect(prospects[0].remarque).toBe('12/04/23 - appel rappeler lundi');
  });

  it('ignore les propriétés inconnues', () => {
    const { prospects, avertissements } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Smith;Dan;;;', 'CATEGORIES:Transport',
      'PHOTO:data:image/png;base64,AAAA', 'BDAY:19800101', 'END:VCARD',
    ));
    expect(prospects.length).toBe(1);
    expect(avertissements).toEqual([]);
  });

  it('lit plusieurs cartes dans un même fichier', () => {
    const { prospects } = parseVCard(carteSmith() + carteSmith().replace('N:Smith;Dan', 'N:Snok;Jim'));
    expect(prospects.map((p) => p.nom)).toEqual(['Smith', 'Snok']);
  });
});

describe('vCard - avertissements', () => {
  it('garde 2 téléphones sur 3 avec un avertissement (D-04)', () => {
    const { prospects, avertissements } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Smith;Dan;;;', 'CATEGORIES:Transport',
      'TEL:0611111111', 'TEL:0622222222', 'TEL:0633333333', 'END:VCARD',
    ));
    expect(prospects[0].telephone1).toBe('0611111111');
    expect(prospects[0].telephone2).toBe('0622222222');
    expect(avertissements[0].message).toContain('3 téléphones');
  });

  it('garde la première de plusieurs catégories avec un avertissement (D-13)', () => {
    const { prospects, avertissements } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Smith;Dan;;;', 'CATEGORIES:Transport,Nettoyage de locaux', 'END:VCARD',
    ));
    expect(prospects[0].domaine).toBe('Transport');
    expect(avertissements[0].message).toContain('Plusieurs catégories');
  });

  it('signale une version inattendue sans rejeter la carte', () => {
    const { prospects, avertissements } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:2.1', 'N:Smith;Dan;;;', 'CATEGORIES:Transport', 'END:VCARD',
    ));
    expect(prospects.length).toBe(1);
    expect(avertissements[0].message).toContain('2.1');
  });
});

describe('vCard - rejets (EF-04)', () => {
  it('rejette une carte sans N, avec sa ligne (D-14)', () => {
    const { prospects, erreurs } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'FN:Dan Smith', 'CATEGORIES:Transport', 'END:VCARD',
    ));
    expect(prospects).toEqual([]);
    expect(erreurs).toEqual([{ ligne: 1, message: jasmine.stringContaining('N absente') }]);
  });

  it('rejette une carte sans CATEGORIES (D-13)', () => {
    const { prospects, erreurs } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Smith;Dan;;;', 'END:VCARD',
    ));
    expect(prospects).toEqual([]);
    expect(erreurs[0].message).toContain('Domaine');
  });

  it('rejette une carte avec un prénom vide', () => {
    const { erreurs } = parseVCard(vcf(
      'BEGIN:VCARD', 'VERSION:4.0', 'N:Smith;;;;', 'CATEGORIES:Transport', 'END:VCARD',
    ));
    expect(erreurs[0].message).toContain('Prénom');
  });

  it('rejette une carte sans END:VCARD et garde les autres', () => {
    const texte = vcf('BEGIN:VCARD', 'VERSION:4.0', 'N:Snok;Jim;;;', 'CATEGORIES:Transport') + carteSmith();
    const { prospects, erreurs } = parseVCard(texte);
    expect(prospects.map((p) => p.nom)).toEqual(['Smith']);
    expect(erreurs).toEqual([{ ligne: 1, message: 'Carte sans END:VCARD' }]);
  });

  it('refuse un contenu sans aucune carte', () => {
    expect(() => parseVCard('ceci n\'est pas un vCard')).toThrowError(/inexploitable/);
    expect(() => parseVCard('')).toThrowError(/inexploitable/);
  });
});

describe('vCard - écriture (D-51)', () => {
  const { ecrireVCard } = require('../src/vcard');
  const { creerProspect } = require('../src/Prospect');

  it('écrit les lignes dans l\'ordre de la grammaire du CdC', () => {
    const p = creerProspect({
      nom: 'Parc', prenom: 'Marie', domaine: 'Portiques de sécurité', entreprise: 'OpenClose',
      fonction: 'Responsable export', email: 'marie.parc@direct.com.uk',
      telephone1: '0998099877', telephone2: '0612000033', remarque: '10/09/25 - Prise de contact',
    });
    expect(ecrireVCard([p])).toBe([
      'BEGIN:VCARD',
      'VERSION:4.0',
      'N:Parc;Marie;;;',
      'FN:Marie Parc',
      'CATEGORIES:Portiques de sécurité',
      'ORG:OpenClose',
      'TITLE:Responsable export',
      'TEL:0998099877',
      'TEL:0612000033',
      'EMAIL:marie.parc@direct.com.uk',
      'NOTE:10/09/25 - Prise de contact',
      'END:VCARD',
      '',
    ].join('\r\n'));
  });

  it('n\'écrit pas les champs vides', () => {
    const texte = ecrireVCard([creerProspect({ nom: 'Snok', prenom: 'Jim', domaine: 'Transport' })]);
    expect(texte).not.toMatch(/ORG|TITLE|TEL|EMAIL|NOTE/);
  });

  it('échappe les virgules, points-virgules et barres obliques inverses', () => {
    const B = String.fromCharCode(92); // barre oblique inverse
    const texte = ecrireVCard([creerProspect({
      nom: 'Smith', prenom: 'Dan', domaine: 'Transport', entreprise: 'Air;Pack', remarque: `OK, voir C:${B}dossier`,
    })]);
    expect(texte).toContain(`ORG:Air${B};Pack`);
    expect(texte).toContain(`NOTE:OK${B}, voir C:${B}${B}dossier`);
  });
});
