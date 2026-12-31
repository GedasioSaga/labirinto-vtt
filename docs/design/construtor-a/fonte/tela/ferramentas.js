/**
 * AS FERRAMENTAS: o que cada gesto do mouse faz com o que está na mão. O traço que ele solta vira rua, bairro, água ou
 * árvore em `traco.js`; o que acabou de nascer fica selecionado, com as alças à mostra.
 */
import { comprimento, curto, entre } from '../../../cidades/fonte/contas.js'
import * as g from '../gestos.js'
import * as t from '../terreno.js'
import * as b from '../bairro.js'
import { porNpc } from '../gente.js'
import { PREDIOS } from '../catalogo.js'
import { DE_LINHA } from './app.js'
import { alcasDe, alvoEm, caixaDaSelecao, casaPeloLado, tudoNaCaixa } from './selecao.js'
import { criarTraco } from './traco.js'

/** Andar menos que isto na tela é clique, em pixels. */
const TREMIDA = 5
/** Alcance de uma alça, em pixels, e quanto as de cima ganham das outras. */
const [DEDO, PREFERE] = [12, 3]
const VOLTA_INTEIRA = Math.PI * 2
/** Girar encaixa de 15 em 15 graus; com Alt, livre. O traço com Shift encaixa de 45 em 45. */
const [PASSO_DO_GIRO, PASSO_DO_RETO] = [Math.PI / 12, Math.PI / 4]
/** A casa que ele arrasta gruda na rua a esta distância. */
const ENCAIXA = 7
/** O tamanho de uma planta, do menor ao maior. */
export const TAMANHO_DA_PLANTA = [0.5, 2.6]
const SOLTAS = new Set(['casas', 'plantas'])
/** O que muda de lugar o ponto de cada coisa. */
const DOS_PONTOS = {
  ruas: { move: g.moverPontoDaRua, poe: (c, id, _k, alvo) => g.porPontoNaRua(c, id, alvo), tira: g.tirarPontoDaRua },
  zonas: { move: b.moverPontoDoBairro, poe: b.porPontoNoBairro, tira: b.tirarPontoDoBairro },
}
const pontosDe = (tabela) => ({
  move: (c, id, k, alvo) => t.moverPonto(c, tabela, id, k, alvo), poe: (c, id, k, alvo) => t.porPonto(c, tabela, id, k, alvo), tira: (c, id, k) => t.tirarPonto(c, tabela, id, k),
  // A praça que cresce abre lugar: a rua que nasceu sozinha embaixo dela sai.
  ...(tabela === 'areas' ? { move: (c, id, k, alvo) => b.mudarLugar(c, id, { p: c.pega('areas', id).p.map((v, i) => (i === k ? alvo.map(curto) : v)) }, 'Puxar o ponto') } : DOS_PONTOS[tabela]),
})

/** O ponto no rumo mais perto de reto, a partir de `a`. */
function reto([ax, ay], [x, y]) {
  const rumo = Math.round(Math.atan2(y - ay, x - ax) / PASSO_DO_RETO) * PASSO_DO_RETO
  const l = (x - ax) * Math.cos(rumo) + (y - ay) * Math.sin(rumo)
  return [ax + Math.cos(rumo) * l, ay + Math.sin(rumo) * l]
}

