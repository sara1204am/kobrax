// Desde SDK 52 Expo detecta el monorepo pnpm solo. Se **añade** la raíz a lo observado (sin quitar nada de Expo) porque en
// Windows se compila con `EXPO_NO_METRO_WORKSPACE_ROOT=1`, que apaga esa detección y deja fuera `packages/shared`.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const workspaceRoot = path.resolve(__dirname, '../..');
if (!config.watchFolders.includes(workspaceRoot)) config.watchFolders = [...config.watchFolders, workspaceRoot];

// Con `EXPO_NO_METRO_WORKSPACE_ROOT=1` Expo ya no agrega `node_modules` de la raíz a la resolución: se asegura aquí.
const rootModules = path.join(workspaceRoot, 'node_modules');
const ownModules = path.join(__dirname, 'node_modules');
config.resolver.nodeModulesPaths = [...new Set([...(config.resolver.nodeModulesPaths ?? []), ownModules, rootModules])];

module.exports = config;
