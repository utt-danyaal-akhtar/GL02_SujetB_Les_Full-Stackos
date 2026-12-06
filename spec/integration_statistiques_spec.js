
'use strict';

const path = require('path');

const { lireFichiersBP } = require('../src/baseProspect');
const { vueEnsemble, chronologie } = require('../src/statistiques');

const dossierData = path.join(__dirname, '../data');

describe('Intégration des statistiques - EF-07 et EF-08', () => {

    it('D-61 : compte les prospects distincts des portiques de sécurité', () => {

        const { registre } = lireFichiersBP([
            path.join(dossierData, 'PortiquesDeSecurite.bp')
        ]);

        const resultat = vueEnsemble(
            registre.tous(),
            registre.domaines()
        );

        expect(resultat).toEqual([
            {
                secteur: 'Portiques de sécurité',
                nombre: 2
            }
        ]);
    });

    it('D-60 : affiche les secteurs vides', () => {

        const { registre } = lireFichiersBP([
            path.join(dossierData, 'ComptabilitEtGestion.bp')
        ]);

        const resultat = vueEnsemble(
            registre.tous(),
            registre.domaines()
        );

        expect(resultat).toEqual([
            {
                secteur: 'Comptabilité et gestion',
                nombre: 0
            }
        ]);
    });

    it('D-60 : utilise plusieurs fichiers BaseProspect', () => {

        const { registre } = lireFichiersBP([
            path.join(dossierData, 'PortiquesDeSecurite.bp'),
            path.join(dossierData, 'BoissonsEtFontaineAEau.bp')
        ]);

        const resultat = vueEnsemble(
            registre.tous(),
            registre.domaines()
        );

        expect(resultat).toEqual([
            {
                secteur: 'Boissons et fontaine à eau',
                nombre: 3
            },
            {
                secteur: 'Portiques de sécurité',
                nombre: 2
            }
        ]);
    });

    it('D-62 : signale un secteur inexistant', () => {

        const { registre } = lireFichiersBP([
            path.join(dossierData, 'PortiquesDeSecurite.bp')
        ]);

        expect(() => vueEnsemble(
            registre.tous(),
            registre.domaines(),
            'Informatique'
        )).toThrowError();
    });

    it('D-70 et D-71 : regroupe et trie les contacts de Smith Dan', () => {

        const { registre } = lireFichiersBP([
            path.join(dossierData, 'BoissonsEtFontaineAEau.bp')
        ]);

        const resultat = chronologie(
            registre.tous(),
            ['Smith Dan']
        );

        expect(resultat.contacts.length).toBe(3);

        expect(resultat.contacts.map(c => c.dateTexte)).toEqual([
            '18/11/22',
            '12/04/23',
            '20/05/23'
        ]);
    });

    it('D-72 : continue malgré un prospect introuvable', () => {

        const { registre } = lireFichiersBP([
            path.join(dossierData, 'BoissonsEtFontaineAEau.bp')
        ]);

        const resultat = chronologie(
            registre.tous(),
            ['Smith Dan', 'Inconnu Test']
        );

        expect(resultat.contacts.length).toBe(3);

        expect(resultat.introuvables).toEqual([
            'Inconnu Test'
        ]);
    });
});
