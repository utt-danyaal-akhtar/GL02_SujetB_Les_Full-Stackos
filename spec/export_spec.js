'use strict';

const Registre = require('../src/Registre');
const { creerProspect } = require('../src/Prospect');
const { filtrerParDomaines, exporterVCard } = require('../src/export');

// Fausse écriture vCard (la vraie est dans vcard.js, partie A)
const fausseEcriture = (fiches) => fiches.map((p) => `${p.nom} ${p.prenom}`).join('\n');

const registre = () => new Registre([
  creerProspect({ nom: 'Smith', prenom: 'Dan', domaine: 'Boissons et fontaine à eau' }),
  creerProspect({ nom: 'Parc', prenom: 'Marie', domaine: 'Portiques de sécurité' }),
  creerProspect({ nom: 'Duchemin', prenom: 'Frederic', domaine: 'Portiques de sécurité' }),
], ['Cession et transmission entreprise']);

describe('Export - filtre par domaine (D-50)', () => {
  it('garde les fiches d\'un domaine', () => {
    const fiches = filtrerParDomaines(registre(), ['Portiques de sécurité']);
    expect(fiches.map((p) => p.nom)).toEqual(['Parc', 'Duchemin']);
  });

  it('accepte plusieurs domaines', () => {
    expect(filtrerParDomaines(registre(), ['Portiques de sécurité', 'Boissons et fontaine à eau']).length).toBe(3);
  });

  it('ne tient pas compte des accents ni des majuscules', () => {
    expect(filtrerParDomaines(registre(), ['PORTIQUES DE SECURITE']).length).toBe(2);
  });

  it('prend tous les domaines si aucun n\'est demandé', () => {
    expect(filtrerParDomaines(registre(), []).length).toBe(3);
  });

  it('refuse un domaine inconnu et liste les domaines disponibles (D-52)', () => {
    expect(() => filtrerParDomaines(registre(), ['Transport']))
      .toThrowError(/Domaine inconnu : Transport.*Portiques de sécurité/);
  });
});

describe('Export - vCard', () => {
  it('écrit les fiches sélectionnées et donne leur nombre', () => {
    const resultat = exporterVCard(registre(), ['Portiques de sécurité'], fausseEcriture);
    expect(resultat).toEqual({ texte: 'Parc Marie\nDuchemin Frederic', nombre: 2 });
  });

  it('refuse un export vide (D-52)', () => {
    expect(() => exporterVCard(registre(), ['Cession et transmission entreprise'], fausseEcriture))
      .toThrowError(/Aucune fiche/);
  });
});
