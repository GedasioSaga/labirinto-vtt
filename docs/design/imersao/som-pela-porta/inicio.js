/* Liga os botões do topo, as situações prontas e as teclas 1 a 9, e põe a mina para andar. */
(function () {
  'use strict';
  const { el, ic, recado } = window.UI;
  const App = window.App, Som = window.Som, Sons = window.Sons;
  const um = (id) => document.getElementById(id);

  const bSom = um('som'), vol = um('volume');
  const pintarSom = () => { bSom.replaceChildren(ic(Som.ligado ? 'som' : 'mudo')); bSom.title = Som.ligado ? 'Calar só este computador' : 'Voltar a ouvir neste computador'; bSom.setAttribute('aria-label', bSom.title); vol.disabled = !Som.ligado; };
  bSom.addEventListener('click', () => { Som.definir(!Som.ligado, Som.volume); if (Som.ligado) Som.acordar(); pintarSom(); App.telas.lento(); });
  vol.addEventListener('input', () => Som.definir(Som.ligado, Number(vol.value) / 100));

  um('de-novo').addEventListener('click', () => { App.comecar(); App.telas.lembrar(); App.painel.esquecer(); App.legenda = false; App.painel.topo(); App.telas.perguntar(); App.telas.trocou(); recado('Tudo de volta ao começo.'); });
  um('situacoes').append(...App.SITUACOES.map((s) => el('button.gr-chip', { 'data-id': s.id, 'aria-pressed': 'false', aoClicar: () => App.situar(s.id) }, s.nome)));
  // Qualquer clique, e qualquer controle mexido pelo teclado, para o exemplo: daí em diante quem manda é você.
  for (const tipo of ['pointerdown', 'click', 'input']) document.addEventListener(tipo, (e) => { if (!e.target.closest('#situacoes')) App.soltarRoteiro(); }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && App.cancelarRevelar()) { const volta = document.querySelector('[data-foco=revelar]'); if (volta) volta.focus({ preventScroll: true }); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { return; }
    const s = Sons.LISTA.find((q) => String(q.atalho) === e.key); if (s) App.tocarMao(s.id);
    if (e.key === 'Escape' && App.escolhendo) App.abrirPagina(App.escolhendo.tipo === 'sala' ? 'ficha' : 'cena');
  });

  pintarSom(); App.iniciar();
})();
