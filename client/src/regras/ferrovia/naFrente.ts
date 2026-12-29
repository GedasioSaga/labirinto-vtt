/**
 * QUEM ESTÁ NO TRILHO (28/12/2026): o carro da ponta é empurrado pela linha e o que se mede é o contorno dele, porque na curva o canto
 * varre para fora e a linha sozinha não contaria isso. A conta do protótipo aprovado. Pura.
 */
import type { RegionPoint } from '../../types/map'
import { assentar, larguraNaLinha, type PoseDoVagao } from './composicao'
import { maisPerto } from './linha'
import type { FaixaDoPercurso, Percurso } from './percurso'

export interface FichaNoCaminho extends RegionPoint {
  id: string
  /** Metade do lado da ficha, em px. */
  raio: number
}

/** O trem para com este espaço até a pessoa, em casas. */
export const ENCOSTO = 0.4
/** Mais perto que isto do carro passando, a pessoa está no caminho, em casas. */
export const RASPA = 0.2
/** Quanto do corpo pode encostar no trem de quem está em pé ao lado dele, em casas: nem é pego, nem precisa de aviso. */
export const ENCOSTADA = 0.25
/** De quanto em quanto o carro é empurrado na conta, em casas. */
const PASSO = 0.3
const MENOR_ALCANCE = 6

/** Quanto falta entre o contorno do carro e a borda da ficha, em px. Negativo = em cima. */
export function folgaDoCarro(p: Pick<PoseDoVagao, 'x' | 'y' | 'ang' | 'comprimento' | 'largura'>, ficha: Omit<FichaNoCaminho, 'id'>): number {
  const [dx, dy] = [ficha.x - p.x, ficha.y - p.y]
  const [c, s] = [Math.cos(p.ang), Math.sin(p.ang)]
  const lx = Math.abs(dx * c + dy * s) - p.comprimento / 2
  const ly = Math.abs(dy * c - dx * s) - p.largura / 2
  return (lx > 0 || ly > 0 ? Math.hypot(Math.max(lx, 0), Math.max(ly, 0)) : Math.max(lx, ly)) - ficha.raio
}

/** Nenhum trem desta linha pega uma ficha de `raio` px neste ponto. `foraDaConta`: as faixas do percurso em que a linha não conta. */
export function longeDaLinha(percurso: Percurso, p: RegionPoint, raio: number, grid: number, foraDaConta: readonly FaixaDoPercurso[] = []): boolean {
  const perto = maisPerto(percurso.linha, p)
  if (perto === null) return true
  const { s, distancia } = perto
  return distancia >= (larguraNaLinha(percurso) / 2 + RASPA) * grid + raio || foraDaConta.some(([de, ate]) => s >= de && s <= ate)
}

/** Até onde olhar, em casas, para dar tempo de parar. */
export const alcanceDoOlhar = (velocidade: number, freio: number): number => Math.max(MENOR_ALCANCE, (velocidade * velocidade) / (2 * freio) + 3)

export interface NoCaminho {
  ficha: FichaNoCaminho
  /** Quantos px faltam até o carro parar encostado nela. */
  falta: number
}

/**
 * Cada ficha no caminho, na ordem em que vieram. `lado`: para que lado do percurso o trem anda. `raspa` (casas): mais perto que isto do
 * carro, a ficha conta; negativo = só com esse tanto dela debaixo dele.
 */
export function quemEstaNoCaminho(percurso: Percurso, ponta: PoseDoVagao, rumo: 1 | -1, lado: 1 | -1, fichas: readonly FichaNoCaminho[], alcance: number, grid: number, raspa = RASPA): NoCaminho[] {
  const poses = new Map<number, PoseDoVagao>()
  const adiante = (s: number): PoseDoVagao => assentar(percurso, ponta, ponta.frente + lado * s, rumo)
  const adianteGuardado = (k: number): PoseDoVagao => {
    const antes = poses.get(k)
    if (antes !== undefined) return antes
    const nova = adiante(k * PASSO * grid)
    poses.set(k, nova)
    return nova
  }
  const encosto = ENCOSTO * grid
  const achadas: NoCaminho[] = []
  for (const ficha of fichas) {
    if (Math.hypot(ficha.x - ponta.x, ficha.y - ponta.y) > (alcance + 1) * grid + ponta.comprimento + ficha.raio) continue
    const folga = (pose: PoseDoVagao): number => folgaDoCarro(pose, ficha)
    let falta: number | null = null
    const passosDoAlcance = Math.ceil(alcance / PASSO)
    const passosDoCarro = Math.ceil(ponta.comprimento / grid / PASSO)
    for (let k = 0; k <= passosDoAlcance + (falta === null ? 0 : passosDoCarro); k += 1) {
      const g = folga(adianteGuardado(k))
      if (falta === null && g <= encosto) {
        // Entre o passo anterior e este: a metade, nove vezes.
        let [a, b] = [Math.max(0, k - 1) * PASSO * grid, k * PASSO * grid]
        for (let volta = 0; k > 0 && volta < 9; volta += 1) {
          const meio = (a + b) / 2
          if (folga(adiante(meio)) <= encosto) b = meio
          else a = meio
        }
        falta = a
      }
      if (falta !== null && g < raspa * grid) {
        achadas.push({ ficha, falta })
        break
      }
    }
  }
  return achadas
}

/** A primeira ficha no caminho; empatadas, a que veio antes na lista. */
export function quemEstaNaFrente(...caminho: Parameters<typeof quemEstaNoCaminho>): NoCaminho | null {
  return quemEstaNoCaminho(...caminho).reduce<NoCaminho | null>((antes, esta) => (antes === null || esta.falta < antes.falta ? esta : antes), null)
}
