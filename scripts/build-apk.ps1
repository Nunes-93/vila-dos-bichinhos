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

# O Android daqui compila com Java 21. Não basta ter um JAVA_HOME: se for outra versão
# (o 17 da máquina, por exemplo), o Gradle para com "invalid source release: 21". Então a
# gente confere a versão de verdade e, se não servir, usa o jdk-21 de %LOCALAPPDATA%\Programs.
# A versão sai do arquivo "release" do próprio JDK: rodar java.exe aqui não serve, porque ele
# escreve a versão no stderr e o PowerShell trataria isso como erro fatal.
function Test-Jdk21([string]$dir) {
  if (-not $dir) { return $false }
  if (-not (Test-Path (Join-Path $dir 'bin\java.exe'))) { return $false }
  $rel = Join-Path $dir 'release'
  if (-not (Test-Path $rel)) { return $false }
  return [bool](Get-Content $rel | Where-Object { $_ -match '^JAVA_VERSION="21' })
}
if (-not (Test-Jdk21 $env:JAVA_HOME)) {
  $jdk = Join-Path $env:LOCALAPPDATA 'Programs\jdk-21'
  if (Test-Jdk21 $jdk) { $env:JAVA_HOME = $jdk }
  else { throw 'JDK 21 não encontrado. Instale o JDK 21 (ou deixe-o em %LOCALAPPDATA%\Programs\jdk-21) e rode de novo.' }
}
Write-Host "Java: $env:JAVA_HOME"
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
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
    .\gradlew.bat assembleRelease --no-daemon
    if ($LASTEXITCODE -ne 0) { throw 'O Gradle falhou.' }
    Pop-Location
  } finally {
    subst "$($letter):" /D
  }

  $saida = 'android\app\build\outputs\apk\release\app-release.apk'
  if (-not (Test-Path $saida)) {
    throw 'O APK saiu sem assinatura. Falta android\keystore.properties (a chave que assina).'
  }
  # O nome do arquivo é fixo: é ele que faz o link .../releases/latest/download/<nome> funcionar.
  New-Item -ItemType Directory -Force 'apk' | Out-Null
  Copy-Item $saida 'apk\vila-dos-bichinhos.apk' -Force

  # Confere a assinatura: sem isto a gente não sabe se o APK saiu assinado mesmo.
  $tools = Get-ChildItem (Join-Path $env:ANDROID_HOME 'build-tools') -Directory | Sort-Object Name -Descending
  $apksigner = $tools | ForEach-Object { Join-Path $_.FullName 'apksigner.bat' } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($apksigner) {
    & $apksigner verify --print-certs 'apk\vila-dos-bichinhos.apk'
    if ($LASTEXITCODE -ne 0) { throw 'O APK nao passou na conferencia de assinatura.' }
  } else {
    Write-Host 'apksigner nao encontrado: nao deu para conferir a assinatura.'
  }
  Write-Host "Pronto: $root\apk\vila-dos-bichinhos.apk"
} finally {
  Pop-Location
}
