/// <reference types="vite/client" />
import { create } from 'zustand'
import { comPortasDoNpc } from '../lib/caminhamento/tiqueDosNpcs'
import { chaveDaVida, comFichasMovidas, type FichaComVida, passoDasFichasComVida } from '../lib/vida/fichas'
import { chaveDoFigurante, passoDaGente } from '../lib/vida/gente/passo'
import { algumaCenaComVida, fichasComVidaDe, temGente } from '../lib/vida/naCena'
import { type CenaDaVida, type Figurante, MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_VIDA_MS } from '../lib/vida/tipos'
import type { MapData } from '../types/map'
import type { HostScene, HostWorld } from '../net/hostSession'
import { subscribeToOpenings, useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { agoraDosNpcs, assinarPausa, usePausaDosNpcsStore } from './pausaDosNpcsStore'
import { usePatrulhaAndandoStore } from './patrulhaAndandoStore'
import { motorDosNpcs, regarAgenda, useRotinaAndandoStore } from './rotinaAndandoStore'

/**
 * O RELÓGIO DA VIDA (R0.1 de `docs/planos/imersao/ROTINA-ARQUITETURA.md`): um tique a
 * cada `PASSO_DA_VIDA_MS`, só no mestre, só para o que tem vida — as fichas com
 * `vida` e os figurantes das áreas de gente. Num tique, cada cena muda o mapa UMA vez
 * (todas as fichas com vida e as portas que abriram), pelo mesmo caminho da rotina:
 * `applyPlayerChange` na cena aberta e `applyPlayerChangeToBackgroundScene` nas de
 * fundo, fora do Ctrl+Z. Os figurantes não são fichas: moram aqui, nunca no mapa, no
 * desfazer nem no arquivo.
 *
 * Um dono por ficha: a rotina e a patrulha antigas pulam a ficha com vida
 * (`paradasComAsFichasComVida`). Cena sem vida: o relógio nem liga, e o resto segue o
 * caminho de antes. O passo é de `lib/vida/` (puro); o motor de caminhos é o mesmo da
 * rotina e da patrulha (`motorDosNpcs`).
 *
 * Janela escondida: o navegador acorda o relógio menos vezes, e cada tique anda o
 * tempo que passou de verdade (até `MAIOR_PASSO_DA_VIDA_MS`), então a gente não fica
 * mais lenta. Se o relógio ficar de todo parado, é a pausa do R0.4.
 */
interface VidaState {
  /** Os figurantes de cada cena (id da cena; `''` no mapa solto). */
  gente: ReadonlyMap<string, readonly Figurante[]>
  /** O passeio de cada ficha com vida (a sala, o alvo, o trecho, a espera). */
  fichas: ReadonlyMap<string, FichaComVida>
  /** Um tique do relógio. */
  darPasso: () => void
  /** Tira os figurantes e esquece os passeios (o mapa fica como está). */
  reset: () => void
}

/** O id da "cena" do mapa solto: fora de aventura só existe o mapa aberto. */
const MAPA_SOLTO = ''

let relogio: ReturnType<typeof setInterval> | null = null
/** Quando foi o último tique, no relógio dos NPCs; `null` = o próximo anda um passo comum. */
let ultimoTique: number | null = null
let proximoFigurante = 1

/** Onde a vida anda agora: a cena aberta e as de fundo que abriram; no mapa solto, só ele. */
function cenasDaVida(): readonly CenaDaVida[] {
  const cenas = useAdventureStore.getState().cenasDaRotina()
  return cenas.length > 0 ? cenas : [{ sceneId: MAPA_SOLTO, map: useMapStore.getState().map }]
}

/** Uma mudança de mesa (fora do Ctrl+Z) na cena `sceneId`: a aberta pelo mapa vivo, a de fundo pela aventura. */
function mudarNaCena(sceneId: string, transform: (map: MapData) => MapData): void {
  const aventura = useAdventureStore.getState()
  if (aventura.adventure === null || sceneId === aventura.activeSceneId) useMapStore.getState().applyPlayerChange(transform)
  else aventura.applyPlayerChangeToBackgroundScene(sceneId, transform)
}

/** As fichas que não andam agora: as que um jogador segura e as que o mestre arrasta. */
function paradasDaVida(): ReadonlySet<string> {
  const rotina = useRotinaAndandoStore.getState()
  const patrulha = usePatrulhaAndandoStore.getState()
  return new Set([...rotina.fixas, ...patrulha.fixas, ...patrulha.arrastadas])
}

/** O relógio corre enquanto alguma cena carregada tiver vida e os NPCs não estiverem pausados, e só então. */
function acertarRelogio(): void {
  const correr = usePausaDosNpcsStore.getState().pausadaDesde === null && algumaCenaComVida(cenasDaVida())
  if (correr && relogio === null) {
    ultimoTique = null
    relogio = setInterval(() => useVidaStore.getState().darPasso(), PASSO_DA_VIDA_MS)
  }
  if (!correr && relogio !== null) {
    clearInterval(relogio)
    relogio = null
  }
}

/** Os pedidos de caminho de quem tem vida saem da agenda (a abertura de outro mapa, o reset). */
function largarPedidos(gente: VidaState['gente'], fichas: VidaState['fichas']): void {
  for (const [sceneId, lista] of gente) for (const f of lista) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, f.id))
  for (const tokenId of fichas.keys()) motorDosNpcs.agenda.cancelar(chaveDaVida(tokenId))
  regarAgenda()
}

