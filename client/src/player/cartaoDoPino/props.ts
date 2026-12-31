import type { AcoesDoPinoNovo } from '../pinos/PapelDoPino'
import type { Pin, Stair } from '../../types/map'
import type { CompraNotice, LockAnswerPhase } from '../playerConnection'
import type { PinTravelChoice } from '../../lib/pinTravelers'
import type { PlayerBalcaoProps } from './PlayerBalcao'

// As props do cartão do ponto de interesse (`PlayerPinCard.tsx`), fora do componente desde o corte da Fase 3.

/**
 * O que o cartão lê do pino: o pino do mapa, ou o cartão que o mestre mostrou
 * ("Mostrar agora a…", `PinCard`), que chega SEM posição. A posição é
 * opcional aqui de propósito: o cartão nunca usa onde o pino está.
 */
export type PinDoCartao = Omit<Pin, 'x' | 'y'> & Partial<Pick<Pin, 'x' | 'y'>>

export interface PlayerPinCardProps {
  pin: PinDoCartao
  onClose: () => void
  /**
   * Pino de viagem: manda o pedido de passagem, num toque (a pergunta só abre
   * para escolher fichas ou avisar da passagem só de ida). Ausente = o cartão
   * não oferece passar, só lê. `exitId` é a saída escolhida
   * numa encruzilhada; no pino de uma saída ele não vem. `tokenIds` são as
   * fichas marcadas no "Quem passa?"; sem a escolha (uma ficha só), não vem.
   */
  onRequestTravel?: (exitId?: string, tokenIds?: string[]) => void
  /**
   * ESCOLHER FICHAS NO PINO: as fichas do jogador que podem passar por este
   * pino (`lib/pinTravelers.ts`), a da frente primeiro. Com duas ou mais, a
   * pergunta de confirmar ganha "Quem passa?", com todas marcadas.
   */
  travelers?: readonly PinTravelChoice[]
  /** Já há um pedido esperando o mestre: não dá para pedir de novo. */
  travelWaiting?: boolean
  /** ITEM PEGÁVEL: "Pegar" o item do pino. Ausente = o cartão não oferece pegar. */
  onTakeItem?: () => void
  /** Já há um "Pegar" esperando o mestre: o botão fica desligado. */
  takeWaiting?: boolean
  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" pela parada sem ela. `true` = o
   * chamado saiu (a conexão estava de pé). Ausente = o cartão não oferece chamar.
   */
  onChamarCabine?: () => boolean
  /** ALAVANCA: "Puxar a alavanca". Ausente = o cartão só lê. Só vale no pino do tipo alavanca. */
  onPullLever?: () => void
  /**
   * LOJA COM PREÇOS: manda o "Quero" da mercadoria `itemId` ao mestre. O
   * cartão fica aberto (quem compra continua olhando a banca). Ausente = a
   * lista aparece, mas sem "Quero".
   */
  onBuy?: (itemId: string) => void
  /** O último "Quero" NESTA banca e onde ele está; ausente = nenhum. */
  compra?: CompraNotice
  /** A LOJA: entra na vitrine. Só no ponto que veio com `vitrineNaTela`. Ausente = o cartão que o mestre mostrou, só para ler. */
  onEntrarNaLoja?: () => void
  /** O BALCÃO DA LOJA: falar com o lojista e vender a ele; `longe` e `moedas` valem também para o "Quero". Ausente = o cartão só mostra as mercadorias. */
  balcao?: Omit<PlayerBalcaoProps, 'aberta'>
  /**
   * As escadas do recorte. OBRIGATÓRIO: quando o pino é a passagem de uma
   * ESCADA que leva a outro andar (`Pin.escadaId`), o cartão acha a escada
   * aqui e vira "Subir"/"Descer" — sem imagem, sem descrição de ponto de
   * interesse e, como todo cartão, sem o nome do andar. Ser obrigatório é o
   * que impede quem abre o cartão de esquecer a escada.
   */
  stairs: readonly Stair[]
  /**
   * LEITURA DA PISTA: o cartão abriu com o texto à mostra. Sai uma vez por
   * pino aberto — pacote novo do mesmo pino não repete — e nunca com o pino
   * "só de perto" visto de longe: sai quando o texto chega.
   */
  onRead?: (pinId: string) => void
  /**
   * FECHADURA COM SEGREDO: manda a tentativa ao host. Ausente = o cartão não
   * oferece tentar (a fechadura aparece, mas sem "Tentar").
   */
  onTryLock?: (tentativa: string) => void
  /** A resposta do host à última tentativa NESTE pino; ausente = nenhuma. */
  lockPhase?: LockAnswerPhase
  /** Passagem trancada: o jogador já pediu "Me avise quando der" por este pino. */
  watching?: boolean
  /**
   * Liga (`true`) ou desliga o aviso de quando a passagem trancada abrir.
   * Ausente = o cartão trancado só lê, sem botão.
   */
  onWatch?: (on: boolean) => void
  /**
   * Nenhuma ficha do jogador encosta no pino (`alcancaPino`, a regra do
   * host). O cartão abre para leitura, mas a passagem fica apagada com
   * "Chegue mais perto para passar" até a ficha chegar.
   */
  longe?: boolean
  /**
   * CONGELAR FICHA: a ficha que passaria está congelada pelo mestre — o host
   * recusaria. A passagem fica apagada com "Congelado pelo mestre", que vence
   * o "Chegue mais perto": chegar perto não adiantaria.
   */
  congelado?: boolean
  /**
   * VEÍCULO: as fichas dele que passariam vão a bordo sem dirigir
   * (`passagemABordo`) — o host recusaria com `a_bordo`. A passagem fica
   * apagada com "A bordo: desça para viajar", que vence o "Chegue mais perto"
   * (a bordo ela não anda até o pino) e perde para o congelado (descer não
   * adiantaria).
   */
  aBordo?: boolean
  /**
   * ESPIAR PELA PASSAGEM: pino de viagem que "dá vista" ganha o botão
   * "Espiar". Ausente = o cartão não oferece. Quem confere se a ficha está
   * encostada é o host; a recusa aparece fora do cartão.
   */
  onPeek?: () => void
  /** A espiada foi pedida e o host ainda não respondeu. */
  peekWaiting?: boolean
  /**
   * BARRAR A PASSAGEM: `on: true` barra o pino deste lado; `false` tira a
   * barra. Só vem com a ficha dele encostada no pino (a mesma conta do host,
   * `lib/ferrolho.ts`); ausente = o cartão não oferece barrar.
   */
  onBarrar?: (on: boolean) => void
  /** ANIMAÇÃO DO CENÁRIO: "Ver animação" na foto do pino "!" que tem uma. Ausente = sem o botão. */
  onVerAnimacao?: () => void
  /**
   * PESCA "Jogador toca no pino": "Pescar" pede o convite ao mestre. Apagado
   * com a ficha longe (`longe`, a mesma regra do item no chão). Ausente = o
   * cartão só diz como se pesca ali.
   */
  onPescar?: () => void
  /** MESA DE ALQUIMIA: "Usar a mesa" pede a bancada ao mestre. Apagado com a ficha longe. Ausente = o cartão só diz como se usa. */
  onUsarAMesa?: () => void
  /** CASSINO: "Jogar" na máquina, ou "Ir ao balcão". Ausente = o cartão que o mestre mostrou, sem como pedir daqui. */
  onJogarNoCassino?: () => void
  /**
   * TIRO "Jogador toca no pino": "Atirar" pede o convite da barraca ao mestre,
   * como o "Pescar". Apagado com a ficha longe. Ausente = o cartão só diz como
   * se joga ali.
   */
  onAtirar?: () => void
  /**
   * FOGO "Apagar o fogo": pede um incêndio só deste jogador, como o "Atirar".
   * Apagado com a ficha longe. Ausente = o cartão só diz como se joga ali. A
   * equipe continua vindo do mestre, pelo painel.
   */
  onApagarFogo?: () => void
  /**
   * BOLHA "Apagar com bolhas": pede uma partida só deste jogador, como o
   * "Apagar o fogo". Apagado com a ficha longe. Ausente = o cartão só diz como
   * se joga ali. A equipe continua vindo do mestre, pelo painel.
   */
  onApagarComBolhas?: () => void
  /**
   * ALAVANCA "Girar a alavanca": pede uma rodada só deste jogador, como o
   * "Apagar com bolhas". Apagado com a ficha longe. Ausente = o cartão só diz
   * como se joga ali. A equipe continua vindo do mestre, pelo painel.
   */
  onGirarAlavanca?: () => void
  /**
   * PUZZLE: "Examinar" pede ao host para entrar no puzzle do selo, e a tela do
   * puzzle abre quando a vista chegar. Apagado com a ficha longe. Ausente = o
   * cartão só diz que há um mecanismo ali.
   */
  onExaminar?: () => void
  /** PINO NOVO: o jeito de mostrar e os gestos do pé do papel. Ausente = só lê (o "Mostrar agora a…"). */
  pinoNovo?: AcoesDoPinoNovo
  /** O jeito de mostrar do cartão que chegou inteiro, sem o pino na tela. */
  jeito?: AcoesDoPinoNovo['jeito']
}
