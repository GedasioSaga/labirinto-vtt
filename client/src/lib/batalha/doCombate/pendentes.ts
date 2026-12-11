import type { AutorDaAcao } from '../turnos'
import type { PedidoDeAjuda } from '../requisitos/modelo'
import type { PedidoDeAcao, PedidoDeEvolucao } from './pedidos'
import type { Modificador } from '../../personagem'

/**
 * O que espera o mestre (corte de `combate.ts`, Fase 3): a forma pendente, o pedido de ajuda e a
 * decisão da forma. Só tipos e tetos; importe de `combate.ts`, como sempre.
 */

/**
 * Construtor C6 (tela do mestre ao transformar): a forma com a peça "o mestre
 * decide os números" (`formaDecididaPeloMestre`) não liga no pedido. O pedido
 * gasta a ação, os usos e o Overload como sempre e nasce esta PENDÊNCIA: o
 * mestre escolhe os modificadores e, se quiser, uma habilidade que ela ganha
 * (`decidirForma`), e só aí a forma liga. Só do mestre; o dono vê "o mestre
 * está decidindo" pelo recorte (`FormaEsperandoOMestre`).
 */
export interface FormaPendente {
  /** `decisao_<uuid>`. */
  id: string
  /** A linha "transformacao" do pedido (o Desfazer dela tira a pendência, ou a forma decidida). */
  linhaId: string
  rodada: number
  /** A carta da vez do pedido: a Duração da forma conta a partir desta vez, não da vez em que o mestre decidiu. */
  cartaId: string
  autor: AutorDaAcao
  tokenId: string
  personagemId: string
  cartaoId: string
  /** O nome da forma na ficha ("Sulong"), para a fila do mestre. */
  nome: string
  /** O pedido quis a imagem da forma no token e no retrato. */
  trocarImagem: boolean
}

/** C6: formas esperando o mestre numa cena. */
export const FORMAS_PENDENTES_MAX = 8

/**
 * REQUISITOS, fase E (REQUISITOS.md §7): o pedido de ajuda a um aliado (G1 paga, G2 tem a marca),
 * no molde da `FormaPendente`. Nada é gasto até o aceite; o aceite roda o pedido congelado pelo
 * portão inteiro de novo, com o autor de quem pediu. Nunca vai à batalha salva.
 *
 * `estado` diferente de `esperando` é o aviso para quem pediu ("Aira recusou", "o pedido venceu"):
 * fica até ele pedir de novo, a vez passar ou `AVISO_DA_AJUDA_MS`.
 */
export interface AjudaPendente extends PedidoDeAjuda<AcaoDaAjuda> {
  /** Quem pediu, como o registro o mostra; o aceite age com este autor. */
  autor: AutorDaAcao
  /** A vez em que nasceu: passar a vez cancela. */
  vez: { cartaId: string | null; rodada: number }
  /** O personagem do aliado (o dono dele responde); `null` = o mestre responde (NPC aliado). */
  paraPersonagemId: string | null
  /** O nome de quem pede e do aliado, e o nome da técnica, para as duas telas. */
  nomeDe: string
  nomePara: string
  tecnica: string
  /** G1 que gasta: o que o aliado paga (sai dele, não entra em quem pede). Ausente = só ajuda (G2). */
  paga?: { recurso: 'sp' | 'hp' | 'escudo'; n: number }
  /** J2 ("o mestre decide"): o pedido é ao mestre, que aprova ou recusa (com o prazo do aliado). */
  aoMestre?: true
  /** J2 depois do G1/G2: o aliado já aceitou; a aprovação roda o pedido com os dois aceites. */
  jaAceita?: true
  estado: 'esperando' | 'recusado' | 'venceu' | 'cancelado' | 'naoPassou'
  /** Com `estado` diferente de `esperando`: o porquê curto ("Aira recusou", "a vez passou"). */
  motivo?: string
  /** Quando o aviso nasceu (relógio do host), para sumir sozinho. */
  fechadoEm?: number
}

/** A ação congelada do pedido de ajuda: agir (técnica, Atacar, item, ligar a forma) ou Evoluir. */
export type AcaoDaAjuda = { tipo: 'agir'; vez: { cartaId: string; rodada: number } | null; pedido: PedidoDeAcao } | { tipo: 'evoluir'; pedido: PedidoDeEvolucao }

/** Pedidos de ajuda numa cena (um por ficha que pede; o teto só segura forja). */
export const AJUDAS_PENDENTES_MAX = 16
/** Quanto o aviso de recusa, prazo ou cancelamento fica na tela de quem pediu. */
export const AVISO_DA_AJUDA_MS = 15_000
/** C6: modificadores que o mestre decide numa forma (atributos e recursos de atual e máximo). */
export const MODS_DA_DECISAO_MAX = 8
/** C6: o nome da habilidade que a forma ganha. */
export const NOME_DA_HABILIDADE_MAX = 40
/** C6: o que a habilidade faz, em texto (o app só lembra; o mestre aplica). */
export const TEXTO_DA_HABILIDADE_MAX = 300

/** C6: o que o mestre decidiu ao transformar. `habilidade` `null` = não ganha nenhuma. */
export interface DecisaoDaForma {
  mods: readonly Modificador[]
  habilidade: { nome: string; texto: string } | null
}
