import { casasAbertas, casasQueAparecem, comCasasMostradas, comPortaDaCasaAberta } from '../regras/cidade/abertas'
import { N } from '../regras/cidade/modelos'
import type { CasasNoApp } from '../net/ponte/casasNaPonte'
import { useAdventureStore } from '../stores/adventureStore'
import { abrirCasa } from '../stores/cidade/abrirCasa'
import { mapaComAsFichasNaMao } from '../stores/mapa/naMaoDoMestre'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'

/** As casas da cidade no app do mestre (P31): a store sabe quais ele abriu; a mesa só conhece telhados. */

const cenasDeFundo = (): { readonly sceneId: string; readonly map: MapData }[] =>
  Object.entries(useAdventureStore.getState().cache).flatMap(([sceneId, slot]) => (slot.status === 'ok' ? [{ sceneId, map: slot.map }] : []))

export const casasNoApp: CasasNoApp = {
  aberta: (mapaId, casa) => {
    const { map } = useMapStore.getState()
    const daqui = map.id === mapaId ? map : cenasDeFundo().find((c) => c.map.id === mapaId)?.map
    return daqui !== undefined && casasAbertas(daqui).some((a) => a.c[N] === casa)
  },
  abrir: (mapaId, casa) => {
    void abrirCasa(casa, mapaId)
  },
  abrirPorta: (mapaId, casa) => {
    const { map, abrirPortaDaCasa } = useMapStore.getState()
    if (map.id === mapaId) {
      abrirPortaDaCasa(casa)
      return
    }
    const cena = cenasDeFundo().find((c) => c.map.id === mapaId)
    if (cena !== undefined) useAdventureStore.getState().updateBackgroundScene(cena.sceneId, (m) => comPortaDaCasaAberta(m, casa))
  },
  marcarVistas: (fichas) => {
    const { map, applyPlayerChange } = useMapStore.getState()
    // A ficha na mão do mestre ainda está, para a mesa, no lugar de onde saiu: a casa por cima da qual ela só passa não conta.
    const daMesa = casasAbertas(map).length === 0 ? map : mapaComAsFichasNaMao(map, fichas())
    const daqui = casasQueAparecem(daMesa, fichas)
    if (daqui.length > 0) applyPlayerChange((m) => comCasasMostradas(m, daqui))
    for (const { sceneId, map: deFundo } of cenasDeFundo()) {
      const dela = casasQueAparecem(deFundo, fichas)
      if (dela.length > 0) useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, (m) => comCasasMostradas(m, dela))
    }
  },
}
