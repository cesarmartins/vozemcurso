# Redes sociais do Voz em Curso

Imagens geradas por `bash scripts/imagens/redes/gerar.sh` (edite os HTML de lá e rode de novo).

| Arquivo | Onde usar | Tamanho |
|---|---|---|
| foto-perfil.png | Foto de perfil em todas as redes (Instagram, TikTok, YouTube, LinkedIn, Facebook, WhatsApp) | 1080×1080 |
| capa-youtube.png | Banner do canal do YouTube (a parte do centro aparece em todos os aparelhos) | 2560×1440 |
| capa-linkedin.png | Capa da página da empresa no LinkedIn | 1128×191 |
| destaques/1-como.png … 5-duvidas.png | Capas dos destaques do Instagram (Como funciona, Professores, Alunos, Planos, Dúvidas) | 1080×1920 |

| post-lancamento.png | Publicação de lançamento (LinkedIn e Instagram) | 1080×1350 |
| carrossel-apresentacao/1.png … 6.png | Primeiro post do Instagram e do Facebook (carrossel "Conheça o Voz em Curso") | 1080×1350 |
| carrossel-apresentacao/carrossel-linkedin.pdf | O mesmo carrossel como documento do LinkedIn | 6 páginas |
| videos/exercicios/*.mp4 | Um vídeo por exercício (canudo contínuo, canudo sirene, Lax Vox, vibração de lábios, escala de 5 notas, trava-línguas, bocejo-suspiro, inspira em 4 e solta em 8, pulsos em "f", contagem em um fôlego, humming, brrr com o piano, escala de 9 notas, massagem no rosto, alongamento de pescoço), com som. A versão para os alunos, sem divulgação, fica em `public/videos/exercicios/` e aparece no treino em "Ver como fazer". Gerar: `node scripts/imagens/redes/gravar-exercicio.mjs <nome> [--app]` (as animações ficam em `scripts/imagens/redes/exercicios/`) | 1080×1920, 29 a 42 s |
| videos/reel-3-sopro-sss.mp4 | Reel / TikTok / Shorts do exercício "Sopro contínuo em sss": postura, inspiração em 4 tempos, língua e boca por dentro, sopro (com som do "sss"; se usar música, deixe baixa). Gerar: `sh scripts/imagens/redes/gravar-sopro.sh` | 1080×1920, 43 s |
| ../public/videos/exercicios/sopro-sss.mp4 | Mesmo vídeo do "Sopro contínuo em sss" para os alunos, mostrado no treino do app em "Ver como fazer": sem a tela final de divulgação, termina em "Descanse e repita". Gerar: `sh scripts/imagens/redes/gravar-sopro.sh app` | 1080×1920, 40 s |
| videos/reel-2-conheca.mp4 | Primeiro TikTok; também Reel e Short "Conheça o Voz em Curso" (sem som) | 1080×1920, 17 s |
| videos/reel-1-afina.mp4 | Reel / TikTok / Shorts "Você afina ou acha que afina?" (sem som: escolha a música no app) | 1080×1920, 15 s |

Plano de postagens: [calendario-30-dias.md](calendario-30-dias.md). Textos dos primeiros posts: [primeiros-posts.md](primeiros-posts.md).
Vídeos: edite `scripts/imagens/redes/reel-afina.html` e rode
`node scripts/imagens/redes/gravar-video.mjs scripts/imagens/redes/reel-afina.html redes-sociais/videos/reel-1-afina.mp4`
(precisa do ffmpeg: `brew install ffmpeg`).

## Textos prontos

**Instagram / TikTok (bio, até 150 caracteres)**
Treino vocal com afinador, rotina e exercícios do seu professor 🎤
Para professores e alunos de canto · 7 dias grátis ⬇️
Link: https://vozemcurso.com.br

**LinkedIn (slogan)**
Afinador, rotina de treino e agenda para professores de canto e seus alunos.

**YouTube / Facebook (descrição)**
O Voz em Curso é o app de treino vocal para aulas de canto. O aluno pratica em casa com afinador
em tempo real, rotina de treino diária e os exercícios que o professor manda; o professor acompanha
a afinação nota a nota, organiza a turma e a agenda das aulas. Teste grátis por 7 dias em
https://vozemcurso.com.br · Contato: contato@vozemcurso.com.br

**Nomes de usuário:** use o mesmo em todas: @vozemcurso (ou @vozemcurso.app se estiver ocupado).
