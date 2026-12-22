import { LADOS_DA_MIRA, type LadoDaMira } from '../lib/batalha/area'
import { SALTOS_MAX } from '../lib/batalha/mecanica/modelo'
import type { AjusteDoGolpe, AlcanceDoPedido, EspelhoDaBatalha, LanceDaMesa, PedidoDaMesa, RespostaDaMesa, TelaDoMenuDoMapa } from './tipos'

/** As telas do menu da vez que a mesa pode pedir (26/11/2026). */
const TELAS_DO_MENU_DO_MAPA: readonly TelaDoMenuDoMapa[] = ['formas', 'passivas', 'itens']

/**
 * O FIO entre a janela principal (a MESA) e a janela da batalha, pelo
 * `BroadcastChannel` de nome secreto (a sessão; o mesmo molde da Visão de
 * jogador e do Prelúdio). Toda mensagem leva a sessão e o lado de quem manda;
 * a mesa só aplica o pedido que passa por `lerMensagemDaJanela`: nada de campo
 * a mais, texto comprido ou ação fora da lista.
 */

/** O formato da sessão: o mesmo que o Rust aceita (`sessao_valida`). */
export const SESSAO_VALIDA = /^[A-Za-z0-9-]{8,64}$/

/** A página da janela da batalha (`client/batalha.html`). */
export const PAGINA_DA_JANELA = '/batalha.html'

/** O nome do canal desta sessão. */
export function nomeDoCanal(sessao: string): string {
  return `labirinto-batalha-${sessao}`
}

/** Ids e chaves que andam no fio: os da store são curtos (`carta_…`, `linha_…`, `golpe|token`). */
const ID_MAX = 200
const ALVOS_MAX = 24
/** O Dano base digitado na mesa: o mesmo teto largo do campo da mira (nenhuma ficha passa disto). */
const DANO_MAX = 1_000_000

/** Da janela para a mesa. */
export type MensagemDaJanela =
  | { de: 'janela'; sessao: string; tipo: 'ola' }
  /** `escondida`: minimizada, o Edge acorda o relógio do `ping` só uma vez por minuto, e a mesa espera mais. */
  | { de: 'janela'; sessao: string; tipo: 'ping'; escondida: boolean }
  | { de: 'janela'; sessao: string; tipo: 'adeus' }
  | { de: 'janela'; sessao: string; tipo: 'voltar' }
  | { de: 'janela'; sessao: string; tipo: 'pedido'; id: number; pedido: PedidoDaMesa }

/** Da mesa para a janela. */
export type MensagemDaMesa =
  | { de: 'mesa'; sessao: string; tipo: 'estado'; espelho: EspelhoDaBatalha | null }
  | { de: 'mesa'; sessao: string; tipo: 'resposta'; id: number; resposta: RespostaDaMesa }
  | { de: 'mesa'; sessao: string; tipo: 'pong' }
  | { de: 'mesa'; sessao: string; tipo: 'saiu' }
  | { de: 'mesa'; sessao: string; tipo: 'fechar' }

function objeto(dado: unknown): Record<string, unknown> | null {
  return typeof dado === 'object' && dado !== null && !Array.isArray(dado) ? (dado as Record<string, unknown>) : null
}

function id(valor: unknown): string | null {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= ID_MAX ? valor : null
}

/** A lista de alvos: só ids, no máximo `ALVOS_MAX`; torta = `null`. */
function listaDeIds(valor: unknown): string[] | null {
  if (!Array.isArray(valor) || valor.length > ALVOS_MAX) return null
  const ids: string[] = []
  for (const item of valor) {
    const lido = id(item)
    if (lido === null) return null
    ids.push(lido)
  }
  return ids
}

/** O ajuste do golpe: o dano é inteiro de 0 a `DANO_MAX` (ou `null`, o da ficha) e as duas caixas são booleanas. */
function lerAjuste(valor: unknown): AjusteDoGolpe | null {
  const o = objeto(valor)
  if (o === null || typeof o.surpresa !== 'boolean' || typeof o.perfurante !== 'boolean') return null
  if (o.dano !== null && !(typeof o.dano === 'number' && Number.isSafeInteger(o.dano) && o.dano >= 0 && o.dano <= DANO_MAX)) return null
  return { dano: o.dano, surpresa: o.surpresa, perfurante: o.perfurante }
}

/**
 * Um "usar mesmo assim" (o `forcar` dos REQUISITOS G, o `foraDoAlcance` do item 16): ausente = `undefined`;
 * `true` = confirmado; outro valor = torto (`null`).
 */
