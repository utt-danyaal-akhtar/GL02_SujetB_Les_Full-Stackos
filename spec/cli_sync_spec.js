'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { lireFichiersBP, formaterBaseProspect } = require('../src/baseProspect');

const racine = path.join(__dirname, '..');
const exemple = path.join(racine, 'data', 'exemple.vcf');

// Lance "node index.js sync ..." ; "reponses" est envoyé sur l'entrée standard
function sync(args, reponses = '') {
  return spawnSync(process.execPath, ['index.js', 'sync', ...args], {
    cwd: racine, encoding: 'utf8', input: reponses,
  });
}

// Copie de travail : les tests ne touchent jamais aux fichiers de data/
function creerBase(dossier) {
  const fichiers = fs.readdirSync(path.join(racine, 'data'))
    .filter((f) => f.endsWith('.bp'))
    .map((f) => path.join(racine, 'data', f));
  const chemin = path.join(dossier, 'base.bp');
  fs.writeFileSync(chemin, formaterBaseProspect(lireFichiersBP(fichiers).registre));
  return chemin;
}

const lireBase = (chemin) => lireFichiersBP([chemin]).registre.tous();
const fiches = (chemin, nom) => lireBase(chemin).filter((p) => p.nom === nom);

function carte(lignes) {
  return `${['BEGIN:VCARD', 'VERSION:4.0', ...lignes, 'END:VCARD'].join('\r\n')}\r\n`;
}

describe('CLI - commande sync (EF-03, SD1, SD2)', () => {
  let dossier;
  let base;

  beforeEach(() => {
    dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-'));
    base = creerBase(dossier);
  });

  afterEach(() => {
    fs.rmSync(dossier, { recursive: true, force: true });
  });

  it('sans arbitrage : ajoute les nouvelles fiches et laisse les doublons en attente', () => {
    const r = sync([exemple, base, '--sans-arbitrage']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Validées : 2 (ajoutées : 2, mises à jour : 0)');
    expect(r.stdout).toContain('Rejetées : 1');
    expect(r.stdout).toContain('En attente de décision : 2');
    expect(r.stdout).not.toContain('Choix :');
    expect(fiches(base, 'Martin').length).toBe(1);
    expect(fiches(base, 'Leroy').length).toBe(1);
    expect(fiches(base, 'Durand').length).toBe(0);
  });

  it('sauvegarde l\'ancienne base dans un .bak avant d\'écrire (ENF-02)', () => {
    const original = fs.readFileSync(base, 'utf8');
    sync([exemple, base, '--sans-arbitrage']);
    expect(fs.readFileSync(`${base}.bak`, 'utf8')).toBe(original);
  });

  it('applique les choix du responsable : fusionner puis garder le vCard', () => {
    const r = sync([exemple, base], '3\n2\n');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Doublon 1/2 : Balin Noemie');
    expect(r.stdout).toContain('1 vCard gardé(s), 1 fusionné(s), 0 en attente');

    const [balin] = fiches(base, 'Balin');
    expect(balin.email).toBe('noemie.balin@infotel.fr');
    expect(balin.remarque).toContain('12/09/24');
    expect(balin.remarque).toContain('02/12/26');

    // D-46 : seule la première fiche Smith est remplacée
    const smiths = fiches(base, 'Smith');
    expect(smiths.length).toBe(2);
    expect(smiths[0].remarque).toBe('03/12/26 - Rendez-vous fixé pour la signature');
    expect(smiths[1].remarque).toBe('18/11/22 - en discussion');
  });

  it('repose la question après une réponse invalide', () => {
    const r = sync([exemple, base], 'x\n1\n1\n');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Réponse invalide : tapez 1, 2, 3, 4.');
    expect(r.stdout).toContain('2 BaseProspect gardé(s)');
  });

  it('laisse en attente les doublons sans réponse (fin de l\'entrée)', () => {
    const r = sync([exemple, base], '3\n');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('1 fusionné(s), 1 en attente');
    expect(r.stdout).toContain('En attente : Smith Dan');
  });

  it('indique le responsable dans le bilan (D-44)', () => {
    const r = sync([exemple, base, '--sans-arbitrage', '--responsable', 'Mme Durand']);
    expect(r.stdout).toContain('Bilan de la synchronisation (responsable : Mme Durand)');
  });

  it('ne réécrit pas la base quand rien ne change', () => {
    const vcf = path.join(dossier, 'doublon.vcf');
    fs.writeFileSync(vcf, carte(['N:Balin;Noemie;;;', 'CATEGORIES:Permanence Téléphonique']));
    const r = sync([vcf, base, '--sans-arbitrage']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Aucune modification');
    expect(fs.existsSync(`${base}.bak`)).toBe(false);
  });

  it('gère une même personne présente deux fois dans le vCard', () => {
    const vcf = path.join(dossier, 'deux-fois.vcf');
    fs.writeFileSync(vcf,
      carte(['N:Balin;Noemie;;;', 'CATEGORIES:Permanence Téléphonique', 'NOTE:01/12/26 - Appel'])
      + carte(['N:Balin;Noemie;;;', 'CATEGORIES:Permanence Téléphonique', 'NOTE:03/12/26 - Rappel']));
    const r = sync([vcf, base], '3\n3\n');
    expect(r.status).toBe(0);
    const balins = fiches(base, 'Balin');
    expect(balins.length).toBe(1);
    expect(balins[0].remarque).toContain('01/12/26 - Appel');
    expect(balins[0].remarque).toContain('03/12/26 - Rappel');
  });

  it('s\'arrête avec une erreur si la base n\'existe pas', () => {
    const r = sync([exemple, path.join(dossier, 'absent.bp'), '--sans-arbitrage']);
    expect(r.status).toBe(1);
  });
});
