/**
 * O RAIO QUE A LINHA PEDE (28/12/2026): com trem na linha, quem manda é o maior vagão dele; sem trem, o vagão gordo da bitola
 * (`raioPedido`). É a régua do vermelho no mapa, do aviso do painel e do "Abrir as curvas". Pura.
 */
import type { MapData } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import type { TipoDeVagao } from '../../types/mapa/trens'
import { ENGATE, escalaDoCarro, MEDIDAS } from './composicao'
import { caminhoDoTrem } from './fila'
import { raioPedido } from './linha'
import { percursoDoTrem } from './percurso'

/** O raio que este carro pede, em casas: a mesma conta do protótipo (`raioPedido`), com o tamanho dele. */
export function raioDoCarro(tipo: TipoDeVagao, bitola: number): number {
  const { comprimento, largura } = MEDIDAS[tipo]
  return (escalaDoCarro(tipo, bitola) * (comprimento + ENGATE)) / (2 * Math.asin(0.95 / (largura - 0.6)))
}

/** Em casas. O mapa é sempre o da store, e nunca a prévia de um arrasto: o caminho do trem fica guardado pela lista de linhas. */
export function raioPedidoNaLinha({ trilhos, trens = [], grid }: Pick<MapData, 'trilhos' | 'trens' | 'grid'>, trilho: Pick<Trilho, 'id' | 'bitola'>): number {
  const percurso = trens.length === 0 ? null : percursoDoTrem(trilhos, trilho.id, grid)
  const carros = percurso === null ? [] : trens.filter((t) => caminhoDoTrem(trilhos, t, grid) === percurso).flatMap((t) => t.vagoes)
  return carros.length === 0 ? raioPedido(trilho.bitola) : Math.max(...carros.map((v) => raioDoCarro(v.tipo, trilho.bitola)))
}
