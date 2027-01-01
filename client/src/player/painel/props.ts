import type { BotaoDoMundo } from '../mundo/usarMundoDeLonge'
import type { ComponentProps, RefObject } from 'react'
import type { PlayerBackpack } from '../PlayerBackpack'
import type { ClueEntry, OwnTokenElsewhere, PartyMember } from '../../net/protocol'
import type { Pin, RegionPoint, TokenContract } from '../../types/map'
import type { ColecaoProgresso } from '../../lib/colecao'
import type { PlayerChatProps } from '../PlayerChat'
import type { VisitedPlace } from '../playerPlaces'
import type { DiceFeedRoll } from '../../components/DiceControls'
import type { DiceRequest } from '../../lib/dice'
import type { PlayerMapShareProps } from '../PlayerMapShare'
import type { PlayerMarkFormProps } from '../PlayerMarkForm'
import type { FerramentaDeMedida } from '../../lib/batalha/ferramentasDoJogador'
import type { PlayerViewSettings } from './ajustes'

// As props do painel do jogador (`PlayerPanel.tsx`) e os tipos que ele recebe, fora do componente desde o corte da Fase 3.

export interface PlayerCharacter {
  id: string
  name: string
  /** AJUDANTE CONTRATADO: o acordo da ficha emprestada pelo mestre. Ausente = personagem do jogador. */
  contrato?: TokenContract
  /** NPC EMPRESTADO: NPC do mestre dado a este jogador sem acordo. Anda com ele, mas nome e foto não são dele. */
  emprestada?: boolean
}

/** O que o Painel repassa à aba Chat: o Grupo vem de `party`, e "à vista" sai da aba escolhida com o painel aberto. */
export type PlayerPanelChat = Omit<PlayerChatProps, 'party' | 'visible'>

/** ESCONDER-SE: o "Esconder" do personagem próprio. Quem decide é o mestre. */
export interface PlayerHideControls {
  /** A ficha dele está oculta para os outros jogadores (o mestre deixou). */
  hidden: boolean
  /** O pedido espera o mestre. */
  waiting: boolean
  /** "Esconder": pede ao mestre, pelo socket, que a ficha suma dos outros. */
  onRequest: (tokenId: string) => void
}

