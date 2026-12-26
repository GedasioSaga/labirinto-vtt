/**
 * Fatia da store da aventura: a LISTA DE CENAS — criar, virar aventura,
 * renomear, duplicar, apagar (e desfazer), ordenar e pôr em pasta, o nome
 * para os jogadores, a planta conhecida, a agenda, o período, a cena inicial
 * e as fixadas. Tudo isso muda o `adventure.json` (`structureDirty`).
 */
import type { MapData } from '../../types/map'
import {
  cleanSceneName,
  comFixadas,
  nestScene,
  newSceneId,
  removeSceneKeepingInside,
  sceneFileFor,
  withPublicSceneName,
  shiftSceneAmongSiblings,
  type SceneEntry,
} from '../../lib/adventure'
import { isArrivalOnly, SAIDA_PRINCIPAL, unlinkFromScene } from '../../lib/pinTravel'
import { cloneSceneMap } from '../../lib/entityClone'
import { fichasPresasACena } from '../../lib/veiculo/mapaDeDentro'
import { alternarFixada } from '../../lib/cenasFixadas'
import { comHoraDoPeriodo, comPeriodoDaHora } from '../../regras/calendario/horaDaSessao'
import { comArranjoGuardado, comArranjoRenomeado } from '../../regras/interior/meusArranjos'
import { useMapStore } from '../mapStore'
import { useToastStore } from '../toastStore'
import type { SceneSlot, CenaApagada } from './estado'
import { cenasCarregadas, periodoDaSessao, mapOfScene } from './seletores'
import { aventuraDoMapaSolto, withEmptyScene } from './cenaQueNasce'
import { semParadasDaCena, comPinosDeVolta, withoutLinksTo, sceneToOpenInstead } from './apagarCena'
import type { AdventureState } from './estado'
import type { ContextoDaAventura } from './contexto'

/** Sufixo do nome da cena duplicada, o mesmo da cópia de mapa e de sala. */
const SCENE_COPY_SUFFIX = ' (cópia)'

