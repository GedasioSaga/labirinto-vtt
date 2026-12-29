/**
 * SAIA DO TRILHO (28/12/2026): quem o trem alcança dentro do tempo do aviso, e de que lado ele vem. O trem que ainda está no túnel ou numa
 * linha oculta não avisa ninguém: o aviso contaria que há um trem ali. O que só uma jogadora não pode ver é cortado depois, pelo caminho
 * (`net/sessao/trensNaSessao.ts`). Avisar não é ferir: dano nenhum sai daqui. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { pontasNoPercurso, type PoseDoVagao } from './composicao'
import { lugarNaLinha } from './linha'
import { ENCOSTADA, ENCOSTO, quemEstaNoCaminho, type FichaNoCaminho } from './naFrente'
import type { Percurso } from './percurso'
import { andaEm, type EstadoDoTrem } from './trem'

/** 0 = de cima, e segue no sentido do relógio: a ordem de `LADOS_DO_SOM`. */
export const LADOS = 8

/** Quem tem só `ENCOSTADA` debaixo do trem não é avisada, e a conta do ângulo erra no último algarismo: a folga, em casas, é dela. */
const DEBAIXO_DE_VERDADE = ENCOSTADA + 0.01

export interface FichaAvisada {
  tokenId: string
  /** De que lado o trem vem, visto dela: de 0 a `LADOS` - 1. */
  lado: number
  /** O trilho entre a ponta do trem e ela, um ponto por casa. */
  caminho: readonly RegionPoint[]
}

/** De que lado `de` fica, visto de `ate`. */
export function ladoDe(de: RegionPoint, ate: RegionPoint): number {
  const volta = Math.atan2(de.x - ate.x, ate.y - de.y) / (2 * Math.PI)
  return ((Math.round(volta * LADOS) % LADOS) + LADOS) % LADOS
}

/** `carros` e `estado`: os de agora, com o trem andando. */
export function quemAvisar(percurso: Percurso, trem: Pick<Trem, 'velocidade' | 'aviso'>, carros: readonly PoseDoVagao[], estado: EstadoDoTrem, fichas: readonly FichaNoCaminho[], grid: number): FichaAvisada[] {
  const ponta = carros[estado.dir === 1 ? 0 : carros.length - 1]
  if (trem.aviso === undefined || ponta === undefined || estado.v <= 0 || fichas.length === 0) return []
  const { linha, escondido } = percurso
  const lado = estado.rumo * estado.dir === 1 ? 1 : -1
  const alcance = andaEm(estado, trem.velocidade, trem.aviso.antesS)
  const pontas = pontasNoPercurso(carros, estado.rumo)
  const daPonta = estado.dir === 1 ? pontas.nariz : pontas.cauda
  // Na volta fechada o caminho pode passar pelo começo da medida: a faixa conta também uma volta antes e uma depois.
  const voltas = linha.fechada ? [-linha.total, 0, linha.total] : [0]
  // Quem o trem só raspa o faz parar, e não é avisado: o aviso é de quem ele pegaria.
  return quemEstaNoCaminho(percurso, ponta, estado.rumo, lado, fichas, alcance, grid, -DEBAIXO_DE_VERDADE).flatMap(({ ficha, falta }): FichaAvisada[] => {
    if (falta > alcance * grid) return []
    const ate = falta + ENCOSTO * grid + ficha.raio
    const [a, b] = [Math.min(daPonta, daPonta + lado * ate), Math.max(daPonta, daPonta + lado * ate)]
    if (escondido.some(([de, fim]) => voltas.some((volta) => a < fim + volta && b > de + volta))) return []
    const casas = Math.ceil(ate / grid)
    const caminho = Array.from({ length: casas + 1 }, (_, k) => lugarNaLinha(linha, daPonta + lado * Math.min(ate, k * grid))).map(({ x, y }) => ({ x, y }))
    return [{ tokenId: ficha.id, lado: ladoDe(caminho[0], ficha), caminho }]
  })
}
