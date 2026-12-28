/**
 * O DESENHO DO ECO (27/12/2026): a poeira que cai do vão onde algo pesado se mexeu. Grãos de pedra descem do alto da passagem e
 * morrem no chão, e umas nuvens baixas se abrem embaixo deles. Tudo é função do instante, com os mesmos pedaços do estouro do
 * canhão (`lib/canhao/estouroDoTiro.ts`): um quadro atrasado não muda o desenho. Com movimento reduzido, uma nuvem parada.
 */
import type { VaoDoEco } from '../../regras/ecoDoMecanismo'
import { criarPedacos, desenharLista, type Pedaco } from '../canhao/estouroDoTiro'
import { sementeDe, VOLTA, type Camera } from '../canhao/tintaDoCanhao'

/** O eco como a tela o guarda: a do mestre e a da jogadora. */
export interface EcoNaTela {
  readonly id: string
  readonly vaos: readonly VaoDoEco[]
  /** De 0 a 1; ausentes = 1. */
  readonly poeira?: number
  readonly tremor?: number
  readonly som?: number
  /** Quando chegou, no relógio da página (`performance.now`). */
  readonly inicio: number
}

/** Tudo acaba aqui, em s: a animação de ambiente não passa de 5. */
export const DURACAO_DO_ECO_S = 3.5
export const DURACAO_CALMA_S = 1

const GRAOS_POR_VAO = 26
const NUVENS_POR_VAO = 10
/** A poeira passa das pontas do vão, em casas: ela cai do batente. */
const SOBRA_DAS_PONTAS = 0.5
/** De que altura o grão cai, em casas. */
const ALTURA_DO_BATENTE = 1.2
/** Quanto o grão sai da linha do vão, em casas. */
export const ESPALHA = 0.18
/** A nuvem cobre o chão, mas a porta se lê por baixo. */
const FORCA_DA_NUVEM = 0.75
const PEDRAS = ['#8f8a80', '#b9b3a5', '#6f6a61'] as const // literal: os três tons, sorteados

/** Um ponto do vão esticado, em casas: `u` de 0 a 1 de ponta a ponta. */
function noVao([x1, y1, x2, y2]: VaoDoEco, grid: number, u: number, fora: number): { x: number; y: number } {
  const comprimento = Math.max(1, Math.hypot(x2 - x1, y2 - y1))
  const [ex, ey] = [(x2 - x1) / comprimento, (y2 - y1) / comprimento]
  const anda = u * (comprimento + 2 * SOBRA_DAS_PONTAS * grid) - SOBRA_DAS_PONTAS * grid
  return { x: (x1 + ex * anda) / grid - ey * fora, y: (y1 + ey * anda) / grid + ex * fora }
}

/** Os pedaços do eco inteiro, em casas e segundos, sorteados pelo id. `poeira` 0 = nenhum. */
export function pedacosDoEco({ id, vaos, poeira = 1 }: Pick<EcoNaTela, 'id' | 'vaos' | 'poeira'>, grid: number, calmo: boolean): readonly Pedaco[] {
  const { lista, r, solta } = criarPedacos(sementeDe(id))
  if (poeira <= 0) return lista
  for (const vao of vaos) {
    if (calmo) {
      const meio = noVao(vao, grid, 0.5, 0)
      solta({ tipo: 'poeira', ...meio, vida: DURACAO_CALMA_S, r0: 0.7, r1: 0.7, rola: 0 })
      continue
    }
    for (let i = 0; i < Math.round(GRAOS_POR_VAO * poeira); i++) {
      // A maior parte cai com o tranco; o resto escorre depois.
      const vida = 0.45 + r() * 0.35
      solta({
        tipo: 'pedra',
        cor: PEDRAS[Math.floor(r() * PEDRAS.length)],
        ...noVao(vao, grid, r(), (r() - 0.5) * 2 * ESPALHA),
        nasce: 0.05 + r() ** 2 * 1.9,
        vida,
        alt: ALTURA_DO_BATENTE,
        va: -ALTURA_DO_BATENTE / vida,
        r0: 0.025 + r() * 0.045,
        r1: 0,
      })
    }
    const nuvens = Math.round(NUVENS_POR_VAO * poeira)
    for (let i = 0; i < nuvens; i++) {
      const rumo = r() * VOLTA
      const pressa = 0.25 + r() * 0.35
      solta({
        tipo: 'poeira',
        // Uma por trecho, para cobrir o vão de ponta a ponta sem buraco no meio.
        ...noVao(vao, grid, (i + r()) / nuvens, (r() - 0.5) * ESPALHA),
        nasce: 0.35 + r() * 0.9,
        vida: 1.3 + r() * 0.8,
        vx: Math.cos(rumo) * pressa,
        vy: Math.sin(rumo) * pressa,
        r0: 0.18 + r() * 0.14,
        r1: 0.55 + r() * 0.35,
      })
    }
  }
  return lista
}

/** Ainda há o que desenhar `t` s depois de chegar? */
export const ecoVivo = (t: number, calmo: boolean): boolean => t >= 0 && t < (calmo ? DURACAO_CALMA_S : DURACAO_DO_ECO_S)

export function desenharEco(c: CanvasRenderingContext2D, cam: Camera, lista: readonly Pedaco[], grid: number, t: number, poeira = 1): void {
  desenharLista(c, cam, lista, grid * cam.escala, t, FORCA_DA_NUVEM * poeira, 0)
}
