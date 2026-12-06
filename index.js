#!/usr/bin/env node
const fs = require("fs");
const { program } = require("@caporal/core");
const { version, description } = require("./package.json");
const { lireFichiersBP } = require("./src/baseProspect");
const { exporterVCard } = require("./src/export");
const { vueEnsemble, chronologie } = require("./src/statistiques");
const { parseVCard } = require("./src/vcard");
const { preparerImport } = require("./src/import");
const { formaterDoublon } = require("./src/doublons");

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

program.run();