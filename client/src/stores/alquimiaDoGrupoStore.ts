import { create } from 'zustand'
import type { AlquimiaDoGrupo } from '../regras/alquimia/grupo'
import { useAdventureStore } from './adventureStore'

/**
 * O CADERNO DE ALQUIMIA DO GRUPO no app (docs/design/alquimia/DESENHO.md): mora na campanha (`Adventure.alquimia`), e a mesa Livre o
 * lê a cada mistura. No mapa sem campanha não há onde gravar: ele fica aqui, e vale enquanto o app está aberto.
 */
const useSemCampanha = create<{ grupo: AlquimiaDoGrupo | undefined }>()(() => ({ grupo: undefined }))

export function alquimiaDoGrupo(): AlquimiaDoGrupo | undefined {
  const { adventure } = useAdventureStore.getState()
  return adventure === null ? useSemCampanha.getState().grupo : adventure.alquimia
}

/** Guarda este mesmo objeto: a sessão o compara por referência para saber a quem mandar o caderno. */
export function guardarAlquimiaDoGrupo(grupo: AlquimiaDoGrupo): void {
  if (useAdventureStore.getState().adventure === null) useSemCampanha.setState({ grupo })
  else useAdventureStore.getState().setAlquimiaDoGrupo(grupo)
}

export function useAlquimiaDoGrupo(): AlquimiaDoGrupo | undefined {
  const daCampanha = useAdventureStore((s) => s.adventure?.alquimia)
  const semCampanha = useAdventureStore((s) => s.adventure === null)
  const solto = useSemCampanha((s) => s.grupo)
  return semCampanha ? solto : daCampanha
}

/** Avisa a cada caderno novo, venha da campanha ou do mapa solto. */
export function assinarAlquimiaDoGrupo(aoMudar: () => void): () => void {
  let antes = alquimiaDoGrupo()
  const conferir = (): void => {
    const agora = alquimiaDoGrupo()
    if (agora === antes) return
    antes = agora
    aoMudar()
  }
  const soltar = [useAdventureStore.subscribe(conferir), useSemCampanha.subscribe(conferir)]
  return () => soltar.forEach((solta) => solta())
}
