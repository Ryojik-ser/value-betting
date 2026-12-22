#!/usr/bin/env bash
# Compila y firma el APK sin Android Studio.
# Necesita: apt install aapt apksigner dalvik-exchange zipalign, y un JDK.
# DEPURAR=1 hace una versión de prueba que se puede inspeccionar con chrome://inspect.
# Uso: LLAVE=/ruta/llave.jks CLAVE=... bash android/construir.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${LLAVE:?Falta LLAVE (archivo .jks)}" "${CLAVE:?Falta CLAVE}"
FW=${ANDROID_JAR:-$HOME/.cache/rancho/android-all-14.jar}
if [ ! -f "$FW" ]; then
  mkdir -p "$(dirname "$FW")"
  curl -fsSL -o "$FW" https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar
fi
V=$(node -p "require('./package.json').version")
COD=$(node -p "'$V'.split('.').reduce((s, n) => s * 100 + +n, 0)")
T=android/salida; rm -rf $T/{gen,clases,assets}; mkdir -p $T/{gen,clases,assets}
node web/construir.js && cp -r web/salida $T/assets/web
aapt package -f -m -J $T/gen -M android/AndroidManifest.xml -S android/res -A $T/assets -I "$FW" \
  --version-code "$COD" --version-name "$V" ${DEPURAR:+--debug-mode} -0 arsc -F $T/sin-firmar.apk
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$FW" -d $T/clases $(find android/java $T/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=$T/classes.dex $T/clases
(cd $T && aapt add sin-firmar.apk classes.dex >/dev/null)
zipalign -f -p 4 $T/sin-firmar.apk $T/alineado.apk
APK="$T/Ganado-Santa-Martha-$V${DEPURAR:+-prueba}.apk"
apksigner sign --ks "$LLAVE" --ks-pass env:CLAVE --min-sdk-version 24 --out "$APK" $T/alineado.apk
apksigner verify --min-sdk-version 24 --verbose "$APK" | head -4
ls -l "$APK"
