/**
 * COLUNA TOMBADA (22/12/2026, item 16 do goal, família "Ruína de pedra"): o fuste de pedra deitado, visto de cima. Dá
 * cobertura numa luta e serve de ponte sobre um buraco.
 *
 * Como lê a 25% de zoom: um cilindro claro riscado no comprido, com uma ponta larga (a base) e a outra roída. De perto quem
 * diz "coluna", e não cano nem tora, são quatro coisas: as caneluras fundas com a quina viva entre elas, que apertam para a
 * beira do cilindro; o anel liso em cada emenda, onde os riscos de um tambor não casam com os do outro; a faixa clara no
 * alto da curva; e a boca escura da ponta quebrada em dentes.
 *
 * Aqui ficam a coluna INTEIRA e as peças que as outras quatro usam (o tambor deitado, a base, o caco); elas estão em
 * `versoes/colunaTombadaVersoes.ts`. O raio acompanha a altura da pegada, e o número de tambores, o comprimento: esticar a
 * peça põe mais um tambor, sem esticar as caneluras. Material: `pedra`.
 *
 * O que não serviu: a coluna inteira numa peça só, com as emendas riscadas por cima. Sem o nada de desencontro entre um
 * tambor e outro ela lia como cano novo.
 */
import { hash, type Rgb } from '../../ruido'
import { caixa, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type Projecao } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { inclinacaoDoRolo, luzNaCoisa, tingir, type Risco } from './apoioDosLivrosEPapeis'
import { levada, type Lugar } from './apoioDosCaixotes'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import type { TonsDaPedra } from './pedraPartida'
import { bloco, porPedraCaida, porPedraTalhada, porPedrisco, porTom, racha, tomDoPlano, tonsDaRuina } from './apoioDaRuinaDePedra'

/** A altura do fuste deitado, em casas: a sombra sai dela. */
export const ALTURA_DA_COLUNA_TOMBADA = 0.6
export const FOLGA_DA_COLUNA = 1.4
/** Quanto a base passa do fuste, de cada lado (px), e o comprimento dela. */
const SOBRA_DA_BASE = 3.6
const BASE = { plinto: 6, toro: 6.5, colar: 3 } as const
export const COMPRIDA_DA_BASE = BASE.plinto + BASE.toro + BASE.colar
/** O comprimento de um tambor (px): 0,85 casa. */
const TAMBOR = 48

const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)

// ---------- o tambor ----------

/** `rota` acaba em dentes, com o miolo escuro à vista; `cortada` é o leito liso do tambor. */
export type PontaDoTambor = 'rota' | 'cortada'

export interface Tambor extends Lugar {
  /** O meio comprimento e o raio (px). */
  readonly meio: number
  readonly raio: number
  readonly pontas: readonly [PontaDoTambor, PontaDoTambor]
  /** Quanto ele rolou (rad): onde as caneluras caem. */
  readonly rola: number
  readonly sem: number
  readonly tom?: number
  readonly riscos?: readonly Risco[]
  /** A altura dela, em casas, quando não é a de um fuste no chão. */
  readonly altura?: number
}

const PASSO = (Math.PI * 2) / 18
/** Quanto uma parede da canelura clareia e a outra escurece, e quanto o fundo dela perde de luz. */
const CAVA = 0.95
const FUNDO_DA_CANELURA = 0.2
/** O tamanho do vetor da luz no chão: por ele a parede da canelura sabe quanto da luz a pega de través. */
const LUZ_NO_CHAO = 0.784
const LUZ_DE_CIMA = 0.62
/** A faixa clara no alto da curva: quanto ela soma e a meia largura dela (rad). */
const FAIXA_CLARA = { luz: 0.55, larga: 0.42 } as const
/** Meia largura do anel liso em cada ponta de tambor (px). */
const ANEL = 2.6
/** O fundo do dente da ponta quebrada, em raios, e a faixa do miolo que se vê por ele. */
const DENTE = 0.5
const MIOLO = { beira: 0.12, meio: 0.36 } as const
/** Onde a quebra passa, de um lado ao outro do fuste, e quanto ela entra (0 a 1). */
const ATRAVES: readonly number[] = [-1, -0.72, -0.5, -0.2, 0.08, 0.34, 0.66, 1]
const FEITIOS: readonly (readonly number[])[] = [
  [0.7, 0.34, 0.56, 0.08, 0.3, 0, 0.46, 0.86],
  [0.3, 0.1, 0.42, 0.2, 0.72, 0.5, 0.94, 0.8],
  [0.9, 0.98, 0.6, 0.74, 0.32, 0.4, 0.04, 0.3],
  [0.5, 0.7, 0.2, 0.46, 0.12, 0.66, 0.36, 0.62],
]

