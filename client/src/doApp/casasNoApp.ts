import { casaMostrada, casasAbertas, comCasasMostradas, comPortaDaCasaAberta } from '../regras/cidade/abertas'
import { dentroDoContorno } from '../regras/cidade/contas'
import { N, cantosDaCasa } from '../regras/cidade/modelos'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { CasasNoApp } from '../net/ponte/casasNaPonte'
import { useAdventureStore } from '../stores/adventureStore'
import { abrirCasa } from '../stores/cidade/abrirCasa'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'

/** As casas da cidade no app do mestre (P31): a store sabe quais ele abriu; a mesa só conhece telhados. */

const cenasDeFundo = (): { readonly sceneId: string; readonly map: MapData }[] =>
  Object.entries(useAdventureStore.getState().cache).flatMap(([sceneId, slot]) => (slot.status === 'ok' ? [{ sceneId, map: slot.map }] : []))

/** As casas deste mapa que a mesa passa a ver por dentro agora e ainda não têm a marca. */
function acabaramDeAparecer(map: MapData, fichas: () => ReadonlySet<string>): number[] {
  const semMarca = casasAbertas(map).filter((a) => a.mostrada !== true)
  if (semMarca.length === 0 || map.cidade === undefined) return []
  const { grade } = map.cidade
  const delas = fichas()
  const noTerreo = map.tokens.filter((t) => delas.has(t.id) && pisoDe(t) === 0)
  return semMarca.filter((a) => casaMostrada(map, a) || noTerreo.some((t) => dentroDoContorno(cantosDaCasa(a.c), t.x / grade, t.y / grade))).map((a) => a.c[N])
}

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
    const daqui = acabaramDeAparecer(map, fichas)
    if (daqui.length > 0) applyPlayerChange((m) => comCasasMostradas(m, daqui))
    for (const { sceneId, map: deFundo } of cenasDeFundo()) {
      const dela = acabaramDeAparecer(deFundo, fichas)
      if (dela.length > 0) useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, (m) => comCasasMostradas(m, dela))
    }
  },
}
