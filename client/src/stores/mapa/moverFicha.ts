/** MOVER FICHA EXPLICANDO: a ficha anda e, quando algo barra, o mestre ouve o motivo (um aviso por motivo). */
import type { MapData, Token } from '../../types/map'
import * as mapFactory from '../../lib/mapFactory'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import { carrierIdOf } from '../../lib/carry'
import { describeBlockedMove } from '../../lib/moveValidation'
import { ABISMO_DA_CAVERNA_SEGURA_A_FICHA_TEXT, BARRANCO_SEGURA_A_FICHA_TEXT, BLOCKED_MOVE_TEXT, DOOR_OPENED_BY_MOVE_TEXT, MURALHA_SEGURA_A_FICHA_TEXT, RELEVO_SEGURA_A_FICHA_TEXT } from '../../components/labels'
import { useToastStore, type ToastExtras } from '../toastStore'
import { CHAVE_DO_AVISO_DA_FECHADURA, useFechaduraDoMestreStore } from '../fechaduraDoMestreStore'
import { fechaduraParaOMestre } from '../../net/fechaduraDoMestre'
import { ehParedeDoBarranco } from '../../lib/barranco'
import { ehParedeDoRelevo } from '../../regras/relevo/paredes'
import { ehParedeDeAbismo } from '../../lib/abismo'
import type { Casa } from '../../lib/batalha/area'
import { ehParedeDaMuralha, paredesDaMuralhaNoMapa } from '../../lib/batalha/zona'
import { paredesDoChaoParaAFicha } from '../../regras/movimento/paredes'
import { temCorpo } from '../../regras/veiculo/corpo'
import { estaNoAr, mapaDoPassoDoVeiculo } from '../../regras/veiculo/noAr'
import { passoDoCorpo } from '../../regras/veiculo/passoDoCorpo'

/**
 * Quanto tempo o aviso de movimento barrado fica na tela. O dobro do `info`
 * padrão (4 s, toastStore.ts) de propósito: este texto não relata um fato
 * consumado, ENSINA um caminho ("escolha a ferramenta Porta e clique…") — 4 s
 * dá para ler ou para agir, não para os dois.
 */
export const BLOCKED_MOVE_TOAST_MS = 8000

/**
 * Último aviso de movimento mostrado (motivo+parede, e quando). Um arrasto
 * barrado chama `moveTokenLive` a CADA pointermove: dezenas de recusas com o
 * mesmo motivo, e sem esta memória a pilha de avisos enche de cópias do mesmo
 * texto. Fora do state de propósito, igual aos timers de toastStore.ts: não é
 * dado de UI e não deve disparar render.
 */
let lastMoveNotice: { key: string; at: number } | null = null

/** Avisa uma vez por motivo: repete só depois do aviso anterior ter sumido. */
export function noticeMoveOnce(key: string, text: string, extras?: Pick<ToastExtras, 'actions' | 'chave'>): void {
  const now = Date.now()
  if (lastMoveNotice !== null && lastMoveNotice.key === key && now - lastMoveNotice.at < BLOCKED_MOVE_TOAST_MS) return
  lastMoveNotice = { key, at: now }
  useToastStore.getState().push('info', text, BLOCKED_MOVE_TOAST_MS, extras)
}

/** A ficha barrada por uma porta trancada COM fechadura (o aviso leva "Tentar abrir"). */
export const DOOR_COM_FECHADURA_TEXT = 'A porta está trancada e tem fechadura: tente abrir com esta ficha.'

/**
 * Move o token e, quando alguma coisa barra, EXPLICA — em vez de devolver o
 * token para a origem em silêncio, que era a dor P10: o mestre arrastava para
 * dentro da casa, o token parava encostado e a tela não ganhava uma letra.
 *
 * Três saídas:
 *  - caminho livre: token no destino, nada dito;
 *  - porta fechada e destrancada que, aberta, libera o traço inteiro: a porta
 *    ABRE e o token passa. O gesto de arrastar para dentro do vão é o gesto de
 *    empurrar a porta; cabe no mesmo Ctrl+Z do arrasto (o snapshot do
 *    pointerdown em PixiCanvas cobre mapa inteiro) e o aviso diz que abriu.
 *    Trancada nunca abre assim — é a regra combinada, só o mestre destranca,
 *    e destrancar é decisão por botão, não por arrasto;
 *  - qualquer outra recusa: o token fica onde está e o aviso diz o motivo e o
 *    que fazer. Devolve o MESMO mapa (mesma referência), que é como o chamador
 *    sabe que não houve movimento.
 *
 * REALCE DA PAREDE QUE BARROU — POR QUE NÃO ESTÁ AQUI (medido em 17/09/2026):
 * a tentação é `set({ selection: parede })`, e funciona visualmente. Mas o
 * único realce por entidade do canvas é o do item ÚNICO selecionado
 * (`pixi/PixiCanvas.tsx`, `redrawShapes`: `selectionSingle(selection)`; com 2+
 * itens sai só o contorno do grupo), e selecionar uma parede de Sala repinta o
 * contorno da Sala INTEIRA (`pixi/drawRegions.ts`, `resolveHighlightedRegionId`).
 * Duas consequências medidas: o token perde o próprio realce e a borda oposta
 * da Sala (320 px à direita) passa a mudar de cor. Quem procura o token na
 * tela pelo que mudou passa a achá-lo 50 px à direita, DENTRO da Sala —
 * arrastar dali pega a Sala, não o token. Realçar sem esse efeito colateral
 * exige mexer nos renderers (`drawWalls.ts` e os outros), que não são desta
 * peça; enquanto isso o aviso explica, e a parede continua onde o mestre a vê.
 */
