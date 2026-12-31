import { create } from 'zustand'
import { simplificarAnel } from '../lib/agua/pincel'
import { AREAS_DE_RAIOS_MAX, PONTOS_DA_AREA_MAX } from '../regras/atmosfera/limites'
import { areaNova, formaDoArrasto, formaServe } from '../regras/atmosfera/raiosNaArea'
import type { RegionPoint } from '../types/map'
import type { AreaDeRaios, TipoDaForma } from '../types/mapa/raiosNaArea'
import { useMapStore } from './mapStore'
import { useRaioStore } from './raioStore'
import { useToastStore } from './toastStore'

/**
 * OS RAIOS NUMA ÁREA, NESTA SESSÃO (31/12/2026): qual forma está na mão, qual área está escolhida e em quais está caindo raio. As áreas moram no
 * mapa (`MapData.areasDeRaios`); o que está chovendo, só aqui, e por isso todas abrem paradas. Quem faz o raio cair é `doApp/useRaiosNaArea.ts`.
 */
export interface Chovendo {
  readonly mapId: string
  readonly areaId: string
  /** Quando ela para sozinha, em ms. `null` = só quando o mestre parar. */
  readonly ate: number | null
}

/** O traço de agora, em px de mundo: o primeiro ponto é onde o botão desceu. */
export type CaminhoDoTraco = readonly RegionPoint[]

interface EstadoDosRaiosNaArea {
  /** A forma que o próximo arrasto marca; `null` = nada na mão. */
  naMao: TipoDaForma | null
  traco: CaminhoDoTraco | null
  escolhida: string | null
  chovendo: readonly Chovendo[]
  pegar: (forma: TipoDaForma | null) => void
  comecarTraco: (ponto: RegionPoint) => void
  seguirTraco: (ponto: RegionPoint) => void
  /** Solta: a área nasce, já chovendo. Menor que uma casa, nada nasce e a forma continua na mão. */
  soltarTraco: () => void
  largarTraco: () => void
  escolher: (areaId: string | null) => void
  comecar: (mapId: string, area: Pick<AreaDeRaios, 'id' | 'duraS'>) => void
  parar: (mapId: string, areaId: string) => void
  pararTodas: () => void
}

const CHEIO = `Esta cena já tem ${AREAS_DE_RAIOS_MAX} áreas de raios. Apague uma para marcar outra.`
/** Quanto o contorno à mão pode sair do traço para guardar menos pontos, em casas. */
const FOLGA_DO_CONTORNO = 0.12

/** A cena já tem todas as áreas que guarda; quem ia marcar outra fica sabendo. */
function cheia(): boolean {
  if ((useMapStore.getState().map.areasDeRaios ?? []).length < AREAS_DE_RAIOS_MAX) return false
  useToastStore.getState().push('info', CHEIO)
  return true
}

const eEsta = (mapId: string, areaId: string) => (c: Chovendo): boolean => c.mapId === mapId && c.areaId === areaId

export const useRaiosNaAreaStore = create<EstadoDosRaiosNaArea>()((set, get) => ({
  naMao: null,
  traco: null,
  escolhida: null,
  chovendo: [],
  pegar: (naMao) => {
    if (naMao !== null && cheia()) return
    // Um clique no mapa é de um só: ou solta um raio, ou marca uma área.
    if (naMao !== null) useRaioStore.getState().armar(false)
    set({ naMao, traco: null })
  },
  comecarTraco: (ponto) => set({ traco: [ponto] }),
  seguirTraco: (ponto) => {
    const { traco, naMao } = get()
    if (traco === null) return
    set({ traco: naMao === 'mao' ? [...traco, ponto] : [traco[0], ponto] })
  },
  soltarTraco: () => {
    const { traco, naMao, comecar } = get()
    if (traco === null || naMao === null) return
    const { map, pisoAtivo, mudarAreasDeRaios } = useMapStore.getState()
    const contorno = naMao === 'mao' ? simplificarAnel(traco, map.grid * FOLGA_DO_CONTORNO).slice(0, PONTOS_DA_AREA_MAX) : traco
    const forma = formaDoArrasto(naMao, contorno)
    if (!formaServe(forma, map.grid) || cheia()) {
      set({ traco: null })
      return
    }
    const area = areaNova(crypto.randomUUID(), forma, pisoAtivo)
    mudarAreasDeRaios((antes) => [...antes, area])
    set({ traco: null, naMao: null, escolhida: area.id })
    comecar(map.id, area)
  },
  largarTraco: () => set({ traco: null, naMao: null }),
  escolher: (escolhida) => set({ escolhida }),
  comecar: (mapId, { id, duraS }) => {
    const nova: Chovendo = { mapId, areaId: id, ate: duraS === undefined ? null : Date.now() + duraS * 1000 }
    set((s) => ({ chovendo: [...s.chovendo.filter((c) => !eEsta(mapId, id)(c)), nova] }))
  },
  parar: (mapId, areaId) => {
    if (get().chovendo.some(eEsta(mapId, areaId))) set((s) => ({ chovendo: s.chovendo.filter((c) => !eEsta(mapId, areaId)(c)) }))
  },
  pararTodas: () => set({ chovendo: [] }),
}))
