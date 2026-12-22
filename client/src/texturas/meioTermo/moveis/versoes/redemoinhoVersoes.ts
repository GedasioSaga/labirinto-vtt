/**
 * As VERSÕES do REDEMOINHO (22/12/2026, item 16 do goal): o raso de rio, os três caracóis miúdos e o de lava. A versão de
 * partida (de mar, com o buraco) é o `montarRedemoinho` de `../redemoinho.ts`.
 *
 * O RASO não tem buraco: são dois braços claros e frouxos que se fecham numa vírgula de espuma, e o fundo do rio aparece
 * por eles. Os CARACÓIS são enfeite: três voltinhas de tamanhos diferentes, soltas na água, e não giram. O de LAVA
 * brilha sozinho e carrega placas de crosta nas costas dos braços; sem elas lia como suco.
 */
import { hash, misturar, rgb } from '../../../ruido'
import type { MontarMovel } from '../contexto'
import type { Caixa, Ponto } from '../formas'
import { ESPUMA, MAR, porEspuma, VOLTA, type Pincelada, type TintaDaEspuma } from '../apoioDoMarBravo'
import { ANIMACAO_DO_REDEMOINHO, crescido, REDEMOINHO_DE_MAR, redemoinhoCom, type RedemoinhoMontado } from '../redemoinho'
import type { VersoesDesenhadas } from '.'

const RASO = redemoinhoCom({
  sem: 29,
  bracos: 2,
  torce: 2.5,
  buraco: 0,
  fora: misturar(MAR.meio, MAR.claro, 0.35),
  dentro: MAR.meio,
  miolo: MAR.meio,
  mancha: 0.42,
  faixas: [[MAR.claro, 0.66], [misturar(MAR.meio, MAR.claro, 0.5), 0.3], [MAR.meio, 0.34]],
  espuma: ESPUMA,
  fios: 74,
  forcaDosFios: 0.62,
})

const DE_LAVA = redemoinhoCom({
  sem: 47,
  bracos: 3,
  torce: 2.8,
  buraco: 27,
  fora: rgb('#c0603a'),
  dentro: rgb('#a5432b'),
  miolo: rgb('#6d2c24'),
  mancha: 0.86,
  faixas: [[rgb('#e6b868'), 0.86], [rgb('#e08050'), 0.72], [rgb('#a5432b'), 0.8]],
  espuma: { fraca: rgb('#e6b868'), crista: rgb('#f0d9a4'), acesa: 1 },
  fios: 84,
  forcaDosFios: 0.55,
  crosta: rgb('#5a3a33'),
  acesa: 1,
})

// ---------- os caracóis ----------

/** Cada caracol: o meio, o raio (px do desenho de 8 x 8 casas), onde a volta começa e para que lado gira. */
const CARACOIS: readonly (readonly [x: number, y: number, raio: number, comeca: number, vira: 1 | -1])[] = [
  [-66, -48, 118, 0.55, 1],
  [106, -30, 82, 0.1, -1],
  [22, 122, 66, 0.82, 1],
]
const VOLTAS_DO_CARACOL = 2.05
/** O raio no fim da volta, em fração do de fora. */
const FIM_DO_CARACOL = 0.09
/** O lombo da onda: em que pedaço da volta (0 a 1) cada lance de espuma vai, e a meia grossura dele (px). */
const LANCES = [[0, 0.33, 2.1], [0.26, 0.58, 3.5], [0.5, 0.8, 3.1], [0.74, 1, 2]] as const
/** As tiras de água clara atrás do lombo: quanto fogem para dentro (fração do raio), a meia grossura (px) e a força. */
const TIRAS = [[-0.07, 3.4, 0.5], [-0.14, 3, 0.4], [-0.21, 2.4, 0.3]] as const
const AGUA_CLARA: TintaDaEspuma = { fraca: MAR.claro, crista: MAR.claro }
const AGUA_FUNDA: TintaDaEspuma = { fraca: MAR.vulto, crista: MAR.vulto }

