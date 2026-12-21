// Capacitor configuration for building a free standalone Android APK locally
// or via GitHub Actions (.github/workflows/android-apk.yml).
// See APK_BUILD_GUIDE.md for step-by-step instructions.

const config = {
  appId: 'com.tektonelevators.leadhub',
  appName: 'Tekton Leads',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#082447',
  },
};

export default config;