function lerConfirmacao(valor: unknown): true | undefined | null {
  if (valor === undefined) return undefined
  return valor === true ? true : null
}

/**
 * Item 16 do levantamento (25/11/2026): o lado da forma: ausente = `undefined`; um dos oito (a diagonal, da linha com
 * "Inclui diagonal", desde 29/11; quem conta a forma endireita a diagonal que ela não tem); outro valor = torto (`null`).
 */
function lerLado(valor: unknown): LadoDaMira | undefined | null {
  if (valor === undefined) return undefined
  return LADOS_DA_MIRA.find((lado) => lado === valor) ?? null
}

/** O lado e a confirmação do fora do alcance, opcionais, postos em `pedido`; torto = `false`. */
function comAlcanceDoPedido(pedido: AlcanceDoPedido, o: Record<string, unknown>): boolean {
  const direcao = lerLado(o.direcao)
  const foraDoAlcance = lerConfirmacao(o.foraDoAlcance)
  if (direcao === null || foraDoAlcance === null) return false
  if (direcao !== undefined) pedido.direcao = direcao
  if (foraDoAlcance === true) pedido.foraDoAlcance = true
  return true
}

/** O golpe (`agir`, `contra`) com o ajuste, o `forcar` e o alcance opcionais; torto = `null`. */
function comOpcionaisDoGolpe<P extends { ajuste?: AjusteDoGolpe; forcar?: true } & LanceDaMesa>(pedido: P, o: Record<string, unknown>): P | null {
  const forcar = lerConfirmacao(o.forcar)
  if (forcar === null || !comAlcanceDoPedido(pedido, o)) return null
  if (forcar === true) pedido.forcar = true
  // L8e: os saltos escolhidos (até `SALTOS_MAX`, sem repetir); se cabem, quem confere é a principal e o host.
  if (o.saltos !== undefined) {
    const saltos = listaDeIds(o.saltos)
    if (saltos === null || saltos.length > SALTOS_MAX || new Set(saltos).size !== saltos.length) return null
    pedido.saltos = saltos
  }
  if (o.ajuste === undefined) return pedido
  const ajuste = lerAjuste(o.ajuste)
  if (ajuste === null) return null
  pedido.ajuste = ajuste
  return pedido
}