/**
 * Três voltinhas soltas. Uma espiral de largura igual lia como arame dobrado: cada uma é uma onda, com o vão escuro por
 * dentro, as tiras de água clara atrás do lombo, a espuma em lances e os respingos que ela joga para fora.
 */
const caracois: MontarMovel = (c, cena) => {
  const k = crescido(c)
  const grosso = Math.pow(k, 0.8)
  const limite: Caixa = [-c.hw, -c.hh, c.hw, c.hh]
  const vao: Pincelada[] = []
  const tiras: Pincelada[] = []
  const espuma: Pincelada[] = []
  CARACOIS.forEach(([cx, cy, raio, comeca, vira], i) => {
    const m = grosso * Math.pow(raio / 118, 0.8)
    const h = (j: number, s: number): number => hash(j, i, s)
    /** O pedaço da volta de `de` a `ate` (0 a 1), `foge` do raio para fora. */
    const volta = (de: number, ate: number, foge: number): Ponto[] => {
      const passos = Math.max(2, Math.ceil((ate - de) * VOLTAS_DO_CARACOL * 28))
      return Array.from({ length: passos + 1 }, (_, j): Ponto => {
        const t = de + ((ate - de) * j) / passos
        const r = raio * k * Math.pow(FIM_DO_CARACOL, Math.pow(Math.max(0, t), 0.9)) * (1 + foge)
        const a = comeca * VOLTA + vira * t * VOLTAS_DO_CARACOL * VOLTA
        return [cx * k + Math.cos(a) * r, cy * k + Math.sin(a) * r]
      })
    }
    vao.push({ pontos: volta(0.2, 0.98, -0.2), meia: 9 * m, forca: 0.5, nasce: 0.6, morre: 0.2, sem: 600 + i })
    TIRAS.forEach(([foge, meia, forca], j) => {
      const pontos = volta(0.05 + 0.1 * h(j, 3601), 0.9 - 0.12 * h(j, 3602), foge)
      tiras.push({ pontos, meia: meia * m, forca, nasce: 0.4, morre: 0.35, sem: 610 + i * 7 + j })
    })
    LANCES.forEach(([de, ate, meia], j) => espuma.push({ pontos: volta(de, ate, 0.012 * (h(j, 3603) - 0.5)), meia: meia * m, forca: 0.95, nasce: 0.4, morre: 0.3, sem: 640 + i * 7 + j }))
    // Os fios finos que correm junto, cada um num pedaço da volta.
    for (let j = 0; j < 9; j += 1) {
      const de = 0.62 * h(j, 3611)
      const pontos = volta(de, de + 0.12 + 0.2 * h(j, 3612), -0.26 + 0.4 * h(j, 3613))
      espuma.push({ pontos, meia: 0.85 * grosso, forca: 0.34 + 0.3 * h(j, 3614), nasce: 0.45, morre: 0.45, sem: 670 + i * 11 + j })
    }
    // Os respingos, para fora da onda, em dois ninhos.
    for (let j = 0; j < 9; j += 1) {
      const de = (j < 5 ? 0.13 : 0.36) + 0.09 * h(j, 3621)
      const pontos = volta(de, de + 0.006 + 0.006 * h(j, 3622), 0.05 + 0.11 * h(j, 3623))
      espuma.push({ pontos, meia: (0.8 + 0.9 * h(j, 3624)) * grosso, forca: 0.8, nasce: 0.01, morre: 0.01, sem: 710 + i * 11 + j })
    }
  })
  porEspuma(c, cena, vao, limite, 21, AGUA_FUNDA)
  porEspuma(c, cena, tiras, limite, 22, AGUA_CLARA)
  porEspuma(c, cena, espuma, limite, 23)
}

export const versoesDoRedemoinho: VersoesDesenhadas = { raso: RASO.inteiro, caracois, lava: DE_LAVA.inteiro }

/** As versões que giram, com a camada parada e a que gira de cada uma. Os caracóis são enfeite e ficam parados. */
export const REDEMOINHOS_QUE_GIRAM: Readonly<Record<string, RedemoinhoMontado>> = { mar: REDEMOINHO_DE_MAR, raso: RASO, lava: DE_LAVA }
export { ANIMACAO_DO_REDEMOINHO }
