import { create } from 'zustand'
import type { CadernoNaTela } from '../regras/alquimia/bancadaLivre'

/**
 * O CADERNO DE ALQUIMIA DO GRUPO (25/12/2026) longe da mesa: a conexão guarda o que o mestre mandou (`state.cadernoDeAlquimia`), e a
 * tela o espelha aqui para "Minhas pistas" o ler sem passar por todo o painel, como os verbetes. `null` = nada descoberto ainda.
 */
export const useCadernoNaTela = create<{ caderno: CadernoNaTela | null }>()(() => ({ caderno: null }))
