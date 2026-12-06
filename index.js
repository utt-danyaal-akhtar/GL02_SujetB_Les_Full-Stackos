#!/usr/bin/env node
const fs = require("fs");
const { program } = require("@caporal/core");
const { version, description } = require("./package.json");
const { lireFichiersBP } = require("./src/baseProspect");
const { exporterVCard } = require("./src/export");
const { vueEnsemble, chronologie } = require("./src/statistiques");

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



program.run();
