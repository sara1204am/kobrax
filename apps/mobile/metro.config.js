// Desde SDK 52 Expo detecta el monorepo pnpm solo (workspaces y `node_modules` de la raíz): sin ajustes manuales.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
