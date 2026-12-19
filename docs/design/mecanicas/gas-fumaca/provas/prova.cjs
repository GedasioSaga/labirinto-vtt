// Provas do protótipo do gás como fumaça: folha de contato, tempo de quadro e 4 prints.
// node prova.cjs [gpu|swiftshader]
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.join('C:/dev/labirinto/node_modules/playwright'));
const DESTINO = 'C:/dev/labirinto/docs/design/mecanicas/gas-fumaca';
const url = 'file:///C:/dev/labirinto/docs/design/mecanicas/gas-fumaca/index.html';
const modoGl = process.argv[2] || 'gpu';
const salvarDataUrl = (arquivo, dataUrl) => fs.writeFileSync(arquivo, Buffer.from(dataUrl.split(',')[1], 'base64'));

(async () => {
  const args = modoGl === 'gpu'
    ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const executablePath = 'C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
  const browser = await chromium.launch({ headless: true, args, executablePath });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(url);
  await page.waitForTimeout(600);
  const gl = await page.evaluate(() => window.__lab.infoGL());

  // ---- (a) folha de contato: a recomendada (Névoa tóxica densa) e o Hoje, nos mesmos instantes ----
  const tempos = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5];
  const folha = await page.evaluate((tempos) => window.__lab.folha({
    titulo: 'Gás do Perigo · a mancha grande de 12x8 com o buraco, de 0 a 5,5 s (olho de 2 casas na Lara)',
    recorte: { x: 19, y: 3, w: 17, h: 13 }, escala: 0.5,
    linhas: [
      { rotulo: 'Proposta · Névoa tóxica densa (0 a 2,5 s)', modo: 'proposta', efeito: 'densa', tempos: tempos.slice(0, 6) },
      { rotulo: 'Proposta · Névoa tóxica densa (3 a 5,5 s)', modo: 'proposta', efeito: 'densa', tempos: tempos.slice(6) },
      { rotulo: 'Hoje · gasDoPerigo.ts sobre as casas (0 a 2,5 s)', modo: 'hoje', tempos: tempos.slice(0, 6) },
      { rotulo: 'Hoje · gasDoPerigo.ts sobre as casas (3 a 5,5 s)', modo: 'hoje', tempos: tempos.slice(6) },
    ],
  }), tempos);
  salvarDataUrl(path.join(DESTINO, 'folha.png'), folha);

  // ---- (b) tempo de quadro: custo do gás por quadro (desenha + espera a placa) e intervalo do rAF ----
  const medidas = { gl, viewport: '1920x1080, deviceScaleFactor 1', quadros: 300, cena: {}, cheia: {} };
  for (const [nome, prep] of [['cena', 'cenaDeTeste'], ['cheia', 'encherTudo']]) {
    await page.evaluate((p) => { window.__lab.setAnda(false); window.__lab[p](); }, prep);
    await page.waitForTimeout(100);
    medidas[nome].nada = await page.evaluate(() => window.__lab.medirGas('nada', 300));
    medidas[nome].hoje = await page.evaluate(() => window.__lab.medirGas('hoje', 300));
    for (const ef of ['densa', 'solta', 'rente']) {
      await page.evaluate((e) => window.__lab.aplicarEfeito(e), ef);
      medidas[nome][`proposta_${ef}`] = await page.evaluate(() => window.__lab.medirGas('proposta', 300));
    }
  }
  // a página andando sozinha (30 passos por segundo do gás, como o app), 5 s cada
  await page.evaluate(() => { window.__lab.cenaDeTeste(); window.__lab.aplicarEfeito('densa'); });
  const raf = {};
  for (const modo of ['hoje', 'proposta']) {
    await page.evaluate((m) => { window.__lab.aplicarModo(m); window.__lab.setAnda(true); }, modo);
    await page.waitForTimeout(500);
    raf[modo] = await page.evaluate(() => window.__lab.medirQuadros(5000));
  }
  medidas.intervaloDoRaf = raf;
  medidas.erros = erros;
  fs.writeFileSync(path.join(DESTINO, 'medidas.json'), JSON.stringify(medidas, null, 2));

  // ---- (c) prints: no máximo 4 ----
  await page.evaluate(() => { window.__lab.setAnda(false); window.__lab.aplicarModo('proposta'); window.__lab.aplicarEfeito('densa'); });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(DESTINO, '1-pagina-inteira.png') });

  const recorte = { x: 1060, y: 170, width: 720, height: 560 };
  const tres = [];
  for (const ef of ['solta', 'densa', 'rente']) {
    await page.evaluate((e) => window.__lab.aplicarEfeito(e), ef);
    await page.waitForTimeout(150);
    tres.push((await page.screenshot({ clip: recorte })).toString('base64'));
  }
  const nomes = ['Fumaça solta', 'Névoa tóxica densa (recomendo)', 'Vapor rente ao chão'];
  const lado = await page.evaluate(async ({ tres, nomes }) => {
    const imgs = await Promise.all(tres.map((b) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `data:image/png;base64,${b}`; })));
    const c = document.createElement('canvas'); const M = 12, T = 34;
    c.width = M + imgs.length * (imgs[0].width + M); c.height = T + imgs[0].height + M;
    const x = c.getContext('2d'); x.fillStyle = '#14110d'; x.fillRect(0, 0, c.width, c.height);
    imgs.forEach((im, i) => {
      x.fillStyle = '#d9a441'; x.font = '600 16px system-ui, sans-serif'; x.textBaseline = 'middle';
      x.fillText(nomes[i], M + i * (im.width + M), T / 2 + 1);
      x.drawImage(im, M + i * (im.width + M), T);
    });
    return c.toDataURL('image/png');
  }, { tres, nomes });
  salvarDataUrl(path.join(DESTINO, '2-tres-efeitos.png'), lado);

  await page.evaluate(() => { window.__lab.aplicarEfeito('densa'); window.__lab.aplicarModo('comparar'); });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(DESTINO, '4-hoje-x-proposta.png'), clip: { x: 320, y: 0, width: 1600, height: 1080 } });

  // a leitura perto da ficha, ampliada 2x (fecha a primeira antes: uma aba por vez)
  await page.close();
  const pagina2 = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  await pagina2.goto(url);
  await pagina2.waitForTimeout(600);
  await pagina2.evaluate(() => { window.__lab.setAnda(false); window.__lab.aplicarEfeito('densa'); });
  await pagina2.waitForTimeout(200);
  // casas 20..31 x 7..15 (a Lara, o baú, o buraco e a mesa ao fundo): x = 340 + 39c, y = 72 + 39l
  await pagina2.screenshot({ path: path.join(DESTINO, '3-leitura-perto-da-ficha.png'), clip: { x: 340 + 39 * 20, y: 72 + 39 * 5, width: 39 * 14, height: 39 * 11 } });

  await browser.close();
  console.log(JSON.stringify({ gl, erros, cena: medidas.cena, cheia: medidas.cheia, raf }, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
