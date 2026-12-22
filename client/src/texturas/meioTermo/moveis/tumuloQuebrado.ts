/**
 * TÚMULO EM DEGRAUS (22/12/2026, item 16, família Lápides e túmulos): a caixa de túmulo vista de cima, três retângulos um
 * dentro do outro: o degrau de blocos, a moldura e a tampa lisa e polida no meio.
 *
 * Usa-se: no meio do cemitério, na cripta, no mausoléu, na capela. O grupo que volta depois troca a versão: o que estava
 * inteiro amanhece arrombado.
 *
 * Como lê a 25% de zoom: um retângulo comprido de cinza-azulado dentro de dois cinzas-esverdeados, com uma CRUZ de haste
 * comprida. A metade da tampa do lado da luz é mais clara: é o reflexo do céu na pedra polida. Só com ele, sem a cruz, o túmulo
 * lia como claraboia. Os degraus moram no chão e criaram líquen, por isso são mais verdes que a tampa.
 *
 * Cada degrau entra 0,1 casa e joga sombra no de baixo; a altura vem daí e do fio claro da quina, e não de contorno.
 *
 * Cinco desenhos, e é a TAMPA que conta o que aconteceu: inteira, trincada, em cacos no lugar, com um buraco, ou no chão; a cruz
 * se parte com ela, e é o desencontro dos traços que mostra o quanto cada caco andou. Os
 * degraus são os mesmos em todos (`porDegraus`), para a troca de versão no meio do jogo não fazer o túmulo pular.
 *
 * Material: `pedra`.
 */
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao } from './motor'
import { limitar01 } from '../../ruido'
import { luzNaCoisa, type Risco } from './apoioDosLivrosEPapeis'
import { porPedraTalhada, tonsDaRuina, type Lasca, type PedraTalhada } from './apoioDaRuinaDePedra'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import type { TonsDaPedra } from './pedraPartida'
import { esverdeados, gravado, levarPontos, musgo, rebaixado, type Sinal } from './apoioDasLapidesETumulos'

const PI = Math.PI
/** Quanto cada degrau entra (px) e a folga até a beira da pegada. */
const DEGRAU = 0.1 * G
const FOLGA = 0.8
/** O líquen dos dois degraus: o de baixo mais tomado. */
const LIQUEN_DE_BAIXO = 0.32
const LIQUEN_DE_CIMA = 0.2
/** A emenda e o friso cavam menos que um sinal. */
const FORCA_DA_EMENDA = 0.6
/** A altura da sombra do degrau de fora (px): a tampa está para dentro, e a sombra dela cai nos degraus. */
const ALTURA_DO_DEGRAU = 13
export const NO_DEGRAU: Projecao = { dist: 3.4, forca: 0.46, suave: 1.2 }

/** O tamanho em que o túmulo está, contra a pegada de partida (1 = 1 x 2 casas), e os meios lados de cada retângulo. */
export interface MedidasDoTumulo {
  readonly k: number
  readonly fora: Ponto
  readonly moldura: Ponto
  readonly tampa: Ponto
}

export function medidasDoTumulo(c: ContextoDoMovel): MedidasDoTumulo {
  const k = Math.min(c.w / G, c.h / (2 * G))
  const noDegrau = (i: number): Ponto => [c.hw - (FOLGA + i * DEGRAU) * k, c.hh - (FOLGA + i * DEGRAU) * k]
  return { k, fora: noDegrau(0), moldura: noDegrau(1), tampa: noDegrau(2) }
}

/** O túmulo pronto para receber a tampa: os meios lados dela, o tamanho, a luz e os tons da pedra. */
export interface Tumulo {
  readonly a: number
  readonly b: number
  readonly k: number
  readonly luz: Ponto
  readonly tons: TonsDaPedra
}

const retangulo = (a: number, b: number): Ponto[] => [[-a, -b], [a, -b], [a, b], [-a, b]]

/** As emendas dos blocos: riscos retos que cortam o degrau de fora a fora. */
function emendas(a0: number, b0: number, a1: number, b1: number): Sinal {
  const deLado = (lado: 1 | -1, vs: readonly number[]): Ponto[][] => vs.map((v) => [[lado * a0, v * b0], [lado * a1, v * b0]])
  const deTopo = (lado: 1 | -1, us: readonly number[]): Ponto[][] => us.map((u) => [[u * a0, lado * b0], [u * a0, lado * b1]])
  return [...deLado(-1, [-0.72, -0.3, 0.16, 0.62]), ...deLado(1, [-0.56, -0.08, 0.36, 0.76]), ...deTopo(-1, [-0.34, 0.42]), ...deTopo(1, [0.12])]
}

