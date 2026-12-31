// Pengaturan Gradle yang harus bertahan setiap kali folder android/ dibuat ulang.
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

const PROPERTIES = {
  // Windows membatasi path 260 karakter. Dengan 0, CMake memendekkan sendiri nama file
  // hasil kompilasi C++ (bawaan Expo, 1024, membuat build gagal di folder yang dalam).
  'expo.android.cmakeObjectPathMax': '0',
  // Bawaan 2 GB / 512 MB kurang untuk build rilis.
  'org.gradle.jvmargs': '-Xmx4g -XX:MaxMetaspaceSize=1g',
};

// Sebagian kode C++ hasil codegen tetap melewati batas itu di modul aplikasi, jadi folder
// kompilasinya dipindah ke lokasi yang pendek di dalam cache Gradle.
const MARKER = '// spendingboard: folder kompilasi pendek';
const STAGING = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
    android.externalNativeBuild.cmake.buildStagingDirectory = new File(gradle.gradleUserHomeDir, 'sb-cxx')
}
`;

const withShortCxxFolder = (config) =>
  withAppBuildGradle(config, (result) => {
    if (!result.modResults.contents.includes(MARKER)) result.modResults.contents += STAGING;
    return result;
  });

const withProperties = (config) =>
  withGradleProperties(config, (result) => {
    result.modResults = result.modResults.filter(
      (item) => !(item.type === 'property' && item.key in PROPERTIES),
    );
    for (const [key, value] of Object.entries(PROPERTIES)) {
      result.modResults.push({ type: 'property', key, value });
    }
    return result;
  });

module.exports = (config) => withShortCxxFolder(withProperties(config));
