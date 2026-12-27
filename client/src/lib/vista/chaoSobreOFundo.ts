/**
 * O CHÃO QUE TAPA O FUNDO DA CENA (26/12/2026): num mapa com uma peça de Chão do tamanho dele, o fundo escolhido só aparece em
 * volta do mapa. O painel avisa e leva à peça; quem a esconde ou apaga é o mestre (`components/fundo/FundoDaCena.tsx`).
 */
import type { FloorPiece, MapData } from '../../types/map'
import { contextoDeCamadas, type CamposDeCamadas } from '../camadas/consulta'
import { compileFloor, pieceDistance } from '../floorSdf'
import { pisoDe } from '../pisos'

/** De quanto do mapa para cima o Chão "cobre o mapa inteiro". */
const QUASE_TODO = 0.85
/** Pontos por lado da amostra: 400 dão a parte coberta com folga de 1%. */
const PONTOS_POR_LADO = 20

type CamposDoMapa = Pick<MapData, 'floor' | 'width' | 'height' | 'grid'> & CamposDeCamadas

/** O id da maior peça do Chão que cobre quase o mapa todo, no piso de baixo (é atrás dele que o fundo fica), ou `null`. */
export function chaoQueCobreOMapa(map: CamposDoMapa): string | null {
  if (!contextoDeCamadas(map).aparece('chao')) return null
  const pecas = map.floor.filter((p) => pisoDe(p) === 0 && p.hidden !== true)
  if (pecas.length === 0) return null
  const chao = compileFloor(pecas)
  const cobertos = new Map<FloorPiece, number>()
  let cobertosAoTodo = 0
  for (let i = 0; i < PONTOS_POR_LADO * PONTOS_POR_LADO; i += 1) {
    const x = (((i % PONTOS_POR_LADO) + 0.5) / PONTOS_POR_LADO) * map.width * map.grid
    const y = ((Math.floor(i / PONTOS_POR_LADO) + 0.5) / PONTOS_POR_LADO) * map.height * map.grid
    if (chao.sample(x, y) > 0) continue
    cobertosAoTodo += 1
    for (const p of pecas) if (p.op === 'add' && pieceDistance(p, x, y) <= 0) cobertos.set(p, (cobertos.get(p) ?? 0) + 1)
  }
  if (cobertosAoTodo < QUASE_TODO * PONTOS_POR_LADO * PONTOS_POR_LADO) return null
  const [maior] = [...cobertos].sort((a, b) => b[1] - a[1])
  return maior?.[0].id ?? null
}
