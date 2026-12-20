#!/usr/bin/env node
/*
 * Builds the android/ project folder for "Read & Write Adventure".
 *
 *   1. makes www/ from the app's HTML file (and puts the Nunito + Andika fonts inside, so the app also works offline)
 *   2. creates android/ from the official Capacitor template (only if it is missing)
 *   3. draws the app icon + launch screen (scripts/make-art.js) and applies a few small text patches
 *   4. copies www/ into the Android app ("cap sync")
 *
 * Safe to run as often as you like. Run "npm install" once before the first time.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const art = require('./make-art');

const root = path.resolve(__dirname, '..');
const wwwDir = path.join(root, 'www');
const androidDir = path.join(root, 'android');
const mainDir = path.join(androidDir, 'app', 'src', 'main');
const resDir = path.join(mainDir, 'res');

const log = (msg) => console.log('[prepare-android] ' + msg);
const fail = (msg) => {
  console.error('[prepare-android] ERROR: ' + msg);
  process.exit(1);
};

function cap(...args) {
  const bin = path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
  if (!fs.existsSync(bin)) fail('Capacitor is not installed yet. Run "npm install" first, then try again.');
  execFileSync(process.execPath, [bin, ...args], { cwd: root, stdio: 'inherit' });
}

// ---- 1. the web app -------------------------------------------------------------------------
const htmlName =
  fs.readdirSync(root).find((f) => /Kids Learning Tracker\.html$/i.test(f)) ||
  (fs.existsSync(path.join(root, 'index.html')) ? 'index.html' : null);
if (!htmlName) fail("The app's HTML file was not found in the repository folder.");
log('web app: ' + htmlName);
let html = fs.readFileSync(path.join(root, htmlName), 'utf8');
if (!html.includes('</head>')) fail('The HTML file has no </head> tag.');

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(path.join(wwwDir, 'fonts'), { recursive: true });

// 1a. the page asks Google for its fonts (Nunito for the text, Andika for letters and words), which does not
// work without internet: bundle them instead
const fonts = [
  { family: 'Nunito', pkg: 'nunito', weights: [700, 800, 900] },
  { family: 'Andika', pkg: 'andika', weights: [700] },
];
let fontCss = '';
for (const f of fonts) {
  const fontDir = path.join(root, 'node_modules', '@fontsource', f.pkg, 'files');
  for (const weight of f.weights) {
    const file = `${f.pkg}-latin-${weight}-normal.woff2`;
    if (!fs.existsSync(path.join(fontDir, file))) fail('font file missing: ' + file + ' (run "npm install" first)');
    fs.copyFileSync(path.join(fontDir, file), path.join(wwwDir, 'fonts', file));
    fontCss += `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${file}) format('woff2')}\n`;
  }
}
fs.writeFileSync(path.join(wwwDir, 'fonts', 'fonts.css'), fontCss);
const localFont = '<link rel="stylesheet" href="fonts/fonts.css">';
html = html.replace(/<link[^>]*(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>\s*/gi, '');
html = html.replace('</head>', () => localFont + '\n</head>');

// 1b. paint the areas behind the status bar and the navigation bar purple, so their icons can always be read
const bars = `<style>
/* Android app: the areas behind the status bar and the navigation bar use the theme colour (purple by default) */
body::before,body::after{content:"";position:fixed;left:0;right:0;background:var(--band,#4C1D95);z-index:1000;pointer-events:none}
body::before{top:0;height:env(safe-area-inset-top,0px)}
body::after{bottom:0;height:env(safe-area-inset-bottom,0px)}
</style>
`;
html = html.replace('</head>', () => bars + '</head>');
fs.writeFileSync(path.join(wwwDir, 'index.html'), html);
log('www/ is ready (fonts bundled)');

// ---- 2. Android project from the Capacitor template -----------------------------------------
if (!fs.existsSync(path.join(androidDir, 'app'))) {
  log('creating the Android project (first run) ...');
  cap('add', 'android');
} else {
  log('android/ already exists - reusing it');
}
if (!fs.existsSync(resDir)) fail('android/app/src/main/res not found - the Capacitor template looks different than expected.');

// ---- 3. icon + launch screen ------------------------------------------------------------------
// The template ships a generic splash.png in several drawable folders. Our launch screen is
// drawable/splash.xml, so the template pictures have to go (two files with the same name in
// one folder would stop the build).
for (const name of fs.readdirSync(resDir)) {
  if (!/^drawable(-.+)?$/.test(name)) continue;
  const dir = path.join(resDir, name);
  const png = path.join(dir, 'splash.png');
  if (fs.existsSync(png)) fs.rmSync(png);
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}
art.writeArt(resDir);
log('icon + launch screen drawn');