function entraEm(feitio: readonly number[], v: number): number {
  let i = 0
  while (i < ATRAVES.length - 2 && v > ATRAVES[i + 1]) i += 1
  const t = limitar((v - ATRAVES[i]) / (ATRAVES[i + 1] - ATRAVES[i]), 0, 1)
  return feitio[i] + (feitio[i + 1] - feitio[i]) * t
}

/** Quanto falta (px) para o fim do tambor em cada ponta, no ponto (x, y) dele. */
type AteAPonta = (x: number, y: number, i: 0 | 1) => number

function pontasDo(t: Tambor): AteAPonta {
  const feitios = [0, 1].map((i) => FEITIOS[Math.floor(hash(t.sem, i, 4701) * FEITIOS.length)])
  return (x, y, i) => {
    const longe = t.meio - (i === 0 ? -x : x)
    return t.pontas[i] === 'cortada' ? longe : longe - entraEm(feitios[i], y / t.raio) * DENTE * t.raio
  }
}

/** O contorno do tambor deitado, no referencial dele. */
function formaDoTambor(t: Tambor, falta: AteAPonta): Forma {
  return {
    b: [-t.meio, -t.raio, t.meio, t.raio],
    d: (x, y) => Math.max(Math.abs(y) - t.raio, -falta(x, y, 0) * 0.85, -falta(x, y, 1) * 0.85),
  }
}

