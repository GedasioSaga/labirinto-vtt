import { useStore, type StoreApi, type UseBoundStore } from 'zustand'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import type { PonteDaBatalha } from '../lib/batalha/ponte'
import { secureRollDie } from '../lib/dice'
import { porCausaDoJogador } from './batalha/causaDaLinha'
import { ligarDesvioDosInvocados } from './batalha/desvioDosInvocados'
import { useBatalhaDBTStore } from './batalhaDBTStore'
import {
  criarBatalhaStore as criarBatalhaStoreComDependencias,
  esperandoOMestre as esperandoOMestreNaMesa,
  type BatalhaState,
  type DependenciasDaBatalha,
  type LojaDaBatalha as LojaSemReact,
} from './batalhaFabrica'
import { mesaDaAventura } from './mesaDaAventura'

/**
 * A batalha One Piece da mesa de verdade. LOBBY v2, fatia T1
 * (docs/planos/lobby-jogadores-2026-11-05.md §8.2): a regra inteira mora na
 * fábrica (`stores/batalhaFabrica.ts`, sem Tauri); aqui só se instancia com o
 * d20 seguro e a store DBT, e se reexporta o que o App, o host, a arena e as
 * telas já importavam daqui.
 *
 * A fábrica devolve a store vanilla do zustand (sem React, para caber no
 * Worker do Lobby); o hook `useBatalhaStore(seletor)` que o App e a arena usam
 * nasce AQUI, embrulhando-a com o `useStore` (`comHookDoReact`).
 */

export {
  deveAvisarJogadores,
  efeitosDaCena,
  judgeDaCena,
  vezTokenIdDaCena,
} from './batalhaFabrica'
export type {
  AberturaDaBatalha,
  AjusteDaColocacao,
  BatalhaDaCena,
} from './batalhaFabrica'

/** Uma store de batalha COM o hook do React: a da mesa de verdade e a da arena (a do treino é a `LojaDaBatalha` da fábrica, sem hook). */
export type LojaDaBatalha = UseBoundStore<StoreApi<BatalhaState>>

const LADOS_DO_D20 = 20

/** O seletor do hook chamado sem seletor: o estado inteiro (o `identity` do `create` do zustand). */
const estadoInteiro = (state: BatalhaState): BatalhaState => state

/** Prende o hook do React à store vanilla da fábrica: o mesmo que o `create` do zustand faz por dentro. */
function comHookDoReact(loja: LojaSemReact): LojaDaBatalha {
  function useLoja(): BatalhaState
  function useLoja<U>(seletor: (state: BatalhaState) => U): U
  function useLoja<U>(seletor?: (state: BatalhaState) => U): BatalhaState | U {
    // Os argumentos de tipo explícitos juntam as duas saídas: a inferência pegaria só a do primeiro seletor.
    return useStore<LojaSemReact, BatalhaState | U>(loja, seletor ?? estadoInteiro)
  }
  return Object.assign(useLoja, loja)
}

/** O que a mesa de verdade (e a arena) dá à fábrica: o d20 seguro e a batalha DBT da mesa. */
const DEPENDENCIAS_DA_MESA: DependenciasDaBatalha = {
  rolarD20: () => secureRollDie(LADOS_DO_D20),
  // BATALHA DBT: a mesma cena nunca fica nas duas batalhas.
  outraBatalhaLigada: (sceneKey) => useBatalhaDBTStore.getState().ligada(sceneKey),
}

/**
 * Uma store de batalha nova sobre `mesa`, com o d20 seguro e a store DBT da
 * mesa (o que a arena usa: `stores/arenaStore.ts`). O treino chama a fábrica
 * direto, com o d20 da semente.
 */
export function criarBatalhaStore(mesa: MesaDaBatalha): LojaDaBatalha {
  return comHookDoReact(criarBatalhaStoreComDependencias(mesa, DEPENDENCIAS_DA_MESA))
}

/** A batalha da mesa de verdade (aventura ou pasta): a que o App, o host e a ponte usam. */
export const useBatalhaStore: LojaDaBatalha = criarBatalhaStore(mesaDaAventura)

// L2 parte 2 (laboratório §3.2): no mapa, o host rola sozinho o d20 + N do invocado que "desvia sozinho" (a Arena roda
// a mesma decisão no relógio do boneco). Fica ligado a vida toda: a loja da mesa de verdade nunca é trocada.
ligarDesvioDosInvocados(useBatalhaStore, { tipo: 'mestre' })

