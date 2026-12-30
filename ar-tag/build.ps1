param(
    [string] $JavaHome,
    [string] $BuildTools,
    [string] $PlatformJar
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = $PSScriptRoot
$workspace = Join-Path $root '.build'
if (-not $JavaHome) {
    $JavaHome = (Get-ChildItem $workspace -Directory -Filter 'jdk-*' | Select-Object -First 1).FullName
}
if (-not $BuildTools) { $BuildTools = Join-Path $workspace 'android-15' }
if (-not $PlatformJar) { $PlatformJar = Join-Path $workspace 'android-35/android.jar' }
$work = Join-Path $workspace (New-Guid).ToString()
$classes = Join-Path $work 'classes'
$dex = Join-Path $work 'dex'
New-Item -ItemType Directory -Force -Path $classes, $dex | Out-Null

$java = Join-Path $JavaHome 'bin/java.exe'
$javac = Join-Path $JavaHome 'bin/javac.exe'
$keytool = Join-Path $JavaHome 'bin/keytool.exe'
$aapt2 = Join-Path $BuildTools 'aapt2.exe'
$aligner = Join-Path $BuildTools 'zipalign.exe'
$aapt = Join-Path $work 'resources.zip'
$unsigned = Join-Path $work 'unsigned.apk'
$aligned = Join-Path $work 'aligned.apk'
$output = Join-Path $root '光点-AR-试玩.apk'

& $aapt2 compile --dir (Join-Path $root 'android/res') -o $aapt
& $aapt2 link -I $PlatformJar --manifest (Join-Path $root 'android/AndroidManifest.xml') `
    -A (Join-Path $root 'web') -o $unsigned $aapt
$sources = Get-ChildItem (Join-Path $root 'android/src') -Recurse -Filter '*.java' | Select-Object -ExpandProperty FullName
& $javac -encoding UTF-8 --release 8 -cp $PlatformJar -d $classes $sources
$compiled = Get-ChildItem $classes -Recurse -Filter '*.class' | Select-Object -ExpandProperty FullName
& $java -cp (Join-Path $BuildTools 'lib/d8.jar') com.android.tools.r8.D8 `
    --min-api 26 --lib $PlatformJar --output $dex $compiled

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::Open($unsigned, [IO.Compression.ZipArchiveMode]::Update)
try {
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, (Join-Path $dex 'classes.dex'), 'classes.dex') | Out-Null
} finally {
    $archive.Dispose()
}
& $aligner -f 4 $unsigned $aligned

$key = Join-Path $workspace 'trial-signing.jks'
if (-not (Test-Path -LiteralPath $key)) {
    & $keytool -genkeypair -keystore $key -storepass android -keypass android -alias ar-tag `
        -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=AR Tag Trial'
}
$signer = Join-Path $BuildTools 'lib/apksigner.jar'
& $java -jar $signer sign --ks $key --ks-pass pass:android --out $output $aligned
& $java -jar $signer verify --verbose $output
Write-Output $output
