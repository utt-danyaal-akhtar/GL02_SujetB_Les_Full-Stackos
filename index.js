#!/usr/bin/env node
const { program } = require("@caporal/core");
const { version, description } = require("./package.json");

program
  .name("baseprospect")
  .version(version)
  .description(description);

// Les commandes (sync, doublons, export, vue d'ensemble, chronologie)
// seront ajoutées ici avec program.command(...)

program.run();
