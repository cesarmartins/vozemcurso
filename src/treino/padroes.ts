// Exercícios padrão Voz em Curso: vêm com o app, para todo professor e aluno.
// Dois tipos:
// - "tempo": passo a passo com cronômetro (aparelhos, respiração, dicção…);
// - "vocalise": o app gera o piano sozinho e o aluno canta com o gráfico de afinação.

import type { CategoriaId } from '../exercicios/catalogo';

interface Base {
  id: string;
  nome: string;
  categoria: CategoriaId;
  /** Aparelho necessário (Canudo, Lax Vox, Respirom…), ou vazio. */
  aparelho: string;
  /** Uma frase sobre para que serve. */
  objetivo: string;
  instrucoes: string[];
  /** Cuidado ou dica final, mostrado em destaque. */
  dica?: string;
  /** Vídeo demonstrando o exercício (em public/), mostrado no treino sob "Ver como fazer". */
  video?: { src: string; capa: string; segundos: number };
}

export interface ExercicioTempo extends Base {
  tipo: 'tempo';
  /** Tempo sugerido, em segundos. */
  duracao: number;
  /** "3 × 10" — séries e repetições, quando fizer sentido. */
  series?: string;
  /** Textos para ler em voz alta (dicção). */
  textos?: string[];
  /** Tabela de sílabas sorteada, falada no ritmo de um clique (com e sem rolha). Substitui o cronômetro. */
  silabas?: { linhas: number; bpm: number };
}

/** Padrão de notas em semitons a partir da tônica (ex.: escala 1-2-3-4-5-4-3-2-1). */
export interface ExercicioVocalise extends Base {
  tipo: 'vocalise';
  padrao: number[];
  /** Duração de cada nota, em segundos. */
  nota: number;
  /** Quantas vezes sobe meio tom (e depois desce de volta). */
  subidas: number;
}

export type ExercicioPadrao = ExercicioTempo | ExercicioVocalise;

/** Identificador usado no histórico de práticas, para não misturar com os áudios da biblioteca. */
export const idPratica = (e: ExercicioPadrao) => `padrao:${e.id}`;

