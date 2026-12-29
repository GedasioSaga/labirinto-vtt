import { acertarAvisoDeFora } from './mapa/avisoDeFora'
import { useMapStore } from './mapStore'

/** Espera o arrasto parar: refazer a conta a cada movimento do ponteiro pesaria num mapa cheio. */
const ESPERA_MS = 150

/** Mantém o aviso de fora do mapa verdadeiro: o Ctrl+Z, o Trazer e a troca de mapa o tiram da tela. Devolve o desligar. */
export function vigiarOAvisoDeFora(): () => void {
  let relogio: ReturnType<typeof setTimeout> | undefined
  const parar = useMapStore.subscribe(
    (state) => state.map,
    () => {
      clearTimeout(relogio)
      relogio = setTimeout(() => acertarAvisoDeFora(useMapStore.getState().map), ESPERA_MS)
    },
  )
  return () => {
    clearTimeout(relogio)
    parar()
  }
}
