/**
 * LAJEDO DE ROCHA (23/12/2026): o chão de rocha viva, em placas tortas de meia a quatro casas, cada uma de um tom só, com a
 * fenda funda entre elas: caverna, praia de pedra, alto de morro. O chão de lascas é todo miúdo, e a rocha de caverna, toda
 * em degrau.
 *
 * COMO LÊ A 25% DE ZOOM: placas grandes de pedra, uma mais clara e outra mais escura, com a fenda desenhando a rocha.
 *
 * O LADRILHO TEM 16 CASAS, e não 8: a placa de quatro casas voltaria a cada oito, em fila. São 64 texels por casa, que é o
 * que o chão mostra na grade comum.
 *
 * NÃO É LAJE ASSENTADA. O que separa a rocha viva da laje de jardim é a fenda: cada racha tem a sua largura, do fio à greta,
 * e leva essa largura por todas as placas que corta. Com a fenda igual em volta de todas, o olho via argamassa.
 */
import { fbm, hash, rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { ladosDe, partir, type Caco, type Ponto } from './_chaoDeCaverna'
import { entre, noRuido, olhar, porLuz, porMistura, riscar, ruidos, type Risco, type Sorte } from './_pisosDePedra'
import { BLOCO, CASAS as UNIDADES, chaoVelho, formaDaPeca, LADO, limitar, puxar, type ChaoVelho, type CorDoChao } from './_pisosGastos'

/** Lado do ladrilho em casas. A rocha partida mede num ladrilho de 8 unidades: cada uma são duas casas. */
const CASAS = 16
const POR_UNIDADE = CASAS / UNIDADES
const POR_CASA = LADO / CASAS
const TEXEL = 1 / POR_CASA
const MACIO = TEXEL * 1.35
const volta = (d: number): number => d - Math.round(d / CASAS) * CASAS

/** Uma reta na placa: para onde olha, a que distância do meio passa e quanto pesa. */
interface Corte {
  readonly nx: number
  readonly ny: number
  readonly longe: number
  readonly forca: number
}

interface Placa {
  readonly x: number
  readonly y: number
  /** Os lados: para onde cada um olha, a que distância do meio está e quantas vezes a fenda dele é a do lugar. */
  readonly nx: Float64Array
  readonly ny: Float64Array
  readonly longe: Float64Array
  readonly abre: Float64Array
  /** Os primeiros lados são divisa com uma vizinha; os que sobram são quina quebrada, e ali o buraco não é de ninguém. */
  readonly divisas: number
  readonly cor: Rgb
  readonly tom: number
  readonly pendeX: number
  readonly pendeY: number
  /** O rumo das pinceladas e de onde ela lê o ruído. */
  readonly co: number
  readonly si: number
  readonly deX: number
  readonly deY: number
  /** O redondo das quinas. */
  readonly canto: number
  readonly fio: number
  /** O degrau: dali em diante a placa perdeu uma folha e desce um tom. */
  readonly degrau: Corte | null
  readonly racha: Corte | null
}

interface Rocha {
  readonly semente: number
  readonly tons: readonly Rgb[]
  readonly clara: Rgb
  readonly escura: Rgb
  /** Quanto o tom de uma placa se afasta do das vizinhas. */
  readonly contraste: number
  /** A fenda rasa e a funda, e a parede dela que olha para a luz. */
  readonly rasa: Rgb
  readonly funda: Rgb
  readonly parede: Rgb
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

/** Um ruído de 0 a 1 no ladrilho, em (u, v) de 0 a 1, com a rampa entre `de` e `ate`. */
const rampa = (u: number, v: number, porLado: number, semente: number, de: number, ate: number): number => {
  const t = limitar((fbm(u, v, porLado, 2, semente) - de) / (ate - de), 0, 1)
  return t * t * (3 - 2 * t)
}

const naVolta = (d: number): number => d - Math.round(d / UNIDADES) * UNIDADES

/** As vizinhas de cada pedaço: quem está um passo para fora do meio e das pontas de cada lado dele. */
function vizinhas(cacos: readonly Caco[]): readonly (readonly number[])[] {
  const lados = cacos.map((c) => ladosDe(c.contorno, 0))
  const deQuem = (x: number, y: number): number =>
    cacos.findIndex((c, i) => {
      const [dx, dy] = [naVolta(x - c.x), naVolta(y - c.y)]
      return Math.abs(dx) <= c.raio && Math.abs(dy) <= c.raio && lados[i].every(([nx, ny, longe]) => nx * dx + ny * dy <= longe)
    })
  return cacos.map((c, i) => {
    const achadas = new Set<number>()
    c.contorno.forEach((a, k) => {
      const b = c.contorno[(k + 1) % c.contorno.length]
      const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [nx, ny] = [(b[1] - a[1]) / comprimento, -(b[0] - a[0]) / comprimento]
      for (const t of [0.15, 0.5, 0.85]) achadas.add(deQuem(c.x + a[0] + (b[0] - a[0]) * t + nx * 0.02, c.y + a[1] + (b[1] - a[1]) * t + ny * 0.02))
    })
    return [...achadas].filter((j) => j >= 0 && j !== i)
  })
}

/** Os degraus de tom que uma placa pode ter. */
const DEGRAUS = [-0.34, -0.17, 0, 0.16, 0.3] as const

/** Um tom para cada placa, o mais longe possível do das vizinhas: as grandes escolhem primeiro. */
function tingir(cacos: readonly Caco[], sorte: Sorte): readonly number[] {
  const perto = vizinhas(cacos)
  const tons: (number | undefined)[] = cacos.map(() => undefined)
  const fila = cacos.map((_, i) => i).sort((a, b) => cacos[b].area - cacos[a].area)
  for (const i of fila) {
    const notas = DEGRAUS.map((d) => Math.min(0.5, ...perto[i].flatMap((j) => (tons[j] === undefined ? [] : [Math.abs((tons[j] ?? 0) - d)]))) + sorte() * 0.16 - Math.abs(d) * 0.25)
    tons[i] = DEGRAUS[notas.indexOf(Math.max(...notas))]
  }
  return tons.map((t) => (t ?? 0) + entre(sorte, -0.04, 0.04))
}

/**
 * Quantas vezes a fenda do lugar esta racha abre: umas mal se veem, poucas são greta. As placas dos dois lados têm de chegar
 * ao mesmo número sem conversar, e o que elas têm em comum é o rumo da reta.
 */
function abertura(nx: number, ny: number, semente: number): number {
  const rumo = Math.round((((Math.atan2(ny, nx) / Math.PI) % 1) + 1) * 10000) % 10000
  const [qual, quanto] = [hash(rumo, 1, semente), hash(rumo, 2, semente)]
  if (qual < 0.36) return 0.25 + quanto * 0.3
  return qual < 0.84 ? 0.7 + quanto * 0.7 : 1.7 + quanto * 0.9
}

/** As quinas que se quebraram: um lado novo atravessado na ponta. */
function quebradas(contorno: readonly Ponto[], sorte: Sorte): readonly Corte[] {
  return contorno.flatMap((p): Corte[] => {
    if (sorte() > 0.22) return []
    const longe = Math.hypot(p[0], p[1])
    const rumo = Math.atan2(p[1], p[0]) + entre(sorte, -0.5, 0.5)
    const [nx, ny] = [Math.cos(rumo), Math.sin(rumo)]
    return [{ nx, ny, longe: nx * p[0] + ny * p[1] - Math.min(longe * 0.3, entre(sorte, 0.1, 0.24)), forca: 0 }]
  })
}

/** De cada cem placas grandes, quantas têm racha e quantas têm degrau. */
const RACHADAS = 24
const COM_DEGRAU = 40
/** Quantos texels de ruído cabem numa casa da placa. */
const RISCAS = 96

function assentar(r: Rocha): readonly Placa[] {
  const { cacos } = partir(r.semente, 2.3, 6, (x, y) => 0.6 + 0.6 * rampa(x / UNIDADES, y / UNIDADES, 5, r.semente + 3, -0.25, 0.3))
  const sorte = sorteador(r.semente + 1)
  const tons = tingir(cacos, sorte)
  return cacos.map((c, i): Placa => {
    const contorno = c.contorno.map(([x, y]): Ponto => [x * POR_UNIDADE, y * POR_UNIDADE])
    const divisas = ladosDe(contorno, 0).map(([nx, ny, longe]): Corte => ({ nx, ny, longe, forca: abertura(nx, ny, r.semente) }))
    const lados = [...divisas, ...quebradas(contorno, sorte)]
    const lado = Math.sqrt(c.area) * POR_UNIDADE
    const rumo = sorte() * Math.PI
    const corte = (chance: number, alcance: number, de: number, ate: number): Corte | null => {
      const para = sorte() * Math.PI * 2
      const novo = { nx: Math.cos(para), ny: Math.sin(para), longe: lado * entre(sorte, -alcance, alcance), forca: entre(sorte, de, ate) }
      return sorte() * 100 < chance && lado > 0.95 ? novo : null
    }
    return {
      x: c.x * POR_UNIDADE,
      y: c.y * POR_UNIDADE,
      nx: Float64Array.from(lados, (l) => l.nx),
      ny: Float64Array.from(lados, (l) => l.ny),
      longe: Float64Array.from(lados, (l) => l.longe),
      abre: Float64Array.from(lados, (l) => l.forca),
      divisas: divisas.length,
      cor: r.tons[Math.floor(sorte() * r.tons.length)],
      tom: tons[i] * r.contraste,
      pendeX: entre(sorte, -0.09, 0.05),
      pendeY: entre(sorte, -0.09, 0.05),
      co: Math.cos(rumo) * RISCAS,
      si: Math.sin(rumo) * RISCAS,
      deX: Math.floor(sorte() * 256),
      deY: Math.floor(sorte() * 256),
      canto: entre(sorte, 0.04, 0.17),
      fio: entre(sorte, 0.45, 1),
      degrau: corte(COM_DEGRAU, 0.34, 0.12, 0.24),
      racha: corte(RACHADAS, 0.14, 0.011, 0.018),
    }
  })
}

/** De quantos em quantos texels o que muda devagar é medido, e quantos cantos isso dá num bloco. */
const PASSO = 16
const CANTOS = BLOCO / PASSO + 1
/** O que cada canto guarda: o quanto a rocha entorta em x e em y, a meia largura da fenda e a nuvem de tom. */
const CAMPOS = 4

/** Quanto a racha entorta devagar, quanto ela quebra em ângulo e quanto a beira é roída, em casas. */
const TORTA = 0.24
const QUEBRA = 0.16
const ROIDO = 0.02
/** A meia largura da fenda comum, da mais fechada à mais aberta, em casas. */
const FENDA = { fechada: 0.022, aberta: 0.062 } as const
/** Da beira da placa até onde a fenda já é toda funda, em casas. */
const FUNDURA = 0.085
/** A largura da beira gasta e a força dela na luz e na sombra. Estreita: a placa é chapada, não almofada. */
const CHANFRO = { largura: 0.055, claro: 0.14, escuro: 0.3 } as const
/** O fio de luz, da beira para dentro, em casas. */
const FIO = { cheio: 0.014, some: 0.042, forca: 0.6 } as const
/** Quanto o ponto chega mais perto da beira a cada texel, no pior caso, e a distância em que ela começa a contar. */
const ANDA = TEXEL * 1.7
const PERTO = 0.11

function lajedo(r: Rocha): CorDoChao {
  let porBloco: readonly (readonly Placa[])[] = []
  const lado = LADO / BLOCO
  /** Para cada bloco, as placas que chegam nele, com a folga do que a linha entorta. */
  const repartir = (): readonly (readonly Placa[])[] => {
    const placas = assentar(r)
    const meio = (BLOCO / 2) * TEXEL
    const folga = meio + (TORTA + QUEBRA) / 2
    return Array.from({ length: lado * lado }, (_, k) => {
      const [cx, cy] = [(k % lado) * BLOCO * TEXEL + meio, Math.floor(k / lado) * BLOCO * TEXEL + meio]
      return placas.filter((p) => {
        const [dx, dy] = [volta(cx - p.x), volta(cy - p.y)]
        for (let q = 0; q < p.divisas; q += 1) if (p.nx[q] * dx + p.ny[q] * dy - p.longe[q] > folga * (Math.abs(p.nx[q]) + Math.abs(p.ny[q]))) return false
        return true
      })
    })
  }
  const cantos = new Float32Array(CANTOS * CANTOS * CAMPOS)
  const linha = new Float32Array(CANTOS * CAMPOS)

  const fundo: ChaoVelho['fundo'] = ({ tela }, x0, y0) => {
    if (porBloco.length === 0) porBloco = repartir()
    const placas = porBloco[(y0 / BLOCO) * lado + x0 / BLOCO]
    const { pincel, planos, onda, quebra, relevo } = ruidos()
    for (let j = 0; j < CANTOS; j += 1) {
      for (let i = 0; i < CANTOS; i += 1) {
        const [u, v] = [(x0 + i * PASSO) / LADO, (y0 + j * PASSO) / LADO]
        const o = (j * CANTOS + i) * CAMPOS
        cantos[o] = fbm(u, v, 9, 2, r.semente + 11) * TORTA
        cantos[o + 1] = fbm(u, v, 9, 2, r.semente + 12) * TORTA
        cantos[o + 2] = FENDA.fechada + (FENDA.aberta - FENDA.fechada) * rampa(u, v, 9, r.semente + 13, -0.25, 0.3)
        cantos[o + 3] = fbm(u, v, 12, 2, r.semente + 14)
      }
    }
    // Onde o bloco cai em relação ao meio de cada placa, pela volta mais curta.
    const meio = (BLOCO / 2) * TEXEL
    const ox = placas.map((p) => volta(x0 * TEXEL + meio - p.x) - meio + TEXEL / 2)
    const oy = placas.map((p) => volta(y0 * TEXEL + meio - p.y) - meio + TEXEL / 2)
    let dona = 0
    /** Quantos texels ainda dá para andar sem a beira contar: no meio da placa, os lados ficam fora da conta. */
    let livre = 0
    for (let q = 0; q < BLOCO * BLOCO; q += 1) {
      const x = q & (BLOCO - 1)
      const y = q >> 6
      if (x === 0) {
        livre = 0
        const j = Math.floor(y / PASSO) * CANTOS * CAMPOS
        const fy = (y % PASSO) / PASSO
        for (let c = 0; c < linha.length; c += 1) linha[c] = cantos[j + c] + (cantos[j + CANTOS * CAMPOS + c] - cantos[j + c]) * fy
      }
      const l = ((x / PASSO) | 0) * CAMPOS
      const fx = (x & (PASSO - 1)) / PASSO
      const X = x0 + x
      const Y = y0 + y
      const px = x * TEXEL + linha[l] + (linha[l + 4] - linha[l]) * fx + noRuido(quebra, X, Y) * QUEBRA
      const py = y * TEXEL + linha[l + 1] + (linha[l + 5] - linha[l + 1]) * fx + noRuido(quebra, X + 71, Y + 133) * QUEBRA
      const fenda = linha[l + 2] + (linha[l + 6] - linha[l + 2]) * fx

      // De quem é o ponto: quase sempre da mesma placa do texel anterior.
      let s1 = -Infinity
      let s2 = -Infinity
      let k1 = 0
      let k2 = 0
      let menos = Infinity
      livre -= 1
      for (let vez = 0, k = dona; livre < 0 && vez < placas.length; vez += 1, k = k + 1 === placas.length ? 0 : k + 1) {
        const c = placas[k]
        const ex = ox[k] + px
        const ey = oy[k] + py
        let fora = -Infinity
        let a = -Infinity
        let b = -Infinity
        let ka = 0
        let kb = 0
        for (let i = 0; i < c.nx.length; i += 1) {
          const reta = c.nx[i] * ex + c.ny[i] * ey - c.longe[i]
          if (reta > fora && i < c.divisas) fora = reta
          const s = reta + c.abre[i] * fenda
          if (s > a) {
            b = a
            kb = ka
            a = s
            ka = i
          } else if (s > b) {
            b = s
            kb = i
          }
        }
        if (fora >= menos) continue
        menos = fora
        dona = k
        s1 = a
        s2 = b
        k1 = ka
        k2 = kb
        if (fora <= 0) break
      }
      const p = placas[dona]
      const dx = ox[dona] + px
      const dy = oy[dona] + py
      if (livre < 0) livre = Math.floor((-s1 - PERTO) / ANDA)

      let borda = PERTO
      let olha = 0
      if (s1 > -PERTO) {
        // Na quina, onde dois lados mandam quase igual, a placa recua: a fenda abre onde três se encontram.
        const naQuina = Math.max(0, p.canto - (s1 - s2))
        const dobra = naQuina / (2 * p.canto)
        olha = olhar(p.nx[k1] * (1 - dobra) + p.nx[k2] * dobra, p.ny[k1] * (1 - dobra) + p.ny[k2] * dobra)
        borda = -s1 - (naQuina * naQuina) / (4 * p.canto) + noRuido(onda, X + p.deX, Y + p.deY) * ROIDO
      }
      const cobre = limitar(0.5 + borda / MACIO, 0, 1)
      const i = q * 3
      const grao = noRuido(relevo, X, Y)
      if (cobre < 1) {
        const f = limitar(-borda / FUNDURA, 0, 1)
        porMistura(tela, i, r.rasa, r.funda, f, 1 + grao * 0.12)
        if (olha > 0) puxar(tela, i, r.parede[0], r.parede[1], r.parede[2], limitar(olha * 1.4, 0, 1) * (1 - f))
        if (cobre === 0) continue
      }
      const u = (dx * p.co + dy * p.si + p.deX) | 0
      const w = (dy * p.co - dx * p.si + p.deY) | 0
      let luz = p.tom + p.pendeX * dx + p.pendeY * dy + noRuido(pincel, u, w) * 0.09 + noRuido(planos, u + 40, w + 90) * 0.08 + grao * 0.02 + (linha[l + 3] + (linha[l + 7] - linha[l + 3]) * fx) * 0.12
      const d = p.degrau
      if (d !== null) {
        const e = d.nx * dx + d.ny * dy - d.longe + noRuido(quebra, X + 19, Y + 200) * 0.14
        const beira = e < 0 ? -e : e
        luz -= limitar(0.5 + e / MACIO, 0, 1) * d.forca
        if (beira < 0.035) luz += (1 - beira / 0.035) * olhar(d.nx, d.ny) * 0.26
      }
      if (borda < CHANFRO.largura) {
        const k = 1 - Math.max(0, borda) / CHANFRO.largura
        luz += olha * k * k * (olha > 0 ? CHANFRO.claro : CHANFRO.escuro)
        if (olha > 0 && borda < FIO.some) luz += FIO.forca * p.fio * olha * limitar(borda / FIO.cheio, 0, 1) * limitar((FIO.some - borda) / (FIO.some - FIO.cheio), 0, 1) * limitar(0.75 + noRuido(onda, u, w) * 2, 0, 1)
      }
      porLuz(tela, i, p.cor, r.clara, r.escura, luz, cobre)
      const c = p.racha
      if (c !== null) {
        // A racha nasce numa beira e afina até sumir.
        const aoLongo = c.nx * dy - c.ny * dx
        const risco: Risco = { meia: c.forca * limitar(0.9 - aoLongo * 0.8, 0, 1), macio: MACIO, olha: olhar(c.nx, c.ny), clara: r.clara, escura: r.rasa }
        if (risco.meia > 0.002) riscar(tela, i, c.nx * dx + c.ny * dy - c.longe + noRuido(quebra, X + 150, Y + 30) * 0.24, risco, cobre)
      }
    }
  }
  return chaoVelho({ semente: r.semente, grao: 0.006, fundo, pecas: () => [] })
}

const CINZA: Rocha = {
  semente: 9413,
  tons: ['#7d8288', '#7b8084', '#80848a'].map(rgb),
  clara: rgb('#a9adaf'),
  escura: rgb('#565c63'),
  contraste: 1.15,
  rasa: rgb('#4b5054'),
  funda: rgb('#383c40'),
  parede: rgb('#62676b'),
  vida: { tom: [4, 2, -4], luz: 0.02, moita: [-5, -5, -5], broto: [5, 5, 4], meio: rgb('#757a7f'), ralo: 1 },
}
const ARDOSIA: Rocha = {
  ...CINZA,
  semente: 9426,
  tons: ['#5f7480', '#5b707d', '#637882'].map(rgb),
  clara: rgb('#8aa0aa'),
  escura: rgb('#40515c'),
  rasa: rgb('#3a4850'),
  funda: rgb('#2a353c'),
  parede: rgb('#4d5e68'),
  vida: { ...CINZA.vida, meio: rgb('#596d78') },
}
const OCRE: Rocha = {
  ...CINZA,
  semente: 9431,
  tons: ['#a58a62', '#a1865f', '#a98d67'].map(rgb),
  clara: rgb('#cbb28a'),
  escura: rgb('#7a6243'),
  rasa: rgb('#65513a'),
  funda: rgb('#4d3e2e'),
  parede: rgb('#80694b'),
  vida: { ...CINZA.vida, tom: [6, 2, -5], meio: rgb('#987f5b') },
}
const PRAIA: Rocha = {
  ...CINZA,
  semente: 9441,
  tons: ['#bb937a', '#b58d75', '#c0987f', '#9d7270', '#a57a73'].map(rgb),
  clara: rgb('#dcbca2'),
  escura: rgb('#88625a'),
  contraste: 0.6,
  rasa: rgb('#7b5654'),
  funda: rgb('#614345'),
  parede: rgb('#946a60'),
  vida: { ...CINZA.vida, tom: [6, -1, -4], meio: rgb('#a88071') },
}
const LILAS: Rocha = {
  ...CINZA,
  semente: 9451,
  tons: ['#7c7490', '#786f8b', '#807895'].map(rgb),
  clara: rgb('#aaa2ba'),
  escura: rgb('#574f69'),
  rasa: rgb('#4b4459'),
  funda: rgb('#393344'),
  parede: rgb('#625a73'),
  vida: { ...CINZA.vida, meio: rgb('#736b86') },
}

const forma = (id: string, nome: string, r: Rocha): ReturnType<typeof formaDaPeca> => ({ ...formaDaPeca('lajedo-de-rocha', 'Lajedo de rocha', id, nome, lajedo(r), r.vida), casas: CASAS })

export const textura = forma('lajedo-de-rocha', 'Cinza', CINZA)
export const ardosia = forma('lajedo-de-rocha-ardosia', 'Ardósia', ARDOSIA)
export const ocre = forma('lajedo-de-rocha-ocre', 'Ocre', OCRE)
export const praia = forma('lajedo-de-rocha-praia', 'De praia', PRAIA)
export const lilas = forma('lajedo-de-rocha-lilas', 'Lilás', LILAS)
