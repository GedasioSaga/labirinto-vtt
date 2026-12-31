/** O contrato da conexão do jogador (`PlayerConnection`): tudo o que a tela pode ler e pedir. Saiu do `playerConnection.ts`, que o reexporta. */
import type { PinosPlayerMessage } from '../../net/protocoloDosPinos'
import type { RegionPoint } from '../../types/map'
import type { PedidosDaLoja } from './lojaNaConexao'
import type { PedidoDaMochila } from '../../net/protocoloDaMochila'
import type { Ajuste } from '../../lib/ajusteDaFicha'
import type { Personagem } from '../../lib/personagem'
import type { MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import type { DoorRequestHow, SignalAudience, CallReason, MotivoDaFalhaDoSom, SomHostMessage, TrilhaNoFio } from '../../net/protocol'
import type { DiceRequest } from '../../lib/dice'
import type { PointActionKind } from '../../lib/pointActions'
import type { LetterVia } from '../../lib/correio'
import type { ChatChannel } from '../../lib/chat'
import type { TokenAction } from '../../lib/tokenActions'
import type { PersonalNote } from '../../lib/minhasNotas'
import type { NivelDoVoo } from '../../regras/veiculo/noAr'
import type { DificuldadeDanca } from '../../minigames/danca/tipos'
import type { DancaEvento, DancaPlacarAoVivo, DancaPlacarFinal } from '../../net/protocoloDaDanca'
import type { DificuldadeFogo, FerramentaFogo } from '../../minigames/fogo/tipos'
import type { FogoEntrada, FogoPlacar } from '../../net/protocoloDoFogo'
import type { FogoParaOJogo } from '../estadoDoFogo'
import type { DificuldadeBolha } from '../../minigames/bolha/tipos'
import type { BolhaPlacar } from '../../net/protocoloDaBolha'
import type { AlavancaVivoMessage } from '../../net/protocoloDaAlavanca'
import type { DificuldadePesca } from '../../minigames/pesca/tipos'
import type { AcaoNoPuzzle, DirecaoDaBolinha } from '../../puzzles/tipos'
import type { JogadaNaFechadura } from '../../lib/fechaduras/tipos'
import type { PescaDesfechoDoLance, PescaVivo } from '../../net/protocoloDaPesca'
import type { IdDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/contrato'
import type { DificuldadeTiro } from '../../minigames/tiro/tipos'
import type { TiroDesfecho, TiroNumeros, TiroVivo } from '../../net/protocoloDoTiro'
import type { BatalhaMiraMessage } from '../../net/protocoloDaBatalha'
import type { ExtrasDaAcao } from '../../lib/dbt/batalha/tipos'
import type {
  PedidoDeAcao,
  PedidoDeAjusteNaBatalha,
  PedidoDeEvolucao,
  PedidoDeInvocacao,
  PedidoDeMarca,
  PedidoDePassiva,
  PedidoDeReacao,
  RespostaDaQueda,
} from '../../lib/batalha/combate'
import type { VezEsperada } from '../../lib/batalha/ponte'
import type { CancelamentoDaAjuda, RespostaDaAjuda } from '../../lib/batalha/requisitos/modelo'
import type { MarkPlaceIntent } from './avisos'
import type { SalvarPersonagem } from './partesDoEstado'
import type { PedidosDeImagem } from './envioDeImagem'
import type { PedidosDaCampanha } from './pedidosDaCampanha'
import type { OQuePreparar } from '../../regras/alquimia/bancadaLivre'
import type { Aposta } from '../../regras/cassino/maquinas'
import type { PremioDoBingo } from '../../regras/cassino/bingo/cartela'
import type { CartelaDoKeno } from '../../regras/cassino/keno/cartela'
import type { PedidoDeTrecho } from '../../net/protocoloDoPachinko'
import type { JeitoDeAndar } from '../../types/mapa/movimento'
import type { PlayerState } from './estado'

export interface PlayerConnection extends PedidosDaCampanha, PedidosDeImagem, PedidosDaLoja {
  getState(): PlayerState
  subscribe(listener: () => void): () => void
  /**
   * SONS AO VIVO (fatia F4): cada `som.*` do mestre, já conferido pelo parser,
   * chega aqui — também na tela da mesa. Quem toca é a F5
   * (`player/sonsAoVivoDoJogador.ts`). Devolve a função que para de ouvir.
   */
  ouvirSons(listener: (msg: SomHostMessage) => void): () => void
  /**
   * SONS AO VIVO: conta ao mestre que o toque `instancia` não soou aqui (o
   * "não tocou para N" do botão dele). Única mensagem que a tela da mesa manda
   * além do `join` e do `ping`. `false` = não saiu (forma errada ou sem socket).
   */
  informarSomFalhou(instancia: string, motivo: MotivoDaFalhaDoSom): boolean
  /**
   * SOM DO YOUTUBE DE UM LUGAR: o vídeo que tinha falhado nesta tela tocou, e o mestre apaga a falha
   * (`net/protocoloDoSomDoLugar.ts`). A tela da mesa também manda. `false` = não saiu.
   */
  informarSomTocou(instancia: string): boolean
  /**
   * LARGADA COMBINADA: conta ao mestre que a abertura do `preparo` está
   * carregada nesta tela (ou que ela desistiu: pulou, saiu). A tela da mesa
   * também manda. `false` = não saiu (sem socket).
   */
  informarCutscenePronta(preparo: number): boolean
  /**
   * LARGADA COMBINADA: a batida de quem ainda carrega a abertura do `preparo`
   * ("estou viva"): a mesa espera a tela viva até o teto maior. Só para o
   * mestre que pediu a batida (`batalhaIniciada.batidaMs`). `false` = não saiu.
   */
  informarCutsceneCarregando(preparo: number): boolean
  /** CUTSCENE EM VÍDEO: o vídeo chegou ao fim nesta tela: avisa o mestre e solta o vídeo. */
  terminarCutsceneVideo(exibicao: number): void
  /** CUTSCENE EM VÍDEO: o vídeo não toca nesta tela (formato, arquivo torto): avisa o mestre ("não chegou") e solta o vídeo. */
  falharCutsceneVideo(exibicao: number): void
  /**
   * SONS AO VIVO (F5): a chave que o servidor da sala deu ao socket de agora
   * (`midia.chave`, 64 hex), para o cabeçalho de `/sons/<id>`. `null` antes
   * dela chegar, depois da queda e nos fins de sessão. Não vai para log.
   */
  chaveDaMidia(): string | null
  /**
   * Move otimista: aplica local e envia. `false` se o token não existe ou o
   * socket não está aberto. Para a caminhada do "Andar até aqui", se houver.
   * `trilha`: por onde o veículo andou na mão de quem dirige.
   */
  requestMove(tokenId: string, x: number, y: number, trilha?: TrilhaNoFio): boolean
  /**
   * ANDAR ATÉ AQUI: `legs` são os fins de cada trecho reto (o último é o
   * destino). Sai o primeiro trecho; cada seguinte sai depois que o host
   * aceitou o anterior e a ficha deslizou até a esquina
   * (`WALK_LEG_PAUSE_MS`). Recusa do host, arrasto da ficha ou troca de cena
   * param a caminhada. `false` (e nada sai) sem trecho, com ponto inválido,
   * token fora do mapa, fora de jogo ou socket fechado.
   */
  requestWalk(tokenId: string, legs: readonly { x: number; y: number }[]): boolean
  /**
   * ROTA COM PARADAS (22/12/2026, item 30): o arrasto que passou por `pontos` (o último é onde soltou). Anda trecho a
   * trecho como o `requestWalk`, mas é arrasto: vale com "clicar para andar" desligado, e para se a mesa pôs a ficha em
   * outro lugar que não a parada.
   */
  requestRota(tokenId: string, pontos: readonly { x: number; y: number }[]): boolean
  /**
   * CLICAR PARA ANDAR: o clique no chão em (`x`, `y`) de mundo. Calcula o
   * caminho só com o que esta tela conhece (destino ocupado: a casa livre mais
   * próxima) e anda como o `requestWalk`, com a marca no destino
   * (`state.caminhada`). `false` e nada sai quando não anda; o aviso do rodapé
   * diz por quê (chave da cena desligada, caminho desconhecido, cercado).
   */
  walkTo(tokenId: string, x: number, y: number): boolean
  /**
   * Sinal no ponto (px de mundo). `audience: 'master'` só o mestre vê (o do
   * toque longo). `false` se não está jogando ou o socket não está aberto.
   */
  sendSignal(x: number, y: number, audience?: SignalAudience): boolean
  /** Põe (ou move) a marca "vamos para cá" no ponto (px de mundo). `false` se não está jogando ou o socket não está aberto. */
  markDestination(x: number, y: number): boolean
  /** "Tirar marca". `false` se não está jogando ou o socket não está aberto. */
  clearDestination(): boolean
  /** Pede ao mestre para abrir/fechar a porta. `false` se não está jogando ou o socket não está aberto. */
  toggleDoor(wallId: string): boolean
  /** "Espiar" pela porta fechada (`door.peek`). `false` se não está jogando, sem porta ou com o socket fechado. */
  peekDoor(wallId: string): boolean
  /**
   * FECHADURAS: o fio da tentativa de abrir a porta trancada `wallId`. `null` =
   * ele abriu o minigame (o host recusa cedo o que já se sabe); a jogada = o fim
   * ou uma tentativa de senha. `false` se não está jogando ou o socket fechou.
   */
  jogarNaFechadura(wallId: string, tokenId: string | undefined, jogada: JogadaNaFechadura | null): boolean
  /** ESTÁTUAS NO MAPA (01/12): a ficha `tokenId` empurra (ou puxa) a estátua `propId` para `direcao`. `false` se não está jogando ou o socket fechou. */
  empurrarEstatua(propId: string, tokenId: string, direcao: DirecaoDaBolinha, puxar: boolean): boolean
  /** FECHADURAS: ele fechou a moldura (desistiu ou leu o fim). */
  sairDaFechadura(wallId: string): boolean
  /**
   * Pede ao mestre para abrir a porta trancada `wallId` ("Pedir ao mestre",
   * decisão 1). `texto`: o "o que você faz?" (opcional; "Bater" e "Forçar" o
   * preenchem); vazio não vai, e o mestre lê "<ficha> quer abrir a porta".
   * Troca o "Trancada" por "Pedido enviado". `false` se não está jogando, o
   * pedido é malformado ou o socket não está aberto.
   */
  requestDoor(wallId: string, how: DoorRequestHow, texto?: string): boolean
  /**
   * "Esconder": pede ao mestre para a PRÓPRIA ficha `tokenId` sumir dos outros
   * jogadores. `false` se não está jogando, se a ficha não é dele (ou já está
   * escondida), se já há um pedido esperando ou se o socket não está aberto.
   */
  requestHide(tokenId: string): boolean
  /**
   * CHAVE ABRE PORTA: "Usar <chave>" na porta trancada `wallId`. Manda só a
   * porta (o host acha a chave) e fecha o aviso. `false` se não está jogando
   * ou o socket não está aberto.
   */
  useDoorKey(wallId: string): boolean
  /** Fecha o aviso da porta (o × do "Trancada"). */
  dismissDoorNotice(): void
  /** Fecha o cartão da resposta escrita do mestre ao pedido da porta. */
  dismissDoorReply(): void
  /**
   * PISOS NA MESMA CENA: pede para subir/descer pela escada `stairId` com a
   * ficha `tokenId`. Só os ids — o piso de destino quem decide é o host. `false`
   * se não está jogando ou o socket não está aberto.
   */
  changeFloor(tokenId: string, stairId: string): boolean
  /**
   * VEÍCULO: "Subir" com a ficha `tokenId` no veículo `vehicleId`, ou "Descer"
   * com ela. Só os ids — o host decide (perto, lugar, travas) e a resposta
   * vem no snapshot (`aBordo`) ou em `vehicle.rejected`. `false` se não está
   * jogando ou o socket não está aberto.
   */
  boardVehicle(tokenId: string, vehicleId: string): boolean
  /** `cair`: ela leu que ele está no ar e quer pular. */
  leaveVehicle(tokenId: string, cair?: boolean): boolean
  /** TREM: "Subir" no vagão `n` (o número dele em `PlayerState.trens`) e "Descer". O mestre decide; o "não" vem em `moveNotice`. */
  subirNoTrem(tokenId: string, n: number): boolean
  descerDoTrem(tokenId: string): boolean
  /**
   * Corre (`on`) ou tira o ferrolho da porta, do lado da ficha dele. O host
   * decide; a marca volta no recorte. `false` se não está jogando ou o socket não está aberto.
   */
  barDoor(wallId: string, on: boolean): boolean
  /** Barra (`on`) ou desbarra o pino de viagem onde a ficha dele está encostada. Mesmas recusas de `barDoor`. */
  barPin(pinId: string, on: boolean): boolean
  /**
   * Nome novo do PRÓPRIO token: aplica na hora e envia. `false` quando o token
   * não é dele, não está no mapa, o nome não cabe ou o socket não está aberto.
   */
  setOwnTokenName(tokenId: string, name: string): boolean
  /**
   * Foto nova do PRÓPRIO token (referência auto-contida). Mesmas recusas de
   * `setOwnTokenName`, mais a forma da foto e o tamanho acima do teto de envio
   * (`TOKEN_PHOTO_SEND_MAX_CHARS`) — foto que derrubaria o jogador nem sai.
   */
  setOwnTokenPhoto(tokenId: string, image: string): boolean
  /**
   * AURA DA FICHA: liga ou desliga a aura do PRÓPRIO token (qual aura é, só o
   * mestre escolhe). Aplica na hora e envia. Mesmas recusas de
   * `setOwnTokenName`, mais a ficha sem aura: o jogador não cria uma.
   */
  setOwnTokenAura(tokenId: string, ligada: boolean): boolean
  /**
   * JEITO DE ANDAR (22/12/2026, item 22): troca o do PRÓPRIO token, entre os que o mestre deixou
   * (`MovimentoDaFicha.doDono`). Aplica na hora e envia. Mesmas recusas de `setOwnTokenName`, mais o jeito não deixado.
   */
  setOwnTokenJeito(tokenId: string, jeito: JeitoDeAndar, altura?: number): boolean
  /**
   * FURTIVIDADE (23/12/2026): joga a pedra no ponto do mapa (px do mundo). O mestre confere tudo; a resposta chega em
   * `PlayerState.pedra`. `false` (nada sai) sem a pedra liberada nesta cena, fora do jogo ou com o socket fechado.
   */
  jogarPedra(x: number, y: number): boolean
  /** FURTIVIDADE: acende ou apaga a lanterna da ficha dela; a tela nova diz se acendeu. `false` como na pedra. */
  acenderLanterna(acesa: boolean): boolean
  /**
   * CANHÃO DO GRUPO (25/12/2026): pede para pegar a peça `propId` com a ficha encostada. O mestre confere tudo; a resposta
   * chega em `PlayerState.canhao` (`naMao` ou `aviso`). `false` = nada saiu (fora do jogo, socket fechado).
   */
  pegarCanhao(propId: string): boolean
  /** Atira do canhão na mão dela, no ponto (px do mundo), com a firmeza da mira de 0 a 1. O sorteio e o corte são do mestre. */
  atirarDoCanhao(x: number, y: number, firmeza: number): boolean
  /** Larga na hora, sem esperar o mestre. */
  largarCanhao(): void
  /** A GRADE, A JAULA E O PORTÃO: pede para abrir ou fechar a peça encostada. O "não" chega em `PlayerState.passagem`. `false` = nada saiu. */
  moverPassagem(propId: string, abrir: boolean): boolean
  /** AS PEÇAS QUE SE USAM (29/12/2026): pede para olhar o quadro encostado. A vista chega em `PlayerState.pecasDeUso`. `false` = nada saiu. */
  olharQuadro(propId: string): boolean
  fecharQuadro(): void
  /** Prende um bilhete no quadro aberto, se o mestre deixou. */
  prenderNoQuadro(texto: string): boolean
  /** Tira um bilhete que ela mesma prendeu. */
  tirarDoQuadro(itemId: string): boolean
  /** O extintor encostado: a resposta diz se apagou. */
  usarExtintor(propId: string): boolean
  /** O elevador em `x`, `y` do mapa dela vai ao andar `piso`: o dela chama, outro a leva. A resposta é ele se mexer. */
  mandarPlataforma(x: number, y: number, piso: number): boolean
  /** O QUE SE COLHE AQUI: pede a lista do objeto `propId`, encostada. A resposta chega em `PlayerState.colheita`. `false` = nada saiu. */
  abrirColheita(propId: string): boolean
  /** Colhe do objeto aberto: a `linha`, ou tudo. */
  colher(linha?: string): boolean
  fecharColheita(): void
  /** O VOLANTE: pega o vago. A resposta chega em `PlayerState.volante`, como a dos outros quatro. `false` = nada saiu. */
  dirigir(): boolean
  /** Pede o lugar a quem dirige: um colega ou, sem ela saber, o mestre. */
  pedirVolante(): boolean
  /** `para`: o `id` de um colega de `volante.dela.passar`; sem ele, oferece a quem estiver no mapa de dentro. */
  passarVolante(para?: string): boolean
  responderVolante(pedidoId: string, aceita: boolean): boolean
  largarVolante(): boolean
  /** Quem dirige o que voa o faz subir, descer ou pousar. O "não" vem em `volante.aviso`. */
  mudarAltura(nivel: NivelDoVoo): boolean
  /** Quem dirige o dirigível de carga ergue ou solta o que `volante.dela.guindaste` diz. */
  usarGuindaste(): boolean
  /** FURTIVIDADE: quantas casas a ficha dela ainda anda agora, na conta do mestre. `Infinity` = anda livre. A do mostrador passa a ser esta. */
  folegoDa(tokenId: string): number
  /**
   * ITEM QUE ILUMINA: acende ou apaga o item `itemId` da mochila do PRÓPRIO
   * token. Troca o interruptor na hora (a luz chega no recorte seguinte) e
   * envia. Mesmas recusas da aura, mais a vaga que não está lá ou não ilumina.
   */
  acenderItem(tokenId: string, itemId: string, acesa: boolean): boolean
  /**
   * FICHA DE PERSONAGEM — "Criar minha ficha" para a ficha (token) `tokenId`.
   * O host cria pelo sistema da aventura e responde em `envioDePersonagem`
   * (com o personagem que nasceu). `false` se não está jogando, se outro envio
   * da ficha ainda espera resposta ou se o socket não está aberto.
   */
  criarPersonagem(tokenId: string): boolean
  /**
   * FICHA DE PERSONAGEM — "Salvar": manda só o que o `rascunho` mudou desde a
   * `base` (a ficha quando a edição abriu), em mensagens que cabem no teto do
   * servidor. Recusa antes de sair, com o motivo, o que o host recusaria
   * (texto longo, aba grande, imagem pesada). A resposta chega em `envioDePersonagem`.
   */
  salvarPersonagem(base: Personagem, rascunho: Personagem): SalvarPersonagem
  /**
   * FICHA DE PERSONAGEM — ajuste rápido (−/+, "-50", a transformação que
   * liga), sem Editar/Salvar: entra já em `ajustesPendentes` e vai à mesa
   * junto com os do mesmo instante (`AJUSTE_JUNTAR_MS` sem clique novo,
   * nunca dois envios a menos de `AJUSTE_INTERVALO_MS`). Da mesma parte vale
   * o último valor. `false` fora da mesa.
   */
  ajustarPersonagem(personagemId: string, ajuste: Ajuste): boolean
  /**
   * LIVRO DE REGRAS — pede ao mestre o livro do sistema da aventura (o "Livro"
   * da ficha, ou o "Escolher do livro"). Já chegando ou pronto, não pede de
   * novo. A resposta chega em `livroDeRegras`. `false` se o sistema não tem
   * livro ou o pedido não saiu (sem conexão).
   */
  pedirLivro(): boolean
  /**
   * BATALHA F1 — "Passar a vez" da carta `cartaId` na `rodada` que a faixa
   * mostra (`batalhaEstado`). O host só passa se a vez ainda é essa carta nessa
   * rodada: clique duplo e reenvio não passam duas vezes (e o mesmo pedido no
   * ar nem sai de novo). A vez nova chega no `batalhaEstado`. `false` = não
   * saiu: não é a vez dele, a carta ou a rodada não são as da faixa, fora da
   * batalha ou sem conexão.
   */
  passarVezNaBatalha(cartaId: string, rodada: number): boolean
  /**
   * BATALHA F1 — Desfazer a linha `linhaId` do registro: só a que veio com
   * `podeDesfazer` (a dele, na vez dele). A linha riscada chega no
   * `batalhaEstado`. `false` = não saiu (linha que ele não pode desfazer, fora
   * da batalha, sem conexão).
   */
  desfazerNaBatalha(linhaId: string): boolean
  /**
   * BATALHA F2 — Atacar, Habilidade, Concentrar ou o contra-ataque gasto em
   * Mover. `vez` = a carta e a rodada da faixa (`batalhaEstado`); `null` só no
   * contra-ataque (`pedido.contraDe` de um `contras` dele, Q6). O resultado
   * (golpe, reação esperada, ações gastas) chega no `batalhaEstado`. `false` =
   * não saiu: não é a vez dele, contra-ataque que ele não tem, pedido torto,
   * fora da batalha ou sem conexão. O mesmo pedido no ar não sai de novo.
   */
  agirNaBatalha(vez: VezEsperada | null, pedido: PedidoDeAcao): boolean
  /**
   * G1 (L2, "quem comanda: o dono"): o invocado `tokenId` que ele comanda age na vez do bando (`batalhaEstado.comando`).
   * `false` = não saiu: não é a vez do bando dele, membro que ele não comanda, pedido torto, fora da batalha ou sem conexão.
   */
  agirComInvocadoNaBatalha(vez: VezEsperada, tokenId: string, pedido: PedidoDeAcao): boolean
  /**
   * BATALHA F2 — rolar (o d20 é rolado no host), rerolar, escolher a saída ou
   * Não reagir. Com `golpeId`, só para um golpe em `batalhaEstado.reacoes`
   * com essa ficha. `false` = não saiu.
   */
  reagirNaBatalha(pedido: PedidoDeReacao): boolean
  /** BATALHA F2 — dano livre (1 a `DANO_MAX`) numa ficha dele. `false` = não saiu. */
  darDanoEmMim(tokenId: string, valor: number): boolean
  /**
   * BATALHA F2 — as armas da aba Armas que o personagem leva (troca quando
   * quiser, Q8; a store confere o limite). Só personagem dele com carta na
   * ordem (`batalhaEstado.meus`). `false` = não saiu.
   */
  escolherArmasNaBatalha(personagemId: string, armas: readonly string[]): boolean
  /**
   * BATALHA — "Zerar" a concentração do personagem dele, a qualquer hora (não
   * só na vez: ele a perde ao tomar o golpe). A ação gasta não volta; vira
   * linha do registro com Desfazer. Só com carga (`batalhaEstado.meus`).
   * `false` = não saiu.
   */
  zerarCargaNaBatalha(personagemId: string): boolean
  /**
   * Itens refeitos, E6a: Recarregar / Trocar bala na vez dele (`vez`): a arma `armaId` da carta da vez com a
   * bala `balaId` da mochila. Gasta a ação da recarga da arma; vira linha do registro com Desfazer. A recusa do
   * host chega com o motivo, como a do Atacar. `false` = não saiu (fora da vez, pedido torto, sem conexão).
   */
  recarregarNaBatalha(vez: VezEsperada, armaId: string, balaId: string): boolean
  /**
   * Fase D do alcance: a mira aberta desta tela (ou o fechar) vai ao host, que a repassa só como casas a
   * quem vê a ficha. Sem resposta, como o laser. `false` = não saiu (fora da batalha, mensagem torta).
   */
  mirarNaBatalha(msg: BatalhaMiraMessage): boolean
  /**
   * BATALHA, tipos de habilidade F3 — a passiva da ficha dele, fora da vez:
   * Ativar/Desligar (`tipo` "passiva") ou a resposta ao lembrete (`tipo`
   * "lembrete": Aplicar o "a cada turno" ou "Agora não"). Só ficha dele com
   * personagem no recorte (`batalhaEstado.meus`); o Aplicar e o "Agora não",
   * só com o lembrete esperando. `false` = não saiu.
   */
  passivaNaBatalha(pedido: PedidoDePassiva): boolean
  /**
   * BATALHA, tipos de habilidade F4 — Evoluir a técnica da ficha dele nesta
   * batalha (ação livre, na vez dele; o host confere a vez e a regra). Só
   * ficha dele com personagem no recorte (`batalhaEstado.meus`), ainda não
   * evoluída. `false` = não saiu.
   */
  evoluirNaBatalha(pedido: PedidoDeEvolucao): boolean
  /**
   * BATALHA, invocação — pedir a técnica de Tipo Invocação da ficha dele (na
   * vez dele; o host confere a ficha, a vez e a regra). Nasce a pendência; o
   * mestre põe o invocado no mapa. Só ficha dele. `false` = não saiu.
   */
  invocarNaBatalha(pedido: PedidoDeInvocacao): boolean
  /**
   * R1 (lote de 01/11): responder ao lembrete da marca ("Marcar o alvo?":
   * Pagar SP, Teste, rolei fora Passou/Falhou, Agora não). O host confere que
   * o lembrete é de token dele. `false` = não saiu.
   */
  marcarNaBatalha(pedido: PedidoDeMarca): boolean
  /** R4 (lote de 01/11): o "Ajustar..." da ficha dele (atual/máximo, modificador de atributo). `false` = não saiu. */
  ajustarNaBatalha(pedido: PedidoDeAjusteNaBatalha): boolean
  /** R5 (lote de 01/11): ganhar 1 nível do contador (a polaridade) gastando a reação. `false` = não saiu. */
  ganharContadorNaBatalha(tokenId: string, cartaoId: string): boolean
  /** COMPANION: quem vai com o personagem dele (`[]` = sozinho). O host confere grupo, limite e vida. */
  escolherCompanionsNaBatalha(donoPersonagemId: string, escolhidos: readonly string[]): boolean
  /** REQUISITOS E: responder ao pedido de ajuda (Aceitar/Recusar) ou cancelar o dele. Quem pode, o host confere. `false` = não saiu. */
  ajudaNaBatalha(pedido: RespostaDaAjuda | CancelamentoDaAjuda): boolean
  /** A peça "De pé": responder "Você caiu. Ativar X?" da ficha dele. `false` = não saiu. */
  quedaNaBatalha(pedido: RespostaDaQueda): boolean
  /**
   * BATALHA DBT — "transformar antes do 1º turno?" de um combatente dele
   * (`batalhaDBTEstado.declaracoes`); `null` = não se transforma. `false` = não saiu.
   */
  declararNaBatalhaDBT(combatenteId: string, transformacaoId: string | null): boolean
  /**
   * BATALHA DBT — uma ação do turno: a `chave` de uma opção de
   * `batalhaDBTEstado.meus[].acoes` e os alvos (tokens da tela dele). A vez
   * (rodada e turno) sai da própria vista. Nenhum dado vai no pedido: o host
   * rola. `false` = não saiu (fora da vez, opção que a vista não tem, pedido torto).
   */
  agirNaBatalhaDBT(combatenteId: string, opcao: string, alvos: readonly string[], extras?: ExtrasDaAcao): boolean
  /**
   * BATALHA DBT — responder a uma pendência de `batalhaDBTEstado.pendencias`
   * (a ativa) pelo combatente dele: a `chave` da opção e, se a opção pede, a
   * aposta do Choque ou o atributo (DES ou FOR). `false` = não saiu.
   */
  responderNaBatalhaDBT(pendenciaId: string, combatenteId: string, opcao: string, extra?: { aposta?: number; atributo?: 'des' | 'for' }): boolean
  /** BATALHA DBT — "Passar a vez" do combatente dele que tem a vez (`meus[].vez`). `false` = não saiu. */
  passarVezNaBatalhaDBT(combatenteId: string): boolean
  /** BATALHA DBT — Desfazer a linha `linhaId` (só com `podeDesfazer` no registro da vista). `false` = não saiu. */
  desfazerNaBatalhaDBT(linhaId: string): boolean
  /**
   * Pede ao mestre para passar pelo pino de viagem `pinId` — ou, no pino
   * livre, passa (o pedido sai depois de `FREE_PASSAGE_BEAT_MS`; no pino de
   * passe também, e o host decide se vai direto ou vira "sem passe"). `false` se
   * não está jogando, se já há um pedido esperando ou se o socket não está aberto.
   * `exitId` é a saída escolhida numa encruzilhada (um id de `Pin.escolhas`);
   * ausente, o pedido sai sem ele e vale a saída principal, como sempre.
   * `tokenIds` são as fichas escolhidas no "Quem passa?" do cartão; ausente
   * ou vazio, o pedido sai sem o campo e o host leva o grupo de sempre.
   */
  requestTravel(pinId: string, exitId?: string, tokenIds?: readonly string[]): boolean
  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" pela parada `pinId`. Sem resposta:
   * a parada diz "chamada" no próximo recorte. `false` se não está jogando ou
   * o socket não está aberto.
   */
  callCabine(pinId: string): boolean
  /**
   * "Desistir": retira o pedido que espera o mestre. O aviso fica em
   * "desistindo" até o host confirmar (`pin.travel.cancelled`). `false` sem
   * pedido esperando o mestre (pino livre não espera ninguém), com a
   * desistência já no ar, ou com o socket fechado.
   */
  cancelTravel(): boolean
  /**
   * FECHADURA COM SEGREDO: manda a tentativa no pino `pinId` (sem os espaços
   * das pontas). `false` (e nada sai) quando não joga, o pino não chegou com
   * fechadura, a tentativa é vazia ou passa do teto, ou o socket caiu.
   */
  answerLock(pinId: string, tentativa: string): boolean
  /** O cartão fechou: a resposta da fechadura perde o sentido. */
  resetLockAnswer(): void
  /**
   * BILHETE NO LUGAR: crava a marca onde está a PRIMEIRA ficha dele no mapa.
   * `false` (e nada sai) quando não joga, não tem ficha no mapa, o bilhete é
   * vazio ou passa do teto, ou o socket caiu. Quem confere o lugar é o host.
   */
  placeMark(intent: MarkPlaceIntent): boolean
  /** Fechou o "Deixar marca aqui…": o resultado perde o sentido. */
  resetMarkPlace(): void
  /**
   * "Me avise quando der": liga (`on`) ou desliga o aviso de quando o pino de
   * viagem `pinId`, hoje trancado, abrir. Nada sai pela rede. `false` quando
   * não joga ou quando ligar não faz sentido (pino fora do mapa ou aberto).
   */
  watchPassage(pinId: string, on: boolean): boolean
  /**
   * Ponteiro do LASER do jogador em px de mundo. Sai em lotes: o primeiro
   * ponto na hora, os seguintes juntos a cada `LASER_SEND_INTERVAL_MS`.
   * `false` se não está jogando ou o socket não está aberto.
   */
  laserMove(x: number, y: number): boolean
  /** Soltou o laser: manda o que faltava e o `off`, só se algo saiu desde o último. */
  laserOff(): void
  /**
   * COMPARTILHAR COM O MESTRE (B6): a medida ao vivo vai ao host, que a
   * repassa só à tela do mestre. No máximo uma a cada
   * `MEDIDA_ENVIO_INTERVALO_MS` (a última sempre sai); `null` apaga a marca
   * lá. Repetir a mesma medida não manda nada.
   */
  compartilharMedida(medida: MedidaCompartilhada | null): void
  /**
   * "Pegar" o item do pino `pinId` — ou da imagem de item no chão com esse
   * id (ITEM NO MAPA). `false` se não está jogando, o item não está no mapa
   * dele ou não é pegável, ou o socket não está aberto.
   */
  takePin(pinId: string): boolean
  /**
   * LOJA COM PREÇOS: "Quero" a mercadoria `itemId` da banca `pinId`. `false`
   * (e nada sai) quando não joga, a mercadoria não chegou no recorte ou
   * acabou, já há um "Quero" esperando o mestre, ou o socket caiu. Quem
   * confere de verdade é o host.
   */
  buy(pinId: string, itemId: string): boolean
  /** O BALCÃO DA LOJA: fala com o lojista do pino `pinId`; a resposta chega em `PlayerState.balcao`. */
  falarNoBalcao(pinId: string): boolean
  /** Vende ao lojista 1 do item da vaga `vagaId` da mochila dela. */
  venderNoBalcao(pinId: string, vagaId: string): boolean
  /** Fechou o cartão: a conversa acaba. */
  sairDoBalcao(): void
  /**
   * "Dar a…": o item `itemId` da mochila de uma ficha dele vai à ficha
   * `toTokenId`. `false` se o item não está com ele ou o socket não está aberto.
   */
  giveItem(itemId: string, toTokenId: string): boolean
  /**
   * Fase 8 (o "Usar" fora da batalha): usa o item da vaga `vagaId` da ficha
   * `tokenId` (dele) na ficha `alvoTokenId`. Resolve com `null` (o mestre usou)
   * ou o motivo da recusa; sem resposta em `USAR_ITEM_ESPERA_MS`, o motivo do teto.
   */
  usarItemFora(tokenId: string, vagaId: string, alvoTokenId: string): Promise<string | null>
  /**
   * SISTEMA DE ITENS REFEITO (E5a): equipar, guardar, recarregar, dar com a quantidade ou largar uma
   * vaga da mochila da ficha DELE (`net/protocoloDaMochila.ts`). Resolve com `null` (o host fez; a
   * mochila nova vem no recorte seguinte) ou o motivo da recusa; sem resposta no teto, o motivo do teto.
   */
  pedirNaMochila(pedido: PedidoDaMochila): Promise<string | null>
  /**
   * MOEDAS E TROCA — "Pagar a…": `moedas` à ficha `toTokenId`. `false` (e nada
   * sai) quando não joga, o valor não é inteiro positivo, as fichas dele não
   * somam tanto, ou o socket caiu. Quem confere de verdade é o host.
   */
  giveCoins(toTokenId: string, moedas: number): boolean
  /** Aceita (`true`) ou recusa a oferta aberta. `false` sem oferta esperando resposta. */
  answerTrade(accept: boolean): boolean
  /**
   * Contrapropõe à oferta aberta: em vez do pedido, os itens `itemIds` e
   * `moedas` da ficha da oferta. `false` (e nada sai) sem oferta aberta,
   * contraproposta vazia, ou com o que ele não tem.
   */
  counterTrade(itemIds: readonly string[], moedas: number): boolean
  /** Fecha o cartão da troca que já acabou. */
  dismissTrade(): void
  /**
   * AÇÃO NO PONTO (px de mundo): chama o mestre ali ("Chamar o mestre
   * aqui"). `false` se não está jogando, o ponto não é finito,
   * cai fora do mapa ou o socket não está aberto.
   */
  sendPointAction(action: PointActionKind, x: number, y: number): boolean
  /**
   * ALAVANCA: puxa a alavanca `pinId`. `false` se não está jogando, o pino não
   * está no mapa dele ou não é alavanca, ou o socket não está aberto.
   */
  pullLever(pinId: string): boolean
  /**
   * Avisa o mestre que o jogador leu o cartão do pino `pinId` (painel Pistas).
   * `false` se não está jogando, se o pino não está no mapa dele ou se o
   * socket não está aberto.
   */
  markPinRead(pinId: string): boolean
  /** Fecha o recado aberto (botão "Fechar" ou Escape do cartão). Quem fechou leu: aquele recado deixa de ser novo. */
  dismissNote(): void
  /** Fecha o cartão que o mestre mostrou ("Fechar", Escape ou toque fora). */
  dismissShownPin(): void
  /** "!" CENÁRIO (P4): o jogador fechou a revelação do pino `pinId` (leu ou pulou). Avisa o host e tira o pedido do mestre da tela. */
  cenarioLido(pinId: string): boolean
  /** PINO NOVO: o gesto num pino. O mestre confere, e a resposta chega em `pinoAconteceu`. */
  mandarPino(message: PinosPlayerMessage): boolean
  /** Fecha o cartão "Enquanto você esteve fora". Os recados continuam no Caderno e deixam de ser novos. */
  dismissAwayNotes(): void
  /** O jogador abriu o Caderno: nenhum recado é novo mais. */
  markNotebookRead(): void
  /**
   * Reabre o texto da Sala `regionId` (toque no rótulo). Só abre texto que já
   * chegou no mapa do jogador; `false` quando a Sala não tem texto para ele.
   */
  openRoomText(regionId: string): boolean
  /** Fecha o texto da Sala aberto. */
  dismissRoomText(): void
  /**
   * MINHAS PISTAS: o jogador abriu o cartão do pino `pinId` — pede ao host
   * para guardar. `false` (e nada sai) quando não joga, o pino não está no
   * mapa dele ou o cartão não tem texto nem foto.
   */
  readClue(pinId: string): boolean
  /** "Mostrar para…": pede ao host quem está na mesma cena. */
  askCluePeers(): boolean
  /** Mostra a pista `clueId` (do caderno dele) ao colega `to`. `false` se a pista não é dele ou o socket caiu. */
  showClue(clueId: string, to: string): boolean
  /** O cartão da pista fechou: a lista de colegas e o resultado do envio perdem o sentido. */
  resetClueShare(): void
  /** "Mostrar meu mapa a…": pede ao host quem está na mesma cena (a mesma pergunta das pistas). */
  askMapPeers(): boolean
  /** Mostra o que o jogador explorou nesta cena ao colega `to`. `false` se não joga ou o socket caiu. */
  shareMap(to: string): boolean
  /** Fechou o "Mostrar meu mapa a…": a lista e o resultado perdem o sentido. */
  resetMapShare(): void
  /** Fecha o cartão da pista que um colega mostrou (a pista continua no caderno). */
  dismissShownClue(): void
  /**
   * Levanta a mão: chama o mestre com o motivo e, opcional, um texto curto
   * (aparado; em branco não viaja). `false` se não está jogando, se a mão já
   * está levantada, se o texto passa de `CALL_TEXT_MAX_LENGTH` ou se o socket
   * não está aberto.
   */
  raiseHand(reason: CallReason, text?: string): boolean
  /** Baixa a mão antes de o mestre ver. `false` se ela não estava levantada ou o socket não está aberto. */
  lowerHand(): boolean
  /** CORREIO: pede ao host a quem escrever. `false` se não está jogando ou o socket caiu. */
  askLetterPeers(): boolean
  /**
   * CORREIO: manda o bilhete (texto aparado) ao colega `to` pelo meio `via`.
   * Vai ao mestre, que entrega ou não. `false` (e nada sai) fora do jogo, com
   * texto vazio ou acima de `LETTER_TEXT_MAX_LENGTH`, ou com o socket caído.
   */
  sendLetter(to: string, via: LetterVia, text: string): boolean
  /**
   * CHAT: manda `text`, limpo como o host limpa, ao canal, com os nomes que ele
   * menciona (o host confere com o texto). Um envio por vez: o próximo espera a
   * resposta em `chatSend`. `false` (e nada sai) com texto vazio depois de
   * limpo ou acima de `CHAT_TEXT_MAX_LENGTH`, menção torta, fora de 'playing'
   * (sem ficha não há chat, em canal nenhum) ou com o socket caído.
   */
  sendChat(channel: ChatChannel, text: string, mentions: readonly string[]): boolean
  /** CHAT: o jogador viu o canal; as menções novas dele apagam. Sem menção nova, não avisa ninguém. */
  markChatRead(channel: ChatChannel): void
  /**
   * DADO ROLADO NA SALA: pede a rolagem ao host (quem rola é ele; o resultado
   * volta em `diceRolls`, igual para a mesa). `false` (e nada sai) com pedido
   * fora da faixa ou socket fechado. `soMestre`: só ela e o mestre veem.
   */
  rollDice(request: DiceRequest, soMestre?: boolean): boolean
  /** SUSSURRO (22/12/2026, item 41): só `para` recebe (`null` = o mestre). `false` = não saiu. */
  sendSussurro(para: string | null, text: string): boolean
  /** SUSSURRO: ela abriu a conversa; a marca de não lido apaga. */
  markSussurrosLidos(): void
  /** A NARRAÇÃO NA TELA (26/12/2026): a frase apareceu nesta tela. O mestre conta em quantas subiu. */
  narracaoApareceu(id: string): void
  /** A frase foi lida, ou esperou demais por um lugar: sai da fila, e a próxima sobe. */
  narracaoAcabou(id: string): void
  /** MOSTRAR UMA IMAGEM (28/12/2026): ela fechou a imagem, ou o aviso venceu. A linha continua no chat. */
  largarImagemMostrada(id: string): void
  /** Fecha o cartão do texto de chegada. */
  dismissArrival(): void
  /**
   * Sem personagem: pede ao mestre a ficha `tokenId` da lista `seatOptions`.
   * `false` (nada sai) jogando, fora da lista, com um pedido já esperando ou
   * com o socket fechado.
   */
  claimSeat(tokenId: string): boolean
  /**
   * Manda ao mestre o resultado do teste secreto aberto e fecha o cartão.
   * `false` (e o cartão fica) sem teste aberto, com resultado fora da faixa ou
   * com o socket fechado.
   */
  answerSecretCheck(result: number): boolean
  /**
   * DANÇA: "Pronto" com a dificuldade escolhida. `false` (nada sai) sem
   * convite aberto, com a dificuldade que o mestre não permitiu ou com o
   * socket fechado. Mandar de novo troca a escolha enquanto o convite está aberto.
   */
  dancaPronto(dificuldade: DificuldadeDanca): boolean
  /**
   * DANÇA: um lote de toques julgados e o placar ao vivo (a tela chama a cada
   * `DANCA_TOQUES_INTERVALO_MS`). `false` fora da música, depois do fim, com
   * lote torto (mais de `DANCA_EVENTOS_MAX`, número fora da faixa) ou socket fechado.
   */
  dancaToques(lote: { eventos: DancaEvento[]; placar: DancaPlacarAoVivo }): boolean
  /** DANÇA: o placar final. Uma vez só por dança; depois dele nenhum lote sai. Com a ficha do prêmio recusada pelo Lobby, o mesmo placar pede o prêmio de novo. */
  dancaFim(placar: DancaPlacarFinal): boolean
  /** DANÇA: a tela fechou. No resultado ou no aviso de encerrada, só o estado sai; antes disso, o mestre fica sabendo ("Agora não"). */
  fecharDanca(): void
  /**
   * FOGO: "Pronto" com a ferramenta escolhida. `false` sem convite aberto ou
   * com o socket fechado. Mandar de novo troca a ferramenta. No convite
   * `sozinho` (o "Apagar o fogo" do pino) leva a dificuldade e já começa:
   * `false` também com a dificuldade que o mestre não deixou.
   */
  prontoFogo(ferramenta: FerramentaFogo, dificuldade?: DificuldadeFogo): boolean
  /**
   * FOGO "Apagar o fogo": pede um incêndio só deste jogador no pino `pinId`.
   * O convite volta do mestre se a ficha estiver encostada. `false` (nada
   * sai) fora do jogo, com pino que não é de fogo no mapa dele, com um fogo
   * aberto na tela ou com o socket fechado.
   */
  pedirFogo(pinId: string): boolean
  /** FOGO: as MINHAS entradas dos tiques `de`, `de + 1`, ... (a tela junta a cada `FOGO_REPASSE_MS`). */
  entradasFogo(de: number, lista: FogoEntrada[]): boolean
  /** FOGO: a impressão digital do estado num tique (a cada 5 s de jogo), para o mestre comparar. */
  hashFogo(tique: number, hash: number): boolean
  /** FOGO: o placar do fim. Uma vez só; depois dele nada sai. */
  fimFogo(tique: number, hash: number, placar: FogoPlacar): boolean
  /**
   * FOGO: a tela fechou ("Agora não", o resultado, o aviso de encerrado): o
   * estado do fogo sai. Antes do fim, o mestre fica sabendo (`fogo.desistir`),
   * para a equipe não esperar as entradas deste aparelho.
   */
  fecharFogo(): void
  /**
   * FOGO: o jogo não carregou ou parou neste aparelho. Avisa o mestre (sai
   * do Pronto no convite, sai da partida no jogo) e tira o Pronto daqui; a
   * tela continua aberta para mostrar o aviso. `false` = nada a avisar.
   */
  falhouFogo(): boolean
  /**
   * FOGO: o canal das entradas dos colegas e do `fogo.sair`, direto ao jogo
   * (sem estado: 10 por segundo não redesenham a tela). Devolve o desligar.
   */
  ouvirFogo(ouvinte: (msg: FogoParaOJogo) => void): () => void
  /**
   * BOLHA: "Pronto". `false` sem convite aberto, com o Pronto já mandado ou
   * com o socket fechado. No convite `sozinho` (o "Apagar com bolhas" do
   * pino) leva a dificuldade e já começa: `false` também com a dificuldade
   * que o mestre não deixou.
   */
  prontoBolha(dificuldade?: DificuldadeBolha): boolean
  /**
   * BOLHA "Apagar com bolhas": pede uma partida só deste jogador no pino
   * `pinId`. O convite volta do mestre se a ficha estiver encostada. `false`
   * (nada sai) fora do jogo, com pino que não é de bolha "pino" no mapa dele,
   * com uma bolha aberta na tela ou com o socket fechado.
   */
  pedirBolha(pinId: string): boolean
  /** BOLHA: o placar do fim deste aparelho. Uma vez só; depois dele nada sai. */
  fimBolha(placar: BolhaPlacar): boolean
  /**
   * BOLHA: a tela fechou ("Agora não", o resultado, o aviso de encerrado): o
   * estado da bolha sai. Antes do fim, o mestre fica sabendo (`bolha.desistir`).
   */
  fecharBolha(): void
  /**
   * BOLHA: o jogo não carregou ou parou neste aparelho. Avisa o mestre e tira
   * o Pronto daqui; a tela continua aberta para mostrar o aviso. `false` = nada a avisar.
   */
  falhouBolha(): boolean
  /** ALAVANCA: "Começar" no convite. `false` sem convite aberto, já pronto ou com o socket fechado. */
  prontoAlavanca(): boolean
  /**
   * ALAVANCA "Girar a alavanca" no pino: pede uma rodada só deste jogador.
   * `false` (nada sai) fora do jogo, com pino que não é alavanca "pino", com
   * uma alavanca aberta na tela ou com o socket fechado.
   */
  pedirAlavanca(pinId: string): boolean
  /** ALAVANCA: um aperto do X (ou do botão Girar). Só na rodada; a hora que vale é a da chegada no host. */
  giroAlavanca(): boolean
  /** ALAVANCA: pausa a rodada (para todos) ou continua a que este jogador pausou. */
  pausarAlavanca(): boolean
  continuarAlavanca(): boolean
  /** ALAVANCA: a tela fechou. Antes do fim, o mestre fica sabendo (`alavanca.desistir`). */
  fecharAlavanca(): void
  /** ALAVANCA: a ponte de cada instante (`alavanca.vivo`) da sessão na tela. Devolve como parar de ouvir. */
  ouvirAlavanca(ouvinte: (msg: AlavancaVivoMessage) => void): () => void
  /**
   * Um minigame Godot (iframe) está ligando o motor nesta página: a thread
   * trava por segundos (5,9 s medidos na Bolha d'Água sem cache de shader,
   * 10/11/2026) e nenhum ping sai. Enquanto `true`, o ping vai como `away` e o
   * host espera o prazo da aba de lado, em vez de dar o jogador como caído no
   * meio da carga (o que perdia o Pronto e travava o convite).
   */
  motorCarregando(sim: boolean): void
  /**
   * MESA DE ALQUIMIA ("Usar a mesa"): pede para abrir a bancada do pino `pinId`. `false` (nada sai) fora do jogo, com pino que
   * não é de alquimia no mapa dele, com outra bancada aberta na tela ou com o socket fechado.
   */
  pedirAlquimia(pinId: string): boolean
  /** ALQUIMIA: pede o número do preparo desta receita. Nada se gasta aqui, e o preparo que ela largou dá lugar a este. `false` com as notas já no mestre. */
  prepararAlquimia(oQue: OQuePreparar): boolean
  /** ALQUIMIA: a nota de cada etapa. Quem gasta, calcula a qualidade e entrega é o mestre. Uma vez por preparo. */
  fimAlquimia(notas: readonly number[]): boolean
  /** ALQUIMIA: a tela fechou; o preparo do meio se perde sem gastar nada. */
  fecharAlquimia(): void
  /**
   * CASSINO ("Jogar" no cartão): pede para abrir a máquina ou o balcão do pino. `false` (nada sai) fora do jogo, com pino que não
   * é de cassino no mapa dele, com outra peça aberta ou com o socket fechado.
   */
  pedirCassino(pinId: string): boolean
  /** CASSINO: aceita o convite do mestre, que passa a contá-la na peça. Nada se gasta antes de puxar. */
  entrarNoCassino(): void
  /** CASSINO: a puxada. Quem sorteia, cobra e paga é o mestre. `false` com o gesto de antes ainda sem resposta. */
  girarNoCassino(aposta: Aposta): boolean
  /** CASSINO: compra fichas com estas moedas, ou troca fichas por estas moedas. */
  trocarNoCassino(oQue: 'comprar' | 'vender', moedas: number): boolean
  /** CASSINO: a pilha nova de quem ficou sem ficha (só a de mentira). */
  pilhaDoCassino(): boolean
  /** KENO: põe esta cartela na rodada aberta, ou troca a que já está lá. Nada se cobra antes de a rodada fechar. */
  apostarNoKeno(cartela: CartelaDoKeno): boolean
  /** KENO: tira a cartela da rodada aberta. */
  tirarDoKeno(): boolean
  /** KENO: esta tela já mostrou o sorteio inteiro. Quando todos viram, a próxima rodada abre. */
  viOKeno(rodada: string): void
  /** BINGO: fica com `quantas` cartelas (0 devolve); `trocar` = todas novas. Nada se cobra antes de a rodada acabar. `false` com o pedido de antes ainda sem resposta. */
  cartelasDoBingo(quantas: number, trocar?: boolean): boolean
  /** BINGO: "Linha!" ou "Bingo!". Quem confere é o mestre, pelo que saiu do globo. `false` = sem conexão. */
  gritarNoBingo(premio: PremioDoBingo): boolean
  /** PACHINKO: pede o trecho `n` da máquina, com esta força (`null` = nenhuma bola sai). Pedir de novo o mesmo `n` não cobra outra vez. `false` = sem conexão. */
  andarNoPachinko(trecho: PedidoDeTrecho): boolean
  /** PACHINKO: a mesa desta página não bate com a do mestre: pede a foto. */
  verOPachinko(): boolean
  /** CASSINO: a tela fechou. As fichas ficam na conta do personagem. `porque` = o que dizer no mapa, quando não foi ela que saiu. */
  fecharCassino(porque?: string): void
  /**
   * PESCA ("Jogador toca no pino"): pede para pescar no pino `pinId`. O
   * convite volta do mestre se a ficha estiver encostada. `false` (nada sai)
   * fora do jogo, com pino que não é de pesca "Jogador toca no pino" no mapa
   * dele, com uma pesca aberta na tela ou com o socket fechado.
   */
  pedirPesca(pinId: string): boolean
  /**
   * PESCA: "Ir pescar" com a dificuldade escolhida — daí em diante ele está
   * pescando. `false` sem convite aberto, com a dificuldade que o mestre não
   * permitiu, com Pronto já mandado ou com o socket fechado.
   */
  prontoPesca(dificuldade: DificuldadePesca): boolean
  /**
   * PESCA: o que a tela mostra agora (fase, lance k de N, medidor), para o
   * placar do mestre. No máximo um a cada `PESCA_VIVO_INTERVALO_MS`: o de
   * antes do prazo não sai (`false`), e o próximo leva o valor novo.
   */
  vivoPesca(vivo: Omit<PescaVivo, 'de'>): boolean
  /** PESCA: o desfecho de um lance; o peixe do `pegou` entra no cesto. Uma vez por lance. */
  lancePesca(lance: { lance: number } & PescaDesfechoDoLance): boolean
  /** PESCA: acabaram os lances — o cesto vai ao mestre. Uma vez só; depois dele nada sai. */
  fimPesca(): boolean
  /**
   * PESCA: a tela fechou. No meio da pesca, o cesto que já tem vai ao mestre
   * (ele desistiu dos lances que faltavam); depois o estado da pesca sai.
   */
  fecharPesca(): void
  /**
   * BAÚ, CAIXA E BARRIL: pede ao mestre o minigame do objeto `propId` (que o
   * recorte deu como `abrivel: 'fechado'`). `false` (nada sai) fora do jogo,
   * com outro objeto em jogo na tela ou com o socket fechado.
   */
  abrirObjeto(propId: string): boolean
  /**
   * O MUNDO QUE MUDA (ideia 8): puxou a alavanca de parede, girou a roda de válvula ou o disjuntor `propId`. A resposta
   * é a da alavanca (`pin.lever.*`), igual para todo objeto desses. `false` (nada sai) fora do jogo ou noutro objeto.
   */
  acionarObjeto(propId: string): boolean
  /** JOGOS DE MESA: tocou numa mesa do mapa (`ehMesaDeJogo`); o host responde a oferta ou recusa. */
  abrirMesaDeJogo(propId: string): boolean
  /** JOGOS DE MESA: assistir a partida que já está na mesa. */
  assistirMesaDeJogo(propId: string): boolean
  /** JOGOS DE MESA: manda o desafio escolhido (convidados na ordem dos lugares depois deste jogador). */
  desafiarNaMesa(propId: string, jogo: IdDoJogo, convidados: string[], opcoes?: OpcoesDaPartida, robos?: number): boolean
  cancelarConviteDeMesa(convite: string): boolean
  /** JOGOS DE MESA: `com` = quem convidou começa só com estes lugares. */
  responderConviteDeMesa(convite: string, aceito: boolean, com?: number[]): boolean
  /** JOGOS DE MESA: quem convidou chama outra pessoa para o lugar vazio; sem `ref`, pede a lista de quem está livre. */
  chamarParaConviteDeMesa(convite: string, ref?: string): boolean
  /** JOGOS DE MESA: o lance pelo índice, com a versão do estado que estava na tela. */
  jogarNaMesa(lance: { partida: string; versao: number; indice: number }): boolean
  desistirNaMesa(partida: string): boolean
  /** JOGOS DE MESA: fecha a janela; quem assistia sai da lista do host. */
  fecharPartidaDeMesa(): void
  /** JOGOS DE MESA: fecha a escolha "Jogar nesta mesa" sem desafiar. */
  fecharEscolhaDeMesa(): void
  /**
   * O minigame do objeto venceu: o host confere e manda o desfecho. Uma vez por jogo. No objeto trancado, `senha` é uma
   * tentativa ("5-17-30" no disco): sem ela nada sai, e a errada volta em `objeto.senhaRecusada`, para tentar de novo.
   */
  venceuObjeto(senha?: string): boolean
  /** Fecha o minigame do objeto (antes de vencer = desiste, sem consequência e sem mensagem). */
  fecharObjeto(): void
  /**
   * PUZZLES: "Examinar" — pede ao mestre para entrar no puzzle `desafioId` (o
   * selo do recorte). `tokenId` = a ficha que entra; ausente, o host usa a
   * primeira dele encostada. A vista volta em `puzzle`; a recusa, em
   * `puzzleRecusado`. `false` (nada sai) fora do jogo, com um puzzle já aberto
   * na tela ou com o socket fechado.
   */
  entrarNoPuzzle(desafioId: string, tokenId?: string): boolean
  /**
   * PUZZLES: pede uma ação no puzzle aberto, sobre a vista que a tela mostra
   * (o `rev` dela). O host confere e responde com a vista nova (a todos que
   * estão dentro), a recusa, o castigo ou o desfecho. `false` sem puzzle
   * aberto, com ele fechado pelo mestre ou com o socket fechado.
   */
  acaoNoPuzzle(acao: AcaoNoPuzzle): boolean
  /** PUZZLES: sai do puzzle. O progresso fica no mapa, de todos. */
  sairDoPuzzle(): void
  /**
   * DOCUMENTOS: encostou no papel `noMapaId` (`PapelNoChao.id`) e tocou. `tokenId`
   * = a ficha que lê; ausente, o host usa a primeira dele encostada. O texto
   * volta em `documento`; a recusa, em `documentoRecusado`. `false` (nada sai)
   * fora do jogo ou com o socket fechado.
   */
  lerDocumentoNoMapa(noMapaId: string, tokenId?: string): boolean
  /** DOCUMENTOS: reabre pela lista "Documentos" (o host confere que está na lista DELE). */
  lerDocumentoDaLista(docId: string): boolean
  /** DOCUMENTOS: ele leu: o "novo" sai da linha dele (o host grava na ficha). */
  documentoLido(docId: string): boolean
  /** DOCUMENTOS: fecha a leitura (nada sai: ler não prende nada no host). */
  fecharDocumento(): void
  /**
   * TIRO ("Jogador toca no pino"): pede para entrar na barraca do pino. O
   * convite volta do mestre se a ficha estiver encostada. `false` (nada sai)
   * fora do jogo, com pino que não é de tiro "Jogador toca no pino", com uma
   * rodada na tela ou com o socket fechado.
   */
  pedirTiro(pinId: string): boolean
  /**
   * TIRO: "Começar a rodada" com a dificuldade escolhida — o host conta a
   * tentativa e manda o início com a semente. `false` sem convite aberto, sem
   * tentativa, com a dificuldade que o mestre não permitiu ou com a barraca
   * pausada ou encerrada.
   */
  prontoTiro(dificuldade: DificuldadeTiro): boolean
  /** TIRO: pontos, tiros e balas de agora, para o placar do mestre. No máximo um a cada `TIRO_VIVO_INTERVALO_MS`. */
  vivoTiro(vivo: Omit<TiroVivo, 'rodada'>): boolean
  /** TIRO: a rodada acabou (o sino, ou desistiu pela pausa). Uma vez por rodada. */
  fimTiro(fim: TiroNumeros & { desfecho: TiroDesfecho }): boolean
  /** TIRO: a tela fechou e o estado do tiro sai. Com a barraca aberta, o mestre fica sabendo que ela a largou, e pode chamar de novo. */
  fecharTiro(): void
  /**
   * MINHAS FICHAS EM OUTRAS CENAS — "Olhar por…": pede ao mestre para ver a
   * cena da ficha `tokenId`. O mapa novo vem no snapshot da resposta. `false`
   * (e nada sai) quando a ficha não está na lista de fora ou o socket caiu.
   */
  switchView(tokenId: string): boolean
  /**
   * AGIR SOBRE UMA FICHA: pede ao mestre `action` sobre a ficha ALHEIA
   * `tokenId`, com o texto do que ele diz ou faz (aparado). `false` (e nada
   * sai) quando não joga, a ficha não está no mapa dele ou é dele, o texto
   * está vazio ou passa do teto, já há um pedido esperando ou o socket não
   * está aberto.
   */
  requestTokenAction(tokenId: string, action: TokenAction, text: string): boolean
  /**
   * Fecha a resposta do mestre ao pedido de ação (o cartão com o texto dele).
   * O pedido que ainda espera o mestre não se fecha: ele some com a resposta.
   */
  dismissTokenAction(): void
  /** Fecha o aviso do que um colega fez com a ficha dele (`actedOn`). */
  dismissActedOn(): void
  /**
   * MINHAS NOTAS: a lista nova, inteira. Vale na tela na hora; vai ao host no
   * máximo uma vez por `MY_NOTES_SEND_INTERVAL_MS` (a última sempre vai). Fora
   * do ar, espera a volta: a lista da tela vence a guardada.
   */
  setMyNotes(notes: readonly PersonalNote[]): void
  /**
   * ENCONTRO MARCADO: "Esperar aqui" por `minutes`, esperando `who` (o nome do
   * colega; vazio = qualquer um) em `where` (texto livre). Tudo aparado; vazio
   * não vai. `false` (e nada sai) quando não joga, o prazo não vale, algum
   * texto passa do teto ou o socket não está aberto. A espera só aparece na
   * tela quando o mestre confirma (`wait.state`).
   */
  startWait(minutes: number, who?: string, where?: string): boolean
  /** "Parar de esperar": sai na hora da tela e avisa o mestre. `false` se o socket não está aberto. */
  stopWait(): boolean
  /** Fecha o aviso do fim da espera antes do tempo. */
  dismissWaitEnded(): void
  /**
   * VOLTO JÁ. `true`: avisa o mestre que saiu da mesa (`false` se não está
   * jogando ou o socket caiu). `false` ("Voltar"): com o socket de pé, só
   * avisa; com ele caído durante a ausência, religa, retoma a sessão e pede a
   * volta assim que o mestre responder. `false` também quando não estava fora.
   */
  setAway(away: boolean): boolean
  /** Caminho da régua, "Mostrar a…": pede ao host quem está na mesma cena (a mesma lista das pistas). */
  askRoutePeers(): boolean
  /** Manda o traço medido (px de mundo) ao colega `to`. `false` com menos de 2 pontos, fora do jogo ou com o socket caído. */
  showRoute(to: string, points: readonly RegionPoint[]): boolean
  /** A medida mudou ou saiu: a lista de colegas e o resultado do envio perdem o sentido. */
  resetRouteShare(): void
  /** Apaga o caminho que um colega mostrou. */
  dismissSharedRoute(): void
  /**
   * ESPIAR PELA PASSAGEM pelo pino `pinId`. `false` (e nada sai) quando não
   * joga, o pino não está no mapa dele, não é de viagem ou não dá vista, já há
   * uma espiada em curso ou o socket não está aberto. Quem decide se a ficha
   * está encostada é o host.
   */
  peek(pinId: string): boolean
  /** Fecha o recorte (ou a recusa) antes do tempo. */
  dismissPeek(): void
  /** Abre um socket novo (reconectar), reaproveitando o resumeToken guardado. */
  reconnect(): void
  /**
   * A tela acendeu ou a rede voltou: se está reconectando e nenhuma tentativa
   * está no ar, tenta AGORA em vez de esperar a espera crescente.
   */
  wake(): void
  /** "Reconectar" da tela de queda: tenta agora, largando a tentativa no ar se houver. */
  retryNow(): void
  close(): void
}
