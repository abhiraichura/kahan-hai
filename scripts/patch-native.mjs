// After "npx cap add android|ios": ask the phone for the few permissions the app really uses (camera, microphone, location).
// Usage: node scripts/patch-native.mjs android|ios
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const which = process.argv[2];
if (which === 'android') {
  const f = 'android/app/src/main/AndroidManifest.xml'; if (!existsSync(f)) { console.log('No Android project here yet.'); process.exit(0); }
  let x = readFileSync(f, 'utf8');
  const add = ['android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION', 'android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS', 'android.permission.CAMERA']
    .filter((p) => !x.includes(p)).map((p) => `    <uses-permission android:name="${p}" />`).join('\n');
  if (add) x = x.replace('</manifest>', `${add}\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>`);
  writeFileSync(f, x); console.log('Android permissions added.');
} else if (which === 'ios') {
  const f = 'ios/App/App/Info.plist'; if (!existsSync(f)) { console.log('No iPhone project here yet.'); process.exit(0); }
  let x = readFileSync(f, 'utf8');
  const keys = {
    NSCameraUsageDescription: 'Kahan Hai uses the camera when you take a photo of a thing or send one to your family.',
    NSMicrophoneUsageDescription: 'Kahan Hai uses the microphone when you record a voice note or ask a question out loud.',
    NSLocationWhenInUseUsageDescription: 'Kahan Hai uses your location only if you choose to share it with your family.',
    NSPhotoLibraryUsageDescription: 'Kahan Hai lets you pick a photo of a thing to add.',
  };
  const add = Object.entries(keys).filter(([k]) => !x.includes(k)).map(([k, v]) => `\t<key>${k}</key>\n\t<string>${v}</string>`).join('\n');
  if (add) x = x.replace(/<\/dict>\s*<\/plist>\s*$/, `${add}\n</dict>\n</plist>\n`);
  writeFileSync(f, x); console.log('iPhone permission texts added.');
} else { console.error('Usage: node scripts/patch-native.mjs android|ios'); process.exit(1); }
