
'use strict';

const {
    creerProspect,
    validerProspect,
    cleDoublon,
    normaliserTexte,
    DOMAINES_CONNUS
} = require('./Prospect');

// EF-03 - EF-04 - SD1
// D-32, D-33, D-34, D-40 et D-41

function preparerImport(prospectsBase, prospectsImportes) {

    const base = [...prospectsBase];

    const validees = [];
    const rejetees = [];
    const enAttente = [];
    const avertissements = [];

    for (const fiche of prospectsImportes) {

        const prospect = creerProspect(fiche);
        const erreurs = validerProspect(prospect);

        // EF-04 : rejet des fiches invalides
        if (erreurs.length > 0) {

            rejetees.push({
                prospect,
                erreurs
            });

            continue;
        }

        // D-32 : vérification du domaine
        const domaineConnu = DOMAINES_CONNUS.some(domaine =>
            normaliserTexte(domaine) ===
            normaliserTexte(prospect.domaine)
        );

        if (!domaineConnu) {

            avertissements.push(
                'Domaine inconnu : ' + prospect.domaine
            );
        }

        // D-32 : conservation du libellé du domaine existant
        const domaineExistant = base.find(existant =>
            normaliserTexte(existant.domaine) ===
            normaliserTexte(prospect.domaine)
        );

        if (domaineExistant) {
            prospect.domaine = domaineExistant.domaine;
        }

        // D-40 : recherche des doublons
        const existants = base.filter(existant =>
            cleDoublon(existant) === cleDoublon(prospect)
        );

        // D-41 : mise en attente des doublons
        if (existants.length > 0) {

            enAttente.push({
                importe: prospect,
                existants
            });

        } else {

            base.push(prospect);
            validees.push(prospect);
        }
    }

    // D-33 : bilan de l'importation
    return {
        base,
        validees,
        rejetees,
        enAttente,
        avertissements,

        bilan: {
            validees: validees.length,
            rejetees: rejetees.length,
            enAttente: enAttente.length
        }
    };
}

module.exports = {
    preparerImport
};
