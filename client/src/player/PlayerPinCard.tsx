import { useEffect, useRef, useState } from 'react'
import type { PinExitLabel, PinPassage, StairDirection } from '../types/map'
import {
  PIN_BLOCK_REASON_LABELS,
  PIN_GLYPH,
  PIN_ICON_LABELS,
  PIN_PASSAGE_LABELS,
  blockReasonOf,
  isPinIcon,
  isPlayerSafePinImage,
  passageOf,
} from '../lib/pins'
import { itemOfPin } from '../lib/items'
import { lojaParaJogador } from '../lib/loja'
import { stairTravelLabel } from '../lib/stairTravel'
import { playerExitPassageOf, unreadExitLabels } from '../lib/pinTravel'
import { PlayerLockPad } from './PlayerLockPad'
import { PlayerBalcao } from './cartaoDoPino/PlayerBalcao'
import { TEXTO_LONGE_DO_ITEM } from './PlayerItemCard'
import { TEXTO_A_BORDO_VIAGEM, type PinTravelChoice } from '../lib/pinTravelers'
import { TEXTO_CONGELADO } from '../lib/congelar'
import { TEXTOS_DO_JOGO, textosDoJogoDoSelo } from '../minigames/textosDoCartao'

const NO_TRAVELERS: readonly PinTravelChoice[] = []
import { isDaVista } from '../lib/espiar'
import type { PlayerPinCardProps } from './cartaoDoPino/props'
import {
  AVISO_SO_IDA,
  ETIQUETA_SO_IDA,
  FECHADA_SEM_PASSAR,
  SO_O_MESTRE_ABRE,
  TEXTO_ALAVANCA_EM_EQUIPE,
  TEXTO_BOLHA_EM_EQUIPE,
  TEXTO_DA_ALAVANCA_NO_PINO,
  TEXTO_DA_ALQUIMIA_NO_PINO, TEXTO_DO_CASSINO_NO_PINO, TEXTO_LONGE_DO_CASSINO,
  TEXTO_DA_BOLHA_NO_PINO,
  TEXTO_DA_FECHADURA,
  TEXTO_DA_PESCA_NO_PINO,
  TEXTO_DO_FOGO_NO_PINO,
  TEXTO_DO_TIRO_NO_PINO,
  TEXTO_FOGO_EM_EQUIPE,
  TEXTO_LONGE,
  TEXTO_LONGE_DA_ALAVANCA,
  TEXTO_LONGE_DA_ALQUIMIA,
  TEXTO_LONGE_DA_BOLHA,
  TEXTO_LONGE_DA_PESCA,
  TEXTO_LONGE_DO_FOGO,
  TEXTO_LONGE_DO_PUZZLE,
  TEXTO_LONGE_DO_TIRO,
  TEXTOS_TRANCADA,
  juntarRotulos,
  textosDaChave,
  textosDaEscada,
  textosDaPassagem,
  textosDoVeiculo,
  type TextosDaPassagem,
} from './cartaoDoPino/textos'
import { CabecaDoPino } from './cartaoDoPino/CabecaDoPino'
import { CorpoDoPapel, PeDoPapel } from './pinos/PapelDoPino'
import { PlayerLoja } from './cartaoDoPino/PlayerLoja'
import { foiFora } from './toqueFora'

// A cabeça do pino mora em `cartaoDoPino/`; quem a importa daqui (`PlayerPinChooser.tsx`) não muda.
export { CabecaDoPino }

/**
 * O cartão do ponto de interesse, do jeito que o usuário descreveu: "abrir a
 * imagem de um cenário ou um item e embaixo a descrição".
 *
 * Imagem EM CIMA, texto EMBAIXO — nesta ordem no DOM, sem `order` de flex ou
 * posicionamento que desmanche a ordem de leitura: quem enxerga e quem ouve
 * recebem a mesma sequência.
 *
 * SEM IMAGEM, CARTÃO COMPACTO (simulação de 7 jogadores, cenário vila*): a
 * área de 190 px reservada para a foto que o mestre não pôs abria como um
 * retângulo escuro, lido como imagem quebrada, e empurrava o texto para baixo.
 * Sem foto, o cartão é só a cabeça do pino, o texto e os botões — a cabeça
 * sobe para o lugar da imagem (`player.css`, `.pp-pincard--compacto`).
 *
 * Fecha por Escape, pelo botão e por tocar fora. O "fora" é ouvido na janela,
 * na fase de captura, e não por um fundo que cobre a tela: o véu continua
 * pintado, mas não tapa o mapa — o jogador que lê "Está trancada" continua
 * vendo onde está. O toque de fechar que cai no mapa para ali, antes do canvas:
 * fechar o cartão não arrasta o mapa nem abre outro pino.
 */
