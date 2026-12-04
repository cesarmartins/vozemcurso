#!/bin/bash
# Gera as imagens das redes sociais em redes-sociais/ (na raiz do projeto), com o Chrome sem janela.
set -e
cd "$(dirname "$0")"
SAIDA="$PWD/../../../redes-sociais"; mkdir -p "$SAIDA/destaques"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
foto() { "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --virtual-time-budget=4000 --window-size="$2" --screenshot="$SAIDA/$3" "file://$PWD/$1" 2>/dev/null; }
foto perfil.html 1080,1080 foto-perfil.png
foto capa-youtube.html 2560,1440 capa-youtube.png
foto capa-linkedin.html 1128,191 capa-linkedin.png
foto post-lancamento.html 1080,1350 post-lancamento.png
n=1; for i in como professores alunos planos duvidas; do foto "destaque.html?i=$i" 1080,1920 "destaques/$n-$i.png"; n=$((n+1)); done
echo "Imagens geradas em redes-sociais/."
