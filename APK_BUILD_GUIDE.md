# Tekton Elevators — Complete Free Android APK Conversion Kit

All APK conversion files are included in this project so you never need paid cloud build services:

| File | Purpose |
| --- | --- |
| `build-apk.bat` | One-click Windows APK builder (`tekton-elevators.apk`) |
| `build-apk.sh` | One-command Mac / Linux APK builder (`tekton-elevators.apk`) |
| `capacitor.config.ts` | Capacitor Android configuration (`com.tektonelevators.leadhub`) |
| `.github/workflows/android-apk.yml` | Free GitHub Actions cloud APK build |
| `twa-manifest.json` | Google Bubblewrap TWA config (uses Chrome engine for seamless Google Sign-In) |
| `public/pwa-*.png` | Official Tekton Elevators navy-and-gold app icons |

---

## Method 1: Free Automatic `.apk` via GitHub Actions (No PC Setup Needed)

1. Push/sync this project to GitHub using AI Studio's **GitHub** button.
2. Open your repository on GitHub → click the **Actions** tab.
3. Click **Build Android APK (Free)** → wait ~3 minutes for the green checkmark (or press **Run workflow**).
4. Scroll to **Artifacts** → download **`tekton-elevators-apk`**.
5. Unzip it to get **`tekton-elevators.apk`**, copy it to your Android phone, and install it.

---

## Method 2: One-Click Local Build on Your PC (Free)

Install **Node.js 20+**, **Java 17**, and **Android Studio** (free).

- **Windows:** Double-click **`build-apk.bat`** (or run `build-apk.bat` in Command Prompt).
- **Mac / Linux:** Run:
  ```bash
  chmod +x build-apk.sh
  ./build-apk.sh
  ```

When it finishes, **`tekton-elevators.apk`** appears right in the project folder with the official Tekton Elevators launcher icon.

---

## Method 3: Recommended for Google Sign-In Inside an APK (Bubblewrap TWA)

Standard Android WebViews can restrict Google OAuth popups. To build an `.apk` that uses **Chrome's native engine** (so **Sign in with Google** and **Google Sheets** work seamlessly with zero extra popup issues):

```bash
npm install -g @bubblewrap/cli
bubblewrap build
```

This reads `twa-manifest.json` in the project root and produces **`app-release-signed.apk`** right in your folder (or use the free web wrapper at `https://www.pwabuilder.com` with your published app URL).

---

## Method 4: Instant Zero-Build Phone Install (Fastest)

Open the app URL in **Chrome** on Android → tap **`⋮`** → **Install app** (or tap **Install App** inside the app under **Settings & Logo**). It installs straight to your home screen as **Tekton Leads** with zero build steps and zero cloud fees.
