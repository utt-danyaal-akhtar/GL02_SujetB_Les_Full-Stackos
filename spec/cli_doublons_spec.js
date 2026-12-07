'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const racine = path.join(__dirname, '..');
const DATA = path.join(racine, 'data');
const fichiersBP = () => fs.readdirSync(DATA).filter((f) => f.endsWith('.bp')).map((f) => path.join('data', f));

function executerCommande(argumentsCLI) {
  return spawnSync(process.execPath, ['index.js', ...argumentsCLI], { cwd: racine, encoding: 'utf8' });
}

describe('Commande doublons - EF-06 (D-45)', () => {
  it('liste les doublons du fichier d\'exemple', () => {
    const resultat = executerCommande(['doublons', 'data/exemple.vcf', ...fichiersBP()]);
    expect(resultat.status).toBe(0);
    expect(resultat.stdout).toContain('2 nouvelle(s), 2 doublon(s), 1 rejetée(s)');
    expect(resultat.stdout).toContain('Doublon 1/2 : Balin Noemie (Permanence Téléphonique)');
    expect(resultat.stdout).toContain('Doublon 2/2 : Smith Dan (Boissons et fontaine à eau)');
  });

  it('montre toutes les fiches existantes quand il y en a plusieurs (D-46)', () => {
    const resultat = executerCommande(['doublons', 'data/exemple.vcf', ...fichiersBP()]);
    expect(resultat.stdout).toContain('Fiche 1/2 dans BaseProspect (celle qui sera modifiée)');
    expect(resultat.stdout).toContain('Fiche 2/2 dans BaseProspect');
  });

  it('signale la carte rejetée avec sa ligne', () => {
    const resultat = executerCommande(['doublons', 'data/exemple.vcf', ...fichiersBP()]);
    expect(resultat.stdout + resultat.stderr).toContain('ligne 33 : fiche rejetée');
  });

  it('ne modifie aucun fichier de BaseProspect', () => {
    const avant = fichiersBP().map((f) => fs.readFileSync(path.join(racine, f), 'utf8'));
    executerCommande(['doublons', 'data/exemple.vcf', ...fichiersBP()]);
    const apres = fichiersBP().map((f) => fs.readFileSync(path.join(racine, f), 'utf8'));
    expect(apres).toEqual(avant);
    expect(fs.readdirSync(DATA).some((f) => f.endsWith('.bak'))).toBeFalse();
  });

  it('indique quand il n\'y a aucun doublon', () => {
    const resultat = executerCommande(['doublons', 'data/exemple.vcf', 'data/PortiquesDeSecurite.bp']);
    expect(resultat.status).toBe(0);
    expect(resultat.stdout).toContain('Aucun doublon trouvé.');
  });

  it('signale un fichier vCard introuvable', () => {
    const resultat = executerCommande(['doublons', 'data/absent.vcf', 'data/PortiquesDeSecurite.bp']);
    expect(resultat.status).toBe(1);
    expect(resultat.stdout + resultat.stderr).toContain('Fichier introuvable');
  });

  it('signale un contenu vCard inexploitable', () => {
    const resultat = executerCommande(['doublons', 'data/PortiquesDeSecurite.bp', 'data/PortiquesDeSecurite.bp']);
    expect(resultat.status).toBe(1);
    expect(resultat.stdout + resultat.stderr).toContain('inexploitable');
  });
});