/** O pedido inteiro, campo a campo; torto = `null`. */
export function lerPedido(dado: unknown): PedidoDaMesa | null {
  const o = objeto(dado)
  if (o === null) return null
  const sceneKey = id(o.sceneKey)
  if (sceneKey === null) return null
  switch (o.acao) {
    case 'passar': {
      const vez = id(o.vez)
      return vez === null ? null : { acao: 'passar', sceneKey, vez }
    }
    case 'darVez': {
      const cartaId = id(o.cartaId)
      return cartaId === null ? null : { acao: 'darVez', sceneKey, cartaId }
    }
    case 'itemDaCarta': {
      const cartaId = id(o.cartaId)
      const item = id(o.item)
      return cartaId === null || item === null ? null : { acao: 'itemDaCarta', sceneKey, cartaId, item }
    }
    case 'agir': {
      const vez = id(o.vez)
      const golpe = id(o.golpe)
      const alvos = listaDeIds(o.alvos)
      if (vez === null || golpe === null || alvos === null) return null
      const agir: Extract<PedidoDaMesa, { acao: 'agir' }> = { acao: 'agir', sceneKey, vez, golpe, alvos }
      return comOpcionaisDoGolpe(agir, o)
    }
    case 'contra': {
      const golpeId = id(o.golpeId)
      const golpe = id(o.golpe)
      const alvos = listaDeIds(o.alvos)
      if (golpeId === null || golpe === null || alvos === null) return null
      const contra: Extract<PedidoDaMesa, { acao: 'contra' }> = { acao: 'contra', sceneKey, golpeId, golpe, alvos }
      return comOpcionaisDoGolpe(contra, o)
    }
    case 'abrirMao': {
      const golpeId = id(o.golpeId)
      return golpeId === null ? null : { acao: 'abrirMao', sceneKey, golpeId }
    }
    case 'ordenar':
    case 'zerarCaminhos':
    case 'abrirLivro':
      return { acao: o.acao, sceneKey }
    case 'menuDoMapa': {
      if (typeof o.ligar !== 'boolean') return null
      if (o.tela === undefined) return { acao: 'menuDoMapa', sceneKey, ligar: o.ligar }
      const tela = TELAS_DO_MENU_DO_MAPA.find((candidata) => candidata === o.tela)
      return tela === undefined ? null : { acao: 'menuDoMapa', sceneKey, ligar: o.ligar, tela }
    }
    case 'concentrar': {
      const vez = id(o.vez)
      return vez === null ? null : { acao: 'concentrar', sceneKey, vez }
    }
    case 'chave':
      return (o.chave === 'camera' || o.chave === 'som') && typeof o.ligar === 'boolean' ? { acao: 'chave', sceneKey, chave: o.chave, ligar: o.ligar } : null
    case 'seguir': {
      const chaves = listaDeIds(o.chaves)
      return chaves === null || chaves.length === 0 ? null : { acao: 'seguir', sceneKey, chaves }
    }
    case 'responder': {
      const pendente = id(o.pendente)
      const resposta = id(o.resposta)
      return pendente === null || resposta === null ? null : { acao: 'responder', sceneKey, pendente, resposta }
    }
    case 'desfazer': {
      const linhaId = id(o.linhaId)
      return linhaId === null ? null : { acao: 'desfazer', sceneKey, linhaId }
    }
    case 'iniciativa':
      return o.passo === 'rolar' || o.passo === 'comecar' ? { acao: 'iniciativa', sceneKey, passo: o.passo } : null
    case 'encerrar':
      return { acao: 'encerrar', sceneKey }
    case 'mira': {
      if (o.mira === null) return { acao: 'mira', sceneKey, mira: null }
      const mira = objeto(o.mira)
      if (mira === null || (mira.tipo !== 'vez' && mira.tipo !== 'contra')) return null
      const deQuem = id(mira.id)
      const golpe = id(mira.golpe)
      const alvos = listaDeIds(mira.alvos)
      const direcao = lerLado(mira.direcao)
      if (deQuem === null || golpe === null || alvos === null || direcao === null) return null
      return { acao: 'mira', sceneKey, mira: { tipo: mira.tipo, id: deQuem, golpe, alvos, ...(direcao === undefined ? {} : { direcao }) } }
    }
    default:
      return null
  }
}

/** A mensagem da janela desta sessão; outra sessão, outro lado ou forma torta = `null`. */
export function lerMensagemDaJanela(dado: unknown, sessao: string): MensagemDaJanela | null {
  const o = objeto(dado)
  if (o === null || o.de !== 'janela' || o.sessao !== sessao) return null
  switch (o.tipo) {
    case 'ola':
    case 'adeus':
    case 'voltar':
      return { de: 'janela', sessao, tipo: o.tipo }
    case 'ping':
      return { de: 'janela', sessao, tipo: 'ping', escondida: o.escondida === true }
    case 'pedido': {
      if (typeof o.id !== 'number' || !Number.isSafeInteger(o.id)) return null
      const pedido = lerPedido(o.pedido)
      return pedido === null ? null : { de: 'janela', sessao, tipo: 'pedido', id: o.id, pedido }
    }
    default:
      return null
  }
}

/**
 * A mensagem da mesa desta sessão. A janela confia na mesa (a mesma origem e o
 * mesmo app; ela só mostra): confere o envelope, não o espelho campo a campo.
 */
export function lerMensagemDaMesa(dado: unknown, sessao: string): MensagemDaMesa | null {
  const o = objeto(dado)
  if (o === null || o.de !== 'mesa' || o.sessao !== sessao) return null
  switch (o.tipo) {
    case 'estado':
      return objeto(o.espelho) === null && o.espelho !== null ? null : (o as unknown as MensagemDaMesa)
    case 'resposta': {
      const resposta = objeto(o.resposta)
      if (typeof o.id !== 'number' || resposta === null || typeof resposta.ok !== 'boolean') return null
      const lida: RespostaDaMesa = { ok: resposta.ok, motivo: typeof resposta.motivo === 'string' ? resposta.motivo : null }
      // Item 16: a recusa só pelo alcance chega com a marca, e a mesa pergunta o "usar mesmo assim?".
      if (resposta.foraDoAlcance === true) lida.foraDoAlcance = true
      return { de: 'mesa', sessao, tipo: 'resposta', id: o.id, resposta: lida }
    }
    case 'pong':
    case 'saiu':
    case 'fechar':
      return { de: 'mesa', sessao, tipo: o.tipo }
    default:
      return null
  }
}
