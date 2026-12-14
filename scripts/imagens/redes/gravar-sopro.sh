#!/bin/sh
# Grava o Reel 3 "Sopro contínuo em sss" com som: a animação (reel-sopro-sss.html) e o áudio sintetizado
# (inspiração com ruído suave, 4 batidas na contagem e o "sss" com ruído agudo, nos mesmos instantes da animação).
# Uso, na raiz do projeto: sh scripts/imagens/redes/gravar-sopro.sh       → versão das redes sociais (43,5 s)
#                           sh scripts/imagens/redes/gravar-sopro.sh app   → versão para os alunos, sem divulgação (40 s), que aparece no treino do app
set -e
cd "$(dirname "$0")/../../.."
if [ "$1" = app ]; then
  SAIDA=public/videos/exercicios/sopro-sss.mp4; PAGINA='reel-sopro-sss.html?app=1'; DUR=40
else
  SAIDA=redes-sociais/videos/reel-3-sopro-sss.mp4; PAGINA=reel-sopro-sss.html; DUR=43.5
fi
mkdir -p "$(dirname "$SAIDA")"
TMP=$(mktemp -d)
trap 'rm -r "$TMP"' EXIT

NODE_PATH=$PWD/node_modules node scripts/imagens/redes/gravar-video.mjs "scripts/imagens/redes/$PAGINA" "$TMP/video.mp4"

ffmpeg -y -loglevel error \
  -f lavfi -i "anoisesrc=d=4:c=pink:a=0.6:r=48000" \
  -f lavfi -i "sine=f=880:d=0.07:r=48000" \
  -f lavfi -i "anoisesrc=d=6.2:c=white:a=0.6:r=48000:s=7" \
  -f lavfi -i "anoisesrc=d=8:c=white:a=0.6:r=48000:s=3" \
  -filter_complex "\
[0]lowpass=f=1400,highpass=f=200,afade=t=in:d=1.2,afade=t=out:st=3.2:d=0.8,volume=0.5,adelay=11000[insp];\
[1]afade=t=out:st=0.02:d=0.05,volume=0.25,asplit=4[b1][b2][b3][b4];\
[b1]adelay=11000[t1];[b2]adelay=12000[t2];[b3]adelay=13000[t3];[b4]adelay=14000[t4];\
[2]highpass=f=4200,lowpass=f=10000,afade=t=in:d=0.6,afade=t=out:st=5.6:d=0.6,volume=0.12,adelay=18500[s1];\
[3]highpass=f=4200,lowpass=f=10000,equalizer=f=6500:t=q:w=1.2:g=4,afade=t=in:d=0.25,afade=t=out:st=7.6:d=0.4,volume=0.4,adelay=26000[s2];\
[insp][t1][t2][t3][t4][s1][s2]amix=inputs=7:normalize=0,apad=whole_dur=$DUR,atrim=0:$DUR[a]" \
  -map "[a]" -ac 2 "$TMP/som.wav"

ffmpeg -y -loglevel error -i "$TMP/video.mp4" -i "$TMP/som.wav" -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart "$SAIDA"
echo "pronto: $SAIDA"
