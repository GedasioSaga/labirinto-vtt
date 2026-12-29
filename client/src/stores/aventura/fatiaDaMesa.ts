/**
 * Fatia da store da aventura: a MESA que muda em toda cena carregada — o
 * estado do mundo (e o apito da rotina, e o que os jogadores percebem quando
 * ele muda), as fichas que vão ao posto, as cabines de transporte e o
 * congelar. Mudança de mesa fica fora do Ctrl+Z.
 */
import type { MapData } from '../../types/map'
import { congelarNoMapa, descongelarTudoNoMapa } from '../../lib/congelar'
import { moverNaCena, planejarRotina, type MovimentoDaRotina } from '../../lib/rotinaDoNpc'
import { aplicarEstadoNoMapa, comValorAtual, contarMudancas, novoEstadoDoMundo, type ResumoDaTroca } from '../../lib/estadoDoMundo'
import { comCabineEm, comChamada, comParada, novaCabine, proximaChamada, semFila } from '../../lib/cabine'
import { removeSelectionItem, selectionHas, type SelectionItem } from '../../lib/selectionModel'
import { limitarNaFaixa } from '../../regras/faixa'
import { OUVIR_PORTAS_CASAS, PERCEBEM_PADRAO, type PercebemDoMundo } from '../../regras/mundoQueMuda'
import { useMapStore } from '../mapStore'
import { comoPassoDeNpc } from '../raizDoMapa'
import { cenasCarregadas } from './seletores'
import { avisarApito } from './apito'
import type { AdventureState } from './estado'
import type { ContextoDaAventura } from './contexto'

/**
 * Mudança de MESA em toda cena carregada — a aberta e as de fundo —, no molde
 * de `trocarEstadoDoMundo`: `transform` entra no mapa E em todo passo do
 * desfazer de cada cena, então o Ctrl+Z do mestre não a desfaz, e a cena de
 * fundo que mudou fica pendente de Salvar. Id de ficha é único na aventura:
 * o mesmo `transform` serve a toda cena. Mapa solto: só a aberta.
 */
function mudarNaMesa(get: () => AdventureState, transform: (map: MapData) => MapData): void {
  useMapStore.getState().applyPlayerChange(transform)
  for (const sceneId of Object.keys(get().cache)) get().applyPlayerChangeToBackgroundScene(sceneId, transform)
}

/** Os movimentos da rotina que trocam de cena, cada um por `transferToken`. */
function levarParaOutraCena(get: () => AdventureState, movimentos: readonly MovimentoDaRotina[], activeSceneId: string): void {
  for (const m of movimentos) {
    if (m.de === m.para || !get().transferToken(m.tokenId, m.de, m.para, m.x, m.y) || m.de !== activeSceneId) continue
    // Saiu da cena aberta: a seleção não pode apontar para ela (o mesmo cuidado de `carryToken`).
    const item: SelectionItem = { kind: 'token', id: m.tokenId }
    const { selection, setSelection } = useMapStore.getState()
    if (selectionHas(selection, item)) setSelection(removeSelectionItem(selection, item))
  }
}

