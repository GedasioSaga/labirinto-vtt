/**
 * MASTRO DE NAVIO visto de cima (22/12/2026, item 16 do goal; Porto e navio, medieval): o que se vê do alto no meio do
 * convés. O topo da tora com os anéis e o aro de ferro, a verga atravessada, afinando para as pontas, e a vela enrolada
 * nela, presa por tiras de corda.
 *
 * COMO LÊ A 25%: um disco claro de aro escuro no meio de uma barra comprida de pano em gomos. O que diz que ele é ALTO é
 * a sombra: a da verga cai solta no convés, longe dela, e a do mastro sai do pé e vai até lá. Colada na verga, a peça lia
 * como uma tora caída no chão.
 *
 * É móvel, e vai POR ÚLTIMO, por cima do que está no convés. Estica na verga: a pegada mais comprida alonga a verga e
 * ganha tiras de corda, e só a pegada mais larga engrossa as partes. A luz do pano sai da mesma conta do casco do barco
 * (degraus de tom por plano, `porTom`).
 *
 * As versões (`versoes/mastroDeCimaVersoes.ts`) usam o topo, a verga, a cinta e o pano daqui.
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import { caixa, elipse, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { ferroAzulado, levada, type Lugar } from './apoioDosCaixotes'
import { inclinacaoDoRolo, luzNaCoisa } from './apoioDosLivrosEPapeis'
import { campo, curvaPor, degrauDoPlano, deitadoNaPegada, dentro, ESCURO_DO_MAR, levarPonto, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, porCorda, porQuebra, porSombraDoCorpo, porTom, veio, type Ponta, type TonsDaMadeira } from './apoioDoBarcoENavio'

/** A altura do mastro em pé, em casas: é ela que joga a sombra da verga longe. */
export const ALTURA_DO_MASTRO = 4

// ---------- a pegada ----------

const MEIA_LARGURA_DE_PARTIDA = 0.7 * G

/** O convés embaixo da peça: a pegada, deitada no comprido da verga. */
export interface Conves extends Lugar {
  readonly hw: number
  /** Meia largura que o desenho usa: a da pegada, até onde a peça ainda engrossa. */
  readonly hh: number
  /** Quanto as partes engrossam: 1 na largura de partida. */
  readonly k: number
}

export function novoConves(c: ContextoDoMovel): Conves {
  const l = deitadoNaPegada(c)
  const k = limitar(l.hh / MEIA_LARGURA_DE_PARTIDA, 0.55, 2)
  return { ...l, hh: Math.min(l.hh, MEIA_LARGURA_DE_PARTIDA * k), k }
}

// ---------- as cores ----------

export interface MateriaisDoMastro {
  readonly madeira: TonsDaMadeira
  readonly pano: readonly Rgb[]
  readonly ferro: MaterialDaPeca
}

/** O pano, do fundo da dobra ao alto dela. */
const DEGRAUS_DO_PANO = [0.52, 0.67, 0.82, 0.95, 1.03, 1.07]

export function materiaisDoMastro(c: ContextoDoMovel): MateriaisDoMastro {
  const [r, g, b] = c.m.pano.rgb
  return { madeira: madeiraDeMar(c.m.madeira, 0.1), pano: DEGRAUS_DO_PANO.map((k): Rgb => [r * k, g * k, b * k]), ferro: ferroAzulado(c.m.ferragens) }
}

// ---------- a tora roliça ----------

/** A ponta quebrada da tora: o desenho dela, quanto ela come (px) e as rachas que entram na madeira, `[lugar, px]`. */
export interface Quebra {
  readonly ponta: Ponta
  readonly fundo: number
  readonly rachas: readonly Ponto[]
}

