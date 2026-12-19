// Jornada só por gesto no protótipo: mouse e teclado de verdade, e o que a tela diz depois de cada um.
const path = require('path');
const { chromium } = require(path.join('C:/dev/labirinto/node_modules/playwright'));
const url = 'file:///C:/dev/labirinto/docs/design/mecanicas/gas-fumaca/index.html';
const casaPx = (c, l) => ({ x: 340 + 39 * c, y: 72 + 39 * l }); // casa (c, l) na página de 1920x1080
(async () => {
  const executablePath = 'C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
  const browser = await chromium.launch({ headless: true, executablePath, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const status = () => page.locator('#estado').innerText();
  const casasNoStatus = async () => Number((await status()).match(/(\d+) casas/)[1]);
  const r = [];
  const ok = (nome, cond, info) => r.push(`${cond ? 'OK ' : 'FALHOU'} ${nome}${info ? ` (${info})` : ''}`);

  const n0 = await casasNoStatus();
  await page.keyboard.press(']'); await page.keyboard.press(']');
  ok('] aumenta o pincel', (await page.locator('#tamanho-v').innerText()) === '4');
  let a = casaPx(5.5, 19.5), b = casaPx(11.5, 19.5);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 12 }); await page.mouse.up();
  const n1 = await casasNoStatus();
  ok('arrastar pinta', n1 > n0, `${n0} -> ${n1}`);
  await page.keyboard.down('Alt');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(casaPx(8.5, 19.5).x, a.y, { steps: 8 }); await page.mouse.up();
  await page.keyboard.up('Alt');
  const n2 = await casasNoStatus();
  ok('Alt + arrastar apaga', n2 < n1, `${n1} -> ${n2}`);
  await page.keyboard.press('Control+z');
  ok('Ctrl+Z desfaz a pincelada', (await casasNoStatus()) === n1, `${await casasNoStatus()}`);

  await page.keyboard.press('m');
  const lara = casaPx(24.5, 11.5), destino = casaPx(10.5, 5.5);
  await page.mouse.move(lara.x, lara.y); await page.mouse.down(); await page.mouse.move(destino.x, destino.y, { steps: 10 }); await page.mouse.up();
  const azul = await page.evaluate(({ x, y }) => { const c = document.getElementById('fichas'); const r = c.getBoundingClientRect(); return Array.from(c.getContext('2d').getImageData(x - r.left, y - r.top, 1, 1).data); }, destino);
  ok('Mover ficha leva a Lara', azul[2] > 180 && azul[0] < 120, `pixel ${azul.join(',')}`);

  await page.keyboard.press('c');
  ok('C abre o Comparar', (await page.locator('#palco').getAttribute('data-modo')) === 'comparar');
  const alca = await page.locator('#divisa').boundingBox();
  await page.mouse.move(alca.x + alca.width / 2, 540); await page.mouse.down(); await page.mouse.move(320 + 0.4 * 1600, 540, { steps: 8 }); await page.mouse.up();
  ok('arrastar a divisa', Math.abs(Number(await page.locator('#divisa').getAttribute('aria-valuenow')) - 40) <= 1, await page.locator('#divisa').getAttribute('aria-valuenow'));
  await page.locator('#divisa').focus(); await page.keyboard.press('ArrowRight');
  ok('seta move a divisa', Number(await page.locator('#divisa').getAttribute('aria-valuenow')) === 42);
  await page.locator('body').click({ position: { x: 5, y: 1075 } });
  await page.keyboard.press('h');
  ok('H mostra o Hoje', (await page.locator('#palco').getAttribute('data-modo')) === 'hoje');
  await page.keyboard.press('3');
  ok('3 escolhe o Vapor', await page.locator('input[name=efeito][value=rente]').isChecked());
  await page.locator('#cores label').nth(2).click();
  await page.locator('#trocar-cor').click();
  ok('pôr a Roxa em todo o gás', /em 1 cor/.test(await status()), await status());
  await page.locator('#efeitos-mapa').click();
  ok('Efeitos do mapa desligado para o gás', /parado/.test(await status()));
  await page.locator('#limpar').click();
  ok('Limpar o gás', (await casasNoStatus()) === 0);
  await page.locator('#cena').click();
  ok('Cena de teste volta', (await casasNoStatus()) === n0, `${await casasNoStatus()}`);
  ok('sem erro na página', erros.length === 0, erros.join(' | '));
  console.log(r.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