/** Põe um tambor deitado: a sombra, a pedra canelada, os anéis e as pontas. `corte` = o que o esconde em parte. */
export function porTambor(c: ContextoDoMovel, cena: Cena, t: Tambor, tons: TonsDaPedra, projeta?: Projecao, corte?: (f: Forma) => Forma): void {
  const { raio, meio, sem } = t
  const luz = luzNaCoisa(c.giro, t.ang)
  const falta = pontasDo(t)
  const base = levada(formaDoTambor(t, falta), t)
  const forma = corte === undefined ? base : corte(base)
  const daSombra = levada(caixa(-meio + 2, -raio * 0.84, meio - 2, raio * 0.84, 3), t)
  cena.sombras.push(contato(forma), { forma: corte === undefined ? daSombra : corte(daSombra), z: (t.altura ?? ALTURA_DA_COLUNA_TOMBADA) * c.g })
  const grao = texturaDaClasse('pedra')
  const [co, si] = [Math.cos(t.ang), Math.sin(t.ang)]
  const fundo: Rgb = [tons[0][0] * 0.56, tons[0][1] * 0.56, tons[0][2] * 0.56]
  const tom = t.tom ?? 1
  const doLado = ([-1, 1] as const).map((para) => tomDoPlano(luz, -para * 0.85, 0))
  const deTraves = -luz[1] / LUZ_NO_CHAO
  const noAlto = Math.atan(luz[1] / LUZ_DE_CIMA)
  cena.partes.push(
    c.peca(forma, c.m.pedra, {
      tabua: 0,
      eixo: t.ang,
      bisel: 0.6,
      contorno: 0.16,
      semente: 1 + (sem % 997),
      projeta,
      textura: (u, v, x, y, p, s, escala) => {
        if (grao !== null) grao(u, v, x, y, p, s, escala)
        s[3] *= 0.45
        s[6] *= 0.22
        const [dx, dy] = [x - t.x, y - t.y]
        const px = dx * co + dy * si
        const py = dy * co - dx * si + 0.5 * ruido(px * 0.09 + sem, 5.3)
        const w = limitar(py / raio, -0.985, 0.985)
        const th = Math.asin(w)
        const [e0, e1] = [falta(px, py, 0), falta(px, py, 1)]
        const i: 0 | 1 = e0 < e1 ? 0 : 1
        const e = Math.min(e0, e1)
        // O gasto come a quina das caneluras em manchas; o anel da ponta cortada é liso.
        let liso = limitar(ruido(px * 0.055 + sem * 1.3, py * 0.08) * 3.4 - 0.75, 0, 0.7)
        if (t.pontas[i] === 'cortada') liso = Math.max(liso, limitar((ANEL - e) * escala * 0.7 + 0.5, 0, 1))
        // Na beira do cilindro as caneluras apertam até sumir: riscadas ali, viravam franja.
        const largura = PASSO * raio * Math.sqrt(1 - w * w)
        const canela = (1 - liso) * limitar((largura - 1.6) / 2.4, 0, 1)
        const q = (th + t.rola) / PASSO
        const f = q - Math.round(q)
        const daQuina = (0.5 - Math.abs(f)) * largura
        // Cada canelura tem uma parede contra a luz e outra a favor; na quina viva as duas se encontram.
        const daParede = CAVA * 2 * f * deTraves * limitar(daQuina * escala, 0, 1) - FUNDO_DA_CANELURA * (1 - 4 * f * f)
        const doRolo = tomDoPlano(luz, 0, -Math.tan(limitar(th, -1.25, 1.25)))
        const naFaixa = (th - noAlto) / FAIXA_CLARA.larga
        let tomDaqui = 0.86 * doRolo - 0.12 + FAIXA_CLARA.luz * Math.exp(-naFaixa * naFaixa) + daParede * canela + 0.36 * ruido(px * 0.08 + sem, py * 0.1)
        let fio = daQuina < 0.75 ? 0.1 * (1 - daQuina / 0.75) * canela * limitar(0.5 + doRolo * 0.6, 0.12, 1) : 0
        let escurece = 0
        if (t.pontas[i] === 'rota') {
          const faixa = raio * (MIOLO.beira + MIOLO.meio * Math.sqrt(1 - w * w)) * (0.8 + 0.7 * (0.5 + ruido(py * 0.16 + sem, 2.2 + i)))
          const dentro = limitar((faixa - e) * escala * 0.8 + 0.5, 0, 1)
          if (dentro > 0) {
            // O miolo olha para fora e para cima: em facetas, como pedra partida, e escuro no fundo da boca.
            const faceta = Math.round((ruido(px * 0.17 + sem, py * 0.2) + 0.4 * ruido(px * 0.5, py * 0.5 + 3)) * 6) / 6
            tomDaqui += (doLado[i] * 0.4 - 0.42 + 1.7 * faceta - tomDaqui) * dentro
            escurece = dentro * 0.5 * limitar(1.15 - e / faixa, 0, 1)
            fio *= 1 - dentro
          }
          const daBoca = Math.abs(e - faixa - 0.5)
          if (daBoca < 0.9) fio = Math.max(fio, 0.13 * (1 - daBoca / 0.9))
        } else if (e < 1.5) {
          tomDaqui += (doLado[i] - tomDaqui) * 0.7 * limitar((1.5 - e) * escala + 0.2, 0, 1)
        }
        porTom(s, tons, tomDaqui, tom)
        s[3] += fio
        tingir(s, fundo, escurece)
        for (const r of t.riscos ?? []) r(px, py, s, escala)
        semEstourar(s)
      },
    }),
  )
}

// ---------- a base ----------