export interface Tora extends Lugar {
  /** O meio comprimento e a grossura em cada lugar, de -1 (a ponta de -a) a 1. */
  readonly a: number
  readonly raio: (t: number) => number
  readonly sem: number
  readonly tom?: number
  /** A quebra da ponta de -a; sem ela, a tora é inteira. */
  readonly quebra?: Quebra
  readonly projeta?: Projecao
  /** A altura do alto dela até o chão (px); sem ela, a tora está no ar e a sombra é de quem a pôs lá. */
  readonly alto?: number
}

/** Quantos planos a tora mostra de cima: lavrada a machado, ela é de quinas gastas, e não um tubo. */
const PLANOS_DA_TORA = 2.5

/** Longe assim da quebra, ela não muda a forma da tora. */
const LONGE_DA_QUEBRA = 8

/** A ponta quebrada, medida uma vez em grade: a conta exata da beira custava metade da peça. */
function naQuebra({ a, raio }: Tora, { ponta, fundo }: Quebra): (x: number, y: number) => number {
  const [ate, r0] = [fundo - a + LONGE_DA_QUEBRA, raio(-1) + 3]
  const T = campo([-a - LONGE_DA_QUEBRA, -r0, ate + 1, r0], 0.6, (x, y) => {
    const r = raio(limitar(x / a, -1, 1))
    return ponta.dentro(x + a, y / r, r, fundo)
  })
  return (x, y) => (x > ate ? LONGE_DA_QUEBRA : T(x, y))
}

function formaDaTora(t: Tora): Forma {
  const { a, raio, quebra } = t
  const maior = Math.max(raio(-1), raio(-0.5), raio(0), raio(0.5), raio(1))
  const redonda = (ao: number, y: number, r: number): number => ao - (y * y) / (r * 2.6)
  const daQuebra = quebra === undefined ? undefined : naQuebra(t, quebra)
  return {
    b: [-a, -maior, a, maior],
    d(x, y) {
      const r = raio(limitar(x / a, -1, 1))
      return Math.max(Math.abs(y) - r, -(daQuebra === undefined ? redonda(x + a, y, r) : daQuebra(x, y)), -redonda(a - x, y, r))
    },
  }
}

/** Uma tora deitada: a verga, o mastro caído. */
export function porTora(c: ContextoDoMovel, cena: Cena, m: TonsDaMadeira, t: Tora): void {
  const { a, raio, sem, tom = 3, quebra, alto } = t
  const luz = luzNaCoisa(c.giro, t.ang)
  const forma = levada(formaDaTora(t), t)
  if (alto !== undefined) {
    const noChao = paraSombra([forma])
    cena.sombras.push(contato(noChao, 0.3))
    porSombraDoCorpo(cena, noChao, alto)
  }
  cena.partes.push(
    c.peca(forma, liso(m.escada[3]), {
      bisel: 1.1,
      contorno: 0.18,
      semente: 1 + sem,
      projeta: t.projeta,
      textura: pintarNoLugar(t, (x, y, s) => {
        const r = raio(limitar(x / a, -1, 1))
        const q = y / r
        const plano = Math.round((q + 0.05 * ruido(x * 0.03, sem)) * PLANOS_DA_TORA) / PLANOS_DA_TORA
        let tomDaqui = tom + 0.9 * degrauDoPlano(luz, 0, -inclinacaoDoRolo(0.62 * plano + 0.26 * q)) + 0.85 * veio(x, y, sem)
        if (quebra === undefined) {
          porTom(s, m.escada, tomDaqui)
          return
        }
        for (const [lugar, comprida] of quebra.rachas) {
          const u = (x + a - quebra.fundo * quebra.ponta.em(lugar)) / comprida
          if (u < 1) tomDaqui -= 2.4 * passoSuave(1.7 - 1.5 * u, 0.5 - 0.5 * u, Math.abs(y - lugar * r - 2.4 * ruido(x * 0.05, lugar * 9)))
        }
        porTom(s, m.escada, tomDaqui)
        porQuebra(s, m, Math.max(0, x + a - quebra.fundo * quebra.ponta.em(q)), y, sem, r * 1.1)
      }),
    }),
  )
}

