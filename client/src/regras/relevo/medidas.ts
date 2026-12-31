/** AS MEDIDAS DO RELEVO: os números que a conta, o pintor e o cartão dividem. Vêm do protótipo aprovado (`docs/design/relevo`). Puro. */
import type { BeiraDoRelevo, CaraDoRelevo, MaterialDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo } from '../../types/mapa/relevo'
import type { EscolhasDaErupcao, VulcaoDaMontanha } from '../../types/mapa/vulcao'
import { ruido } from '../caverna/ruido'
import { comprimento, entre, type Ponto } from '../cidade/contas'

export const FUNDO = -5
export const TETO = 20
export const METROS_POR_ALTURA = 1.5
/** Altura dos olhos de quem está de pé: um degrau de 1 não tapa a vista. */
export const ALTURA_DO_OLHO = 1.1

export const BEIRAS: readonly BeiraDoRelevo[] = ['rochosa', 'aPique', 'emDegraus']
/** O número de cada material na malha é a ordem daqui mais 1; 0 é o Automático. */
export const MATERIAIS: readonly MaterialDoRelevo[] = ['grama', 'terra', 'pedra', 'areia', 'neve', 'vulcanica', 'gelo', 'cinza']
export const AUTOMATICO = 0
export const numeroDoMaterial = (m: MaterialDoRelevo | undefined): number => (m === undefined ? AUTOMATICO : MATERIAIS.indexOf(m) + 1)
export const materialDoNumero = (n: number): MaterialDoRelevo | undefined => (n === AUTOMATICO ? undefined : MATERIAIS[n - 1])

export const RAIO_DA_MONTANHA: readonly [number, number] = [5, 40]
export const FUNDO_DO_PENHASCO: readonly [number, number] = [4, 40]
export const ANDARES_MAX = 8
export const MONTANHA_PADRAO: Omit<MontanhaDoRelevo, 'id' | 'tipo' | 'x' | 'y' | 'raio' | 'semente'> = { altura: 9, andares: 3, irregular: 0.5, beira: 'rochosa', escadas: true }
export const PENHASCO_PADRAO: Omit<PenhascoDoRelevo, 'id' | 'tipo' | 'linha' | 'lado'> = { altura: 5, fundo: 14, beira: 'rochosa' }
export const CARA_PADRAO: CaraDoRelevo = { sombra: 1, beiraClara: 1, mato: 0.5, nevoa: 0, veLonge: true }

type NumeroDoVulcao = 'cratera' | 'fundo' | 'rios' | 'larguraDoRio' | 'cinza'
export const LIMITES_DO_VULCAO: Readonly<Record<NumeroDoVulcao, readonly [number, number]>> = { cratera: [0.3, 0.9], fundo: [1, 6], rios: [0, 5], larguraDoRio: [1, 6], cinza: [0, 2.5] }
export const VULCAO_PADRAO: Readonly<Pick<VulcaoDaMontanha, NumeroDoVulcao>> = { cratera: 0.66, fundo: 2, rios: 3, larguraDoRio: 2.5, cinza: 1.6 }
type NumeroDaErupcao = 'forca' | 'duracao' | 'intervalo' | 'quantasPedras' | 'alcance' | 'tempoDaMarca' | 'quantoDano'
/** `quantoDano` vai até onde vai o dano da chuva de fogo (`DANO_DO_CEU`, `lib/ambiente.ts`). */
export const LIMITES_DA_ERUPCAO: Readonly<Record<NumeroDaErupcao, readonly [number, number]>> = { forca: [1, 100], duracao: [4, 60], intervalo: [10, 600], quantasPedras: [1, 100], alcance: [8, 80], tempoDaMarca: [2, 60], quantoDano: [1, 20] } satisfies Partial<Record<keyof EscolhasDaErupcao, readonly [number, number]>>

/** Quadrados de chão que cada passagem gasta por 1 de altura. */
export const COMPRIDO = { rampa: 2, escada: 1 } as const
/** A escada mais estreita que uma ficha sobe em qualquer rumo. */
export const ESTREITA = 1.5
export const LARGA = 4
export const PONTES = { pedra: { vao: 14, desnivel: 2, largura: 2 }, corda: { vao: 24, desnivel: 3, largura: 1.5 } } as const
/** Espaço livre para passar por baixo de uma ponte. */
export const FOLGA_EMBAIXO = 2
/** A diferença de altura que uma perna vence entre dois meios quadrados vizinhos. */
export const DEGRAU_DE_ANDAR = 0.62

const FACE_MAXIMA = 4.2

/** Quantos quadrados de chão a face de uma queda ocupa. É ela, larga, que dá a altura vista de cima. */
export function larguraDaFace(queda: number, beira = 0): number {
  if (beira === 1) return Math.min(FACE_MAXIMA, 0.3 + 0.1 * queda)
  if (beira === 2) return Math.min(FACE_MAXIMA, 1 + 0.4 * queda)
  return entre(0.7 + 0.42 * queda, 0.9, FACE_MAXIMA)
}

/** Que parte da queda já foi vencida a `u` (0 na beira, 1 no pé): em pé no alto, espalhada embaixo. */
export function perfil(u: number, beira = 0, queda = 1): number {
  if (u <= 0) return 0
  if (u >= 1) return 1
  if (beira === 2) {
    const n = Math.max(2, Math.round(queda / 1.5))
    const k = Math.floor(u * n)
    const f = u * n - k
    return (k + (f < 0.45 ? f / 0.45 : 1)) / n
  }
  return 1 - (1 - u) ** 1.7
}

/** O quanto a beira entra e sai da régua da malha, em quadrados. Preso ao lugar: a linha que segura o passo e o pintor usam a mesma conta. */
export const tortoDaBeira = (x: number, y: number): number => ruido(x * 0.5, y * 0.5) * 0.85 + ruido(x * 1.6 + 40, y * 1.6) * 0.36

/** Um ponto na faixa reta de `a` a `b`: `[ao longo, de través, o comprimento dela]`, em quadrados. */
export function naFaixa(a: Ponto, b: Ponto, x: number, y: number): readonly [number, number, number] {
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1e-6
  const ux = (b[0] - a[0]) / l
  const uy = (b[1] - a[1]) / l
  return [(x - a[0]) * ux + (y - a[1]) * uy, (y - a[1]) * ux - (x - a[0]) * uy, l]
}

const comSinal = (v: number): string => (v > 0 ? `+${v}` : String(v))
export const dizerAltura = comSinal
export const metrosDe = (altura: number): string => `${(altura * METROS_POR_ALTURA).toLocaleString('pt-BR')} m`
/** "Queda de 6 (9 m)". */
export const dizerQueda = (altura: number): string => `Queda de ${altura} (${metrosDe(altura)})`
export const NAO_DA_PARA_VER_O_FUNDO = 'Não dá para ver o fundo'
