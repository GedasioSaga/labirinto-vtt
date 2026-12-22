/**
 * ASSOALHO EMPENADO (22/12/2026): o piso de madeira da casa velha. Tábua comprida que afina e engrossa no caminho e acaba
 * em bico, fresta que abre e fecha, lasca pontuda com a madeira nova aparecendo, nó, racha e prego.
 *
 * COMO LÊ A 25% DE ZOOM: riscas compridas de larguras diferentes, nenhuma reta. É o que separa este assoalho das tábuas com
 * frestas e do assoalho claro, que são régua ao lado de régua.
 *
 * AS TÁBUAS SAEM DAS COSTURAS, e não o contrário: em cada coluna do ladrilho há uma fila de costuras, de cima para baixo, e
 * a tábua é o que fica entre duas. Onde duas costuras se encontram a tábua acaba em bico, e as vizinhas ocupam o lugar dela.
 * Assim nunca sobra buraco nem tábua por cima de tábua, e o veio acompanha a forma: ele é lido de costura a costura.
 */
import { hash, passoSuave, rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { BLOCO, CASAS, chaoVelho, daTabela, daTabelaMacia, fio, formaDaPeca, LADO, limitar, LUZ_X, LUZ_Y, MACIO, PERFIS, porPlaca, POR_CASA, primeiroTexel, puxar, tabelaDeRuido, TEXEL, ultimoTexel, volta, type Bloco, type CorDoChao, type Lado, type Peca, type Placa } from './_pisosGastos'

type Sorte = () => number

interface Madeira {
  readonly tons: readonly Rgb[]
  /** A fresta aberta, a fresta fechada e a madeira nova que a lasca mostra. */
  readonly funda: Rgb
  readonly junta: Rgb
  readonly nova: Rgb
  readonly prego: Rgb
}

interface Versao {
  readonly semente: number
  readonly madeira: Madeira
  /** As tábuas do remendo, pregadas por cima do piso velho. */
  readonly remendo?: readonly Rgb[]
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()
const vezes = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f]

/** Um ruído ao longo do ladrilho, de -1 a 1, com `marcas` por volta; cada `linha` tem o seu. */
function onda(x: number, marcas: number, linha: number, semente: number): number {
  const t = (((x / CASAS) % 1) + 1) % 1 * marcas
  const i = Math.floor(t)
  const f = t - i
  const a = hash(i % marcas, linha, semente)
  return (a + (hash((i + 1) % marcas, linha, semente) - a) * f * f * (3 - 2 * f)) * 2 - 1
}

/** Onde uma tábua acaba e a seguinte começa. */
interface Emenda {
  readonly x: number
  /** Metade do comprimento da emenda, em casas. */
  readonly meia: number
  /** Em viés (uma acaba em cima da outra) ou em bico dos dois lados (as vizinhas fecham a fileira). */
  readonly bico: boolean
  /** Viés: se ele desce. */
  readonly desce: boolean
  /** Bico: em que altura da fileira fica cada uma das duas pontas, de 0 a 1. Desencontradas: na mesma altura viram um X. */
  readonly pontas: readonly [number, number]
}

const FILEIRAS = 25

function emendar(sorte: Sorte): Emenda[][] {
  const fileiras: Emenda[][] = []
  const bate = (a: Emenda, b: Emenda): boolean => {
    const d = Math.abs(a.x - b.x) % CASAS
    return Math.min(d, CASAS - d) < a.meia + b.meia + 0.12
  }
  for (let r = 0; r < FILEIRAS; r += 1) {
    const vizinhas = [...(fileiras[r - 1] ?? []), ...(r === FILEIRAS - 1 ? fileiras[0] : [])]
    const minhas: Emenda[] = []
    const quantas = sorte() < 0.4 ? 3 : 2
    for (let vez = 0; minhas.length < quantas && vez < 60; vez += 1) {
      const bico = sorte() < 0.36
      const alta = entre(sorte, 0.08, 0.3)
      const baixa = entre(sorte, 0.7, 0.92)
      const nova: Emenda = { x: sorte() * CASAS, meia: bico ? entre(sorte, 0.85, 1.35) : entre(sorte, 0.32, 0.65), bico, desce: sorte() < 0.5, pontas: sorte() < 0.5 ? [alta, baixa] : [baixa, alta] }
      const perto = minhas.some((e) => Math.min(Math.abs(e.x - nova.x), CASAS - Math.abs(e.x - nova.x)) < 1.9)
      if (!perto && !vizinhas.some((e) => bate(e, nova))) minhas.push(nova)
    }
    fileiras.push(minhas.sort((a, b) => a.x - b.x))
  }
  return fileiras
}

interface Tabua {
  readonly tom: Rgb
  /** De onde ela lê o veio. */
  readonly deX: number
  readonly deY: number
  /** Quanto a de cima da tábua clareia mais que a de baixo. */
  readonly bojo: number
  readonly largura: number
}

/** Quantas costuras cabem numa coluna, com a folga das emendas em viés. */
const MAXIMO = FILEIRAS + 12

/** As costuras de cada coluna, de cima para baixo: a altura, meia fresta, quem está mais alto e a tábua que vem embaixo. */
interface Costuras {
  readonly quantas: Uint8Array
  readonly y: Float32Array
  readonly meia: Float32Array
  readonly degrau: Float32Array
  readonly tabua: Int16Array
  readonly tabuas: readonly Tabua[]
  readonly emendas: readonly (readonly Emenda[])[]
}

const APERTADA = 0.0031
/** Quanto da volta falta de `a` até `b`, de -4 a 4 casas. */
const ate = (a: number, b: number): number => {
  const d = b - a
  return d - Math.round(d / CASAS) * CASAS
}

function costurar(v: Versao): Costuras {
  const sorte = sorteador(v.semente)
  const larguras = Array.from({ length: FILEIRAS }, () => entre(sorte, 0.17, 0.4))
  const soma = larguras.reduce((a, b) => a + b, 0)
  const topos: number[] = []
  larguras.reduce((y, l) => {
    topos.push(y)
    return y + (l * CASAS) / soma
  }, 0.05)
  const emendas = emendar(sorte)
  const tabuas: Tabua[] = []
  // As tábuas de cada fileira, na ordem das emendas: a que vem depois da emenda k é a tábua k.
  const daFileira = emendas.map((minhas, r) => {
    const primeira = tabuas.length
    for (let k = 0; k < Math.max(1, minhas.length); k += 1) {
      const tom = v.madeira.tons[Math.floor(sorte() * v.madeira.tons.length)]
      tabuas.push({ tom: vezes(tom, entre(sorte, 0.95, 1.05)), deX: sorte() * 256, deY: sorte() * 256, bojo: entre(sorte, -0.02, 0.06), largura: (larguras[r] * CASAS) / soma })
    }
    return primeira
  })
  const s = v.semente
  const c: Costuras = { quantas: new Uint8Array(LADO), y: new Float32Array(LADO * MAXIMO), meia: new Float32Array(LADO * MAXIMO), degrau: new Float32Array(LADO * MAXIMO), tabua: new Int16Array(LADO * MAXIMO), tabuas, emendas }
  const reta = new Float64Array(FILEIRAS + 1)
  const desce = new Float64Array(FILEIRAS + 1)
  const fecha = new Float64Array(FILEIRAS + 1)
  const abre = new Float64Array(FILEIRAS + 1)
  for (let x = 0; x < LADO; x += 1) {
    const X = (x + 0.5) * TEXEL
    for (let r = 0; r < FILEIRAS; r += 1) {
      reta[r] = topos[r] + onda(X, 5, r, s + 1) * 0.042 + onda(X, 14, r, s + 2) * 0.014
      abre[r] = 0.021 * passoSuave(0.32, 0.88, onda(X, 9, r, s + 3))
    }
    reta[FILEIRAS] = reta[0] + CASAS
    desce.fill(0)
    fecha.fill(1)
    // Cada bico fecha a fileira dele e puxa as duas costuras para o ponto em que as pontas ficam.
    emendas.forEach((minhas, r) => {
      const largura = reta[r + 1] - reta[r]
      for (const e of minhas) {
        if (!e.bico) continue
        const anda = ate(e.x, X)
        const longe = Math.abs(anda)
        if (longe >= e.meia) continue
        const miolo = 0.16
        const t = limitar((longe - miolo) / (e.meia - miolo), 0, 1)
        const m = 1 - (1 - t) ** 1.5
        const altura = e.pontas[0] + (e.pontas[1] - e.pontas[0]) * passoSuave(-0.55, 0.55, anda)
        fecha[r] = m
        desce[r] += altura * largura * (1 - m)
        desce[(r + 1) % FILEIRAS] -= (1 - altura) * largura * (1 - m)
        const ponta = 0.01 * Math.exp(-(((longe - miolo) / 0.24) ** 2))
        abre[r] = Math.max(abre[r], ponta)
        abre[(r + 1) % FILEIRAS] = Math.max(abre[(r + 1) % FILEIRAS], ponta)
      }
    })
    let n = 0
    const por = (y: number, meia: number, degrau: number, tabua: number): void => {
      const i = x * MAXIMO + n
      c.y[i] = y
      c.meia[i] = meia
      c.degrau[i] = degrau
      c.tabua[i] = tabua
      n += 1
    }
    for (let r = 0; r < FILEIRAS; r += 1) {
      if (fecha[r] < 0.02) continue
      const minhas = emendas[r]
      const topo = reta[r] + desce[r]
      const base = r === FILEIRAS - 1 ? reta[0] + desce[0] + CASAS : reta[r + 1] + desce[r + 1]
      // A tábua daqui é a da última emenda que ficou para trás.
      let k = minhas.length - 1
      while (k > 0 && minhas[k].x > X) k -= 1
      if (minhas.length > 0 && minhas[0].x > X) k = minhas.length - 1
      const vies = minhas.findIndex((e) => !e.bico && Math.abs(ate(e.x, X)) < e.meia)
      const degrau = onda(X, 6, r, s + 4)
      // Perto do bico as duas costuras viram uma: a fresta de cima chega nele já do tamanho da de baixo.
      const abreEmbaixo = abre[(r + 1) % FILEIRAS]
      const meia = APERTADA + abre[r] + (Math.max(abre[r], abreEmbaixo) - abre[r]) * (1 - fecha[r])
      if (vies < 0) {
        por(topo, meia, degrau, daFileira[r] + Math.max(0, k))
        continue
      }
      const e = minhas[vies]
      const t = ate(e.x, X) / e.meia / 2 + 0.5
      const nova = daFileira[r] + vies
      const velha = daFileira[r] + ((vies + minhas.length - 1) % minhas.length)
      const corta = t + 0.07 * Math.sin(t * Math.PI * 2)
      const desceu = e.desce ? corta : 1 - corta
      // O viés nasce de uma costura e morre na outra: nas pontas ele é igual a elas, senão o encontro vira um corte reto.
      const comCima = passoSuave(0.3, 0, desceu)
      const comBaixo = passoSuave(0.7, 1, desceu)
      const propria = APERTADA + 0.013 * passoSuave(-0.6, 0.6, onda(X, 11, r, s + 5))
      const meiaDoVies = propria + (meia - propria) * comCima + (APERTADA + abreEmbaixo - propria) * comBaixo
      por(topo, meia, degrau, e.desce ? nova : velha)
      por(topo + (base - topo) * desceu, meiaDoVies, -degrau + degrau * 2 * comCima, e.desce ? velha : nova)
    }
    c.quantas[x] = n
  }
  return c
}

/** O veio: as faixas largas e o risco fino, prontos numa tabela que cada tábua lê do seu lugar. */
let veios: { readonly largo: Float32Array; readonly fino: Float32Array } | null = null
const osVeios = (): NonNullable<typeof veios> => (veios ??= { largo: tabelaDeRuido(3, 14, 4201), fino: tabelaDeRuido(3, 58, 4202) })

/** A luz do veio num ponto da tábua: `a` ao longo e `t` de través, em texels. */
function luzDoVeio(largo: Float32Array, fino: Float32Array, a: number, t: number): number {
  const faixa = daTabela(largo, a * 0.5, t)
  const risco = daTabelaMacia(fino, a, t + faixa * 14)
  return faixa * 0.14 + risco * 0.012 - Math.max(0, risco - 0.21) * 0.95
}

function pintarTabuas(c: Costuras, m: Madeira, semente: number, { tela }: Bloco, x0: number, y0: number): void {
  const { largo, fino } = osVeios()
  for (let bx = 0; bx < BLOCO; bx += 1) {
    const x = x0 + bx
    const comeco = x * MAXIMO
    const n = c.quantas[x]
    const primeira = c.y[comeco]
    let Y = (y0 + 0.5) * TEXEL
    if (Y < primeira) Y += CASAS
    let i = n - 1
    while (i > 0 && c.y[comeco + i] > Y) i -= 1
    const longa = onda((x + 0.5) * TEXEL, 4, 0, semente + 6)
    for (let by = 0; by < BLOCO; by += 1, Y += TEXEL) {
      if (Y >= primeira + CASAS) {
        Y -= CASAS
        i = 0
      }
      while (i < n - 1 && c.y[comeco + i + 1] <= Y) i += 1
      const cima = comeco + i
      const baixo = i === n - 1 ? comeco : cima + 1
      const topo = c.y[cima]
      const base = i === n - 1 ? primeira + CASAS : c.y[baixo]
      const tabua = c.tabuas[c.tabua[cima]]
      const e = (Y - topo) / (base - topo)
      const doTopo = Y - topo - c.meia[cima]
      const daBase = base - c.meia[baixo] - Y
      const cobre = limitar((doTopo < daBase ? doTopo : daBase) / MACIO + 0.5, 0, 1)
      const o = (by * BLOCO + bx) * 3
      // A fresta: fechada é só a madeira mais escura; aberta, o vão fundo.
      const fresta = passoSuave(0.006, 0.017, doTopo < daBase ? c.meia[cima] : c.meia[baixo])
      let r = m.junta[0] + (m.funda[0] - m.junta[0]) * fresta
      let g = m.junta[1] + (m.funda[1] - m.junta[1]) * fresta
      let b = m.junta[2] + (m.funda[2] - m.junta[2]) * fresta
      if (cobre > 0) {
        // O veio meio reto, meio apertado pela forma da tábua: junta no bico sem virar leque.
        const t = ((Y - (topo + base) / 2) * 0.5 + (e - 0.5) * tabua.largura * 0.5) * POR_CASA
        let luz = 1 + luzDoVeio(largo, fino, x + tabua.deX, t + tabua.deY) + tabua.bojo * (1 - 2 * e) + longa * 0.012
        // A beira de cima pega luz, ou fica na sombra da vizinha que levantou; a de baixo escurece.
        const alta = passoSuave(-0.25, 0.4, c.degrau[cima])
        const abertaEmbaixo = passoSuave(0.004, 0.017, c.meia[baixo])
        luz += 0.045 * (1 - alta) * passoSuave(0.03, 0.004, doTopo) - 0.12 * alta * passoSuave(0.055, 0, doTopo) - (0.035 + 0.06 * abertaEmbaixo) * passoSuave(0.05, 0, daBase)
        r += (tabua.tom[0] * luz - r) * cobre
        g += (tabua.tom[1] * luz - g) * cobre
        b += (tabua.tom[2] * luz - b) * cobre
      }
      tela[o] = r
      tela[o + 1] = g
      tela[o + 2] = b
    }
  }
}

/** Um lugar em cima de uma tábua: as duas costuras dali e para onde elas correm. */
interface Lugar {
  readonly x: number
  readonly topo: number
  readonly base: number
  readonly inclina: number
  readonly meia: number
  readonly tabua: number
}

function lugarEm(c: Costuras, x: number, i: number): Lugar {
  const coluna = ((Math.floor(x * POR_CASA) % LADO) + LADO) % LADO
  const n = c.quantas[coluna]
  const k = i % n
  const y = (col: number, q: number): number => (q >= c.quantas[col] ? c.y[col * MAXIMO] + CASAS : c.y[col * MAXIMO + q])
  const topo = y(coluna, k)
  const base = y(coluna, k + 1)
  const outra = (coluna + 10) % LADO
  const inclina = c.quantas[outra] === n ? (y(outra, k) + y(outra, k + 1) - topo - base) / 2 / (10 * TEXEL) : 0
  return { x, topo, base, inclina: limitar(inclina, -0.3, 0.3), meia: c.meia[coluna * MAXIMO + k], tabua: c.tabua[coluna * MAXIMO + k] }
}

const LISO = { curva: 0, dobra: 0, altura: 0, forca: 0, sombra: [0, 0, 0] as Rgb }

/** A lasca que sai da fresta aberta e corre pelo veio, com o risco de madeira nova do lado de baixo. */
function lascas(c: Costuras, m: Madeira, sorte: Sorte): Peca[] {
  const pecas: Peca[] = []
  for (let vez = 0, postas = 0; postas < 50 && vez < 4000; vez += 1) {
    const l = lugarEm(c, sorte() * CASAS, Math.floor(sorte() * MAXIMO))
    if (l.meia < 0.013 || l.base - l.topo < 0.13) continue
    postas += 1
    const comprimento = entre(sorte, 0.22, 0.6)
    const paraTras = sorte() < 0.5
    const desvio = entre(sorte, 0.06, 0.15)
    const rumo = paraTras ? Math.PI + Math.atan(l.inclina) - desvio : Math.atan(l.inclina) + desvio
    const meiaLargura = entre(sorte, 0.011, 0.019)
    const y = l.topo + l.meia * 0.6
    const nova = vezes(m.nova, entre(sorte, 0.95, 1.03))
    pecas.push(
      fio({ ...LISO, x: l.x + 0.004, y: y + 0.013, rumo, comprimento: comprimento * 0.94, meiaLargura: meiaLargura * 0.95, perfil: PERFIS.farpa, pe: nova, ponta: nova, alfa: 0.55 }),
      fio({ ...LISO, x: l.x, y, rumo, comprimento, meiaLargura, perfil: PERFIS.farpa, pe: m.funda, ponta: m.junta, alfa: 0.95 }),
    )
  }
  return pecas
}

/** A racha comprida no meio da tábua. */
function rachas(c: Costuras, m: Madeira, sorte: Sorte): Peca[] {
  const pecas: Peca[] = []
  for (let vez = 0, postas = 0; postas < 20 && vez < 2000; vez += 1) {
    const l = lugarEm(c, sorte() * CASAS, Math.floor(sorte() * MAXIMO))
    const largura = l.base - l.topo
    if (largura < 0.19) continue
    postas += 1
    const y = l.topo + largura * entre(sorte, 0.28, 0.72)
    const rumo = Math.atan(l.inclina) + entre(sorte, -0.02, 0.02)
    const comprimento = entre(sorte, 0.5, 1.3)
    const comum = { ...LISO, rumo, comprimento, curva: entre(sorte, -0.02, 0.02), perfil: PERFIS.risco }
    const meiaLargura = entre(sorte, 0.0055, 0.0085)
    const tom = c.tabuas[l.tabua].tom
    pecas.push(fio({ ...comum, x: l.x, y: y + 0.01, meiaLargura, pe: vezes(tom, 1.1), ponta: vezes(tom, 1.1), alfa: 0.4 }), fio({ ...comum, x: l.x, y, meiaLargura, pe: m.junta, ponta: m.junta, alfa: 0.7 }))
  }
  return pecas
}

/** Escurece o que já está pintado, sem trocar a cor da tábua. */
function escurecer(x: number, y: number, inclina: number, meioComprido: number, meioLargo: number, quanto: (a: number, e: number) => number): Peca {
  const co = Math.cos(Math.atan(inclina))
  const si = Math.sin(Math.atan(inclina))
  const h = meioLargo + Math.abs(si) * meioComprido
  return {
    x,
    y,
    w: meioComprido,
    h,
    pintar: ({ tela }, ox, oy) => {
      const y1 = ultimoTexel(h, oy)
      const x1 = ultimoTexel(meioComprido, ox)
      for (let ty = primeiroTexel(-h, oy); ty <= y1; ty += 1) {
        for (let tx = primeiroTexel(-meioComprido, ox); tx <= x1; tx += 1) {
          const dx = ox + tx * TEXEL
          const dy = oy + ty * TEXEL
          const k = quanto(dx * co + dy * si, -dx * si + dy * co)
          if (k === 0) continue
          const i = (ty * BLOCO + tx) * 3
          tela[i] *= 1 - k * 0.92
          tela[i + 1] *= 1 - k
          tela[i + 2] *= 1 - k * 1.04
        }
      }
    },
  }
}

/** O nó: o miolo oval e o veio que abre em volta dele, em gomos cada vez mais fracos. */
function nos(c: Costuras, sorte: Sorte): Peca[] {
  const pecas: Peca[] = []
  for (let vez = 0; pecas.length < 24 && vez < 2000; vez += 1) {
    const l = lugarEm(c, sorte() * CASAS, Math.floor(sorte() * MAXIMO))
    const largura = l.base - l.topo
    if (largura < 0.2) continue
    const y = l.topo + largura * entre(sorte, 0.4, 0.6)
    const comprido = entre(sorte, 0.2, 0.34)
    const largo = Math.min(largura * 0.42, entre(sorte, 0.07, 0.1))
    const [oa, oe] = [entre(sorte, 0.04, 0.068), entre(sorte, 0.017, 0.026)]
    const torto = entre(sorte, -0.35, 0.35)
    pecas.push(
      escurecer(l.x, y, l.inclina, comprido, largo, (a, e) => {
        const miolo = Math.hypot(a / oa, (e - a * torto * 0.3) / oe)
        if (miolo < 1.3) return 0.27 * passoSuave(1.3, 0.9, miolo) - 0.09 * passoSuave(0.8, 0.2, Math.hypot(a / oa + 0.25, e / oe + 0.3))
        // Os gomos são tortos: mais apertados de um lado, como o veio que desvia do galho.
        const gomo = Math.abs(e) / (largo * (e * torto > 0 ? 0.75 : 1)) + ((a + e * torto) / comprido) ** 2
        if (gomo >= 1) return 0
        const linha = Math.abs(((gomo * 2.7) % 1) - 0.5) * 2
        return 0.17 * (1 - gomo) * passoSuave(0.45, 1, linha)
      }),
    )
  }
  return pecas
}

/** A cabeça de um prego. */
function prego(x: number, y: number, m: Madeira, sorte: Sorte): Peca {
  const raio = entre(sorte, 0.0165, 0.02)
  const w = raio + 0.025
  return {
    x,
    y,
    w,
    h: w,
    pintar: ({ tela }, ox, oy) => {
      const y1 = ultimoTexel(w, oy)
      const x1 = ultimoTexel(w, ox)
      for (let ty = primeiroTexel(-w, oy); ty <= y1; ty += 1) {
        for (let tx = primeiroTexel(-w, ox); tx <= x1; tx += 1) {
          const dx = ox + tx * TEXEL
          const dy = oy + ty * TEXEL
          const i = (ty * BLOCO + tx) * 3
          puxar(tela, i, m.funda[0], m.funda[1], m.funda[2], 0.45 * passoSuave(raio * 1.5, raio * 0.7, Math.hypot(dx - 0.006, dy - 0.007)))
          const luz = 1 + ((dx * LUZ_X + dy * LUZ_Y) / raio) * 0.28
          puxar(tela, i, m.prego[0] * luz, m.prego[1] * luz, m.prego[2] * luz, limitar((raio - Math.hypot(dx, dy)) / MACIO + 0.5, 0, 1))
        }
      }
    },
  }
}

/** A mancha que a ferrugem do prego puxa pelo veio. */
const mancha = (x: number, y: number, inclina: number): Peca => escurecer(x, y, inclina, 0.14, 0.022, (a, e) => 0.13 * Math.max(0, 1 - (a / 0.14) ** 2 - (e / 0.022) ** 2))

/** Uma ou duas cabeças de prego perto de cada ponta, onde a tábua já tem largura. */
function pregos(c: Costuras, m: Madeira, sorte: Sorte): Peca[] {
  const pecas: Peca[] = []
  c.emendas.forEach((minhas, fileira) => {
    for (const e of minhas) {
      for (const lado of [-1, 1]) {
        if (sorte() < 0.3) continue
        // Anda da ponta para dentro até a tábua ter largura para o prego.
        const x = e.x + lado * (e.meia * entre(sorte, 0.75, 1) + 0.05)
        const i = indiceDaFileira(c, ((Math.floor(x * POR_CASA) % LADO) + LADO) % LADO, fileira, lado)
        if (i < 0) continue
        const l = lugarEm(c, x, i)
        const largura = l.base - l.topo
        if (largura < 0.1) continue
        for (const f of largura > 0.2 && sorte() < 0.6 ? [0.28, 0.72] : [0.5]) {
          const y = l.topo + largura * f + entre(sorte, -0.012, 0.012)
          pecas.push(mancha(x + 0.04, y + 0.004, l.inclina), prego(x + entre(sorte, -0.02, 0.02), y, m, sorte))
        }
      }
    }
  })
  return pecas
}

/** Em que lugar da coluna está a tábua que acaba na emenda da fileira: pelo dono das tábuas, que são postas em ordem. */
function indiceDaFileira(c: Costuras, coluna: number, fileira: number, lado: number): number {
  let primeira = 0
  for (let r = 0; r < fileira; r += 1) primeira += Math.max(1, c.emendas[r].length)
  const ultima = primeira + Math.max(1, c.emendas[fileira].length) - 1
  const achadas: number[] = []
  for (let i = 0; i < c.quantas[coluna]; i += 1) {
    const t = c.tabua[coluna * MAXIMO + i]
    if (t >= primeira && t <= ultima) achadas.push(i)
  }
  return achadas.length === 0 ? -1 : lado < 0 ? achadas[0] : achadas[achadas.length - 1]
}

/** Uma tábua do remendo: serrada reta, com a sua cor e o seu veio. */
interface Solta extends Placa {
  readonly tom: Rgb
  readonly rumo: number
  readonly largura: number
  readonly deX: number
  readonly deY: number
}

const ALTURA_DO_REMENDO = 0.022

function pintarSolta(p: Solta, m: Madeira): Peca {
  const { largo, fino } = osVeios()
  const olha = p.lados.map((l) => l[0] * LUZ_X + l[1] * LUZ_Y)
  const co = Math.cos(p.rumo)
  const si = Math.sin(p.rumo)
  const paraALuz = (-si * LUZ_X + co * LUZ_Y) * 0.05 / (p.largura / 2)
  return porPlaca(p, 0.05, ALTURA_DO_REMENDO, (tela, q, dx, dy, s1, _s2, k1, _k2, cai) => {
    const a = (dx * co + dy * si) * POR_CASA
    const e = -dx * si + dy * co
    // A beira comprida anda torta; a serrada, quase nada.
    const torto = daTabela(largo, a * 0.5 + p.deX, p.deY + e * 40) * (k1 < 2 ? 0.026 : 0.01)
    const d = s1 + torto
    const cobre = limitar(0.5 - d / MACIO, 0, 1)
    const i = q * 3
    if (cobre < 1) puxar(tela, i, m.funda[0], m.funda[1], m.funda[2], 0.55 * passoSuave(0.026, -0.016, cai + torto))
    if (cobre <= 0) return
    const lado = olha[k1]
    const luz = 1 + luzDoVeio(largo, fino, a + p.deX, e * POR_CASA + p.deY) + paraALuz * e + (lado > 0 ? 0.06 * lado * passoSuave(0.022, 0.006, -d) : 0.13 * lado * passoSuave(0.045, 0, -d))
    puxar(tela, i, p.tom[0] * luz, p.tom[1] * luz, p.tom[2] * luz, cobre)
  })
}

/** Os retalhos, dos grandes para os pequenos: quantas tábuas, de que comprimento, quanto entortam e quantos o ladrilho tenta ter. */
const RETALHOS = [
  { tabuas: [3, 4], comprimento: [1.8, 2.7], torto: 0.05, quantos: 6 },
  { tabuas: [2, 3], comprimento: [1.3, 2], torto: 0.07, quantos: 7 },
  { tabuas: [1, 1], comprimento: [0.9, 1.7], torto: 0.4, quantos: 7 },
] as const

/**
 * O remendo: retalhos de tábua cortada, pregados por cima do piso velho. Cada retalho é de uma madeira só, com as pontas
 * desencontradas: colorido e aparado na mesma linha, de longe ele vira fileira de livro na estante.
 */
function remendos(tons: readonly Rgb[], m: Madeira, sorte: Sorte): Peca[] {
  const postos: { x: number; y: number; w: number; h: number }[] = []
  const soltas: Solta[] = []
  const pontas: Peca[] = []
  const pregar = (x: number, y: number, a: number, e: number, rumo: number): void => {
    pontas.push(prego(x + a * Math.cos(rumo) - e * Math.sin(rumo), y + a * Math.sin(rumo) + e * Math.cos(rumo), m, sorte))
  }
  const serrar = (x: number, y: number, comprimento: number, largura: number, rumo: number, tom: Rgb): void => {
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const [cima, baixo] = [entre(sorte, -0.05, 0.05), entre(sorte, -0.05, 0.05)]
    const virar = (nx: number, ny: number, longe: number): Lado => [nx * co - ny * si, nx * si + ny * co, longe]
    // Os dois compridos primeiro: a pintura sabe qual é a beira torta e qual é a serrada.
    const lados = [virar(0, -1, largura / 2), virar(0, 1, largura / 2), virar(-Math.cos(cima), Math.sin(cima), comprimento / 2), virar(Math.cos(baixo), Math.sin(baixo), comprimento / 2)]
    soltas.push({ x, y, raio: Math.hypot(comprimento, largura) / 2 + 0.03, lados, tom, rumo, largura, deX: sorte() * 256, deY: sorte() * 256 })
    for (const ponta of [-1, 1]) for (const e of largura > 0.21 ? [-0.24, 0.24] : [0]) if (sorte() < 0.72) pregar(x, y, ponta * (comprimento / 2 - entre(sorte, 0.06, 0.09)), e * largura, rumo)
  }
  for (const { tabuas, comprimento, torto, quantos } of RETALHOS) {
    for (let vez = 0, feitos = 0; feitos < quantos && vez < 400; vez += 1) {
      const larguras = Array.from({ length: tabuas[0] + Math.floor(sorte() * (tabuas[1] - tabuas[0] + 1)) }, () => entre(sorte, 0.17, 0.31))
      const longo = entre(sorte, comprimento[0], comprimento[1])
      const grosso = larguras.reduce((soma, l) => soma + l, 0)
      const emPe = sorte() < 0.4
      const rumo = (emPe ? Math.PI / 2 : 0) + entre(sorte, -torto, torto)
      const [co, si] = [Math.abs(Math.cos(rumo)), Math.abs(Math.sin(rumo))]
      const novo = { x: sorte() * CASAS, y: sorte() * CASAS, w: (longo * co + grosso * si) / 2, h: (longo * si + grosso * co) / 2 }
      if (postos.some((p) => Math.abs(volta(p.x - novo.x)) < p.w + novo.w + 0.12 && Math.abs(volta(p.y - novo.y)) < p.h + novo.h + 0.12)) continue
      postos.push(novo)
      feitos += 1
      // O último tom, o mais vivo, só entra em tábua avulsa: um retalho inteiro dele voltaria no mapa a cada 8 casas.
      const base = Math.floor(sorte() * (tons.length - 1))
      let anda = -grosso / 2
      for (const l of larguras) {
        const e = anda + l / 2
        anda += l
        const tom = vezes(tons[sorte() < 0.8 ? base : Math.floor(sorte() * tons.length)], entre(sorte, 0.94, 1.05))
        const sobra = entre(sorte, -0.13, 0.13)
        serrar(novo.x - e * Math.sin(rumo) + sobra * Math.cos(rumo), novo.y + e * Math.cos(rumo) + sobra * Math.sin(rumo), longo + entre(sorte, -0.18, 0.06), l - 0.012, rumo + entre(sorte, -0.012, 0.012), tom)
      }
    }
  }
  return [...soltas.map((p) => pintarSolta(p, m)), ...pontas]
}

function empenado(v: Versao): CorDoChao {
  let costuras: Costuras | null = null
  return chaoVelho({
    semente: v.semente,
    grao: 0.018,
    fundo: (bloco, x0, y0) => {
      costuras ??= costurar(v)
      pintarTabuas(costuras, v.madeira, v.semente, bloco, x0, y0)
    },
    pecas: () => {
      costuras ??= costurar(v)
      const sorte = sorteador(v.semente + 9)
      const velhas = [...nos(costuras, sorte), ...rachas(costuras, v.madeira, sorte), ...lascas(costuras, v.madeira, sorte), ...pregos(costuras, v.madeira, sorte)]
      return v.remendo === undefined ? velhas : [...velhas, ...remendos(v.remendo, v.madeira, sorte)]
    },
  })
}

const MEL: Madeira = { tons: ['#b9895f', '#b18057', '#c2956b', '#aa7a52', '#b78d66'].map(rgb), funda: rgb('#664632'), junta: rgb('#9a6f4e'), nova: rgb('#d3ab7f'), prego: rgb('#7b6453') }
const VERMELHA: Madeira = { tons: ['#946350', '#89594a', '#9e6c58', '#916151', '#7f5e57'].map(rgb), funda: rgb('#4a2d24'), junta: rgb('#704436'), nova: rgb('#b88468'), prego: rgb('#66514b') }
const BEGE: Madeira = { tons: ['#a39478', '#9a8b70', '#ad9f83', '#978971', '#a59880'].map(rgb), funda: rgb('#5f5340'), junta: rgb('#8a7c62'), nova: rgb('#c0b192'), prego: rgb('#746b60') }

const DEITADO: Versao = { semente: 10811, madeira: MEL, vida: { tom: [6, 3, -3], luz: 0.02, moita: [-6, -5, -4], broto: [4, 3, 2], meio: rgb('#b3875f'), ralo: 0.9 } }
const EM_PE: Versao = { ...DEITADO, semente: 11141, vida: { ...DEITADO.vida, meio: rgb('#af815a') } }

const REMENDADO: Versao = {
  ...DEITADO,
  semente: 15051,
  madeira: { ...MEL, tons: ['#ab8059', '#a4795a', '#b38b65', '#a07656', '#96705c'].map(rgb) },
  // Perto da cor do piso: o remendo se vê pela beira, pela sombra e pelo prego. Muito mais claro, ele vira xadrez de longe.
  remendo: ['#b68e64', '#a78e70', '#997f66', '#b69872', '#ad875f', '#a06c50'].map(rgb),
  vida: { ...DEITADO.vida, meio: rgb('#a37d5d') },
}

const forma = (id: string, nome: string, cor: CorDoChao, v: Versao): ReturnType<typeof formaDaPeca> => formaDaPeca('assoalho-empenado', 'Assoalho empenado', id, nome, cor, v.vida)
/** As tábuas no outro sentido. A luz fica de cima à esquerda: a troca dos eixos a espelha na diagonal em que ela já está. */
const virado = (cor: CorDoChao): CorDoChao => (a, b) => cor(b, a)

const AVERMELHADO: Versao = { ...DEITADO, semente: 12221, madeira: VERMELHA, vida: { ...DEITADO.vida, meio: rgb('#8b5e4f') } }
const SUJO: Versao = { ...DEITADO, semente: 11631, madeira: BEGE, vida: { ...DEITADO.vida, meio: rgb('#9a8c73') } }

export const textura = forma('assoalho-empenado', 'Mel', empenado(DEITADO), DEITADO)
export const avermelhado = forma('assoalho-empenado-avermelhado', 'Avermelhado', empenado(AVERMELHADO), AVERMELHADO)
export const bege = forma('assoalho-empenado-bege', 'Bege sujo', empenado(SUJO), SUJO)
export const emPe = forma('assoalho-empenado-em-pe', 'Em pé', virado(empenado(EM_PE)), EM_PE)
export const remendado = forma('assoalho-empenado-remendado', 'Remendado', empenado(REMENDADO), REMENDADO)
