#!/usr/bin/env node
const fs = require("fs");
const readline = require("readline");
const { program } = require("@caporal/core");
const { version, description } = require("./package.json");
const { lireFichiersBP, ecrireBaseProspect } = require("./src/baseProspect");
const Registre = require("./src/Registre");
const { exporterVCard } = require("./src/export");
const { vueEnsemble, chronologie } = require("./src/statistiques");
const { parseVCard } = require("./src/vcard");
const { preparerImport } = require("./src/import");
const { DECISIONS, appliquerDecision, formaterDoublon } = require("./src/doublons");

program
  .name("baseprospect")
  .version(version)
  .description(description);

// Commandes : sync, doublons, export, vue-ensemble, chronologie (D-80)

// EF-05 / SD3 : export vCard des prospects d'un ou plusieurs domaines (D-50 à D-53)
program
  .command("export", "Exporter en vCard les prospects d'un ou plusieurs domaines")
  .argument("<fichiers...>", "Fichiers BaseProspect (.bp) à lire")
  .option("-d, --domaine <domaines>", "Domaines à exporter, séparés par des virgules (tous si absent)", {
    validator: program.ARRAY,
  })
  .option("-o, --sortie <fichier>", "Fichier vCard à créer", { required: true })
  .action(({ args, options, logger }) => {
    const { registre, erreurs } = lireFichiersBP(args.fichiers);
    for (const e of erreurs) logger.warn(`${e.fichier} ligne ${e.ligne} : ${e.message}`);

    const domaines = (options.domaine || []).map((d) => d.trim()).filter(Boolean);
    const { texte, nombre } = exporterVCard(registre, domaines);
    fs.writeFileSync(options.sortie, texte, "utf8");
    logger.info(`${nombre} fiche(s) exportée(s) dans ${options.sortie}`);
  });


// EF-07 / SD4 : vue d'ensemble des prospects
// D-60, D-61 et D-62

program
  .command("vue-ensemble", "Afficher le nombre de prospects par secteur")
  .argument("<fichiers...>", "Fichiers BaseProspect (.bp) à lire")
  .option("-s, --secteur <secteur>", "Secteur à afficher")
  .action(({ args, options, logger }) => {

    const { registre, erreurs } = lireFichiersBP(args.fichiers);

    for (const e of erreurs) {
      logger.warn(`${e.fichier} ligne ${e.ligne} : ${e.message}`);
    }

    // SD4 (erreurs) : aucune fiche valide dans les fichiers lus
    if (registre.taille() === 0) {
      throw new Error("Aucune donnée exploitable : aucune fiche prospect dans les fichiers lus");
    }

    const resultats = vueEnsemble(
      registre.tous(),
      registre.domaines(),
      options.secteur || null
    );

    console.table(resultats.map(r => ({
      "Secteur": r.secteur,
      "Nombre de prospects": r.nombre
    })));
  });



// EF-08 / SD5 : chronologie des contacts
// D-70, D-71 et D-72

program
  .command("chronologie", "Afficher la chronologie des contacts")
  .argument("<fichiers...>", "Fichiers BaseProspect (.bp) à lire")
  .option("-p, --prospect <prospects>", "Nom et prénom des prospects", {
    validator: program.ARRAY,
    required: true
  })
  .action(({ args, options, logger }) => {

    const { registre, erreurs } = lireFichiersBP(args.fichiers);

    for (const e of erreurs) {
      logger.warn(`${e.fichier} ligne ${e.ligne} : ${e.message}`);
    }

    // D-70 : récupération de toutes les options -p
    const recherches = [];
    const argumentsCLI = process.argv.slice(2);

    for (let i = 0; i < argumentsCLI.length; i++) {

      const argument = argumentsCLI[i];

      if (argument === "-p" || argument === "--prospect") {

        const valeur = argumentsCLI[i + 1];

        if (valeur && !valeur.startsWith("-")) {
          recherches.push(
            ...valeur.split(",")
              .map(p => p.trim())
              .filter(Boolean)
          );

          i++;
        }

      } else if (argument.startsWith("--prospect=")) {

        const valeur = argument.slice("--prospect=".length);

        recherches.push(
          ...valeur.split(",")
            .map(p => p.trim())
            .filter(Boolean)
        );

      } else if (argument === "--") {
        break;
      }
    }

    const resultat = chronologie(
      registre.tous(),
      recherches
    );

    // Affichage des prospects introuvables
    for (const personne of resultat.introuvables) {
      logger.warn(`Prospect introuvable : ${personne}`);
    }

    if (
      recherches.length === 0 ||
      resultat.introuvables.length === recherches.length
    ) {
      throw new Error("Aucun prospect trouvé");
    }

    // Affichage des remarques datées
    console.table(resultat.contacts.map(contact => ({
      "Date": contact.dateTexte,
      "Prospect": contact.prospect,
      "Remarque": contact.texte
    })));

    // Affichage des remarques sans date valide
    if (resultat.sansDate.length > 0) {

      logger.warn("Certaines remarques ne possèdent pas de date valide");

      console.log("Sans date");

      console.table(resultat.sansDate.map(contact => ({
        "Date": "Sans date",
        "Prospect": contact.prospect,
        "Remarque": contact.texte
      })));
    }
  });



