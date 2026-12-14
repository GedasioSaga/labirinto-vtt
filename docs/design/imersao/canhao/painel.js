/*
 * O painel do canhão na tela do mestre. Cada campo mexe direto no canhão: mudou aqui, mudou no mapa na hora.
 * Campo que não faz nada no canhão escolhido não aparece.
 */
(function () {
  'use strict';

  const M = window.Modelos;
  const R = window.Regras;

  const ROTULO = { muralha: 'Muralha', morteiro: 'Morteiro', orgao: 'Órgão', antiaereo: 'Antiaéreo', jato: 'Jato', gigante: 'Gigante' };
  const n1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const casas = (v) => n1(v) + (v === 1 ? ' casa' : ' casas');
  const seg = (v) => n1(v) + ' s';

  const faixa = (campo, rotulo, de, ate, salto, mostra, quando) => ({ tipo: 'faixa', campo, rotulo, de, ate, salto, mostra, quando });
  const liga = (campo, rotulo, quando) => ({ tipo: 'liga', campo, rotulo, quando });
  const escolha = (campo, rotulo, ops, quando) => ({ tipo: 'escolha', campo, rotulo, ops, quando });
  const nota = (texto, quando) => ({ tipo: 'nota', texto, quando });

  const varios = (c) => c.forma === 'leque' || c.forma === 'rajada';
  const naoLeque = (c) => c.forma !== 'leque';

  const GRUPOS = [
    { id: 'alcance', nome: 'Alcance', resumo: (c) => n1(c.min) + ' a ' + casas(c.max), campos: [
      faixa('min', 'Menor alcance', 0.5, 14, 0.5, casas), faixa('max', 'Maior alcance', 3, 24, 0.5, casas),
      faixa('abertura', 'Abertura', 20, 360, 10, (v) => (v >= 360 ? 'Volta inteira' : v + '°')), faixa('area', 'Tamanho da área', 0.4, 6, 0.1, casas, naoLeque),
    ] },
    { id: 'dano', nome: 'Dano', resumo: (c) => (varios(c) ? c.tiros + ' × ' : '') + c.dano + (c.aplicar === 'direto' ? ', direto' : ', eu confirmo'), campos: [
      faixa('dano', 'Dano de cada tiro', 5, 400, 1, (v) => String(v)), faixa('tiros', 'Tiros de uma vez', 1, 12, 1, (v) => String(v), varios),
      escolha('aplicar', 'Quando acerta', [['direto', 'Tira a vida direto'], ['confirmar', 'Eu confirmo']]), liga('fereAliado', 'Fere aliado'), liga('confirmaAliado', 'Me perguntar se pegar aliado', (c) => c.fereAliado && c.aplicar === 'direto'),
      nota('Na batalha vale a conta de sempre: o alvo rola 1d20. Com 10 ou mais defende e leva metade, com 15 ou mais esquiva, com 1 é crítico. Se a mira estava aberta, ou se ele corre ou voa e a mira não gruda, rola dois dados e fica com o maior.', (c, m) => m.batalha !== null),
    ] },
    { id: 'quem', nome: 'Quem usa', so: 'grupo', resumo: (c) => ({ todos: 'Todos', escolhidos: c.escolhidos.length ? c.escolhidos.map((i) => M.GENTE[i].nome).join(', ') : 'Ninguém', mestre: 'Só o mestre' }[c.quem]) + (c.gente > 1 ? ', ' + c.gente + ' pessoas' : ''), campos: [
      escolha('quem', 'Pode pegar', [['todos', 'Todos'], ['escolhidos', 'Escolhidos'], ['mestre', 'Só eu']]), { tipo: 'escolhidos', quando: (c) => c.quem === 'escolhidos' },
      faixa('gente', 'Gente do lado para atirar', 1, 3, 1, (v) => (v === 1 ? 'Uma pessoa' : v + ' pessoas')),
    ] },
    { id: 'municao', nome: 'Munição e recarga', resumo: (c, k) => k.balas + ' de ' + c.municao + ', ' + seg(c.recarga), campos: [
      faixa('municao', 'Munição', 1, 30, 1, (v) => String(v)), faixa('recarga', 'Recarga', 0.5, 30, 0.1, seg),
      faixa('vezes', 'Recarga na batalha', 0, 8, 1, (v) => (v === 0 ? 'Atira toda rodada' : v === 1 ? 'Espera 1 rodada' : 'Espera ' + v + ' rodadas')), { tipo: 'encher' },
    ] },
    { id: 'tiro', nome: 'Como o tiro vai', resumo: (c) => [c.porCima ? 'por cima' : 'para na parede', c.acompanha ? 'gruda' : '', c.fogo > 0 && naoLeque(c) ? 'fogo' : ''].filter(Boolean).join(', '), campos: [
      liga('porCima', 'Passa por cima de parede'), liga('acompanha', 'A mira gruda em quem corre'), liga('pegaVoando', 'Acerta quem voa'),
      faixa('cai', 'Na batalha, a bala cai depois de', 1, 8, 1, (v) => (v === 1 ? '1 pessoa jogar' : v + ' pessoas jogarem'), (c) => c.forma === 'arco'),
      faixa('fogo', 'Chão queimando', 0, 12, 1, (v) => (v === 0 ? 'Não' : seg(v)), naoLeque), faixa('danoDoFogo', 'Dano do fogo por segundo', 5, 100, 5, (v) => String(v), (c) => c.fogo > 0 && naoLeque(c)),
    ] },
    { id: 'parede', nome: 'Parede e porta', resumo: (c) => (c.parede === 'quebra' ? 'abre buraco' : 'aguenta') + ', ' + (c.porta === 'arromba' ? 'arromba' : 'porta aguenta'), campos: [
      escolha('parede', 'Parede atingida', [['aguenta', 'Aguenta'], ['quebra', 'Abre um buraco']]), escolha('porta', 'Porta atingida', [['aguenta', 'Aguenta'], ['arromba', 'Arromba']]),
    ], quando: (c) => c.forma !== 'jato' },
    { id: 'efeito', nome: 'Na tela de todos', resumo: (c) => 'tremor ' + ['desligado', 'leve', 'médio', 'forte'][c.tremor], campos: [
      escolha('tremor', 'Tremor', [[0, 'Nada'], [1, 'Leve'], [2, 'Médio'], [3, 'Andar inteiro']]), liga('clarao', 'Clarão na boca do canhão'), liga('marca', 'Marca queimada no chão', (c) => naoLeque(c) && c.forma !== 'jato'),
    ] },
    { id: 'fino', nome: 'Ajuste fino', resumo: () => 'peso da mira e tempos', campos: [
      escolha('peso', 'Peso da mira', [['leve', 'Leve'], ['normal', 'Do modelo'], ['pesado', 'Pesado']]),
      faixa('voo', 'Tempo no ar', 0.4, 3, 0.05, seg, (c) => c.forma === 'arco'), faixa('pavio', 'Espera entre o clique e o tiro', 0, 2, 0.05, (v) => (v === 0 ? 'Sai na hora' : seg(v))),
      faixa('fecha', 'Tempo parado para fechar', 0.2, 3, 0.05, seg),
    ] },
  ];

  const PESO = { leve: 1.7, normal: 1, pesado: 0.55 };
  function ler(cfg, campo) { return campo === 'peso' ? cfg.peso || 'normal' : cfg[campo]; }
  function gravar(k, campo, v) {
    const cfg = k.cfg;
    cfg[campo] = v;
    if (campo === 'peso') { const base = M.MODELOS[k.modelo].mao; for (const q of ['wAng', 'vAng', 'wDist', 'vDist']) cfg.mao[q] = base[q] * PESO[v]; }
    if (campo === 'min' && cfg.min > cfg.max - 1) cfg.max = Math.min(24, cfg.min + 1);
    if (campo === 'max' && cfg.min > cfg.max - 1) cfg.min = Math.max(0.5, cfg.max - 1);
    if (campo === 'municao') k.balas = Math.min(k.balas, v);
    if (campo === 'recarga') k.recarga = Math.min(k.recarga, v);
    if (campo === 'tremor') cfg.tremor = Number(v);
  }
  const igualAoModelo = (k, inimigo) => {
    const a = M.configurar(k.modelo); const b = Object.assign({}, k.cfg);
    if (inimigo) a.pavio = b.pavio;
    a.quem = b.quem; a.escolhidos = b.escolhidos; delete b.peso;
    if (b.mao.wAng !== a.mao.wAng) return false;
    return JSON.stringify(a) === JSON.stringify(b);
  };

  const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };

  /**
   * `jogo()` devolve { m, sel }. `avisa(tipo, dados)` conta à página o que mudou.
   */
  function criar(raiz, jogo, avisa) {
    let abertos = new Set(['dano']); let resumos = []; let campos = []; let pe = null; let visiveis = '';

    function opcoes(pai, rotulo, ops, valor, escolheu, classe) {
      const g = el('div', classe || 'gr-seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', rotulo);
      const bts = ops.map(([v, t]) => { const b = el('button', 'gr-seg__op', t); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = String(v); b.onclick = () => { escolheu(v); marcar(v); }; g.append(b); return b; });
      const marcar = (v) => bts.forEach((b, i) => { const s = ops[i][0] === v; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1; });
      setas(g, bts); marcar(valor); pai.append(g);
      return marcar;
    }

    function montar() {
      const { m, sel } = jogo(); const k = R.canhao(m, sel);
      const rolagem = raiz.querySelectorAll('.folha'); const guardou = [...rolagem].map((f) => f.scrollTop);
      raiz.textContent = ''; resumos = []; campos = [];
      const esq = el('div', 'folha'); const dir = el('div', 'folha'); raiz.append(esq, dir);
      opcoes(esq, 'Qual canhão', [['grupo', 'Canhão do grupo'], ['inimigo', 'Canhão inimigo']], sel, (v) => avisa('sel', v));

      const ms = el('div', 'modelos'); ms.setAttribute('role', 'radiogroup'); ms.setAttribute('aria-label', 'Modelo do canhão');
      const bts = M.ORDEM.map((id) => {
        const b = el('button', 'modelo'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === k.modelo)); b.tabIndex = id === k.modelo ? 0 : -1; b.dataset.modelo = id;
        const i = el('img'); i.src = 'arte/' + id + '.webp'; i.alt = ''; i.draggable = false;
        b.append(i, el('b', '', ROTULO[id]), el('small', '', M.MODELOS[id].curto)); b.onclick = () => { R.trocarModelo(m, sel, id); avisa('modelo', id); montar(); const f = raiz.querySelector('[data-modelo="' + id + '"]'); if (f) f.focus({ preventScroll: true }); };
        ms.append(b); return b;
      });
      setas(ms, bts); esq.append(ms);
      if (sel === 'inimigo') { const b = interruptor('Atira sozinho (só neste teste)', k.sozinho, (v) => { if (v) k.balas = Math.max(k.balas, 1); k.sozinho = v; if (k.quem) R.largar(m, 'inimigo'); avisa('sozinho', v); mudou(); }); esq.append(b);
        const parou = el('p', 'gr-nota', 'Parado: precisa de um guarda de pé ao lado. Você ainda pode pegar na mão.'); campos.push(() => { parou.hidden = !(k.sozinho && R.gentePerto(m, k) < 1); }); esq.append(parou); }
      pe = el('button', 'gr-bt gr-bt--p', 'Voltar ao padrão'); pe.type = 'button'; pe.onclick = () => { R.trocarModelo(m, sel, k.modelo); avisa('modelo', k.modelo); montar(); };
      const linhaPe = el('div', 'pe'); linhaPe.append(pe); esq.append(linhaPe);

      for (const g of GRUPOS) {
        if ((g.so && g.so !== sel) || (g.quando && !g.quando(k.cfg))) continue;
        const d = el('details', 'linha'); d.dataset.grupo = g.id; d.open = abertos.has(g.id);
        const s = el('summary', '', g.nome); const r = el('span'); s.append(r); s.insertAdjacentHTML('beforeend', '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
        resumos.push(() => { const t = g.resumo(k.cfg, k); if (r.textContent !== t) r.textContent = t; });
        const dentro = el('div', 'linha__dentro'); for (const c of g.campos) campo(dentro, c, m, k);
        d.append(s, dentro); dir.append(d);
        d.ontoggle = () => { if (!d.open) abertos.delete(g.id); else if (!abertos.has(g.id)) { abertos.add(g.id); d.scrollIntoView({ block: 'nearest' }); } };
      }
      raiz.querySelectorAll('.folha').forEach((f, i) => { f.scrollTop = guardou[i] || 0; });
      visiveis = assinatura(k, m);
      mudou();
    }
    const assinatura = (k, m) => GRUPOS.map((g) => g.campos.map((c) => (!c.quando || c.quando(k.cfg, m) ? 1 : 0)).join('')).join('|');

    function interruptor(rotulo, valor, trocou) {
      const b = el('button', 'gr-liga'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(valor)); b.append(el('span', '', rotulo)); const t = el('span', 'gr-liga__trilho'); t.setAttribute('aria-hidden', 'true'); b.append(t);
      b.onclick = () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); trocou(v); };
      return b;
    }

    function campo(pai, c, m, k) {
      const troca = (v) => { gravar(k, c.campo, v); if (c.campo === 'peso' || c.campo === 'quem') { const p = k.quem && k.quem !== 'mestre' && R.podePegar(m, k, k.quem); if (p && !p.ok) R.largar(m, k.id); } mudou(); avisa('campo', c.campo); };
      if (c.tipo === 'faixa' && ler(k.cfg, c.campo) === undefined) return;
      let no;
      if (c.tipo === 'faixa') {
        no = el('label', 'gr-campo'); const r = el('span', 'gr-campo__rot', c.rotulo); const o = el('output'); r.append(o);
        const i = el('input', 'gr-faixa'); i.type = 'range'; i.min = c.de; i.max = c.ate; i.step = c.salto; i.dataset.campo = c.campo;
        const pinta = () => { const v = ler(k.cfg, c.campo); if (document.activeElement !== i || Math.abs(Number(i.value) - v) > c.salto) i.value = v; const t = c.mostra(v); o.textContent = t; i.setAttribute('aria-valuetext', t); };
        i.oninput = () => troca(Number(i.value)); no.append(r, i); campos.push(pinta); pinta();
      } else if (c.tipo === 'liga') { no = interruptor(c.rotulo, ler(k.cfg, c.campo), troca); no.dataset.campo = c.campo; } else if (c.tipo === 'escolha') {
        no = el('div', 'gr-campo'); no.append(el('span', 'gr-campo__rot', c.rotulo)); opcoes(no, c.rotulo, c.ops, ler(k.cfg, c.campo), troca); no.dataset.campo = c.campo;
      } else if (c.tipo === 'nota') no = el('p', 'gr-nota', c.texto);
      else if (c.tipo === 'encher') { no = el('button', 'gr-bt gr-bt--p', 'Encher a munição'); no.type = 'button'; no.onclick = () => { k.balas = k.cfg.municao; mudou(); }; } else if (c.tipo === 'escolhidos') {
        no = el('div', 'escolhidos');
        for (const id of Object.keys(M.GENTE)) { const b = el('button', 'gr-chip gr-chip--p', M.GENTE[id].nome); b.type = 'button'; b.setAttribute('aria-pressed', String(k.cfg.escolhidos.includes(id))); b.onclick = () => { const t = k.cfg.escolhidos.includes(id); k.cfg.escolhidos = t ? k.cfg.escolhidos.filter((q) => q !== id) : k.cfg.escolhidos.concat(id); b.setAttribute('aria-pressed', String(!t)); if (t && k.quem === id) R.largar(m, k.id); mudou(); }; no.append(b); }
      }
      if (c.quando) campos.push(() => { no.hidden = !c.quando(k.cfg, jogo().m); });
      pai.append(no);
    }

    /** Só textos e o que aparece ou some: nunca refaz um campo debaixo do dedo. */
    function mudou() {
      const { m, sel } = jogo(); const k = R.canhao(m, sel);
      const agora = assinatura(k, m);
      if (agora !== visiveis) visiveis = agora;
      for (const f of campos) f();
      for (const f of resumos) f();
      if (pe) pe.disabled = igualAoModelo(k, sel === 'inimigo');
    }
    return { montar, mudou };
  }

  /** Setas andam entre as opções de um grupo, como em todo controle de escolha. */
  function setas(g, bts) {
    g.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const i = bts.indexOf(document.activeElement); const q = bts[(i + d + bts.length) % bts.length]; q.focus(); q.click();
    });
  }

  window.Painel = { criar, setas, ROTULO };
})();
