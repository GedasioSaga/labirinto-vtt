/**
 * Fatia da store da aventura: a TRAVESSIA de uma ficha entre cenas — o
 * `transferToken` (mapa e desfazer das duas cenas juntos, fora do Ctrl+Z) e o
 * "Levar para…" do mestre (`carryToken`), que acha o assento lá e solta a
 * seleção daqui.
 */
import { pisoDe } from '../../lib/pisos'
import { comAsCasasDeQuemVaiABordo, travessiaDaFicha, type SceneHistory } from '../../lib/travessiaDaFicha'
import { tamanhoAoEntrar } from '../../lib/tamanhoAoEntrar'
import { arrivalPoint, arrivalSpot } from '../../lib/pinTravel'
import { cenasDeDentro } from '../../lib/veiculo/mapaDeDentro'
import { comDestinosAcertados } from '../../lib/veiculo/pinosQueViajam'
import { removeSelectionItem, selectionHas, type SelectionItem } from '../../lib/selectionModel'
import { useMapStore } from '../mapStore'
import { quemSenta } from '../../regras/assentoDoCorpo'
import type { MapData } from '../../types/map'
import type { AdventureState, SceneSlot } from './estado'
import { cenasCarregadas } from './seletores'
import type { ContextoDaAventura } from './contexto'

/**
 * O contexto da fatia da travessia: o da store mais o acerto dos bonecos da
 * cena de fundo (MOCHILA NA FICHA), que mora em `adventureStore.ts`.
 */
export interface ContextoDaTravessia extends ContextoDaAventura {
  /** A cena de fundo `sceneId` mudou desde `before`: liga, desliga ou separa os bonecos das fichas nela. */
  syncBonecosNaCenaDeFundo: (sceneId: string, before: MapData) => void
}

/**
 * A ficha que já estava no mapa de destino trocou `fromId` por `toId` (ver
 * `withTokens` em `lib/travessiaDaFicha.ts`). Se o mapa é o que está aberto
 * (`inEditor`), a seleção dela segue a ficha.
 */
function renameResidentOutsideMap(fromId: string, toId: string, inEditor: boolean): void {
  if (!inEditor) return
  const { selection } = useMapStore.getState()
  if (!selectionHas(selection, { kind: 'token', id: fromId })) return
  // `setState`, não `setSelection`: é a MESMA seleção com o id novo, e não
  // pode soltar o pino ou a zona que estão abertos no painel.
  useMapStore.setState({ selection: selection.map((item) => (item.kind === 'token' && item.id === fromId ? { kind: 'token', id: toId } : item)) })
}

/** O histórico com todo pino acertado por `acertar`; o MESMO quando nenhum passo muda. */
function historicoAcertado(history: SceneHistory, acertar: (map: MapData) => MapData): SceneHistory {
  const novo: SceneHistory = { map: acertar(history.map), past: history.past.map(acertar), future: history.future.map(acertar) }
  const igual = novo.map === history.map && novo.past.every((map, i) => map === history.past[i]) && novo.future.every((map, i) => map === history.future[i])
  return igual ? history : novo
}