export interface PlayerPanelProps {
  characters: PlayerCharacter[]
  /** Cor CSS da bolinha: a mesma do token do jogador no canvas. */
  characterColor: string
  settings: PlayerViewSettings
  /** O mestre mostra a grade deste mapa? Sem ela, a caixa "Grade" fica parada e diz isso. Ausente = mostra. */
  gradeDoMestre?: boolean
  onSettingsChange: (settings: PlayerViewSettings) => void
  /**
   * Centralizar a ficha. `animate`: o pedido veio do dedo ou do mouse, e a câmera
   * desliza até ela. Sem ele (o teclado), é o pedido de sempre: a câmera salta.
   */
  onFocusToken: (tokenId: string, animate?: boolean) => void
  /** Modo "Sinalizar" ligado: o próximo toque no mapa vira sinal. */
  signalArmed: boolean
  onToggleSignal: () => void
  /** Modo "Medir" ligado: arrastar no mapa mede a distância (só nesta tela). */
  measureArmed: boolean
  onToggleMeasure: () => void
  /**
   * MODO BATALHA (B6): a cena dele está em batalha. O Medir sai de "No mapa" e
   * vai para "Em batalha", ao lado de Círculo, Cone e Visão (decisão 2).
   */
  batalha?: boolean
  /** MODO BATALHA (B6): blocos que as fichas dele andaram desde que a batalha ligou (ou o mestre zerou). */
  andou?: number
  /** A cena dela é um mapa do mundo: as peças que tocam o mapa da cena saem da frente. */
  noMundo?: boolean
  /** Os mapas do mundo que ela pode abrir daqui, um botão cada. Ausente ou vazio = nenhum. */
  mundos?: readonly BotaoDoMundo[]
  onAbrirMundo?: (lugar: string) => void
  /** A peça de medir escolhida em batalha. */
  ferramenta?: FerramentaDeMedida
  onFerramenta?: (ferramenta: FerramentaDeMedida) => void
  /** COMPARTILHAR COM O MESTRE (B6): o interruptor, junto das ferramentas de medir. Ausente = sem interruptor. */
  compartilharComMestre?: { ligado: boolean; onChange: (ligado: boolean) => void }
  /** Modo "Laser" ligado: segurar e arrastar no mapa aponta, e quem está na mesma cena vê. */
  laserArmed: boolean
  onToggleLaser: () => void
  /** Modo "Marcar destino" ligado: o próximo toque no mapa põe a marca "vamos para cá". Sem o callback, não há botão. */
  destinationArmed?: boolean
  onToggleDestination?: () => void
  /** A marca dele está no mapa: aparece o "Tirar marca". */
  hasDestination?: boolean
  onClearDestination?: () => void
  /** Nome novo do próprio token (já aparado); o mestre recebe pelo socket. */
  onRenameToken: (tokenId: string, name: string) => void
  /** Foto nova do próprio token. Rejeita (lança) quando a imagem não serve, e o aviso vai para a tela. */
  onChangeTokenPhoto: (tokenId: string, file: File) => Promise<void>
  /** ESCONDER-SE. Ausente (tela antiga, teste) = sem o botão. */
  hide?: PlayerHideControls
  /** O painel e a barra de cima: a câmera mede o que eles cobrem para centrar a ficha no que sobra. */
  panelRef?: RefObject<HTMLElement | null>
  barRef?: RefObject<HTMLDivElement | null>
  /** MINHAS PISTAS, da mais antiga à mais nova: a aba Lugares as mostra por lugar, a mais nova em cima. */
  clues?: readonly ClueEntry[]
  /** Tocou numa pista da aba Lugares: reabre o cartão dela. */
  onOpenClue?: (clueId: string) => void
  /** COLEÇÃO DE PISTAS: "Letreiro 5 de 12", acima da lista. Tocar numa peça reabre a pista dela (`onOpenClue`). */
  colecoes?: readonly ColecaoProgresso[]
  /** ITEM PEGÁVEL: a seção "Comigo". Ausente = o painel de sempre. */
  backpack?: ComponentProps<typeof PlayerBackpack>
  /**
   * Os outros jogadores da mesa e onde estão para ele. `undefined` = o mestre
   * ainda não mandou (ou é antigo e nunca manda): a seção não aparece, em vez
   * de afirmar que ele está sozinho.
   */
  party?: PartyMember[]
  /** CHAT: a aba "Chat". Ausente (antes do `welcome` do mestre, tela antiga, teste) = a aba não aparece. */
  chat?: PlayerPanelChat
  /** LUGARES: os pinos do recorte da cena (o que a névoa esconde nem chega aqui). */
  pins?: readonly Pin[]
  /** LUGARES: por onde ele já passou, na ordem da primeira visita. */
  places?: readonly VisitedPlace[]
  /** Id do lugar onde ele está agora. */
  currentPlace?: string
  /** Nomes que o jogador deu, por id de lugar. */
  placeNames?: Readonly<Record<string, string>>
  /** Tocou num ponto conhecido: a câmera centra nele. */
  onFocusPoint?: (point: RegionPoint) => void
  /** Renomeou um lugar (vazio = volta ao "Lugar N"). */
  onRenamePlace?: (placeId: string, name: string) => void
  /** Modo "Anotar" ligado: o próximo toque no mapa marca onde vai a anotação pessoal. Sem o callback, não há botão. */
  noteArmed?: boolean
  onToggleNote?: () => void
  /** DADO ROLADO NA SALA: pede a rolagem ao host; `soMestre` só na rolagem reservada (ela e o mestre a veem). Sem o callback, não há aba Dados. */
  onRollDice?: (request: DiceRequest, soMestre?: true) => void
  /**
   * As rolagens da mesa, como chegam do host. Na GAVETA a aba Dados as mostra
   * embaixo do formulário: aberta, a gaveta tira de cena a lista que flutua
   * sobre o mapa, e quem rola por ela vê o resultado sem fechá-la.
   */
  diceRolls?: readonly DiceFeedRoll[]
  /** MINHAS FICHAS EM OUTRAS CENAS: as fichas dele fora da cena na tela, com a Sala ('' = sem nome que ele leia). */
  elsewhere?: readonly OwnTokenElsewhere[]
  /** "Olhar por…": tocou numa ficha de fora; a cena da tela passa a ser a dela. */
  onSwitchView?: (tokenId: string) => void
  /** "Mostrar meu mapa a…": ausente = a tela não oferece (teste, tela antiga). */
  mapShare?: PlayerMapShareProps
  /** BILHETE NO LUGAR — "Deixar marca aqui…": ausente = a tela não oferece (teste, tela antiga). */
  markForm?: PlayerMarkFormProps
  /** VOLTO JÁ: sair da mesa por um instante. Sem ele, o botão não aparece. */
  onStepAway?: () => void
  /** CONTAS: "Sair" — deixa a sala e este aparelho esquece a conta (troca de conta). Sem ele, o botão não aparece. */
  onSignOut?: () => void
  /**
   * FICHA DE PERSONAGEM: o botão "Ficha" na barra de cima. `byKeyboard` = acionado por
   * Enter/Espaço (entra sem animação). O "Inventário" saiu da barra em 04/12/2026: ele mora
   * no painel, com a tecla I e o expandir (PlayerBackpack.tsx). Ausente (mapa solto, mestre
   * antigo: o host não serve ficha) = sem o botão.
   */
  onOpenFicha?: (byKeyboard: boolean) => void
  /**
   * DOCUMENTOS (tecla D): o botão "Documentos" na barra de cima, com o
   * selo dos documentos novos. `byKeyboard` como no Inventário. Ausente (mapa
   * solto, mestre antigo: o host não serve ficha) = sem o botão.
   */
  documentos?: BotaoDosDocumentos
  /**
   * PAINEL DO JOGADOR (protótipo aprovado em 19/11/2026): com a faixa da ordem dos
   * turnos na tela (a batalha da cena dele, One Piece ou Dragon Ball), a barra fica
   * com "Painel" e três ícones, cada um com o nome no balão: "Centralizar em mim"
   * (o "Minha ficha", que centra a câmera), "Documentos (D)" e "Ficha de
   * personagem". Sai a dupla "Minha ficha" / "Ficha" e o vão da faixa cresce. Sem
   * a faixa (inclusive no modo batalha B6 sem ordem), a barra de sempre.
   */
  barraDaBatalha?: boolean
}

/** DOCUMENTOS: o botão da barra. `aberto` = a gaveta da lista está aberta. */
export interface BotaoDosDocumentos {
  /** Quantos estão com o aviso de novo (dados pelo mestre ou por um puzzle, ainda não lidos). */
  novos: number
  aberto: boolean
  onAbrir: (byKeyboard: boolean) => void
}
