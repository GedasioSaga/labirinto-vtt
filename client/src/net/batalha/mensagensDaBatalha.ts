/**
 * As mensagens de batalha no fio (Fase 3: saiu do `protocoloDaBatalha.ts`, que reexporta):
 * os tetos, uma interface por mensagem, as uniões, o corte do motivo da recusa e os dois
 * validadores pequenos que os leitores de `net/batalha/` dividem.
 */

import { type Personagem } from '../../lib/personagem'
import {
  type PedidoDeAcao,
  type PedidoDeEvolucao,
  type PedidoDeInvocacao,
  type PedidoDePassiva,
  type PedidoDeReacao,
  type PedidoDeAjusteNaBatalha,
  type PedidoDoContador,
  type PedidoDeMarca,
  type RespostaDaQueda,
} from '../../lib/batalha/combate'
import { type Casa, type LadoDaMira } from '../../lib/batalha/area'
import type { CorDoAlcance } from '../../lib/batalha/alcance/cor'
import type { FormaDoAlcance } from '../../lib/batalha/alcance/forma'
import type { AcaoDaMira } from '../../lib/batalha/golpe'
import { type CancelamentoDaAjuda, type RespostaDaAjuda } from '../../lib/batalha/requisitos/modelo'
import type { VezEsperada } from '../../lib/batalha/ponte'
import { type EfeitoParaJogador, type EstadoParaJogador } from '../../lib/batalha/vistaDoJogador'

/** Mesmo teto de `REQ_ID_MAX_LENGTH` (protocol.ts). */
export const REQ_ID_MAX = 64
/** Ids de carta, linha e token no fio. */
export const ID_DA_BATALHA_MAX = 80
/** Id de personagem: o mesmo teto de `PERSONAGEM_ID_MAX` (protocoloDoPersonagem.ts). */
export const PERSONAGEM_ID_MAX = 128
export const RODADA_MAX = 100_000
/** Pedidos de batalha por jogador dentro da janela; o resto morre calado. F2: 20 (golpe em 4 alvos + rerolagens cabe). */
export const PEDIDOS_DE_BATALHA_POR_JANELA = 20
export const JANELA_DOS_PEDIDOS_DE_BATALHA_MS = 5_000
/** Personagens num `batalha.aliados`: uma mesa não chega perto. */
export const ALIADOS_MAX = 64
export const COR_HEX = /^#[0-9a-f]{6}$/i

export interface BatalhaPassarMessage {
  type: 'batalha.passar'
  reqId: string
  cartaId: string
  rodada: number
}

export interface BatalhaDesfazerMessage {
  type: 'batalha.desfazer'
  reqId: string
  linhaId: string
}

/** F2: agir. `vez` = a carta e a rodada que ele viu; `null` só no contra-ataque (`pedido.contraDe`, Q6). */
export interface BatalhaAgirMessage {
  type: 'batalha.agir'
  reqId: string
  vez: VezEsperada | null
  pedido: PedidoDeAcao
  /**
   * L2 (laboratório §3.2): o token do invocado que golpeia, na vez da carta do bando de "o dono comanda". Ausente = a
   * ficha da carta da vez (o de sempre). Só com `vez` (o invocado não contra-ataca).
   */
  invocado?: string
}

/** F2: reagir. Sem campo de dado: quem rola é o host. */
export interface BatalhaReagirMessage {
  type: 'batalha.reagir'
  reqId: string
  pedido: PedidoDeReacao
}

/** F2: dano livre numa ficha dele (de 1 a `DANO_MAX`). */
export interface BatalhaDanoMessage {
  type: 'batalha.dano'
  reqId: string
  tokenId: string
  valor: number
}

/** F2: as armas da aba Armas levadas para a batalha (Q8: troca quando quiser, dentro do limite). */
export interface BatalhaArmasMessage {
  type: 'batalha.armas'
  reqId: string
  personagemId: string
  armas: string[]
}

/** "Zerar" a concentração do personagem dele, a qualquer hora (perdeu a concentração ao tomar o golpe). Não devolve a ação gasta. */
export interface BatalhaZerarCargaMessage {
  type: 'batalha.zerarCarga'
  reqId: string
  personagemId: string
}

/**
 * Itens refeitos, E6a ("trocar de bala conta como recarga"): Recarregar / Trocar bala na vez `vez`. A arma
 * (`armaId`, o id dela no Atacar) é da carta da vez; a bala (`balaId`, o item da munição) sai da mochila
 * dela. O host confere a posse e a vez; a store, a arma, a bala, o pente e a ação.
 */
