'use strict';

const { creerProspect } = require('../src/Prospect');
const { fusionner, appliquerDecision } = require('../src/doublons');
const { preparerImport } = require('../src/import');

const BOISSONS = 'Boissons et fontaine à eau';

// Fiche Smith Dan telle qu'elle est dans data/BoissonsEtFontaineAEau.bp
const smithBase = () => creerProspect({
  nom: 'Smith', prenom: 'Dan', domaine: BOISSONS, entreprise: 'Sodexim',
  fonction: 'Conseiller clientèle', email: 'smithd@centre.fr', telephone1: '0612001133',
  remarque: '12/04/23 - OK, transfert service contrat; 20/05/23 - Contrat',
});

// Même personne venant du téléphone : nouvel email, pas d'entreprise, nouvelle remarque
const smithVcard = () => creerProspect({
  nom: 'SMITH', prenom: 'dan', domaine: 'boissons et fontaine a eau',
  email: 'dan.smith@sodexim.fr', telephone1: '0612001133',
  remarque: '03/11/25 - Relance téléphonique',
});

const alberti = () => creerProspect({ nom: 'Alberti', prenom: 'Alexandre', domaine: BOISSONS });

describe('Doublons - fusion (D-42)', () => {
  it('prend la valeur du vCard quand elle n\'est pas vide', () => {
    expect(fusionner(smithBase(), smithVcard()).email).toBe('dan.smith@sodexim.fr');
  });

  it('garde la valeur de la base quand celle du vCard est vide', () => {
    const fiche = fusionner(smithBase(), smithVcard());
    expect(fiche.entreprise).toBe('Sodexim');
    expect(fiche.fonction).toBe('Conseiller clientèle');
  });

  it('garde le domaine de la base', () => {
    expect(fusionner(smithBase(), smithVcard()).domaine).toBe(BOISSONS);
  });

  it('réunit les remarques dans l\'ordre des dates', () => {
    expect(fusionner(smithBase(), smithVcard()).remarque)
      .toBe('12/04/23 - OK, transfert service contrat; 20/05/23 - Contrat; 03/11/25 - Relance téléphonique');
  });

  it('ne répète pas une remarque présente des deux côtés', () => {
    const importe = creerProspect({ ...smithVcard(), remarque: '20/05/23 - Contrat' });
    expect(fusionner(smithBase(), importe).remarque)
      .toBe('12/04/23 - OK, transfert service contrat; 20/05/23 - Contrat');
  });
});

describe('Doublons - choix du responsable (D-41)', () => {
  let base;
  let doublon;

  beforeEach(() => {
    base = [alberti(), smithBase()];
    doublon = { importe: smithVcard(), existants: [base[1]] };
  });

  it('garder-base : la base ne change pas', () => {
    expect(appliquerDecision(base, doublon, 'garder-base')).toEqual(base);
  });

  it('attente : la base ne change pas', () => {
    expect(appliquerDecision(base, doublon, 'attente')).toEqual(base);
  });

  it('garder-vcard : la fiche de la base est remplacée par celle du vCard, au même endroit', () => {
    const resultat = appliquerDecision(base, doublon, 'garder-vcard');
    expect(resultat.length).toBe(2);
    expect(resultat[1].email).toBe('dan.smith@sodexim.fr');
    expect(resultat[1].entreprise).toBe('');
    expect(resultat[1].domaine).toBe(BOISSONS);
  });

  it('fusionner : la fiche de la base est remplacée par la fusion', () => {
    const resultat = appliquerDecision(base, doublon, 'fusionner');
    expect(resultat.length).toBe(2);
    expect(resultat[1]).toEqual(fusionner(smithBase(), smithVcard()));
  });

  it('ne modifie pas la liste reçue', () => {
    const copie = [...base];
    appliquerDecision(base, doublon, 'fusionner');
    expect(base).toEqual(copie);
  });

  it('refuse une décision inconnue', () => {
    expect(() => appliquerDecision(base, doublon, 'supprimer')).toThrowError(/Décision inconnue/);
  });

  it('signale une fiche existante absente de la base', () => {
    const autre = { importe: smithVcard(), existants: [smithBase()] };
    expect(() => appliquerDecision(base, autre, 'fusionner')).toThrowError(/introuvable/);
  });
});

describe('Doublons - plusieurs fiches existantes (D-46)', () => {
  // Comme Parc Marie, présente 3 fois dans data/PortiquesDeSecurite.bp
  const parc = (remarque) => creerProspect({
    nom: 'Parc', prenom: 'Marie', domaine: 'Portiques de sécurité', remarque,
  });

  it('n\'agit que sur la première fiche du groupe', () => {
    const base = [
      parc('10/09/25 - Prise de contact septembre 2025'),
      parc('01/09/24 - Prise de contact septembre 2024'),
      parc('08/09/23 - Prise de contact septembre 2023'),
    ];
    const doublon = { importe: parc('02/12/26 - Rendez-vous'), existants: [base[0], base[1], base[2]] };
    const resultat = appliquerDecision(base, doublon, 'fusionner');
    expect(resultat.length).toBe(3);
    expect(resultat[0].remarque).toBe('10/09/25 - Prise de contact septembre 2025; 02/12/26 - Rendez-vous');
    expect(resultat[1]).toBe(base[1]);
    expect(resultat[2]).toBe(base[2]);
  });
});

describe('Doublons - avec l\'import (preparerImport)', () => {
  it('applique une décision sur un doublon trouvé par l\'import', () => {
    const { base, enAttente } = preparerImport([alberti(), smithBase()], [smithVcard()]);
    expect(enAttente.length).toBe(1);
    const resultat = appliquerDecision(base, enAttente[0], 'fusionner');
    expect(resultat.length).toBe(2);
    expect(resultat[1].email).toBe('dan.smith@sodexim.fr');
  });
});

describe('Doublons - présentation au responsable', () => {
  const { formaterDoublon } = require('../src/doublons');

  it('affiche la fiche du vCard puis celle de la base, sans les champs vides', () => {
    const texte = formaterDoublon({ importe: smithVcard(), existants: [smithBase()] }, 1, 3);
    expect(texte.split('\n')[0]).toBe('Doublon 1/3 : SMITH dan (boissons et fontaine a eau)');
    expect(texte).toContain('  Fiche du vCard :\n    Nom : SMITH');
    expect(texte).toContain('  Fiche dans BaseProspect :\n    Nom : Smith');
    expect(texte).not.toContain('Fonction : \n');
  });

  it('numérote les fiches existantes et indique celle qui sera modifiée (D-46)', () => {
    const texte = formaterDoublon({ importe: smithVcard(), existants: [smithBase(), smithBase()] }, 1, 1);
    expect(texte).toContain('Fiche 1/2 dans BaseProspect (celle qui sera modifiée) :');
    expect(texte).toContain('Fiche 2/2 dans BaseProspect :');
  });
});