/** A cinta de ferro que abraça a tora, em `x`: a tora tem `r` de grossura ali. */
export function porCinta(c: ContextoDoMovel, cena: Cena, ferro: MaterialDaPeca, lugar: Lugar, x: number, r: number, meia = 2.6): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const [fr, fg, fb] = ferro.rgb
  const escada: readonly Rgb[] = [0.6, 0.76, 0.9, 1.04, 1.24, 1.5].map((k): Rgb => [fr * k, fg * k, fb * k])
  cena.partes.push(
    c.peca(levada(caixa(x - meia, -r - 0.8, x + meia, r + 0.8, 0.8), lugar), liso(ferro.rgb), {
      bisel: 0.9,
      contorno: 0.24,
      projeta: { dist: 1.1, forca: 0.34, suave: 0.6 },
      textura: pintarNoLugar(lugar, (px, py, s) => {
        porTom(s, escada, 2.7 + 0.95 * degrauDoPlano(luz, 0, -inclinacaoDoRolo((0.8 * py) / r)) + 0.8 * ruido(px * 0.4, py * 0.2 + x))
      }),
    }),
  )
}

// ---------- o topo do mastro ----------

/** O raio da tora na largura de partida: 0,6 casa de diâmetro. */
export const RAIO_DO_MASTRO = 0.3 * G
/** O aro de ferro, em fração do raio. */
const LARGURA_DO_ARO = 0.2
/** Os anéis do cerne são uma linha só, em espiral: anéis fechados e iguais liam como alvo. */
const VOLTAS_DO_CERNE = 4.6
const MEIO_FIO = 0.62

/** O disco da tora, serrado: a espiral dos anéis, as rachas do sol e o aro de ferro em volta. */
export function porTopoDoMastro(c: ContextoDoMovel, cena: Cena, { madeira, ferro }: MateriaisDoMastro, [cx, cy]: Ponto, raio: number, sem: number, projeta: Projecao): void {
  cena.partes.push(c.peca(elipse(cx, cy, raio, raio), ferro, { bisel: 1.7, contorno: 0.26, metal: 0.16, tom: 1.06, projeta, semente: 2 + sem }))
  // As quatro cunhas que apertam o aro.
  const aro = raio * LARGURA_DO_ARO
  for (let i = 0; i < 4; i += 1) {
    const ang = 0.5 + (i * Math.PI) / 2 + 0.2 * hash(i, sem, 2201)
    cena.partes.push(c.peca(elipse(cx + Math.cos(ang) * (raio - aro / 2), cy + Math.sin(ang) * (raio - aro / 2), aro * 0.34, aro * 0.34), ferro, { bisel: 0.8, contorno: 0.3, metal: 0.2, tom: 1.4 }))
  }
  const r = raio - aro
  const { escada } = madeira
  const rachas = [0.7, 2.6, 4.4].map((ang, i) => ({ ang: ang + hash(i, sem, 2202), de: 0.3 + 0.3 * hash(i, sem, 2203) }))
  cena.partes.push(
    c.peca(elipse(cx, cy, r, r), liso(escada[4]), {
      bisel: 0.7,
      contorno: 0.22,
      semente: 3 + sem,
      recesso: { k: 1.3, forca: 0.3 },
      textura: (_u, _v, x, y, _p, s) => {
        const [dx, dy] = [x - cx, y - cy]
        const longe = Math.hypot(dx, dy)
        const q = longe / r
        const ang = Math.atan2(dy, dx)
        const f = q * VOLTAS_DO_CERNE - ang / (Math.PI * 2) + 0.42 * ruido(dx * 0.16 + sem, dy * 0.16)
        const doFio = (Math.abs(f - Math.round(f)) * r) / VOLTAS_DO_CERNE
        let t = 4.45 - 0.45 * passoSuave(0.55, 1, q) - 0.5 * passoSuave(0.3, 0.05, q) + 0.7 * ruido(ang * 5 + sem, q * 2.4)
        t -= 1.25 * passoSuave(MEIO_FIO + 0.45, MEIO_FIO - 0.35, doFio)
        for (const racha of rachas) {
          const torto = racha.ang + 0.16 * ruido(q * 5, racha.ang)
          const aoLado = Math.abs(dx * Math.sin(torto) - dy * Math.cos(torto))
          if (q > racha.de && dx * Math.cos(torto) + dy * Math.sin(torto) > 0) t -= 2.2 * passoSuave(0.95 * q + 0.25, 0.3 * q, aoLado)
        }
        porTom(s, escada, t)
      },
    }),
  )
}

