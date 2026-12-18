/*
 * Os prints de layout (1920x1080, só PC), com arraste e pincelada feitos pelo mouse de verdade.
 * Uso: node provas/fotos.js [pasta]. Sem pasta, vão para o TEMP (para conferir).
 */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { navegador } = require('./navegador.js');

(async () => {
  const pasta = process.argv[2] ? path.resolve(process.argv[2]) : (process.env.TEMP || '.');
  const b = await chromium.launch(navegador());
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const erros = [];
  p.on('pageerror', (e) => erros.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erros.push(m.type() + ': ' + m.text()); });
  await p.goto('file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await p.waitForTimeout(1800);

  const situacao = (nome) => p.click('#situacoes button:text-is("' + nome + '")');
  const naTela = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('canvas.mapa').getBoundingClientRect(), m = Mapa.cam; return [c.left + c.width / 2 + (x - m.x) * m.esc, c.top + c.height / 2 + (y - m.y) * m.esc]; }, [x, y]);
  const arrastar = async (de, ate) => { const a = await naTela(...de), z = await naTela(...ate); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(z[0], z[1], { steps: 18 }); await p.mouse.up(); };
  const foto = async (nome, extra) => {
    await p.screenshot({ path: path.join(pasta, nome + '.png') });
    const info = await p.evaluate(() => ({ recado: document.querySelector('#recado span').textContent.slice(0, 80), conta: (document.querySelector('.orcamento') || {}).innerText }));
    console.log(nome, JSON.stringify({ ...info, ...(extra ? await p.evaluate(extra) : {}) }));
  };

  await foto('01-inicio-como-testar');

  await situacao('Bia entra na taverna'); await p.waitForTimeout(4500);
  await foto('02-bia-no-caneco-com-o-painel-do-caneco', () => ({ sel: App.sel, cartao: (document.querySelector('.pagina .gr-dupla input') || {}).value }));

  await situacao('Prédio de 8 andares no meio da rua'); await p.waitForTimeout(1800);
  await foto('03-predio-de-8-andares-ficha-visivel', () => ({ andares: Cidade.porId(App.cid, 'torre').andares, bia: [App.bia.x, App.bia.y] }));

  // arrastar a ficha da Bia, com o mouse, para dentro da Ferraria
  await situacao('A cidade inteira'); await p.waitForTimeout(400);
  await p.evaluate(() => { App.mostrarGuia(false); Mapa.irPara(15, 18.5, 40); });
  await p.waitForTimeout(900);
  const bia = await p.evaluate(() => [App.bia.x, App.bia.y - 0.25]);
  const alvo = await p.evaluate(() => { const s = Cidade.porId(App.cid, 'ferraria'); for (let y = s.r[3] - 2; y > s.r[1]; y--) for (let x = s.r[2] - 2; x > s.r[0]; x--) if (Cidade.andavel(App.cid, Cidade.casa(x + 0.5, y + 0.5))) return [x + 0.5, y + 0.25]; return null; });
  const a0 = await naTela(...bia); await p.mouse.move(a0[0], a0[1]); await p.waitForTimeout(200);
  await foto('04-arrastar-ficha-antes', () => ({ sel: App.sel, cursor: document.querySelector('canvas.mapa').style.cursor }));
  await arrastar(bia, alvo); await p.waitForTimeout(1200);
  await foto('05-arrastar-ficha-depois', () => ({ sel: App.sel, bia: [App.bia.x, App.bia.y], desfazer: !document.getElementById('desfazer').hidden }));

  // cidade em branco: uma pincelada de Mercado na praça e na rua do meio
  await situacao('Cidade em branco'); await p.waitForTimeout(600);
  await arrastar([24, 16.5], [32, 16.5]); await p.waitForTimeout(150);
  await arrastar([25, 10.2], [46, 10.2]); await p.waitForTimeout(3200);
  await foto('06-cidade-em-branco-pintada', () => ({ pintadas: App.cid.areas.filter((a) => a.bairro).map((a) => a.nome), comGente: App.sim.fig.length }));

  await situacao('A cidade inteira'); await p.waitForTimeout(300);
  await situacao('Jogadora na rua'); await p.waitForTimeout(3000);
  await foto('07-tela-da-jogadora-sem-painel', () => ({ livroVisivel: !!document.getElementById('livro').offsetParent }));

  await situacao('Feira'); await p.waitForTimeout(3200);
  await foto('08-feira');

  await situacao('Incêndio'); await p.waitForTimeout(3200);
  await foto('09-incendio');

  await situacao('Próxima sessão'); await p.waitForTimeout(4400);
  await foto('10-conversa-e-proxima-sessao', () => ({ nome: (document.querySelector('.pessoa h3') || {}).textContent }));

  console.log(erros.length ? erros.join('\n') : 'sem erros no console');
  await b.close();
})();
