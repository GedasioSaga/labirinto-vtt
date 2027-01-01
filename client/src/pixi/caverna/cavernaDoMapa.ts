import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { trechosDaCaverna } from '../../regras/caverna/ligacoes'
import { cavernaDoPiso } from '../../regras/caverna/noMapa'
import { SEM, medidaDaMalha } from '../../regras/caverna/malha'
import { salasDaCaverna, type SalaEmCelulas } from '../../regras/caverna/salas'
import { DEGRAU_DE_FABRICA } from '../../regras/relevo/comACaverna'
import type { CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import type { Agua, MapData } from '../../types/map'

/** As salas da última conta: enquanto a mão cava elas são as mesmas, e o pintor nem precisa conferir. */
let ultima: { readonly regions: MapData['regions']; readonly piso: number; readonly grade: number; readonly salas: readonly SalaEmCelulas[] } | null = null

function salasDoAndar(regions: MapData['regions'], piso: number, grade: number): readonly SalaEmCelulas[] {
  if (ultima === null || ultima.regions !== regions || ultima.piso !== piso || ultima.grade !== grade) ultima = { regions, piso, grade, salas: salasDaCaverna(regions, piso, grade) }
  return ultima.salas
}

/** As águas do andar que o mestre está vendo: com a camada Chão escondida, a umidade delas some junto. */
export const aguasAVista = (map: MapData, piso: number): readonly Agua[] => (contextoDeCamadas(map).mestreVe('chao') ? (map.aguas ?? []).filter((a) => pisoDe(a) === piso) : [])

/** A caverna de um andar do mapa do mestre, pronta para pintar; `null` = sem caverna ali. */
export function cavernaDoMapa(map: MapData, piso: number): CavernaParaPintar | null {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return null
  const { grade, grao, aparencia, blocos, enfeites, degrau = DEGRAU_DE_FABRICA } = caverna
  const medida = medidaDaMalha(map, grade)
  return { ...medida, grade, blocos, falta: SEM, grao, aparencia, ...(enfeites === undefined ? {} : { enfeites }), salas: salasDoAndar(map.regions, piso, grade), degrau, passagens: trechosDaCaverna(caverna, medida) }
}