// ---------- a verga ----------

export interface Verga extends Lugar {
  readonly a: number
  readonly k: number
  readonly sem: number
}

const RAIO_DA_VERGA = 8.2
const RAIO_NA_PONTA = 3.9

/** A grossura da verga na largura de partida: cheia no meio, afinando cada vez mais depressa até a ponta. */
export const raioDaVerga = (t: number): number => RAIO_DA_VERGA - (RAIO_DA_VERGA - RAIO_NA_PONTA) * Math.abs(t) ** 1.7

/** A verga, com a cinta de cada ponta. */
export function porVerga(c: ContextoDoMovel, cena: Cena, m: MateriaisDoMastro, v: Verga): void {
  porTora(c, cena, m.madeira, { ...v, raio: (t) => raioDaVerga(t) * v.k, tom: 3.05, projeta: { dist: 5 * v.k, forca: 0.36, suave: 1.6 } })
  for (const t of [-0.965, 0.965]) porCinta(c, cena, m.ferro, v, t * v.a, raioDaVerga(t) * v.k, 2.4 * v.k)
}

/** Os dois cabos que descem do topo do mastro e seguram as pontas da verga. */
export function porAmantilhos(c: ContextoDoMovel, cena: Cena, v: Verga, doMastro: number, raio: number): void {
  for (const lado of [-1, 1]) {
    const caminho = [levarPonto(v, lado * raio * 0.7, doMastro - 3 * v.k), levarPonto(v, lado * v.a * 0.95, -1.5 * v.k)]
    porCorda(c, cena, caminho, 1.05 * v.k, { sem: 3 + lado, projeta: { dist: 3.4 * v.k, forca: 0.3, suave: 1 } })
  }
}

// ---------- o pano ----------

/**
 * Quantos degraus soma a dobra em que o ponto está (`fase`: uma dobra por unidade), num pano que já desce `cai` px por px
 * de través. Cada dobra sobe a pique e desce devagar, e onde uma entra embaixo da outra fica o fundo dela.
 */
export function tomDaDobra(luz: Ponto, fase: number, cai: number): number {
  const onda = fase - Math.floor(fase)
  const sobe = 0.62 * passoSuave(0, 0.08, onda) * passoSuave(0.36, 0.22, onda) - 0.24 * passoSuave(0.24, 0.42, onda) * passoSuave(1, 0.9, onda)
  return 1.05 * degrauDoPlano(luz, 0, sobe - 0.9 * cai) - 0.75 * passoSuave(0.17, 0.02, Math.min(onda, 1 - onda))
}

// ---------- a vela enrolada ----------

const LARGURA_DO_ROLO = 10.6
const NA_PONTA_DO_ROLO = 0.5

interface VelaEnrolada extends Verga {
  /** Onde as tiras de corda apertam o pano (px, no referencial dela). */
  readonly tiras: readonly number[]
}

