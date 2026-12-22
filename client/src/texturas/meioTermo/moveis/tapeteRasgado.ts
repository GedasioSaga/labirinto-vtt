/**
 * TAPETE RASGADO (22/12/2026): o tapete liso estragado, para a sala abandonada e a saqueada.
 *
 * DE CIMA é o mesmo retângulo do liso, com um canto comido, rombos por onde se vê o piso, a beira esfiapada, manchas e
 * o meio desbotado. A 25% de zoom o que conta a história são os buracos e o canto que falta: por isso o piso aparece
 * neles de verdade (o furo está na FORMA, e a sombra lê a mesma forma, senão o chão do rombo saía escurecido).
 *
 * O FIAPO é o que separa rombo de recorte: do pano sobram fios soltos, sempre atravessados na beira, cada um de um
 * tamanho, e um ou outro cruza o buraco. Sem eles o rombo lia como uma folha de papel furada.
 *
 * As cores são as do tecido, um sexto mais apagadas. As outras versões (redondo, passadeira partida, ponta queimada)
 * moram em `versoes/tapeteRasgadoVersoes.ts`. Material: `tecido`.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { caixa, type Forma } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cobre, tingir } from './tapete'
import { assentarPano, escuroDoPano, formaGuardada, luzDoPano, luzDosVincos, tonsDoPano, type Filete, type TonsDoPano, type Vinco } from './apoioDosTapetes'

// ---------- o estrago ----------

/** Um buraco (ou uma mordida na beira): uma elipse torta, em px, de onde o pano sumiu. */
export interface Rombo {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly giro: number
}

/** Quanto a beira comida entra no pano (px) e quanto o rombo foge da elipse (px). */
const BEIRA_COMIDA = 3
const TORTO_LARGO = 8
const TORTO_MIUDO = 3

/** O pano que sobrou: a forma de antes, com a beira roída e sem os rombos. */
export function rasgar(beira: Forma, rombos: readonly Rombo[], semente: number): Forma {
  const giros = rombos.map((r) => [Math.cos(r.giro), Math.sin(r.giro), Math.min(r.rx, r.ry)] as const)
  return formaGuardada({
    b: beira.b,
    d(x, y) {
      const miudoX = ruido(x * 0.45 + semente, y * 0.45)
      const miudoY = ruido(x * 0.45 + 70, y * 0.45 + semente)
      const xt = x + ruido(x * 0.15 + semente, y * 0.15) * TORTO_LARGO + miudoX * TORTO_MIUDO
      const yt = y + ruido(x * 0.15 + 40, y * 0.15 + semente) * TORTO_LARGO + miudoY * TORTO_MIUDO
      let d = beira.d(x, y) + (ruido(x * 0.12 + 9, y * 0.12 + semente) + 0.35 + miudoX * 0.6) * BEIRA_COMIDA
      rombos.forEach((r, i) => {
        const [co, si, menor] = giros[i]
        const u = ((xt - r.x) * co + (yt - r.y) * si) / r.rx
        const v = (-(xt - r.x) * si + (yt - r.y) * co) / r.ry
        d = Math.max(d, (1 - Math.sqrt(u * u + v * v)) * menor)
      })
      return d
    },
  })
}

// ---------- os fiapos ----------

/** O fiapo mais comprido da beira e o que atravessa o rombo (px). */
const FIAPO = 5.5
const FIAPO_QUE_ATRAVESSA = 15
const PASSO_DO_FIAPO = 2.3
const MEIO_FIAPO = 0.72

/** Quanto um fio paralelo a `ao`, na faixa `de`, cobre o ponto a `fora` px do pano. */
function fio(ao: number, de: number, fora: number, atravessam: number, semente: number, S: number): number {
  const k = Math.floor(de / PASSO_DO_FIAPO)
  const sorte = hash(k, semente, 621)
  const alcance = sorte > 1 - atravessam ? FIAPO_QUE_ATRAVESSA : FIAPO * (0.15 + 0.85 * sorte)
  if (fora > alcance + 1) return 0
  const meio = (k + 0.5) * PASSO_DO_FIAPO + ruido(ao * 0.16, k * 3.7 + semente) * 2.2
  return cobre(Math.abs(de - meio) - MEIO_FIAPO * (1 - (0.5 * fora) / alcance), S) * cobre(fora - alcance, S)
}

/**
 * Quanto a beira tem de olhar para o lado do fio, do fio curto ao que atravessa: sem a exigência maior, o comprido
 * aparecia aos pedaços no meio do buraco, onde as duas beiras se encontram.
 */
