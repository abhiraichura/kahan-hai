// After "npx cap add android|ios": add what the phone apps really use (camera, microphone, location incl. background, notifications).
// Safe to run again. Usage: node scripts/patch-native.mjs android|ios
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const which = process.argv[2];
const APP = 'Loci';

// Apple needs a privacy manifest inside the app (data the app collects, no tracking). The plug-ins bring their own.
// What the server can see and keep, so it is declared as "collected, linked to the person, not used for tracking":
const COLLECTED = ['PreciseLocation', 'Name', 'PhoneNumber', 'PhotosorVideos', 'AudioData', 'OtherUserContent', 'PurchaseHistory', 'UserID', 'DeviceID'];
function addPrivacyManifest() {
  const dir = 'ios/App/App', file = `${dir}/PrivacyInfo.xcprivacy`;
  if (!existsSync(file)) {
    const types = COLLECTED.map((t) => `\t\t<dict>\n\t\t\t<key>NSPrivacyCollectedDataType</key>\n\t\t\t<string>NSPrivacyCollectedDataType${t}</string>\n\t\t\t<key>NSPrivacyCollectedDataTypeLinked</key>\n\t\t\t<true/>\n\t\t\t<key>NSPrivacyCollectedDataTypeTracking</key>\n\t\t\t<false/>\n\t\t\t<key>NSPrivacyCollectedDataTypePurposes</key>\n\t\t\t<array>\n\t\t\t\t<string>NSPrivacyCollectedDataTypePurposeAppFunctionality</string>\n\t\t\t</array>\n\t\t</dict>`).join('\n');
    writeFileSync(file, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n\t<key>NSPrivacyTracking</key>\n\t<false/>\n\t<key>NSPrivacyTrackingDomains</key>\n\t<array/>\n\t<key>NSPrivacyCollectedDataTypes</key>\n\t<array>\n${types}\n\t</array>\n\t<key>NSPrivacyAccessedAPITypes</key>\n\t<array/>\n</dict>\n</plist>\n`);
  }
  // make sure the Xcode project actually ships the file
  const proj = 'ios/App/App.xcodeproj/project.pbxproj';
  if (!existsSync(proj)) return;
  let p = readFileSync(proj, 'utf8');
  if (p.includes('PrivacyInfo.xcprivacy')) return;
  const REF = 'A1B2C3D4E5F60718293A4B5C', BLD = 'A1B2C3D4E5F60718293A4B5D';
  p = p.replace('/* End PBXBuildFile section */', `\t\t${BLD} /* PrivacyInfo.xcprivacy in Resources */ = {isa = PBXBuildFile; fileRef = ${REF} /* PrivacyInfo.xcprivacy */; };\n/* End PBXBuildFile section */`)
    .replace('/* End PBXFileReference section */', `\t\t${REF} /* PrivacyInfo.xcprivacy */ = {isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; };\n/* End PBXFileReference section */`)
    .replace(/(\n\t\t\t\t[0-9A-F]{24} \/\* Info\.plist \*\/,)/, `$1\n\t\t\t\t${REF} /* PrivacyInfo.xcprivacy */,`)
    .replace(/(isa = PBXResourcesBuildPhase;[\s\S]*?files = \()/, `$1\n\t\t\t\t${BLD} /* PrivacyInfo.xcprivacy in Resources */,`);
  if ((p.match(/PrivacyInfo\.xcprivacy/g) || []).length !== 6) { console.warn('Could not add PrivacyInfo.xcprivacy to the Xcode project by script. In Xcode: drag ios/App/App/PrivacyInfo.xcprivacy into the App group and tick the App target.'); return; }
  writeFileSync(proj, p);
}

if (which === 'android') {
  const f = 'android/app/src/main/AndroidManifest.xml';
  if (!existsSync(f)) { console.log('No Android project here yet.'); process.exit(0); }
  let x = readFileSync(f, 'utf8');
  const perms = [
    'android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION', 'android.permission.ACCESS_BACKGROUND_LOCATION',
    'android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_LOCATION',
    'android.permission.POST_NOTIFICATIONS', 'android.permission.SCHEDULE_EXACT_ALARM',
    'android.permission.VIBRATE', 'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.WAKE_LOCK',
    'android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS', 'android.permission.CAMERA',
  ];
  const add = perms.filter((p) => !x.includes(`"${p}"`)).map((p) => `    <uses-permission android:name="${p}" />`).join('\n');
  const feats = ['android.hardware.camera', 'android.hardware.location.gps', 'android.hardware.microphone']
    .filter((p) => !x.includes(`"${p}"`)).map((p) => `    <uses-feature android:name="${p}" android:required="false" />`).join('\n');
  if (add || feats) x = x.replace('</manifest>', `${add}\n${feats}\n</manifest>`);
  // USE_EXACT_ALARM is only allowed by Google Play for alarm-clock and calendar apps, so it is not requested; the person grants
  // "Alarms & reminders" once (native.js asks), and a leftover line from an older run is removed here.
  x = x.replace(/\s*<uses-permission android:name="android.permission.USE_EXACT_ALARM"\s*\/>/g, '');
  // Everything in this app is sealed with a key that lives on the phone. Do not copy the app's private files (which hold that key)
  // into Google cloud backups or phone-to-phone transfers, and never send anything over plain http.
  if (!/android:allowBackup="false"/.test(x)) x = x.replace(/android:allowBackup="[^"]*"/, 'android:allowBackup="false"');
  if (!/android:usesCleartextTraffic=/.test(x)) x = x.replace('<application', '<application\n        android:usesCleartextTraffic="false"');
  writeFileSync(f, x);

  // small white status-bar icon for notifications (Android draws it in the accent colour set in capacitor.config.json)
  const d = 'android/app/src/main/res/drawable'; mkdirSync(d, { recursive: true });
  writeFileSync(`${d}/ic_stat_loci.xml`, `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M12,2a7,7 0,0 0,-7 7c0,5.2 7,13 7,13s7,-7.8 7,-13a7,7 0,0 0,-7 -7zM12,11.5a2.5,2.5 0,1 1,0 -5a2.5,2.5 0,0 1,0 5z"/>
</vector>
`);
  // app name shown under the launcher icon
  const sv = 'android/app/src/main/res/values/strings.xml';
  if (existsSync(sv)) writeFileSync(sv, readFileSync(sv, 'utf8').replace(/(<string name="app_name">)[^<]*(<\/string>)/, `$1${APP}$2`).replace(/(<string name="title_activity_main">)[^<]*(<\/string>)/, `$1${APP}$2`));
  console.log('Android permissions, notification icon and app name set.');

} else if (which === 'ios') {
  const f = 'ios/App/App/Info.plist';
  if (!existsSync(f)) { console.log('No iPhone project here yet.'); process.exit(0); }
  let x = readFileSync(f, 'utf8');
  const keys = {
    NSCameraUsageDescription: `${APP} uses the camera when you take a photo of a thing, scan a bill or send a picture to your family.`,
    NSMicrophoneUsageDescription: `${APP} uses the microphone when you record a voice note or ask a question out loud.`,
    NSSpeechRecognitionUsageDescription: `${APP} turns your voice into words when you ask a question out loud. You can switch this off in Settings.`,
    NSLocationWhenInUseUsageDescription: `${APP} uses your location to show you on the family map and to remind you about places, only if you choose to share it.`,
    NSLocationAlwaysAndWhenInUseUsageDescription: `${APP} can keep sharing your location with your family, and tell them when you reach or leave a saved place, even when the app is closed. You choose who sees it and can stop any time.`,
    NSLocationAlwaysUsageDescription: `${APP} can keep sharing your location with your family when the app is closed. You choose who sees it and can stop any time.`,
    NSPhotoLibraryUsageDescription: `${APP} lets you pick a photo of a thing or a bill to add.`,
  };
  const add = Object.entries(keys).filter(([k]) => !x.includes(`<key>${k}</key>`)).map(([k, v]) => `\t<key>${k}</key>\n\t<string>${v}</string>`).join('\n');
  if (add) x = x.replace(/<\/dict>\s*<\/plist>\s*$/, `${add}\n</dict>\n</plist>\n`);
  // keep working in the background for family location and place reminders, and receive push wake-ups
  const modes = ['location', 'remote-notification', 'fetch'].filter((m) => !new RegExp(`<string>${m}</string>`).test(x));
  if (modes.length) {
    if (x.includes('<key>UIBackgroundModes</key>')) x = x.replace(/(<key>UIBackgroundModes<\/key>\s*<array>)/, `$1\n${modes.map((m) => `\t\t<string>${m}</string>`).join('\n')}`);
    else x = x.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>UIBackgroundModes</key>\n\t<array>\n${modes.map((m) => `\t\t<string>${m}</string>`).join('\n')}\n\t</array>\n</dict>\n</plist>\n`);
  }
  x = x.replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/, `$1${APP}$2`);
  writeFileSync(f, x);
  addPrivacyManifest();
  console.log('iPhone permission texts, background modes and app name set.');
} else { console.error('Usage: node scripts/patch-native.mjs android|ios'); process.exit(1); }
