/**
 * O MAIOR CONTORNO QUE O MAPA GUARDA. A leitura do arquivo deixa de fora o que passa daqui; por isso quem cria, soma ou estica pergunta antes e
 * recusa com recado, e nada do que o mestre desenhou some ao reabrir. O maior mapa tem 1.000 quadrados de lado, e a forma pode sair dele. Puro.
 */
import type { FormaDoRelevo } from '../../../types/mapa/relevo'
import type { AreaDoTraco } from '../../formaDoTraco/formaDoTraco'
import { caixaDasVoltas, type Volta } from '../../formaDoTraco/voltas'

const LARGURA = 2400
/** Até onde um ponto pode ficar: um número solto não pode pedir uma malha do tamanho do mundo. */
const LONGE = 8192
const VOLTAS = 4000
/** Uma beira toda picada, na maior largura. */
const PONTOS = 200_000
export const GRANDE_DEMAIS = 'Ficaria grande demais para o mapa guardar: faça a forma menor.'

export function contornoCabe(voltas: readonly Volta[]): boolean {
  if (voltas.length > VOLTAS || voltas.reduce((n, volta) => n + volta.length, 0) > PONTOS) return false
  const caixa = caixaDasVoltas(voltas)
  if (caixa === null) return true
  const [x0, y0, x1, y1] = caixa
  return x1 - x0 <= LARGURA && y1 - y0 <= LARGURA && x0 >= -LONGE && y0 >= -LONGE && x1 <= LONGE && y1 <= LONGE
}

export const areaCabe = (area: AreaDoTraco): boolean => contornoCabe(area.tipo === 'contorno' ? area.voltas : [area.traco])

/** Os contornos que esta forma leva para o arquivo. O pincel, a pintura e o lago são células do mapa: nunca passam dele. */
export function formaCabe(f: FormaDoRelevo): boolean {
  if (f.tipo === 'penhasco') return contornoCabe(f.area ?? [])
  return f.tipo !== 'montanha' || [...(f.andaresDaMao ?? []).map((a) => a.voltas), f.vulcao?.bocaDaMao ?? []].every(contornoCabe)
}