export function criarFatiaDaTravessia(ctx: ContextoDaTravessia) {
  const { set, get, syncBonecosNaCenaDeFundo } = ctx
  return {
    transferToken: (tokenId, fromSceneId, toSceneId, x, y, piso, hold, tamanho) => {
      const { activeSceneId, cache, dirty } = get()
      if (activeSceneId === null || fromSceneId === toSceneId) return false
      const read = (sceneId: string): SceneHistory | null => {
        if (sceneId === activeSceneId) {
          const { map, past, future } = useMapStore.getState()
          return { map, past, future }
        }
        const slot = cache[sceneId]
        return slot !== undefined && slot.status === 'ok' ? { map: slot.map, past: slot.past, future: slot.future } : null
      }
      const from = read(fromSceneId)
      const to = read(toSceneId)
      if (from === null || to === null) return false
      // O MAPA DE DENTRO: o veículo nunca entra em si mesmo. Lá dentro, a porta dele levaria a ela própria e ninguém sairia.
      const viaja = from.map.tokens.find((t) => t.id === tokenId)
      if (viaja?.veiculo?.entrada !== undefined && cenasDeDentro(cenasCarregadas(activeSceneId, useMapStore.getState().map, cache), fromSceneId, viaja).has(toSceneId)) return false
      // A conta da travessia é pura (`lib/travessiaDaFicha.ts`, a mesma da Visão de jogador):
      // aqui ela só é lida e gravada nas stores. Id repetido no destino ganha um sorteado.
      const travessia = travessiaDaFicha(from, to, { tokenId, x, y, piso, hold, ...(tamanho === undefined ? {} : { tamanho }) }, () => crypto.randomUUID())
      if (travessia === null) return false
      const { renamedResidents, idsDosPinos } = travessia
      // OS PINOS PRESOS foram junto: todo pino que levava a eles, em QUALQUER cena e passo do desfazer, passa a levar à cena
      // nova. É a saída do mapa de dentro, que aponta para onde o navio está agora.
      const acertar = (map: MapData): MapData => comDestinosAcertados(map, { de: fromSceneId, para: toSceneId, ids: idsDosPinos })
      const leaving = historicoAcertado(travessia.origem, acertar)
      const arriving = historicoAcertado(travessia.destino, acertar)
      const nextCache: Record<string, SceneSlot> = { ...cache }
      const nextDirty: Record<string, true> = { ...dirty }
      let openScene: SceneHistory | null = null
      if (idsDosPinos.size > 0) {
        for (const [sceneId, slot] of Object.entries(cache)) {
          if (sceneId === fromSceneId || sceneId === toSceneId || sceneId === activeSceneId) continue
          // Ainda vindo do disco: o acerto espera o mapa chegar, como toda mudança em cena de fundo.
          if (slot.status === 'carregando') nextCache[sceneId] = { status: 'carregando', pending: [...slot.pending, acertar] }
          if (slot.status !== 'ok') continue
          const antes: SceneHistory = { map: slot.map, past: slot.past, future: slot.future }
          const depois = historicoAcertado(antes, acertar)
          if (depois === antes) continue
          nextCache[sceneId] = { ...slot, ...depois }
          if (depois.map !== slot.map) nextDirty[sceneId] = true
        }
        if (activeSceneId !== fromSceneId && activeSceneId !== toSceneId) {
          const { map, past, future } = useMapStore.getState()
          const antes: SceneHistory = { map, past, future }
          const depois = historicoAcertado(antes, acertar)
          if (depois !== antes) openScene = depois
        }
      }
      for (const [sceneId, history] of [
        [fromSceneId, leaving],
        [toSceneId, arriving],
      ] as const) {
        if (sceneId === activeSceneId) {
          openScene = history
          continue
        }
        const slot = cache[sceneId]
        if (slot === undefined || slot.status !== 'ok') return false
        nextCache[sceneId] = { ...slot, ...history }
        nextDirty[sceneId] = true
      }
      set({ cache: nextCache, dirty: nextDirty })
      // A cena aberta troca mapa E histórico juntos, sem `withHistory`: a
      // travessia não é um passo do mestre para o Ctrl+Z desfazer.
      if (openScene !== null) useMapStore.setState({ map: openScene.map, past: openScene.past, future: openScene.future })
      // MOCHILA NA FICHA (C1): a ficha que chega a uma cena de fundo onde já há outro boneco dela (ou que deixa um só lá).
      // A cena aberta, o `syncBonecosDasFichas` já viu pelo `setState` acima.
      for (const sceneId of [fromSceneId, toSceneId]) {
        const antes = cache[sceneId]
        if (sceneId !== activeSceneId && antes !== undefined && antes.status === 'ok') syncBonecosNaCenaDeFundo(sceneId, antes.map)
      }
      for (const [travelerId, residentId] of renamedResidents) renameResidentOutsideMap(travelerId, residentId, toSceneId === activeSceneId)
      return true
    },

    carryToken: (tokenId, toSceneId, pinId, chaoDe) => {
      const { adventure, activeSceneId, cache } = get()
      if (adventure === null || activeSceneId === null) return null
      const entry = adventure.scenes.find((scene) => scene.id === toSceneId)
      const slot = cache[toSceneId]
      if (entry === undefined || slot === undefined || slot.status !== 'ok') return null
      const token = useMapStore.getState().map.tokens.find((t) => t.id === tokenId)
      if (token === undefined) return null
      const pin = pinId === null ? null : slot.map.pins.find((p) => p.id === pinId && p.kind === 'viagem')
      // Pino que sumiu entre abrir o painel e confirmar: não chega em outro lugar calado.
      if (pin === undefined) return null
      // O mesmo assento de quem atravessa pelo "Mandar para…" (`hostSession.sendPlayer`),
      // procurado já no lado com que ela entra lá (TAMANHO AO ENTRAR, `lib/tamanhoAoEntrar.ts`).
      const spot = pin === null ? arrivalPoint(slot.map) : arrivalSpot(slot.map, pin, quemSenta(token, tamanhoAoEntrar(slot.map, token)))
      const hold = comAsCasasDeQuemVaiABordo(useMapStore.getState().map, slot.map, { tokenId, x: spot.x, y: spot.y, piso: pin?.piso }, chaoDe)
      if (!get().transferToken(tokenId, activeSceneId, toSceneId, spot.x, spot.y, pin?.piso, hold)) return null
      // A ficha já não está no mapa aberto: a seleção não pode apontar para ela.
      const item: SelectionItem = { kind: 'token', id: tokenId }
      const { selection, setSelection } = useMapStore.getState()
      if (selectionHas(selection, item)) setSelection(removeSelectionItem(selection, item))
      return { tokenName: token.name, sceneId: toSceneId, sceneName: entry.name, x: spot.x, y: spot.y, ...(pin === null || pisoDe(pin) === 0 ? {} : { piso: pisoDe(pin) }) }
    },
  } satisfies Partial<AdventureState>
}
