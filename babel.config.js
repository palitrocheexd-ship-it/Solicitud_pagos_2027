// Misma configuración que Expo usa por omisión; Jest la necesita explícita para transformar TypeScript.
module.exports = function (api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
