'use strict';

const Registre = require('../src/Registre');
const { creerProspect } = require('../src/Prospect');

const smith = () => creerProspect({ nom: 'Smith', prenom: 'Dan', domaine: 'Boissons et fontaine à eau' });
const duchemin = (domaine) => creerProspect({ nom: 'Duchemin', prenom: 'Frederic', domaine });

describe('Registre', () => {
  it('ajoute des fiches et les compte', () => {
    const r = new Registre();
    r.ajouter(smith());
    r.ajouter(duchemin('Portiques de sécurité'));
    expect(r.taille()).toBe(2);
    expect(r.tous().length).toBe(2);
  });

  it('crée le domaine d\'une fiche s\'il n\'existe pas', () => {
    const r = new Registre();
    r.ajouter(smith());
    expect(r.domaines()).toEqual(['Boissons et fontaine à eau']);
  });

  it('garde les domaines vides passés au constructeur', () => {
    const r = new Registre([], ['Cession et transmission entreprise']);
    expect(r.domaines()).toEqual(['Cession et transmission entreprise']);
    expect(r.taille()).toBe(0);
  });

  it('range une fiche dans le domaine existant même écrit autrement (D-32)', () => {
    const r = new Registre([], ['Portiques de sécurité']);
    const fiche = r.ajouter(duchemin('PORTIQUES DE SECURITE'));
    expect(r.domaines().length).toBe(1);
    expect(fiche.domaine).toBe('Portiques de sécurité');
  });

  it('refuse une fiche invalide (EF-04)', () => {
    const r = new Registre();
    expect(() => r.ajouter(creerProspect({ nom: 'Smith' }))).toThrowError(/Fiche invalide/);
  });

  it('trouve les fiches d\'un domaine sans tenir compte des accents', () => {
    const r = new Registre([smith(), duchemin('Portiques de sécurité')]);
    expect(r.parDomaine('portiques de securite').length).toBe(1);
  });

  it('supprime une fiche précise', () => {
    const r = new Registre([smith()]);
    const fiche = r.tous()[0];
    expect(r.supprimer(fiche)).toBeTrue();
    expect(r.taille()).toBe(0);
    expect(r.supprimer(fiche)).toBeFalse();
  });

  it('remplace une fiche au même endroit', () => {
    const r = new Registre([smith(), duchemin('Transport')]);
    const ancienne = r.tous()[0];
    r.remplacer(ancienne, creerProspect({ ...ancienne, email: 'smithd@centre.fr' }));
    expect(r.tous()[0].email).toBe('smithd@centre.fr');
    expect(r.taille()).toBe(2);
  });

  it('trouve les doublons d\'une fiche (D-02)', () => {
    const r = new Registre([smith(), smith(), duchemin('Transport')]);
    expect(r.trouverDoublons(smith()).length).toBe(2);
  });

  it('cherche une personne dans tous les domaines', () => {
    const r = new Registre([duchemin('Portiques de sécurité'), duchemin('Imprimante Multifonction & Photocopieur')]);
    expect(r.chercherPersonne('duchemin', 'FREDERIC').length).toBe(2);
    expect(r.chercherPersonne('Inconnu', 'X')).toEqual([]);
  });
});