/** A vela enrolada: gomos de pano cheios entre as tiras, com as dobras que se juntam em cada uma. */
function porVelaEnrolada(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], q: VelaEnrolada): Forma {
  const { a, tiras, sem, k } = q
  const larga = LARGURA_DO_ROLO * k
  /** Quanto a tira aperta o pano em x: 1 em cima dela. */
  const aperto = (x: number): number => {
    let perto = Infinity
    for (const t of tiras) perto = Math.min(perto, Math.abs(x - t))
    return Math.exp(-((perto / (6.5 * k)) ** 2))
  }
  const n = Math.ceil(2 * a) + 3
  const meias = Float32Array.from({ length: n }, (_, i) => {
    const x = i - a - 1
    const cheio = 1 - (1 - NA_PONTA_DO_ROLO) * Math.abs(limitar(x / a, -1, 1)) ** 2.2
    return larga * cheio * (1 - 0.3 * aperto(x)) * (1 + 0.22 * ruido(x * 0.045 + sem, 4))
  })
  const meia = (x: number): number => {
    const f = limitar(x + a + 1, 0, n - 1.001)
    const i = Math.floor(f)
    return meias[i] + (meias[i + 1] - meias[i]) * (f - i)
  }
  const forma = levada({ b: [-a, -larga * 1.15, a, larga * 1.15], d: (x, y) => Math.max((Math.abs(y) - meia(x)) * 0.94, Math.abs(x) - a + (y * y) / (26 * k)) }, q)
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.partes.push(
    c.peca(forma, liso(pano[3]), {
      bisel: 1.4,
      contorno: 0.16,
      semente: 4 + sem,
      projeta: { dist: 4 * k, forca: 0.34, suave: 1.6 },
      textura: pintarNoLugar(q, (x, y, s) => {
        const v = y / meia(x)
        const preso = aperto(x)
        // As dobras correm com o rolo e se juntam embaixo de cada tira; entre duas tiras elas se abrem.
        const fase = v * 1.45 + 1.5 * ruido(x * 0.021 + sem, 1.5) + 0.7 * ruido(x * 0.06 + sem, v * 1.3 + 7)
        const redondo = -inclinacaoDoRolo(v * 0.94) + 0.5 * preso * Math.sin(v * 9 + sem)
        // Na beira o chanfro ainda soma luz: sem este degrau a menos o pano estourava em branco.
        const naBeira = passoSuave(2.4, 0.4, Math.min(meia(x) - Math.abs(y), a - Math.abs(x)))
        porTom(s, pano, 3.3 + tomDaDobra(luz, fase, redondo) + 0.8 * ruido(x * 0.05 + sem, v * 1.7) + 0.35 * ruido(x * 0.4, y * 0.5) - 1.5 * naBeira)
      }),
    }),
  )
  return forma
}

/** Uma tira de corda, em duas voltas, por cima da verga e da vela; `solta` = a sobra pendurada, em px. */
export function porTiraDeCorda(c: ContextoDoMovel, cena: Cena, l: Lugar, k: number, x: number, [cima, baixo]: Ponto, solta: number, sem: number): void {
  const vies = 1.6 * (hash(sem, 1, 2211) - 0.5)
  for (const volta of [-1.7 * k, 1.7 * k]) {
    const caminho = [levarPonto(l, x + volta + vies, cima), levarPonto(l, x + volta + 0.9, cima + (baixo - cima) * 0.3), levarPonto(l, x + volta + 0.9, cima + (baixo - cima) * 0.7), levarPonto(l, x + volta - vies, baixo)]
    porCorda(c, cena, curvaPor(caminho, 3), 1.55 * k, { sem: sem + (volta > 0 ? 1 : 0), projeta: { dist: 1.5 * k, forca: 0.4, suave: 0.8 } })
  }
  if (solta <= 0) return
  const vira = hash(sem, 2, 2211) < 0.5 ? -1 : 1
  const ponta = [levarPonto(l, x, baixo - 2), levarPonto(l, x + vira * 2.5, baixo + solta * 0.45), levarPonto(l, x + vira, baixo + solta * 0.8), levarPonto(l, x + vira * 4.5, baixo + solta)]
  porCorda(c, cena, curvaPor(ponta, 4), 1.15 * k, { sem: sem + 7, projeta: { dist: 3, forca: 0.24, suave: 1.4 } })
}

// ---------- a sombra ----------

