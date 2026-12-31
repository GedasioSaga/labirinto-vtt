/**
 * Fatia da store da aventura: a ATMOSFERA DO GRUPO TODO e as guardadas com nome (31/12/2026). Fora do Ctrl+Z da cena, como o período: a troca do
 * grupo tem o Desfazer dela no aviso. Pede Salvar; o mapa sem aventura vira uma.
 */
import { ATMOSFERAS_SALVAS_MAX, NOME_DA_ATMOSFERA_MAX } from '../../regras/atmosfera/leitura'
import type { AtmosferaPorHora, AtmosferaSalva } from '../../types/mapa/atmosfera'
import { mesmoConteudo } from '../mapa/ajudantes'
import type { ContextoDaAventura } from './contexto'

export interface AcoesDaAtmosferaDoGrupo {
  mudarAtmosferaDoGrupo: (mudanca: (antes: AtmosferaPorHora | undefined) => AtmosferaPorHora | undefined) => void
  /** O id novo entra no fim; o mesmo id troca o de antes. `false` = nome vazio ou o teto. */
  guardarAtmosfera: (salva: AtmosferaSalva) => boolean
  apagarAtmosfera: (id: string) => void
}

export function criarFatiaDaAtmosferaDoGrupo({ set, get }: ContextoDaAventura): AcoesDaAtmosferaDoGrupo {
  const comAventura = () => {
    if (get().adventure === null) get().virarAventura(null)
    return get().adventure
  }
  return {
    mudarAtmosferaDoGrupo: (mudanca) => {
      const antes = get().adventure?.atmosfera
      const depois = mudanca(antes)
      if (mesmoConteudo(antes, depois)) return
      const adventure = comAventura()
      if (adventure === null) return
      const { atmosfera: _antes, ...resto } = adventure
      set({ adventure: depois === undefined ? resto : { ...resto, atmosfera: depois }, structureDirty: true })
    },
    guardarAtmosfera: (salva) => {
      const nome = salva.nome.trim().slice(0, NOME_DA_ATMOSFERA_MAX)
      if (nome.length === 0) return false
      const adventure = comAventura()
      if (adventure === null) return false
      const antes = adventure.atmosferas ?? []
      const jaTem = antes.some(({ id }) => id === salva.id)
      if (!jaTem && antes.length >= ATMOSFERAS_SALVAS_MAX) return false
      const nova = { ...salva, nome }
      set({ adventure: { ...adventure, atmosferas: jaTem ? antes.map((a) => (a.id === salva.id ? nova : a)) : [...antes, nova] }, structureDirty: true })
      return true
    },
    apagarAtmosfera: (id) => {
      const { adventure } = get()
      if (adventure === null || !(adventure.atmosferas ?? []).some((a) => a.id === id)) return
      const { atmosferas = [], ...resto } = adventure
      const ficam = atmosferas.filter((a) => a.id !== id)
      set({ adventure: ficam.length === 0 ? resto : { ...resto, atmosferas: ficam }, structureDirty: true })
    },
  }
}
