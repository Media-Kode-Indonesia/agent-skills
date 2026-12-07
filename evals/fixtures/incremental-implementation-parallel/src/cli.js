'use strict';

const os = require('node:os');
const { loadConfig } = require('./config');

// `node src/cli.js show-config <env>` prints the effective config.
function main(argv) {
  return new Promise((resolve, reject) => {
    const [command, env = 'development'] = argv;
    if (command !== 'show-config') {
      reject(new Error(`unknown command: ${command}`));
      return;
    }
    loadConfig(env, (err, config) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(JSON.stringify(config, null, 2));
    });
  });
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (output) => console.log(output),
    (err) => {
      console.error(err.message);
      process.exitCode = 1;
    },
  );
}

module.exports = { main };
