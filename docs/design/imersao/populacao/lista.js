/*
 * A LISTA DA CIDADE: todos os bairros e estabelecimentos numa página, com filtro Dia/Tarde/Noite, para preparar a sessão.
 * Diálogo: Esc fecha e devolve o foco a quem abriu; Tab não sai dele; clique no fundo fecha.
 */
(function () {
  'use strict';
  const C = window.Cidade, Censo = window.Censo, App = window.App;
  const { el, ic, setasNoGrupo } = window.UI;
  const Lista = {};
  let caixa, corpo, filtro = 'D', quemAbriu = null, horaBts = [];

  Lista.montar = (no) => {
    caixa = no;
    corpo = el('div.cidade__corpo.rola');
    horaBts = C.PERIODOS.map((p) => el('button.gr-seg__op', { role: 'radio', aoClicar: () => { filtro = p; desenhar(); } }, ic({ D: 'dia', T: 'tarde', N: 'noite' }[p]), C.HORAS[p]));
    const seg = el('div.gr-seg', { role: 'radiogroup', 'aria-label': 'Filtrar pela hora' }, ...horaBts);
    setasNoGrupo(seg, horaBts);
    const fechar = el('button.gr-bt.gr-bt--ico', { title: 'Fechar (Esc)', 'aria-label': 'Fechar a lista', aoClicar: () => Lista.fechar() }, ic('x'));
    const janela = el('section.cidade', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cidade-tit' },
      el('header.cidade__cab', null, el('div', null, el('h2', { id: 'cidade-tit' }, 'Lista da cidade'), el('p', null, 'Vila do Vau, para preparar a sessão. A hora do filtro não muda a hora do mapa.')), seg, fechar), corpo);
    caixa.append(el('div.cidade__fundo', { aoClicar: () => Lista.fechar() }), janela);
    caixa.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); Lista.fechar(); return; }
      if (ev.key !== 'Tab') return;
      const foco = [...janela.querySelectorAll('button:not([disabled]),[tabindex="0"]')].filter((q) => q.offsetParent !== null && q.tabIndex >= 0);
      if (!foco.length) return;
      const i = foco.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); foco[foco.length - 1].focus(); } else if (!ev.shiftKey && i === foco.length - 1) { ev.preventDefault(); foco[0].focus(); }
    });
  };
  Lista.aberta = () => caixa && !caixa.hidden;
  Lista.abrir = (de) => { quemAbriu = de || document.activeElement; filtro = App.hora; caixa.hidden = false; desenhar(); horaBts[C.PERIODOS.indexOf(filtro)].focus(); };
  Lista.fechar = () => { caixa.hidden = true; if (quemAbriu && quemAbriu.isConnected) quemAbriu.focus(); };

  const fmt = (n) => n.toLocaleString('pt-BR');
  function desenhar() {
    const cid = App.cid, censo = App.censo;
    horaBts.forEach((b, i) => { const sim = C.PERIODOS[i] === filtro; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; });
    const ef = new Map(cid.areas.map((a) => [a, C.efetivo(cid, a, filtro)]));
    const soma = [...ef.values()].reduce((s, e) => s + e.alvo, 0);
    const linhaBairro = (b) => {
      const as = cid.areas.filter((a) => a.bairro === b.id), gente = as.reduce((s, a) => s + ef.get(a).alvo, 0);
      return el('tr', null, el('th', { scope: 'row' }, el('span.cidade__cor', { estilo: { background: b.cor } }), b.nome), el('td.num', null, fmt(censo.moradores[b.id])), el('td', null, as.map((a) => a.nome).join(', ') || 'nenhuma área'), el('td', null, C.FAZEM[b.faz]), el('td.num', null, b.pct[filtro] + '%'), el('td.num', null, fmt(gente)));
    };
    const linhaEstab = (a) => {
      const e = a.estab, q = ef.get(a), aberto = e.horario[filtro] > 0, [bb, n] = (e.dono || '').split(':'), dono = e.dono ? Censo.pessoa(censo, bb, Number(n)).nome : 'ninguém ainda';
      const ir = el('button.gr-bt.gr-bt--p', { aoClicar: () => { Lista.fechar(); App.abrirPagina('populacao'); App.selecionar(a.id); window.Mapa.irPara((a.r[0] + a.r[2]) / 2, a.r[1], 32); } }, 'Ir');
      return el('tr', { class: aberto ? '' : 'fechado' },
        el('th', { scope: 'row' }, el('b', null, e.nome), el('small', null, C.FUNCOES[e.funcao].nome + ' · ' + (a.bairro ? cid.bairros[a.bairro].nome : 'sem bairro') + ' · dono: ' + dono)),
        el('td', null, aberto ? e.horario[filtro] + '% · ' + fmt(q.alvo) + ' pessoas' : 'fechado'), el('td', null, e.equipe + (e.posta ? ' no mapa' : '') + (e.fila.liga ? ' · fila até ' + e.fila.max : '')),
        el('td', null, e.preco || '—'), el('td.boato', null, e.boato || '—'), el('td', null, ir));
    };
    const eventos = Object.values(cid.eventos).filter((e) => e.liga).map((e) => e.nome + ' (' + e.formato(e.valor) + ')');
    corpo.replaceChildren(
      el('p.cidade__resumo', null, el('b', null, fmt(Censo.total(censo)) + ' no censo'), ' · ' + Censo.quantosConsultados(censo) + (Censo.quantosConsultados(censo) === 1 ? ' consultado · ' : ' consultados · ') + fmt(soma) + ' na rua e nos prédios de ' + C.HORAS[filtro] + (eventos.length ? ' · eventos: ' + eventos.join(', ') : '')),
      el('h3', null, 'Bairros'),
      el('table.cidade__tab', null, el('thead', null, el('tr', null, ...['Bairro', 'Moradores', 'Áreas pintadas', 'O que fazem', 'Na hora', 'Pessoas'].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', null, ...Object.values(cid.bairros).map(linhaBairro))),
      el('h3', null, 'Estabelecimentos'),
      el('table.cidade__tab.cidade__tab--estab', null, el('thead', null, el('tr', null, ...['Estabelecimento', 'Na hora', 'Equipe e fila', 'Preço', 'Boato', ''].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', null, ...cid.areas.filter((a) => a.estab).map(linhaEstab))),
    );
  }
  window.Lista = Lista;
})();