/** A base deitada: o plinto quadrado, o toro redondo e o colar que entra no fuste. `lugar` = a ponta de fora, no eixo. */
export function porBase(c: ContextoDoMovel, cena: Cena, lugar: Lugar, raio: number, tons: TonsDaPedra, sem: number): void {
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const em = (x: number): Lugar => ({ x: lugar.x + x * co, y: lugar.y + x * si, ang: lugar.ang })
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const largo = raio + SOBRA_DA_BASE
  const { plinto, toro, colar } = BASE
  const doToro = caixa(plinto - 1, -largo + 0.7, plinto + toro, largo - 0.7, toro / 2)
  const doColar = caixa(plinto + toro - 1, -raio - 0.9, plinto + toro + colar, raio + 0.9, 0.8)
  const redonda = levada(uniao(doToro, doColar), lugar)
  const inteira = levada(caixa(0, -largo, plinto + toro, largo, 1), lugar)
  cena.sombras.push(contato(inteira), { forma: inteira, z: ALTURA_DA_COLUNA_TOMBADA * c.g })
  const escuro: Rgb = [tons[0][0] * 0.6, tons[0][1] * 0.6, tons[0][2] * 0.6]
  cena.partes.push(
    c.peca(redonda, c.m.pedra, {
      tabua: 0,
      bisel: 0.6,
      contorno: 0.16,
      semente: 1 + (sem % 997),
      projeta: { dist: 1.8, forca: 0.4, suave: 1 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        const [dx, dy] = [x - lugar.x, y - lugar.y]
        const [px, py] = [dx * co + dy * si, dy * co - dx * si]
        const noToro = px < plinto + toro
        const ao = noToro ? (px - plinto - toro / 2) / (toro / 2) : 0
        const w = py / (noToro ? largo : raio + 0.9)
        const t = tomDoPlano(luz, inclinacaoDoRolo(ao * 0.86), inclinacaoDoRolo(w))
        porTom(s, tons, t + 0.12 + 0.36 * ruido(px * 0.12 + sem, py * 0.09) + 0.3 * ruido(px * 0.6, py * 0.6), 1)
        tingir(s, escuro, 0.75 * Math.max(0, 1 - Math.abs(px - plinto - toro) / 0.7) * Math.min(1, escala))
        semEstourar(s)
      },
    }),
  )
  porPedraTalhada(c, cena, {
    ...em(plinto / 2),
    pontos: bloco(plinto / 2, largo, sem, 0.3),
    tons,
    mat: c.m.pedra,
    sem,
    chanfro: 1.3,
    canto: 0.7,
    roida: 0.4,
    lascas: [{ x: -plinto / 2, y: largo * 0.46, rumo: Math.PI, meia: 3, fundo: 2.4 }, { x: plinto * 0.4, y: -largo * 0.96, rumo: -1, meia: 3, fundo: 2.2 }],
    projeta: { dist: 1.6, forca: 0.4, suave: 0.9 },
  })
}

// ---------- os cacos ----------

/** Um caco de fuste no chão: a pedra partida que ainda tem um pedaço de canelura. */
export function porCaco(c: ContextoDoMovel, cena: Cena, lugar: Lugar, a: number, b: number, tons: TonsDaPedra, sem: number): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const h = (k: number): number => hash(sem, k, 4711)
  const pontos: Ponto[] = [[-a, -b * 0.7], [-a * 0.3, -b], [a * (0.6 + 0.3 * h(0)), -b * 0.92], [a, b * (0.5 * h(1) - 0.3)], [a * 0.5, b], [-a * (0.5 + 0.3 * h(2)), b * 0.86], [-a * 0.92, b * 0.2]]
  porPedraCaida(c, cena, {
    ...lugar,
    pontos,
    partidos: [2, 3, 5, 6],
    larguraDaQuebra: Math.min(2.4, b * 0.34),
    tons,
    mat: c.m.pedra,
    sem,
    alto: 3.4 + b * 0.8,
    chanfro: 1.2,
    canto: 0.5,
    roida: 0.3,
    riscos: b > 4 ? [racha([[-a * 0.94, -0.1 * b], [a * 0.92, -0.2 * b]], luz, tons, 0.62, 0.1)] : [],
  })
}

