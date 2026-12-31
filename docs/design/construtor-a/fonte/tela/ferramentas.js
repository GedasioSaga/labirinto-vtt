/**
 * AS FERRAMENTAS: o que cada gesto do mouse faz com o que está na mão. Uma forma (à mão, reta, círculo, pincel…) vira um
 * traço, e o traço vira rua, zona, água ou árvore. O que acabou de nascer fica selecionado, com os pontos à mostra.
 */
import { comprimento } from '../../../cidades/fonte/contas.js'
import * as g from '../gestos.js'
import * as t from '../terreno.js'
import { porNpc } from '../gente.js'
import { circulo } from '../indice.js'
import { PREDIOS, ZONAS, tipoDeRua } from '../catalogo.js'
import { DE_LINHA } from './app.js'
import { alcaDeGirar, alcasDe, alvoEm, caixaDaSelecao, tudoNaCaixa } from './selecao.js'

/** Andar menos que isto na tela é clique, em pixels. */
const TREMIDA = 5
/** Alcance de uma alça, em pixels. */
const DEDO = 11
const VOLTA_INTEIRA = Math.PI * 2
/** Girar encaixa de 15 em 15 graus; com Alt, livre. */
const PASSO_DO_GIRO = Math.PI / 12
/** A casa que ele arrasta gruda na rua a esta distância. */
const ENCAIXA = 7
const SOLTAS = new Set(['casas', 'plantas'])

