/** AS VISTAS: a cor de cada casa ou rua por cima do mapa, os lotes à espera, e o nome dos bairros. Só se refaz quando a câmera ou a cidade muda. */
import { entre, sorte } from '../../../cidades/fonte/contas.js'
import { cantosDaCasa } from '../cidade.js'
import { VISTAS, ZONAS } from '../catalogo.js'
import { fichaDaGente } from '../gente.js'

const TONS = 14
/** Casa com esta gente está cheia. */
const CHEIA = 14
/** Quantas viagens numa rua contam como rua cheia. */
const RUA_CHEIA = 26

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** A cor da rampa em `t` de 0 a 1. */
export function daRampa(rampa, t) {
  const u = entre(t, 0, 1) * (rampa.length - 1)
  const i = Math.min(rampa.length - 2, Math.floor(u))
  const [a, b] = [rgb(rampa[i]), rgb(rampa[i + 1])]
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * (u - i))).join(' ')})`
}

/** O valor de uma casa numa vista, de 0 a 1. É o que a cor mostra e o que a ficha escreve. */
export function valorDaCasa(app, casa, qual) {
  if (qual === 'moradores') return app.moradores(casa).length / CHEIA
  const zona = app.c.pega('zonas', casa.zona)
  const ficha = zona && zona.tipo === casa.uso ? fichaDaGente(zona) : ZONAS[casa.uso].gente
  return entre(ficha[qual] + (sorte(casa.semente, qual.length) - 0.5) * 0.18, 0, 1)
}

export function criarCamada({ app, ctx, passeio }) {
  const { c } = app
  let nomes = { versao: -1, lista: [] }

  function desenhar(vista, px, janela) {
    const { canvas } = ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (app.jogadora) return
    const noMapa = () => ctx.setTransform(vista.escala, 0, 0, vista.escala, -vista.x * vista.escala, -vista.y * vista.escala)
    const comZonas = app.cat === 'zonas' || app.mostra.zonas
    if (app.vistaCor) {
      ctx.fillStyle = 'rgba(20, 15, 10, 0.5)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      noMapa()
      if (app.vistaCor === 'movimento') asRuas(px)
      else asCasas(janela)
    } else {
      noMapa()
      if (comZonas) asZonas(janela, px)
      else osLotes(janela, px)
    }
    if (comZonas || app.mostra.nomes) osNomes(vista, px)
  }

  const juntar = (caixotes, chave, P) => {
    let o = caixotes.get(chave)
    if (!o) caixotes.set(chave, o = new Path2D())
    P.forEach(([x, y], k) => (k ? o.lineTo(x, y) : o.moveTo(x, y)))
    o.closePath()
  }

  function asCasas(janela) {
    const qual = app.vistaCor
    const { rampa, categorias } = VISTAS[qual]
    const caixotes = new Map()
    for (const { casa } of c.casas.perto(janela)) juntar(caixotes, categorias ? casa.uso : Math.round(entre(valorDaCasa(app, casa, qual), 0, 1) * TONS), cantosDaCasa(casa))
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.75)'
    ctx.lineWidth = 0.22
    for (const [chave, forma] of caixotes) {
      ctx.fillStyle = categorias ? ZONAS[chave].cor : daRampa(rampa, chave / TONS)
      ctx.fill(forma)
      ctx.stroke(forma)
    }
  }

  function asRuas(px) {
    ctx.lineCap = 'round'
    for (const { a, b, r, vezes } of passeio.calor()) {
      ctx.beginPath()
      ctx.moveTo(...a)
      ctx.lineTo(...b)
      ctx.strokeStyle = daRampa(VISTAS.movimento.rampa, Math.sqrt(vezes / RUA_CHEIA))
      ctx.lineWidth = Math.max(r * 1.7, 3 * px)
      ctx.stroke()
    }
  }

  function asZonas(janela, px) {
    const [cheias, vazias] = [new Map(), new Map()]
    for (const { P, casa } of c.casas.perto(janela)) juntar(cheias, casa.uso, P)
    for (const l of c.lotesDaCaixa(janela)) if (l.zona > 0) juntar(vazias, c.pega('zonas', l.zona).tipo, l.P)
    ctx.globalAlpha = 0.5
    for (const [tipo, forma] of cheias) {
      ctx.fillStyle = ZONAS[tipo].cor
      ctx.fill(forma)
    }
    ctx.globalAlpha = 0.34
    for (const [tipo, forma] of vazias) {
      ctx.fillStyle = ZONAS[tipo].cor
      ctx.fill(forma)
    }
    ctx.globalAlpha = 1
    tracejar(vazias, px)
    osLivres(janela, px)
  }
  function osLotes(janela, px) {
    const vazias = new Map()
    for (const l of c.lotesDaCaixa(janela)) if (l.zona > 0) juntar(vazias, c.pega('zonas', l.zona).tipo, l.P)
    tracejar(vazias, px)
    if (app.cat === 'ruas') osLivres(janela, px)
  }
  function tracejar(formas, px) {
    ctx.setLineDash([5 * px, 4 * px])
    ctx.lineWidth = 1.5 * px
    for (const [tipo, forma] of formas) {
      ctx.strokeStyle = ZONAS[tipo].cor
      ctx.stroke(forma)
    }
    ctx.setLineDash([])
  }
  /** Beira de rua sem zona: é ali que dá para pintar. */
  function osLivres(janela, px) {
    const livres = new Path2D()
    for (const l of c.lotesDaCaixa(janela)) if (!(l.zona > 0)) l.P.forEach(([x, y], k) => (k ? livres.lineTo(x, y) : livres.moveTo(x, y)))
    ctx.fillStyle = 'rgba(255, 243, 218, 0.16)'
    ctx.fill(livres)
    ctx.lineWidth = px
  }

  function osNomes(vista, px) {
    if (nomes.versao !== c.versao) nomes = { versao: c.versao, lista: ondeFicam() }
    ctx.textAlign = 'center'
    for (const { x, y, nome, cor } of nomes.lista) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(px, px)
      ctx.font = "600 16px 'Sitka Banner', 'Sitka Display', Sitka, Constantia, Georgia, serif"
      ctx.lineWidth = 5
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(20, 14, 8, 0.88)'
      ctx.strokeText(nome, 0, 0)
      ctx.fillStyle = cor
      ctx.fillText(nome, 0, 0)
      ctx.restore()
    }
  }
  /** O nome fica em cima da casa mais do meio do bairro, não no meio de uma curva vazia. */
  function ondeFicam() {
    const porZona = new Map()
    for (const casa of c.mesa.t.casas.values()) {
      if (!porZona.has(casa.zona)) porZona.set(casa.zona, [])
      porZona.get(casa.zona).push(casa)
    }
    return [...porZona].filter(([, casas]) => casas.length > 2).map(([id, casas]) => {
      const z = c.pega('zonas', id)
      const [mx, my] = ['x', 'y'].map((e) => casas.reduce((s, o) => s + o[e], 0) / casas.length)
      const casa = casas.reduce((m, o) => (Math.hypot(o.x - mx, o.y - my) < Math.hypot(m.x - mx, m.y - my) ? o : m))
      return { x: casa.x, y: casa.y, nome: z.nome, cor: '#fff3da' }
    })
  }

  return { desenhar }
}