// Lit un fichier vCard ; erreur claire si le fichier n'existe pas (SD1)
function lireFichierVCard(chemin) {
  if (!fs.existsSync(chemin)) throw new Error(`Fichier introuvable : ${chemin}`);
  return parseVCard(fs.readFileSync(chemin, "utf8"));
}

// Lit le vCard et la base, puis prépare l'import (utilisé par doublons et sync)
function preparerSynchronisation(cheminVCard, cheminsBase, logger) {
  const base = lireFichiersBP(cheminsBase);
  for (const e of base.erreurs) logger.warn(`${e.fichier} ligne ${e.ligne} : ${e.message}`);

  const vcard = lireFichierVCard(cheminVCard);
  for (const a of vcard.avertissements) logger.warn(`${cheminVCard} ligne ${a.ligne} : ${a.message}`);
  for (const e of vcard.erreurs) logger.warn(`${cheminVCard} ligne ${e.ligne} : fiche rejetée : ${e.message}`);

  const importation = preparerImport(base.registre.tous(), vcard.prospects);
  for (const a of importation.avertissements) logger.warn(a);
  for (const r of importation.rejetees) {
    logger.warn(`Fiche rejetée : ${r.prospect.nom} ${r.prospect.prenom} : ${r.erreurs.join(", ")}`);
  }

  return { registre: base.registre, vcard, importation };
}

// EF-06 / SD2 : liste des doublons entre un vCard et BaseProspect, sans rien modifier (D-45)
program
  .command("doublons", "Lister les doublons entre un fichier vCard et BaseProspect, sans rien modifier")
  .argument("<vcard>", "Fichier vCard (.vcf) à comparer")
  .argument("<bases...>", "Fichiers BaseProspect (.bp)")
  .action(({ args, logger }) => {
    const { vcard, importation } = preparerSynchronisation(args.vcard, args.bases, logger);
    const doublons = importation.enAttente;

    console.log(`${vcard.prospects.length + vcard.erreurs.length} fiche(s) lue(s) dans ${args.vcard} :`);
    console.log(`  ${importation.validees.length} nouvelle(s), ${doublons.length} doublon(s), `
      + `${vcard.erreurs.length + importation.rejetees.length} rejetée(s)`);

    if (doublons.length === 0) {
      console.log("Aucun doublon trouvé.");
    } else {
      doublons.forEach((d, i) => {
        console.log("");
        console.log(formaterDoublon(d, i + 1, doublons.length));
      });
    }
    console.log("");
    console.log("Aucune modification n'a été faite dans BaseProspect.");
  });

// Pose une question au responsable et attend une réponse valide ; null si l'entrée est terminée
async function demanderChoix(lignes, question, reponsesValides) {
  for (;;) {
    process.stdout.write(question);
    const { value, done } = await lignes.next();
    if (done) {
      console.log("");
      return null;
    }
    const reponse = value.trim();
    if (reponsesValides.includes(reponse)) return reponse;
    console.log(`Réponse invalide : tapez ${reponsesValides.join(", ")}.`);
  }
}