export function criarFerramentas(app) {
  const { c } = app
  const f = { traco: null, acao: null, onde: null, perto: null, fantasma: null, quarteirao: null }
  let mapa = null
  app.ouvir('largar', largar)

  function escalaDaPagina() {
    return mapa.vista.escala / mapa.dpr()
  }
  const emPixels = (a, b) => comprimento(a.x - b.x, a.y - b.y) * escalaDaPagina()

  // -------------------------------------------------------------- o que está na mão

  /** A forma de agora, ou `null` quando o clique é de escolher. */
  function forma() {
    if (app.pedido || app.jogadora) return null
    const { op, cat } = app
    if (cat === 'ruas') return op.ruas.forma
    if (cat === 'zonas') return op.zonas.forma
    if (cat === 'agua') return op.agua.forma[op.agua.peca]
    if (cat === 'verde') return op.verde.forma
    return null
  }
  const raioDoPincel = () => (app.cat === 'zonas' ? app.op.zonas.raio : app.cat === 'verde' ? app.op.verde.raio : app.op.agua.raio[app.op.agua.peca] || 6)
  /** A linha à mão, a reta e o pincel são de arrastar; um clique parado com elas só escolhe. */
  const cliqueEscolhe = (qual) => ['mao', 'reta', 'laco', 'retangulo', 'circulo', 'grade'].includes(qual)

  function cursor() {
    if (app.jogadora) return 'andar'
    if (f.acao) return f.acao.tipo === 'traco' ? 'cruz' : 'pegando'
    if (f.perto && f.perto.alca) return 'pegar'
    if (app.pedido) return 'cruz'
    if (forma()) return 'cruz'
    if (app.cat === 'predios') return 'nada'
    return f.perto ? 'dedo' : 'seta'
  }

  // -------------------------------------------------------------- mouse

  function desce(p) {
    f.onde = p
    if (app.jogadora) return app.jogadora.clicar(p)
    if (app.pedido) return atender(p)
    const alca = alcaEm(p)
    if (alca) return pegarAlca(alca, p)
    const qual = forma()
    if (qual) return comecarTraco(qual, p)
    if (app.cat === 'predios') return porNaMao(p)
    const alvo = alvoEm(c, p.x, p.y, mapa.folga() * 0.6)
    const ja = alvo && app.escolhido(alvo.tabela, alvo.id)
    // Rua, muralha e água só andam depois de escolhidas: ninguém arrasta um rio sem querer.
    const leva = alvo && !p.shift && (ja || SOLTAS.has(alvo.tabela)) && alvo.tabela !== 'zonas'
    f.acao = { tipo: leva ? 'mover' : 'caixa', de: p, alvo, ja, andou: false }
  }

  function alcaEm(p) {
    const giro = alcaDeGirar(c, app.sel, 1 / escalaDaPagina())
    if (giro && emPixels(giro, p) < DEDO + 2) return { ...giro, gira: true }
    let melhor = null
    for (const a of alcasDe(c, app.sel)) {
      // Com a rua na mão, a ponta serve para continuar outra rua dali; puxar a ponta é com "Selecionar".
      if (a.ponta && app.cat === 'ruas' && forma()) continue
      const d = emPixels(a, p) + (a.novo ? 3 : 0)
      if (d < DEDO && (!melhor || d < melhor.d)) melhor = { ...a, d }
    }
    return melhor
  }

  function pegarAlca(alca, p) {
    if (alca.gira) {
      f.acao = { tipo: 'girar', meio: alca.meio, base: alca.base, de: Math.atan2(p.y - alca.meio[1], p.x - alca.meio[0]), giro: 0, varios: app.sel.length > 1 }
      return
    }
    const [{ tabela, id }] = app.sel
    f.acao = { tipo: 'ponto', tabela, id, k: alca.k, novo: alca.novo, de: p, para: [alca.x, alca.y], andou: false }
  }

  function move(pontos) {
    const p = pontos[pontos.length - 1]
    f.onde = p
    const { acao } = f
    if (!acao) return passarPor(p)
    if (acao.de && acao.de.x !== undefined && !acao.andou && emPixels(acao.de, p) > TREMIDA) acao.andou = true
    if (acao.tipo === 'traco') esticar(acao, pontos)
    else if (acao.tipo === 'ponto') acao.para = [p.x, p.y]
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
    f.acao = null
    f.fantasma = null
    if (acao.tipo === 'ponto') return soltarPonto(acao)
    if (acao.tipo === 'girar') return soltarGiro(acao)
    if (acao.tipo === 'mover' && acao.andou) return soltarMovido(acao, p)
    if (acao.tipo === 'caixa' && acao.andou) {
      const caixa = [Math.min(acao.de.x, p.x), Math.min(acao.de.y, p.y), Math.max(acao.de.x, p.x), Math.max(acao.de.y, p.y)]
      const pegos = tudoNaCaixa(c, caixa)
      app.selecionar(p.shift ? [...app.sel, ...pegos.filter((s) => !app.escolhido(s.tabela, s.id))] : pegos)
      return
    }
    escolher(acao.alvo, p.shift)
  }

  function escolher(alvo, junta) {
    if (app.cat === 'gente' && alvo && alvo.tabela === 'casas' && app.op.gente.npc) {
      if (app.agir(porNpc(c, app.op.gente.npc, alvo.id))) app.dizer(`${c.pega('npcs', app.op.gente.npc).nome} mora aqui agora.`)
      app.op.gente.npc = 0
      app.mudou('barra')
      return app.selecionar([alvo])
    }
    if (!alvo) return junta ? undefined : app.selecionar([])
    if (!junta) return app.selecionar([alvo])
    app.selecionar(app.escolhido(alvo.tabela, alvo.id) ? app.sel.filter((s) => s.tabela !== alvo.tabela || s.id !== alvo.id) : [...app.sel, alvo])
  }

  // -------------------------------------------------------------- o traço

  function comecarTraco(qual, p) {
    const { acao } = f
    if (qual === 'curva' || qual === 'poligono') {
      if (acao && acao.tipo === 'traco') acao.pontos.push([p.x, p.y])
      else f.acao = { tipo: 'traco', forma: qual, pontos: [[p.x, p.y]], de: p, espera: true }
      return
    }
    f.acao = { tipo: 'traco', forma: qual, pontos: [[p.x, p.y]], de: p, andou: false }
  }
  function esticar(acao, pontos) {
    const p = pontos[pontos.length - 1]
    if (acao.espera) {
      acao.solto = [p.x, p.y]
      return
    }
    if (acao.forma === 'mao' || acao.forma === 'pincel' || acao.forma === 'laco') {
      for (const v of pontos) {
        const [ux, uy] = acao.pontos[acao.pontos.length - 1]
        if (comprimento(v.x - ux, v.y - uy) > 2.5 / escalaDaPagina()) acao.pontos.push([v.x, v.y])
      }
    } else acao.pontos = [acao.pontos[0], [p.x, p.y]]
  }
  function soltarTraco(acao, p) {
    f.acao = null
    if (!acao.andou && cliqueEscolhe(acao.forma)) return escolher(alvoEm(c, p.x, p.y, mapa.folga() * 0.6), p.shift)
    concluir(acao.forma, acao.pontos)
  }
  function duplo(p) {
    if (f.acao && f.acao.espera) {
      // O segundo clique do par já pôs um ponto igual ao primeiro.
      const { pontos } = f.acao
      if (pontos.length > 2 && comprimento(pontos[pontos.length - 1][0] - pontos[pontos.length - 2][0], pontos[pontos.length - 1][1] - pontos[pontos.length - 2][1]) < TREMIDA / escalaDaPagina()) pontos.pop()
      return terminar()
    }
    const alca = !app.jogadora && !app.pedido && alcaEm(p)
    if (alca && !alca.novo && !alca.gira) tirarOPonto(alca.k)
    return undefined
  }
  function terminar() {
    if (!f.acao || !f.acao.espera) return false
    const { forma: qual, pontos } = f.acao
    f.acao = null
    concluir(qual, pontos)
    return true
  }

  /** O contorno, a linha ou a roda que o traço desenhou. */
  function contornoDe(qual, pontos) {
    const [a] = pontos
    const b = pontos[pontos.length - 1]
    if (qual === 'retangulo') return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]
    if (qual === 'circulo') return circulo(a[0], a[1], Math.max(1, comprimento(b[0] - a[0], b[1] - a[1])), 16)
    return pontos
  }
  /** A mancha do traço de agora (pintando ou no ar), para mostrar o que ele pega antes de soltar. */
  function mancha() {
    const { acao } = f
    if (acao && acao.tipo === 'traco' && !DE_LINHA.includes(acao.forma) && acao.forma !== 'grade') return manchaDe(acao.forma, acao.solto ? [...acao.pontos, acao.solto] : acao.pontos)
    const qual = forma()
    if (!acao && qual === 'pincel' && f.onde) return g.manchaDoTraco([[f.onde.x, f.onde.y]], raioDoPincel())
    return !acao && qual === 'quarteirao' ? f.quarteirao : null
  }
  function manchaDe(qual, pontos) {
    if (qual === 'pincel') return { ...g.manchaDoTraco(pontos, raioDoPincel()), linha: pontos, raio: raioDoPincel() }
    if (qual === 'quarteirao') return g.manchaDoQuarteirao(c, ...pontos[0])
    const p = contornoDe(qual, pontos)
    return p.length > 2 ? { ...g.manchaDoContorno(p), contorno: p } : null
  }
  function olharQuarteirao(p) {
    if (f.quarteirao && f.quarteirao.versao === c.versao && f.quarteirao.dentro(p.x, p.y)) return
    const m = g.manchaDoQuarteirao(c, p.x, p.y)
    f.quarteirao = m && { ...m, versao: c.versao }
  }

  function concluir(qual, pontos) {
    if (app.cat === 'ruas') fazerRua(qual, pontos)
    else if (app.cat === 'agua') fazerAgua(qual, pontos)
    else {
      const m = manchaDe(qual, pontos)
      if (!m) app.dizer(qual === 'quarteirao' ? 'Aqui é rua ou água. Clique dentro de um quarteirão.' : 'Ficou pequeno demais. Faça uma forma maior.', 'ruim')
      else if (app.cat === 'zonas') fazerZona(m)
      else fazerVerde(m)
    }
    f.quarteirao = null
  }

  function fazerRua(qual, pontos) {
    const o = app.op.ruas
    const jeito = { tipo: o.tipo, largura: o.largura || tipoDeRua(o.tipo).largura, reta: qual === 'reta' || qual === 'grade', mao: qual === 'mao', travessia: o.travessia, nascem: o.nascem ? app.jeito(o.nascem) : null, lados: o.lados }
    const [a] = pontos
    const b = pontos[pontos.length - 1]
    if (qual === 'grade') app.agir(g.porRuas(c, g.linhasDaGrade(a, b, o.quarteirao), jeito))
    else app.agir(g.porRua(c, qual === 'circulo' ? g.anelDaRua(a, comprimento(b[0] - a[0], b[1] - a[1])) : pontos, jeito), 'ruas')
  }

  function fazerZona(m) {
    const o = app.op.zonas
    const daArea = m.quarteirao ? { quarteirao: m.quarteirao } : m.linha ? { linha: m.linha, raio: m.raio } : { contorno: m.contorno }
    if (o.modo === 'refazer') {
      if (app.agir(g.refazerPedaco(c, m))) app.dizer('Refeito com outra semente. O que você mexeu à mão ficou.')
      return
    }
    if (o.modo === 'tirar') {
      // A borracha tira o que houver embaixo: zona de casa, praça ou plantação.
      const r = g.apagarZona(c, m)
      const s = m.linha ? t.comerArea(c, m.linha, m.raio) : { ok: false }
      return void app.agir(r.ok ? r : s.ok ? s : r)
    }
    if (ZONAS[o.tipo].chao && m.aberto) return void app.dizer('As ruas não fecham este quarteirão. Use o pincel ou um contorno.', 'ruim')
    if (ZONAS[o.tipo].chao) return void app.agir(t.porArea(c, o.tipo, daArea), 'areas')
    const r = g.pintarZona(c, m, { ...app.jeito(o.tipo), zona: o.zona })
    if (app.agir(r, 'zonas') && r.mudou.some((v) => v.tabela === 'casas' && v.antes)) app.mudou('trocouZona')
  }

  function fazerAgua(qual, pontos) {
    const o = app.op.agua
    const { peca, beira } = o
    const contorno = qual === 'pincel' ? null : contornoDe(qual, pontos)
    if (peca === 'rio') app.agir(t.porAgua(c, 'rio', pontos, { raio: o.raio.rio, beira, mao: qual === 'mao' }), 'aguas')
    else if (['lago', 'mar', 'terra'].includes(peca)) app.agir(t.porAgua(c, peca, contorno || (pontos.length > 1 ? pontos : [pontos[0], [pontos[0][0] + 0.5, pontos[0][1]]]), { raio: contorno ? 0 : o.raio[peca], beira, mao: qual === 'pincel' || qual === 'laco' }), 'aguas')
    else if (peca === 'muro') app.agir(t.porMuro(c, contorno, { largura: o.largura.muro, fechada: !DE_LINHA.includes(qual) }), 'muros')
    else app.agir(t.porObra(c, peca, pontos, { largura: o.largura[peca] }), 'obras')
  }

  function fazerVerde(m) {
    const o = app.op.verde
    const r = o.tirar ? t.arrancar(c, m, o.todas ? null : new Set([o.grupo])) : t.plantar(c, o.grupo, m, o.quanto)
    if (app.agir(r)) app.mudou(o.tirar ? 'arrancou' : 'plantou')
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
    if (fantasma.solta) return void app.agir(t.porSolta(c, fantasma.solta, [p.x, p.y], o.giro), 'plantas')
    const id = o.peca.split(':')[1]
    if (app.agir(g.porPredio(c, id, fantasma, app.op), 'casas')) app.mudou('nasceu')
    f.fantasma = predioNaMao(p)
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
      if (caixa) app.agir(g.girarVarios(c, app.sel, [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], quanto))
    }
  }

  function soltarMovido(acao, p) {
    const [dx, dy] = [p.x - acao.de.x, p.y - acao.de.y]
    const [s] = app.sel
    if (app.sel.length === 1 && s.tabela === 'casas') {
      const lugar = casaNaMao(p, acao)
      if (app.agir(g.moverCasa(c, s.id, { x: lugar.x, y: lugar.y, giro: lugar.giro }))) app.mudou('moveu')
    } else app.agir(g.moverVarios(c, app.sel, dx, dy))
    app.mudou('sel')
  }
  function soltarGiro(acao) {
    if (!acao.giro) return
    if (acao.varios) app.agir(g.girarVarios(c, app.sel, acao.meio, acao.giro))
    else girarEscolhidas(acao.giro)
    app.mudou('sel')
  }

  // -------------------------------------------------------------- pontos

  function soltarPonto({ tabela, id, k, novo, de, para, andou }) {
    if (!andou) return novo ? porOPonto(tabela, id, k, para) : undefined
    let r
    if (tabela === 'ruas') r = novo ? g.fazer(c, 'Puxar a rua', null, () => g.moverPontoDaRua(c, id, g.porPontoNaRua(c, id, [de.x, de.y]).valor, para).valor) : g.moverPontoDaRua(c, id, k, para)
    else r = novo ? t.porPonto(c, tabela, id, k, para) : t.moverPonto(c, tabela, id, k, para)
    if (app.agir(r)) app.mudou(`puxou-${tabela}`, 'sel')
    return undefined
  }
  function porOPonto(tabela, id, k, para) {
    app.agir(tabela === 'ruas' ? g.porPontoNaRua(c, id, para) : t.porPonto(c, tabela, id, k, para))
    app.mudou('sel')
  }
  function tirarOPonto(k) {
    const [{ tabela, id }] = app.sel
    app.agir(tabela === 'ruas' ? g.tirarPontoDaRua(c, id, k) : t.tirarPonto(c, tabela, id, k))
    app.mudou('sel')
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
      if (app.agir(g.colar(c, app.guardado, [p.x, p.y]))) app.selecionar(c.mesa.feitos[c.mesa.feitos.length - 1].mudou.filter((m) => !m.antes && m.depois && m.tabela !== 'zonas').map(({ tabela, id }) => ({ tabela, id })))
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
  /** Esc larga uma coisa de cada vez: o traço, o pedido, a seleção e, por fim, a ferramenta. */
  function esc() {
    if (f.acao) return largar()
    if (app.pedido) {
      app.pedido = null
      return app.mudou('pedido')
    }
    if (app.op.gente.npc && app.cat === 'gente') {
      app.op.gente.npc = 0
      return app.mudou('barra')
    }
    if (app.sel.length) return app.selecionar([])
    if (app.cat !== 'selecionar') app.trocarCategoria('selecionar')
    return undefined
  }

  return Object.assign(f, { ligar: (m) => { mapa = m }, desce, move, sobe, duplo, saiu: () => { f.onde = null; f.perto = null; f.fantasma = null; f.quarteirao = null }, largar, esc, terminar, cursor, girarNaMao, mancha, ocupada: () => Boolean(f.acao), alcas: () => (app.jogadora ? [] : alcasDe(c, app.sel)), alcaDeGirar: () => (app.jogadora ? null : alcaDeGirar(c, app.sel, 1 / escalaDaPagina())) })
}
