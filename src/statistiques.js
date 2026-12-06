
'use strict';

const {
    normaliserTexte,
    clePersonne,
    parseRemarques,
    trierNotes
} = require('./Prospect');

// EF-07 - SD4 : Vue d'ensemble par secteur
// D-06, D-60, D-61 et D-62
function vueEnsemble(prospects, domaines = [], filtre = null) {

    const secteurs = new Map();

    // Initialisation des secteurs, y compris les secteurs vides
    for (const domaine of domaines) {
        const cle = normaliserTexte(domaine);

        if (!secteurs.has(cle)) {
            secteurs.set(cle, {
                secteur: domaine,
                personnes: new Set()
            });
        }
    }

    // Regroupement des prospects par secteur
    for (const prospect of prospects) {

        const cle = normaliserTexte(prospect.domaine);

        if (!secteurs.has(cle)) {
            secteurs.set(cle, {
                secteur: prospect.domaine,
                personnes: new Set()
            });
        }

        // D-61 : une personne n'est comptée qu'une fois par secteur
        secteurs.get(cle).personnes.add(clePersonne(prospect));
    }

    // D-62 : filtrage par secteur
    if (filtre !== null) {

        const cle = normaliserTexte(filtre);

        if (!secteurs.has(cle)) {
            throw new Error('Secteur non trouvé');
        }

        const secteur = secteurs.get(cle);

        return [{
            secteur: secteur.secteur,
            nombre: secteur.personnes.size
        }];
    }

    // D-60 : résultats triés par nom de secteur
    const resultats = [];

    for (const secteur of secteurs.values()) {
        resultats.push({
            secteur: secteur.secteur,
            nombre: secteur.personnes.size
        });
    }

    resultats.sort((a, b) =>
        a.secteur.localeCompare(b.secteur, 'fr')
    );

    return resultats;
}


// EF-08 - SD5 : Chronologie des contacts
// D-01, D-34, D-70, D-71 et D-72
function chronologie(prospects, recherches) {

    const evenements = [];
    const introuvables = [];
    const personnesVues = new Set();

    for (const recherche of recherches) {

        const nomRecherche = normaliserTexte(recherche);

        const fiches = prospects.filter(prospect =>
            normaliserTexte(prospect.nom + ' ' + prospect.prenom)
                === nomRecherche
        );

        if (fiches.length === 0) {
            introuvables.push(recherche);
            continue;
        }

        const cle = clePersonne(fiches[0]);

        if (personnesVues.has(cle)) {
            continue;
        }

        personnesVues.add(cle);

        for (const prospect of fiches) {

            const notes = parseRemarques(prospect.remarque);

            for (const note of notes) {

                evenements.push({
                    date: note.date,
                    dateTexte: note.dateTexte,
                    prospect: prospect.nom + ' ' + prospect.prenom,
                    texte: note.texte
                });
            }
        }
    }

    const notesTriees = trierNotes(evenements);

    return {
        contacts: notesTriees.filter(note => note.date !== null),
        sansDate: notesTriees.filter(note => note.date === null),
        introuvables
    };
}


module.exports = {
    vueEnsemble,
    chronologie
};