/**
 * As casas de `positions` que são de fichas do mapa, na ordem de assentar.
 * LEVAR FICHA JUNTO: quem leva anda primeiro (e arrasta quem vai junto);
 * ficha levada que TEM casa na lista assenta depois, na casa dela — senão o
 * arrasto de quem leva a tiraria do lugar escolhido.
 */
export function emOrdemDeQuemLeva<T extends { id: string }>(map: MapData, positions: readonly T[]): T[] {
  const present = positions.filter((p) => map.tokens.some((t) => t.id === p.id))
  const isCarried = (id: string): boolean => {
    const token = map.tokens.find((t) => t.id === id)
    return token !== undefined && carrierIdOf(token) !== null
  }
  return [...present.filter((p) => !isCarried(p.id)), ...present.filter((p) => isCarried(p.id))]
}

/** L7 (MUR): sem Muralha de pé (fora da batalha, ou nenhuma zona com parede). */
export const SEM_MURALHA: readonly Casa[] = []

/** O corpo inteiro do bote ou do carro não passa ali. O Ctrl do mestre atravessa, como nas paredes. */
export const O_VEICULO_NAO_CABE_TEXT = 'O veículo não cabe aí: o corpo dele bate na parede ou sai do mapa. Segure Ctrl ao arrastar para atravessar.'

/**
 * O caminho do meio da ficha está livre. O veículo com corpo (V3, 26/12/2026) ainda precisa caber inteiro (`passoDoCorpo`): chega
 * um pouco para o lado quando é isso que falta, ou fica, e o mestre lê por quê. O arrasto dele passa por cima dos objetos.
 */
function andarNoMapa(map: MapData, token: Token, to: { x: number; y: number }): MapData {
  if (!temCorpo(token)) return mapFactory.setTokenPosition(map, token.id, to.x, to.y)
  const passo = passoDoCorpo(mapaDoPassoDoVeiculo(map, token), token, to, { soOChao: true })
  if (passo !== null) return mapFactory.setTokenPosition(map, token.id, passo.x, passo.y)
  noticeMoveOnce(`corpo:${token.id}`, O_VEICULO_NAO_CABE_TEXT)
  return map
}

export function moveTokenExplaining(map: MapData, token: Token, targetX: number, targetY: number, muralha: readonly Casa[] = SEM_MURALHA): MapData {
  const from = { x: token.x, y: token.y }
  const to = { x: targetX, y: targetY }
  // NO AR (29/12/2026): nada do chão segura quem voa, só a borda do mapa.
  if (estaNoAr(token)) return andarNoMapa(map, token, to)
  // PISOS NA MESMA CENA: só a parede do piso da ficha barra — a do piso de cima não existe aqui.
  // BARRANCO: a linha do barranco do piso segura o arrasto do mestre como parede (a visão passa por cima).
  // JEITO DE ANDAR (22/12/2026, item 22): quem voa ou escala passa dele; a parede segura todos.
  const doPiso = paredesDoChaoParaAFicha(mapaDoPiso(map, pisoDe(token)).walls, map, token)
  // L7 (MUR): as casas da Muralha viram parede só enquanto ela dura (`paredesDaMuralhaNoMapa`; nunca vão ao arquivo).
  const paredes = muralha.length === 0 ? doPiso : [...doPiso, ...paredesDaMuralhaNoMapa(muralha, map.grid)]
  const blocked = describeBlockedMove(from, to, paredes, map.grid)
  if (blocked === null) return andarNoMapa(map, token, to)

  const door = map.walls.find((w) => w.id === blocked.wallId)?.door ?? null
  if (blocked.reason === 'door_closed' && blocked.opensPath && door !== null) {
    const opened = mapFactory.setWallDoor(map, blocked.wallId, { ...door, open: true })
    const passou = andarNoMapa(opened, token, to)
    // O veículo que não cabe no vão não abre a porta.
    if (passou === opened) return map
    noticeMoveOnce(`opened:${blocked.wallId}`, DOOR_OPENED_BY_MOVE_TEXT)
    return passou
  }

  // FECHADURA (decisão do dono, 01/12/2026): a ficha barrada pela porta trancada com fechadura não manda desligar
  // "Trancada" (era o caminho de abrir direto); o aviso oferece tentar abrir com ELA, no minigame.
  if (blocked.reason === 'door_locked' && fechaduraParaOMestre(map, blocked.wallId) !== null) {
    const tentar = { label: 'Tentar abrir', run: () => useFechaduraDoMestreStore.getState().pedir(blocked.wallId, [token.id]) }
    noticeMoveOnce(`fechadura:${blocked.wallId}`, DOOR_COM_FECHADURA_TEXT, { actions: [tentar], chave: CHAVE_DO_AVISO_DA_FECHADURA })
    return map
  }

  noticeMoveOnce(
    `${blocked.reason}:${blocked.wallId}`,
    ehParedeDaMuralha(blocked.wallId) ? MURALHA_SEGURA_A_FICHA_TEXT : ehParedeDoBarranco(blocked.wallId) ? BARRANCO_SEGURA_A_FICHA_TEXT : ehParedeDoRelevo(blocked.wallId) ? (ehParedeDeAbismo(blocked.wallId) ? ABISMO_DA_CAVERNA_SEGURA_A_FICHA_TEXT : RELEVO_SEGURA_A_FICHA_TEXT) : BLOCKED_MOVE_TEXT[blocked.reason],
  )
  return map
}


