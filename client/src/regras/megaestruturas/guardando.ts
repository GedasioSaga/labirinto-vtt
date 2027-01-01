/** REFAZER A MEGAESTRUTURA GUARDANDO O QUE O MESTRE MEXEU: a conta peça a peça é a dos lugares prontos (`../lugares/guardando/`). Puro. */
import { createEmptyMap } from '../../lib/mapFactory'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { EscolhasDaMega, MegaNoMapa } from '../../types/mapa/megaestruturas'
import type { NAO_DA_PARA_GUARDAR } from '../lugares/guardando/lugar'
import { mesmoArranjo, obraGuardando, type ObraQueNasceu } from '../lugares/guardando/obra'
import { levantarAMega } from './levantar'
import { comAMegaRefeita, type MegaPosta } from './montar'
import type { PlantaDaMega } from './obra'

/** Ela como nasceu, no mesmo canto de um mapa vazio. `planta` = a das escolhas que ela tem hoje. */
export function megaDeNovo({ width, height, grid }: MapData, mega: MegaNoMapa, planta: PlantaDaMega): ObraQueNasceu {
  let n = 0
  const { map, mega: registro } = levantarAMega(createEmptyMap('mega', '', width, height, grid), { piso: pisoDe(mega), escolhas: mega, planta, origem: [mega.x / grid, mega.y / grid], dados: { id: mega.id, nome: mega.nome } }, () => `n${(n += 1)}`)
  return { map, registro }
}

const DA_PLANTA: readonly (keyof EscolhasDaMega)[] = ['tipo', 'tamanho', 'andares', 'material', 'estado', 'canhoes', 'chamines', 'comportas', 'base', 'semente']

/** `null` = não cabe em lugar nenhum. */
export function megaGuardando(map: MapData, mega: MegaNoMapa, nasceu: ObraQueNasceu, escolhas: EscolhasDaMega, planta: PlantaDaMega, novoId: () => string, nome?: string): MegaPosta | typeof NAO_DA_PARA_GUARDAR | null {
  const feita = obraGuardando<MegaNoMapa>({
    map, ref: { qual: 'mega', id: mega.id }, nasceu, mesmaPlanta: mesmoArranjo<EscolhasDaMega>(mega, escolhas, DA_PLANTA),
    refazer: (limpo) => {
      const posta = comAMegaRefeita(limpo, mega, escolhas, planta, novoId, nome)
      return posta === null ? null : { map: posta.map, registro: posta.mega, avisos: posta.avisos }
    },
  })
  if (feita === null || typeof feita === 'string') return feita
  // A marca é a da recém-feita: com algo dele guardado as duas não batem, e Refazer continua perguntando.
  const nova: MegaNoMapa = { ...feita.registro, pecas: feita.registro.pecas as MegaNoMapa['pecas'] } // as: as peças são as da nova e as da antiga, que são deste tipo
  return { map: { ...feita.map, megaestruturas: feita.map.megaestruturas?.map((m) => (m.id === mega.id ? nova : m)) }, mega: nova, avisos: feita.avisos }
}
