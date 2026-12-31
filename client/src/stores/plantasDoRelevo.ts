/**
 * A ÚLTIMA ESCOLHA DO MESTRE para as árvores, o mato e as pedras do relevo (31/12/2026): o próximo relevo, em outro piso ou em outro mapa, nasce
 * com ela. Preferência deste computador: localStorage, nunca no arquivo do mapa nem na rede.
 */
import { create } from 'zustand'
import { ehNumeroFinito, isRecord } from '../lib/fio/validar'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { plantasDaCara, type PlantaDoRelevo, type PlantasDoRelevo } from '../regras/relevo/plantas'
import type { CaraDoRelevo } from '../types/mapa/relevo'

export const CHAVE_DAS_PLANTAS_DO_RELEVO = 'lb-relevo-plantas'
const PLANTAS: readonly PlantaDoRelevo[] = ['arvores', 'mato', 'pedras']

/** O que nunca foi escolhido fica de fora, e nasce com o padrão do programa. */
type Escolhidas = Partial<PlantasDoRelevo>

function lerDoComputador(): Escolhidas {
  try {
    const lido: unknown = JSON.parse(localStorage.getItem(CHAVE_DAS_PLANTAS_DO_RELEVO) ?? '{}')
    if (!isRecord(lido)) return {}
    const escolhidas: Partial<Record<PlantaDoRelevo, number>> = {}
    for (const planta of PLANTAS) {
      const v = lido[planta]
      if (ehNumeroFinito(v) && v >= 0 && v <= 1) escolhidas[planta] = v
    }
    return escolhidas
  } catch {
    return {}
  }
}

function gravarNoComputador(escolhidas: Escolhidas): void {
  try {
    localStorage.setItem(CHAVE_DAS_PLANTAS_DO_RELEVO, JSON.stringify(escolhidas))
  } catch {
    // Sem lugar para gravar: a escolha vale enquanto o programa estiver aberto.
  }
}

interface PlantasDaMao {
  escolhidas: Escolhidas
  /** Quantas árvores havia quando a chave foi desligada: ligada de novo, ela volta a esse tanto. */
  arvoresDeAntes: number
  escolher: (planta: PlantaDoRelevo, valor: number) => void
  guardarAsArvores: (quantas: number) => void
}

export const usePlantasDoRelevo = create<PlantasDaMao>((set) => ({
  escolhidas: lerDoComputador(),
  arvoresDeAntes: CARA_PADRAO.mato,
  escolher: (planta, valor) => set((s) => {
    const escolhidas = { ...s.escolhidas, [planta]: valor }
    gravarNoComputador(escolhidas)
    return { escolhidas }
  }),
  guardarAsArvores: (arvoresDeAntes) => set({ arvoresDeAntes }),
}))

/** O que vale num andar: a cara do relevo dele; sem relevo ainda (`undefined`), a escolha com que o primeiro vai nascer. */
export const plantasEmVigor = (cara: CaraDoRelevo | undefined, escolhidas: Escolhidas): PlantasDoRelevo => plantasDaCara(cara ?? { ...plantasDaCara(CARA_PADRAO), ...escolhidas })
