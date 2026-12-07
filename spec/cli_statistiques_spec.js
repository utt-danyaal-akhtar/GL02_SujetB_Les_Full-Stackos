
'use strict';

const path = require('path');
const { spawnSync } = require('child_process');

const racine = path.join(__dirname, '..');

function executerCommande(argumentsCLI) {

    return spawnSync(
        process.execPath,
        ['index.js', ...argumentsCLI],
        {
            cwd: racine,
            encoding: 'utf8'
        }
    );
}

describe('Commandes statistiques - EF-07 et EF-08', () => {

    it('D-60 : affiche la vue ensemble', () => {

        const resultat = executerCommande([
            'vue-ensemble',
            'data/PortiquesDeSecurite.bp'
        ]);

        expect(resultat.status).toBe(0);
        expect(resultat.stdout).toContain('Portiques de sécurité');
        expect(resultat.stdout).toContain('Nombre de prospects');
    });

    it('D-62 : retourne une erreur pour un secteur inconnu', () => {

        const resultat = executerCommande([
            'vue-ensemble',
            'data/PortiquesDeSecurite.bp',
            '-s',
            'Informatique'
        ]);

        expect(resultat.status).toBe(1);
    });

    it('D-63 : retourne une erreur si aucune donnée n\'est exploitable', () => {

        // Fichier qui ne contient que des sections vides
        const resultat = executerCommande([
            'vue-ensemble',
            'data/CessionEtTransmissionEntreprise.bp'
        ]);

        expect(resultat.status).toBe(1);
        expect(resultat.stdout + resultat.stderr).toContain('Aucune donnée exploitable');
    });

    it('D-70 : affiche la chronologie de Smith Dan', () => {

        const resultat = executerCommande([
            'chronologie',
            'data/BoissonsEtFontaineAEau.bp',
            '-p',
            'Smith Dan'
        ]);

        expect(resultat.status).toBe(0);
        expect(resultat.stdout).toContain('Smith Dan');
        expect(resultat.stdout).toContain('18/11/22');
    });

    it('D-70 et D-72 : accepte plusieurs options -p', () => {

        const resultat = executerCommande([
            'chronologie',
            'data/BoissonsEtFontaineAEau.bp',
            '-p',
            'Smith Dan',
            '-p',
            'Inconnu Test'
        ]);

        expect(resultat.status).toBe(0);
        expect(resultat.stdout).toContain('Smith Dan');

        const sortie = resultat.stdout + resultat.stderr;

        expect(sortie).toContain('Inconnu Test');
    });

    it('D-72 : retourne une erreur si aucun prospect existe', () => {

        const resultat = executerCommande([
            'chronologie',
            'data/BoissonsEtFontaineAEau.bp',
            '-p',
            'Inconnu Test'
        ]);

        expect(resultat.status).toBe(1);

        const sortie = resultat.stdout + resultat.stderr;

        expect(sortie).toContain('Aucun prospect trouvé');
    });

});
