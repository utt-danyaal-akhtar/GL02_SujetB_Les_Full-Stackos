// Registre : collection de toutes les fiches prospects — Les Full-Stackos — Licence MIT
'use strict';

const {
  normaliserTexte, validerProspect, cleDoublon, clePersonne,
} = require('./Prospect');

class Registre {
  // domaines : noms de sections à garder même vides (ex. "Cession et transmission entreprise")
  constructor(prospects = [], domaines = []) {
    this._domaines = [];
    this._prospects = [];
    for (const d of domaines) this.ajouterDomaine(d);
    for (const p of prospects) this.ajouter(p);
  }

  // Ajoute un domaine s'il n'existe pas ; renvoie le nom déjà enregistré s'il existe (D-32)
  ajouterDomaine(nom) {
    const existant = this._domaines.find((d) => normaliserTexte(d) === normaliserTexte(nom));
    if (existant) return existant;
    this._domaines.push(nom);
    return nom;
  }

  // Ajoute une fiche valide dans son domaine ; refuse une fiche invalide (EF-04)
  ajouter(p) {
    const erreurs = validerProspect(p);
    if (erreurs.length > 0) throw new Error(`Fiche invalide : ${erreurs.join(', ')}`);
    const fiche = { ...p, domaine: this.ajouterDomaine(p.domaine) };
    this._prospects.push(fiche);
    return fiche;
  }

  // Retire cette fiche précise ; renvoie false si elle n'est pas dans le registre
  supprimer(p) {
    const i = this._prospects.indexOf(p);
    if (i === -1) return false;
    this._prospects.splice(i, 1);
    return true;
  }

  // Met une nouvelle fiche à la place d'une ancienne, au même endroit
  remplacer(ancien, nouveau) {
    const i = this._prospects.indexOf(ancien);
    if (i === -1) return null;
    const erreurs = validerProspect(nouveau);
    if (erreurs.length > 0) throw new Error(`Fiche invalide : ${erreurs.join(', ')}`);
    const fiche = { ...nouveau, domaine: this.ajouterDomaine(nouveau.domaine) };
    this._prospects[i] = fiche;
    return fiche;
  }

  tous() {
    return [...this._prospects];
  }

  domaines() {
    return [...this._domaines];
  }

  parDomaine(domaine) {
    const cle = normaliserTexte(domaine);
    return this._prospects.filter((p) => normaliserTexte(p.domaine) === cle);
  }

  // Fiches du registre qui sont des doublons de p (même nom, prénom, domaine — D-02)
  trouverDoublons(p) {
    const cle = cleDoublon(p);
    return this._prospects.filter((q) => cleDoublon(q) === cle);
  }

  // Toutes les fiches d'une personne, quel que soit le domaine
  chercherPersonne(nom, prenom) {
    const cle = clePersonne({ nom, prenom });
    return this._prospects.filter((p) => clePersonne(p) === cle);
  }

  taille() {
    return this._prospects.length;
  }
}

module.exports = Registre;
