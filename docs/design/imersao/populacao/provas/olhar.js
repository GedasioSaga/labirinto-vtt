/* Abre o protótipo no Chromium (Playwright), junta os erros do console e tira um print. Uso: node provas/olhar.js [nome] [js para rodar antes] */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { navegador } = require('./navegador.js');
(async () => {
  const nome = process.argv[2] || 'olhar', antes = process.argv[3] || '';
  const b = await chromium.launch(navegador());
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erros.push(m.type() + ': ' + m.text()); });
  await p.goto('file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await p.waitForTimeout(1500);
  if (antes) { await p.evaluate(antes); await p.waitForTimeout(2500); }
  const info = await p.evaluate(() => ({ bonecos: App.sim.fig.length, desejado: App.sim.desejado, p95: Mapa.p95(), quadros: Mapa.quadros.length, recado: document.querySelector('#recado span').textContent }));
  await p.screenshot({ path: path.join(process.env.TEMP || '.', 'populacao-' + nome + '.png') });
  console.log(JSON.stringify(info));
  console.log(erros.length ? erros.join('\n') : 'sem erros no console');
  await b.close();
})();