export function criarFatiaDasCenas(ctx: ContextoDaAventura) {
  const { set, get } = ctx
  return {
    createScene: (name, loosePath) => {
      const { id, patch } = withEmptyScene(get(), useMapStore.getState().map, name, loosePath, false)
      set(patch)
      get().switchScene(id)
      return id
    },

    virarAventura: (loosePath) => {
      const state = get()
      if (state.adventure !== null && state.activeSceneId !== null) return false
      const { adventure, activeSceneId, nascimento } = aventuraDoMapaSolto(useMapStore.getState().map, loosePath)
      // Pede Salvar como a cena nova: o `adventure.json` ainda não existe no disco.
      set({ adventure, activeSceneId, ...nascimento, structureDirty: true })
      return true
    },

    createSceneForPin: (pinId, name, loosePath, exitId = SAIDA_PRINCIPAL) => {
      const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
      // A chegada oculta não leva a lugar nenhum: não ganha destino, nem cena.
      if (pin === undefined || pin.kind !== 'viagem' || isArrivalOnly(pin)) return null
      const { id, patch } = withEmptyScene(get(), useMapStore.getState().map, name, loosePath, true)
      set(patch)
      // Sem `switchScene`: o mestre continua onde estava, com o pino no painel.
      const arrivalId = get().linkPinToNewArrival(pinId, id, exitId)
      return arrivalId === null ? null : { sceneId: id, arrivalId }
    },

    renameScene: (sceneId, name) => {
      const { adventure, activeSceneId } = get()
      if (adventure === null) return
      const sceneName = cleanSceneName(name)
      // UM NOME SÓ: na aventura de uma cena só, a cena É o mapa — o nome dela vale também para a aventura e para o
      // mapa (o card do "Carregar Mapa" e o Prelúdio leem de lá). Com várias cenas, cada cena tem o nome dela e o
      // do card muda no card (`renameMap`).
      const sozinha = adventure.scenes.length === 1 && adventure.scenes[0].id === sceneId
      set({
        adventure: {
          ...adventure,
          ...(sozinha ? { name: sceneName } : {}),
          scenes: adventure.scenes.map((entry) => (entry.id === sceneId ? { ...entry, name: sceneName } : entry)),
        },
        structureDirty: true,
      })
      if (!sozinha || sceneId !== activeSceneId) return
      const { map, past, future } = useMapStore.getState()
      if (map.name === sceneName) return
      // Fora do Ctrl+Z, como o nome na lista: o desfazer de outra coisa não traz o nome velho de volta.
      const renomear = (mapa: MapData): MapData => ({ ...mapa, name: sceneName })
      useMapStore.setState({ map: renomear(map), past: past.map(renomear), future: future.map(renomear) })
    },

    duplicateScene: (sceneId, playerTokenIds = new Set()) => {
      const state = get()
      const { adventure, cache, dirty } = state
      if (adventure === null || state.activeSceneId === null) return null
      const index = adventure.scenes.findIndex((entry) => entry.id === sceneId)
      const entry = adventure.scenes[index]
      const source = mapOfScene(state, useMapStore.getState().map, sceneId)
      if (entry === undefined || source === null) return null
      const id = newSceneId()
      const name = cleanSceneName(`${entry.name}${SCENE_COPY_SUFFIX}`)
      const map = cloneSceneMap(source, `map_${crypto.randomUUID()}`, name, playerTokenIds)
      const scenes = [...adventure.scenes]
      // Mesma pasta da original, e logo depois dela na lista: entre as irmãs, a
      // árvore segue a lista, então a cópia aparece logo abaixo da original (e
      // do que ela tem dentro). Só a cena é copiada, não as de dentro dela.
      scenes.splice(index + 1, 0, { id, name, file: sceneFileFor(id), ...(entry.parentId === undefined ? {} : { parentId: entry.parentId }) })
      set({
        adventure: { ...adventure, scenes },
        cache: { ...cache, [id]: { status: 'ok', map, past: [], future: [], camera: null } },
        dirty: { ...dirty, [id]: true },
        structureDirty: true,
      })
      return id
    },

    deleteScene: (sceneId, playerTokenIds = new Set()) => {
      const before = get()
      if (before.adventure === null || before.activeSceneId === null) return false
      if (before.adventure.scenes.length <= 1 || !before.adventure.scenes.some((entry) => entry.id === sceneId)) return false
      const goneMap = mapOfScene(before, useMapStore.getState().map, sceneId)
      // Ficha de jogador não some junto com a cena: ele teria que ser mandado a outra antes.
      if (goneMap !== null && goneMap.tokens.some((token) => playerTokenIds.has(token.id))) return false
      // Nem quem está dentro do veículo que está nela (o convés do navio): ele ficaria sem saída.
      const presas = fichasPresasACena(cenasCarregadas(before.activeSceneId, useMapStore.getState().map, before.cache), sceneId)
      if ([...playerTokenIds].some((id) => presas.has(id))) return false
      if (sceneId === before.activeSceneId) {
        const next = sceneToOpenInstead(before, sceneId)
        if (next === null || !get().switchScene(next)) return false
      }

      const { adventure, cache, dirty, previousSceneId } = get()
      if (adventure === null) return false
      // DESFAZER (caça 12/11, E3): os pinos que vão perder o destino, como estão agora, em cada cena
      // carregada e na aberta. Pino que `unlinkFromScene` troca é o que o desfazer devolve.
      const pinosSoltos: CenaApagada['pinosSoltos'] = []
      const anotarPinos = (id: string, mapa: MapData) => {
        const depois = unlinkFromScene(mapa, sceneId)
        const pinos = depois === mapa ? [] : mapa.pins.filter((pin) => !depois.pins.includes(pin))
        if (pinos.length > 0) pinosSoltos.push({ sceneId: id, pinos })
      }
      for (const [id, slot] of Object.entries(cache)) if (id !== sceneId && slot.status === 'ok') anotarPinos(id, slot.map)
      const abertaAgora = get().activeSceneId
      if (abertaAgora !== null && abertaAgora !== sceneId) anotarPinos(abertaAgora, useMapStore.getState().map)
      const nextCache: Record<string, SceneSlot> = {}
      const nextDirty: Record<string, true> = { ...dirty }
      delete nextDirty[sceneId]
      for (const [id, slot] of Object.entries(cache)) {
        if (id === sceneId) continue
        const unlinked = slot.status === 'ok' ? withoutLinksTo(slot, sceneId) : null
        if (slot.status !== 'ok' || unlinked === null) {
          nextCache[id] = slot
          continue
        }
        nextCache[id] = { ...slot, ...unlinked }
        if (unlinked.map !== slot.map) nextDirty[id] = true
      }
      const scenes = removeSceneKeepingInside(adventure.scenes, sceneId)
      // As paradas de cabine nos pinos dela saem junto: a cabine não fica presa num pino que não existe mais.
      const semParadas = semParadasDaCena({ ...adventure, scenes, startSceneId: adventure.startSceneId === sceneId ? scenes[0].id : adventure.startSceneId }, sceneId)
      set({
        // A apagada sai também das fixadas do "Hoje na sessão".
        adventure: comFixadas(
          semParadas,
          (adventure.fixadas ?? []).filter((id) => id !== sceneId),
        ),
        cache: nextCache,
        dirty: nextDirty,
        previousSceneId: previousSceneId === sceneId ? null : previousSceneId,
        structureDirty: true,
        cenaApagada: {
          adventureId: adventure.id,
          sceneId,
          antes: adventure,
          cenasDepois: scenes,
          cabinesDepois: semParadas.cabines,
          slot: cache[sceneId],
          suja: dirty[sceneId] === true,
          pinosSoltos,
        },
      })
      // A cena aberta perde a ligação no mapa e no desfazer juntos, sem
      // `withHistory`: apagar a cena não é um passo para o Ctrl+Z desta.
      const { map, past, future } = useMapStore.getState()
      const openUnlinked = withoutLinksTo({ map, past, future }, sceneId)
      if (openUnlinked !== null) useMapStore.setState(openUnlinked)
      return true
    },

    desfazerApagarCena: () => {
      const state = get()
      const registro = state.cenaApagada
      const adventure = state.adventure
      if (registro === null || adventure === null || adventure.id !== registro.adventureId) return false
      // A lista mudou depois de apagar (cena nova, movida, renomeada): devolver a de antes desfaria isso também.
      if (adventure.scenes !== registro.cenasDepois) {
        set({ cenaApagada: null })
        useToastStore.getState().push('info', 'Não dá mais para desfazer: a lista de cenas mudou depois.')
        return false
      }
      const { sceneId } = registro
      const cache: Record<string, SceneSlot> = { ...state.cache }
      const dirty: Record<string, true> = { ...state.dirty }
      if (registro.slot !== undefined) cache[sceneId] = registro.slot
      if (registro.suja) dirty[sceneId] = true
      // Os pinos de viagem voltam a levar a ela: no mapa, no Ctrl+Z e no Ctrl+Y de cada cena.
      for (const { sceneId: id, pinos } of registro.pinosSoltos) {
        const religar = (mapa: MapData) => comPinosDeVolta(mapa, pinos)
        if (id === state.activeSceneId) {
          const { map, past, future } = useMapStore.getState()
          useMapStore.setState({ map: religar(map), past: past.map(religar), future: future.map(religar) })
          continue
        }
        const slot = cache[id]
        if (slot === undefined || slot.status !== 'ok') continue
        const map = religar(slot.map)
        if (map === slot.map) continue
        cache[id] = { ...slot, map, past: slot.past.map(religar), future: slot.future.map(religar) }
        dirty[id] = true
      }
      const fixadas = registro.antes.fixadas ?? []
      // As paradas de cabine da cena voltam com ela; cabine mexida depois de apagar fica como o mestre a deixou.
      const cabinesDeAntes = registro.antes.cabines
      const comCabines = cabinesDeAntes !== undefined && adventure.cabines === registro.cabinesDepois ? { ...adventure, cabines: cabinesDeAntes } : adventure
      set({
        adventure: comFixadas(
          { ...comCabines, scenes: registro.antes.scenes, startSceneId: registro.antes.startSceneId === sceneId ? sceneId : adventure.startSceneId },
          fixadas.includes(sceneId) ? [...(adventure.fixadas ?? []), sceneId] : (adventure.fixadas ?? []),
        ),
        cache,
        dirty,
        structureDirty: true,
        cenaApagada: null,
      })
      return true
    },

    shiftScene: (sceneId, delta) => {
      const { adventure } = get()
      if (adventure === null) return false
      const scenes = shiftSceneAmongSiblings(adventure.scenes, sceneId, delta)
      if (scenes === null) return false
      set({ adventure: { ...adventure, scenes }, structureDirty: true })
      return true
    },

    moveScene: (sceneId, parentId) => {
      const { adventure } = get()
      if (adventure === null) return false
      const scenes = nestScene(adventure.scenes, sceneId, parentId)
      if (scenes === null) return false
      set({ adventure: { ...adventure, scenes }, structureDirty: true })
      return true
    },

    setScenePublicName: (sceneId, publicName) => {
      const { adventure } = get()
      if (adventure === null) return
      const current = adventure.scenes.find((entry) => entry.id === sceneId)
      if (current === undefined) return
      const next = withPublicSceneName(current, publicName)
      // Mesmo nome de antes: nada a gravar (o "Renomear" manda os dois nomes sempre).
      if (next.publicName === current.publicName) return
      set({
        adventure: { ...adventure, scenes: adventure.scenes.map((entry) => (entry.id === sceneId ? next : entry)) },
        structureDirty: true,
      })
    },

    setScenePlanKnown: (sceneId, known) => {
      const { adventure } = get()
      if (adventure === null || !adventure.scenes.some((entry) => entry.id === sceneId)) return
      set({
        adventure: {
          ...adventure,
          scenes: adventure.scenes.map((entry): SceneEntry => {
            if (entry.id !== sceneId) return entry
            // Desligada, a entrada volta sem o campo (o arquivo fica igual ao de antes); a pasta e o nome para os jogadores ficam.
            const { planKnownByAll: _antes, ...plain } = entry
            return known ? { ...plain, planKnownByAll: true } : plain
          }),
        },
        structureDirty: true,
      })
    },

    setAgenda: (agenda) => {
      const { adventure } = get()
      if (adventure === null) return false
      // Com o calendário mandando na luz, a hora leva o período junto (raio de visão, luzes e rotina da gente seguem por ele).
      set({ adventure: comPeriodoDaHora({ ...adventure, agenda }), structureDirty: true })
      return true
    },

    setPeriodo: (periodo) => {
      const state = get()
      if (periodoDaSessao(state) === periodo) return
      // Mapa que entrou no editor sem `open` (sem arquivo de origem): vira aventura para ter onde guardar o período.
      if (state.adventure === null) get().virarAventura(null)
      const { adventure } = get()
      if (adventure === null) return
      set({ adventure: comHoraDoPeriodo(adventure, periodo), structureDirty: true })
    },

    setCorpoNaTela: (corpo) => {
      // Como o período: o mapa sem aventura vira uma, para ter onde guardar.
      if (get().adventure === null) get().virarAventura(null)
      const { adventure } = get()
      if (adventure === null) return
      set({ adventure: { ...adventure, corpoNaTela: corpo }, structureDirty: true })
    },

    setNevoaDoGrupo: (nevoa) => {
      // Desligar no mapa solto não precisa de aventura: já está desligada.
      if (get().adventure?.nevoaDoGrupo?.quemFaltouRecebe === nevoa?.quemFaltouRecebe) return
      if (get().adventure === null) get().virarAventura(null)
      const { adventure } = get()
      if (adventure === null) return
      const { nevoaDoGrupo: _antes, ...semNevoa } = adventure
      set({ adventure: nevoa === undefined ? semNevoa : { ...adventure, nevoaDoGrupo: nevoa }, structureDirty: true })
    },

    guardarMeuJeito: (jeito) => {
      if (get().adventure === null) get().virarAventura(null)
      const { adventure } = get()
      if (adventure === null) return
      const antes = adventure.jeitos ?? []
      const jeitos = antes.some((j) => j.id === jeito.id) ? antes.map((j) => (j.id === jeito.id ? jeito : j)) : [...antes, jeito]
      set({ adventure: { ...adventure, jeitos }, structureDirty: true })
    },

    apagarMeuJeito: (id) => {
      const { adventure } = get()
      if (adventure === null || !(adventure.jeitos ?? []).some((j) => j.id === id)) return
      const jeitos = (adventure.jeitos ?? []).filter((j) => j.id !== id)
      const { jeitos: _fora, ...semJeitos } = adventure
      set({ adventure: jeitos.length === 0 ? semJeitos : { ...adventure, jeitos }, structureDirty: true })
    },

    guardarMeuArranjo: (arranjo, posicao) => {
      // Como os jeitos: o mapa sem aventura vira uma, para ter onde guardar.
      if (get().adventure === null) get().virarAventura(null)
      const { adventure } = get()
      if (adventure === null) return false
      const arranjos = comArranjoGuardado(adventure.arranjos ?? [], arranjo, posicao)
      if (arranjos === null) return false
      set({ adventure: { ...adventure, arranjos }, structureDirty: true })
      return true
    },

    renomearMeuArranjo: (id, nome) => {
      const { adventure } = get()
      const arranjos = adventure === null ? null : comArranjoRenomeado(adventure.arranjos ?? [], id, nome)
      if (adventure === null || arranjos === null) return false
      set({ adventure: { ...adventure, arranjos }, structureDirty: true })
      return true
    },

    apagarMeuArranjo: (id) => {
      const { adventure } = get()
      if (adventure === null || !(adventure.arranjos ?? []).some((a) => a.id === id)) return
      const arranjos = (adventure.arranjos ?? []).filter((a) => a.id !== id)
      const { arranjos: _fora, ...semArranjos } = adventure
      set({ adventure: arranjos.length === 0 ? semArranjos : { ...adventure, arranjos }, structureDirty: true })
    },

    definirCenaInicial: (sceneId) => {
      const { adventure } = get()
      if (adventure === null || adventure.startSceneId === sceneId || !adventure.scenes.some((entry) => entry.id === sceneId)) return false
      set({ adventure: { ...adventure, startSceneId: sceneId }, structureDirty: true })
      return true
    },

    alternarFixada: (sceneId) => {
      const { adventure } = get()
      if (adventure === null || !adventure.scenes.some((entry) => entry.id === sceneId)) return 'nada'
      const antes = adventure.fixadas ?? []
      const { fixadas, cheia } = alternarFixada(antes, sceneId)
      if (cheia) return 'cheia'
      set({ adventure: comFixadas(adventure, fixadas), structureDirty: true })
      return fixadas.length > antes.length ? 'fixou' : 'tirou'
    },
  } satisfies Partial<AdventureState>
}
