const { withAppBuildGradle } = require('expo/config-plugins');

const applySigning = 'apply from: rootProject.file("../plugins/release-signing.gradle")';

function configureSigning(source) {
  if (source.includes(applySigning)) return source;
  const release = /(\brelease\s*\{\s*)(?:\/\/[^\n]*\s*)*signingConfig\s+signingConfigs\.debug\b/;
  if (!release.test(source)) throw new Error('Review Android release signing before prebuild');
  return source.replace(release, '$1// Configured by release-signing.gradle') + '\n' + applySigning + '\n';
}

module.exports = config => withAppBuildGradle(config, mod => {
  mod.modResults.contents = configureSigning(mod.modResults.contents);
  return mod;
});
module.exports.configureSigning = configureSigning;