// ---------- a coluna inteira ----------

/** O raio do fuste para uma pegada: a base dele encosta nas duas beiras compridas. */
export const raioDaColuna = (c: ContextoDoMovel): number => Math.max(5, Math.min(c.hh - FOLGA_DA_COLUNA - SOBRA_DA_BASE, c.w * 0.22))

/** Quanto cada tambor sai do prumo (px e rad); o último, o que partiu, rolou mais. */
const FORA_DO_PRUMO = { y: 1.6, ang: 0.022, ultimo: 0.035 } as const

/** A fila de tambores deitados entre x0 e x1, o primeiro inteiro e o último com a ponta quebrada. */
export function tamboresEmFila(x0: number, x1: number, raio: number, sem: number): Tambor[] {
  const n = Math.max(1, Math.round((x1 - x0) / TAMBOR))
  const pesos = Array.from({ length: n }, (_, i) => 0.86 + 0.3 * hash(i, sem, 4721))
  const soma = pesos.reduce((a, b) => a + b, 0)
  let ao = x0
  return pesos.map((p, i) => {
    const h = (k: number): number => hash(i, sem + k, 4722)
    const l = (p / soma) * (x1 - x0)
    const meio = l / 2 - (i < n - 1 ? 0.35 : 0)
    const t: Tambor = {
      x: ao + meio,
      y: i === 0 ? 0 : (h(1) - 0.5) * FORA_DO_PRUMO.y,
      ang: i === 0 ? 0 : i === n - 1 ? FORA_DO_PRUMO.ultimo : (h(2) - 0.5) * FORA_DO_PRUMO.ang,
      meio,
      raio: raio * (1 - 0.012 * i),
      pontas: ['cortada', i === n - 1 ? 'rota' : 'cortada'],
      rola: (i * 0.41 + h(3) * 0.2) * PASSO,
      sem: sem + i * 13,
      tom: 0.96 + 0.08 * h(4),
    }
    ao += l
    return t
  })
}

/** O escuro entre os tambores: sem ele a fresta deixava ver o chão. */
export function porAlma(c: ContextoDoMovel, cena: Cena, x0: number, x1: number, raio: number, tons: TonsDaPedra): void {
  if (x1 > x0) cena.partes.push(c.peca(caixa(x0, -raio * 0.94, x1, raio * 0.94, 1), { classe: 'liso', rgb: [tons[0][0] * 0.62, tons[0][1] * 0.62, tons[0][2] * 0.62] }, { bisel: 0, contorno: 0, semente: 4 }))
}

export const montarColunaTombada: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const raio = raioDaColuna(c)
  const [x0, x1] = [-c.hw + FOLGA_DA_COLUNA, c.hw - FOLGA_DA_COLUNA]
  const luz = luzNaCoisa(c.giro, 0)
  const fila = tamboresEmFila(x0 + COMPRIDA_DA_BASE - 1, x1, raio, 31)
  porAlma(c, cena, x0 + BASE.plinto, x1 - 1.6 * raio, raio, tons)
  fila.forEach((t, i) => porTambor(c, cena, i === 1 ? { ...t, riscos: [racha([[-2, -raio * 0.98], [1.6, -raio * 0.6], [-0.6, -raio * 0.3], [3.4, raio * 0.06], [1.8, raio * 0.4]], luz, tons, 0.6)] } : t, tons, { dist: 1.4, forca: 0.4, suave: 0.8 }))
  porBase(c, cena, { x: x0, y: 0, ang: 0 }, raio, tons, 47)
  porPedrisco(c, cena, [[x1 - 4, raio * 0.72, 4, 6], [x1 - 5, -raio * 0.86, 3, 3]], tons, 760)
}
