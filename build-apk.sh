#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo " Tekton Elevators — Free Android APK Builder (Mac / Linux)"
echo "============================================================"

command -v node >/dev/null 2>&1 || { echo "[ERROR] Node.js 20+ required."; exit 1; }
command -v java >/dev/null 2>&1 || { echo "[ERROR] Java 17 required."; exit 1; }

echo "[1/5] Installing web dependencies..."
npm install

echo "[2/5] Building production web app into dist/ ..."
npm run build

echo "[3/5] Installing Capacitor Android tooling..."
npm install --no-save @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7

if [ ! -d "android" ]; then
  echo "[4/5] Creating Android project..."
  npx cap add android
else
  echo "[4/5] Android project already exists. Skipping add step."
fi

npx cap sync android

echo "Applying Tekton Elevators launcher icons..."
for dir in mipmap-mdpi mipmap-hdpi mipmap-xhdpi mipmap-xxhdpi mipmap-xxxhdpi; do
  target="android/app/src/main/res/$dir"
  if [ -d "$target" ]; then
    cp -f public/pwa-192x192.png "$target/ic_launcher.png"
    cp -f public/pwa-maskable-512x512.png "$target/ic_launcher_round.png"
    cp -f public/pwa-maskable-512x512.png "$target/ic_launcher_foreground.png"
  fi
done
bg_file="android/app/src/main/res/values/ic_launcher_background.xml"
if [ -f "$bg_file" ]; then
  sed -i.bak 's/#FFFFFF/#082447/gI' "$bg_file" && rm -f "$bg_file.bak"
fi

echo "[5/5] Compiling Debug APK with Gradle..."
(cd android && chmod +x gradlew && ./gradlew assembleDebug)

cp -f android/app/build/outputs/apk/debug/app-debug.apk ./tekton-elevators.apk
echo ""
echo "[SUCCESS] APK created: $(pwd)/tekton-elevators.apk"
echo "Transfer tekton-elevators.apk to your Android phone and tap to install."
