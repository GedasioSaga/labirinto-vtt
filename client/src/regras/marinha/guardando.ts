/** REFAZER A BASE GUARDANDO O QUE O MESTRE MEXEU: a conta peça a peça é a dos lugares prontos (`../lugares/guardando/`). Puro. */
import { createEmptyMap } from '../../lib/mapFactory'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { BaseNoMapa, EscolhasDaBase } from '../../types/mapa/marinha'
import type { NAO_DA_PARA_GUARDAR } from '../lugares/guardando/lugar'
import { mesmoArranjo, obraGuardando, type ObraQueNasceu } from '../lugares/guardando/obra'
import { levantarABase } from './levantar'
import { comABaseRefeita, type BasePosta } from './montar'
import type { PlantaDaBase } from './obra'

/** A base como nasceu, no mesmo canto de um mapa vazio. `planta` = a das escolhas que ela tem hoje. */
export function baseDeNovo({ width, height, grid, aguas = [] }: MapData, base: BaseNoMapa, planta: PlantaDaBase): ObraQueNasceu {
  let n = 0
  const mar = aguas.find((a) => base.pecas.some((p) => p.id === a.id))
  const { map, base: registro } = levantarABase(createEmptyMap('base', '', width, height, grid), {
    piso: pisoDe(base), escolhas: base, planta, origem: [base.x / grid, base.y / grid], mar: mar === undefined ? null : mar.reto === true ? 'ateABorda' : 'anel', dados: { id: base.id, nome: base.nome },
  }, () => `n${(n += 1)}`)
  return { map, registro }
}

const DA_PLANTA: readonly (keyof EscolhasDaBase)[] = ['tipo', 'jeito', 'tamanho', 'estado', 'entorno', 'predios', 'canhoes', 'semente']

/** `null` = não cabe em lugar nenhum. */
export function baseGuardando(map: MapData, base: BaseNoMapa, nasceu: ObraQueNasceu, escolhas: EscolhasDaBase, planta: PlantaDaBase, novoId: () => string, nome?: string): BasePosta | typeof NAO_DA_PARA_GUARDAR | null {
  const feita = obraGuardando<BaseNoMapa>({
    map, ref: { qual: 'base', id: base.id }, nasceu, mesmaPlanta: mesmoArranjo<EscolhasDaBase>(base, escolhas, DA_PLANTA),
    refazer: (limpo) => {
      const posta = comABaseRefeita(limpo, base, escolhas, planta, novoId, nome)
      return posta === null ? null : { map: posta.map, registro: posta.base, avisos: posta.avisos }
    },
  })
  if (feita === null || typeof feita === 'string') return feita
  // A marca é a da base recém-feita: com algo dele guardado as duas não batem, e Refazer continua perguntando.
  const nova: BaseNoMapa = { ...feita.registro, pecas: feita.registro.pecas as BaseNoMapa['pecas'] } // as: as peças são as da base nova e as da antiga
  return { map: { ...feita.map, basesDaMarinha: feita.map.basesDaMarinha?.map((b) => (b.id === base.id ? nova : b)) }, base: nova, avisos: feita.avisos }
}
