// Grava um Reel (HTML animado por window.quadro(t)) em MP4 1080×1920, 30 quadros por segundo.
// Uso: node gravar-video.mjs reel-afina.html ../../../redes-sociais/videos/reel-1-afina.mp4
// Precisa do Google Chrome, do ffmpeg (brew install ffmpeg) e do puppeteer-core (npm i -g puppeteer-core ou NODE_PATH).
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import puppeteer from 'puppeteer-core';

const [entrada, saida] = process.argv.slice(2);
const FPS = 30;
mkdirSync(dirname(resolve(saida)), { recursive: true });

const navegador = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--hide-scrollbars'],
});
const pagina = await navegador.newPage();
await pagina.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await pagina.goto('file://' + resolve(entrada), { waitUntil: 'networkidle0' });
await pagina.evaluate(() => document.fonts.ready);
const duracao = await pagina.evaluate(() => window.DURACAO);

const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', resolve(saida)], { stdio: ['pipe', 'inherit', 'inherit'] });

const quadros = Math.round(duracao * FPS);
for (let i = 0; i < quadros; i++) {
  await pagina.evaluate((t) => window.quadro(t), i / FPS);
  const png = await pagina.screenshot({ type: 'png' });
  if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await navegador.close();
console.log(`${quadros} quadros → ${saida}`);
