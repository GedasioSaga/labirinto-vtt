/*
 * O JOGADOR MUDA O MUNDO, protótipo: montar. O que cada alavanca muda, quem precisa puxar e o que entra na lista.
 * O que acontece quando puxam está no mundo.js.
 */
;(function () {
  'use strict'
  const W = window.Mundo
  const { ESTADOS, FAZ, M, avisar, coisa, alavanca, cfgDe, noGrupo, painelDeAntes, baixarAlavanca, soltarConjunto, daRegra, posta } = W

  /** Escolheu a que a alavanca se liga. Porta começa pelo que falta nela: trancada, destranca. */
  function ligarA(a, liga) {
    const cfg = cfgDe(a)
    const porta = liga.startsWith('porta:') ? coisa(liga.slice(6)) : null
    Object.assign(cfg, {
      liga,
      valor: ESTADOS[liga]?.valores.find((v) => v !== M.valores[liga]) ?? '',
      faz: porta === null ? '' : porta.valor === 'trancada' ? 'destranca' : 'abre',
      perguntar: porta === null,
      antes: null,
      antesDosExtras: new Map(),
      fora: new Set(),
    })
    liberar(a)
  }
  /** A alavanca (ou o conjunto) volta a servir, parada em cima. */
  function liberar(a) {
    if (noGrupo(a)) {
      retirarPedidosDoConjunto()
      soltarConjunto()
      M.grupo.usada = false
    } else {
      a.usada = false
      if (a.baixo) baixarAlavanca(a, false)
    }
  }

  /** Mexeram no conjunto: o que estava em curso nele já não vale. */
  function retirarPedidosDoConjunto() {
    const doConjunto = (p) => M.grupo.ordem.includes(p.fonte)
    M.fila = M.fila.filter((p) => !doConjunto(p))
    M.gestos = M.gestos.filter((p) => !doConjunto(p))
  }
  function mudarConjunto(f) {
    if (M.grupo.ligado) retirarPedidosDoConjunto()
    soltarConjunto()
    f(M.grupo)
    if (M.grupo.ligado) retirarPedidosDoConjunto()
    M.grupo.usada = false
    painelDeAntes()
    avisar('tela')
  }
  function mudarQuemPuxa(a, quem) {
    mudarConjunto((g) => {
      if (quem === 'so') g.ligado = false
      else {
        if (!g.ligado) Object.assign(g, { ordem: M.alavancas.filter((o) => o.tipo === 'alavanca').map((o) => o.id), cfg: a.cfg })
        else if (!g.ordem.includes(a.id)) g.ordem.push(a.id)
        Object.assign(g, { ligado: true, modo: quem })
        g.ordem.map(alavanca).filter((o) => o.baixo).forEach((o) => baixarAlavanca(o, false))
      }
    })
  }
  const porNoConjunto = (id, dentro) =>
    mudarConjunto((g) => {
      g.ordem = dentro ? [...g.ordem, id] : g.ordem.filter((o) => o !== id)
      if (alavanca(id).baixo) baixarAlavanca(alavanca(id), false)
    })
  function subirNaOrdem(id, passo) {
    const i = M.grupo.ordem.indexOf(id)
    const para = i + passo
    if (para < 0 || para >= M.grupo.ordem.length) return
    mudarConjunto((g) => {
      const nova = g.ordem.filter((o) => o !== id)
      nova.splice(para, 0, id)
      g.ordem = nova
    })
  }

  /** "Juntar mais uma coisa": só nesta alavanca, ou na regra do estado (aí vale para todo mundo que o mudar). */
  function juntarCoisa(a, { id, faz, onde, para }) {
    const cfg = cfgDe(a)
    tirarCoisa(a, id)
    cfg.fora.delete(id)
    if (onde === 'esta' || !ESTADOS[cfg.liga]) {
      cfg.extras.push({ id, faz, para })
      return
    }
    const c = coisa(id)
    const regraAntes = c.regra[cfg.liga]
    c.regra[cfg.liga] = { ...(regraAntes ?? Object.fromEntries(ESTADOS[cfg.liga].valores.map((v) => [v, c.valor]))), [cfg.valor]: faz === 'vai' ? para : FAZ[faz].sempre }
    M.postas.push({ id, liga: cfg.liga, valor: cfg.valor, regraAntes })
  }
  function tirarCoisa(a, id) {
    const cfg = cfgDe(a)
    cfg.extras = cfg.extras.filter((e) => e.id !== id)
    const p = posta(id, cfg.liga, cfg.valor)
    if (p === undefined) return
    M.postas = M.postas.filter((o) => o !== p)
    if (p.regraAntes === undefined) delete coisa(id).regra[p.liga]
    else coisa(id).regra[p.liga] = p.regraAntes
  }

  /** Deixa o prédio num valor, sem animação, sem recado e sem entrar no Desfazer (só para montar uma situação). */
  function forcar(liga, valor) {
    for (const i of daRegra(liga, valor)) {
      Object.assign(i.coisa, { valor: i.para, mao: false, espera: null })
      if (i.coisa.tipo === 'npc') Object.assign(i.coisa, { andar: i.para.andar, x: i.para.x, y: i.para.y })
    }
    M.valores[liga] = valor
    avisar('zerou')
  }

  Object.assign(W, { ligarA, liberar, mudarQuemPuxa, porNoConjunto, subirNaOrdem, juntarCoisa, tirarCoisa, forcar })
})()
