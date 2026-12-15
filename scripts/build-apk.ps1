# Gera o APK de debug no Windows com um comando:
#   powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
# Resultado: apk\vila-das-moedinhas-debug.apk
#
# Precisa de: Node 22+, Android SDK (Android Studio instala) e JDK 21.
# Se o JDK não estiver no PATH, defina JAVA_HOME antes, ou deixe-o em
# %LOCALAPPDATA%\Programs\jdk-21 (é onde este script procura).
#
# O Gradle do Android não aceita acentos no caminho ("Programação"), então o script
# cria uma letra de unidade temporária (subst) e a remove no fim.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if (-not $env:JAVA_HOME) {
  $jdk = Join-Path $env:LOCALAPPDATA 'Programs\jdk-21'
  if (Test-Path "$jdk\bin\java.exe") { $env:JAVA_HOME = $jdk }
}
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path "$env:JAVA_HOME\bin\java.exe")) { throw 'JDK 21 não encontrado. Instale o JDK 21 ou defina JAVA_HOME.' }
if (-not (Test-Path $env:ANDROID_HOME)) { throw 'Android SDK não encontrado. Instale o Android Studio ou defina ANDROID_HOME.' }

Push-Location $root
try {
  # A versão sai de um lugar só, o package.json: o versionName é igual e o versionCode
  # vem dele (1.2.3 -> 10203), para o Android aceitar a atualização por cima.
  $version = (Get-Content 'package.json' -Raw | ConvertFrom-Json).version
  if ($version -notmatch '^(\d+)\.(\d+)\.(\d+)$') { throw "Versao estranha no package.json: $version" }
  $code = [int]$Matches[1] * 10000 + [int]$Matches[2] * 100 + [int]$Matches[3]
  $gradle = Get-Content 'android\app\build.gradle' -Raw
  $gradle = $gradle -replace 'versionCode\s+\d+', "versionCode $code"
  $gradle = $gradle -replace 'versionName\s+"[^"]*"', ('versionName "' + $version + '"')
  Set-Content 'android\app\build.gradle' -Value $gradle -NoNewline
  Write-Host "Versao $version (versionCode $code)"

  npm run build
  npx cap sync android
  Set-Content -Path 'android\local.properties' -Value ("sdk.dir=" + $env:ANDROID_HOME.Replace([char]92, [char]47)) -Encoding ascii

  $used = (Get-PSDrive -PSProvider FileSystem).Name
  $letter = @('V', 'W', 'X', 'Y', 'Q') | Where-Object { $used -notcontains $_ } | Select-Object -First 1
  subst "$($letter):" $root
  try {
    Push-Location "$($letter):\android"
    .\gradlew.bat assembleDebug --no-daemon
    if ($LASTEXITCODE -ne 0) { throw 'O Gradle falhou.' }
    Pop-Location
  } finally {
    subst "$($letter):" /D
  }

  New-Item -ItemType Directory -Force 'apk' | Out-Null
  # O nome do arquivo é fixo: é ele que faz o link .../releases/latest/download/<nome> funcionar.
  Copy-Item 'android\app\build\outputs\apk\debug\app-debug.apk' 'apk\vila-dos-bichinhos.apk' -Force
  Write-Host "Pronto: $root\apk\vila-dos-bichinhos.apk"
} finally {
  Pop-Location
}