export function criarFerramentas(app) {
  const { c } = app
  const f = { acao: null, onde: null, perto: null, fantasma: null, quarteirao: null }
  const traco = criarTraco(app)
  let mapa = null
  app.ouvir('largar', largar)

  function escalaDaPagina() {
    return mapa.vista.escala / mapa.dpr()
  }
  const emPixels = (p, q) => comprimento(p.x - q.x, p.y - q.y) * escalaDaPagina()
  const mexendoNaBeira = () => app.cat === 'zonas' && ['aumentar', 'diminuir'].includes(app.op.zonas.modo)

  // -------------------------------------------------------------- o que está na mão

  /** A forma de agora, ou `null` quando o clique é de escolher. */
  function forma() {
    if (app.pedido || app.jogadora) return null
    const { op, cat } = app
    if (cat === 'agua') return op.agua.forma[op.agua.peca]
    if (cat === 'gente') return op.gente.modo === 'ver' ? null : 'pincel'
    return ['ruas', 'zonas', 'verde', 'apagar'].includes(cat) ? op[cat].forma : null
  }
  /** A linha à mão, a reta e as formas são de arrastar; um clique parado com elas só escolhe. */
  const cliqueEscolhe = (qual) => ['mao', 'reta', 'laco', 'retangulo', 'circulo', 'grade'].includes(qual)

  function cursor() {
    if (app.jogadora) return 'andar'
    if (f.acao) return f.acao.tipo === 'traco' ? 'cruz' : 'pegando'
    if (f.perto && f.perto.alca) return 'pegar'
    if (app.pedido || forma()) return 'cruz'
    if (app.cat === 'predios') return 'nada'
    return f.perto ? 'dedo' : 'seta'
  }

  // -------------------------------------------------------------- mouse

  function desce(p) {
    f.onde = p
    if (app.jogadora) return app.jogadora.clicar(p)
    if (app.pedido) return atender(p)
    const alca = !(f.acao && f.acao.espera) && alcaEm(p)
    if (alca) return pegarAlca(alca, p)
    const qual = forma()
    if (qual) return comecarTraco(qual, p)
    if (app.cat === 'predios') return porNaMao(p)
    const alvo = alvoEm(c, p.x, p.y, mapa.folga() * 0.6)
    const ja = alvo && app.escolhido(alvo.tabela, alvo.id)
    // Rua, muralha e água só andam depois de escolhidas: ninguém arrasta um rio sem querer. O bairro anda pela alça dele.
    const leva = alvo && !p.shift && (ja || SOLTAS.has(alvo.tabela)) && alvo.tabela !== 'zonas'
    f.acao = { tipo: leva ? 'mover' : 'caixa', de: p, alvo, ja, andou: false }
  }

  function alcas() {
    return app.jogadora ? [] : alcasDe(c, app.sel, 1 / escalaDaPagina(), mapa.janelaLivre())
  }
  function alcaEm(p) {
    if (mexendoNaBeira()) return null
    let melhor = null
    for (const a of alcas()) {
      // Com a rua na mão, a ponta serve para continuar outra rua dali; puxar a ponta é com "Selecionar".
      if (a.ponta && app.cat === 'ruas' && forma()) continue
      const d = emPixels(a, p) + (a.tipo === 'novo' ? PREFERE : a.tipo === 'girar' || a.tipo === 'mover' ? -PREFERE : 0)
      if (d < DEDO && (!melhor || d < melhor.d)) melhor = { ...a, d }
    }
    return melhor
  }

  function pegarAlca(alca, p) {
    const [{ tabela, id }] = app.sel
    f.acao = {
      girar: () => ({ tipo: 'girar', meio: alca.meio, de: Math.atan2(p.y - alca.meio[1], p.x - alca.meio[0]), giro: 0, emGrupo: !alca.presa }),
      mover: () => ({ tipo: 'mover', de: p, alvo: app.sel[0], ja: true, andou: false }),
      lado: () => ({ tipo: 'lado', id, lado: alca.lado, de: p, andou: false }),
      tam: () => ({ tipo: 'tam', id, de: p, andou: false }),
      ponto: () => ({ tipo: 'ponto', tabela, id, k: alca.k, de: p, para: [alca.x, alca.y], comecou: [alca.x, alca.y], andou: false }),
      novo: () => ({ tipo: 'ponto', tabela, id, k: alca.k, novo: true, de: p, para: [alca.x, alca.y], comecou: [alca.x, alca.y], andou: false }),
    }[alca.tipo]()
  }

  function move(pontos) {
    const p = pontos[pontos.length - 1]
    f.onde = p
    const { acao } = f
    if (!acao) return passarPor(p)
    if (acao.de && acao.de.x !== undefined && !acao.andou && emPixels(acao.de, p) > TREMIDA) acao.andou = true
    if (acao.tipo === 'traco') esticar(acao, pontos)
    else if (acao.tipo === 'ponto') acao.para = p.shift ? reto(acao.comecou, [p.x, p.y]) : [p.x, p.y]
    else if (acao.tipo === 'lado' && acao.andou) f.fantasma = comMotivo({ ...c.pega('casas', acao.id), ...casaPeloLado(c.pega('casas', acao.id), acao.lado, [p.x, p.y]) })
    else if (acao.tipo === 'tam' && acao.andou) acao.novo = tamanhoAte(c.pega('plantas', acao.id), p)
    else if (acao.tipo === 'girar') {
      const livre = Math.atan2(p.y - acao.meio[1], p.x - acao.meio[0]) - acao.de
      acao.giro = p.alt ? livre : Math.round(livre / PASSO_DO_GIRO) * PASSO_DO_GIRO
    } else if (acao.tipo === 'mover' && acao.andou) {
      if (!acao.ja) {
        app.selecionar([acao.alvo])
        acao.ja = true
      }
      f.fantasma = casaNaMao(p, acao)
    }
  }
  /** A planta até a mão dele: o raio dela segue o tamanho. */
  function tamanhoAte(r, p) {
    const tam = entre(comprimento(p.x - r.x, p.y - r.y) / (r.r / r.tam), ...TAMANHO_DA_PLANTA)
    return { tam: Math.round(tam * 20) / 20, r: Math.round((r.r / r.tam) * tam * 100) / 100 }
  }

  function passarPor(p) {
    f.fantasma = null
    f.perto = null
    if (app.jogadora) return
    const alca = !app.pedido && alcaEm(p)
    if (alca) {
      f.perto = { alca }
      return
    }
    const qual = forma()
    if (qual === 'quarteirao') olharQuarteirao(p)
    else f.quarteirao = null
    if (app.cat === 'predios' && !app.pedido) f.fantasma = predioNaMao(p)
    else if (!qual) f.perto = alvoEm(c, p.x, p.y, mapa.folga() * 0.6, { soCasas: app.pedido && app.pedido.tipo === 'morar' })
  }

  function sobe(p) {
    const { acao } = f
    if (!acao) return
    if (acao.tipo === 'traco') return acao.espera ? undefined : soltarTraco(acao, p)
    const { fantasma } = f
    f.acao = null
    f.fantasma = null
    if (acao.tipo === 'ponto') {
      app.clicou = acao.para
      return soltarPonto(acao)
    }
    if (acao.tipo === 'girar') return soltarGiro(acao)
    if (acao.tipo === 'lado') return fantasma ? void app.agir(g.mudarCasa(c, acao.id, { w: fantasma.w, d: fantasma.d, x: fantasma.x, y: fantasma.y }, 'Mudar o tamanho da casa')) : undefined
    if (acao.tipo === 'tam') return acao.novo ? void app.agir(t.mudarPlanta(c, acao.id, acao.novo, 'Mudar o tamanho')) : undefined
    if (acao.tipo === 'mover' && acao.andou) return soltarMovido(acao, p)
    if (acao.tipo === 'caixa' && acao.andou) {
      const caixa = [Math.min(acao.de.x, p.x), Math.min(acao.de.y, p.y), Math.max(acao.de.x, p.x), Math.max(acao.de.y, p.y)]
      const pegos = tudoNaCaixa(c, caixa)
      app.selecionar(p.shift ? [...app.sel, ...pegos.filter((s) => !app.escolhido(s.tabela, s.id))] : pegos)
      return
    }
    escolher(acao.alvo, p)
  }

  function escolher(alvo, { x, y, shift }) {
    app.clicou = [x, y]
    if (app.cat === 'gente' && alvo && alvo.tabela === 'casas' && app.op.gente.npc) {
      if (app.agir(porNpc(c, app.op.gente.npc, alvo.id))) app.dizer(`${c.pega('npcs', app.op.gente.npc).nome} mora aqui agora.`)
      app.op.gente.npc = 0
      app.mudou('barra')
      return app.selecionar([alvo])
    }
    if (!alvo) return shift ? undefined : app.selecionar([])
    if (shift) return app.selecionar(app.escolhido(alvo.tabela, alvo.id) ? app.sel.filter((s) => s.tabela !== alvo.tabela || s.id !== alvo.id) : [...app.sel, alvo])
    // O segundo clique no mesmo bairro entra no quarteirão; o clique nele de novo volta ao bairro inteiro.
    if (alvo.tabela === 'zonas' && app.bairro() === alvo.id && !(app.quarteirao && app.quarteirao.m.dentro(x, y)) && app.pegarQuarteirao([x, y])) return undefined
    return app.selecionar([alvo])
  }

  // -------------------------------------------------------------- o traço

  function comecarTraco(qual, p) {
    const { acao } = f
    if (qual === 'curva' || qual === 'poligono') {
      if (acao && acao.tipo === 'traco') acao.pontos.push(p.shift ? reto(acao.pontos[acao.pontos.length - 1], [p.x, p.y]) : [p.x, p.y])
      else f.acao = { tipo: 'traco', forma: qual, pontos: [[p.x, p.y]], de: p, espera: true }
      return
    }
    f.acao = { tipo: 'traco', forma: qual, pontos: [[p.x, p.y]], de: p, andou: false }
  }
  function esticar(acao, pontos) {
    const p = pontos[pontos.length - 1]
    const certo = (de) => (p.shift ? reto(de, [p.x, p.y]) : [p.x, p.y])
    if (acao.espera) acao.solto = certo(acao.pontos[acao.pontos.length - 1])
    else if (acao.forma === 'mao' && p.shift) acao.pontos = [acao.pontos[0], certo(acao.pontos[0])]
    else if (['mao', 'pincel', 'laco'].includes(acao.forma)) {
      for (const v of pontos) {
        const [ux, uy] = acao.pontos[acao.pontos.length - 1]
        if (comprimento(v.x - ux, v.y - uy) > 2.5 / escalaDaPagina()) acao.pontos.push([v.x, v.y])
      }
    } else acao.pontos = [acao.pontos[0], acao.forma === 'circulo' ? [p.x, p.y] : certo(acao.pontos[0])]
  }
  function soltarTraco(acao, p) {
    f.acao = null
    if (!acao.andou && cliqueEscolhe(acao.forma)) return escolher(alvoEm(c, p.x, p.y, mapa.folga() * 0.6), p)
    return concluir(acao.forma, acao.pontos)
  }
  function duplo(p) {
    if (f.acao && f.acao.espera) {
      // O segundo clique do par já pôs um ponto igual ao primeiro.
      const { pontos } = f.acao
      if (pontos.length > 2 && comprimento(pontos[pontos.length - 1][0] - pontos[pontos.length - 2][0], pontos[pontos.length - 1][1] - pontos[pontos.length - 2][1]) < TREMIDA / escalaDaPagina()) pontos.pop()
      return terminar()
    }
    return tirarOPonto(p)
  }
  function terminar() {
    if (!f.acao || !f.acao.espera) return false
    const { forma: qual, pontos } = f.acao
    f.acao = null
    concluir(qual, pontos)
    return true
  }
  /** Backspace no meio de um traço ponto a ponto. Devolve se havia traço. */
  function voltarUmPonto() {
    if (!f.acao || !f.acao.espera) return false
    if (f.acao.pontos.length > 1) f.acao.pontos.pop()
    else largar()
    return true
  }
  function concluir(qual, pontos) {
    const { cat } = app
    const valeu = traco.concluir(qual, pontos)
    f.quarteirao = null
    if (valeu && !app.op.fica[cat] && !mexendoNaBeira()) app.trocarCategoria('selecionar')
  }

  /** A mancha do traço de agora (pintando ou no ar), para mostrar o que ele pega antes de soltar. */
  function mancha() {
    const { acao } = f
    if (acao && acao.tipo === 'traco' && !DE_LINHA.includes(acao.forma) && acao.forma !== 'grade') return traco.manchaDe(acao.forma, acao.solto ? [...acao.pontos, acao.solto] : acao.pontos)
    const qual = forma()
    if (!acao && qual === 'pincel' && f.onde && !(f.perto && f.perto.alca)) return g.manchaDoTraco([[f.onde.x, f.onde.y]], traco.raioDoPincel())
    return !acao && qual === 'quarteirao' ? f.quarteirao : null
  }
  function olharQuarteirao(p) {
    if (f.quarteirao && f.quarteirao.versao === c.versao && f.quarteirao.dentro(p.x, p.y)) return
    const m = g.manchaDoQuarteirao(c, p.x, p.y)
    f.quarteirao = m && { ...m, versao: c.versao }
  }

  // -------------------------------------------------------------- casa na mão

  function predioNaMao(p) {
    const o = app.op.predios
    const [grupo, id] = o.peca.split(':')
    if (grupo === 'solta') return { solta: id, x: p.x, y: p.y, giro: o.giro }
    const { w, d } = PREDIOS.find((v) => v.id === id).casa
    const lugar = p.alt || o.girado ? { x: p.x, y: p.y, giro: o.giro } : g.encaixe(c, p.x, p.y, w, d, o.giro)
    return comMotivo({ ...lugar, w, d, q: 0 })
  }
  const comMotivo = (casa) => ({ ...casa, motivo: g.porQueNaoCabe(c, casa) })

  /** A casa que ele arrasta: perto de uma rua, encosta nela e vira de frente. */
  function casaNaMao(p, acao) {
    const [s] = app.sel
    if (app.sel.length !== 1 || s.tabela !== 'casas') return { dx: p.x - acao.de.x, dy: p.y - acao.de.y }
    const casa = c.pega('casas', s.id)
    if (casa.trancada) return { ...casa, motivo: 'a casa está trancada' }
    const [x, y] = [casa.x + p.x - acao.de.x, casa.y + p.y - acao.de.y]
    const lugar = p.alt ? { x, y, giro: casa.giro } : g.encaixe(c, x, y, casa.w, casa.d, casa.giro, ENCAIXA)
    return comMotivo({ ...casa, x: lugar.x, y: lugar.y, giro: lugar.giro })
  }

  function porNaMao(p) {
    const o = app.op.predios
    const fantasma = predioNaMao(p)
    const jeito = { estilo: app.op.estilo, cores: app.op.cores, ...(o.loja === null ? null : { loja: o.loja }) }
    const pos = fantasma.solta ? app.agir(t.porSolta(c, fantasma.solta, [p.x, p.y], o.giro), 'plantas') : app.agir(g.porPredio(c, o.peca.split(':')[1], fantasma, jeito), 'casas')
    if (pos) app.mudou('nasceu')
    f.fantasma = predioNaMao(p)
    if (pos && !app.op.fica.predios) app.trocarCategoria('selecionar')
  }

  /** R: gira o que está na mão ou o que está escolhido. */
  function girarNaMao(quanto) {
    if (app.cat === 'predios' && f.onde && !app.pedido) {
      const o = app.op.predios
      const de = f.fantasma ? f.fantasma.giro : o.giro
      Object.assign(o, { giro: (de + quanto) % VOLTA_INTEIRA, girado: true })
      f.fantasma = predioNaMao(f.onde)
      return
    }
    girarEscolhidas(quanto)
  }
  function girarEscolhidas(quanto) {
    const [s] = app.sel
    if (!s) return
    const r = c.pega(s.tabela, s.id)
    if (app.sel.length === 1 && s.tabela === 'casas') {
      if (app.agir(g.girarCasa(c, s.id, r.giro + quanto))) app.mudou('girou')
    } else if (app.sel.length === 1 && s.tabela === 'plantas') app.agir(t.mudarPlanta(c, s.id, { giro: r.giro + quanto }, 'Girar'))
    else {
      const caixa = caixaDaSelecao(c, app.sel)
      if (caixa) girarEmVolta([(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], quanto)
    }
  }
  function girarEmVolta(meio, giro) {
    if (app.sel.some((s) => s.tabela === 'zonas' && !c.bairros.has(s.id))) return app.dizer('Este bairro foi só pintado. Dê um contorno a ele para girar.', 'ruim')
    return encherOsMovidos(b.girarTudo(c, app.sel, meio, giro))
  }
  /** O bairro que mudou de lugar enche os lotes de novo na hora. */
  function encherOsMovidos(r) {
    if (app.agir(r) && app.sel.some((s) => s.tabela === 'zonas')) app.pressa = caixaDaSelecao(c, app.sel)
    app.mudou('sel')
  }

  function soltarMovido(acao, p) {
    const [s] = app.sel
    if (app.sel.length === 1 && s.tabela === 'casas') {
      const lugar = casaNaMao(p, acao)
      if (app.agir(g.moverCasa(c, s.id, { x: lugar.x, y: lugar.y, giro: lugar.giro }))) app.mudou('moveu')
      return app.mudou('sel')
    }
    return encherOsMovidos(b.moverTudo(c, app.sel, p.x - acao.de.x, p.y - acao.de.y))
  }
  function soltarGiro(acao) {
    if (!acao.giro) return
    if (acao.emGrupo) return void girarEmVolta(acao.meio, acao.giro)
    girarEscolhidas(acao.giro)
    app.mudou('sel')
  }

  // -------------------------------------------------------------- pontos

  function mexerNoPonto(tabela, r) {
    if (tabela === 'zonas') app.agirNoBairro(r, app.sel[0].id)
    else app.agir(r)
    app.mudou('sel')
    return r.ok
  }
  function soltarPonto({ tabela, id, k, novo, comecou, para, andou }) {
    const { move: mover, poe } = pontosDe(tabela)
    if (!andou) return novo ? void mexerNoPonto(tabela, poe(c, id, k, para)) : undefined
    const r = novo ? g.fazer(c, 'Puxar um ponto novo', null, () => {
      const posto = tabela === 'ruas' ? poe(c, id, k, comecou).valor : (poe(c, id, k, comecou), k)
      return mover(c, id, posto, para).valor
    }) : mover(c, id, k, para)
    if (mexerNoPonto(tabela, r)) app.mudou(`puxou-${tabela}`)
    return undefined
  }
  /** Dois cliques num ponto, ou o botão direito nele, tiram ele. Devolve se havia ponto ali. */
  function tirarOPonto(p) {
    const alca = !app.jogadora && !app.pedido && !f.acao && alcaEm(p)
    if (!alca || alca.tipo !== 'ponto') return false
    const [{ tabela, id }] = app.sel
    mexerNoPonto(tabela, pontosDe(tabela).tira(c, id, alca.k))
    return true
  }
  /** O botão direito parado: tira o ponto que estiver embaixo ou larga o que está na mão, como Esc. */
  function direito(p) {
    if (!tirarOPonto(p)) esc()
  }

  // -------------------------------------------------------------- pedidos da ficha

  function atender(p) {
    const { pedido } = app
    const acabar = () => {
      app.pedido = null
      app.mudou('pedido')
    }
    if (pedido.tipo === 'trecho') {
      if (!pedido.a) {
        pedido.a = [p.x, p.y]
        pedido.frase = 'Agora clique no fim do trecho.'
        return app.mudou('pedido')
      }
      acabar()
      return void app.agir(g.apagarTrecho(c, pedido.id, pedido.a, [p.x, p.y]))
    }
    if (pedido.tipo === 'colar') {
      const r = b.colarTudo(c, app.guardado, [p.x, p.y])
      if (app.agir(r)) app.ficarComOColado(r.valor)
      return p.shift ? undefined : acabar()
    }
    const alvo = alvoEm(c, p.x, p.y, mapa.folga(), { soCasas: pedido.tipo === 'morar' })
    if (pedido.tipo === 'dividir') {
      acabar()
      return void app.agir(g.dividirRua(c, pedido.id, [p.x, p.y]))
    }
    if (pedido.tipo === 'juntar') {
      if (!alvo || alvo.tabela !== 'ruas' || alvo.id === pedido.id) return app.dizer('Clique em cima da outra rua.', 'ruim')
      acabar()
      return void app.agir(g.juntarRuas(c, pedido.id, alvo.id), 'ruas')
    }
    if (pedido.tipo === 'morar') {
      if (!alvo) return app.dizer('Clique em cima de uma casa.', 'ruim')
      acabar()
      app.agir(porNpc(c, pedido.id, alvo.id))
      return app.selecionar([alvo])
    }
    return undefined
  }

  // -------------------------------------------------------------- largar

  function largar() {
    Object.assign(f, { acao: null, fantasma: null, quarteirao: null, perto: null })
  }
  /** Esc larga uma coisa de cada vez: o traço, o pedido, o pincel do bairro, a seleção e, por fim, a ferramenta. */
  function esc() {
    if (f.acao) return largar()
    if (app.pedido) {
      app.pedido = null
      return app.mudou('pedido')
    }
    if (app.largarBairro()) return app.mudou('barra', 'sel')
    if (app.op.gente.npc && app.cat === 'gente') {
      app.op.gente.npc = 0
      return app.mudou('barra')
    }
    if (app.quarteirao) return app.selecionar(app.sel)
    if (app.sel.length) return app.selecionar([])
    if (app.cat !== 'selecionar') app.trocarCategoria('selecionar')
    return undefined
  }

  return Object.assign(f, { ligar: (m) => { mapa = m }, desce, move, sobe, duplo, direito, saiu: () => { f.onde = null; f.perto = null; f.fantasma = null; f.quarteirao = null }, largar, esc, terminar, voltarUmPonto, cursor, girarNaMao, mancha, mexendoNaBeira, ocupada: () => Boolean(f.acao), alcas })
}
