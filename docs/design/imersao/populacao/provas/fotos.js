/* Os prints de layout (1920x1080, só PC). Uso: node provas/fotos.js [pasta]. Sem pasta, vão para o TEMP (para conferir). */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { navegador } = require('./navegador.js');
const PASSOS = [
  ['01-cidade-de-dia', "document.querySelectorAll('#situacoes button')[0].click(); App.verBairros = true; document.querySelector('.ferramentas .gr-chip').click(); document.querySelector('.ferramentas .gr-chip').click();", 2500],
  ['02-conversa-e-proxima-sessao', "document.querySelectorAll('#situacoes button')[8].click();", 4200],
  ['03-noite-janelas', "Mapa.fecharCartao(); document.querySelectorAll('#situacoes button')[2].click(); App.abrirPagina('cena'); App.selecionar('cortico');", 2500],
  ['04-lista-da-cidade', "App.abrirPagina('populacao'); [...document.querySelectorAll('.pagina button')].find(b => b.textContent.includes('lista da cidade')).click();", 900],
  ['05-predio-por-fora-e-por-dentro', "window.Lista.fechar(); document.querySelectorAll('#situacoes button')[6].click();", 4500],
];
(async () => {
  const pasta = process.argv[2] ? path.resolve(process.argv[2]) : (process.env.TEMP || '.');
  const b = await chromium.launch(navegador());
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erros.push(m.type() + ': ' + m.text()); });
  await p.goto('file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await p.waitForTimeout(1500);
  for (const [nome, js, ms] of PASSOS) {
    await p.evaluate(js); await p.waitForTimeout(ms);
    await p.screenshot({ path: path.join(pasta, nome + '.png') });
    console.log(nome, JSON.stringify(await p.evaluate(() => ({ bonecos: App.sim.fig.length, recado: document.querySelector('#recado span').textContent.slice(0, 90) }))));
  }
  console.log(erros.length ? erros.join('\n') : 'sem erros no console');
  await b.close();
})();
