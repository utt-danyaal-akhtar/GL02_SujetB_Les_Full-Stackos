#!/usr/bin/env node
const { program } = require("@caporal/core");
const { version, description } = require("./package.json");

program
  .name("baseprospect")
  .version(version)
  .description(description);

// Les commandes (sync, doublons, export, vue d'ensemble, chronologie)
// seront ajoutées ici avec program.command(...)

const fs = require("fs");
const { lireFichiersBP } = require("./src/baseProspect");
const { exporterVCard } = require("./src/export");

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

program.run();
