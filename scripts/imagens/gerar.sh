#!/bin/bash
# Gera as imagens do site a partir dos HTML desta pasta, usando o Chrome sem janela.
set -e
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --virtual-time-budget=4000 --window-size=1200,630 --screenshot="$PWD/../../public/og-image.png" "file://$PWD/compartilhar.html"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --virtual-time-budget=2000 --window-size=180,180 --screenshot="$PWD/../../public/apple-touch-icon.png" "file://$PWD/icone.html"
# Ícones do app instalável (PWA).
for t in 192 512; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 \
    --virtual-time-budget=2000 --window-size=$t,$t --screenshot="$PWD/../../public/icone-$t.png" "file://$PWD/icone-app.html?s=$t"
done
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --virtual-time-budget=2000 --window-size=512,512 --screenshot="$PWD/../../public/icone-maskable-512.png" "file://$PWD/icone-app.html?s=512&m=1"
echo "Imagens geradas em public/."
