'use strict';

const P = require('../src/Prospect');

describe('Prospect - création', () => {
  it('remplit les champs absents avec "" et retire les espaces', () => {
    const p = P.creerProspect({ nom: ' Smith ', prenom: 'Dan', domaine: 'Transport' });
    expect(p.nom).toBe('Smith');
    expect(p.email).toBe('');
    expect(Object.keys(p)).toEqual(P.CHAMPS);
  });

  it('normalise les téléphones (+33, espaces, points)', () => {
    const p = P.creerProspect({ telephone1: '+33 6 12 00 11 33', telephone2: '03.25.48.76.12' });
    expect(p.telephone1).toBe('0612001133');
    expect(p.telephone2).toBe('0325487612');
  });

  it('remonte le téléphone 2 en téléphone 1 si le 1 est vide', () => {
    const p = P.creerProspect({ telephone2: '0612001133' });
    expect(p.telephone1).toBe('0612001133');
    expect(p.telephone2).toBe('');
  });
});

describe('Prospect - validation (EF-04)', () => {
  it('accepte une fiche avec Nom, Prénom et Domaine', () => {
    const p = P.creerProspect({ nom: 'Balin', prenom: 'Noemie', domaine: 'Permanence Téléphonique' });
    expect(P.validerProspect(p)).toEqual([]);
  });

  it('signale chaque champ obligatoire manquant', () => {
    const erreurs = P.validerProspect(P.creerProspect({ nom: 'Balin' }));
    expect(erreurs.length).toBe(2);
    expect(erreurs[0]).toContain('Prénom');
    expect(erreurs[1]).toContain('Domaine');
  });
});

describe('Prospect - équivalence (SD2)', () => {
  const a = P.creerProspect({ nom: 'Parc', prenom: 'Marie', domaine: 'Portiques de sécurité', entreprise: 'OpenClose' });

  it('ignore casse, accents et espaces', () => {
    const b = P.creerProspect({ nom: 'PARC', prenom: ' marie', domaine: 'Portiques  de securite' });
    expect(P.sontDoublons(a, b)).toBeTrue();
  });

  it('ne considère pas comme doublons deux domaines différents', () => {
    const b = P.creerProspect({ nom: 'Parc', prenom: 'Marie', domaine: 'Transport' });
    expect(P.sontDoublons(a, b)).toBeFalse();
    expect(P.clePersonne(a)).toBe(P.clePersonne(b));
  });
});

describe('Prospect - remarques', () => {
  it('découpe plusieurs notes séparées par ";"', () => {
    const notes = P.parseRemarques('12/04/23 - OK, transfert service contrat; 20/05/23 - Contrat');
    expect(notes).toEqual([
      { date: '2023-04-12', dateTexte: '12/04/23', texte: 'OK, transfert service contrat' },
      { date: '2023-05-20', dateTexte: '20/05/23', texte: 'Contrat' },
    ]);
  });

  it('accepte ":" comme séparateur et les années sur 4 chiffres', () => {
    expect(P.parseRemarques('12/10/2025 : Relancer, souhaite intégrer l\'annuaire.')[0])
      .toEqual({ date: '2025-10-12', dateTexte: '12/10/2025', texte: 'Relancer, souhaite intégrer l\'annuaire.' });
  });

  it('garde une note sans date avec date = null', () => {
    expect(P.parseRemarques('à rappeler')).toEqual([{ date: null, dateTexte: '', texte: 'à rappeler' }]);
  });

  it('considère une date impossible comme absente', () => {
    expect(P.parseRemarques('31/02/24 - test')[0].date).toBeNull();
  });

  it('renvoie [] pour une remarque vide', () => {
    expect(P.parseRemarques('')).toEqual([]);
  });

  it('fusionne en ordre chronologique sans répéter les notes identiques', () => {
    const r = P.fusionnerRemarques('18/11/22 - en discussion', '12/04/23 - OK; 18/11/22 - en discussion');
    expect(r).toBe('18/11/22 - en discussion; 12/04/23 - OK');
  });
});
