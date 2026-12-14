/*
 * O JOGADOR MUDA O MUNDO, protótipo: a regra. Quem puxa, o que muda, o pedido ao mestre, a volta.
 * Sem tela aqui: o prédio está no predio.js, o desenho no desenho.js e os painéis no paineis.js.
 *
 * A MÃO e o PRÉDIO são coisas separadas. A alavanca desce na hora, com a mesma frase sempre. Só o prédio espera o mestre.
 * Assim a demora não conta nada a quem puxou.
 */
;(function () {
  'use strict'
  const { COLS, LINS, ANDARES, ESTADOS, COISAS, ESCADA, andar, salaDe, poligono, linhaLivre, casasAlcancadas } = window.Predio

  /** Distância, em casas, para alcançar a alavanca (a ficha encostada, também na diagonal). */
  const ALCANCE = 1.6
  /** O gesto de puxar. Dura sempre isto, ligue a alavanca no que ligar. Só depois dele o prédio responde, ou o mestre é chamado. */
  const GESTO = 600
  /** Quantas mudanças o Desfazer guarda. */
  const GUARDADAS = 6

  // ------------------------------------------------------------------ o que muda enquanto se mexe

  /** O mundo inteiro. `reiniciar` refaz tudo. */
  const M = {}
  const ouvintes = { coisa: [], viu: [], npc: [], tela: [], recado: [], alavanca: [], ficha: [], zerou: [] }
  const avisar = (evento, ...args) => ouvintes[evento].forEach((f) => f(...args))
  const ouvir = (evento, f) => ouvintes[evento].push(f)

  let serie = 0
  let relogios = []
  const depois = (ms, f) => {
    const t = setTimeout(f, ms)
    relogios.push(t)
    return t
  }

  function cfgNova(liga, valor) {
    return { liga, valor, faz: '', deNovo: 'volta', perguntar: true, fora: new Set(), extras: [], antes: null, antesDosExtras: new Map() }
  }
  function alavancaNova(id, tipo, nome, curto, andarId, sala, x, y, cfg) {
    return { id, tipo, nome, curto, andar: andarId, sala, x, y, baixo: false, usada: false, tocada: 0, cfg }
  }

  function reiniciar() {
    relogios.forEach(clearTimeout)
    relogios = []
    serie = 0
    M.valores = { energia: 'Ligada', mare: 'Baixa' }
    M.coisas = COISAS.map((c) => {
      const base = { ...c, regra: structuredClone(c.regra), mao: false, espera: null, tocada: 0 }
      if (c.tipo === 'npc') {
        const posto = base.regra.energia.Ligada
        return { ...base, valor: posto, andar: posto.andar, x: posto.x, y: posto.y, alfa: 1 }
      }
      return { ...base, valor: c.regra.energia?.Ligada ?? c.regra.mare?.Baixa ?? (c.tipo === 'luz' ? 'acesa' : 'fechada') }
    })
    // Alguém já tinha aberto esta à mão: é ela que prova o Desfazer.
    Object.assign(coisa('pT1'), { valor: 'aberta', mao: true })

    M.jogadores = [
      { id: 'teo', nome: 'Téo', de: 'do Téo', cor: '#c98a5c', preso: 'preso', andar: 'S', x: 1.5, y: 4.5 },
      { id: 'lara', nome: 'Lara', de: 'da Lara', cor: '#5f93d8', preso: 'presa', andar: 'T', x: 1.5, y: 7.5 },
      { id: 'bia', nome: 'Bia', de: 'da Bia', cor: '#7fb48a', preso: 'presa', andar: 'A', x: 5.5, y: 8.5 },
    ]
    M.alavancas = [
      alavancaNova('L2', 'alavanca', 'Alavanca do gerador', 'Gerador', 'S', 'Máquinas', 0.5, 3.5, cfgNova('energia', 'Emergência')),
      alavancaNova('L1', 'alavanca', 'Chave geral', 'Chave geral', 'T', 'Salão', 0.5, 7.5, cfgNova('energia', 'Desligada')),
      alavancaNova('L3', 'alavanca', 'Alavanca da lente', 'Lente', 'A', 'Sala da lente', 6.5, 8.5, cfgNova('', '')),
      alavancaNova('P1', 'puzzle', 'Painel de fusíveis', 'Fusíveis', 'S', 'Máquinas', 6.5, 3.5, cfgNova('energia', 'Ligada')),
    ]
    M.grupo = { ligado: false, modo: 'todas', ordem: [], tempo: 0, puxadas: [], quem: [], prazo: null, valeu: false, usada: false, cfg: null }
    M.percebem = { luz: true, ouvir: 6 }
    M.vao = 'espera'
    /** As coisas que o mestre pôs para valer sempre que um estado vira um valor. */
    M.postas = []
    /** Os pedidos que esperam o mestre, e os gestos que ainda não acabaram. */
    M.fila = []
    M.gestos = []
    M.historico = []
    M.recados = { teo: [], lara: [], bia: [] }
    M.selecionada = 'L1'
    M.painel = { tipo: 'antes' }
    M.previa = false
    narrar('Escolha o que esta alavanca muda. Depois clique em Jogar.')
    avisar('zerou')
    avisar('tela')
  }

  const coisa = (id) => M.coisas.find((c) => c.id === id)
  const alavanca = (id) => M.alavancas.find((a) => a.id === id)
  const jogador = (id) => M.jogadores.find((j) => j.id === id)
  const deNome = (nomes) => M.jogadores.filter((j) => nomes.includes(j.nome))
  /** `doPedido`: a frase já fala do pedido que está na tela. Se não fala, a frase de cima lembra que falta responder. */
  const narrar = (texto, { doPedido = false } = {}) => {
    M.narrador = texto
    M.narrouPedido = doPedido
  }
  const juntar = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`)

  // ------------------------------------------------------------------ vista e passagem

  /** As paredes do andar com as portas fechadas. `aberta(porta)` diz se ela deixa passar a vista. */
  function segmentos(andarId, aberta) {
    const lista = [...andar(andarId).paredes]
    for (const c of M.coisas) if (c.tipo === 'porta' && c.andar === andarId && !aberta(c)) lista.push([c.a[0], c.a[1], c.b[0], c.b[1]])
    return lista
  }
  /** A grade fechada barra o passo, mas não a vista. */
  const deixaVer = (c) => c.valor === 'aberta' || c.folha === 'grade'
  const deixaPassar = (c) => c.valor === 'aberta'

  /**
   * O que se enxerga deste ponto agora: em linha reta, e claro ou bem perto. É um retrato: o que mudar depois não muda a resposta.
   * `folga` e `perto` dizem até onde conta a beirada da luz.
   */
  function enxerga({ andar: onde, x: ox, y: oy }, { folga = 0.85, perto: aoLado = 1.7 } = {}) {
    const segs = segmentos(onde, deixaVer)
    const luzes = M.coisas.filter((c) => c.tipo === 'luz' && c.valor === 'acesa' && c.andar === onde)
    return (x, y) => linhaLivre(ox, oy, x, y, segs) && (Math.hypot(x - ox, y - oy) < aoLado || luzes.some((c) => Math.hypot(c.x - x, c.y - y) < c.raio * folga && linhaLivre(c.x, c.y, x, y, segs)))
  }
  /** Daqui se vê esta coisa? Porta vista na penumbra também conta. O ponto é um pouco antes dela, do lado de quem olha. */
  function veCoisa(o) {
    const ve = enxerga(o, { folga: 1, perto: 1.9 })
    return (c) => c.andar === o.andar && ve(c.x + (o.x - c.x) * 0.06, c.y + (o.y - c.y) * 0.06)
  }
  const quemVe = (c) => M.jogadores.filter((j) => veCoisa(j)(c))

  /** O que fica na lembrança de quem viu. A passagem secreta não entra: dela só se sabe o que se está vendo. */
  const seLembra = (c) => c.tipo === 'pino' || (c.tipo === 'porta' && c.folha !== 'secreta')

  /**
   * Faz a mudança e conta, para cada ficha, o que ela VIU se mexer: com a luz de antes ou com a de depois.
   * É a mesma conta no recado e no desenho, então o que a ficha lê e o que ela vê nunca se desmentem.
   */
  function comTestemunhas(fazer) {
    const antes = M.jogadores.map((j) => ({ x: j.x, y: j.y, segs: segmentos(j.andar, deixaVer), via: veCoisa(j) }))
    const eram = new Map(M.coisas.map((c) => [c, c.valor]))
    fazer()
    const mexeu = (c) => c.valor !== eram.get(c)
    return M.jogadores.map((j, n) => {
      const agoraVe = veCoisa(j)
      const viu = (c) => mexeu(c) && (antes[n].via(c) || agoraVe(c))
      for (const c of M.coisas) if (seLembra(c) && viu(c)) avisar('viu', j, c)
      return { ...antes[n], mexeu, viu }
    })
  }

  /** Porta só fechada se abre com a mão. Trancada, ou passagem secreta fechada, não. */
  const daParaPassar = (c, valor) => valor === 'aberta' || (valor === 'fechada' && c.folha !== 'secreta')
  const CASA_DA_ESCADA = `${Math.floor(ESCADA.x)},${Math.floor(ESCADA.y)}`

  /** As casas que a ficha alcança. `mudam` (porta -> valor) troca o valor de algumas portas só para esta conta. */
  function alcanceDe(f, mudam = new Map()) {
    const barram = M.coisas.filter((c) => c.tipo === 'porta' && c.andar === f.andar && !daParaPassar(c, mudam.get(c.id) ?? c.valor))
    return casasAlcancadas(f.x, f.y, [...andar(f.andar).paredes, ...barram.map((c) => [...c.a, ...c.b])])
  }
  /** A porta dá para alguma destas casas? */
  function encosta(c, casas) {
    const [x, y] = c.a
    const lados = c.a[1] === c.b[1] ? [[x, y - 1], [x, y]] : [[x - 1, y], [x, y]]
    return lados.some((l) => casas.has(l.join()))
  }

  /** Quem perde o caminho até a escada se estas portas ficarem assim: `[{ j, sala, portas }]`. Vale também a porta já fechada que vai trancar. */
  function quemFicaPreso(mudam) {
    const fecham = [...mudam].map(([id, valor]) => ({ c: coisa(id), valor })).filter(({ c, valor }) => !daParaPassar(c, valor))
    return M.jogadores.flatMap((j) => {
      const daqui = fecham.filter(({ c }) => c.andar === j.andar)
      if (daqui.length === 0 || !alcanceDe(j).has(CASA_DA_ESCADA)) return []
      // Quem está no vão de uma porta que empurra é contado do lado para onde ela empurra.
      const vao = daqui.find(({ c }) => c.valor === 'aberta' && ocupada(c).includes(j))
      const daLi = vao === undefined ? j : ladoDeSair(j, vao.c, mudam)
      const casas = alcanceDe(daLi, mudam)
      return casas.has(CASA_DA_ESCADA) ? [] : [{ j, sala: salaDe(daLi), portas: daqui.filter(({ c }) => encosta(c, casas)).map(({ c }) => c) }]
    })
  }
  /** As portas desta lista que mudam já (`mudam`) e as que vão esperar alguém sair do vão (`noVao`). */
  function portasDe(itens) {
    const portas = itens.filter((i) => i.coisa.tipo === 'porta' && i.coisa.valor !== i.para)
    const noVao = portas.filter((i) => i.coisa.valor === 'aberta' && ocupada(i.coisa).length > 0)
    const esperam = M.vao === 'espera' ? noVao : []
    return { noVao, mudam: new Map(portas.filter((i) => !esperam.includes(i)).map((i) => [i.coisa.id, i.para])) }
  }
  /** Quem esta lista prenderia. É a mesma conta no pedido, sem perguntar, na mão do mestre, no Desfazer e no Voltar também. */
  const presosPor = (itens) => quemFicaPreso(portasDe(itens).mudam)
  /** As portas que precisam ficar como estão para ninguém ser preso por esta lista. */
  function portasParaManter(itens) {
    const { mudam } = portasDe(itens)
    const manter = new Set()
    for (;;) {
      const portas = quemFicaPreso(mudam).flatMap((p) => p.portas)
      if (portas.length === 0) return manter
      for (const c of portas) {
        manter.add(c.id)
        mudam.delete(c.id)
      }
    }
  }
  /** Quem já está preso agora, e por quais portas. */
  function quemEstaPreso() {
    return M.jogadores.flatMap((j) => {
      const casas = alcanceDe(j)
      if (casas.has(CASA_DA_ESCADA)) return []
      return [{ j, sala: salaDe(j), portas: M.coisas.filter((c) => c.tipo === 'porta' && c.andar === j.andar && !daParaPassar(c, c.valor) && encosta(c, casas)) }]
    })
  }
  const ficaPreso = (presos) => juntar(presos.map(({ j, sala }) => `${j.nome} fica ${j.preso} ${sala.na}`))

  // ------------------------------------------------------------------ o que cada coisa pode fazer

  /** `para`: o valor que fica. `ja`: já está assim. `sempre`: o valor gravado quando vale para o estado inteiro. */
  const FAZ = {
    abre: { nome: 'Abre', para: () => 'aberta', ja: (v) => v === 'aberta', sempre: 'aberta', contrario: 'fechada' },
    fecha: { nome: 'Fecha', para: (v) => (v === 'aberta' ? 'fechada' : v), ja: (v) => v !== 'aberta', sempre: 'fechada', contrario: 'aberta' },
    destranca: { nome: 'Destranca', para: (v) => (v === 'trancada' ? 'fechada' : v), ja: (v) => v !== 'trancada', sempre: 'fechada', contrario: 'trancada' },
    tranca: { nome: 'Tranca', para: () => 'trancada', ja: (v) => v === 'trancada', sempre: 'trancada', contrario: 'fechada' },
    acende: { nome: 'Acende', para: () => 'acesa', ja: (v) => v === 'acesa', sempre: 'acesa', contrario: 'apagada' },
    apaga: { nome: 'Apaga', para: () => 'apagada', ja: (v) => v === 'apagada', sempre: 'apagada', contrario: 'acesa' },
  }
  const podeFazer = (c) => (c.tipo === 'luz' ? ['acende', 'apaga'] : c.folha === 'secreta' ? ['abre', 'fecha'] : ['abre', 'fecha', 'destranca', 'tranca'])
  const sugestao = (c) => (c.tipo === 'npc' ? 'vai' : { aberta: 'fecha', fechada: 'abre', trancada: 'destranca', acesa: 'apaga', apagada: 'acende' }[c.valor])
  /** Um lugar do prédio para o NPC ir: "vai para a Cozinha". */
  function lugarEm(andarId, casaX, casaY) {
    const o = { andar: andarId, x: casaX + 0.5, y: casaY + 0.5 }
    return { ...o, onde: salaDe(o).na.slice(1) }
  }

  /** O valor de verdade: porta que espera alguém sair do vão já conta como fechada. */
  const efetivo = (c) => c.espera ?? c.valor
  const mesmoValor = (a, b) => (typeof a === 'string' ? a === b : a.andar === b.andar && a.x === b.x && a.y === b.y)
  /** O que o mestre juntou à lista: para onde leva a coisa, e se ela já está lá. */
  const destinoDe = (e) => (e.faz === 'vai' ? e.para : FAZ[e.faz].para(efetivo(coisa(e.id))))
  const jaEsta = (e) => (e.faz === 'vai' ? mesmoValor(efetivo(coisa(e.id)), e.para) : FAZ[e.faz].ja(efetivo(coisa(e.id))))

  function textoDaCoisa(c, para) {
    if (c.tipo === 'luz') return para === 'acesa' ? `${c.nome} acende` : `${c.nome} apaga`
    if (c.tipo === 'npc') return `${c.nome} vai para ${para.onde}${para.andar === c.valor.andar ? '' : `, no ${andar(para.andar).nome}`}`
    if (c.id === 'bS') return para === 'livre' ? 'Barco pode sair' : 'Barco fica preso'
    // A porta que esperava para fechar, e agora não vai mais: no mapa, ela nem se mexe.
    if (c.espera && c.valor === para) return `${c.nome} continua ${para}`
    if (c.tipo === 'pino') return { livre: `${c.nome} volta a andar`, pede: `${c.nome} passa a pedir licença`, trancada: `${c.nome} desliga` }[para]
    return { aberta: `${c.nome} abre`, fechada: c.valor === 'trancada' ? `${c.nome} destranca` : `${c.nome} fecha`, trancada: `${c.nome} tranca` }[para]
  }

  /** A mesma frase, depois que aconteceu: "apaga" vira "apagou". */
  const PASSADO = [['continua ', 'continuou '], ['vai para ', 'foi para '], ['volta para ', 'voltou para '], ['acende', 'acendeu'], ['apaga', 'apagou'], ['desliga', 'desligou'], ['volta a andar', 'voltou a andar'], ['passa a pedir', 'passou a pedir'], ['fica preso', 'ficou preso'], ['destranca', 'destrancou'], ['tranca', 'trancou'], ['abre', 'abriu'], ['fecha', 'fechou']]
  function noPassado(nome, texto) {
    const resto = texto.slice(nome.length)
    const par = PASSADO.find(([agora]) => resto.startsWith(` ${agora}`))
    return par === undefined ? texto : nome + resto.replace(par[0], par[1])
  }

  // ------------------------------------------------------------------ o que vai mudar

  const item = (c, para, mais) => ({ coisa: c, de: efetivo(c), para, andar: c.tipo === 'npc' ? c.valor.andar : c.andar, texto: textoDaCoisa(c, para), ...mais })
  const posta = (id, liga, valor) => M.postas.find((p) => p.id === id && p.liga === liga && p.valor === valor)

  /** O que a regra de cada coisa manda quando `liga` vira `alvo`. */
  const daRegra = (liga, alvo) => M.coisas.filter((c) => c.regra[liga]?.[alvo] !== undefined).map((c) => item(c, c.regra[liga][alvo], posta(c.id, liga, alvo) ? { posta: 'sempre' } : {}))

  /**
   * A lista desta puxada, sempre refeita na hora: nunca fica velha. `parados` traz também o que já está como ficaria,
   * mas só do que o mestre pôs: senão ele põe uma coisa e não a acha na lista.
   */
  function listaDe(cfg, puxada, parados = false) {
    if (puxada.nada) return []
    const porta = puxada.liga.startsWith('porta:') ? coisa(puxada.liga.slice(6)) : null
    const base = porta ? [item(porta, puxada.alvo, { fixa: true })] : ESTADOS[puxada.liga] ? daRegra(puxada.liga, puxada.alvo) : []
    const extras = cfg.extras
      .map((e) => [coisa(e.id), puxada.volta ? cfg.antesDosExtras.get(e.id) : destinoDe(e)])
      .filter(([, para]) => para !== undefined)
      .map(([c, para]) => item(c, para, { posta: 'esta' }))
    const trocadas = new Set(extras.map((i) => i.coisa.id))
    const tudo = [...base.filter((i) => !trocadas.has(i.coisa.id)), ...extras].map((i) => ({ ...i, parado: mesmoValor(i.de, i.para) }))
    return tudo.filter((i) => !i.parado || (parados && i.posta !== undefined))
  }

  const noGrupo = (a) => M.grupo.ligado && M.grupo.ordem.includes(a.id)
  const cfgDe = (a) => (noGrupo(a) ? M.grupo.cfg : a.cfg)
  const completo = () => M.grupo.ligado && M.grupo.puxadas.length === M.grupo.ordem.length
  const gasta = (a) => (a.tipo === 'puzzle' ? a.baixo : noGrupo(a) ? M.grupo.usada : a.usada)

  /** O mundo já está como esta alavanca deixaria? Quem manda é o mundo de agora, não a posição da alavanca. */
  function jaVale(cfg) {
    if (cfg.liga.startsWith('porta:')) return FAZ[cfg.faz].ja(efetivo(coisa(cfg.liga.slice(6))))
    if (ESTADOS[cfg.liga]) return M.valores[cfg.liga] === cfg.valor
    return cfg.extras.every(jaEsta)
  }
  function alvoDaIda(cfg) {
    if (cfg.liga.startsWith('porta:')) return FAZ[cfg.faz].para(efetivo(coisa(cfg.liga.slice(6))))
    return ESTADOS[cfg.liga] ? cfg.valor : null
  }
  /** Para onde volta: o valor de antes da puxada. Sem ele, o contrário do que ela faz. */
  function alvoDaVolta(cfg) {
    if (cfg.liga.startsWith('porta:')) return cfg.antes !== null && !FAZ[cfg.faz].ja(cfg.antes) ? cfg.antes : FAZ[cfg.faz].contrario
    if (!ESTADOS[cfg.liga]) return null
    // O contrário de Ligada é Desligada, e o de qualquer outro é Ligada: a outra ponta da lista.
    const { valores } = ESTADOS[cfg.liga]
    return cfg.antes !== null && cfg.antes !== cfg.valor ? cfg.antes : valores[0] === cfg.valor ? valores[valores.length - 1] : valores[0]
  }

  /** O que esta puxada faz: `{ liga, alvo, volta }`, ou `{ nada: motivo }`. */
  function proximaPuxada(a) {
    const cfg = cfgDe(a)
    if (cfg.liga === '' && cfg.extras.length === 0) return { nada: 'solta' }
    if (jaVale(cfg) && a.tipo !== 'puzzle' && cfg.deNovo === 'volta') return { liga: cfg.liga, alvo: alvoDaVolta(cfg), volta: true }
    return { liga: cfg.liga, alvo: alvoDaIda(cfg), volta: false }
  }

  /** Para o Montar: o que aconteceria se puxassem agora. Conjunto completo que não valeu precisa de uma levantada antes. */
  function previsao(a) {
    if (gasta(a)) return { nada: 'uma vez' }
    return noGrupo(a) && completo() && !(M.grupo.valeu && jaVale(cfgDe(a))) ? { nada: 'rearma' } : proximaPuxada(a)
  }

  /** O que merece a atenção do mestre antes de ele deixar. */
  function atencaoDe(itens) {
    return [
      ...presosPor(itens).map((p) => ({ icone: 'cadeado', texto: `${ficaPreso([p])}.`, portas: p.portas })),
      ...portasDe(itens).noVao.map((i) => ({ icone: 'relogio', texto: estaNoVao(i.coisa) })),
      ...itens.filter((i) => i.coisa.folha === 'secreta' && i.para === 'aberta').map((i) => ({ icone: 'oculto', texto: `Abre a passagem secreta: ${quemVaiVer(i.coisa).replace(' agora', '')}.` })),
    ]
  }
  function estaNoVao(c) {
    const gente = ocupada(c).map((j) => j.nome)
    return `${juntar(gente)} ${gente.length > 1 ? 'estão' : 'está'} no vão da ${c.nome}: a porta ${M.vao === 'espera' ? 'espera' : 'empurra'}.`
  }
  function quemVaiVer(c) {
    const gente = quemVe(c).map((j) => j.nome)
    return gente.length === 0 ? 'ninguém está vendo agora' : `${juntar(gente)} ${gente.length > 1 ? 'vão' : 'vai'} ver`
  }

  // ------------------------------------------------------------------ recados aos jogadores

  /** `de` é a mudança de onde o recado veio: desfeita a mudança, o recado sai da tela junto. */
  function recado(jogadorId, texto, { de = null } = {}) {
    M.recados[jogadorId] = [{ id: ++serie, texto, de }, ...M.recados[jogadorId]].slice(0, 4)
    avisar('recado', jogadorId)
  }

  /**
   * O que UMA ficha perceberia destas mudanças: a luz que chega até ela, a porta que ela vê ou ouve.
   * A passagem secreta nunca vira texto nem som, nem quando está perto.
   */
  function percepcoes(j, itens, { x, y, segs, mexeu, viu }) {
    const daqui = itens.filter((i) => i.coisa.tipo !== 'npc' && i.coisa.andar === j.andar && !(i.coisa.tipo === 'porta' && i.coisa.folha === 'secreta'))
    const linhas = []
    let escureceu = false
    const chega = (c) => Math.hypot(c.x - x, c.y - y) < c.raio && linhaLivre(x, y, c.x, c.y, segs)
    const luzes = daqui.filter((i) => i.coisa.tipo === 'luz' && chega(i.coisa))
    if (M.percebem.luz && luzes.length > 0) {
      const apagou = luzes.some((i) => i.para === 'apagada' && i.coisa.cor !== 'vermelha')
      const voltou = luzes.some((i) => i.para === 'acesa' && i.coisa.cor !== 'vermelha')
      const vermelha = luzes.some((i) => i.para === 'acesa' && i.coisa.cor === 'vermelha')
      escureceu = apagou && !voltou
      if (voltou) linhas.push('A luz voltou.')
      else if (apagou) linhas.push(vermelha ? 'A luz apagou. Só uma vermelha ficou.' : 'A luz apagou.')
      else if (vermelha) linhas.push('Uma luz vermelha acendeu.')
      else linhas.push('A luz vermelha apagou.')
    }
    const portas = daqui
      .filter((i) => i.coisa.tipo === 'porta')
      .map((i) => ({ ...i, dist: Math.hypot(i.coisa.x - x, i.coisa.y - y) }))
      .sort((a, b) => a.dist - b.dist)
    const noVao = portas.find((i) => i.dist < 0.5 && i.para !== 'aberta')
    if (noVao) linhas.push(M.vao === 'espera' ? 'A porta tenta fechar e para em você.' : 'A porta fecha e empurra você.')
    else {
      // Porta que ainda espera alguém sair do vão não se mexeu: ninguém lê que ela fechou.
      const mexeram = portas.filter((i) => mexeu(i.coisa))
      const vista = mexeram.find((i) => viu(i.coisa))
      const ouvida = mexeram.find((i) => i.dist <= M.percebem.ouvir)
      if (vista && vista.de !== 'trancada') linhas.push({ aberta: 'Uma porta abriu.', fechada: 'Uma porta fechou.', trancada: 'Uma porta trancou.' }[vista.para])
      else if (ouvida) linhas.push(ouvida.para === 'fechada' && ouvida.de === 'trancada' ? 'Você ouve uma tranca abrir.' : { aberta: 'Você ouve uma porta abrir.', fechada: 'Você ouve uma porta bater.', trancada: 'Você ouve uma tranca.' }[ouvida.para])
    }
    // Na ordem em que acontece: a porta se mexe às claras, a luz apaga depois.
    return escureceu ? linhas.reverse() : linhas
  }

  // ------------------------------------------------------------------ o vão da porta

  /** Quem está parado no vão: jogador ou NPC. */
  const ocupada = (c) => [...M.jogadores, ...M.coisas.filter((o) => o.tipo === 'npc')].filter((f) => f.andar === c.andar && Math.hypot(f.x - c.x, f.y - c.y) < 0.5)

  /** Sai do vão para o lado que tem saída. Tendo os dois, para o que já estava mais perto. */
  function ladoDeSair(f, c, mudam) {
    const deitada = c.a[1] === c.b[1]
    const lados = [-0.5, 0.5].map((d) => (deitada ? { andar: c.andar, x: f.x, y: c.y + d } : { andar: c.andar, x: c.x + d, y: f.y }))
    const comSaida = lados.filter((l) => alcanceDe(l, mudam).has(CASA_DA_ESCADA))
    return (comSaida.length > 0 ? comSaida : lados).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0]
  }
  function sairDoVao(f, c, valorFinal = efetivo(c)) {
    const { x, y } = ladoDeSair(f, c, new Map([[c.id, valorFinal]]))
    Object.assign(f, { x, y })
    avisar('ficha', f)
  }

  function porNaCoisa(c, para, atraso, naHora = false) {
    if (c.tipo === 'npc') {
      c.valor = para
      avisar('npc', c, para, atraso, naHora)
      return
    }
    if (c.tipo === 'porta' && para !== 'aberta' && c.valor === 'aberta') {
      const gente = ocupada(c)
      if (gente.length > 0 && M.vao === 'espera') {
        c.espera = para
        return
      }
      gente.forEach((f) => sairDoVao(f, c, para))
    }
    c.espera = null
    if (c.valor === para) return
    c.valor = para
    avisar('coisa', c, atraso)
  }

  /** Porta que esperava: fecha assim que o vão fica livre, menos se isso prender alguém. Aí ela espera você. */
  function conferirVaos() {
    for (const c of M.coisas) {
      if (c.tipo !== 'porta' || c.espera === null || ocupada(c).length > 0) continue
      const presos = quemFicaPreso(new Map([[c.id, c.espera]]))
      if (presos.length > 0) {
        if (!c.avisou) narrar(`${c.nome} não fechou: ${ficaPreso(presos)}. Você decide.`)
        c.avisou = true
        avisar('tela')
        continue
      }
      narrar(`O vão ficou livre: ${c.nome} ${c.espera === 'trancada' ? 'trancou' : 'fechou'}.`)
      fecharAgora(c)
    }
  }
  function fecharAgora(c) {
    comTestemunhas(() => {
      c.valor = c.espera
      c.espera = null
      c.avisou = false
      avisar('coisa', c, 0)
    })
    avisar('tela')
  }

  /** As portas que ainda não fecharam, com o motivo. */
  const queEsperam = () =>
    M.coisas
      .filter((c) => c.tipo === 'porta' && c.espera !== null)
      .map((c) => {
        const gente = ocupada(c)
        const presos = quemFicaPreso(new Map([[c.id, c.espera]]))
        if (gente.length === 0) return { c, texto: `${c.nome} não fechou: ${ficaPreso(presos)}.` }
        return { c, texto: `${c.nome} espera ${juntar(gente.map((f) => f.nome))} sair do vão.${presos.length > 0 ? ` Se fechar, ${ficaPreso(presos)}.` : ''}` }
      })

  /** O que houve de verdade com cada item: mudou, ainda espera alguém sair do vão, ou o mestre deixou como estava. */
  const esperando = (i) => i.coisa.tipo === 'porta' && i.coisa.espera !== null && i.ficou !== true
  const mudou = (i) => i.ficou !== true && !esperando(i)
  /** "13 coisas mudaram, 1 espera". Os números são os do mapa, nunca os da lista. */
  function conta(itens, um, muitos) {
    const n = itens.filter(mudou).length
    const espera = itens.filter(esperando).length
    const ficou = itens.filter((i) => i.ficou === true).length
    return [plural(n, `coisa ${um}`, `coisas ${muitos}`), espera > 0 ? plural(espera, 'espera', 'esperam') : '', ficou > 0 ? plural(ficou, 'ficou', 'ficaram') : ''].filter(Boolean).join(', ')
  }

  // ------------------------------------------------------------------ aplicar

  function aplicar({ liga, alvo, itens, deFora = 0, quem, deQuem, fonte = '', origem, retrato = null }) {
    const entrada = {
      id: ++serie,
      liga,
      de: ESTADOS[liga] ? M.valores[liga] : null,
      para: ESTADOS[liga] ? alvo : null,
      quem,
      deQuem,
      fonte,
      origem,
      fora: deFora,
      retrato,
      relogios: [],
      // Porta que só esperava para fechar, e continua aberta, não conta como mudada.
      itens: itens.map((i) => ({ ...i, maoAntes: i.coisa.mao, ficou: i.coisa.valor === i.para })),
    }
    // Primeiro o andar de quem puxou, depois os vizinhos: o olho acompanha o prédio respondendo.
    const inicio = ANDARES.findIndex((a) => a.id === origem)
    const distancia = (id) => Math.abs(ANDARES.findIndex((a) => a.id === id) - inicio)
    if (ESTADOS[liga]) M.valores[liga] = alvo
    // Em cada andar a luz que apaga vai por último, e a que acende vai primeiro: as portas se mexem às claras.
    const volta = itens.some((i) => i.coisa.tipo === 'luz' && i.para === 'acesa' && i.coisa.cor !== 'vermelha')
    const passo = (i) => ((i.coisa.tipo === 'luz') === volta ? 0 : 470)
    const testemunhos = comTestemunhas(() =>
      [...itens]
        .sort((a, b) => distancia(a.andar) - distancia(b.andar))
        .forEach((i, n) => {
          i.coisa.mao = false
          porNaCoisa(i.coisa, i.para, distancia(i.andar) * 160 + passo(i) + (n % 6) * 32)
        }),
    )
    M.jogadores.forEach((j, n) => {
      percepcoes(j, itens, testemunhos[n]).forEach((texto, k) => entrada.relogios.push(depois(380 + distancia(j.andar) * 160 + k * 260, () => recado(j.id, texto, { de: entrada.id }))))
    })
    M.historico = [...M.historico, entrada].slice(-GUARDADAS)
    M.previa = false
    M.painel = { tipo: 'feito', entrada }
    return entrada
  }

  // ------------------------------------------------------------------ antes de prender alguém

  /**
   * Nada mudou ainda: a mudança pararia alguém atrás de uma porta, e o mestre decide. `acao` diz o que estava para acontecer:
   * 'troca' (o estado, à mão), 'desfazer' ou 'tambem' (Voltar também). No pedido, o próprio cartão já mostra quem fica preso.
   */
  function perguntarDoPreso(pergunta) {
    M.previa = false
    M.painel = { tipo: 'prende', ...pergunta, anterior: M.painel }
    narrar(`Nada mudou ainda: ${ficaPreso(presosPor(pergunta.itens))}. Você decide.`)
    avisar('tela')
  }
  /** `decisao`: 'manter' (a porta fica como está e o resto muda) ou 'mudar' (muda tudo assim mesmo). */
  function decidirDoPreso(decisao) {
    const p = M.painel
    if (p.tipo !== 'prende') return
    if (p.acao === 'troca') trocarEstado(p.liga, p.valor, decisao)
    else if (p.acao === 'desfazer') desfazer(decisao)
    else voltarTambem(p.coisaId, decisao)
  }
  function largarPergunta() {
    const { anterior, acao } = M.painel
    if (anterior.tipo === 'desfeito') M.painel = anterior
    else painelDeAntes()
    narrar(acao === 'troca' ? 'Nada mudou.' : 'Nada voltou. O Desfazer continua ali se você quiser.')
  }

  // ------------------------------------------------------------------ desfazer

  const mexeramDepois = (i, entrada) => i.coisa.tocada > entrada.id

  /**
   * Volta o prédio ao retrato de antes da última mudança, também as portas que alguém tinha aberto à mão.
   * O que alguém mexeu DEPOIS fica como está. Se a volta prende alguém, pergunta antes.
   */
  function desfazer(decisao) {
    const entrada = M.historico[M.historico.length - 1]
    if (entrada === undefined) return
    const voltam = entrada.itens.filter((i) => !mexeramDepois(i, entrada)).map((i) => ({ ...i, para: i.de }))
    if (decisao === undefined && presosPor(voltam).length > 0) return perguntarDoPreso({ acao: 'desfazer', entrada, itens: voltam })
    const deixadas = decisao === 'manter' ? portasParaManter(voltam) : new Set()
    M.previa = false
    M.historico.pop()
    const ficou = []
    const voltou = []
    comTestemunhas(() =>
      entrada.itens.forEach((i, n) => {
        const c = i.coisa
        if (mexeramDepois(i, entrada)) {
          if (!mesmoValor(efetivo(c), i.de)) ficou.push({ ...i, motivo: i.ficou ? 'você deixou aberta' : 'mexeram depois' })
        } else if (deixadas.has(c.id)) {
          ficou.push({ ...i, motivo: `você deixou ${c.valor}` })
          naMao(c)
        } else {
          if (mesmoValor(c.valor, i.de)) c.espera = null
          else voltou.push(levarDeVolta(i, (n % 6) * 40))
          c.mao = i.maoAntes
        }
      }),
    )
    if (entrada.para !== null) M.valores[entrada.liga] = entrada.de
    devolverAlavancas(entrada)
    M.painel = { tipo: 'desfeito', entrada, voltou, ficou, saiuDaTela: tirarRecados(entrada) }
    const naEspera = queEsperam().filter(({ c }) => voltou.some((i) => i.coisa === c))
    if (naEspera.length > 0) narrar(`Voltou o resto. ${naEspera[0].texto}`)
    else narrar(ficou.length === 0 ? 'Tudo voltou como estava antes.' : `Voltou o resto. ${juntar(ficou.map((i) => i.coisa.nome))} ${ficou.length > 1 ? 'ficaram' : 'ficou'}: ${ficou[0].motivo}.`)
    conferirVaos()
    retomarFila()
    avisar('tela')
  }

  /** O que eles leram dessa mudança sai da tela: "A luz apagou" não pode ficar com a luz acesa. Devolve se saiu algum. */
  function tirarRecados({ id, relogios: aCaminho, retrato }) {
    aCaminho.forEach(clearTimeout)
    const deles = new Set([id, ...(retrato?.gestos ?? [])])
    let saiu = false
    for (const j of M.jogadores) {
      const ficam = M.recados[j.id].filter((r) => !deles.has(r.de))
      saiu ||= ficam.length < M.recados[j.id].length
      M.recados[j.id] = ficam
    }
    return saiu
  }

  function levarDeVolta(i, atraso) {
    const base = i.coisa.tipo === 'npc' ? `${i.coisa.nome} volta para ${i.de.onde ?? 'o lugar'}` : textoDaCoisa(i.coisa, i.de)
    porNaCoisa(i.coisa, i.de, atraso, true)
    return { ...i, ficou: false, texto: i.maoAntes ? `${base} (estava assim à mão)` : base }
  }

  /** Só as alavancas daquela mudança, e só se ninguém mexeu nelas depois. */
  function devolverAlavancas({ id, retrato }) {
    if (retrato === null) return
    Object.assign(retrato.cfg, { antes: retrato.antes, antesDosExtras: retrato.antesDosExtras })
    const daquela = retrato.alavancas.map((r) => ({ ...r, a: alavanca(r.id) }))
    if (retrato.grupo !== null) {
      const igual = M.grupo.ligado && M.grupo.ordem.join() === retrato.ordem
      if (!igual || daquela.some(({ a }) => a.tocada > id)) return
      Object.assign(M.grupo, retrato.grupo)
    }
    for (const { a, baixo, usada } of daquela) {
      if (a.tocada > id) continue
      a.baixo = baixo
      a.usada = usada
      avisar('alavanca', a)
    }
  }

  /** "Voltar também": a coisa que alguém mexeu depois vai para onde estava antes da mudança. */
  function voltarTambem(coisaId, decisao) {
    const p = M.painel.tipo === 'prende' ? M.painel.anterior : M.painel
    const i = p.tipo === 'desfeito' ? p.ficou.find((o) => o.coisa.id === coisaId) : undefined
    if (i === undefined) return
    const c = i.coisa
    const itens = [{ ...i, para: i.de }]
    if (decisao === undefined && presosPor(itens).length > 0) return perguntarDoPreso({ acao: 'tambem', coisaId, itens })
    M.painel = p
    if (decisao === 'manter') {
      i.motivo = `você deixou ${c.valor}`
      narrar(`${c.nome} ficou ${c.valor}.`)
      return avisar('tela')
    }
    p.ficou = p.ficou.filter((o) => o !== i)
    comTestemunhas(() => p.voltou.push(levarDeVolta(i, 0)))
    c.mao = i.maoAntes
    narrar(c.espera === null ? `${c.nome} também voltou.` : queEsperam().find((e) => e.c === c).texto)
    avisar('tela')
  }

  // ------------------------------------------------------------------ puxar: a mão

  const painelDeAntes = () => {
    M.painel = { tipo: M.fila.length > 0 ? 'pedido' : 'antes' }
  }
  /** Outra mudança tomou o cartão com gente na fila: daqui a pouco o pedido volta, recalculado. */
  const retomarFila = () => {
    if (M.fila.length > 0) depois(1500, proximoDaFila)
  }

  const perto = (j, a) => j.andar === a.andar && Math.hypot(j.x - a.x, j.y - a.y) <= ALCANCE
  const aoAlcance = (j) => M.alavancas.filter((a) => perto(j, a)).sort((a, b) => Math.hypot(j.x - a.x, j.y - a.y) - Math.hypot(j.x - b.x, j.y - b.y))[0] ?? null
  const puxando = (j, a) => M.gestos.some((p) => p.fonte === a.id && p.quem.includes(j.nome))

  function baixarAlavanca(a, baixo) {
    a.baixo = baixo
    a.tocada = ++serie
    avisar('alavanca', a)
  }
  function soltarConjunto() {
    const g = M.grupo
    g.ordem.map(alavanca).filter((a) => a.baixo).forEach((a) => baixarAlavanca(a, false))
    Object.assign(g, { puxadas: [], quem: [], prazo: null, valeu: false })
  }

  /** O que o jogador lê. Não muda com o que a alavanca faz, nem com o que o mestre vai responder. */
  const textos = (a) =>
    a.tipo === 'puzzle'
      ? { fez: 'Você resolveu o painel.', voltou: 'O painel apagou sozinho.', gasta: 'O painel já está resolvido.' }
      : { fez: 'Você puxou a alavanca.', voltou: 'A alavanca voltou sozinha.', gasta: 'A alavanca não se move.' }
  const verbo = (p) => (alavanca(p.fonte).tipo === 'puzzle' ? 'resolveu' : 'puxou')
  const listaDoPedido = (p) => listaDe(cfgDe(alavanca(p.fonte)), p.puxada)
  const marcadasDo = (p) => listaDoPedido(p).filter((i) => !p.fora.has(i.coisa.id))

  /** Como estavam as alavancas antes deste gesto: é para lá que o Recusar e o Desfazer voltam. */
  function retratar(a, gesto) {
    const g = M.grupo
    const dentro = noGrupo(a)
    return {
      gestos: [gesto],
      alavancas: (dentro ? g.ordem.map(alavanca) : [a]).map(({ id, baixo, usada }) => ({ id, baixo, usada })),
      ordem: g.ordem.join(),
      grupo: dentro ? { puxadas: [...g.puxadas], quem: [...g.quem], valeu: g.valeu, usada: g.usada } : null,
    }
  }

  function puxar(jogadorId, alavancaId) {
    const j = jogador(jogadorId)
    const a = alavanca(alavancaId)
    const t = textos(a)
    if (!perto(j, a)) return recado(j.id, 'Chegue mais perto da alavanca.')
    const junto = M.gestos.find((p) => p.fonte === a.id)
    if (junto !== undefined) {
      // A mesma alavanca duas vezes ao mesmo tempo conta como um puxão só.
      if (junto.quem.includes(j.nome)) return
      junto.quem.push(j.nome)
      if (noGrupo(a) && !M.grupo.quem.includes(j.nome)) M.grupo.quem.push(j.nome)
      recado(j.id, t.fez, { de: junto.id })
      narrar(`${juntar(junto.quem)} na mesma alavanca, na mesma hora. Conta uma vez só.`)
      return avisar('tela')
    }
    if (gasta(a)) {
      recado(j.id, t.gasta)
      narrar(`${a.nome} não faz mais nada: já foi usada.`)
      return avisar('tela')
    }
    const id = ++serie
    const p = { id, fonte: a.id, quem: [j.nome], conjunto: false, puxada: null, fora: new Set(), mexeramDeNovo: false, porPreso: false, retrato: retratar(a, id) }
    M.gestos.push(p)
    moverNaMao(p, a)
    p.baixo = a.baixo
    recado(j.id, t.fez, { de: p.id })
    avisar('tela')
    depois(GESTO, () => {
      if (!M.gestos.includes(p)) return
      M.gestos = M.gestos.filter((o) => o !== p)
      if (noGrupo(a)) noConjunto(p, a)
      else decidir(p)
    })
  }

  /** A alavanca vai para o outro lado na hora. É o mesmo gesto solta, com pergunta, fingida ou no conjunto. */
  function moverNaMao(p, a) {
    baixarAlavanca(a, a.tipo === 'puzzle' || !a.baixo)
    if (!noGrupo(a)) return
    const g = M.grupo
    g.puxadas = a.baixo ? [...g.puxadas, a.id] : g.puxadas.filter((id) => id !== a.id)
    if (a.baixo) g.quem = [...new Set([...g.quem, ...p.quem])]
    if (g.puxadas.length === 0) Object.assign(g, { quem: [], prazo: null })
  }

  /** A alavanca do conjunto, depois do gesto. Só a última, na conta certa, fala com o mestre. */
  function noConjunto(p, a) {
    const g = M.grupo
    const quem = juntar(p.quem)
    const pedido = M.fila.find((o) => o.conjunto)
    if (pedido !== undefined) {
      deNovoNoPedido(pedido, p)
      narrar(`${quem} mexeu numa alavanca do conjunto enquanto você decide. O pedido continua um só.`, { doPedido: true })
      return avisar('tela')
    }
    if (!a.baixo) {
      const eraCompleto = p.retrato.grupo.puxadas.length === g.ordem.length
      if (eraCompleto && g.valeu && jaVale(g.cfg) && g.cfg.deNovo === 'volta') {
        p.conjunto = true
        return decidir(p)
      }
      narrar(`${quem} levantou a alavanca. ${contagem()}`)
      return avisar('tela')
    }
    const vez = g.puxadas.indexOf(a.id)
    if (g.modo === 'ordem' && g.ordem[vez] !== a.id) {
      voltarSozinha(p)
      narrar(`${quem} errou a ordem. Todas voltaram para cima.`)
      return avisar('tela')
    }
    if (completo()) {
      // Puxadas quase juntas: quem fala com o mestre é o último gesto a acabar.
      if (M.gestos.some((o) => noGrupo(alavanca(o.fonte)))) return
      p.conjunto = true
      g.prazo = null
      return decidir(p)
    }
    if (g.prazo === null && g.tempo > 0) armarPrazo()
    narrar(`${quem} puxou. ${contagem()}`)
    avisar('tela')
  }

  /** Em ordem, errar derruba todas. Recusar derruba igual: senão a diferença contaria que a ordem estava certa. */
  const caemTodas = (p) => noGrupo(alavanca(p.fonte)) && M.grupo.modo === 'ordem' && p.retrato.grupo.puxadas.length < M.grupo.ordem.length
  /**
   * Fingir é deixar a alavanca puxada sem mudar nada. No puzzle e em ordem isso contaria que eles acertaram
   * (errar e recusar derrubam, fingir não), e o puzzle ficaria gasto. Nesses dois, não se finge.
   */
  const daParaFingir = (p) => alavanca(p.fonte).tipo !== 'puzzle' && !(p.conjunto && M.grupo.modo === 'ordem')
  /** Alguém já pôs a alavanca de volta na mão, enquanto o mestre decidia? */
  const jaVoltou = (p) => !caemTodas(p) && alavanca(p.fonte).baixo !== p.baixo
  /** A alavanca volta para onde estava antes do puxão. Devolve se alguma se mexeu. */
  function voltarSozinha(p) {
    const g = M.grupo
    const a = alavanca(p.fonte)
    const antes = p.retrato.alavancas.find((r) => r.id === a.id).baixo
    const caem = caemTodas(p) ? g.ordem.map(alavanca).filter((o) => o.baixo) : a.baixo === antes ? [] : [a]
    if (caemTodas(p)) {
      M.gestos = M.gestos.filter((o) => !noGrupo(alavanca(o.fonte)))
      soltarConjunto()
    } else if (caem.length > 0) {
      baixarAlavanca(a, antes)
      if (noGrupo(a)) g.puxadas = antes ? p.retrato.grupo.puxadas : g.puxadas.filter((id) => id !== a.id)
    }
    if (caem.length > 0) for (const j of M.jogadores) if (p.quem.includes(j.nome) || caem.some((o) => perto(j, o))) recado(j.id, textos(a).voltou)
    return caem.length > 0
  }

  function contagem() {
    const g = M.grupo
    const faltam = g.ordem.filter((id) => !g.puxadas.includes(id)).map((id) => alavanca(id).curto)
    return `${g.puxadas.length} de ${g.ordem.length}. Falta: ${faltam.join(', ')}.`
  }

  function armarPrazo() {
    const prazo = Date.now() + M.grupo.tempo * 1000
    M.grupo.prazo = prazo
    depois(M.grupo.tempo * 1000, () => {
      if (M.grupo.prazo !== prazo) return
      const tocadas = M.grupo.puxadas.map(alavanca)
      soltarConjunto()
      M.jogadores.filter((j) => tocadas.some((a) => perto(j, a))).forEach((j) => recado(j.id, 'A alavanca voltou sozinha.'))
      narrar('O tempo acabou. Todas as alavancas voltaram para cima.')
      avisar('tela')
    })
  }

  // ------------------------------------------------------------------ puxar: a resposta do prédio

  /** Mexeram de novo enquanto o mestre decide: conta no mesmo pedido, e some junto com ele se a mudança for desfeita. */
  function deNovoNoPedido(pedido, p) {
    pedido.mexeramDeNovo = true
    pedido.retrato.gestos.push(p.id)
  }

  /** O gesto acabou e a alavanca já está no lugar: pergunta ao mestre, muda sozinha ou não faz nada. */
  function decidir(p) {
    const a = alavanca(p.fonte)
    const cfg = cfgDe(a)
    const quem = juntar(p.quem)
    const aberto = M.fila.find((o) => o.fonte === a.id)
    if (aberto !== undefined) {
      deNovoNoPedido(aberto, p)
      narrar(`${quem} puxou de novo enquanto você decide. O pedido continua um só.`, { doPedido: true })
      return avisar('tela')
    }
    p.todos = p.conjunto ? [...new Set([...M.grupo.quem, ...p.quem])] : p.quem
    p.puxada = proximaPuxada(a)
    p.fora = new Set(cfg.fora)
    const itens = marcadasDo(p)
    if (itens.length === 0) {
      narrar(p.puxada.nada === 'solta' ? `${a.nome} não está ligada a nada. Na tela de ${quem}, é igual às outras.` : 'Nada mudaria no prédio, então não perguntei.')
      return avisar('tela')
    }
    p.porPreso = !cfg.perguntar && presosPor(itens).length > 0
    if (cfg.perguntar || p.porPreso) {
      M.fila.push(p)
      if (M.fila.length === 1 && M.painel.tipo !== 'prende') M.painel = { tipo: 'pedido' }
      if (M.fila.length > 1) narrar(`${quem} também ${verbo(p)}. Entra na fila e é recalculado depois.`, { doPedido: true })
      else narrar(p.porPreso ? `Ia mudar sem perguntar, mas parei: ${ficaPreso(presosPor(itens))}.` : `${quem} ${p.quem.length > 1 ? 'puxaram' : verbo(p)}. Agora é com você, mestre.`, { doPedido: true })
      return avisar('tela')
    }
    consumar(p)
    narrar(`${quem} ${verbo(p)}: mudou na hora, sem perguntar. Errou? Use Desfazer.`)
    retomarFila()
    avisar('tela')
  }

  function consumar(p) {
    const a = alavanca(p.fonte)
    const cfg = cfgDe(a)
    const g = M.grupo
    const { liga, alvo, volta } = p.puxada
    const itens = marcadasDo(p)
    const deFora = listaDoPedido(p).length - itens.length
    const { todos } = p
    const retrato = { ...p.retrato, cfg, antes: cfg.antes, antesDosExtras: cfg.antesDosExtras }
    if (!volta) {
      cfg.antes = ESTADOS[liga] ? M.valores[liga] : liga.startsWith('porta:') ? efetivo(coisa(liga.slice(6))) : null
      cfg.antesDosExtras = new Map(cfg.extras.map((e) => [e.id, efetivo(coisa(e.id))]))
    }
    porComoNoPuxao(p)
    if (p.conjunto && !volta) g.valeu = true
    if (cfg.deNovo === 'nada' && a.tipo !== 'puzzle') (p.conjunto ? g : a).usada = true
    return aplicar({ liga, alvo, itens, deFora, quem: juntar(todos), deQuem: todos.length > 2 ? 'do grupo' : juntar(deNome(todos).map((j) => j.de)), fonte: a.nome, origem: a.andar, retrato })
  }

  /**
   * A alavanca termina na posição do puxão que o mestre aprovou, mesmo que tenham mexido nela enquanto ele decidia.
   * No conjunto, todas descem; e na volta, todas sobem: é o prédio respondendo.
   */
  function porComoNoPuxao(p) {
    const g = M.grupo
    const a = alavanca(p.fonte)
    if (p.conjunto && p.puxada.volta) return soltarConjunto()
    if (p.conjunto) {
      g.ordem.map(alavanca).filter((o) => !o.baixo).forEach((o) => baixarAlavanca(o, true))
      Object.assign(g, { puxadas: [...g.ordem], quem: [...p.todos] })
    } else if (a.baixo !== p.baixo) baixarAlavanca(a, p.baixo)
  }

  const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`

  /** A resposta fecha também o puxão que ainda estava na mão de alguém: senão ele viraria outro pedido logo depois. */
  function largarGestosDo(p) {
    const dele = (o) => o.fonte === p.fonte || (p.conjunto && M.grupo.ordem.includes(o.fonte))
    p.retrato.gestos.push(...M.gestos.filter(dele).map((o) => o.id))
    M.gestos = M.gestos.filter((o) => !dele(o))
  }

  /** A resposta do mestre: 'deixar', 'recusar' ou 'fingir'. Até aqui o jogador só viu a própria mão. */
  function responder(resposta) {
    const p = M.fila[0]
    if (p === undefined || (resposta === 'fingir' && !daParaFingir(p))) return
    largarGestosDo(p)
    const puzzle = alavanca(p.fonte).tipo === 'puzzle'
    if (resposta === 'deixar') {
      const entrada = consumar(p)
      const presa = queEsperam()[0]
      narrar(presa !== undefined ? presa.texto : `${conta(entrada.itens, 'mudou', 'mudaram')}. Cada tela recebeu só o que a ficha percebe.`)
    } else {
      M.painel = { tipo: 'antes' }
      if (resposta === 'fingir') narrar(`Fingido. Nada mudou, e ${juntar(p.quem)} não ${p.quem.length > 1 ? 'têm' : 'tem'} como saber.`)
      else if (voltarSozinha(p)) narrar(`Recusado. ${juntar(p.quem)} ${p.quem.length > 1 ? 'leram' : 'leu'}: “${textos(alavanca(p.fonte)).voltou}”`)
      else narrar(`Recusado. ${puzzle ? 'O painel' : 'A alavanca'} já tinha voltado na mão.`)
    }
    M.fila = M.fila.filter((o) => o !== p)
    if (M.fila.length > 0) depois(resposta === 'deixar' ? 1500 : 350, proximoDaFila)
    avisar('tela')
  }

  function proximoDaFila() {
    const p = M.fila[0]
    if (p === undefined || M.painel.tipo === 'prende') return
    if (marcadasDo(p).length === 0) {
      M.fila.shift()
      if (M.painel.tipo === 'pedido') painelDeAntes()
      narrar(`O puxão de ${juntar(p.quem)} não mudaria mais nada. Saiu da fila sozinho.`)
      if (M.fila.length > 0) return proximoDaFila()
    } else {
      M.painel = { tipo: 'pedido' }
      narrar(`Agora o pedido de ${juntar(p.quem)}, com a lista recalculada.`, { doPedido: true })
    }
    avisar('tela')
  }

  // ------------------------------------------------------------------ a mão do mestre e a do jogador

  const naMao = (c) => Object.assign(c, { mao: true, tocada: ++serie })

  function mexerNaMao(coisaId) {
    const c = coisa(coisaId)
    if (c.tipo === 'porta' && c.espera !== null) {
      // É o fim da mudança que esperava, não uma mexida nova: o Desfazer continua levando junto.
      ocupada(c).forEach((f) => sairDoVao(f, c, c.espera))
      narrar(`Você fechou assim mesmo: ${c.nome}.`)
      return fecharAgora(c)
    }
    if (c.tipo === 'porta') {
      abrirOuFechar(c)
      const presos = c.valor === 'aberta' ? [] : quemEstaPreso().filter((p) => p.portas.includes(c))
      narrar(`Você ${c.valor === 'aberta' ? 'abriu' : 'fechou'} à mão: ${c.nome}.${presos.length > 0 ? ` ${juntar(presos.map(({ j, sala }) => `${j.nome} ficou ${j.preso} ${sala.na}`))}.` : ''}`)
    } else {
      c.valor = c.valor === 'acesa' ? 'apagada' : 'acesa'
      avisar('coisa', c, 0)
      narrar(`Você ${c.valor === 'acesa' ? 'acendeu' : 'apagou'} à mão: ${c.nome}.`)
    }
    naMao(c)
    avisar('tela')
  }
  /** A porta na mão, do mestre ou do jogador. Quem está no vão sai para o lado. */
  function abrirOuFechar(c) {
    comTestemunhas(() => {
      c.valor = c.valor === 'aberta' ? 'fechada' : 'aberta'
      if (c.valor === 'fechada') ocupada(c).forEach((f) => sairDoVao(f, c))
      avisar('coisa', c, 0)
    })
  }

  /** A porta que esperava fica aberta: a decisão é do mestre, e vale como mexida à mão. Ela sai da conta do que mudou. */
  function deixarAberta(coisaId) {
    const c = coisa(coisaId)
    Object.assign(c, { espera: null, avisou: false })
    naMao(c)
    const ultima = [...M.historico].reverse().find((e) => e.itens.some((i) => i.coisa === c))
    if (ultima !== undefined) ultima.itens.find((i) => i.coisa === c).ficou = true
    if (M.painel.tipo === 'desfeito') {
      const i = M.painel.voltou.find((o) => o.coisa === c)
      M.painel.voltou = M.painel.voltou.filter((o) => o !== i)
      if (i !== undefined) M.painel.ficou.push({ ...i, motivo: 'você deixou aberta' })
    }
    narrar(`Você deixou aberta: ${c.nome}.`)
    avisar('tela')
  }

  /** A porta que o jogador vê e alcança, como hoje: abre e fecha; trancada, só avisa. */
  function portaDoJogador(jogadorId, coisaId) {
    const j = jogador(jogadorId)
    const c = coisa(coisaId)
    if (c.valor === 'trancada') recado(j.id, 'Está trancada.')
    else if (c.espera === null) {
      abrirOuFechar(c)
      naMao(c)
      narrar(`${j.nome} ${c.valor === 'aberta' ? 'abriu' : 'fechou'} à mão: ${c.nome}.`)
    }
    avisar('tela')
  }

  /** O mestre muda o mundo direto. Só há pergunta se isso prender alguém (`decisao`: 'mudar' ou 'manter'). */
  function trocarEstado(liga, valor, decisao) {
    if (M.valores[liga] === valor) return
    const todos = daRegra(liga, valor).filter((i) => !mesmoValor(i.de, i.para))
    if (decisao === undefined && presosPor(todos).length > 0) return perguntarDoPreso({ acao: 'troca', liga, valor, itens: todos })
    const manter = decisao === 'manter' ? portasParaManter(todos) : new Set()
    const itens = todos.filter((i) => !manter.has(i.coisa.id))
    aplicar({ liga, alvo: valor, itens, deFora: manter.size, quem: 'Você', deQuem: 'sua', origem: 'T' })
    manter.forEach((id) => naMao(coisa(id)))
    narrar(itens.length === 0 ? `${ESTADOS[liga].nome}: ${valor}. Nada mudou.` : `Você mudou ${ESTADOS[liga].nome} para ${valor}.${manter.size > 0 ? ` Ficou como estava: ${juntar([...manter].map((id) => coisa(id).nome))}.` : ''}`)
    retomarFila()
    avisar('tela')
  }

  window.Mundo = {
    COLS, LINS, ANDARES, ESTADOS, ESCADA, ALCANCE, FAZ, M,
    ouvir, avisar, reiniciar, depois, coisa, alavanca, jogador, andar, juntar, narrar, plural,
    segmentos, poligono, linhaLivre, casasAlcancadas, deixaVer, deixaPassar, enxerga, veCoisa, seLembra,
    listaDe, listaDoPedido, marcadasDo, noPassado, textoDaCoisa, previsao, cfgDe, noGrupo, completo, gasta, jaVale, alvoDaVolta, atencaoDe, quemVaiVer, estaNoVao, ficaPreso, presosPor, portasDe, portasParaManter, queEsperam, esperando, mudou, conta, quemEstaPreso, podeFazer, sugestao, lugarEm,
    ocupada, aoAlcance, puxando, painelDeAntes, caemTodas, daParaFingir, jaVoltou,
    puxar, responder, desfazer, voltarTambem, decidirDoPreso, largarPergunta, mexerNaMao, deixarAberta, portaDoJogador, trocarEstado, sairDoVao, conferirVaos,
    recado, tocar: naMao,
    baixarAlavanca, soltarConjunto, daRegra, posta,
  }
})()
