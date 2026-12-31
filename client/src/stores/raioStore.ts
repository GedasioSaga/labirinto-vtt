import { create } from 'zustand'
import type { RegionPoint } from '../types/map'

/**
 * O RAIO NA MÃO DO MESTRE (31/12/2026): "Cai um raio aqui" arma, cada clique no mapa solta um, e fica na mão até o botão de novo ou o Esc. Quem
 * diz o que o clique faz é `doApp/useRaiosDaAtmosfera.ts`.
 */
interface RaioNaMao {
  armado: boolean
  armar: (armado: boolean) => void
  cair: (ponto: RegionPoint) => void
}

export const useRaioStore = create<RaioNaMao>()((set, get) => ({
  armado: false,
  armar: (armado) => {
    if (get().armado !== armado) set({ armado })
  },
  cair: () => {},
}))