const DE_FRENTE = 0.6
const DE_FRENTE_NO_COMPRIDO = 1.7
/** Passo da diferença que diz para que lado a beira olha (px). */
const PASSO_DA_BEIRA = 0.8

export interface Fiapos {
  readonly corpo: Forma
  /** A beira de antes do estrago: só para dentro dela há fio comprido o bastante para atravessar o buraco. */
  readonly beira: Forma
  /** Onde o fiapo pode ir: a pegada, ou a metade dela. */
  readonly ate: Forma
  readonly cor: Rgb
  /** A parte dos fios que atravessa o buraco (0 a 1). */
  readonly atravessam: number
  readonly semente: number
}

/** Os fios soltos em volta do pano e para dentro dos rombos: cada um sai atravessado na beira. */
export function porFiapos(c: ContextoDoMovel, cena: Cena, o: Fiapos): void {
  const { corpo, beira, semente } = o
  const forma: Forma = { b: o.ate.b, d: (x, y) => Math.max(corpo.d(x, y) - FIAPO_QUE_ATRAVESSA, o.ate.d(x, y)) }
  const textura: Textura = (_u, _v, x, y, _p, s, S) => {
    const fora = corpo.d(x, y)
    if (fora <= 0) return
    const atravessam = fora > FIAPO && beira.d(x, y) > 0 ? 0 : o.atravessam
    let deitados = fio(x, y, fora, atravessam, semente, S)
    let emPe = fio(y, x, fora, atravessam, semente + 7, S)
    s[5] = 0
    if (deitados <= 0 && emPe <= 0) return
    const gx = Math.abs(corpo.d(x + PASSO_DA_BEIRA, y) - corpo.d(x - PASSO_DA_BEIRA, y))
    const gy = Math.abs(corpo.d(x, y + PASSO_DA_BEIRA) - corpo.d(x, y - PASSO_DA_BEIRA))
    const frente = fora > FIAPO ? DE_FRENTE_NO_COMPRIDO : DE_FRENTE
    if (gx < gy * frente) deitados = 0
    if (gy < gx * frente) emPe = 0
    s[5] = Math.max(deitados, emPe)
    s[3] += (hash(Math.floor(x / PASSO_DO_FIAPO), Math.floor(y / PASSO_DO_FIAPO), 622) - 0.5) * 0.12 - 0.16 * Math.max(0, 1 - fora / 1.8)
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: o.cor }, { bisel: 0, contorno: 0, textura }))
}

// ---------- o pano velho ----------

/** A beira do trapo: mais fina que a bainha do tapete inteiro. Com o chanfro dela, o rombo saía com um risco preto em volta. */
export const BEIRA_DO_TRAPO = { bisel: 0.7, contorno: 0.08 } as const

/** Quanto a cor perde: um sexto do caminho até o cinza da própria luz, e um pouco de poeira. */
const APAGADO = 0.16
const POEIRA: Rgb = [178, 166, 146]
const NODOA: Rgb = [84, 62, 46]

/** Os tons do tecido depois de anos no chão. */
export function tonsApagados(base: Rgb): TonsDoPano {
  const cinza = 0.3 * base[0] + 0.59 * base[1] + 0.11 * base[2]
  return tonsDoPano(misturar(misturar(base, [cinza * 1.04, cinza, cinza * 0.94], APAGADO), POEIRA, 0.08))
}

/** Uma nódoa: onde está, o raio (px) e a força. */
export interface Nodoa {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly forca: number
}

/** O fio solto é do pano, só mais claro: já não tem a sombra da trama em volta. */
export function corDoFiapo(tons: TonsDoPano): Rgb {
  return misturar(tons.campo, tons.fio, 0.4)
}

export interface PanoVelho {
  readonly corpo: Forma
  /** A beira de antes do estrago: os filetes medem por ela, e somem onde o pano sumiu. */
  readonly beira: Forma
  readonly tons: TonsDoPano
  readonly filetes: readonly Filete[]
  readonly vincos: readonly Vinco[]
  readonly nodoas: readonly Nodoa[]
  /** Onde o meio desbotou: o centro e os meios eixos (px). */
  readonly desbotado: readonly [number, number, number, number]
}

const DESBOTADO = 0.4
/** Quanto uma nódoa foge do círculo (px). */
const NODOA_TORTA = 15

