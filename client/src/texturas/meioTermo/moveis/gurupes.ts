/**
 * MASTRO DE PROA DEITADO, o gurupés, visto de cima (22/12/2026, item 16 do goal; Porto e navio, qualquer época): o pau que
 * sai da proa por cima da água. Completa o navio (`navioDeCima.ts`) ou o que o mestre montou com paredes e textura de
 * convés.
 *
 * COMO LÊ A 25%: uma vara comprida que afina até a ponta, com um colar grosso na base e a sombra solta dela na água, do
 * lado de cá: é a sombra longe que diz que ela passa por cima.
 *
 * O COLAR é um anel de madeira em pé, e do alto só se vê a grossura dele: uma peça atravessada, por cima da vara, que faz
 * sombra no começo dela. Com o furo à mostra, a vara lia como canhão ou corneta.
 *
 * As voltas de corda em X são meias voltas de hélice: na beira da vara a corda corre com ela, e no dorso atravessa.
 *
 * Estica no comprimento: a grossura só segue a largura da pegada. As versões estão em `versoes/gurupesVersoes.ts`.
 */
import { passoSuave, rgb, type Rgb } from '../../ruido'
import { caixa, elipse, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { inclinacaoDoRolo, luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { degrauDoPlano, deitadoNaPegada, dentro, ESCURO_DO_MAR, levarPonto, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, porCorda, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { ferroDoMar, porCintaNoPau, porPau, type Pau, type PontaPartida } from './apoioDoNavioDeCima'

/** A altura dele até a água, em casas: a do convés de onde sai. */
export const ALTURA_DO_GURUPES = 1.2

// ---------- as medidas (px do protótipo, na largura de 0,8 casa) ----------

const MEIA_LARGURA_DE_PARTIDA = 0.4 * G
const RAIO_NA_BASE = 16.4
const RAIO_NA_PONTA = 4.4
/** O colar: a grossura dele no comprido da vara e quanto a vara entra por baixo. */
const COLAR = { grosso: 15, entra: 7 } as const

export interface Vara extends Lugar {
  readonly hw: number
  /** Quanto as partes engrossam: 1 na largura de partida. */
  readonly k: number
  readonly pau: Pau
  /** A grossura (px) e o x em cada lugar, da base (0) à ponta inteira (1). */
  readonly raioEm: (q: number) => number
  readonly xEm: (q: number) => number
  readonly luz: Ponto
  readonly madeira: TonsDaMadeira
  readonly ferro: MaterialDaPeca
}

export interface JeitoDaVara {
  /** Quanto do comprimento sobrou, da base para a ponta. */
  readonly ate: number
  readonly partida?: PontaPartida
  /** Quanto a madeira cedeu ao mar (`madeiraDeMar`). */
  readonly lavada: number
  readonly tom: number
}

export function novaVara(c: ContextoDoMovel, { ate, partida, lavada, tom }: JeitoDaVara): Vara {
  const l = deitadoNaPegada(c)
  const k = limitar(l.hh / MEIA_LARGURA_DE_PARTIDA, 0.5, 2.2)
  const [base, ponta] = [-l.hw + COLAR.entra * k, l.hw - 1.5]
  const xEm = (q: number): number => base + (ponta - base) * q
  const raioEm = (q: number): number => (RAIO_NA_PONTA + (RAIO_NA_BASE - RAIO_NA_PONTA) * (1 - limitar(q, 0, 1)) ** 0.88) * k
  const a = (xEm(ate) - base) / 2
  const pau: Pau = {
    ...dentro(l, base + a, 0),
    a,
    raio: (t) => raioEm((ate * (1 + t)) / 2),
    sem: 23,
    tom,
    partida: partida === undefined ? undefined : { ...partida, fundo: partida.fundo * k, cara: partida.cara * k },
  }
  return { x: l.x, y: l.y, ang: l.ang, hw: l.hw, k, pau, raioEm, xEm, luz: luzNaCoisa(c.giro, l.ang), madeira: madeiraDeMar(c.m.madeira, lavada), ferro: ferroDoMar(c.m.ferragens) }
}

/** O colar em pé, visto do alto: roliço de través, em três peças, com um cravo de ferro em cada ponta. */
function porColar(c: ContextoDoMovel, cena: Cena, v: Vara, ferro: MaterialDaPeca): void {
  const { k, luz, madeira: { escada } } = v
  const alto = MEIA_LARGURA_DE_PARTIDA * k - 0.6
  const meia = (COLAR.grosso / 2) * k
  const cx = -v.hw + meia
  const emenda = 0.56 * alto
  cena.partes.push(
    c.peca(levada(caixa(cx - meia, -alto, cx + meia, alto, 5.5 * k), v), liso(escada[4]), {
      bisel: 1.6,
      contorno: 0.24,
      semente: 41,
      projeta: { dist: 5.5 * k, forca: 0.5, suave: 1.8 },
      textura: pintarNoLugar(v, (x, y, s) => {
        const daEmenda = Math.abs(Math.abs(y) - emenda)
        porTom(s, escada, 3.55 + 0.62 * degrauDoPlano(luz, inclinacaoDoRolo((0.84 * (x - cx)) / meia), 0) + 0.85 * veio(y, x, 43) - 1.4 * passoSuave(1, 0.25, daEmenda))
      }),
    }),
  )
  for (const lado of [-1, 1]) cena.partes.push(c.peca(levada(elipse(cx, lado * 0.79 * alto, 2.7 * k, 2.7 * k), v), ferro, { bisel: 1.4, contorno: 0.28, metal: 0.16, tom: 1.1, semente: 45 + lado }))
}

/** Meia volta de corda, vista do alto: na beira ela corre com a vara, e no dorso atravessa. */
export function porMeiaVolta(c: ContextoDoMovel, cena: Cena, v: Vara, q: number, vao: number, grossa: number, sem: number): void {
  const x = v.xEm(q)
  const r = v.raioEm(q) + 0.5
  const caminho = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1].map((t): Ponto => levarPonto(v, x + (vao * t) / 2, r * Math.sin((t * Math.PI) / 2)))
  porCorda(c, cena, caminho, grossa, { sem, tom: 0.95, projeta: { dist: 1.7, forca: 0.42, suave: 0.8 } })
}

/** As voltas de corda cruzadas em X. */
function porVoltasEmX(c: ContextoDoMovel, cena: Cena, v: Vara, lugares: readonly number[]): void {
  lugares.forEach((q, i) => {
    const vao = 17 * v.k
    porMeiaVolta(c, cena, v, q, vao, 1.75 * v.k, 300 + i * 2)
    porMeiaVolta(c, cena, v, q, -vao, 1.75 * v.k, 301 + i * 2)
  })
}

/** A sombra na água: solta, porque ele passa por cima dela. */
export function sombraNaAgua(cena: Cena, formas: readonly Forma[]): void {
  cena.sombras.push({ forma: paraSombra(formas), z: ALTURA_DO_GURUPES * G, solta: true, suave: 4.5, forca: 0.26 })
}

export interface CorpoDaVara {
  readonly ferro?: MaterialDaPeca
  /** Se ela ainda tem a ponta, com a ponteira de ferro. */
  readonly ponta: boolean
  /** Onde ainda há voltas de corda em X, da base (0) à ponta (1). */
  readonly voltas: readonly number[]
}

/** O corpo inteiro: a vara, os ferros, as cordas e o colar por cima do começo dela. */
export function porVara(c: ContextoDoMovel, cena: Cena, v: Vara, { ferro = v.ferro, ponta, voltas }: CorpoDaVara): void {
  cena.corDoPiso = ESCURO_DO_MAR
  const corpo = porPau(c, cena, v.madeira, v.pau)
  for (const q of [0.105, 0.18]) porCintaNoPau(c, cena, ferro, v, v.xEm(q), v.raioEm(q), 3.1 * v.k)
  if (ponta) porCintaNoPau(c, cena, ferro, v, v.xEm(0.972), v.raioEm(0.972), 2.6 * v.k)
  porVoltasEmX(c, cena, v, voltas)
  porColar(c, cena, v, ferro)
  sombraNaAgua(cena, [corpo])
}

export const NO_TERCO_DO_MEIO: readonly number[] = [0.4, 0.5, 0.6]

export const montarGurupes: MontarMovel = (c, cena) => {
  porVara(c, cena, novaVara(c, { ate: 1, lavada: 0.1, tom: 3.15 }), { ponta: true, voltas: NO_TERCO_DO_MEIO })
}

// ---------- o limo ----------

const LIMO_CLARO = rgb('#868d62')
/** Quanto o limo demora para fechar em cada ponta da vara (px): a da base é curta, a do mar rareia. */
const PONTAS_DO_LIMO = { base: 34, mar: 120 } as const

/** O limo que toma um lado da vara: tufos macios que rareiam até o dorso. `lado` = 1 para o de baixo, -1 para o de cima. */
export function porLimo(c: ContextoDoMovel, cena: Cena, v: Vara, limo: Rgb, lado: number): void {
  const { k } = v
  const [x0, x1] = [v.xEm(0.035), v.xEm(0.95)]
  const r0 = RAIO_NA_BASE * k + 1.4
  const emQ = (x: number): number => v.raioEm((x - v.xEm(0)) / (v.xEm(1) - v.xEm(0)))
  const forma: Forma = { b: [x0, -r0, x1, r0], d: (x, y) => Math.max(Math.abs(y) - emQ(x) - 0.5 - 1.6 * ruido(x * 0.16, 3.5), x0 - x, x - x1) }
  cena.partes.push(
    c.peca(levada(forma, v), liso(limo), {
      bisel: 1.6,
      contorno: 0.1,
      semente: 47,
      textura: pintarNoLugar(v, (x, y, s) => {
        const q = (y * lado) / emQ(x)
        const tufo = ruido(x * 0.13 + 4, y * 0.17 + 2)
        // Quanto limo há aqui: muito na beira, tufos soltos no dorso, e lugares do comprimento em que ele quase não pegou.
        const rareia = 1.5 - 1.5 * passoSuave(x0, x0 + PONTAS_DO_LIMO.base * k, x) * passoSuave(x1, x1 - PONTAS_DO_LIMO.mar * k, x)
        const cobre = q - 0.5 - 2.1 * ruido(x * 0.024 + 3, 2.5) + 1.45 * tufo - rareia
        s[5] = 0.9 * passoSuave(-0.12, 0.26, cobre)
        if (s[5] <= 0) return
        tingir(s, LIMO_CLARO, 0.75 * passoSuave(-0.05, 0.28, tufo) * passoSuave(1.05, 0.35, q))
        s[3] += 0.2 * ruido(x * 0.33 + 9, y * 0.36) - 0.24 * passoSuave(0.4, 1, q)
      }),
    }),
  )
}