export function PlayerPinCard({
  pin,
  onClose,
  onRequestTravel,
  travelWaiting = false,
  onTakeItem,
  takeWaiting = false,
  onChamarCabine,
  onPullLever,
  onBuy,
  onEntrarNaLoja,
  compra,
  balcao,
  stairs,
  onRead,
  onTryLock,
  lockPhase,
  watching = false,
  onWatch,
  longe = false,
  congelado = false,
  aBordo = false,
  travelers = NO_TRAVELERS,
  onPeek,
  peekWaiting = false,
  onBarrar,
  onVerAnimacao,
  onUsarAMesa,
  onJogarNoCassino,
  onPescar,
  onAtirar,
  onApagarFogo,
  onApagarComBolhas,
  onGirarAlavanca,
  onExaminar,
  pinoNovo,
  jeito = 'cartao',
}: PlayerPinCardProps) {
  // PINO NOVO (31/12/2026): o mesmo cartão, em papel, com a cabeça e o pé de `pinos/`.
  const dePapel = pin.estilo !== undefined
  const cardRef = useRef<HTMLDivElement | null>(null)
  /**
   * CABINE DE TRANSPORTE: o chamado saiu deste cartão. Some o botão (um toque,
   * um chamado) até o recorte dizer "chamada"; se a parada deixar de dizer
   * "longe" (a cabine chegou, foi chamada), volta a valer só o recorte.
   */
  const [chamou, setChamou] = useState(false)
  const cabineDoPino = pin.kind === 'viagem' ? pin.cabine : undefined
  useEffect(() => {
    if (cabineDoPino !== 'longe') setChamou(false)
  }, [cabineDoPino])
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const confirmRef = useRef<HTMLButtonElement | null>(null)
  const askRef = useRef<HTMLButtonElement | null>(null)
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  /**
   * Pergunta "Pedir ao mestre…?" na tela, no lugar do botão de pedir. Numa
   * encruzilhada guarda a saída escolhida; `saida: null` = o pino de uma saída.
   */
  const [confirming, setConfirming] = useState<{ saida: PinExitLabel | null } | null>(null)
  /** A última saída escolhida: cancelar a pergunta devolve o foco ao botão DELA. */
  const [ultimaSaida, setUltimaSaida] = useState<string | null>(null)
  /** Para onde o foco volta depois de abrir ou fechar a pergunta; `null` = não mexe. */
  const [focusTarget, setFocusTarget] = useState<'confirm' | 'cancel' | 'ask' | null>(null)
  /**
   * ESCOLHER FICHAS NO PINO: as fichas DESMARCADAS no "Quem passa?". Guardar
   * as de fora, e não as de dentro, deixa marcada a ficha que chega perto do
   * pino com a pergunta aberta — ela é do grupo que passaria.
   */
  const [deFora, setDeFora] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    // Quem chegou pelo teclado segue com o foco: abrir a pergunta o leva ao
    // "Pedir"; cancelar o devolve ao botão que a abriu. Passagem SÓ DE IDA não
    // tem desfazer, então a pergunta começa no botão seguro, o "Cancelar":
    // um Enter a mais não derruba o jogador num lugar de onde não volta.
    if (focusTarget === 'confirm') confirmRef.current?.focus()
    if (focusTarget === 'cancel') cancelRef.current?.focus()
    if (focusTarget === 'ask') askRef.current?.focus()
  }, [focusTarget, confirming])

  useEffect(() => {
    // Foco no botão de fechar: quem chegou aqui pelo teclado tem para onde ir,
    // e Escape funciona mesmo sem o foco estar dentro do cartão.
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const alvo = event.target
      if (!foiFora(alvo, cardRef.current)) return
      onClose()
      // No mapa, o toque só fecha. Nos painéis ao lado, ele segue para o
      // controle tocado: quem aperta "Centralizar" com o cartão aberto quer
      // as duas coisas.
      if (alvo instanceof HTMLCanvasElement) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [onClose])

  const descricao = pin.description.trim()
  // Pino "só de perto" com a ficha longe: o host não mandou texto nem imagem
  // (`lib/fogFilter.ts`). O cartão diz o que fazer, em vez de fingir que o
  // mestre não escreveu nada. Chegando perto, o próximo pacote traz o texto e
  // este cartão, se estiver aberto, troca sozinho. (Não é a prop `longe`: essa
  // apaga só a passagem; esta esconde o texto do pino "só de perto".)
  const longeParaLer = pin.longe === true

  // O último pino que este cartão já contou como lido: o pacote seguinte do
  // mesmo pino (a cada passo de alguém) não pode virar leitura de novo.
  const lidoRef = useRef<string | null>(null)
  useEffect(() => {
    if (longeParaLer || lidoRef.current === pin.id) return
    lidoRef.current = pin.id
    onRead?.(pin.id)
  }, [pin.id, longeParaLer, onRead])
  // LOJA COM PREÇOS: relida aqui, porque o mapa da rede não é conferido campo a campo, e mercadoria torta não pode quebrar o cartão.
  // `null` = sem banca. A loja da População e a que abre na vitrine são loja também sem nada à venda.
  const mercadorias = lojaParaJogador(pin)
  const comVitrine = pin.vitrineNaTela === true && onEntrarNaLoja !== undefined
  const podeEntrar = comVitrine && pin.balcao?.aberta !== false && balcao?.longe !== true
  const ehLoja = mercadorias !== null || pin.balcao !== undefined || pin.vitrineNaTela === true
  // Só data URL vira foto: se um caminho de disco escapasse até aqui, o
  // `<img>` tentaria abrir o computador do mestre pelo navegador do jogador.
  const foto = isPlayerSafePinImage(pin.image) ? pin.image : null
  // MINIGAME: o jogo do pino (sem o recorte, a dança, como o host faz). O
  // texto vazio é o do JOGO, nunca o de ponto de interesse nem o da dança.
  const textosDoSelo = textosDoJogoDoSelo(pin.minigameVisivel)
  const textosDoJogo = pin.kind === 'minigame' ? textosDoSelo : null
  // ITEM PEGÁVEL: vem no recorte, numa cópia limpa (`lib/fogFilter.ts`). A descrição dele sai embaixo do nome. No pino sem texto
  // a frase do "ainda não escreveu" some em todo item, também no que veio sem descrição: dizer uma coisa num e outra no outro
  // contaria qual o mestre ainda guarda.
  const item = itemOfPin(pin)
  const descricaoDoItem = item?.descricao?.trim() ?? ''
  const textoDoCartao = longeParaLer
    ? 'Chegue mais perto para ler.'
    : descricao === ''
      ? ehLoja || item !== null || (textosDoJogo !== null && pin.minigameVisivel?.fala !== undefined)
        ? null
        : (textosDoJogo?.vazio ?? 'O mestre ainda não escreveu nada sobre este ponto.')
      : descricao
  const altDaImagem =
    foto !== null
      ? 'Imagem deixada pelo mestre neste ponto de interesse'
      : longeParaLer
        ? 'Chegue mais perto para ver a imagem'
        : 'Este ponto de interesse ainda não tem imagem'
  // Pino de viagem: o cartão é o de sempre (imagem e descrição do mestre), com
  // a passagem no lugar do glifo — a mesma cabeça que o jogador vê no mapa.
  // O nome da cena de destino nunca chega aqui (`lib/fogFilter.ts`).
  const viagem = pin.kind === 'viagem'
  // VEÍCULO COM MAPA DE DENTRO: a porta presa nele. A lotação e quem está lá nunca chegam aqui.
  const portaDeVeiculo = pin.doVeiculo !== undefined
  // PASSAGEM SEM TEXTO: nenhum parágrafo — o título "Passagem" e o botão
  // bastam; "o mestre ainda não escreveu nada" leria como ponto de interesse vazio.
  const passagemSemTexto = viagem && !longeParaLer && descricao === ''
  // ALAVANCA: qual porta ela move nunca chega aqui (`lib/fogFilter.ts`); o
  // cartão só oferece puxar, e o que mudou o jogador vê no mapa.
  const alavanca = pin.kind === 'alavanca'
  // MINIGAME: o desafio (NPC, música, prêmio) nunca chega aqui
  // (`lib/fogFilter.ts`); quem convida é o mestre, então o cartão só avisa.
  const minigame = pin.kind === 'minigame'
  // Do desafio, só o jogo e como começa chegam (`minigameVisivel`): a pesca
  // "Jogador toca no pino" é o único minigame com gesto aqui.
  const pesca = minigame && pin.minigameVisivel?.jogo === 'pesca' ? pin.minigameVisivel.entrada : null
  // A mesa de alquimia sempre começa por quem encosta.
  const alquimia = minigame && pin.minigameVisivel?.jogo === 'alquimia'
  // O cassino também: do desafio chega só qual é a peça.
  const cassino = minigame && pin.minigameVisivel?.jogo === 'cassino' ? pin.minigameVisivel : null
  // A barraca de tiro, do mesmo jeito: só o jogo e como começa.
  const tiro = minigame && pin.minigameVisivel?.jogo === 'tiro' ? pin.minigameVisivel.entrada : null
  // O fogo: a entrada e, do pedido de ajuda, quem pede e a fala (a única fala que chega ao cartão).
  const fogo = minigame && pin.minigameVisivel?.jogo === 'fogo' ? pin.minigameVisivel : null
  // A bolha, do mesmo jeito que o fogo: a entrada e o pedido de ajuda.
  const bolha = minigame && pin.minigameVisivel?.jogo === 'bolha' ? pin.minigameVisivel : null
  // A ALAVANCA DA PONTE do minigame (a `alavanca` daqui é o pino de alavanca que abre porta).
  const alavancaDaPonte = minigame && pin.minigameVisivel?.jogo === 'alavanca' ? pin.minigameVisivel.entrada : null
  // A FALA DE QUEM CHAMA, de todo jogo com convite (decisão 12 do editor de 21/11/2026; antes só o fogo e a bolha).
  // Chega só com o selo legível (`recorteDoJogador`); o puzzle não tem convite.
  const pedidoDeAjuda = minigame && pin.minigameVisivel !== undefined && pin.minigameVisivel.jogo !== 'puzzle' ? pin.minigameVisivel : null
  // O PUZZLE sempre começa pelo jogador: o "Examinar" no lugar da frase do mestre.
  const examinar = minigame && pin.minigameVisivel?.jogo === 'puzzle' && onExaminar !== undefined
  // O símbolo que o mestre escolheu (baú, armadilha…) é o que o jogador vê no
  // mapa: o cartão repete o mesmo desenho e o nome dele, em vez do "!" do
  // tipo. Nome desconhecido (versão futura) cai no glifo, como no mapa.
  const icone = !viagem && !alavanca && !minigame && isPinIcon(pin.icon) ? pin.icon : null
  // A loja se apresenta pelo nome que o mestre deu ao ponto. O nome só chega quando dá para ler (`pinosParaJogador.ts`); sem ele, "Loja".
  const nomeDaLoja = !ehLoja || viagem || alavanca || minigame || icone !== null ? null : typeof pin.nome === 'string' && pin.nome.trim() !== '' ? pin.nome.trim() : 'Loja'
  const nome = viagem
    ? 'Passagem'
    : alavanca
      ? 'Alavanca'
      : textosDoJogo !== null
        ? textosDoJogo.titulo
        : icone !== null
        ? `Ponto de interesse — ${PIN_ICON_LABELS[icone]}`
        : nomeDaLoja !== null
        ? nomeDaLoja
        : `Ponto de interesse ${PIN_GLYPH[pin.kind]}`
  // O modo vem no recorte (o destino, não). Trancada MUDA não oferece botão
  // nenhum: um "Pedir" que o host sempre recusa só ensinaria o jogador a
  // insistir. Trancada que aceita tentativas oferece "Pedir ao mestre".
  const passagem = passageOf(pin)
  // FECHADURA COM SEGREDO: vem no recorte só enquanto está fechada (forma e,
  // nos volantes, casas; a resposta mora no host). Fechada, a passagem também não abre: o
  // cartão oferece a combinação no lugar do "Pedir para passar".
  const fechadura = pin.segredoPublico
  const trancadaComSegredo = viagem && fechadura !== undefined
  // ENCRUZILHADA: com mais de uma saída, um botão por saída, pelo rótulo que o
  // mestre escreveu — o destino e o nome da cena nunca chegam aqui. Com uma
  // saída só (ou sem o campo), o cartão é o de sempre. Longe de uma placa "só
  // de perto", o recorte já manda "Saída N"; o cartão repete a regra para que
  // nenhum nome escrito na placa apareça ao lado de "Chegue mais perto".
  const recebidas = viagem ? (pin.escolhas ?? []) : []
  const escolhas = longeParaLer ? unreadExitLabels(recebidas) : recebidas
  const encruzilhada = escolhas.length > 1
  // MODO POR SAÍDA: cada saída pode ter o modo dela (lido pelo id no que o
  // host mandou). A passagem só é "trancada" para o cartão inteiro quando
  // TODAS as saídas são; com modos misturados, cada botão diz o seu.
  const modoDaSaida = (saida: PinExitLabel): PinPassage => playerExitPassageOf(pin, saida.id)
  const modos = encruzilhada ? escolhas.map(modoDaSaida) : [passagem]
  const modosMisturados = modos.some((modo) => modo !== modos[0])
  const trancada = viagem && modos.every((modo) => modo === 'trancada') && !trancadaComSegredo
  // Barrar e chamar a cabine são gestos do PINO, não de uma saída: o host
  // (`handlePinBar`, `handleCabineCall`) recusa quando o modo do PINO é
  // trancada, mesmo numa encruzilhada com uma extra livre. O cartão segue a
  // mesma regra para não oferecer botão que nunca faz nada.
  const pinoTrancado = trancada || (viagem && passagem === 'trancada')
  // CABINE DE TRANSPORTE: só se passa com a cabine AQUI (e livre) — longe,
  // chamada ou ocupada, o host recusaria. A frase não diz onde a cabine está
  // nem quem está nela: o recorte nem sabe. Longe, oferece chamá-la. Fechada
  // com segredo também não chama: primeiro a combinação.
  const cabine = cabineDoPino
  const semCabine = cabine !== undefined && cabine !== 'aqui'
  const podeChamar = !pinoTrancado && !trancadaComSegredo && cabine === 'longe' && !chamou && onChamarCabine !== undefined
  // CHAVE ABRE PORTA: o host só manda `chave` a quem encosta no pino com o
  // item. O mapa chega da rede sem conferência campo a campo: só texto vale.
  // A chave abre o pino TRANCADO (o host só a manda nele): numa encruzilhada
  // misturada, abre as saídas que seguem o modo trancado do pino.
  const chaveDoPino = viagem && !trancadaComSegredo && passagem === 'trancada' && typeof pin.chave === 'string' && pin.chave !== '' ? pin.chave : null
  const chave = trancada ? chaveDoPino : null
  const muda = trancada && pin.mudo === true
  const chaveDaSaida = (saida: PinExitLabel): string | null => (modoDaSaida(saida) === 'trancada' ? chaveDoPino : null)
  // Saída trancada num pino mudo, sem a chave: o botão dela fica desligado.
  const saidaMuda = (saida: PinExitLabel): boolean => modoDaSaida(saida) === 'trancada' && pin.mudo === true && chaveDaSaida(saida) === null
  // MARCO visto de longe (`soMarco`): o jogador enxerga o Templo, mas nunca
  // esteve lá — o host recusa a passagem, então o cartão nem oferece.
  const naoChegou = viagem && !trancada && !trancadaComSegredo && pin.soMarco === true
  // Muda só abre com a chave; a que aceita tentativas vira pedido ao mestre.
  // Com segredo, só a combinação abre. Cabine longe, chamada ou ocupada também
  // bloqueia, como a trancada.
  const podePedir =
    viagem &&
    !trancadaComSegredo &&
    (!muda || chave !== null) &&
    !naoChegou &&
    !semCabine &&
    onRequestTravel !== undefined
  // Escada: o sentido vem da escada do recorte (`lib/fogFilter.ts` só manda o pino junto com ela).
  const stairDirection: StairDirection | undefined =
    viagem && pin.escadaId !== undefined ? stairs.find((s) => s.id === pin.escadaId)?.direction : undefined
  const escada = stairDirection !== undefined ? stairTravelLabel(stairDirection) : null
  // O nome ao lado da cabeça faz dela o título do cartão: sozinha no topo, ela
  // lia como ícone perdido. Diz o que o pino é, nas palavras do mapa.
  const titulo = escada !== null ? 'Escada' : portaDeVeiculo ? 'Entrada' : viagem ? 'Passagem' : alavanca ? 'Alavanca' : textosDoJogo !== null ? textosDoJogo.titulo : icone !== null ? PIN_ICON_LABELS[icone] : (nomeDaLoja ?? 'Ponto de interesse')
  // A chave vence o modo: escada trancada com a chave na mochila também vira
  // "Usar <chave>" — o host deixa passar (`hostSession`), então o cartão não
  // pode esconder o gesto. Sem chave, a trancada que aceita tentativas pede ao
  // mestre para abrir (escada ou não).
  const textos =
    chave !== null
      ? textosDaChave(chave, stairDirection)
      : trancada
        ? TEXTOS_TRANCADA
        : stairDirection !== undefined
          ? textosDaEscada(stairDirection, passagem)
          : portaDeVeiculo
            ? textosDoVeiculo(passagem)
            : textosDaPassagem(passagem)
  // O PORQUÊ da passagem fechada ("Desabou"). Valor desconhecido (host de
  // versão futura) cai no "Está trancada" de sempre, sem mostrar o cru.
  const motivo = blockReasonOf(pin)
  // MODO POR SAÍDA: pino trancado (sem a chave) com uma saída que abre por
  // conta própria. `trancada` fica falso (nem todas fecham), mas o motivo e o
  // "Me avise" são do PINO: o host manda o motivo (`blockReasonOf`) e o aviso
  // dispara quando o pino abre (`passageWatchAfter`). O motivo vem junto do
  // nome das saídas trancadas, para o jogador saber QUAL está fechada.
  const pinoFechadoMisturado = modosMisturados && viagem && !trancadaComSegredo && passagem === 'trancada' && chaveDoPino === null
  const saidasFechadas = pinoFechadoMisturado ? juntarRotulos(escolhas.filter((saida) => modoDaSaida(saida) === 'trancada')) : ''
  const podeVigiar = (trancada && chave === null) || pinoFechadoMisturado
  // ESPIAR: vale também com a porta trancada — olhar pela grade não é passar.
  const podeEspiar = viagem && isDaVista(pin.daVista) && onPeek !== undefined
  // A barra que um jogador desta cena pôs: o recorte só a marca para quem está deste lado.
  // A marca é do LADO, não de quem barrou (como o ferrolho da porta): chega a
  // todo jogador desta cena, e qualquer um encostado no pino tira a barra. Por
  // isso o texto não diz "você" — seria falso para quem não barrou.
  const barrada = viagem && pin.barradaDaqui === true
  // Fechada (a chave ou com segredo) já não passa ninguém: barrar não muda nada.
  const podeBarrar = viagem && !pinoTrancado && !trancadaComSegredo && onBarrar !== undefined
  // SÓ IDA: o par é a chegada oculta. No pino de uma saída vem em `semVolta`;
  // numa encruzilhada, por saída (`soIda`). O destino continua sem aparecer.
  const semVolta = viagem && !encruzilhada && pin.semVolta === true
  const saidaSoIda = (saida: PinExitLabel | null): boolean => (saida === null ? semVolta : saida.soIda === true)
  // Por que a passagem fica apagada: a ficha congelada (chegar perto não
  // adiantaria), a bordo sem dirigir (descer antes) ou longe do pino. `null` =
  // nada segura o pedido aqui.
  const semPassar = congelado ? TEXTO_CONGELADO : aBordo ? TEXTO_A_BORDO_VIAGEM : longe ? TEXTO_LONGE : null
  // ESCOLHER FICHAS NO PINO: só com duas ou mais há o que escolher.
  const escolheFichas = travelers.length > 1
  const marcadas = travelers.filter((f) => !deFora.has(f.id)).map((f) => f.id)
  const alternarFicha = (id: string) => {
    setDeFora((antes) => {
      const depois = new Set(antes)
      if (!depois.delete(id)) depois.add(id)
      return depois
    })
  }
  /**
   * UM TOQUE (decisão 5 do mestre, 12/11/2026): o botão da passagem manda o
   * pedido direto — "Passar", "Pedir para passar", "Pedir para subir", a chave,
   * a encruzilhada. A pergunta só abre quando há o que escolher ("Quem passa?",
   * duas fichas ou mais) ou o que avisar (só de ida: "Não dá para voltar").
   * Contra o toque sem querer: no "pede" o mestre ainda decide e o aviso de
   * baixo tem "Desistir"; no livre, a passagem de volta está do outro lado.
   */
  const pedirOuPerguntar = (saida: PinExitLabel | null) => {
    if (saida !== null) setUltimaSaida(saida.id)
    if (escolheFichas || saidaSoIda(saida)) {
      // Cada pergunta começa com o grupo inteiro marcado.
      setDeFora(new Set())
      setConfirming({ saida })
      setFocusTarget(saidaSoIda(saida) ? 'cancel' : 'confirm')
      return
    }
    if (onRequestTravel === undefined) return
    if (saida === null) onRequestTravel()
    else onRequestTravel(saida.id)
  }
  /**
   * Os textos da saída `saida` (`null` = o pino de uma saída). Sem modos
   * misturados, os do pino, como sempre; misturados, os do modo DELA.
   */
  const textosDaSaida = (saida: PinExitLabel | null): TextosDaPassagem => {
    if (saida === null || !modosMisturados) return textos
    const chaveDela = chaveDaSaida(saida)
    if (chaveDela !== null) return textosDaChave(chaveDela, undefined)
    const modo = modoDaSaida(saida)
    return modo === 'trancada' ? TEXTOS_TRANCADA : textosDaPassagem(modo)
  }
  const perguntaDaSaida = (saida: PinExitLabel): string => {
    const chaveDela = modosMisturados ? chaveDaSaida(saida) : chave
    const modo = modosMisturados ? modoDaSaida(saida) : passagem
    if (chaveDela !== null) return `Usar ${chaveDela} e passar por ${saida.rotulo}?`
    if (modo === 'livre' || modo === 'passe') return `Passar por ${saida.rotulo}?`
    // Trancada ao lado de saídas que abrem: o pedido é para o mestre ABRIR esta.
    if (modosMisturados && modo === 'trancada') return `Pedir ao mestre para abrir ${saida.rotulo}?`
    return `Pedir ao mestre para passar por ${saida.rotulo}?`
  }
  const perguntaBase = confirming === null || confirming.saida === null ? textos.pergunta : perguntaDaSaida(confirming.saida)
  // O que o cartão diz enquanto espera: o da saída que foi pedida por último.
  const saidaPedida = escolhas.find((saida) => saida.id === ultimaSaida) ?? null
  const esperando = encruzilhada ? textosDaSaida(saidaPedida).esperando : textos.esperando
  const pergunta = confirming !== null && saidaSoIda(confirming.saida) ? `${perguntaBase} ${AVISO_SO_IDA}` : perguntaBase
  // A linha embaixo do botão (o modo com passe): a do pino, ou a primeira das saídas que tiver.
  const avisoDaPassagem = (encruzilhada ? escolhas.map(textosDaSaida) : [textos]).find((t) => t.aviso !== undefined)?.aviso ?? null

  return (
    <div className="pp-pincard__backdrop">
      <div
        ref={cardRef}
        className={dePapel ? 'pp-pincard pn pn-carta__papel' : foto === null ? 'pp-pincard pp-pincard--compacto' : 'pp-pincard'}
        role="dialog"
        aria-modal="true"
        aria-label={dePapel ? (pin.nome ?? 'Cartão') : (escada ?? nome)}
      >
        {dePapel && <CorpoDoPapel pin={pin} foto={foto} longe={longeParaLer} jeito={pinoNovo?.jeito ?? jeito} />}
        {!dePapel && escada === null && foto !== null && <img className="pp-pincard__image" src={foto} alt={altDaImagem} />}
        {escada === null && foto !== null && onVerAnimacao !== undefined && (
          <button type="button" className="pp-pincard__ver-animacao" onClick={onVerAnimacao}>
            Ver animação
          </button>
        )}
        {!dePapel && <div className="pp-pincard__body">
          <CabecaDoPino pin={pin} />
          <p className="pp-pincard__title">{titulo}</p>
          {/* Escada: só o sentido. O pino dela não tem texto do mestre, e "o
              mestre ainda não escreveu nada" leria como ponto de interesse vazio.
              Pino "só de perto" visto de longe: "Chegue mais perto para ler".
              Passagem sem texto: sem parágrafo, pelo mesmo motivo da escada. */}
          {/* "?" FALAS E PISTAS (P5): só as entradas ditas a ele ou livres, em ordem. */}
          {pin.falasVisiveis !== undefined && pin.falasVisiveis.length > 0 ? (
            <ul className="pp-pincard__falas">
              {pin.falasVisiveis.map((fala) => (
                <li key={fala.id}>
                  <span className="pp-pincard__falas-quem">{fala.quem === undefined ? fala.etiqueta : `${fala.etiqueta} · ${fala.quem}`}</span>
                  <span className="pp-pincard__falas-texto">{fala.texto}</span>
                </li>
              ))}
            </ul>
          ) : (
            (escada !== null || !passagemSemTexto) && (escada !== null || (textoDoCartao !== null && textoDoCartao !== titulo)) && <p className="pp-pincard__text">{escada ?? textoDoCartao}</p>
          )}
        </div>}
        {/* A LOJA (30/12/2026): perto e aberta, entra-se nela. De longe, ou fechada, a lista fica só para ler, com o motivo. */}
        {podeEntrar && <button type="button" className="pp-pincard__travel" onClick={onEntrarNaLoja}>Entrar na loja</button>}
        {mercadorias !== null && !podeEntrar && <PlayerLoja mercadorias={mercadorias} onBuy={comVitrine ? undefined : onBuy} compra={compra} fechada={pin.balcao?.aberta === false} longe={balcao?.longe === true} comLojista={pin.balcao !== undefined} moedas={balcao?.moedas} />}
        {comVitrine && !podeEntrar && <p className="pp-pincard__watch-hint">{pin.balcao?.aberta === false ? 'A loja está fechada agora.' : 'Chegue mais perto para entrar na loja.'}</p>}
        {!comVitrine && pin.balcao !== undefined && balcao !== undefined && <PlayerBalcao aberta={pin.balcao.aberta} {...balcao} />}
        {item !== null && (
          // Pegar não pede confirmação: no modo "pede" o mestre ainda decide, e
          // no livre o item só troca do chão para a mochila — "Dar a…" desfaz.
          <div className="pp-pincard__item">
            <p className="pp-pincard__question">{item.nome}</p>
            {descricaoDoItem !== '' && descricaoDoItem !== descricao && <p className="pp-pincard__text">{descricaoDoItem}</p>}
            {onTakeItem !== undefined && (
              // Longe, apagado com o motivo, como o cartão do item no chão
              // (`PlayerItemCard`): `longe` é a mesma régua do "Pegar" no host.
              <>
                <button type="button" className="pp-pincard__travel" disabled={takeWaiting || longe} onClick={onTakeItem}>
                  {takeWaiting ? 'Pedido enviado ao mestre' : 'Pegar'}
                </button>
                {longe && !takeWaiting && <p className="pp-itemcard__longe">{TEXTO_LONGE_DO_ITEM}</p>}
              </>
            )}
          </div>
        )}
        {alavanca && onPullLever !== undefined && (
          // Sem confirmação, como o "Pegar": puxar de novo desfaz, e a porta
          // que o jogador enxerga mostra na hora o que mudou.
          <button type="button" className="pp-pincard__travel" onClick={onPullLever}>
            Puxar a alavanca
          </button>
        )}
        {examinar && (
          // Sem confirmação, como o "Pescar": a tela do puzzle abre quando o host mandar a vista.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onExaminar}>
              Examinar
            </button>
            {longe && <p className="pp-itemcard__longe">{TEXTO_LONGE_DO_PUZZLE}</p>}
          </>
        )}
        {minigame && pesca === null && tiro === null && fogo === null && bolha === null && alavancaDaPonte === null && !alquimia && cassino === null && !examinar && (
          // Frase, não botão: o convite chega quando o mestre chamar, e um
          // botão aqui prometeria um gesto que o jogador não tem.
          <p className="pp-pincard__locked">{textosDoJogo?.doMestre ?? TEXTOS_DO_JOGO.danca.doMestre}</p>
        )}
        {pedidoDeAjuda !== null && pedidoDeAjuda.fala !== undefined && (
          // O pedido de ajuda do NPC, como fala: quem pede e o que diz.
          <figure className="pp-pincard__fala">
            <blockquote className="pp-pincard__fala-texto">“{pedidoDeAjuda.fala}”</blockquote>
            {pedidoDeAjuda.npc !== undefined && <figcaption className="pp-pincard__pedido-quem">{pedidoDeAjuda.npc}</figcaption>}
          </figure>
        )}
        {fogo !== null && fogo.entrada === 'mestre' && <p className="pp-pincard__locked">{TEXTOS_DO_JOGO.fogo.doMestre}</p>}
        {fogo !== null && fogo.entrada === 'pino' && onApagarFogo === undefined && <p className="pp-pincard__locked">{TEXTO_DO_FOGO_NO_PINO}</p>}
        {fogo !== null && fogo.entrada === 'pino' && onApagarFogo !== undefined && (
          // Sem confirmação, como o "Atirar": o convite que volta pergunta a ferramenta e a dificuldade.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onApagarFogo}>
              Apagar o fogo
            </button>
            {longe ? <p className="pp-itemcard__longe">{TEXTO_LONGE_DO_FOGO}</p> : <p className="pp-pincard__watch-hint">{TEXTO_FOGO_EM_EQUIPE}</p>}
          </>
        )}
        {bolha !== null && bolha.entrada === 'mestre' && <p className="pp-pincard__locked">{TEXTOS_DO_JOGO.bolha.doMestre}</p>}
        {bolha !== null && bolha.entrada === 'pino' && onApagarComBolhas === undefined && <p className="pp-pincard__locked">{TEXTO_DA_BOLHA_NO_PINO}</p>}
        {bolha !== null && bolha.entrada === 'pino' && onApagarComBolhas !== undefined && (
          // Sem confirmação, como o "Apagar o fogo": o convite que volta pergunta a dificuldade.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onApagarComBolhas}>
              Apagar com bolhas
            </button>
            {longe ? <p className="pp-itemcard__longe">{TEXTO_LONGE_DA_BOLHA}</p> : <p className="pp-pincard__watch-hint">{TEXTO_BOLHA_EM_EQUIPE}</p>}
          </>
        )}
        {alavancaDaPonte === 'mestre' && <p className="pp-pincard__locked">{textosDoSelo.doMestre}</p>}
        {alavancaDaPonte === 'pino' && onGirarAlavanca === undefined && <p className="pp-pincard__locked">{`${textosDoSelo.titulo}. ${TEXTO_DA_ALAVANCA_NO_PINO}`}</p>}
        {alavancaDaPonte === 'pino' && onGirarAlavanca !== undefined && (
          // Sem confirmação, como o "Apagar com bolhas": o convite que volta mostra a dificuldade e o tempo.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onGirarAlavanca}>
              Girar a alavanca
            </button>
            {longe ? <p className="pp-itemcard__longe">{TEXTO_LONGE_DA_ALAVANCA}</p> : <p className="pp-pincard__watch-hint">{TEXTO_ALAVANCA_EM_EQUIPE}</p>}
          </>
        )}
        {alquimia && onUsarAMesa === undefined && <p className="pp-pincard__locked">{TEXTO_DA_ALQUIMIA_NO_PINO}</p>}
        {alquimia && onUsarAMesa !== undefined && (
          // Sem confirmação, como o "Pescar": a bancada mostra o que ele carrega, e nada se gasta ao abrir.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onUsarAMesa}>
              Usar a mesa
            </button>
            {longe && <p className="pp-itemcard__longe">{TEXTO_LONGE_DA_ALQUIMIA}</p>}
          </>
        )}
        {cassino !== null && onJogarNoCassino === undefined && <p className="pp-pincard__locked">{TEXTO_DO_CASSINO_NO_PINO}</p>}
        {cassino !== null && onJogarNoCassino !== undefined && (
          // Sem confirmação: abrir a máquina não gasta nada, e a aposta se escolhe nela.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onJogarNoCassino}>
              {cassino.peca === 'balcao' ? 'Ir ao balcão' : 'Jogar'}
            </button>
            {longe && <p className="pp-itemcard__longe">{TEXTO_LONGE_DO_CASSINO}</p>}
          </>
        )}
        {pesca === 'mestre' && <p className="pp-pincard__locked">{TEXTOS_DO_JOGO.pesca.doMestre}</p>}
        {pesca === 'pino' && onPescar === undefined && <p className="pp-pincard__locked">{TEXTO_DA_PESCA_NO_PINO}</p>}
        {pesca === 'pino' && onPescar !== undefined && (
          // Sem confirmação, como o "Pegar": o convite que volta já pergunta a dificuldade.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onPescar}>
              Pescar
            </button>
            {longe && <p className="pp-itemcard__longe">{TEXTO_LONGE_DA_PESCA}</p>}
          </>
        )}
        {tiro === 'mestre' && <p className="pp-pincard__locked">{TEXTOS_DO_JOGO.tiro.doMestre}</p>}
        {tiro === 'pino' && onAtirar === undefined && <p className="pp-pincard__locked">{TEXTO_DO_TIRO_NO_PINO}</p>}
        {tiro === 'pino' && onAtirar !== undefined && (
          // Sem confirmação, como o "Pescar": o convite que volta já pergunta a dificuldade.
          <>
            <button type="button" className="pp-pincard__travel" disabled={longe} onClick={onAtirar}>
              Atirar
            </button>
            {longe && <p className="pp-itemcard__longe">{TEXTO_LONGE_DO_TIRO}</p>}
          </>
        )}
        {semVolta && <span className="pp-pincard__oneway pp-pincard__oneway--card">{ETIQUETA_SO_IDA}</span>}
        {trancada && chave === null && (
          // Muda: "Não dá para passar"; a que aceita tentativas: "Só o mestre
          // pode abrir". Com motivo ("Desabou"), ele vem no lugar do "Está trancada".
          <p className="pp-pincard__locked">
            {motivo === null ? (
              `Está trancada. ${muda ? FECHADA_SEM_PASSAR : SO_O_MESTRE_ABRE}`
            ) : (
              <>
                <strong className="pp-pincard__reason">{PIN_BLOCK_REASON_LABELS[motivo]}.</strong>{' '}
                {muda ? FECHADA_SEM_PASSAR : SO_O_MESTRE_ABRE}
              </>
            )}
          </p>
        )}
        {pinoFechadoMisturado && motivo !== null && (
          // Sem motivo, o "Trancada" no botão da saída já basta.
          <p className="pp-pincard__locked">
            {saidasFechadas}: <strong className="pp-pincard__reason">{PIN_BLOCK_REASON_LABELS[motivo]}.</strong>{' '}
            {pin.mudo === true ? FECHADA_SEM_PASSAR : SO_O_MESTRE_ABRE}
          </p>
        )}
        {podeVigiar && onWatch !== undefined && (
          // Botão de alternar: o rótulo fica o mesmo e o estado mora no
          // `aria-pressed` (e na frase logo abaixo, para quem enxerga).
          <>
            <button
              type="button"
              className="pp-pincard__watch"
              aria-pressed={watching}
              onClick={() => onWatch(!watching)}
            >
              Me avise quando der
            </button>
            {watching && <p className="pp-pincard__watch-hint">Você recebe um aviso quando abrir.</p>}
          </>
        )}
        {naoChegou && <p className="pp-pincard__locked">Dá para ver daqui, mas para passar é preciso chegar até lá.</p>}
        {trancadaComSegredo && <p className="pp-pincard__locked">Trancada com segredo. Acerte a combinação para passar.</p>}
        {fechadura !== undefined && (
          // A chave é o pino, a forma e (nos volantes) as casas: outro cadeado começa zerado.
          <PlayerLockPad key={`${pin.id}|${fechadura.forma}|${fechadura.forma === 'volantes' ? fechadura.casas : ''}`} pinId={pin.id} lock={fechadura} sending={lockPhase === 'sending'} onTry={onTryLock} />
        )}
        {lockPhase !== undefined && lockPhase !== 'sending' && (
          // Fora da fechadura: o "Abriu." fica depois que o snapshot novo tira a fechadura do pino.
          <p className={lockPhase === 'open' ? 'pp-lock__status pp-lock__status--open' : 'pp-lock__status'} role="status">
            {TEXTO_DA_FECHADURA[lockPhase]}
          </p>
        )}
        {!trancada && cabine === 'longe' && (
          <p className="pp-pincard__locked" role="status">
            {chamou ? 'A cabine não está aqui. Você chamou a cabine.' : 'A cabine não está aqui. Não dá para passar agora.'}
          </p>
        )}
        {!trancada && cabine === 'chamada' && <p className="pp-pincard__locked">A cabine foi chamada para cá. Espere ela chegar.</p>}
        {!trancada && cabine === 'ocupada' && <p className="pp-pincard__locked">A cabine está aqui, mas alguém já embarcou. Espere ela voltar.</p>}
        {/* A mesma moldura de estado: diz onde a cabine está, sem convidar toque. */}
        {!trancada && cabine === 'aqui' && <p className="pp-pincard__locked">A cabine está aqui.</p>}
        {podeChamar && (
          <button
            type="button"
            className="pp-pincard__travel"
            onClick={() => {
              if (onChamarCabine === undefined || !onChamarCabine()) return
              setChamou(true)
              // O botão some: o foco não pode cair no nada — vai ao "Fechar".
              closeRef.current?.focus()
            }}
          >
            Chamar a cabine
          </button>
        )}
        {podeEspiar && confirming === null && (
          // Espiar não interrompe o mestre nem troca de cena: sem pergunta antes.
          <button type="button" className="pp-pincard__travel pp-pincard__peek" disabled={peekWaiting} onClick={() => onPeek()}>
            {peekWaiting ? 'Olhando…' : 'Espiar'}
          </button>
        )}
        {barrada && !trancada && !trancadaComSegredo && <p className="pp-pincard__locked">Passagem barrada deste lado.</p>}
        {podePedir && confirming === null && !encruzilhada && (
          <button
            ref={askRef}
            type="button"
            className="pp-pincard__travel"
            disabled={travelWaiting || semPassar !== null}
            onClick={() => pedirOuPerguntar(null)}
          >
            {travelWaiting ? textos.esperando : (semPassar ?? textos.botao)}
          </button>
        )}
        {/* Encruzilhada ou pergunta aberta: o botão não tem onde dizer, então a moldura de estado diz. */}
        {podePedir && semPassar !== null && !travelWaiting && (encruzilhada || confirming !== null) && (
          <p className="pp-pincard__locked">{semPassar}</p>
        )}
        {podePedir && confirming === null && encruzilhada && (
          // Uma saída por botão, na ordem do mestre. Esperando o mestre, todas
          // ficam desligadas: um pedido por vez, como no cartão simples.
          <>
            {/* A mesma moldura de estado do "Está trancada": diz o que aconteceu, sem convidar toque. */}
            {travelWaiting && <p className="pp-pincard__locked">{esperando}</p>}
            <ul className="pp-pincard__exits" aria-label="Saídas">
              {escolhas.map((saida, index) => (
                <li key={saida.id}>
                  <button
                    ref={saida.id === ultimaSaida || (ultimaSaida === null && index === 0) ? askRef : undefined}
                    type="button"
                    className="pp-pincard__travel"
                    // MODO POR SAÍDA: trancada num pino mudo não pede nada — o host recusaria.
                    disabled={travelWaiting || semPassar !== null || saidaMuda(saida)}
                    onClick={() => pedirOuPerguntar(saida)}
                  >
                    {saida.rotulo}
                    {/* Modos misturados: cada botão diz o modo dele, no texto (e para o leitor de tela). */}
                    {modosMisturados && (
                      <>
                        {' '}
                        <span className="pp-pincard__mode">{PIN_PASSAGE_LABELS[modoDaSaida(saida)]}</span>
                      </>
                    )}
                    {saida.soIda === true && (
                      <>
                        {' '}
                        <span className="pp-pincard__oneway">{ETIQUETA_SO_IDA}</span>
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {podePedir && confirming !== null && (
          // A pergunta que sobrou (decisão 5): só com o que escolher ("Quem
          // passa?") ou o que avisar (a passagem só de ida, sem volta).
          <div className="pp-pincard__confirm" role="group" aria-labelledby={`pp-travel-ask-${pin.id}`}>
            <p id={`pp-travel-ask-${pin.id}`} className="pp-pincard__question">
              {pergunta}
            </p>
            {escolheFichas && (
              // Uma caixa por ficha, todas marcadas: é quem passaria sem escolher.
              <fieldset className="pp-pincard__travelers">
                <legend>Quem passa?</legend>
                {travelers.map((ficha) => (
                  <label key={ficha.id} className="pp-pincard__traveler">
                    <input type="checkbox" checked={!deFora.has(ficha.id)} onChange={() => alternarFicha(ficha.id)} />
                    <span>{ficha.name}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <div className="pp-pincard__choices">
              <button
                ref={confirmRef}
                type="button"
                className="pp-pincard__travel"
                // Longe do pino, congelada ou ninguém marcado: o pedido não sai.
                disabled={semPassar !== null || (escolheFichas && marcadas.length === 0)}
                onClick={() => {
                  const saida = confirming.saida
                  if (escolheFichas && marcadas.length === 0) return
                  setConfirming(null)
                  // Sem escolha, o pedido sai com os mesmos argumentos de antes.
                  if (!escolheFichas) {
                    if (saida === null) onRequestTravel()
                    else onRequestTravel(saida.id)
                    return
                  }
                  onRequestTravel(saida?.id, marcadas)
                }}
              >
                {textosDaSaida(confirming.saida).confirmar}
              </button>
              <button
                ref={cancelRef}
                type="button"
                className="pp-pincard__close pp-pincard__close--inline"
                onClick={() => {
                  setConfirming(null)
                  setFocusTarget('ask')
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
        {/* Modo com passe: o que acontece sem ele, embaixo do botão (antes era a pergunta). */}
        {podePedir && semPassar === null && avisoDaPassagem !== null && <p className="pp-pincard__watch-hint">{avisoDaPassagem}</p>}
        {podeBarrar && confirming === null && (
          // Barrar não interrompe o mestre nem troca de cena: vai num toque, sem
          // pergunta. O outro lado só descobre ao tentar passar. Secundário de
          // contorno, na coluna do "Pedir para passar", acima do Fechar.
          <button type="button" className="pp-pincard__barrar" onClick={() => onBarrar(!barrada)}>
            {barrada ? 'Tirar a barra' : 'Barrar a passagem'}
          </button>
        )}
        {dePapel && pinoNovo !== undefined && <PeDoPapel key={pin.id} pin={pin} acoes={pinoNovo} />}
        <button ref={closeRef} type="button" className="pp-pincard__close" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  )
}
