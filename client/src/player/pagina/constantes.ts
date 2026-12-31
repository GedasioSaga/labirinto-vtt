// Constantes e ajudantes puros da sessão do jogador (`main.tsx`): listas vazias estáveis, textos fixos e prazos.

import type { AtributoDoSistema } from '../../lib/sistemaDeRpg'
import type { SignalMark, DestinationMark } from '../../lib/signals'
import type { RemoteLaser } from '../../lib/laser'
import type { NoteEntry, ClueEntry } from '../../net/protocol'
import type { DiceRollEntry } from '../../lib/dice'
import type { EcoNaTela } from '../../lib/eco/desenhoDoEco'
import type { Pin, Prop, Stair, RegionPoint, Token, AlturaDoPiso } from '../../types/map'
import type { VisitedPlace } from '../playerPlaces'
import type { PersonalNote } from '../personalNotes'
import type { PinTravelChoice } from '../../lib/pinTravelers'
import { itemOfPin } from '../../lib/items'
import { lojaParaJogador } from '../../lib/loja'
import { EFEITO_DA_ALTURA } from '../../lib/terrenoAlto'
import type { GiveChoice } from '../tokenCard'
import type { TokenCardGive } from '../PlayerTokenCard'

/** Referência estável: um `[]` novo a cada render redesenharia o canvas sem motivo. */
export const NO_TOKENS: string[] = []

/** Mesa sem sistema de RPG: nenhum atributo ajuda nas fechaduras (a mesma lista sempre, para não refazer a moldura). */
export const SEM_ATRIBUTOS: readonly AtributoDoSistema[] = []

export const NO_SIGNALS: SignalMark[] = []

export const NO_DESTINATIONS: DestinationMark[] = []

export const NO_PLAYER_LASERS: RemoteLaser[] = []

export const SEM_ECOS: readonly EcoNaTela[] = []
export const SEM_OBJETOS: readonly Prop[] = []

export const NO_NOTES: NoteEntry[] = []

export const NO_CLUES: ClueEntry[] = []

export const NO_DICE_ROLLS: DiceRollEntry[] = []

export const NO_PINS: Pin[] = []

export const NO_PLACES: VisitedPlace[] = []

export const NO_PERSONAL_NOTES: readonly PersonalNote[] = []

export const NO_TRAVELERS: PinTravelChoice[] = []

/** O cartão mostrado pelo mestre nunca é de escada: vem só "!" ou "?". */
export const NO_STAIRS: Stair[] = []

/** MAPA POR ANDARES: outro andar não tem visão agora — só a memória. */
export const NO_VISION: RegionPoint[][] = []

/** Outro andar é só para olhar: arrastar ficha lá não pede nada ao mestre. */
export const IGNORE_MOVE = (): void => {}

/** TERRENO ALTO: sem fichas do piso de cima (referência estável). */
export const SEM_FICHAS_DE_CIMA: readonly Token[] = []

/** O cartão do pino tem o que a revelação do local não tem: o "Pegar" do item, a banca da loja ou a porta da vitrine (que abre também sem nada à vista). */
export function cartaoTemOQueFazer(pino: Pin): boolean {
  return itemOfPin(pino) !== null || lojaParaJogador(pino) !== null || pino.vitrineNaTela === true
}

/** TERRENO ALTO: o filtro CSS da vista do piso de baixo — mais alto, mais borrado, mais escuro e com menos cor. */
export function filtroDaVistaDeBaixo(altura: AlturaDoPiso): string {
  const efeito = EFEITO_DA_ALTURA[altura]
  return `blur(${efeito.borraoPx}px) brightness(${efeito.brilho}) saturate(${efeito.saturacao})`
}

/** O aviso do "Me avise quando der". */
export const PASSAGE_OPENED_TEXT = 'A passagem que você marcou abriu: já dá para passar.'

/** O Recarregar da arma equipada na ficha: na batalha a recarga é pela vez (a mesma frase da recusa do host). */
export const RECARGA_NA_BATALHA = 'Na batalha, recarregue pela sua vez.'

/** O Recarregar / Trocar bala da vez que não saiu daqui (a recusa do host chega pelo aviso da batalha). */
export const RECARGA_NA_VEZ_NAO_SAIU = 'Não saiu: sem conexão com o mestre, ou a vez já passou.'

/** O Recarregar da ficha cujo boneco não está neste mapa (a mochila não veio). */
export const RECARGA_SEM_A_FICHA = 'A ficha não está neste mapa: recarregue quando ela estiver.'

export const PADRAO_SEM_A_FICHA = 'A ficha não está neste mapa: marque a arma padrão quando ela estiver.'

/** A escolha pura do "Dar item" (`giveChoiceFor`) com o envio de verdade. */
export function withGive(choice: GiveChoice, onGive: (itemId: string) => void): TokenCardGive {
  return choice.kind === 'ready' ? { kind: 'ready', items: choice.items, onGive } : choice
}

/**
 * Prazo do aperto de mão. Passado ele, "Conectando…" vira explicação.
 *
 * Oito segundos: o handshake de uma sala na mesma rede fecha em milissegundos,
 * e perto de dez a atenção da pessoa já foi embora (Nielsen, limites de tempo
 * de resposta). Generoso o bastante para um Wi-Fi ruim, curto o bastante para
 * a tela não parecer travada.
 */
export const HANDSHAKE_DEADLINE_MS = 8_000
