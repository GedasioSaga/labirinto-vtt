// Prints e conferências do protótipo (docs/design/agua-niveis/prototipo.html).
// Rodar da raiz do repo: node docs/design/agua-niveis/provas/prova.cjs
// Usa o Playwright que já está em node_modules e o Chromium baixado por ele (pasta ms-playwright); nada é instalado.
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.resolve(__dirname, '../../../../node_modules/playwright'));

const PASTA = __dirname;
const URL = 'file:///' + path.resolve(__dirname, '../prototipo.html').replace(/\\/g, '/');
const CHROME = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const relato = [];
const anotar = (linha) => { relato.push(linha); console.log(linha); };
const confere = (ok, texto) => anotar(`${ok ? 'OK   ' : 'FALHA'} ${texto}`);

async function abrir(browser, opcoes = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, ...opcoes });
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(URL);
  await page.waitForFunction(() => window.prototipo && window.prototipo.pronto());
  return { page, erros };
}

const textoDe = (page, sel) => page.locator(sel).evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());

/** Grava quadros de um canvas (recorte em px do mundo) durante `ms`, um a cada `passo` ms, desde a ação. */
async function gravar(page, idCanvas, mundoL, recorte, passo, quantos, acao) {
  return page.evaluate(async ({ idCanvas, mundoL, recorte, passo, quantos, acao }) => {
    const cv = document.getElementById(idCanvas);
    const k = cv.width / mundoL;
    const [x, y, w, h] = recorte.map((v) => Math.round(v * k));
    const quadros = [];
    const t0 = performance.now();
    if (acao) document.querySelector(acao).click();
    for (let i = 0; i < quantos; i += 1) {
      const alvo = t0 + i * passo;
      while (performance.now() < alvo) await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => requestAnimationFrame(r));
      const c = document.createElement('canvas');
      c.width = 190; c.height = Math.round(190 * h / w);
      c.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, c.width, c.height);
      quadros.push({ url: c.toDataURL('image/png'), ms: Math.round(performance.now() - t0) });
    }
    return quadros;
  }, { idCanvas, mundoL, recorte, passo, quantos, acao });
}