export function texDoPanoVelho(o: PanoVelho): Textura {
  const [dx, dy, drx, dry] = o.desbotado
  const sol = misturar(o.tons.fio, POEIRA, 0.45)
  return (_u, _v, x, y, p, s, S) => {
    const dentro = -o.beira.d(x, y)
    const largo = ruido(x * 0.1 + 21, y * 0.1 + 6)
    const miudo = ruido(x * 0.42 + 3, y * 0.42)
    // O filete some aos poucos onde se gastou, e nunca numa quina reta.
    const inteiro = Math.min(1, Math.max(0, (largo + miudo * 0.7 + 0.3) * 3.2))
    for (const f of o.filetes) tingir(s, o.tons.fio, cobre(Math.abs(dentro - f.a) - f.meia, S) * f.forca * inteiro)
    // O meio desbotado, com a borda do desgaste rala, e a urdidura aparecendo onde o pelo acabou.
    const q = 1 - Math.hypot((x - dx) / drx, (y - dy) / dry) + largo * 1.1 + miudo * 0.35
    const gasto = Math.min(1, Math.max(0, q * 1.5))
    tingir(s, sol, gasto * DESBOTADO)
    if (gasto > 0 && S > 1.4) s[3] += ruido(x * 0.16, y * 1.7) * 0.22 * gasto
    for (const n of o.nodoas) {
      const m = 1 - Math.hypot(x - n.x + largo * NODOA_TORTA, y - n.y + ruido(x * 0.1, y * 0.1 + 31) * NODOA_TORTA) / n.r + miudo * 0.22
      if (m <= 0) continue
      // A nódoa seca mais escura na borda, como café no pano.
      const borda = m < 0.22 ? 0.35 * (1 - Math.abs(m - 0.11) / 0.11) : 0
      tingir(s, NODOA, Math.min(1, m * 5) * (n.forca + borda * n.forca))
    }
    // Rente ao rasgo o pano afinou e está sujo.
    const ateORasgo = -o.corpo.d(x, y)
    if (ateORasgo < 3.2) s[3] -= 0.1 * (1 - ateORasgo / 3.2)
    s[3] += luzDoPano(x, y, p.semente, S) + luzDosVincos(o.vincos, x, y)
  }
}

export function porPanoVelho(c: ContextoDoMovel, cena: Cena, o: PanoVelho): void {
  assentarPano(cena, o.corpo)
  cena.partes.push(c.peca(o.corpo, { classe: 'liso', rgb: o.tons.campo }, { ...BEIRA_DO_TRAPO, textura: texDoPanoVelho(o) }))
}

// ---------- o retangular ----------

/** O pano fica mais para dentro que o liso: a sobra é do fiapo (px). */
export const FOLGA_DO_FIAPO = 3.5
export const FILETES_VELHOS: readonly Filete[] = [
  { a: 7, meia: 0.95, forca: 0.85 },
  { a: 10.4, meia: 0.55, forca: 0.6 },
]

export const montarTapeteRasgado: MontarMovel = (c, cena) => {
  const a = c.hw - FOLGA_DO_FIAPO
  const b = c.hh - FOLGA_DO_FIAPO
  const beira = caixa(-a, -b, a, b, 2)
  const tons = tonsApagados(c.m.tecido.rgb)
  const corpo = rasgar(beira, [
    // O canto comido, dois rombos e a mordida no lado de cima.
    { x: a + 3, y: b + 2, rx: 31, ry: 25, giro: -0.5 },
    { x: -a * 0.46, y: b * 0.24, rx: 11, ry: 7.5, giro: 0.5 },
    { x: a * 0.27, y: -b * 0.3, rx: 7.5, ry: 5.5, giro: -0.7 },
    { x: -a * 0.12, y: -b - 3, rx: 10, ry: 9, giro: 0 },
  ], 2)
  cena.corDoPiso = escuroDoPano(tons.campo)
  porFiapos(c, cena, { corpo, beira, ate: caixa(-c.hw, -c.hh, c.hw, c.hh), cor: corDoFiapo(tons), atravessam: 0.24, semente: 3 })
  porPanoVelho(c, cena, {
    corpo,
    beira,
    tons,
    filetes: FILETES_VELHOS,
    vincos: [
      { x: a - 44, y: b - 26, rumo: -0.7, comprimento: 60, largura: 3.4, forca: 0.26 },
      { x: -a + 26, y: -b + 22, rumo: 0.9, comprimento: 52, largura: 3, forca: 0.2 },
      { x: -a * 0.2, y: b * 0.62, rumo: 0.16, comprimento: 50, largura: 2.6, forca: 0.16 },
    ],
    nodoas: [
      { x: -a * 0.02, y: b * 0.5, r: 17, forca: 0.26 },
      { x: a * 0.66, y: -b * 0.55, r: 12, forca: 0.22 },
    ],
    desbotado: [a * 0.06, 0, a * 0.62, b * 0.55],
  })
}
