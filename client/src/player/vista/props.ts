/** As props da tela do jogador e os tipos que o `main.tsx` usa (saíram do `PlayerView.tsx`, Fase 3). */
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { FiguranteNoFio, OlharDaVisao, RoofPeek } from '../../lib/fogFilter'
import type { RastrosRecebidos } from '../../regras/rastrosNoFio'
import type { TrilhaNoFio } from '../../net/protocol'
import type { BaixoNoFio, ForaNoFio } from '../../net/protocoloDaVista'
import type { SomPelaPortaNoFio } from '../../net/protocoloDoSomPelaPorta'
import type { FaixaDaRocha } from './cavernaNaCena'
import type { AvisosDaVidaNaTela } from './genteNaCena'
import type { TrensNaPagina } from '../conexao/tremNaConexao'
import type { Exploration } from '../../lib/exploration'
import type { PlayerHazard } from '../../lib/hazards'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import type { Bounds, Camera } from '../../pixi/world'
import type { FundoRecebido } from '../conexao/despachoDoFundo'
import type { RetanguloNaTela } from '../documentosDoJogador'
import type { LuzDoJogador } from '../../lib/periodo'
import type { JudgeNaCena } from '../../lib/batalha/judge'
import type { CampoDaBatalha } from '../../lib/batalha/marcasNoCampo'
import type { FotosDaForma, SelosNasFichas } from '../../pixi/tokenPhotoSprite'
import type { DestinationMark, SignalMark } from '../../lib/signals'
import type { LaserTrail, RemoteLaser } from '../../lib/laser'
import type { PlayerViewSettings } from '../PlayerPanel'
import type { CaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import type { FerramentaDeMedida, MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import type { ArmadilhaParaJogador, MuralhaDaZona } from '../../lib/batalha/combate'
import type { SharedRoute } from '../playerConnection'
import type { ZoomLimits, ZoomStepRequest } from '../playerZoom'
import type { PersonalNote } from '../personalNotes'
import type { EspelhoDaCamera } from '../espelhoDaCamera'
import type { EfeitosDoCorpo } from '../../regras/corpoNaTela'
import type { ViagemNaTela } from './viagemNaTela'

/** Pedido de "leve a câmera até este ponto" (Minhas notas e os pontos conhecidos da aba Lugares). */
export interface FocusPointRequest {
  x: number
  y: number
  seq: number
  /** Quanto do mundo (px) cabe no lado menor da tela. Ausente = o zoom de agora. */
  mostrarPx?: number
  /** Volta exata a esta câmera (o "Voltar" da puxada); `x` e `y` ficam de reserva. */
  camera?: Camera
  /** Desliza em vez de saltar (menos com movimento reduzido ou pinça em curso). */
  suave?: true
}

/** BATALHA F2 (S4): onde uma ficha está na tela, em px da JANELA (o `clientX`/`clientY` do DOM), e o raio desenhado dela em px de tela. */
export interface FichaNaTela {
  x: number
  y: number
  raio: number
}

/** A consulta que o mapa entrega a quem monta (`onFichaNaTela`). `null` = a ficha não está desenhada agora (fora do recorte, escondida, mapa ainda montando). */
export type ConsultaDaFichaNaTela = (tokenId: string) => FichaNaTela | null

/** A consulta depois que o mapa desmonta: nenhuma ficha está desenhada. */
export const NENHUMA_FICHA_NA_TELA: ConsultaDaFichaNaTela = () => null

export interface PlayerViewProps {
  map: MapData
  vision: RegionPoint[][]
  /** Memória do que o jogador já viu; ausente = nada explorado além da visão atual. */
  explored?: Exploration
  /** Zonas ocultas ativas do mestre: pintadas de preto por cima da planta. */
  concealed?: RegionPoint[][]
  /** ZONA DE PERIGO: salas tomadas que o jogador enxerga agora (o host já recortou). */
  hazards?: readonly PlayerHazard[]
  /** GATILHO DE ÁREA: armadilhas/alarmes que o mestre revelou (o host já recortou). */
  gatilhos?: readonly PlayerAreaTrigger[]
  /** Cone pelo vão de prédio com teto: o telhado abre só aqui (`roofCut.ts`). */
  glimpses?: RegionPoint[][]
  /** Espiada pela porta aberta: o telhado desses prédios sai recortado pela visão de quem está no vão. */
  peek?: RoofPeek
  /** PORTAS POR ATRAVESSAR: portas com o outro lado ainda na névoa (o host já recortou); ganham um ponto claro. */
  porAtravessar?: readonly string[]
  /**
   * QUEDA DO ALCANCE (peça D das sombras, `snapshot.olhares`): o olhar das fichas dele.
   * Ausente = sem a queda (o escuro fica o de antes).
   */
  olhares?: readonly OlharDaVisao[]
  /**
   * CEGUEIRA (`snapshot.ondas`): onde está quem um olho cego dele sente e não vê — só a posição.
   * Ausente = nenhuma onda.
   */
  ondas?: readonly RegionPoint[]
  /**
   * GENTE DE FUNDO (`snapshot.vida`, R0.3): os figurantes à vista dele, `[n, x, y, ang, aparência]` em 1/16 de casa,
   * desenhados como gente (`vista/genteNaCena.ts`). Ausente = ninguém à vista.
   */
  gente?: readonly FiguranteNoFio[]
  /** TREM: os vagões que ela vê (`vista/trensNaCena.ts`). Ausente = nenhum. */
  trens?: TrensNaPagina
  /** Os cones, as marcas e as ondas do barulho que ele vê (`vida`, R0.3). Ausente = nenhum. */
  avisosDaVida?: AvisosDaVidaNaTela
  /** RASTROS: as marcas no chão que ela vê (`vista/rastrosNaCena.ts`, faixa `rastrosDoMapa`). Ausente = nenhuma. */
  rastros?: RastrosRecebidos
  /** AVISTAMENTO (`ficha.semMarca`): as fichas que saíram da tela e não viram contorno. Ausente = nenhuma. */
  semMarca?: readonly string[]
  /** OLHAR PARA BAIXO: as aberturas já cortadas pelo mestre (`vista/aberturasNaCena.ts`, entre o chão e as fichas). */
  aberturasDaVista?: readonly BaixoNoFio[]
  /** A IMAGEM DE FUNDO do mestre (`vista/fundoNaCena.ts`): os pedaços que já chegaram. Ausente = a cor do mapa. */
  fundo?: FundoRecebido
  /** O FUNDO DA CENA (`pixi/fundoDaCena.ts`): um dos 15, atrás de tudo. As três vistas do alto vão por baixo do canvas (`VistaDoPredioNaTela`). */
  fundoDaCena?: ForaNoFio
  /** A VIAGEM (`net/protocoloDaViagem.ts`): o veículo em que ela está anda. O fundo corre e a tela balança. Ausente = parado. */
  viagem?: ViagemNaTela
  /**
   * FUNDO NO LUGAR DO ESCURO: o que ela não vê nem lembra é apagado, em vez de pintado de preto, e ali aparece o que está
   * atrás do mapa: o fundo da cena, a vista do alto ou o piso de baixo. Usa só a máscara do que ela já conhece.
   */
  fundoNoEscuro?: boolean
  /** SOM PELA PORTA: o que as fichas dela ouvem (`vista/arcosDoSomNaCena.ts` desenha o lado e a força). Ausente = nada. */
  somPelaPorta?: readonly SomPelaPortaNoFio[]
  ownTokens: string[]
  /**
   * LUZ (Luz L4b): o período da cena DESTE jogador e a tinta dele
   * (`snapshot.luz`). Ausente ou `null` = dia, sem tinta: a tela sai igual à
   * de antes da Luz.
   */
  luz?: LuzDoJogador | null
  /** MODO BATALHA (B5): a cena está em batalha (`snapshot.batalha`); a grade de batalha aparece por cima do mapa. */
  batalha?: boolean
  /** L7 (MUR): as Muralhas de pé que o host mandou (`batalha.estado`): a prévia do passo dá a volta nelas, como o host. */
  muralhas?: readonly MuralhaDaZona[]
  /** L8 (ARM): as armadilhas que ele pode ver (`batalha.estado`), com o véu de perigo, na camada das Muralhas. */
  armadilhas?: readonly ArmadilhaParaJogador[]
  /**
   * BATALHA F1: a ficha da vez, quando ele a vê (o token da carta da vez em
   * `batalha.estado`). Ganha o anel da vez, que chega pulsando na troca e bate
   * de leve a cada 3 s enquanto a vez for dela. `null`/omitido = nenhuma.
   */
  vezTokenId?: string | null
  /**
   * CAMPO DE BATALHA (19/11): o lado, o anel de quem espera e o alvo de cada
   * ficha que ele vê (`campoDoJogador`, lib/batalha/marcasNoCampo.ts). `null`/omitido = fora da batalha.
   */
  campo?: CampoDaBatalha | null
  /**
   * CAMPO DE BATALHA: a ficha DELE que tem a vez e os blocos que sobram (o Mov da
   * vez menos o andado), para as casas claras de até onde dá para andar. `null` = nenhuma.
   */
  alcanceDaVez?: { tokenId: string; sobra: number } | null
  /**
   * BATALHA F3 (fatia J): onde o Judge está (`batalha.estado.judge`); `null`/
   * omitido = fora de batalha. Por cima das fichas e da névoa (Q7), virado
   * para a ficha da vez que ele vê; a vez que ele não vê não o vira (Q8).
   */
  judge?: JudgeNaCena | null
  /** BATALHA F3: o `seq` do último gesto do Judge na fila de efeitos (`ultimoGestoDoJudge`); subir = ergue a carta. */
  gestoDoJudge?: number | null
  /**
   * BATALHA F3 (fatia T): por tokenId, a imagem da forma ligada que vence a
   * foto da ficha (`batalha.estado.aparencias`), com o src JÁ PRONTO para
   * carregar (`resolverComBase(URL_DA_MIDIA_NA_SALA)` ou a embutida).
   * `null`/omitido = nenhuma. Referência estável: o mapa novo só quando muda.
   */
  fotoDaForma?: FotosDaForma | null
  /**
   * BATALHA F3 (fatia T, Q5): por tokenId, os selos das cartas que ele vê
   * (`batalha.estado.cartas[i].selos`), escritos acima do disco. `null`/omitido = nenhum.
   */
  selosNasFichas?: SelosNasFichas | null
  /**
   * BATALHA F2 (S4): recebe a consulta da posição de uma ficha na tela (pela
   * câmera de agora: segue arrasto, zoom e deslize), assim que o mapa monta, e
   * uma que só devolve `null` quando ele desmonta (a perda do WebGL remonta e
   * entrega outra). Quem monta guarda a consulta num ref — num `setState` a
   * função viraria atualizador — e a chama no quadro em que desenha (o corte
   * do golpe, o d20 da reação, o número do dano, a marca da mira).
   */
  onFichaNaTela?: (consulta: ConsultaDaFichaNaTela) => void
  /**
   * BATALHA F2 (S4): a MIRA armada. Com ela, o toque curto numa ficha (a dele
   * inclusive, para a habilidade em si mesmo) a escolhe como alvo em vez de
   * abrir o cartão ou arrastar; o toque fora de ficha não faz nada (nem pino,
   * nem porta, nem andar), e segurar não vira sinal. A câmera continua livre
   * (arrastar, pinça, roda). Ausente = o mapa de sempre.
   */
  aoEscolherFicha?: (tokenId: string) => void
  /** MODO BATALHA (B6): o caminho andado que o host deixou ele ver (`snapshot.caminhos`). Ausente = nenhum. */
  caminhos?: CaminhosDaBatalha
  /**
   * ENCONTRO MARCADO: fichas com a marca "esperando" (o nome ganha
   * "· esperando"). Já vem do recorte do mestre: só ficha que o jogador vê.
   */
  waitingTokens?: readonly string[]
  settings: PlayerViewSettings
  /** Token a centralizar. `focusSeq` muda a cada pedido, para repetir o mesmo token. */
  focusTokenId: string | null
  focusSeq: number
  /**
   * O pedido `focusSeq` veio do dedo ou do mouse: a câmera desliza até a ficha
   * em `RECENTER_MS`, e o jogador vê para que lado ela estava. Falso (veio do
   * teclado), a câmera salta: ação de teclado não espera animação.
   */
  focusAnimate?: boolean
  /**
   * ATALHO NA MESMA CENA: o pedido `focusSeq` é a chegada pelo atalho. A ficha
   * vai direto ao ponto do outro lado e a câmera salta junto. O mapa é o mesmo,
   * então o snapshot da chegada começou um deslize que levaria a ficha em linha
   * reta pela tela, por cima de parede e névoa. Manda sobre `focusAnimate`.
   */
  focusSnap?: boolean
  /** `trilha`: por onde o veículo andou na mão de quem dirige. */
  onMove: (tokenId: string, x: number, y: number, trilha?: TrilhaNoFio) => void
  /** A ROTA COM PARADAS (22/12/2026, item 30): o arrasto com Ctrl pousou paradas; os pontos vão na ordem, o destino por último. */
  onRota?: (tokenId: string, pontos: readonly RegionPoint[]) => void
  /** Sinais recebidos do mestre (inclui o eco dos próprios). */
  signals?: readonly SignalMark[]
  /** Botão "Sinalizar" ligado: o próximo toque no mapa vira sinal em vez de arrasto. */
  signalArmed?: boolean
  onSignal?: (x: number, y: number) => void
  /** Marcas "vamos para cá" que o host deixou ver (a própria inclusa). Ficam até o host trocar a lista. */
  destinations?: readonly DestinationMark[]
  /** Botão "Marcar destino" ligado: o próximo toque no mapa põe a marca em vez de arrastar. */
  destinationArmed?: boolean
  onDestination?: (x: number, y: number) => void
  /**
   * AÇÕES NO PONTO: o toque longo venceu em (`x`, `y`) de mundo, com o dedo em
   * (`screenX`, `screenY`) de tela (px da janela). Quem monta abre ali o menu
   * Sinalizar, "Andar até aqui" e "Chamar o mestre aqui" e decide
   * o sinal: com isto, o toque longo NÃO chama `onSignal`; sem isto, chama (o
   * sinal de sempre). Um gesto, um menu.
   */
  onLongPress?: (x: number, y: number, screenX: number, screenY: number) => void
  /** Qualquer toque no mapa: o menu do toque longo anterior fecha. */
  onMapPointerDown?: () => void
  /**
   * AURA DA FICHA: botão direito, ou toque longo parado (`SIGNAL_LONG_PRESS_MS`),
   * na PRÓPRIA ficha que tem aura: quem monta abre o menu dela ("Aura: ligada /
   * desligada") no ponto, em px da janela. Ausente = sem menu (a tela da mesa).
   */
  onMenuDaFicha?: (tokenId: string, screenX: number, screenY: number) => void
  /**
   * Botão "Medir" ligado: arrastar no mapa mede a distância em vez de mover a
   * câmera. A medida é só desta tela — nada vai pelo socket.
   */
  measureArmed?: boolean
  /**
   * A medida ficou solta na tela (o dedo saiu, com início e fim diferentes):
   * os dois pontos em px de mundo, para o "Mostrar a…". `null` quando ela sai
   * ou quando um toque novo começa outra. Só chama quando muda.
   */
  onMeasureSettle?: (points: RegionPoint[] | null) => void
  /** Caminho que um colega mostrou com a régua: tracejado na cor dele, com a etiqueta "caminho do …". */
  sharedRoute?: SharedRoute
  /** MODO BATALHA (B6): a peça do Medir em batalha (Medir, Círculo, Cone ou Visão). Fora da batalha só vale a régua. */
  ferramenta?: FerramentaDeMedida
  /**
   * COMPARTILHAR COM O MESTRE (B6): a medida ao vivo como vai ao mestre (no
   * arrasto e enquanto fica na tela), ou `null` quando some ou fica vazia. Só
   * chama quando muda; quem decide se manda é a tela de cima (o interruptor).
   */
  onMedidaMudou?: (medida: MedidaCompartilhada | null) => void
  /** Toque curto numa porta: pede ao mestre para abrir/fechar (o mestre valida). */
  onDoorToggle?: (wallId: string) => void
  /** Toque curto num pino: abre o cartão do ponto de interesse. */
  onPinOpen?: (pinId: string) => void
  /** Toque curto numa ficha ALHEIA: abre o cartão dela, com as ações que viram pedido ao mestre. */
  onTokenOpen?: (tokenId: string) => void
  /** ITEM NO MAPA: toque curto na imagem de um item no chão abre o cartão do item. Ausente = a imagem não é tocável. */
  onItemNoChaoOpen?: (propId: string) => void
  /**
   * BAÚ, CAIXA E BARRIL (15/11/2026): toque curto num objeto que se abre
   * (`Prop.abrivel === 'fechado'`) pede ao mestre o minigame dele. Ausente = o objeto não é tocável.
   */
  onObjetoAbrir?: (propId: string) => void
  /** O MUNDO QUE MUDA (ideia 8): tocou numa alavanca de parede, roda de válvula, painel ou disjuntor (`objetoMudaOMundo`). */
  onObjetoAcionar?: (propId: string) => void
  /** CANHÃO DO GRUPO (25/12/2026): o toque no canhão que atira (`Prop.canhaoNaTela`). O mestre responde, também para dizer por que não. */
  onCanhaoTocar?: (propId: string) => void
  /** O QUE SE COLHE AQUI (25/12/2026): o toque no objeto em que o mestre pôs algo (`Prop.colheNaTela`). */
  onColheitaTocar?: (propId: string) => void
  /** A GRADE, A JAULA E O PORTÃO (26/12/2026): o toque na peça que ela move com a mão (`Prop.passagemNaTela.toca`); `abrir` = está fechada. */
  onPassagemTocar?: (propId: string, abrir: boolean) => void
  /** AS PEÇAS QUE SE USAM (29/12/2026): o toque no quadro que se olha ou no extintor que apaga (`Prop.quadroNaTela`, `Prop.extintorNaTela`). */
  onPecaTocar?: (propId: string) => void
  /**
   * JOGOS DE MESA (F6): toque curto numa mesa de jogo (`ehMesaDeJogo`) pede ao
   * host a oferta dela ("Jogar nesta mesa"). Ausente = a mesa não é tocável.
   */
  onMesaTocar?: (propId: string) => void
  /**
   * Toque curto onde há MAIS DE UM pino (cravados no mesmo ponto, ou colados
   * dentro da folga do dedo): os ids, do mais perto ao mais longe, para o
   * jogador escolher. Ausente = abre o mais perto, como `onPinOpen`.
   */
  onPinsChoose?: (pinIds: string[]) => void
  /** Toque curto no nome de uma Sala cujo texto já chegou: reabre o texto da sala. */
  onRoomOpen?: (regionId: string) => void
  /**
   * CLICAR PARA ANDAR: clique simples e parado do MOUSE no chão vazio (sem
   * pino, bilhete, ficha, item, porta nem nome de Sala), em px de mundo. O
   * toque do dedo não chama (só PC nesta fatia). Ausente = o clique não faz nada.
   */
  onFloorClick?: (x: number, y: number) => void
  /** FÔLEGO DA FURTIVIDADE: quantas casas a ficha ainda anda agora (`PlayerConnection.folegoDa`). Ausente = anda livre. */
  folegoDa?: (tokenId: string) => number
  /** CLICAR PARA ANDAR: onde a caminhada em curso termina (a marca no chão); `null`/ausente = sem caminhada. */
  destinoDaCaminhada?: { x: number; y: number } | null
  /** BILHETE NO LUGAR: toque curto num bilhete deixado no chão abre o cartão dele. */
  onMarkOpen?: (markId: string) => void
  /**
   * DOCUMENTOS: toque curto num papel no chão (`MapData.papeisNoChao`, o recorte
   * do host). `naTela` = o retângulo do papel em px da janela (a leitura abre
   * dele). Ausente = o papel não é tocável.
   */
  onPapelTocar?: (papelId: string, naTela: RetanguloNaTela) => void
  /** Rastro do laser do mestre; o ticker esmaece cada ponto pela idade. */
  laser?: LaserTrail
  /**
   * Botão "Laser" ligado: segurar e arrastar no mapa aponta (em vez de mover
   * a câmera). O rastro aparece aqui na hora e sai por `onLaserMove`.
   */
  laserArmed?: boolean
  /** Cor do próprio laser (`#rrggbb`): a da ficha, a mesma que os outros veem. */
  ownLaserColor?: string
  /** Ponto do próprio laser, em px de mundo. */
  onLaserMove?: (x: number, y: number) => void
  /** Soltou (ou desligou o modo no meio): fim do gesto. */
  onLaserEnd?: () => void
  /** Lasers dos outros jogadores da cena. */
  playerLasers?: readonly RemoteLaser[]
  /**
   * Caixas da interface que flutuam sobre o mapa (o painel do jogador), em px
   * da JANELA, lidas na hora: a câmera põe a própria ficha no centro do que
   * elas deixam livre, e nunca faz a ficha nascer debaixo delas.
   */
  focusObstacles?: () => Bounds[]
  /**
   * ANOTAÇÕES PESSOAIS desta cena (só deste aparelho): quadradinho com o
   * texto, em tamanho fixo de tela. Toque longo em cima de uma chama
   * `onNoteLongPress` (apagar) no lugar do sinal e do menu do ponto.
   */
  personalNotes?: readonly PersonalNote[]
  onNoteLongPress?: (noteId: string) => void
  /** Botão "Anotar" ligado: o próximo toque no mapa marca onde vai a nota, em vez de arrastar. */
  noteArmed?: boolean
  onNotePlace?: (x: number, y: number) => void
  /** Ponto (px de mundo) a centralizar, como `focusTokenId`; `seq` novo = um pedido novo. */
  focusPoint?: FocusPointRequest | null
  /** Degrau pedido pelos botões + e − (`PlayerZoomControls`): `seq` novo = um degrau, em volta do centro da tela. */
  zoomStep?: ZoomStepRequest
  /** Chegou ao zoom máximo ou mínimo, ou saiu dele: os botões mostram o que ainda dá para fazer. */
  onZoomLimitsChange?: (limits: ZoomLimits) => void
  /**
   * MODO OLHAR da Visão de jogador (o mestre só olha a tela do jogador): a
   * câmera continua livre — arrastar, pinça e roda —, mas nenhum toque vira
   * ação. Pegar a própria ficha, tocar em porta, pino, bilhete, ficha alheia
   * ou nome de Sala, segurar no mapa e o Alt+clique chamam isto em vez de
   * agir. Ausente = o jogador.
   */
  onAcaoNoOlhar?: () => void
  /**
   * Chave da CHEGADA: muda quando o jogador vai a outro lugar (viagem, "o
   * mestre levou você", outro andar ao vivo), e a troca do mapa ganha o véu.
   * Olhar a memória de outro andar pelas abas troca o mapa sem mudar a chave:
   * a aba troca na hora pelas setas do teclado, e véu em ação de teclado é
   * atraso. A chegada que não troca o mapa na tela (ao andar cuja memória ele
   * já olhava) fica sem véu, mas conta: a troca de aba seguinte não toca o véu
   * dela. Ausente, vale o id do mapa.
   */
  arrivalKey?: string
  /**
   * TERRENO ALTO (`lib/terrenoAlto.ts`): esta tela é a VISTA DO PISO DE BAIXO,
   * por trás da tela do jogador que está em cima: só desenha (nenhum toque,
   * nenhum rótulo, nenhuma sonda), com o `filtro` CSS da altura (borrado e
   * escurecido), e segue a câmera de `espelhoDaCamera`. Ausente = a tela de sempre.
   */
  vistaDeBaixo?: { filtro: string }
  /**
   * TERRENO ALTO: a câmera repetida entre a tela de cima (publica) e a vista
   * do piso de baixo (segue, com `vistaDeBaixo`). Referência estável. Ausente = câmera só desta tela.
   */
  espelhoDaCamera?: EspelhoDaCamera
  /** TERRENO ALTO: o que ela já olhou do piso de baixo (`snapshot.alto.abaixo.explored`): abre a névoa desta tela, para a vista de baixo aparecer lembrada. */
  exploradoDeBaixo?: Exploration
  /** TERRENO ALTO: a face da pedra da caverna do piso de baixo (`faixasDaRocha` do mapa dele). A névoa desta tela abre nela também, senão a pedra de baixo sai cortada na linha da vista. */
  rochaDeBaixo?: readonly FaixaDaRocha[]
  /**
   * O CORPO NA TELA: os efeitos de agora da ficha dela (`efeitosDaJogadora`, `regras/corpoNaTela.ts`). Só o balanço
   * e o tremor entram aqui (na câmera, `efeitosDaTela/corpoNaCamera.ts`); a cor é da camada da página. Ausente = parado.
   */
  corpoNaTela?: EfeitosDoCorpo
  /** TERRENO ALTO: fundo do canvas e do mapa transparentes, para a vista do piso de baixo aparecer por trás. */
  fundoTransparente?: boolean
  /**
   * TERRENO ALTO: as fichas do piso de cima que ele vê daqui (`snapshot.alto.acima`).
   * Só desenhadas, com as do recorte: nenhuma conta de passo (prévia, casa ocupada) as vê.
   */
  fichasDeCima?: readonly Token[]
}