// EF-03 / EF-06 / SD1 / SD2 : synchronise un vCard avec BaseProspect (D-30 à D-46)
program
  .command("sync", "Importer un fichier vCard dans BaseProspect, avec arbitrage des doublons")
  .argument("<vcard>", "Fichier vCard (.vcf) exporté du smartphone")
  .argument("<base>", "Fichier BaseProspect (.bp) à mettre à jour")
  .option("--responsable <nom>", "Nom du responsable qui arbitre les doublons")
  .option("--sans-arbitrage", "Ne pose aucune question : les doublons restent en attente")
  .action(async ({ args, options, logger }) => {
    const { registre, vcard, importation } = preparerSynchronisation(args.vcard, [args.base], logger);
    const doublons = importation.enAttente;
    const responsable = options.responsable || "non indiqué";

    // Fiches de la base déjà remplacées : un même prospect peut apparaître deux fois dans le vCard
    const remplacements = new Map();
    const actuelle = (p) => {
      let fiche = p;
      while (remplacements.has(fiche)) fiche = remplacements.get(fiche);
      return fiche;
    };

    let base = importation.base;
    const compteur = { "garder-base": 0, "garder-vcard": 0, fusionner: 0, attente: 0 };
    const enAttente = [];

    let lignes = null;
    let rl = null;
    if (!options.sansArbitrage && doublons.length > 0) {
      rl = readline.createInterface({ input: process.stdin });
      lignes = rl[Symbol.asyncIterator]();
      console.log(`${doublons.length} doublon(s) à arbitrer (responsable : ${responsable}).`);
    }

    try {
      for (const [i, doublon] of doublons.entries()) {
        const courant = { importe: doublon.importe, existants: doublon.existants.map(actuelle) };
        let decision = "attente";
        if (lignes) {
          console.log("");
          console.log(formaterDoublon(courant, i + 1, doublons.length));
          const choix = await demanderChoix(
            lignes,
            "Choix : [1] garder BaseProspect  [2] garder le vCard  [3] fusionner  [4] laisser en attente > ",
            ["1", "2", "3", "4"],
          );
          decision = choix ? DECISIONS[Number(choix) - 1] : "attente";
        }

        const position = base.indexOf(courant.existants[0]);
        const nouvelleBase = appliquerDecision(base, courant, decision);
        if (nouvelleBase[position] !== base[position]) {
          remplacements.set(base[position], nouvelleBase[position]);
        }
        base = nouvelleBase;
        compteur[decision]++;
        if (decision === "attente") enAttente.push(doublon.importe);
      }
    } finally {
      if (rl) rl.close();
    }

    const ajoutees = importation.validees.length;
    const misesAJour = compteur["garder-vcard"] + compteur.fusionner;
    const rejetees = vcard.erreurs.length + importation.rejetees.length;

    // D-31 / ENF-02 : on n'écrit (avec sauvegarde) que si BaseProspect change
    let ecriture = null;
    if (ajoutees + misesAJour > 0) {
      ecriture = ecrireBaseProspect(new Registre(base, registre.domaines()), args.base);
    }

    // D-33 : bilan communiqué à l'opérateur (SD1)
    console.log("");
    console.log(`Bilan de la synchronisation (responsable : ${responsable})`);
    console.log(`  Fiches lues dans le vCard : ${vcard.prospects.length + vcard.erreurs.length}`);
    console.log(`  Validées : ${ajoutees + misesAJour} (ajoutées : ${ajoutees}, mises à jour : ${misesAJour})`);
    console.log(`  Rejetées : ${rejetees}`);
    console.log(`  En attente de décision : ${enAttente.length}`);
    if (doublons.length > 0) {
      console.log(`  Doublons : ${compteur["garder-base"]} BaseProspect gardé(s), `
        + `${compteur["garder-vcard"]} vCard gardé(s), ${compteur.fusionner} fusionné(s), `
        + `${compteur.attente} en attente`);
    }
    for (const p of enAttente) console.log(`    En attente : ${p.nom} ${p.prenom} (${p.domaine})`);

    if (ecriture) {
      console.log(`BaseProspect mis à jour : ${ecriture.chemin}`
        + (ecriture.sauvegarde ? ` (sauvegarde : ${ecriture.sauvegarde})` : ""));
    } else {
      console.log("Aucune modification : BaseProspect n'a pas été réécrit.");
    }
  });

program.run();