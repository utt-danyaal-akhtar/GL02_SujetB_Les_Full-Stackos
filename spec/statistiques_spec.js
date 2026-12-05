
'use strict';

const { creerProspect } = require('../src/Prospect');
const { vueEnsemble, chronologie } = require('../src/statistiques');

describe('Vue ensemble - EF-07 et SD4', () => {

    const prospects = [
        creerProspect({
            nom: 'Dupont',
            prenom: 'Jean',
            domaine: 'Transport'
        }),
        creerProspect({
            nom: 'Martin',
            prenom: 'Paul',
            domaine: 'Transport'
        }),
        creerProspect({
            nom: 'DUPONT',
            prenom: 'Jean',
            domaine: 'TRANSPORT'
        })
    ];

    it('D-61 : compte les personnes distinctes par secteur', () => {
        expect(vueEnsemble(prospects)).toEqual([
            { secteur: 'Transport', nombre: 2 }
        ]);
    });

    it('D-60 : affiche les secteurs vides', () => {
        expect(vueEnsemble(prospects, ['Comptabilité']))
            .toEqual([
                { secteur: 'Comptabilité', nombre: 0 },
                { secteur: 'Transport', nombre: 2 }
            ]);
    });

    it('D-60 : accepte un registre vide', () => {
        expect(vueEnsemble([])).toEqual([]);
    });

    it('D-62 : signale un secteur introuvable', () => {
        expect(() => vueEnsemble(prospects, [], 'Inconnu'))
            .toThrowError('Secteur non trouvé');
    });

    it('D-60 : filtre les résultats par secteur', () => {
        expect(vueEnsemble(prospects, [], 'TRANSPORT'))
            .toEqual([
                { secteur: 'Transport', nombre: 2 }
            ]);
    });

    it('D-61 : compte une personne dans chaque secteur', () => {
        const fiches = [
            prospects[0],
            creerProspect({
                nom: 'Dupont',
                prenom: 'Jean',
                domaine: 'Comptabilité'
            })
        ];

        expect(vueEnsemble(fiches)).toEqual([
            { secteur: 'Comptabilité', nombre: 1 },
            { secteur: 'Transport', nombre: 1 }
        ]);
    });
});

describe('Chronologie - EF-08 et SD5', () => {

    const prospects = [
        creerProspect({
            nom: 'Dupont',
            prenom: 'Jean',
            domaine: 'Transport',
            remarque: '20/05/23 - Contrat; 12/04/23 - Contact'
        }),
        creerProspect({
            nom: 'Martin',
            prenom: 'Paul',
            domaine: 'Comptabilité',
            remarque: '15/04/2023 - Relance'
        }),
        creerProspect({
            nom: 'Dupont',
            prenom: 'Jean',
            domaine: 'Comptabilité',
            remarque: 'A rappeler'
        })
    ];

    it('D-71 : trie les contacts par date croissante', () => {
        const resultat = chronologie(prospects, ['Dupont Jean']);

        expect(resultat.contacts.map(note => note.date))
            .toEqual(['2023-04-12', '2023-05-20']);
    });

    it('D-70 : accepte plusieurs prospects', () => {
        const resultat = chronologie(
            prospects,
            ['Dupont Jean', 'Martin Paul']
        );

        expect(resultat.contacts.length).toBe(3);
    });

    it('D-71 : sépare les remarques sans date', () => {
        const resultat = chronologie(prospects, ['Dupont Jean']);

        expect(resultat.sansDate.length).toBe(1);
    });

    it('D-72 : signale les prospects introuvables', () => {
        const resultat = chronologie(prospects, ['Inconnu Paul']);

        expect(resultat.introuvables).toEqual(['Inconnu Paul']);
    });

    it('D-70 : ignore la casse lors de la recherche', () => {
        const resultat = chronologie(prospects, ['DUPONT JEAN']);

        expect(resultat.contacts.length).toBe(2);
    });

    it('D-71 : sépare les dates impossibles', () => {
        const fiches = [
            creerProspect({
                nom: 'Dupont',
                prenom: 'Jean',
                domaine: 'Transport',
                remarque: '31/02/24 - Relance'
            })
        ];

        const resultat = chronologie(fiches, ['Dupont Jean']);

        expect(resultat.contacts.length).toBe(0);
        expect(resultat.sansDate.length).toBe(1);
    });
});
