@echo off
setlocal
echo ============================================================
echo  Tekton Elevators - Free Android APK Builder (Windows)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Download Node 20+ from https://nodejs.org
  pause
  exit /b 1
)

where java >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Java 21 is not installed. Install Temurin 21 or Android Studio first.
  pause
  exit /b 1
)

echo [1/5] Installing web dependencies...
call npm install
if errorlevel 1 goto :fail

echo [2/5] Building production web app into dist\ ...
call npm run build
if errorlevel 1 goto :fail

echo [3/5] Installing Capacitor Android tooling...
call npm install --no-save @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7
if errorlevel 1 goto :fail

if not exist android (
  echo [4/5] Creating Android project...
  call npx cap add android
  if errorlevel 1 goto :fail
) else (
  echo [4/5] Android project already exists. Skipping add step.
)

call npx cap sync android
if errorlevel 1 goto :fail

echo Applying Tekton Elevators launcher icons...
for %%D in (mipmap-mdpi mipmap-hdpi mipmap-xhdpi mipmap-xxhdpi mipmap-xxxhdpi) do (
  if exist android\app\src\main\res\%%D (
    copy /Y public\pwa-192x192.png android\app\src\main\res\%%D\ic_launcher.png >nul
    copy /Y public\pwa-maskable-512x512.png android\app\src\main\res\%%D\ic_launcher_round.png >nul
    copy /Y public\pwa-maskable-512x512.png android\app\src\main\res\%%D\ic_launcher_foreground.png >nul
  )
)

echo [5/5] Compiling Debug APK with Gradle...
pushd android
call gradlew.bat assembleDebug
set BUILD_ERR=%ERRORLEVEL%
popd
if not "%BUILD_ERR%"=="0" goto :fail

copy /Y android\app\build\outputs\apk\debug\app-debug.apk tekton-elevators.apk >nul
echo.
echo [SUCCESS] APK created: %CD%\tekton-elevators.apk
echo Transfer tekton-elevators.apk to your Android phone and tap to install.
pause
exit /b 0

:fail
echo.
echo [FAILED] APK build stopped due to an error above.
echo Make sure Android Studio / Android SDK is installed and ANDROID_HOME is set.
pause
exit /b 1