/** Ao retomar da pausa, as esperas andam junto com o tempo pausado (como as da rotina). */
function adiar(gente: VidaState['gente'], fichas: VidaState['fichas'], ms: number): Pick<VidaState, 'gente' | 'fichas'> {
  const genteDepois = new Map<string, readonly Figurante[]>()
  for (const [sceneId, lista] of gente) genteDepois.set(sceneId, lista.map((f) => ({ ...f, esperaAte: f.esperaAte + ms, desisteEm: f.desisteEm + ms })))
  const fichasDepois = new Map<string, FichaComVida>()
  for (const [tokenId, f] of fichas) fichasDepois.set(tokenId, { ...f, esperaAte: f.esperaAte + ms })
  return { gente: genteDepois, fichas: fichasDepois }
}

export const useVidaStore = create<VidaState>()((set, get) => ({
  gente: new Map(),
  fichas: new Map(),
  darPasso: () => {
    const agora = agoraDosNpcs()
    const dtMs = ultimoTique === null ? PASSO_DA_VIDA_MS : Math.min(Math.max(agora - ultimoTique, 0), MAIOR_PASSO_DA_VIDA_MS)
    ultimoTique = agora
    const antes = get()
    const paradas = paradasDaVida()
    const fichas = new Map<string, FichaComVida>()
    const gente = new Map<string, readonly Figurante[]>()
    for (const cena of cenasDaVida()) {
      if (fichasComVidaDe(cena.map).size > 0) {
        const tique = passoDasFichasComVida({ sceneId: cena.sceneId, map: cena.map, fichas: antes.fichas, agora, dtMs, sorte: Math.random, motor: motorDosNpcs, paradas })
        const { movimentos, portas } = tique
        if (movimentos.length > 0 || portas.length > 0) mudarNaCena(cena.sceneId, (map) => comPortasDoNpc(comFichasMovidas(map, movimentos), portas))
        for (const [tokenId, ficha] of tique.fichas) fichas.set(tokenId, ficha)
      }
      const figurantes = antes.gente.get(cena.sceneId) ?? []
      if (figurantes.length === 0 && !temGente(cena.map)) continue
      const passo = passoDaGente({ sceneId: cena.sceneId, map: cena.map, figurantes, proximoId: proximoFigurante, agora, dtMs, sorte: Math.random, motor: motorDosNpcs })
      proximoFigurante = passo.proximoId
      if (passo.figurantes.length > 0) gente.set(cena.sceneId, passo.figurantes)
    }
    // A ficha que perdeu a vida, saiu do mapa ou da cena carregada larga o pedido de caminho.
    for (const tokenId of antes.fichas.keys()) if (!fichas.has(tokenId)) motorDosNpcs.agenda.cancelar(chaveDaVida(tokenId))
    set({ gente, fichas })
    regarAgenda()
  },
  reset: () => {
    const { gente, fichas } = get()
    largarPedidos(gente, fichas)
    ultimoTique = null
    if (gente.size > 0 || fichas.size > 0) set({ gente: new Map(), fichas: new Map() })
    acertarRelogio()
  },
}))

/**
 * O MUNDO DA SALA COM A GENTE (R0.2a): cada cena servida leva os figurantes dela agora (`HostScene.gente`). Quem
 * recorta e sorteia o número de cada um para cada jogadora é a sessão (`net/vidaNoHost.ts`). Sem figurante, o
 * mundo volta o mesmo objeto.
 */
export function mundoComAGenteDaVida(world: HostWorld): HostWorld {
  const { gente } = useVidaStore.getState()
  if (gente.size === 0) return world
  const comGente = (scene: HostScene): HostScene => {
    const lista = gente.get(scene.sceneId ?? MAPA_SOLTO)
    return lista === undefined || lista.length === 0 ? scene : { ...scene, gente: lista }
  }
  return { ...world, open: comGente(world.open), background: world.background.map(comGente) }
}

// Toda abertura (outro mapa, ou a mesma aventura de novo) começa sem figurantes nem
// passeios: são da sessão que saiu. A troca de cena não passa por aqui.
const pararAoAbrir = subscribeToOpenings(() => useVidaStore.getState().reset())

// Vida que aparece ou some (ficha, área de gente, cena que carrega): o relógio liga ou desliga.
const seguirOMapa = useMapStore.subscribe((estado, antes) => {
  if (estado.map.tokens !== antes.map.tokens || estado.map.gente !== antes.map.gente) acertarRelogio()
})
const seguirAsCenas = useAdventureStore.subscribe((estado, antes) => {
  if (estado.cache !== antes.cache || estado.activeSceneId !== antes.activeSceneId) acertarRelogio()
})

// PAUSA GERAL: o mesmo acordo da rotina e da patrulha.
const seguirAPausa = assinarPausa(
  () => acertarRelogio(),
  (pausadoMs) => {
    const { gente, fichas } = useVidaStore.getState()
    if (gente.size > 0 || fichas.size > 0) useVidaStore.setState(adiar(gente, fichas, pausadoMs))
    ultimoTique = null
    acertarRelogio()
  },
)

// Em `npm run dev`, o mesmo cuidado de `rotinaAndandoStore`: o módulo trocado para o relógio velho.
import.meta.hot?.accept(() => import.meta.hot?.invalidate())
import.meta.hot?.dispose(() => {
  pararAoAbrir()
  seguirOMapa()
  seguirAsCenas()
  seguirAPausa()
  if (relogio !== null) clearInterval(relogio)
  relogio = null
})