/** Os dois degraus, com a sombra no chão. `riscos` = o que passa da tampa para eles (a areia, a trinca). Devolve onde a tampa assenta. */
export function porDegraus(c: ContextoDoMovel, cena: Cena, riscos: readonly Risco[] = []): Tumulo {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const { k, fora: [a0, b0], moldura: [a1, b1], tampa: [a, b] } = medidasDoTumulo(c)
  const luz = luzNaCoisa(c.giro, 0)
  const tons = tonsDaRuina(c.m.pedra)
  const doChao = esverdeados(tons, LIQUEN_DE_BAIXO)
  const daMoldura = esverdeados(tons, LIQUEN_DE_CIMA)
  const pe = caixa(-a0, -b0, a0, b0, 0.8)
  cena.sombras.push(contato(pe), { forma: pe, z: ALTURA_DO_DEGRAU * k })

  const lascas: readonly Lasca[] = [
    { x: -a0, y: b0 * 0.44, rumo: PI, meia: 3.2 * k, fundo: 2.2 * k },
    { x: a0 * 0.6, y: -b0, rumo: -PI / 2, meia: 2.8 * k, fundo: 1.8 * k },
    { x: a0, y: b0 * 0.9, rumo: 0.5, meia: 3.6 * k, fundo: 3 * k },
  ]
  const nosCantos = (px: number, py: number): number => 0.66 - Math.min(Math.hypot(px + a0, py - b0), Math.hypot(px - a0, py + b0) * 1.3) / (11 * k)
  porPedraTalhada(c, cena, { x: 0, y: 0, ang: 0, pontos: retangulo(a0, b0), tons: doChao, mat: c.m.pedra, sem: 101, tom: 0.98, chanfro: 1.7 * k, canto: 0.8 * k, roida: 0.4 * k, lascas, riscos: [gravado(emendas(a0, b0, a1, b1), 0.4 * k, luz, doChao, FORCA_DA_EMENDA), musgo(nosCantos, 103), ...riscos] })

  // A moldura: quatro pedras cortadas em meia-esquadria, um tom acima do degrau.
  const quinas: Sinal = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]): Ponto[] => [[u * a1, v * b1], [u * a, v * b]])
  porPedraTalhada(c, cena, { x: 0, y: 0, ang: 0, pontos: retangulo(a1, b1), tons: daMoldura, mat: c.m.pedra, sem: 105, tom: 1.02, chanfro: 1.9 * k, canto: 0.6 * k, roida: 0.3 * k, projeta: { ...NO_DEGRAU, dist: NO_DEGRAU.dist * k }, riscos: [gravado(quinas, 0.38 * k, luz, daMoldura, FORCA_DA_EMENDA), ...riscos] })
  return { a, b, k, luz, tons }
}

/** Quanto a metade do céu clareia a pedra polida, o quanto a outra escurece e o quanto o corte entre elas ondula (px). */
const LUZ_DO_REFLEXO = 0.15
const SOMBRA_DO_REFLEXO = 0.06
const ONDA_DO_CORTE = 3

/**
 * O reflexo do céu na tampa polida: a metade do lado da luz mais clara, cortada em diagonal, com o corte vivo mas torto de
 * mão. Com uma segunda faixa fina ao lado, a tampa lia como vidraça; com a passagem larga, o reflexo sumia a 64 px por casa.
 */
export function reflexo([lx, ly]: Ponto, k = 1): Risco {
  const l = Math.hypot(lx, ly) || 1
  const [ux, uy] = [lx / l, ly / l]
  return (px, py, s, escala) => {
    const [x, y] = [px / k, py / k]
    const claro = limitar01((x * ux + y * uy + ONDA_DO_CORTE * ruido(x * 0.08, y * 0.08 + 4)) * escala * 0.5 + 0.5)
    s[3] += LUZ_DO_REFLEXO * claro - SOMBRA_DO_REFLEXO * (1 - claro)
  }
}

/** O friso cavado perto da beira da tampa. */
export const friso = ({ a, b, k, luz, tons }: Pick<Tumulo, 'a' | 'b' | 'k' | 'luz' | 'tons'>): Risco => {
  const [u, v] = [a - 4 * k, b - 4 * k]
  return gravado([[[-u, -v], [u, -v]], [[u, -v], [u, v]], [[u, v], [-u, v]], [[-u, v], [-u, -v]]], 0.4 * k, luz, tons, FORCA_DA_EMENDA)
}

/** Meia cruz, do alto ao pé (px na pegada de partida): os braços abrem para a ponta, a haste é comprida e o pé tem dois degraus. */
const MEIA_CRUZ: readonly Ponto[] = [[3.1, -34], [1.6, -22.8], [9, -24.4], [9, -17.6], [1.6, -19.2], [1.8, 26.6], [5, 26.6], [5, 30.4], [8.6, 30.4], [8.6, 34.4]]
const FUNDO_DA_CRUZ = 0.9

/** A cruz das lajes de túmulo antigas, rebaixada na tampa. Riscada em linha fina e com o anel no encontro, ela lia como mira. */
export const cruz = ({ k, luz, tons }: Pick<Tumulo, 'k' | 'luz' | 'tons'>): Risco => {
  const inteira = [...MEIA_CRUZ, ...[...MEIA_CRUZ].reverse().map(([x, y]): Ponto => [-x, y])]
  return rebaixado(poligono(levarPontos(inteira, 0, 0, 0, k)), FUNDO_DA_CRUZ * k, luz, tons)
}

/** Tudo o que está na face da tampa, no lugar dela. */
export const faceDaTampa = (t: Tumulo): readonly Risco[] => [reflexo(t.luz, t.k), friso(t), cruz(t)]

/** A tampa polida, assentada na moldura. `mais` troca o que a versão quiser. */
export function porTampaDoTumulo(c: ContextoDoMovel, cena: Cena, t: Tumulo, mais: Partial<PedraTalhada> = {}, corte?: (f: Forma) => Forma): void {
  const { a, b, k, tons } = t
  porPedraTalhada(
    c,
    cena,
    { x: 0, y: 0, ang: 0, pontos: retangulo(a, b), tons, mat: c.m.pedra, sem: 111, chanfro: 2.3 * k, canto: 0.7 * k, roida: 0.25 * k, projeta: { ...NO_DEGRAU, dist: NO_DEGRAU.dist * k }, ...mais, riscos: [...faceDaTampa(t), ...(mais.riscos ?? [])] },
    corte,
  )
}

/** Inteiro: a tampa lisa, com uma lasca só no canto do pé. */
export const montarTumuloQuebrado: MontarMovel = (c, cena) => {
  const t = porDegraus(c, cena)
  porTampaDoTumulo(c, cena, t, { lascas: [{ x: t.a, y: t.b * 0.93, rumo: 0.7, meia: 3 * t.k, fundo: 2.4 * t.k }] })
}
