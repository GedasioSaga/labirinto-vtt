/**
 * ONDE CADA UM ESTÁ, para a tela (Cidade viva, parte 2, B8): a lista de `regras/populacao/ondeEsta.ts` com a gente viva da store, refeita a
 * cada 2 s enquanto quem a usa está na tela, e o "Ir" do mapa. A lista "Onde cada um está" e o "Achar" do Censo usam esta mesma conta.
 */
import { useEffect, useMemo, useReducer } from 'react'
import { mapObjectKey, mapObjectOf } from '../../lib/mapObjects'
import { horaDaCena } from '../../lib/periodo'
import { type DestinoDoIr, ondeCadaUmEsta, type OndeCadaUm, type OndeEsta } from '../../regras/populacao/ondeEsta'
import { ondeCadaUmEstaria } from '../../regras/populacao/ondeEstaria'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useFollowStore } from '../../stores/followStore'
import { framePlace, goToMapObject } from '../../stores/mapObjectNavigation'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida, cenasDaVida, useVidaStore } from '../../stores/vidaStore'
import type { Periodo } from '../../types/map'
import type { Cidade } from '../../types/populacao'

/** De quanto em quanto tempo a lista se refaz. A gente anda a cada 0,4 s: mais depressa que isto, a linha pularia debaixo do ponteiro. */
const REFAZ_A_CADA_MS = 2000

const VAZIA: OndeCadaUm = { pessoas: [], gente: [] }

/**
 * A lista de agora ou, com `hora` diferente da da cena aberta (`horaDaCena`), a do que cada um faria nela. O relógio só existe com a tela aberta; mudou a cidade, a zona
 * pintada, uma casa ou a cena, ela se refaz na hora.
 */
export function useOndeCadaUmEsta(cidade: Cidade, hora?: Periodo): OndeCadaUm {
  const doGrupo = useAdventureStore(periodoDaSessao)
  const daqui = horaDaCena({ periodoFixo: useMapStore((s) => s.map.periodoFixo) }, doGrupo)
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const sceneId = useAdventureStore((s) => s.activeSceneId)
  const gente = useMapStore((s) => s.map.gente)
  const moradia = useMapStore((s) => s.map.moradia)
  const [vez, refazer] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const relogio = setInterval(refazer, REFAZ_A_CADA_MS)
    return () => clearInterval(relogio)
  }, [])
  // `vez`, `sceneId`, `gente` e `moradia` só dizem quando refazer: as cenas e quem anda nelas são lidos das stores.
  return useMemo(() => {
    if (populacao === undefined) return VAZIA
    if (hora !== undefined && hora !== daqui) return ondeCadaUmEstaria(cidade, populacao, cenasDaVida(), hora)
    const vivos = useVidaStore.getState().gente
    return ondeCadaUmEsta(cidade, populacao, cenasDaVida().map((c) => ({ ...c, gente: vivos.get(c.sceneId) ?? [] })), doGrupo)
  }, [cidade, populacao, sceneId, gente, moradia, vez, hora, doGrupo, daqui])
}

/** Onde o morador está neste instante: a lista tem até 2 s, e ele anda. */
function ondeAnda(sceneId: string, destino: Extract<DestinoDoIr, { tipo: 'morador' }>): { x: number; y: number; piso: number } {
  const f = useVidaStore.getState().gente.get(sceneId)?.find(({ morador }) => morador?.casa === destino.casa && morador.n === destino.n)
  return f?.morador === undefined ? destino : { x: f.x, y: f.y, piso: f.morador.piso }
}

/** Leva o mapa até lá: na cena aberta escolhe a ficha ou enquadra a Sala; noutra, abre a cena no ponto e no piso dela. */
export function irAteOLugar({ sceneId, destino }: OndeEsta): void {
  if (destino === null) return
  const nesta = sceneId === cenaAbertaDaVida()
  if (nesta && destino.tipo === 'sala') {
    framePlace(destino.sala)
    return
  }
  if (nesta && destino.tipo === 'ficha') {
    const ficha = mapObjectOf(useMapStore.getState().map, mapObjectKey('token', destino.tokenId))
    if (ficha !== null) goToMapObject(ficha)
    return
  }
  const { x, y, piso } = destino.tipo === 'morador' ? ondeAnda(sceneId, destino) : destino
  // Escolher para onde olhar desliga o Seguir, como o "Ir até lá" das fichas.
  useFollowStore.getState().stop()
  useAdventureStore.getState().goToPointNoPiso(nesta ? null : sceneId, { x, y }, piso)
}