// ---- 3a. small text patches -------------------------------------------------------------------
// the name under the icon ("&" has to be written as &amp; inside the XML file)
{
  const file = path.join(resDir, 'values', 'strings.xml');
  const label = 'Read &amp; Write Adventure';
  let xml = fs.readFileSync(file, 'utf8');
  if (!/<string name="app_name">/.test(xml)) fail('app_name not found in strings.xml - the Capacitor template looks different than expected.');
  xml = xml
    .replace(/(<string name="app_name">)[^<]*(<\/string>)/, (all, a, b) => a + label + b)
    .replace(/(<string name="title_activity_main">)[^<]*(<\/string>)/, (all, a, b) => a + label + b);
  fs.writeFileSync(file, xml);
  log('app name set');
}

// theme colours (the template's theme refers to these three names)
{
  const file = path.join(resDir, 'values', 'colors.xml');
  const wanted = { colorPrimary: '#6D28D9', colorPrimaryDark: '#4C1D95', colorAccent: '#F59E0B' };
  let xml = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
  for (const [name, value] of Object.entries(wanted)) {
    const re = new RegExp('(<color name="' + name + '">)[^<]*(</color>)');
    xml = re.test(xml)
      ? xml.replace(re, (all, a, b) => a + value + b)
      : xml.replace('</resources>', () => '    <color name="' + name + '">' + value + '</color>\n</resources>');
  }
  fs.writeFileSync(file, xml);
}

// purple status bar and navigation bar on Android 14 and older (newer versions draw the app edge to edge)
{
  const file = path.join(resDir, 'values', 'styles.xml');
  let styles = fs.readFileSync(file, 'utf8');
  if (!styles.includes('android:statusBarColor')) {
    const appTheme = /(<style\s+name="AppTheme\.NoActionBar"[^>]*>)([\s\S]*?)(<\/style>)/;
    if (!appTheme.test(styles)) fail('app theme not found in styles.xml - the Capacitor template looks different than expected.');
    styles = styles.replace(
      appTheme,
      (all, open, body, close) =>
        open +
        body.replace(/\s*$/, '\n') +
        '        <item name="android:statusBarColor">@color/colorPrimaryDark</item>\n' +
        '        <item name="android:navigationBarColor">@color/colorPrimaryDark</item>\n    ' +
        close
    );
    fs.writeFileSync(file, styles);
    log('status bar + navigation bar colours set');
  }
}

// purple background for the Android 12+ launch screen
{
  const file = path.join(resDir, 'values', 'styles.xml');
  let styles = fs.readFileSync(file, 'utf8');
  if (!styles.includes('windowSplashScreenBackground')) {
    const launchTheme = /(<style\s+name="AppTheme\.NoActionBarLaunch"[^>]*>)([\s\S]*?)(<\/style>)/;
    if (!launchTheme.test(styles)) fail('launch theme not found in styles.xml - the Capacitor template looks different than expected.');
    styles = styles.replace(
      launchTheme,
      (all, open, body, close) =>
        open +
        body.replace(/\s*$/, '\n') +
        '        <!-- Android 12+ launch screen: purple background like the app icon -->\n' +
        '        <item name="windowSplashScreenBackground">@color/ic_launcher_background</item>\n    ' +
        close
    );
    fs.writeFileSync(file, styles);
    log('launch-screen colour set');
  }
}

