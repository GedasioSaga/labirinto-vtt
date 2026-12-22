/** Fatia da store do mapa: as ÁREAS PRESAS à ficha (`types/mapa/areaPresa.ts`) e os golpes na tela da cena, com desfazer. */
import { lerAreasPresas } from '../../lib/doMapFile/areasDoArquivo'
import { AREA_NOVA, AREAS_PRESAS_MAX } from '../../regras/areaPresa'
import { lerGolpesDaCena, type GolpesDaCena } from '../../regras/visualDoGolpe'
import type { MapData } from '../../types/map'
import type { AreaPresa } from '../../types/mapa/areaPresa'
import { comCampoDoMapa, comFichaTrocada, mesmoConteudo } from './ajudantes'
import type { ContextoDaStore } from './contexto'

type PartesDaArea = Partial<Omit<AreaPresa, 'id'>>

export interface AcoesDasAreasPresas {
  /** Uma área nova na ficha; devolve o id, ou `null` no teto ou sem a ficha. */
  porAreaNaFicha: (tokenId: string, area?: PartesDaArea) => string | null
  /** Troca campos, pelos limites da leitura. `juntar` = o arrasto do deslizante é um passo só. */
  mudarAreaDaFicha: (tokenId: string, areaId: string, troca: PartesDaArea, juntar?: string) => void
  ligarAreaDaFicha: (tokenId: string, areaId: string, sim: boolean) => void
  tirarAreaDaFicha: (tokenId: string, areaId: string) => void
  /** Os golpes na tela da cena; `null` tira o campo (só as habilidades com visual próprio). */
  mudarGolpesDaCena: (golpes: GolpesDaCena | null) => void
}

/** A lista nova passa pela leitura do arquivo: a troca que estragaria uma área (cor ou forma torta) não entra. */
function comAreas(map: MapData, tokenId: string, mudar: (areas: readonly AreaPresa[]) => readonly AreaPresa[]): MapData {
  return comFichaTrocada(map, tokenId, (ficha) => {
    const pedidas = mudar(ficha.areas ?? [])
    const areas = lerAreasPresas(pedidas)
    if (areas.length !== pedidas.length || mesmoConteudo(areas, ficha.areas ?? [])) return ficha
    const { areas: _antes, ...resto } = ficha
    return areas.length === 0 ? resto : { ...resto, areas }
  })
}

export function criarFatiaDasAreasPresas({ get, passoSeMudou }: ContextoDaStore): AcoesDasAreasPresas {
  const mudar = (tokenId: string, areaId: string, troca: PartesDaArea, juntar?: string): void =>
    passoSeMudou((m) => comAreas(m, tokenId, (areas) => areas.map((a) => (a.id === areaId ? { ...a, ...troca } : a))), juntar)
  return {
    porAreaNaFicha: (tokenId, area) => {
      const ficha = get().map.tokens.find((t) => t.id === tokenId)
      if (ficha === undefined || (ficha.areas ?? []).length >= AREAS_PRESAS_MAX) return null
      const antes = get().map
      const id = crypto.randomUUID()
      passoSeMudou((m) => comAreas(m, tokenId, (areas) => [...areas, { ...AREA_NOVA, ...area, id }]))
      return get().map === antes ? null : id
    },
    mudarAreaDaFicha: mudar,
    ligarAreaDaFicha: (tokenId, areaId, sim) => mudar(tokenId, areaId, { desligada: sim ? undefined : true }),
    tirarAreaDaFicha: (tokenId, areaId) => passoSeMudou((m) => comAreas(m, tokenId, (areas) => areas.filter((a) => a.id !== areaId))),
    mudarGolpesDaCena: (golpes) => passoSeMudou((m) => comCampoDoMapa(m, 'golpes', lerGolpesDaCena(golpes))),
  }
}
