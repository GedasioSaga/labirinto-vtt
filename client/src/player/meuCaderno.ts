import type { MapData, RegionPoint } from '../types/map'
import type { Exploration } from '../lib/exploration'

/**
 * AS CENAS QUE O JOGADOR CONHECE, guardadas pela conexão (`knownScenes`).
 *
 * Era a memória do "Baixar meu caderno" (o `.html` levado para casa), que saiu
 * junto com a aba Caderno em 02/12/2026 (pedido do dono: "serve para nada").
 * Sobrou só o que `playerConnection.ts` ainda chama; o recorte para tirar o
 * resto (`knownScenes` e `keptNotebook` na conexão, e então este arquivo) está
 * em docs/design/itens-rework/PLANO.md, seção "Troca com NPC e fim do Caderno".
 *
 * Nada é pedido ao host. Tudo sai do que o recorte (`lib/fogFilter.ts`) já
 * entregou a este jogador. Da cena guardada fica só a PLANTA (chão, salas,
 * paredes, portas, traços) e as fichas DELE.
 */

/** A planta da cena como o recorte a mandou: só o estático. */
export type PlantaLembrada = Pick<MapData, 'width' | 'height' | 'grid' | 'background' | 'floor' | 'floorStyle' | 'regions' | 'walls' | 'lines' | 'markers'>

/** Uma cena que o jogador conhece, com a última memória que o host mandou dela. */
export interface CenaLembrada {
  /** Só para achar a cena de novo na volta; nunca vai para o arquivo. */
  mapId: string
  planta: PlantaLembrada
  explored: Exploration | undefined
  /**
   * Visão do último snapshot, SÓ da cena em que ele está agora. Ao sair ela
   * zera: o pedaço de zona que o pincel mostrava "não vira memória"
   * (`fogFilter.ts`, `sentVision`), e o arquivo segue a mesma regra.
   */
  vision: RegionPoint[][]
  /** Zonas ocultas ativas: preto por cima, como na tela. */
  concealed: RegionPoint[][]
  /** Onde as fichas DELE estavam na última vez que ele viu esta cena. */
  minhasFichas: { x: number; y: number; size: number }[]
  /** A cena do último snapshot: onde ele está (ou estava quando a sala fechou). Só uma é. */
  atual: boolean
}

/** O que chega num snapshot, do jeito que `playerConnection` já tem. */
export interface SnapshotDaCena {
  map: MapData
  vision: RegionPoint[][]
  explored: Exploration | undefined
  concealed: RegionPoint[][]
  ownTokens: readonly string[]
}

/** Teto de cenas guardadas no aparelho: passou, sai a mais antiga. Uma torre de 12 andares cabe com folga. */
export const CADERNO_MAX_CENAS = 40

const SEM_VISAO: RegionPoint[][] = []

/**
 * Guarda (ou atualiza) a cena do snapshot. A ordem é a da PRIMEIRA chegada:
 * voltar à Cena 1 não a renumera. As outras cenas perdem a visão ao vivo.
 * Snapshot sem memória (`explored` ausente) mantém a que já estava guardada.
 */
export function lembrarCena(cenas: readonly CenaLembrada[], snap: SnapshotDaCena): CenaLembrada[] {
  const { map } = snap
  const anterior = cenas.find((c) => c.mapId === map.id)
  const donas = new Set(snap.ownTokens)
  const cena: CenaLembrada = {
    mapId: map.id,
    planta: {
      width: map.width,
      height: map.height,
      grid: map.grid,
      background: map.background,
      floor: map.floor,
      floorStyle: map.floorStyle,
      regions: map.regions,
      walls: map.walls,
      lines: map.lines,
      markers: map.markers,
    },
    explored: snap.explored ?? anterior?.explored,
    vision: snap.vision,
    concealed: snap.concealed,
    minhasFichas: map.tokens.filter((t) => donas.has(t.id)).map((t) => ({ x: t.x, y: t.y, size: t.size })),
    atual: true,
  }
  const outras = cenas.map((c) => (c.mapId === map.id || (!c.atual && c.vision.length === 0) ? c : { ...c, vision: SEM_VISAO, atual: false }))
  const lista = anterior === undefined ? [...outras, cena] : outras.map((c) => (c.mapId === map.id ? cena : c))
  return lista.length > CADERNO_MAX_CENAS ? lista.slice(lista.length - CADERNO_MAX_CENAS) : lista
}
