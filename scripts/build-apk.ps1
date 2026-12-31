# Membuat APK rilis Android.
param(
    [string]$Arch = 'arm64-v8a'   # untuk emulator: 'arm64-v8a,x86_64'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = 'D:\Program Files\Android\jbr' }
if (-not (Test-Path "$env:JAVA_HOME\bin\java.exe")) {
    throw "JDK tidak ditemukan. Setel JAVA_HOME ke JDK 17 atau 21 (folder 'jbr' milik Android Studio)."
}
if (-not $env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME = 'D:\gradle-cache' }
$env:NODE_ENV = 'production'

# Pakai NDK yang diharapkan bila ada; kalau tidak, versi terbaru yang sudah terpasang.
if (-not (Test-Path "$env:ANDROID_HOME\ndk\27.1.12297006")) {
    $installed = Get-ChildItem "$env:ANDROID_HOME\ndk" -Directory -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | Select-Object -First 1
    if ($installed) { $env:SPENDINGBOARD_NDK = $installed.Name }
}

Push-Location $root
try {
    # npx dan Gradle menulis catatan biasa ke stderr; PowerShell 5.1 menganggapnya galat fatal
    # saat output dialihkan. Keberhasilan dinilai dari kode keluar saja.
    $ErrorActionPreference = 'Continue'
    npx expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'expo prebuild gagal.' }
    Set-Location android
    .\gradlew.bat app:assembleRelease "-PreactNativeArchitectures=$Arch" `
        -I "$root\scripts\ndk.init.gradle" --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Build Gradle gagal.' }
}
finally { Pop-Location }

Write-Output "APK: $root\android\app\build\outputs\apk\release\app-release.apk"
