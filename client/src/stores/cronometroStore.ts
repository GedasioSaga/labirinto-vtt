import { create } from 'zustand'
import {
  ajustarCronometro,
  comecarCronometro,
  CRONOMETROS_MAX,
  cronometrosParaGuardar,
  marcarZerado,
  novoCronometro,
  pausarCronometro,
  type Cronometro,
  type DadosDoCronometroNovo,
} from '../regras/cronometro'
import { useAdventureStore } from './adventureStore'
import { gravarCronometrosDaMesa, lerCronometrosDaMesa } from './mesaDaSalaNoApp'

/**
 * OS CRONÔMETROS DA SESSÃO (plano das mecânicas novas, seção 5). Estado da
 * sessão, não do mapa: não entra no desfazer. Vai à mesa da aventura
 * (`adventure.json`, chave `mesa.cronometros`) sempre pausado: a cada ação do
 * mestre (criar, começar, pausar, ajustar, segurar, parar), no zero e no Salvar
 * (`guardarNaMesa`, de `doApp/arquivoDoEditor.tsx`). O relógio andando sozinho
 * não grava: a aventura não fica por salvar. Ao abrir a aventura, volta pausado.
 *
 * Quem escreve é a tela do mestre (`components/painelDaSala/Cronometro.tsx`,
 * pela fachada `servicos/cronometro.ts`) e o vigia do zero. Quem lê para a rede
 * é `net/ponte/cronometroNaPonte.ts`. A regra é `regras/cronometro.ts`.
 */

export type DadosDoCronometroNaTela = Omit<DadosDoCronometroNovo, 'id'>

interface CronometroState {
  lista: Cronometro[]
  /** Cria parado. Devolve o id, ou `null` com 3 já na lista. */
  criar: (dados: DadosDoCronometroNaTela, agora: number) => string | null
  comecar: (id: string, agora: number) => void
  pausar: (id: string, agora: number) => void
  /** +30 s / −30 s. */
  ajustar: (id: string, deltaMs: number, agora: number) => void
  /** "Segurar": liga e desliga. Ao zerar segurado, nenhuma ação dispara. */
  segurar: (id: string, segurar: boolean, agora: number) => void
  /** "Parar": tira da lista (e da tela dos jogadores). */
  parar: (id: string, agora: number) => void
  /** O vigia viu chegar a zero: marca, para não disparar de novo. */
  marcarZerados: (ids: readonly string[], agora: number) => void
  /** Grava na mesa da aventura aberta, pausado, com o restante de agora. */
  guardarNaMesa: (agora: number) => void
}

let sequencia = 0
function novoId(agora: number): string {
  sequencia += 1
  return `cr_${agora.toString(36)}_${sequencia}`
}

function guardar(lista: readonly Cronometro[], agora: number): void {
  gravarCronometrosDaMesa(cronometrosParaGuardar(lista, agora))
}

export const useCronometroStore = create<CronometroState>()((set, get) => {
  /** Troca um da lista pelo id e grava. */
  const trocar = (id: string, agora: number, mudar: (cronometro: Cronometro) => Cronometro) => {
    const lista = get().lista
    if (!lista.some((cronometro) => cronometro.id === id)) return
    const nova = lista.map((cronometro) => (cronometro.id === id ? mudar(cronometro) : cronometro))
    set({ lista: nova })
    guardar(nova, agora)
  }

  return {
    lista: lerCronometrosDaMesa(),

    criar: (dados, agora) => {
      const lista = get().lista
      if (lista.length >= CRONOMETROS_MAX) return null
      const id = novoId(agora)
      const nova = [...lista, novoCronometro({ ...dados, id })]
      set({ lista: nova })
      guardar(nova, agora)
      return id
    },
    comecar: (id, agora) => trocar(id, agora, (cronometro) => comecarCronometro(cronometro, agora)),
    pausar: (id, agora) => trocar(id, agora, (cronometro) => pausarCronometro(cronometro, agora)),
    ajustar: (id, deltaMs, agora) => trocar(id, agora, (cronometro) => ajustarCronometro(cronometro, deltaMs, agora)),
    segurar: (id, segurar, agora) => trocar(id, agora, (cronometro) => ({ ...cronometro, segurar })),
    parar: (id, agora) => {
      const lista = get().lista
      const nova = lista.filter((cronometro) => cronometro.id !== id)
      if (nova.length === lista.length) return
      set({ lista: nova })
      guardar(nova, agora)
    },
    marcarZerados: (ids, agora) => {
      const zerar = new Set(ids)
      const lista = get().lista
      if (!lista.some((cronometro) => zerar.has(cronometro.id))) return
      const nova = lista.map((cronometro) => (zerar.has(cronometro.id) ? marcarZerado(cronometro) : cronometro))
      set({ lista: nova })
      guardar(nova, agora)
    },
    guardarNaMesa: (agora) => guardar(get().lista, agora),
  }
})

// A aventura abriu, fechou ou trocou: os cronômetros são os da mesa dela, pausados.
// Só pelo id: o Salvar não pode trocar a lista viva pela gravada.
useAdventureStore.subscribe((agora, antes) => {
  if (agora.adventure?.id === antes.adventure?.id) return
  useCronometroStore.setState({ lista: lerCronometrosDaMesa() })
})