export interface BatalhaRecarregarMessage {
  type: 'batalha.recarregar'
  reqId: string
  vez: VezEsperada
  armaId: string
  balaId: string
}

/**
 * Tipos de habilidade F3: Ativar/Desligar uma passiva, ou responder ao
 * lembrete dela (Aplicar o "a cada turno", "Agora não"). Fora da vez, sem
 * gastar ação. Mensagem própria (não é `batalha.agir`): a passiva não é golpe.
 */
export interface BatalhaPassivaMessage {
  type: 'batalha.passiva'
  reqId: string
  pedido: PedidoDePassiva
}

/**
 * Tipos de habilidade F4: Evoluir a técnica nesta batalha. Ação livre, na vez
 * do personagem (o host confere). Mensagem própria (não é `batalha.agir`):
 * evoluir não é golpe nem gasta ação.
 */
export interface BatalhaEvoluirMessage {
  type: 'batalha.evoluir'
  reqId: string
  pedido: PedidoDeEvolucao
}

/**
 * Invocação (docs/planos/batalha-invocacao-plano.md): pedir a técnica de
 * Tipo Invocação na vez dele. Nasce a pendência; quem põe no mapa é o
 * mestre. Mensagem própria (não é `batalha.agir`): não é golpe.
 */
export interface BatalhaInvocarMessage {
  type: 'batalha.invocar'
  reqId: string
  pedido: PedidoDeInvocacao
}

/**
 * R1 (lote de 01/11): responder ao lembrete da marca (Pagar SP, Teste de
 * Percepção, "rolei fora" Passou/Falhou, Agora não). Só o dono de quem atirou.
 */
export interface BatalhaMarcarMessage {
  type: 'batalha.marcar'
  reqId: string
  pedido: PedidoDeMarca
}

/** R4 (lote de 01/11): o "Ajustar..." numa ficha DELE de verdade (o mestre ajusta qualquer uma, na tela dele). */
export interface BatalhaAjustarMessage {
  type: 'batalha.ajustar'
  reqId: string
  pedido: PedidoDeAjusteNaBatalha
}

/** R5 (lote de 01/11): ganhar 1 nível do contador gastando a reação. Zerar é só do mestre: nunca pelo fio. */
export interface BatalhaContadorMessage {
  type: 'batalha.contador'
  reqId: string
  pedido: PedidoDoContador
}

/** REQUISITOS E (§7.3): responder ao pedido de ajuda (o aliado) ou cancelá-lo (quem pediu). */
export interface BatalhaAjudaMessage {
  type: 'batalha.ajuda'
  reqId: string
  pedido: RespostaDaAjuda | CancelamentoDaAjuda
}

/** A peça "De pé": o dono responde "Você caiu. Ativar X?" (a técnica, ou `null` = "Cair"). O host confere a ficha e a pergunta. */
export interface BatalhaQuedaMessage {
  type: 'batalha.queda'
  reqId: string
  pedido: RespostaDaQueda
}

/** COMPANION: o dono diz quem vai (`[]` = entrar sozinho). O host confere o grupo, o limite e a vida. */
export interface BatalhaCompanionsMessage {
  type: 'batalha.companions'
  reqId: string
  donoPersonagemId: string
  escolhidos: string[]
}

/** Os pedidos de batalha do jogador da F1 (entram na união `PlayerMessage`). */
export type BatalhaPlayerMessage = BatalhaPassarMessage | BatalhaDesfazerMessage

/**
 * F2: os pedidos novos do jogador. União à parte para o contrato compilar
 * sem mexer no `switch` do host: B a junta à `PlayerMessage` (`protocol.ts`)
 * junto com os `case` em `hostSession.ts`.
 */
export type BatalhaAcaoPlayerMessage =
  | BatalhaAgirMessage
  | BatalhaReagirMessage
  | BatalhaDanoMessage
  | BatalhaArmasMessage
  | BatalhaZerarCargaMessage
  | BatalhaRecarregarMessage
  | BatalhaPassivaMessage
  | BatalhaEvoluirMessage
  | BatalhaInvocarMessage
  | BatalhaMarcarMessage
  | BatalhaAjustarMessage
  | BatalhaContadorMessage
  | BatalhaAjudaMessage
  | BatalhaQuedaMessage
  | BatalhaCompanionsMessage

export interface BatalhaEstadoMessage {
  type: 'batalha.estado'
  estado: EstadoParaJogador | null
}

export interface BatalhaAliadosMessage {
  type: 'batalha.aliados'
  personagens: Personagem[]
}