async function medirQuadros(page, seletor) {
  await page.locator(seletor).scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  return page.evaluate(async () => {
    const longas = [];
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(e.duration); });
    obs.observe({ type: 'longtask' });
    const deltas = [];
    let antes = performance.now();
    const fim = antes + 2500;
    while (performance.now() < fim) {
      await new Promise((r) => requestAnimationFrame(r));
      const agora = performance.now();
      deltas.push(agora - antes);
      antes = agora;
    }
    obs.disconnect();
    deltas.sort((a, b) => a - b);
    const p = (q) => deltas[Math.min(deltas.length - 1, Math.floor(q * deltas.length))].toFixed(1);
    return { mediana: p(0.5), p95: p(0.95), maior: deltas[deltas.length - 1].toFixed(1), longas: longas.map((v) => Math.round(v)) };
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
  const { page, erros } = await abrir(browser);
  const placa = await page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl2');
    const ext = g && g.getExtension('WEBGL_debug_renderer_info');
    return ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'desconhecida';
  });
  anotar(`Chromium headless (chromium-1243), 1440 x 900, placa: ${placa}`);
  anotar(`Data: ${new Date().toISOString()}`);
  anotar('');

  // --- vazamentos e estado de partida ---
  const vazou = await page.evaluate(() => ({
    larguraDaPagina: document.documentElement.scrollWidth,
    janela: window.innerWidth,
    avisosDeErro: [...document.querySelectorAll('[data-estado]')].filter((e) => !e.hidden).length,
  }));
  confere(vazou.larguraDaPagina <= vazou.janela, `nada passa da largura da janela (${vazou.larguraDaPagina} <= ${vazou.janela})`);
  confere(vazou.avisosDeErro === 0, 'os 6 quadros desenharam (nenhum aviso de erro ou "Preparando" à vista)');
  confere((await textoDe(page, '#status')).startsWith('Baixa.'), 'abre em Baixa');

  // 1. Baixa
  await page.waitForTimeout(600);
  await page.locator('section').nth(0).screenshot({ path: path.join(PASTA, '1-baixa.png') });

  // 2. Alta pela válvula (clique de verdade na válvula do mapa)
  await page.click('#valvula');
  await page.waitForTimeout(1600);
  const statusAlta = await textoDe(page, '#status');
  confere(statusAlta.startsWith('Alta.') && statusAlta.includes('pela válvula'), `a válvula troca para Alta ("${statusAlta}")`);
  confere(await page.locator('#n-alta').isChecked(), 'o botão Alta acende junto com a válvula');
  confere(await page.locator('#aviso').evaluate((e) => e.classList.contains('ativo')), 'o aviso da ponte acende na Alta');
  confere(await page.locator('#marca-ponte').evaluate((e) => getComputedStyle(e).opacity === '1'), 'a marca "Debaixo d\'água: não passa" aparece em cima da ponte');
  const giro = await page.locator('#roda').evaluate((e) => getComputedStyle(e).transform);
  confere(giro !== 'none', `a roda da válvula girou (transform ${giro})`);
  await page.locator('section').nth(0).screenshot({ path: path.join(PASTA, '2-alta-pela-valvula.png') });

  // teclado: B volta, A sobe; Tab até a válvula e Enter
  await page.keyboard.press('b');
  confere((await textoDe(page, '#status')).startsWith('Baixa.'), 'tecla B troca para Baixa');
  await page.keyboard.press('a');
  confere((await textoDe(page, '#status')).startsWith('Alta.'), 'tecla A troca para Alta');
  await page.locator('#valvula').focus();
  await page.keyboard.press('Enter');
  confere((await textoDe(page, '#status')).startsWith('Baixa.'), 'Enter na válvula (com o foco nela) troca de novo');
  const rotuloValvula = await page.locator('#valvula').getAttribute('aria-label');
  confere(/clique para subir/.test(rotuloValvula || ''), `a válvula diz o que faz ("${rotuloValvula}")`);
  await page.waitForTimeout(1500);

  // 3. cachoeira e canal (um print só, das partes 3 e 4)
  await page.locator('section').nth(1).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const a = await page.locator('section').nth(1).boundingBox();
  const b = await page.locator('section').nth(2).boundingBox();
  await page.screenshot({ path: path.join(PASTA, '3-cachoeira-e-canal.png'), fullPage: true, clip: { x: a.x, y: a.y + (await page.evaluate(() => window.scrollY)), width: a.width, height: b.y + b.height - a.y } });

  // 4. água parada
  await page.locator('section').nth(3).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.locator('section').nth(3).screenshot({ path: path.join(PASTA, '4-agua-parada.png') });
  await page.click('label[for="ci-seca"]');
  await page.click('label[for="ci-agua"]');
  await page.uncheck('#parada');
  confere((await textoDe(page, '#rotulo-parado')) === 'Lago', 'desligar Parada tira a etiqueta do lago da direita');
  await page.check('#parada');

  // 5. folha de contato: subir, descer (molhada), a cachoeira a cada 0,1 s e a cisterna enchendo
  await page.locator('section').nth(0).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const ponte = [300, 120, 200, 200];
  const subida = await gravar(page, 'c-esgoto', 760, ponte, 190, 8, 'label[for="n-alta"]');
  await page.waitForTimeout(400);
  const descida = await gravar(page, 'c-esgoto', 760, ponte, 190, 8, 'label[for="n-baixa"]');
  await page.locator('#q-cach-esgoto').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const queda = await gravar(page, 'c-cach-esgoto', 420, [110, 150, 200, 200], 100, 8, null);
  await page.locator('section').nth(3).scrollIntoViewIfNeeded();
  await page.click('label[for="ci-seca"]');
  await page.waitForTimeout(1500);
  const cisterna = await gravar(page, 'c-cisterna', 260, [30, 30, 200, 200], 190, 8, 'label[for="ci-agua"]');
  const linhas = [
    ['Subida (Baixa > Alta), 1,2 s', subida],
    ['Descida (Alta > Baixa): a laje sai molhada', descida],
    ['Cachoeira de esgoto, a cada 0,1 s', queda],
    ['Cisterna: Seca > Com água', cisterna],
  ];
  await page.evaluate(async (linhas) => {
    const L = 190, A = 190, G = 10, TOPO = 26, ROD = 22;
    const cv = document.createElement('canvas');
    cv.width = G + 8 * (L + G);
    cv.height = linhas.length * (TOPO + A + ROD) + G;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#121214';
    ctx.fillRect(0, 0, cv.width, cv.height);
    let y = G;
    for (const [titulo, quadros] of linhas) {
      ctx.fillStyle = '#eceae4';
      ctx.font = '600 14px Segoe UI, sans-serif';
      ctx.fillText(titulo, G, y + 16);
      for (let i = 0; i < quadros.length; i += 1) {
        const img = new Image();
        img.src = quadros[i].url;
        await img.decode();
        const x = G + i * (L + G);
        ctx.drawImage(img, x, y + TOPO, L, A);
        ctx.fillStyle = '#a2a09a';
        ctx.font = '12px Bahnschrift, Segoe UI, sans-serif';
        ctx.fillText(`${(quadros[i].ms / 1000).toFixed(2).replace('.', ',')} s`, x, y + TOPO + A + 15);
      }
      y += TOPO + A + ROD;
    }
    const caixa = document.createElement('div');
    caixa.id = 'folha';
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#121214';
    caixa.append(cv);
    document.body.append(caixa);
  }, linhas);
  await page.locator('#folha').screenshot({ path: path.join(PASTA, '5-folha-de-contato.png') });
  await page.evaluate(() => document.getElementById('folha').remove());

  // fluidez: tempo entre quadros com a água mexendo, em três pontos da página
  anotar('');
  for (const [nome, sel] of [['partes 1 e 2', 'section:nth-of-type(1)'], ['parte 3 (as duas cachoeiras)', '#q-cach-azul'], ['parte 5 (cisterna e lagos)', '#q-lagos']]) {
    const m = await medirQuadros(page, sel);
    anotar(`quadros, ${nome}: mediana ${m.mediana} ms, p95 ${m.p95} ms, maior ${m.maior} ms; tarefas longas: ${m.longas.length ? m.longas.join(', ') + ' ms' : 'nenhuma'}`);
    confere(!m.longas.some((v) => v >= 200), `  nenhuma tarefa de 200 ms ou mais (${nome})`);
  }
  confere(erros.length === 0, `nenhum erro no console${erros.length ? ': ' + erros.join(' | ') : ''}`);

  // menos movimento: a página abre parada e diz por quê
  const reduzida = await abrir(browser, { reducedMotion: 'reduce' });
  const pressionado = await reduzida.page.locator('#movimento').getAttribute('aria-pressed');
  const nota = await textoDe(reduzida.page, '#nota-movimento');
  confere(pressionado === 'true' && nota.includes('menos movimento'), `com "reduzir movimento" a água abre parada ("${nota}")`);

  // janela menor (1280): nada vaza
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  const l1280 = await page.evaluate(() => document.documentElement.scrollWidth);
  confere(l1280 <= 1280, `a 1280 px de largura nada passa da janela (${l1280})`);

  fs.writeFileSync(path.join(PASTA, 'relato.txt'), relato.join('\n') + '\n', 'utf8');
  await browser.close();
})();