export const EXERCICIOS_PADRAO: ExercicioPadrao[] = [
  // ---------- Respiração ----------
  {
    id: 'respiracao-sss',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/sopro-sss.mp4', capa: '/videos/exercicios/sopro-sss.jpg', segundos: 40 },
    nome: 'Sopro contínuo em "sss"',
    categoria: 'respiracao',
    aparelho: '',
    duracao: 120,
    series: '5 sopros',
    objetivo: 'Controlar a saída do ar, base para sustentar as notas.',
    instrucoes: [
      'Em pé ou sentado com a coluna alongada e os ombros soltos.',
      'Inspire pelo nariz em 4 tempos, sentindo a barriga e as costelas abrirem.',
      'Solte o ar num "sss" contínuo e uniforme, sem apertar a garganta.',
      'Vá até onde for confortável, descanse e repita. Tente manter o som sempre igual do começo ao fim.',
    ],
    dica: 'Não force até o fim do ar. Se sentir tontura, pare e respire normalmente.',
  },
  {
    id: 'respiracao-4-8',
    tipo: 'tempo',
    nome: 'Inspira em 4, solta em 8',
    categoria: 'respiracao',
    aparelho: '',
    video: { src: '/videos/exercicios/respiracao-4-8.mp4', capa: '/videos/exercicios/respiracao-4-8.jpg', segundos: 32 },
    duracao: 120,
    series: '6 respirações',
    objetivo: 'Encher sem pressa e soltar o ar devagar, por igual.',
    instrucoes: [
      'Em pé, com a coluna alongada e as mãos nas costelas, logo acima da cintura.',
      'Inspire pelo nariz contando 4 tempos: sinta as costelas abrirem para os lados e a barriga ir para a frente.',
      'Solte o ar pela boca, num "fff" leve, contando 8 tempos, sem deixar as costelas caírem de uma vez.',
      'Quando ficar fácil, solte em 10 ou 12 tempos. Os ombros não sobem em nenhum momento.',
    ],
    dica: 'Conte num ritmo calmo, cerca de um tempo por segundo. Se sentir tontura, pare e respire normalmente.',
  },
  {
    id: 'respiracao-pulsos',
    tipo: 'tempo',
    nome: 'Pulsos em "f"',
    categoria: 'respiracao',
    aparelho: '',
    video: { src: '/videos/exercicios/respiracao-pulsos.mp4', capa: '/videos/exercicios/respiracao-pulsos.jpg', segundos: 30 },
    duracao: 90,
    series: '4 × 8 pulsos',
    objetivo: 'Acordar a musculatura do abdômen que dá o apoio para cantar.',
    instrucoes: [
      'Em pé, com uma mão na barriga, logo abaixo das costelas.',
      'Solte o ar em "f" curtos e firmes: f! f! f! f!, um por tempo.',
      'Cada "f" é um pulso pequeno da barriga para dentro. Entre um e outro, a barriga solta e o ar entra sozinho.',
      'Faça 8 pulsos, descanse e repita. Depois tente em "s" e em "x".',
    ],
    dica: 'O movimento é da barriga, não do peito nem dos ombros. A garganta fica solta.',
  },
  {
    id: 'respiracao-contagem',
    tipo: 'tempo',
    nome: 'Contagem em um fôlego',
    categoria: 'respiracao',
    aparelho: '',
    video: { src: '/videos/exercicios/respiracao-contagem.mp4', capa: '/videos/exercicios/respiracao-contagem.jpg', segundos: 30 },
    duracao: 120,
    series: '4 vezes',
    objetivo: 'Usar o ar aos poucos enquanto fala, como no canto.',
    instrucoes: [
      'Inspire pelo nariz em 4 tempos, abrindo as costelas.',
      'Conte em voz alta, num tom confortável: "um, dois, três…", sem pressa e com a voz sempre do mesmo tamanho.',
      'Pare antes de faltar ar e anote até onde chegou.',
      'Nas próximas vezes, tente chegar um pouco mais longe sem acelerar a contagem nem apertar a garganta.',
    ],
    dica: 'O objetivo é dosar o ar, não bater recorde. A voz do último número tem que soar igual à do primeiro.',
  },
  {
    id: 'respirom',
    tipo: 'tempo',
    nome: 'Respirom: força para inspirar',
    categoria: 'aparelhos',
    aparelho: 'Respirom',
    duracao: 150,
    series: '3 × 10',
    objetivo: 'Fortalecer a musculatura da respiração com resistência.',
    instrucoes: [
      'Ajuste o Respirom na carga combinada com seu professor ou fonoaudiólogo.',
      'Sentado, com a coluna reta, solte todo o ar fora do aparelho.',
      'Coloque o bocal e inspire com firmeza pelo Respirom.',
      'Tire o bocal e solte o ar devagar. Faça 10 respirações, descanse 30 segundos e repita as séries.',
    ],
    dica: 'Comece com carga leve. Se sentir tontura, descanse antes da próxima série.',
  },

  // ---------- Aparelhos (exercícios de trato vocal semiocluído) ----------
  {
    id: 'canudo-continuo',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/canudo-continuo.mp4', capa: '/videos/exercicios/canudo-continuo.jpg', segundos: 38 },
    nome: 'Canudo: som contínuo',
    categoria: 'aparelhos',
    aparelho: 'Canudo',
    duracao: 120,
    objetivo: 'Aquecer a voz com pouco esforço e equilibrar o ar com a vibração.',
    instrucoes: [
      'Coloque um canudo entre os lábios, fechando bem ao redor dele.',
      'Faça um "uuu" numa nota confortável, sem inflar as bochechas.',
      'Sinta a vibração nos lábios e no rosto. Mantenha de 5 a 8 segundos e respire.',
      'Repita mudando a nota aos poucos, sempre na região confortável.',
    ],
    dica: 'O som sai baixinho mesmo: o trabalho está acontecendo por dentro.',
  },
  {
    id: 'canudo-sirene',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/canudo-sirene.mp4', capa: '/videos/exercicios/canudo-sirene.jpg', segundos: 32 },
    nome: 'Canudo: sirene',
    categoria: 'aparelhos',
    aparelho: 'Canudo',
    duracao: 120,
    objetivo: 'Ligar o grave ao agudo sem quebras.',
    instrucoes: [
      'Com o canudo nos lábios, comece numa nota grave confortável.',
      'Deslize para o agudo e volte, como uma sirene, sem parar o som.',
      'Aumente a extensão aos poucos a cada repetição.',
      'Se a voz "quebrar", diminua a extensão e passe devagar por esse ponto.',
    ],
  },
  {
    id: 'laxvox',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/laxvox.mp4', capa: '/videos/exercicios/laxvox.jpg', segundos: 38 },
    nome: 'Lax Vox: bolhas na água',
    categoria: 'aparelhos',
    aparelho: 'Lax Vox',
    duracao: 180,
    objetivo: 'Relaxar e aquecer a voz com a resistência da água.',
    instrucoes: [
      'Encha uma garrafa com água e coloque a ponta do tubo de 2 a 5 cm abaixo da superfície.',
      'Faça um "uuu" contínuo pelo tubo, formando bolhas constantes.',
      'Depois faça sirenes do grave ao agudo, mantendo as bolhas regulares.',
      'Termine cantando uma melodia simples pelo tubo.',
    ],
    dica: 'Quanto mais fundo o tubo, mais resistência. Comece raso.',
  },

  // ---------- Vibração (sem aparelho) ----------
  {
    id: 'vibracao-labios',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/vibracao-labios.mp4', capa: '/videos/exercicios/vibracao-labios.jpg', segundos: 35 },
    nome: 'Vibração de lábios (brrr)',
    categoria: 'vibracao',
    aparelho: '',
    duracao: 120,
    objetivo: 'Soltar a musculatura e aquecer com leveza.',
    instrucoes: [
      'Solte os lábios e sopre fazendo "brrr", como um motorzinho.',
      'Se os lábios travarem, apoie as pontas dos dedos nas bochechas.',
      'Mantenha numa nota confortável e depois faça escalas e sirenes.',
    ],
  },
  {
    id: 'vibracao-lingua',
    tipo: 'tempo',
    nome: 'Vibração de língua (trrr)',
    categoria: 'vibracao',
    aparelho: '',
    duracao: 90,
    objetivo: 'Soltar a língua e a articulação.',
    instrucoes: [
      'Encoste a ponta da língua atrás dos dentes de cima e sopre fazendo "trrr".',
      'Mantenha numa nota confortável, depois deslize do grave ao agudo.',
      'Se não sair, faça só com o sopro, sem som, até a língua vibrar.',
    ],
  },
  {
    id: 'humming',
    tipo: 'tempo',
    nome: 'Humming: "mmm" no rosto',
    categoria: 'vibracao',
    aparelho: '',
    video: { src: '/videos/exercicios/humming.mp4', capa: '/videos/exercicios/humming.jpg', segundos: 32 },
    duracao: 120,
    objetivo: 'Levar a vibração da voz para a frente do rosto, com pouco esforço.',
    instrucoes: [
      'Feche os lábios de leve, com os dentes separados e a língua solta.',
      'Faça um "mmm" numa nota confortável, como quem concorda com alguém.',
      'Procure a vibração nos lábios, no nariz e nas bochechas. Se precisar, encoste um dedo nos lábios para sentir.',
      'Deslize o "mmm" do grave ao agudo e volte. No fim, abra para "mmm-aaa" mantendo a vibração na frente.',
    ],
    dica: 'Se a vibração ficar só na garganta, sorria de leve e pense o som "na ponta do nariz".',
  },
  {
    id: 'brrr-piano',
    tipo: 'vocalise',
    nome: 'Brrr com o piano',
    categoria: 'vibracao',
    aparelho: '',
    video: { src: '/videos/exercicios/brrr-piano.mp4', capa: '/videos/exercicios/brrr-piano.jpg', segundos: 31 },
    padrao: [0, 4, 7, 4, 0],
    nota: 0.55,
    subidas: 4,
    objetivo: 'Afinar o arpejo com os lábios vibrando, sem esforço na garganta.',
    instrucoes: [
      'Use fones de ouvido.',
      'Faça a vibração de lábios ("brrr") cantando junto com o piano: 1-3-5-3-1.',
      'Mantenha os lábios vibrando do começo ao fim. Se travarem, apoie os dedos nas bochechas.',
      'Olhe o gráfico: mesmo com "brrr", a linha da voz deve ficar em cima das barras.',
    ],
  },

  // ---------- Aquecimento com piano ----------
  {
    id: 'escala-5-notas',
    tipo: 'vocalise',
    video: { src: '/videos/exercicios/escala-5-notas.mp4', capa: '/videos/exercicios/escala-5-notas.jpg', segundos: 32 },
    nome: 'Escala de 5 notas',
    categoria: 'aquecimento',
    aparelho: '',
    padrao: [0, 2, 4, 5, 7, 5, 4, 2, 0],
    nota: 0.45,
    subidas: 5,
    objetivo: 'Afinar subindo e descendo a escala, meio tom de cada vez.',
    instrucoes: [
      'Use fones de ouvido.',
      'Cante junto com o piano em "u" ou "a": 1-2-3-4-5-4-3-2-1.',
      'A cada repetição o piano sobe meio tom; no fim, desce de volta.',
      'Olhe o gráfico: a linha verde em cima das barras é a nota certa.',
    ],
  },
  {
    id: 'arpejo',
    tipo: 'vocalise',
    nome: 'Arpejo 1-3-5-8',
    categoria: 'aquecimento',
    aparelho: '',
    padrao: [0, 4, 7, 12, 7, 4, 0],
    nota: 0.5,
    subidas: 4,
    objetivo: 'Treinar saltos afinados entre as notas do acorde.',
    instrucoes: [
      'Use fones de ouvido.',
      'Cante em "a" ou "ô" acompanhando o piano: 1-3-5-8-5-3-1.',
      'Mire a nota antes de cantar, sem escorregar entre elas.',
    ],
  },
  {
    id: 'nota-longa',
    tipo: 'vocalise',
    nome: 'Notas longas',
    categoria: 'aquecimento',
    aparelho: '',
    padrao: [0, 2, 4],
    nota: 1.6,
    subidas: 3,
    objetivo: 'Sustentar a nota afinada e estável, sem oscilar.',
    instrucoes: [
      'Use fones de ouvido.',
      'Cante cada nota do piano em "a", segurando até a próxima.',
      'Tente deixar a linha da voz reta e verde no gráfico.',
    ],
  },
  {
    id: 'escala-9-notas',
    tipo: 'vocalise',
    nome: 'Escala de 9 notas',
    categoria: 'aquecimento',
    aparelho: '',
    video: { src: '/videos/exercicios/escala-9-notas.mp4', capa: '/videos/exercicios/escala-9-notas.jpg', segundos: 29 },
    padrao: [0, 2, 4, 5, 7, 9, 11, 12, 14, 12, 11, 9, 7, 5, 4, 2, 0],
    nota: 0.3,
    subidas: 2,
    objetivo: 'Passar por toda a extensão com agilidade, ligando o grave ao agudo.',
    instrucoes: [
      'Use fones de ouvido. Faça depois da Escala de 5 notas, com a voz já aquecida.',
      'Cante em "a" ou "i", ligando as notas, sem parar entre elas.',
      'Suba e desça num fôlego só: respire antes de começar cada escala.',
      'No agudo, deixe a voz mais leve em vez de empurrar. Se ficar alto demais, pare e espere a descida.',
    ],
  },

  // ---------- Dicção ----------
  {
    id: 'trava-linguas',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/trava-linguas.mp4', capa: '/videos/exercicios/trava-linguas.jpg', segundos: 35 },
    nome: 'Trava-línguas',
    categoria: 'diccao',
    aparelho: '',
    duracao: 120,
    objetivo: 'Deixar a articulação clara e ágil.',
    instrucoes: [
      'Leia cada frase devagar, exagerando os movimentos da boca.',
      'Repita três vezes, acelerando aos poucos sem perder a clareza.',
    ],
    textos: [
      'O rato roeu a roupa do rei de Roma.',
      'Três pratos de trigo para três tigres tristes.',
      'O peito do pé de Pedro é preto.',
      'A aranha arranha a rã. A rã arranha a aranha.',
      'Num ninho de mafagafos há sete mafagafinhos.',
    ],
  },
  {
    id: 'leitura-rolha',
    tipo: 'tempo',
    nome: 'Leitura com rolha',
    categoria: 'diccao',
    aparelho: 'Rolha',
    duracao: 120,
    objetivo: 'Fortalecer a articulação para a letra ficar clara ao cantar.',
    instrucoes: [
      'Segure uma rolha (ou uma caneta) entre os dentes da frente, sem morder forte.',
      'Leia um trecho de uma música em voz alta, tentando ser entendido.',
      'Tire a rolha e leia de novo: perceba como as palavras ficam mais claras.',
    ],
    dica: 'Pare se sentir dor na mandíbula.',
  },
  {
    id: 'silabas-rolha',
    tipo: 'tempo',
    nome: 'Sílabas com rolha',
    categoria: 'diccao',
    aparelho: 'Rolha',
    duracao: 120,
    series: '4 linhas, com e sem rolha',
    silabas: { linhas: 4, bpm: 80 },
    objetivo: 'Treinar os encontros com R (PR, BR, TR, DR, CR, GR, FR) para a letra sair clara.',
    instrucoes: [
      'Segure a rolha (ou uma caneta) entre os dentes da frente, sem morder forte.',
      'Toque em Iniciar. A cada clique, fale a sílaba marcada pela bolinha.',
      'Cada linha vai duas vezes: primeiro com a rolha, depois sem. Os cliques graves avisam a hora de colocar ou tirar a rolha.',
      'Exagere o movimento dos lábios e da língua, e deixe o R bem vibrado.',
    ],
    dica: 'A sequência muda a cada vez que você entra. Se estiver rápido, diminua o bpm. Pare se sentir dor na mandíbula.',
  },
  {
    id: 'vogais',
    tipo: 'tempo',
    nome: 'Vogais bem abertas',
    categoria: 'diccao',
    aparelho: '',
    duracao: 60,
    objetivo: 'Abrir espaço na boca e definir cada vogal.',
    instrucoes: [
      'Fale A, É, Ê, I, Ó, Ô, U devagar, exagerando o formato da boca.',
      'Depois cante as mesmas vogais numa nota confortável, mantendo o formato.',
    ],
  },

  // ---------- Desaquecimento ----------
  {
    id: 'bocejo-suspiro',
    tipo: 'tempo',
    video: { src: '/videos/exercicios/bocejo-suspiro.mp4', capa: '/videos/exercicios/bocejo-suspiro.jpg', segundos: 29 },
    nome: 'Bocejo-suspiro',
    categoria: 'pos-show',
    aparelho: '',
    duracao: 60,
    objetivo: 'Relaxar a garganta depois do treino.',
    instrucoes: [
      'Boceje de verdade, sentindo a garganta abrir.',
      'Solte o ar num suspiro com som, do médio para o grave.',
      'Repita devagar algumas vezes.',
    ],
  },
  {
    id: 'canudo-grave',
    tipo: 'tempo',
    nome: 'Canudo descendo para o grave',
    categoria: 'pos-show',
    aparelho: 'Canudo',
    duracao: 90,
    objetivo: 'Desaquecer e devolver a voz à fala.',
    instrucoes: [
      'Com o canudo, faça sirenes curtas sempre descendo, do médio para o grave.',
      'Termine numa nota da sua voz de fala, bem leve.',
    ],
  },
  {
    id: 'massagem-rosto',
    tipo: 'tempo',
    nome: 'Massagem no rosto e na mandíbula',
    categoria: 'pos-show',
    aparelho: '',
    video: { src: '/videos/exercicios/massagem-rosto.mp4', capa: '/videos/exercicios/massagem-rosto.jpg', segundos: 32 },
    duracao: 90,
    objetivo: 'Soltar a mandíbula e o rosto depois de cantar.',
    instrucoes: [
      'Com a boca entreaberta, apoie as pontas dos dedos logo abaixo das maçãs do rosto, na frente das orelhas.',
      'Faça círculos lentos e firmes, descendo até o ângulo da mandíbula.',
      'Deixe o queixo cair, solto, enquanto massageia. Ele não precisa fazer força nenhuma.',
      'Termine massageando de leve as têmporas e embaixo do queixo.',
    ],
    dica: 'Pressão firme, mas sem dor. Bom também antes de dormir em dias de muito ensaio.',
  },
  {
    id: 'alongamento-pescoco',
    tipo: 'tempo',
    nome: 'Alongamento de pescoço e ombros',
    categoria: 'pos-show',
    aparelho: '',
    video: { src: '/videos/exercicios/alongamento-pescoco.mp4', capa: '/videos/exercicios/alongamento-pescoco.jpg', segundos: 36 },
    duracao: 120,
    objetivo: 'Soltar a tensão que vai para o pescoço e os ombros ao cantar.',
    instrucoes: [
      'Sentado ou em pé, com a coluna alongada. Respire devagar durante todo o exercício.',
      'Incline a cabeça para o lado, levando a orelha em direção ao ombro, e fique 15 segundos. Repita do outro lado.',
      'Leve o queixo devagar em direção ao peito e fique 15 segundos.',
      'Suba os ombros em direção às orelhas, segure 2 segundos e solte de uma vez. Faça 5 vezes, depois gire os ombros para trás.',
    ],
    dica: 'Movimentos lentos, sem forçar e sem girar a cabeça em círculos completos. Pare se sentir dor ou tontura.',
  },
];

export const padraoPorId = new Map(EXERCICIOS_PADRAO.map((e) => [e.id, e] as const));

/** Duração estimada de um vocalise: subir e descer, com respiro entre as repetições. */
export function duracaoVocalise(e: ExercicioVocalise): number {
  const repeticoes = e.subidas * 2 + 1;
  return Math.round(repeticoes * (e.padrao.length * e.nota + 1.2));
}

export const duracaoDe = (e: ExercicioPadrao) => (e.tipo === 'tempo' ? e.duracao : duracaoVocalise(e));