/**
 * A ponte que o host usa (S1: `App.tsx` a passa às duas pontes como
 * `ponteDaBatalha`). Lê e muda pela store; o host já validou quem pede. Tudo o
 * que muda aqui é pedido de um jogador: a linha que sair em nome do mestre
 * guarda isso (`porCausaDoJogador`), e o Ctrl+Z dele a deixa em paz.
 */
export const ponteDaBatalha: PonteDaBatalha = {
  cena: (sceneKey) => useBatalhaStore.getState().cenas[sceneKey] ?? null,
  passarVez: (sceneKey, autor, esperado) => porCausaDoJogador(() => useBatalhaStore.getState().passarVez(sceneKey, autor, esperado)),
  desfazer: (sceneKey, linhaId, autor) => porCausaDoJogador(() => useBatalhaStore.getState().desfazer(sceneKey, linhaId, autor)),
  registrarAjuste: (personagemId, antes, depois, autor) => useBatalhaStore.getState().registrarAjuste(personagemId, antes, depois, autor),
  agir: (sceneKey, autor, vez, pedido, tela) => porCausaDoJogador(() => useBatalhaStore.getState().agir(sceneKey, autor, vez, pedido, tela)),
  motivoDoAgir: (sceneKey, autor, vez, pedido, tela, invocado) => useBatalhaStore.getState().motivoDoAgir(sceneKey, autor, vez, pedido, tela, invocado),
  alcanceDaMira: (sceneKey, autor, tokenId, acao) => useBatalhaStore.getState().alcanceDaMira(sceneKey, autor, tokenId, acao),
  reagir: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().reagir(sceneKey, autor, pedido)),
  darDano: (sceneKey, autor, tokenId, valor) => porCausaDoJogador(() => useBatalhaStore.getState().darDano(sceneKey, autor, tokenId, valor)),
  escolherArmas: (sceneKey, autor, personagemId, armas) => porCausaDoJogador(() => useBatalhaStore.getState().escolherArmas(sceneKey, autor, personagemId, armas)),
  zerarCarga: (sceneKey, autor, personagemId) => porCausaDoJogador(() => useBatalhaStore.getState().zerarCarga(sceneKey, autor, personagemId)),
  recarregar: (sceneKey, autor, vez, armaId, balaId) => porCausaDoJogador(() => useBatalhaStore.getState().recarregar(sceneKey, autor, vez, armaId, balaId)),
  tiroDeCanhao: (sceneKey, tokenId, gastar) => porCausaDoJogador(() => useBatalhaStore.getState().tiroDeCanhao(sceneKey, tokenId, gastar)),
  passiva: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().passiva(sceneKey, autor, pedido)),
  evoluir: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().evoluir(sceneKey, autor, pedido)),
  motivoDoEvoluir: (sceneKey, autor, pedido) => useBatalhaStore.getState().motivoDoEvoluir(sceneKey, autor, pedido),
  invocar: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().invocar(sceneKey, autor, pedido)),
  agirComInvocado: (sceneKey, autor, vez, tokenId, pedido, tela) => porCausaDoJogador(() => useBatalhaStore.getState().agirComInvocado(sceneKey, vez, tokenId, pedido, autor, tela)),
  marcar: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().marcar(sceneKey, autor, pedido)),
  ajustar: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().ajustar(sceneKey, autor, pedido)),
  contador: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().contador(sceneKey, autor, pedido)),
  ajuda: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().ajuda(sceneKey, autor, pedido)),
  responderQueda: (sceneKey, autor, pedido) => porCausaDoJogador(() => useBatalhaStore.getState().responderQueda(sceneKey, autor, pedido)),
  escolherCompanions: (sceneKey, autor, donoPersonagemId, escolhidos) => porCausaDoJogador(() => useBatalhaStore.getState().escolherCompanions(sceneKey, autor, donoPersonagemId, escolhidos)),
}

/**
 * S9 (Q7): o contador do marcador Batalha no livro da mesa (regra em
 * `esperandoOMestre` da fábrica). `mesa` ausente = a de verdade (a arena
 * passa a dela).
 */
export function esperandoOMestre(state: Pick<BatalhaState, 'cenas'>, sceneKey: string | null, mesa: MesaDaBatalha = mesaDaAventura): number {
  return esperandoOMestreNaMesa(state, sceneKey, mesa)
}