export function criarFatiaDaMesa(ctx: ContextoDaAventura) {
  const { set, get } = ctx
  return {
    criarEstadoDoMundo: (nome, valores) => {
      const { adventure } = get()
      if (adventure === null) return null
      const estado = novoEstadoDoMundo(nome, valores)
      if (estado === null) return null
      set({ adventure: { ...adventure, estados: [...(adventure.estados ?? []), estado] }, structureDirty: true })
      return estado.id
    },

    setAlquimiaDoGrupo: (alquimia) => {
      const { adventure } = get()
      if (adventure !== null) set({ adventure: { ...adventure, alquimia }, structureDirty: true })
    },

    setPercebemDoMundo: (percebem) => {
      const { adventure } = get()
      if (adventure === null) return
      const novo: PercebemDoMundo = { luz: percebem.luz, ouvirCasas: limitarNaFaixa(percebem.ouvirCasas, OUVIR_PORTAS_CASAS) }
      const { percebemDoMundo: _antes, ...sem } = adventure
      // O padrão tira a chave: a aventura que volta ao padrão grava igual à de antes das opções.
      const ehPadrao = novo.luz === PERCEBEM_PADRAO.luz && novo.ouvirCasas === PERCEBEM_PADRAO.ouvirCasas
      set({ adventure: ehPadrao ? sem : { ...sem, percebemDoMundo: novo }, structureDirty: true })
    },

    trocarEstadoDoMundo: (estadoId, valor, fixas) => {
      const { adventure, activeSceneId, cache } = get()
      // Aventura aberta sempre tem cena aberta (`open`, `createScene`): sem ela não há onde tocar.
      if (adventure === null || activeSceneId === null) return null
      const estados = comValorAtual(adventure.estados ?? [], estadoId, valor)
      if (estados === null) return null
      // Conta e planeja ANTES de aplicar: depois, cada elemento já está no efeito e a conta daria zero.
      const cenas = cenasCarregadas(activeSceneId, useMapStore.getState().map, cache)
      const movimentos = planejarRotina(cenas, estadoId, valor, fixas)
      const mexidas = new Set(movimentos.flatMap((m) => [m.de, m.para]))
      const porCena = cenas.map((cena) => contarMudancas(cena.map, estadoId, valor))
      const cenasMudadas = cenas.filter((cena, i) => porCena[i] > 0 || mexidas.has(cena.sceneId)).length
      const resumo: ResumoDaTroca = {
        elementos: porCena.reduce((soma, n) => soma + n, 0),
        cenas: cenasMudadas,
        ...(movimentos.length === 0 ? {} : { fichas: movimentos.length }),
      }
      const transform = (map: MapData) => aplicarEstadoNoMapa(map, estadoId, valor)
      useMapStore.getState().applyPlayerChange(transform)
      for (const sceneId of Object.keys(cache)) get().applyPlayerChangeToBackgroundScene(sceneId, transform)
      set({ adventure: { ...adventure, estados }, structureDirty: true })
      // APITO (Caminhos F4): ninguém pula daqui; a rotina andando liga a caminhada de cada uma.
      if (movimentos.length > 0) avisarApito({ estadoId, valor, movimentos })
      return resumo
    },

    pularParaOPosto: (estadoId, fixas) => {
      const { adventure, activeSceneId, cache } = get()
      if (adventure === null || activeSceneId === null) return []
      const valor = (adventure.estados ?? []).find((estado) => estado.id === estadoId)?.atual
      if (valor === undefined) return []
      const movimentos = planejarRotina(cenasCarregadas(activeSceneId, useMapStore.getState().map, cache), estadoId, valor, fixas)
      if (movimentos.length === 0) return []
      // Id de ficha é único na aventura: o mesmo `transform` serve a toda cena.
      mudarNaMesa(get, (map) => moverNaCena(map, movimentos))
      levarParaOutraCena(get, movimentos, activeSceneId)
      return movimentos
    },

    cenasDaRotina: () => {
      const { adventure, activeSceneId, cache } = get()
      if (adventure === null || activeSceneId === null) return []
      return cenasCarregadas(activeSceneId, useMapStore.getState().map, cache)
    },

    moverFichasDaRotina: (movimentos) => {
      const { activeSceneId } = get()
      if (activeSceneId === null || movimentos.length === 0) return
      mudarNaMesa(get, comoPassoDeNpc((map) => moverNaCena(map, movimentos)))
      levarParaOutraCena(get, movimentos, activeSceneId)
    },

    amarrarAoEstado: (amarra) => {
      const estadoId = amarra.regra?.estadoId
      const estado = estadoId === undefined ? undefined : get().adventure?.estados?.find((e) => e.id === estadoId)
      useMapStore.getState().amarrarAoEstado(amarra, estado === undefined ? null : estado.atual)
    },

    criarCabine: (nome, pinId) => {
      const { adventure, activeSceneId } = get()
      if (adventure === null || activeSceneId === null) return null
      const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem') return null
      const parada = { sceneId: activeSceneId, pinId }
      const cabine = novaCabine(nome, parada)
      if (cabine === null) return null
      // O pino que já era parada de outra cabine sai dela: uma parada, uma cabine.
      const antes = adventure.cabines ?? []
      const semEla = comParada(antes, parada, null) ?? antes
      set({ adventure: { ...adventure, cabines: [...semEla, cabine] }, structureDirty: true })
      return cabine.id
    },

    definirParadaDeCabine: (pinId, cabineId) => {
      const { adventure, activeSceneId } = get()
      if (adventure === null || activeSceneId === null) return false
      const cabines = comParada(adventure.cabines ?? [], { sceneId: activeSceneId, pinId }, cabineId)
      if (cabines === null) return false
      set({ adventure: { ...adventure, cabines }, structureDirty: true })
      return true
    },

    moverCabine: (cabineId, parada) => {
      const { adventure } = get()
      if (adventure === null) return false
      const cabines = comCabineEm(adventure.cabines ?? [], cabineId, parada)
      if (cabines === null) return false
      set({ adventure: { ...adventure, cabines }, structureDirty: true })
      return true
    },

    chamarCabine: ({ cabineId, chamada }) => {
      const { adventure } = get()
      if (adventure === null) return false
      const cabines = comChamada(adventure.cabines ?? [], cabineId, chamada)
      if (cabines === null) return false
      set({ adventure: { ...adventure, cabines }, structureDirty: true })
      return true
    },

    atenderChamada: (cabineId) => {
      const { adventure } = get()
      if (adventure === null) return false
      const proxima = proximaChamada(adventure.cabines ?? [], cabineId)
      return proxima === null ? false : get().moverCabine(cabineId, proxima.parada)
    },

    limparFilaDaCabine: (cabineId) => {
      const { adventure } = get()
      if (adventure === null) return false
      const cabines = semFila(adventure.cabines ?? [], cabineId)
      if (cabines === null) return false
      set({ adventure: { ...adventure, cabines }, structureDirty: true })
      return true
    },

    congelarFichas: (ids, congelado) => mudarNaMesa(get, (map) => congelarNoMapa(map, ids, congelado)),

    descongelarTodas: () => mudarNaMesa(get, descongelarTudoNoMapa),
  } satisfies Partial<AdventureState>
}
