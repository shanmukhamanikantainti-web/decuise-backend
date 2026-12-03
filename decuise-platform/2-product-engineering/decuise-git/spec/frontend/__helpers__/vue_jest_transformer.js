/* eslint-disable import-x/no-commonjs */
const path = require('path');
const crypto = require('crypto');
const vueJest = require('@vue/vue3-jest');

const ROOT = path.resolve(__dirname, '../../..');
const CACHE_SALT = 'source-file-v2';

// Tags each SFC with its repo-relative path, and registers it by that path, so
// vue_compat_warnings.js can tell our components from dependencies. Not `__file`: Vue uses
// that to name components. Bump CACHE_SALT when this output changes.
module.exports = {
  process(src, filename, config) {
    const result = vueJest.process(src, filename, config);
    const file = JSON.stringify(path.relative(ROOT, filename));

    return {
      ...result,
      code:
        `${result.code}\n;if (exports.default) {` +
        ` exports.default.__sourceFile = ${file};` +
        ` globalThis.gitlabVueSourceFiles?.set(${file}, exports.default); }`,
    };
  },
  getCacheKey(...args) {
    return crypto
      .createHash('md5')
      .update(vueJest.getCacheKey(...args))
      .update(CACHE_SALT)
      .digest('hex');
  },
};
