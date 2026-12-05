
'use strict';

const { creerProspect } = require('../src/Prospect');
const { preparerImport } = require('../src/import');

describe('Importation - EF-03 et EF-04', () => {

    const prospect = creerProspect({
        nom: 'Dupont',
        prenom: 'Jean',
        domaine: 'Transport'
    });

    it('D-33 : accepte une nouvelle fiche valide', () => {

        const resultat = preparerImport([], [prospect]);

        expect(resultat.bilan.validees).toBe(1);
        expect(resultat.base.length).toBe(1);
    });

    it('D-33 : rejette une fiche invalide', () => {

        const resultat = preparerImport([], [
            { nom: 'Dupont' }
        ]);

        expect(resultat.bilan.rejetees).toBe(1);
        expect(resultat.base.length).toBe(0);
    });

    it('D-41 : place un doublon en attente', () => {

        const resultat = preparerImport(
            [prospect],
            [prospect]
        );

        expect(resultat.bilan.enAttente).toBe(1);
        expect(resultat.base.length).toBe(1);
    });

    it('D-40 : détecte les doublons dans un import', () => {

        const resultat = preparerImport(
            [],
            [prospect, prospect]
        );

        expect(resultat.bilan.validees).toBe(1);
        expect(resultat.bilan.enAttente).toBe(1);
    });

    it('D-32 : accepte un domaine inconnu avec avertissement', () => {

        const resultat = preparerImport([], [
            creerProspect({
                nom: 'Martin',
                prenom: 'Paul',
                domaine: 'Informatique'
            })
        ]);

        expect(resultat.bilan.validees).toBe(1);
        expect(resultat.avertissements.length).toBe(1);
    });

    it('D-34 : accepte une remarque sans date', () => {

        const resultat = preparerImport([], [
            creerProspect({
                nom: 'Martin',
                prenom: 'Paul',
                domaine: 'Transport',
                remarque: 'A rappeler'
            })
        ]);

        expect(resultat.bilan.validees).toBe(1);
    });

    it('D-32 : conserve le libellé du domaine existant', () => {

        const resultat = preparerImport(
            [prospect],
            [
                creerProspect({
                    nom: 'Martin',
                    prenom: 'Paul',
                    domaine: 'TRANSPORT'
                })
            ]
        );

        expect(resultat.base[1].domaine).toBe('Transport');
    });

    it('ne modifie pas le tableau initial', () => {

        const base = [];

        preparerImport(base, [prospect]);

        expect(base.length).toBe(0);
    });

    it('D-33 : produit un bilan complet', () => {

        const resultat = preparerImport(
            [prospect],
            [
                prospect,
                { nom: 'Martin' },
                creerProspect({
                    nom: 'Durand',
                    prenom: 'Marie',
                    domaine: 'Transport'
                })
            ]
        );

        expect(resultat.bilan).toEqual({
            validees: 1,
            rejetees: 1,
            enAttente: 1
        });
    });
});
