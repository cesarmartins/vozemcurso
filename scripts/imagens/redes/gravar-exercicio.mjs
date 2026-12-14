// Grava um vídeo de exercício (scripts/imagens/redes/exercicios/*.html) em MP4 1080×1920, 30 quadros por segundo,
// com o som sintetizado pela própria página (window.SOM) e, se houver, falas em português (window.FALAS, voz do macOS).
// Uso, na raiz do projeto:
//   node scripts/imagens/redes/gravar-exercicio.mjs canudo-continuo          → redes-sociais/videos/exercicios/canudo-continuo.mp4
//   node scripts/imagens/redes/gravar-exercicio.mjs canudo-continuo --app    → public/videos/exercicios/canudo-continuo.mp4 (+ capa .jpg)
// Precisa do Google Chrome, do ffmpeg e do puppeteer-core (node_modules do projeto).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const puppeteer = createRequire(resolve('package.json'))('puppeteer-core');
const [nome, opcao] = process.argv.slice(2);
const app = opcao === '--app';
const FPS = 30;
const pagina = resolve(`scripts/imagens/redes/exercicios/${nome}.html`);
const saida = resolve(app ? `public/videos/exercicios/${nome}.mp4` : `redes-sociais/videos/exercicios/${nome}.mp4`);
mkdirSync(resolve(saida, '..'), { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'video-'));

try {
  const navegador = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--hide-scrollbars', '--allow-file-access-from-files'],
  });
  const p = await navegador.newPage();
  await p.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await p.goto('file://' + pagina + (app ? '?app=1' : ''), { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);
  const duracao = await p.evaluate(() => window.DURACAO);

  // Som: o da página e as falas.
  writeFileSync(join(tmp, 'som.wav'), Buffer.from(await p.evaluate(() => window.SOM()), 'base64'));
  const falas = await p.evaluate(() => window.FALAS ?? []);

  // Vídeo.
  const video = join(tmp, 'video.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '18', video], { stdio: ['pipe', 'inherit', 'inherit'] });
  const quadros = Math.round(duracao * FPS);
  for (let i = 0; i < quadros; i++) {
    await p.evaluate((t) => window.quadro(t), i / FPS);
    const png = await p.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await navegador.close();

  // Mistura as falas (say -v Luciana) no som.
  const entradas = ['-i', join(tmp, 'som.wav')];
  const filtros = [];
  falas.forEach((f, i) => {
    const arq = join(tmp, `fala${i}.aiff`);
    execFileSync('say', ['-v', f.voz ?? 'Luciana', '-r', String(f.taxa ?? 170), '-o', arq, f.texto]);
    entradas.push('-i', arq);
    filtros.push(`[${i + 1}]aresample=48000,volume=${f.volume ?? 1.6},adelay=${Math.round(f.t * 1000)}:all=1[f${i}]`);
  });
  const mix = falas.length
    ? [...filtros, `[0]${falas.map((_, i) => `[f${i}]`).join('')}amix=inputs=${falas.length + 1}:normalize=0,atrim=0:${duracao}[a]`].join(';')
    : `[0]atrim=0:${duracao}[a]`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...entradas, '-filter_complex', mix, '-map', '[a]', '-ac', '2', join(tmp, 'final.wav')]);

  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', join(tmp, 'final.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k',
    '-shortest', '-movflags', '+faststart', saida]);
  if (app) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.6', '-i', saida, '-frames:v', '1', '-vf', 'scale=540:-1', '-q:v', '4', saida.replace(/\.mp4$/, '.jpg')]);
  console.log(`${quadros} quadros → ${saida}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