const disco = ([cx, cy]: Ponto, r: number): Forma => ({ b: [cx - r, cy - r, cx + r, cy + r], d: (x, y) => Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - r })

/** A sombra do que está no alto do mastro, solta dele: longe, larga e fraca. O borrão da altura inteira a apagava. */
export function sombraDoAlto(cena: Cena, formas: readonly Forma[], casas: number, forca = 0.24): void {
  cena.sombras.push({ forma: paraSombra(formas), z: casas * G, solta: true, suave: 4.5, forca })
}

/** A sombra da tora em pé, do pé ao topo. */
export function sombraDoMastro(cena: Cena, meio: Ponto, raio: number, casas = ALTURA_DO_MASTRO): void {
  cena.sombras.push({ forma: paraSombra([disco(meio, raio * 0.96)]), z: casas * G, forca: 0.26, suave: 3.5 })
}

/** A verga em conta barata, para a sombra. */
export function vergaParaSombra(v: Verga): Forma {
  const r = RAIO_DA_VERGA * v.k
  return levada({ b: [-v.a, -r, v.a, r], d: (x, y) => Math.max(Math.abs(y) - raioDaVerga(limitar(x / v.a, -1, 1)) * v.k, Math.abs(x) - v.a) }, v)
}

// ---------- a peça de partida ----------

/** A pegada em frações da meia largura: o mastro para lá, a verga encostada nele e a vela para cá. */
const LUGAR_DO_MASTRO = -0.27
const LUGAR_DA_VERGA = 0.03
const LUGAR_DA_VELA = 0.31
/** Uma tira de corda por casa de verga. */
const PASSO_DAS_TIRAS = 0.98 * G

/** Os lugares das tiras: aos pares, dos dois lados do mastro, que fica no meio de um gomo. */
function lugaresDasTiras(a: number, k: number): number[] {
  const porLado = Math.max(1, Math.round((a - 14 * k) / (PASSO_DAS_TIRAS * k)))
  const passo = (a - 16 * k) / porLado
  return Array.from({ length: 2 * porLado }, (_, i) => (i < porLado ? -1 : 1) * (passo * ((i % porLado) + 1) - 2 - 5 * hash(i, 3, 2221)))
}

export const montarMastroDeCima: MontarMovel = (c, cena) => {
  const l = novoConves(c)
  const { hw, hh, k } = l
  cena.corDoPiso = ESCURO_DO_MAR
  const m = materiaisDoMastro(c)
  const verga: Verga = { ...dentro(l, 0, LUGAR_DA_VERGA * hh), a: hw - 3, k, sem: 11 }
  const tiras = lugaresDasTiras(verga.a, k)
  porVerga(c, cena, m, verga)
  const rolo = porVelaEnrolada(c, cena, m.pano, { ...dentro(l, 0, LUGAR_DA_VELA * hh), a: verga.a - 11 * k, k, tiras, sem: 5 })
  tiras.forEach((x, i) => {
    const t = Math.abs(x / verga.a)
    porTiraDeCorda(c, cena, l, k, x, [LUGAR_DA_VERGA * hh - raioDaVerga(t) * k - 0.6, LUGAR_DA_VELA * hh + LARGURA_DO_ROLO * k * (0.72 - 0.34 * t ** 2.2)], i % 2 === 0 ? (9 + 5 * hash(i, 5, 2222)) * k : 0, 31 + i * 7)
  })
  const raio = RAIO_DO_MASTRO * k
  porAmantilhos(c, cena, verga, (LUGAR_DO_MASTRO - LUGAR_DA_VERGA) * hh, raio)
  const mastro = levarPonto(l, 0, LUGAR_DO_MASTRO * hh)
  porTopoDoMastro(c, cena, m, mastro, raio, 9, { dist: 7 * k, forca: 0.42, suave: 2.4 })
  sombraDoAlto(cena, [rolo, vergaParaSombra(verga)], ALTURA_DO_MASTRO)
  sombraDoMastro(cena, mastro, raio)
}
