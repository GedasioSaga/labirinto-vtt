/*
 * Prova de travada: 80 figurantes à vista + um evento ligado (Feira) + a taverna aberta, a cidade inteira na tela.
 * Mede o p95 do quadro (requestAnimationFrame) e as tarefas longas (PerformanceObserver 'longtask') por 8 s no Chromium.
 * Meta: p95 <= 17 ms e nenhuma tarefa longa >= 200 ms. Uso: node provas/medir.js
 */
'use strict';
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const { navegador } = require('./navegador.js');
const SEGUNDOS = 8;
(async () => {
  const b = await chromium.launch(navegador());
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto('file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    [...document.querySelectorAll('#situacoes button')].find((q) => q.textContent === 'Feira').click();
    window.Cidade.porId(App.cid, 'taverna').verDentro = true;
    Mapa.enquadrar();
  });
  await p.waitForTimeout(3000); // a gente chega até o teto antes de medir
  const r = await p.evaluate((seg) => new Promise((fim) => {
    const longas = [], quadros = [];
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(Math.round(e.duration)); });
    obs.observe({ type: 'longtask', buffered: false });
    let antes = performance.now(), maxBonecos = 0, minBonecos = 1e9;
    const t0 = antes;
    const passo = (agora) => {
      quadros.push(agora - antes); antes = agora;
      const n = App.sim.fig.filter((f) => !f.sai && !f.some).length; maxBonecos = Math.max(maxBonecos, n); minBonecos = Math.min(minBonecos, n);
      if (agora - t0 < seg * 1000) requestAnimationFrame(passo);
      else {
        obs.disconnect();
        const o = quadros.slice(1).sort((x, y) => x - y), q = (k) => o[Math.min(o.length - 1, Math.floor(o.length * k))];
        fim({ quadros: o.length, p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), p99: +q(0.99).toFixed(2), pior: +o[o.length - 1].toFixed(2), longas, maiorLonga: longas.length ? Math.max(...longas) : 0, bonecos: [minBonecos, maxBonecos], desejado: App.sim.desejado, comoNumero: App.sim.comoNumero, evento: Object.values(App.cid.eventos).filter((e) => e.liga).map((e) => e.nome) });
      }
    };
    requestAnimationFrame(passo);
  }), SEGUNDOS);
  r.quando = new Date().toISOString(); r.segundos = SEGUNDOS; r.navegador = b.version(); r.erros = erros;
  r.passou = r.p95 <= 17 && r.maiorLonga < 200 && r.bonecos[1] >= 80;
  fs.writeFileSync(path.join(__dirname, 'medida.json'), JSON.stringify(r, null, 2) + '\n');
  console.log(JSON.stringify(r));
  await b.close();
  process.exitCode = r.passou ? 0 : 1;
})();