// permissions + portrait mode: vibration for the "yes!" buzz, and the app stays upright
{
  const file = path.join(mainDir, 'AndroidManifest.xml');
  let xml = fs.readFileSync(file, 'utf8');
  if (!xml.includes('android.permission.VIBRATE')) {
    if (!xml.includes('</manifest>')) fail('AndroidManifest.xml looks different than expected.');
    xml = xml.replace('</manifest>', () => '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
  }
  if (!xml.includes('android:screenOrientation')) {
    if (!/<activity\b/.test(xml)) fail('no <activity> found in AndroidManifest.xml.');
    xml = xml.replace(/<activity\b/, (all) => all + '\n            android:screenOrientation="portrait"');
  }
  fs.writeFileSync(file, xml);
  log('vibration permission + portrait mode set');
}

// The Android Back button: first ask the page whether it has something to close (a pop-up, a game, Free Play).
// Only when it has nothing left to close does Back leave the app. (window.__rwaBack lives in the app's HTML.)
{
  const appId = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8')).appId;
  const file = path.join(mainDir, 'java', ...appId.split('.'), 'MainActivity.java');
  if (!fs.existsSync(file)) fail('MainActivity.java not found - the Capacitor template looks different than expected: ' + file);
  const java = `package ${appId};

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    leave();
                    return;
                }
                getBridge().getWebView().evaluateJavascript(
                    "(function(){try{return !!(window.__rwaBack&&window.__rwaBack())}catch(e){return false}})()",
                    value -> {
                        if (!"true".equals(value)) {
                            leave();
                        }
                    });
            }

            private void leave() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
            }
        });
    }
}
`;
  fs.writeFileSync(file, java);
  log('Back button handler written');
}

// version number: the automatic build passes its run number, so every new APK is newer than the one
// before (Android refuses to install an older number over a newer one).
{
  const build = parseInt(process.env.KIDS_BUILD_NUMBER || '', 10);
  if (build > 0) {
    const gradleFile = path.join(androidDir, 'app', 'build.gradle');
    const gradle = fs.readFileSync(gradleFile, 'utf8');
    if (!/versionCode\s+\d+/.test(gradle) || !/versionName\s+"[^"]*"/.test(gradle)) {
      fail('versionCode / versionName not found in app/build.gradle - the Capacitor template looks different than expected.');
    }
    fs.writeFileSync(
      gradleFile,
      gradle.replace(/versionCode\s+\d+/, 'versionCode ' + build).replace(/versionName\s+"[^"]*"/, 'versionName "2.0.' + build + '"')
    );
    log('version set to 2.0.' + build + ' (code ' + build + ')');
  }
}

// sign with the fixed key in keystore/. Without this, every build machine invents its own random debug key,
// and Android refuses to install a newer APK over an older one (the saved stars would be lost).
{
  const keyDir = path.join(root, 'keystore');
  const keyFile = path.join(keyDir, 'debug.keystore');
  const keyText = path.join(keyDir, 'debug.keystore.base64');
  if (!fs.existsSync(keyText)) fail('keystore/debug.keystore.base64 is missing.');
  fs.writeFileSync(keyFile, Buffer.from(fs.readFileSync(keyText, 'utf8').replace(/\s+/g, ''), 'base64'));
  try {
    execFileSync('keytool', ['-list', '-keystore', keyFile, '-storepass', 'android', '-alias', 'androiddebugkey'], { stdio: 'pipe' });
  } catch (e) {
    fail('keystore/debug.keystore.base64 does not contain a usable key (alias androiddebugkey, password android).');
  }

  const gradleFile = path.join(androidDir, 'app', 'build.gradle');
  const gradle = fs.readFileSync(gradleFile, 'utf8');
  if (!gradle.includes('kidsDebug')) {
    const buildTypes = /^([ \t]*)buildTypes\s*\{/m;
    const found = buildTypes.exec(gradle);
    if (!found) fail('buildTypes block not found in app/build.gradle - the Capacitor template looks different than expected.');
    const i = found[1];
    const block =
      i + 'signingConfigs {\n' +
      i + '    kidsDebug {\n' +
      i + '        storeFile file("../../keystore/debug.keystore")\n' +
      i + '        storePassword "android"\n' +
      i + '        keyAlias "androiddebugkey"\n' +
      i + '        keyPassword "android"\n' +
      i + '    }\n' +
      i + '}\n' +
      i + 'buildTypes {\n' +
      i + '    debug {\n' +
      i + '        signingConfig signingConfigs.kidsDebug\n' +
      i + '    }';
    fs.writeFileSync(gradleFile, gradle.replace(buildTypes, () => block));
    log('debug builds are signed with keystore/debug.keystore');
  }
}

// ---- 4. copy the web app into the Android app -----------------------------------------------
log('copying www/ into the Android app ...');
cap('sync', 'android');

// ---- 5. quick self-check ------------------------------------------------------------------------
const needed = [
  'assets/public/index.html',
  'assets/public/fonts/fonts.css',
  'assets/public/fonts/andika-latin-700-normal.woff2',
  'assets/capacitor.config.json',
  'res/drawable/splash.xml',
  'res/drawable-nodpi/splash_logo.png',
  'res/values/ic_launcher_background.xml',
  'res/mipmap-xxxhdpi/ic_launcher_foreground.png',
  'res/mipmap-anydpi-v26/ic_launcher.xml',
];
const missing = needed.filter((f) => !fs.existsSync(path.join(mainDir, f)));
if (missing.length) fail('something went wrong, these files are missing: ' + missing.join(', '));

log('done. Next: cd android && ./gradlew assembleDebug');
