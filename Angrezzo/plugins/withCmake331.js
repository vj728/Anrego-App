const { withAppBuildGradle } = require('expo/config-plugins');

const CMAKE_VERSION = '3.31.6';

/**
 * Configures CMake 3.31.6 in android/app/build.gradle so Ninja on Windows
 * supports object paths longer than 260 characters.
 */
module.exports = function withCmake331(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      return cfg;
    }

    const contents = cfg.modResults.contents;
    if (/externalNativeBuild\s*\{[\s\S]*?cmake\s*\{[\s\S]*?version\s+["'][^"']+["']/.test(contents)) {
      cfg.modResults.contents = contents.replace(
        /(externalNativeBuild\s*\{[\s\S]*?cmake\s*\{[\s\S]*?version\s+)["'][^"']+["']/,
        `$1"${CMAKE_VERSION}"`
      );
      return cfg;
    }

    const block = `    externalNativeBuild {\n        cmake {\n            version "${CMAKE_VERSION}"\n        }\n    }\n`;
    if (/android\s*\{/.test(contents)) {
      cfg.modResults.contents = contents.replace(/android\s*\{\s*\n/, (match) => `${match}${block}`);
    }
    return cfg;
  });
};
