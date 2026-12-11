#!/bin/bash
# Gera as imagens das redes sociais em redes-sociais/ (na raiz do projeto), com o Chrome sem janela.
set -e
cd "$(dirname "$0")"
SAIDA="$PWD/../../../redes-sociais"; mkdir -p "$SAIDA/destaques" "$SAIDA/carrossel-apresentacao"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
foto() { "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --virtual-time-budget=4000 --window-size="$2" --screenshot="$SAIDA/$3" "file://$PWD/$1" 2>/dev/null; }
foto perfil.html 1080,1080 foto-perfil.png
foto capa-youtube.html 2560,1440 capa-youtube.png
foto capa-linkedin.html 1128,191 capa-linkedin.png
foto post-lancamento.html 1080,1350 post-lancamento.png
n=1; for i in como professores alunos planos duvidas; do foto "destaque.html?i=$i" 1080,1920 "destaques/$n-$i.png"; n=$((n+1)); done
for s in 1 2 3 4 5 6; do foto "carrossel-apresentacao.html?s=$s" 1080,1350 "carrossel-apresentacao/$s.png"; done
# O mesmo carrossel em PDF (o LinkedIn mostra PDF como carrossel de deslizar).
"$CHROME" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=4000 \
  --print-to-pdf="$SAIDA/carrossel-apresentacao/carrossel-linkedin.pdf" "file://$PWD/carrossel-apresentacao.html?pdf=1" 2>/dev/null
echo "Imagens geradas em redes-sociais/."