/**
 * Conserto das fichas F1 (bug 1): o teto do motivo da recusa no fio.
 * Unificação do combate (10/11/2026): de 120 para 240. A frase do Escudo
 * ("Ninguém marcado está ferido: o Escudo segurou o golpe. <técnica> cura só a
 * vida.") tem 71 letras fora o nome da técnica, e com nome comprido chegava ao
 * jogador cortada no meio. A página de antes lê até 120: motivo maior ela não
 * mostra (cai na recusa genérica), não quebra.
 */
export const MOTIVO_DA_RECUSA_MAX = 240

const RETICENCIAS = '…'

/**
 * O motivo como sai no fio: o que cabe no teto vai inteiro; o que passa é
 * cortado no fim de uma palavra, com reticências, nunca no meio dela (a
 * palavra só que sozinha passa do teto é a exceção).
 */
export function motivoNoFio(texto: string): string {
  if (texto.length <= MOTIVO_DA_RECUSA_MAX) return texto
  const corte = texto.slice(0, MOTIVO_DA_RECUSA_MAX - RETICENCIAS.length)
  const espaco = corte.lastIndexOf(' ')
  const ateAPalavra = espaco <= 0 ? corte : corte.slice(0, espaco)
  return `${ateAPalavra.replace(/[\s.,;:]+$/u, '')}${RETICENCIAS}`
}

export interface BatalhaResultadoMessage {
  type: 'batalha.resultado'
  reqId: string
  ok: boolean
  /** Só com `ok: false`: por que a mesa não aceitou, em texto curto para o jogador. Ausente = sem motivo. */
  motivo?: string
}

/** F2: as animações novas para esta conexão (`efeitosParaJogador`), até `EFEITOS_POR_MENSAGEM`, `seq` crescente. */
export interface BatalhaEfeitosMessage {
  type: 'batalha.efeitos'
  efeitos: EfeitoParaJogador[]
}

/** As mensagens de batalha do host (entram na união `HostMessage`). */
export type BatalhaHostMessage = BatalhaEstadoMessage | BatalhaAliadosMessage | BatalhaResultadoMessage | BatalhaEfeitosMessage | BatalhaMiraNaMesaMessage

// ---- Fase D do alcance: a mira viaja (docs/design/habilidades/ALCANCE.md §6) ----

/**
 * Jogador → host: a mira que ele tem aberta, no molde do laser (leve, fora do `batalha.estado`,
 * sem `reqId` nem resposta). Só o id da ação: a forma e a cor quem resolve é o host, pelo cartão
 * dele. Sai ao abrir, ao virar, ao escolher o ponto ou o centro e ao fechar (`off`); o passar do
 * mouse fica só na tela dele. `alvos` (B07, 27/12/2026): as fichas marcadas, só para o mestre.
 */
export type BatalhaMiraMessage =
  | { type: 'batalha.mira'; tokenId: string; acao: AcaoDaMira; direcao?: LadoDaMira; ponto?: Casa; centroId?: string; poupadas?: Casa[]; alvos?: string[] }
  | { type: 'batalha.mira'; off: true }

/**
 * A mira de alguém como sai a cada tela: só a forma (já com as condições), a cor, se as casas de
 * quem usa acendem e para onde olha. Sem nome, sem id de cartão, sem número de dano, sem aviso.
 */
export interface MiraNaMesaNoFio {
  tokenId: string
  forma: FormaDoAlcance
  cor: CorDoAlcance
  acendeQuemUsa: boolean
  direcao?: LadoDaMira
  /** O centro da área num ponto (a casa da granada). */
  ponto?: Casa
  /** O centro da área numa ficha; só vai a quem vê essa ficha. */
  centroId?: string
  /** Fila 8 (22/12/2026): as casas que quem mira poupou. Não diz quem está nelas. */
  poupadas?: Casa[]
}

/**
 * B07 (27/12/2026): a mira de um jogador como a TELA DO MESTRE a recebe, com as fichas marcadas (a casa vermelha). Não é
 * mensagem: não sai do computador dele. Aos outros jogadores vai só a `MiraNaMesaNoFio`.
 */
export interface MiraNaTelaDoMestre extends MiraNaMesaNoFio {
  alvos?: readonly string[]
}

/** Host → cada tela que vê a ficha de quem mira. `off` = a mira fechou, a vez passou ou a ficha sumiu da tela dele. */
export type BatalhaMiraNaMesaMessage = ({ type: 'batalha.miraNaMesa' } & MiraNaMesaNoFio) | { type: 'batalha.miraNaMesa'; tokenId: string; off: true }
