# Tekton Elevators — Free Android App & APK Build Guide

This app runs **100% free of cloud server costs** because leads are stored directly in your own **Google Sheets** account.

---

## Option 1: Install Instantly on Android / iPhone (Fastest — Zero Build Needed)

This app is now a full **Progressive Web App (PWA)** with official Tekton Elevators app icons and offline shell caching.

1. Open the app URL in **Chrome** on Android (or **Safari** on iPhone/iPad).
2. Tap **Install App** inside the app (under **Settings & Logo** or top header), **or** tap Chrome menu `⋮` → **Install app** / **Add to Home screen**.
3. The **Tekton Leads** icon appears in your phone's app drawer and opens full-screen without a browser bar.

---

## Option 2: Download a Real `.apk` File Automatically via Free GitHub Actions

1. Use the **GitHub** button in AI Studio to push this source code to a repository on your GitHub account.
2. Open your repository on GitHub → click the **Actions** tab.
3. The included workflow **Build Android APK (Free)** (`.github/workflows/android-apk.yml`) runs automatically on push (or click **Run workflow**).
4. Once it finishes (~3 minutes), click the completed run → scroll to **Artifacts** → download **`tekton-elevators-lead-hub-apk`**.
5. Unzip it to get **`app-debug.apk`**, transfer it to your Android phone, and install it.

> **Note on Google Sign-In inside an APK:** Android WebViews sometimes restrict Google OAuth popups inside `capacitor://` or `https://localhost`. For the smoothest free Google Sign-In experience on Android, **Option 1 (Chrome Install App)** uses native Chrome authentication with zero extra OAuth configuration. If you build an APK with Capacitor, add your Android origin / SHA-1 certificate in Firebase Console → Authentication → Settings → Authorized domains.

---

## Option 3: Build `.apk` Locally on Your PC (Free with Android Studio)

Prerequisites: **Node.js 20+**, **Java 17**, and **Android Studio** (free).

```bash
# 1. Install dependencies and build the web app
npm install
npm run build

# 2. Add Capacitor Android project (first time only)
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android

# 3. Copy the web build into the Android project
npx cap sync android

# 4. Option A: Open in Android Studio -> Build -> Build APK(s)
npx cap open android

# 4. Option B: Build from command line (outputs android/app/build/outputs/apk/debug/app-debug.apk)
cd android
./gradlew assembleDebug
```
