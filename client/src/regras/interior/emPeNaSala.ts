import type { MapData, Region } from '../../types/map'
import type { RetanguloGirado } from '../posicaoValida'
import { gradeDaSala, noPoligono, type GradeDaSala, type MapaDaGrade } from './gradeDaSala'

/*
 * QUEM ESTÁ DE PÉ NA SALA (24/12/2026, conferência do item 17): o Mobiliar só olhava os objetos, e o armário caía em cima
 * da ficha do grupo e do pino do mestre. A casa de cada um fica reservada (nenhum móvel entra; o caminho entre as portas
 * passa) e a conferência do fim os vê como um objeto que fica. O tapete pode ir por baixo. Puro. Quem chama: `aplicar.ts`,
 * e a miniatura do cartão, para refazer o desenho quando um deles muda de lugar.
 */

/** O mapa como esta regra o lê. */
export type MapaDeQuemEsta = Pick<MapData, 'grid' | 'pins' | 'tokens'>

/** O pé do pino, em casas: a cabeça fica acima dele e desenha por cima dos móveis. */
const LADO_DO_PINO = 0.6
/** A ficha de tamanho 1 toma a casa quase toda; a sobra deixa a cadeira ao lado dela encostar. */
const PARTE_DA_FICHA = 0.9

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

/** Os pinos e as fichas do piso da sala com o centro dentro dela, cada um como a caixa que ocupa no chão. */
export function emPeNaSala(map: MapaDeQuemEsta, sala: Region): RetanguloGirado[] {
  const caixa = (c: { readonly x: number; readonly y: number }, casas: number): RetanguloGirado => ({ x: c.x, y: c.y, largura: casas * map.grid, altura: casas * map.grid, giro: 0 })
  const daSala = (c: { readonly x: number; readonly y: number; readonly piso?: number }): boolean => pisoDe(c) === pisoDe(sala) && noPoligono({ x: c.x, y: c.y }, sala.points)
  return [...map.pins.filter(daSala).map((p) => caixa(p, LADO_DO_PINO)), ...map.tokens.filter(daSala).map((t) => caixa(t, t.size * PARTE_DA_FICHA))]
}

/** A grade com as casas deles reservadas. Sala vazia de gente: a mesma grade. */
export function comQuemEstaDePe(map: MapaDaGrade, grade: GradeDaSala, emPe: readonly RetanguloGirado[]): GradeDaSala {
  if (emPe.length === 0) return grade
  const obstaculos = emPe.map((c, n) => ({ id: `em-pe-${n}`, x: c.x, y: c.y, width: c.largura, height: c.altura, rotation: c.giro }))
  const deles = gradeDaSala(map, grade.salaId, { obstaculos })?.ocupada
  return deles === undefined ? grade : { ...grade, reservada: grade.reservada?.map((v, i) => v | deles[i]) ?? deles }
}

/** Onde está cada um que está de pé na sala, em texto: muda quando um deles entra, sai ou anda dentro dela. */
export function chaveDeQuemEsta(map: MapaDeQuemEsta & Pick<MapData, 'regions'>, salaId: string): string {
  const sala = map.regions.find((r) => r.id === salaId)
  return sala === undefined ? '' : emPeNaSala(map, sala).map((c) => `${c.x},${c.y},${c.largura}`).join(' ')
}
