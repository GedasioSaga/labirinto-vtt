/**
 * PINOS PARA O JOGADOR: o pino como ele o recebe, quem pode ler, a pista, a carta e as trancas da cena.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { PinAudiences, PlayerMapView } from './tiposDaVista'
import { type BoxedRing, inAnyRing } from './caixas'
import type { DoorState, MapData, Pin, PinCard, PinExitLabel, Token } from '../../types/map'
import type { AlcancePeloObjeto } from '../obstaculosDeObjeto'
import { blockReasonOf, isPinEscala, isPinIcon, isPinReadDistance, isPlayerSafePinImage, normalizarCorDoPino, passageOf } from '../pins'
import { parseTransicao } from '../../transicoes/catalogo'
import { cenarioParaElas } from '../../regras/pinos/lugarNoPino'
import { exitLabelsOf, exitPassageOf, isArrivalOnly, isExitPassage, unreadExitLabels } from '../pinTravel'
import { isDaVista } from '../espiar'
import { itemOfPin } from '../items'
import { itemDeLonge, itemParaJogador } from '../itemNoMapa'
import { keyForPin } from '../doorKey'
import { alcancaPino } from '../../regras/alcance'
import { publicLockOf } from '../pinLock'
import { lojaParaJogador } from '../loja'
import type { MinigameVisivel } from '../../minigames/tipos'
import { recorteDoMinigame } from '../../minigames/registro'
import { type CabineDeTransporte, cabineNaParada } from '../cabine'
import { clampClueText, CLUE_TITLE_ONLY_IMAGE, clueTitleFrom } from '../clues'
import { fichaDoLadoAlcanca, type LadoDaPorta } from '../ferrolho'

/**
 * O pino chega a este jogador pela lista de quem vê? Sem lista, sim. Sem
 * jogador (a tela da mesa, vista por todos), só o pino sem lista chega.
 */
export function pinReachesPlayer(audiences: PinAudiences | undefined, pinId: string, playerId: string | undefined): boolean {
  const chosen = audiences?.get(pinId)
  return chosen === undefined || (playerId !== undefined && chosen.has(playerId))
}

/**
 * Folga de meia casa no alcance de "ler a N casas": a ficha na casa vizinha em
 * DIAGONAL (√2 ≈ 1,41 casa do pino) lê a 1 casa; a duas casas em linha reta, não.
 */
const PIN_READ_SLACK_CELLS = 0.5

/** Uma ficha do jogador com o anel de visão DELA (da autoridade, não o enviado). */
export interface PinReader {
  readonly x: number
  readonly y: number
  /** O piso da ficha: o alcance pelo objeto só conta objeto do mesmo piso. */
  readonly piso?: number
  readonly sight: readonly BoxedRing[]
}

/**
 * O jogador pode ler este pino agora? Pino sem `lerDePerto` (inclusive valor
 * fora da forma) lê de onde vier, como sempre. Com ele, precisa de UMA ficha
 * própria que esteja a até N casas do pino E o enxergue agora pelo próprio
 * anel (fora de zona oculta) — explorado não basta
 * (o "Revelar planta" marca tudo) e parede no meio não deixa ler. Grade
 * inválida nunca libera: na dúvida, o texto fica no host.
 *
 * ALCANCE PELO OBJETO (caça de 12/11/2026, J9, nota do escritor B): o pino no
 * meio de um objeto grande que barra a passagem (a torre) se lê de quem encosta
 * no objeto, com a mesma régua de N casas medida até o contorno dele.
 * `pelosObjetos` lê os MESMOS objetos que o recorte entrega: objeto escondido
 * do jogador não conta. Enxergar o pino pelo anel continua obrigatório.
 */
export function canReadPin(
  pin: Pin,
  readers: readonly PinReader[],
  grid: number,
  pelosObjetos?: AlcancePeloObjeto,
): boolean {
  if (!isPinReadDistance(pin.lerDePerto)) return true
  if (!Number.isFinite(grid) || grid <= 0) return false
  const point = { x: pin.x, y: pin.y }
  const reach = (pin.lerDePerto + PIN_READ_SLACK_CELLS) * grid
  const perto = (r: PinReader): boolean => Math.hypot(r.x - pin.x, r.y - pin.y) <= reach || (pelosObjetos !== undefined && pelosObjetos(r, point, reach))
  // A MESMA ficha: perto E enxergando pelo anel dela. Com o anel somado de
  // todas, a ficha colada atrás da parede "leria" pelo olho do cão a 5 casas.
  // O pincel da zona não conta: ele mostra a casa, não põe o olho da ficha lá.
  return readers.some((r) => perto(r) && inAnyRing(r.sight, point))
}

/**
 * O pino como o jogador pode recebê-lo. Sai SEMPRE numa cópia:
 * - `image` só em data URL (`isPlayerSafePinImage`) — nunca um caminho do
 *   disco do mestre;
 * - `destino` (pino de viagem) NUNCA: o id da cena de destino e o do pino par
 *   diriam ao jogador que a outra cena existe, antes de o mestre deixar passar.
 * - `passagem` VAI, de propósito: o cartão do jogador precisa saber se oferece
 *   "Passar", "Pedir para passar" ou "Está trancada". O modo diz como a porta
 *   se comporta, não para onde ela leva. O `mudo` do trancado vai pelo mesmo
 *   motivo (oferecer ou não "Pedir ao mestre").
 * - `motivo` VAI só com a passagem trancada (`blockReasonOf`): "Desabou" diz
 *   o que a porta é agora, e nada da outra cena.
 * - `semVolta` (pino de uma saída) e `escolhas[].soIda` (encruzilhada) VÃO
 *   só quando o host marcou a saída em `oneWay`: dizem que não há volta por
 *   ali, nunca para onde se vai.
 * - `escolhas[].passagem` (MODO POR SAÍDA) VAI só quando o modo da saída
 *   difere do pino: diz se aquela porta abre, pede ou está trancada — nada
 *   da outra cena. `mudo` vai também quando alguma saída é trancada.
 * - `abreCom` NUNCA (CHAVE ABRE PORTA): o jogador não descobre que pinos uma
 *   chave abre. Em troca, `chave` — o nome do item que ELE já carrega — sai só
 *   no pino trancado que uma ficha dele, encostada, abre (`ownTokens`: as
 *   fichas dele, com a mochila do mapa do mestre).
 * - `presoA` NUNCA: o id da ficha que o pino acompanha é do mestre. O jogador
 *   vê o pino andar (x/y já chegam no lugar novo), não a ligação.
 * - `portaLigada` (alavanca) NUNCA: a porta ligada pode estar em outra sala,
 *   atrás da névoa, e o id dela diria que ela existe. O jogador recebe o tipo
 *   `alavanca` (o cartão oferece "Puxar") e vê a porta mexer só se ela estiver
 *   no recorte dele.
 * - `minigame` NUNCA, nem a `portaLigada` dele: o tipo `minigame` vai (o
 *   cartão avisa que há um desafio), mas NPC, fala, lago, música, prêmio e
 *   consequência são do mestre — chegam só no convite, aos jogadores chamados.
 *   Em troca vai `minigameVisivel`, montado AQUI: só o jogo e como ele começa
 *   (o cartão oferece "Pescar" ou avisa que o mestre chama) e, só no fogo,
 *   quem pede ajuda e a fala do pedido (o cartão a mostra).
 * - `soMarco` quando `known` é falso: o pino só chegou por ser marco, e a
 *   passagem por ele não vale daqui.
 * - `nome` (o "Nome do local", título do painel da revelação) VAI só junto
 *   com a descrição: pino longe chega sem texto e, portanto, sem nome.
 * - `passe` (o item e as fichas que abrem a catraca) NUNCA: diria o que abre
 *   a passagem e quem já pode passar. Quem confere é o host, na ficha do
 *   mapa do mestre (`net/hostSession.ts`).
 * - `semHaste` ("só o círculo") VAI, e só `true`: é a forma do pino, e o
 *   jogador desenha e toca o pino com o mesmo renderer e o mesmo `findPinAt`
 *   do mestre. Não diz nada da cena.
 * - `cor` e `escala` (fatia 14) VÃO, só hex válido e só escala na faixa: o
 *   mesmo motivo do `semHaste`.
 */
export function pinForPlayer(
  pin: Pin,
  ownTokens: readonly Token[],
  grid: number,
  readable: boolean,
  known: boolean,
  oneWay?: ReadonlySet<string>,
  pelosObjetos?: AlcancePeloObjeto,
): Pin {
  // LISTA DO QUE VAI, e não "copia tudo e apaga o que não pode": campo que o
  // arquivo trouxer e o app não conhece (versão futura, edição à mão) não
  // chega ao jogador por descuido (revisão de segurança, 22/09). `destino`,
  // `rotulo` e `saidas` ficam de fora — o destino de cada saída diria que a
  // outra cena existe —, e `passe` também (a lista de quem tem passe).
  // `marco` e `lerDePerto` também: são regra do host.
  // `nome` vai pela mesma porta da descrição (`readable`): o jogador lê o
  // título do local só quando lê o texto (teste em `fogFilter.pinoNome.test.ts`).
  // `colecao` também: a frase inteira é do mestre; o jogador recebe o
  // progresso DELE pela mensagem `colecoes` do host.
  // Pino "só de perto" com a ficha longe sai vazio e marcado `longe`.
  const forPlayer: Pin = {
    id: pin.id,
    x: pin.x,
    y: pin.y,
    kind: pin.kind,
    description: readable ? pin.description : '',
    image: readable && isPlayerSafePinImage(pin.image) ? pin.image : null,
  }
  // Só texto não vazio atravessa: valor torto de arquivo editado à mão fica no host.
  if (readable && typeof pin.nome === 'string' && pin.nome.trim() !== '') forPlayer.nome = pin.nome
  if (!readable) forPlayer.longe = true
  if (!known) forPlayer.soMarco = true
  // Ícone: o cartão e o mapa do jogador desenham o símbolo, então ele vai —
  // mas só um dos nomes conhecidos (texto livre de arquivo editado à mão não
  // atravessa) e nunca no pino de viagem, que desenha a passagem.
  if (pin.kind !== 'viagem' && isPinIcon(pin.icon)) forPlayer.icon = pin.icon
  // Só o círculo: o mapa do jogador tira a haste igual ao do mestre. Só `true`
  // atravessa — valor torto de arquivo editado à mão fica no host.
  if (pin.semHaste === true) forPlayer.semHaste = true
  // Cor e tamanho (fatia 14): forma do pino, como o "só o círculo". Só valor
  // válido atravessa; o renderer do jogador ainda limita o que chega.
  const cor = normalizarCorDoPino(pin.cor)
  if (cor !== undefined) forPlayer.cor = cor
  if (isPinEscala(pin.escala) && pin.escala !== 1) forPlayer.escala = pin.escala
  // O giro do selo do desafio (21/11/2026): forma, como a escala. Só número finito e só no selo.
  if (pin.kind === 'minigame' && typeof pin.anguloDoSelo === 'number' && Number.isFinite(pin.anguloDoSelo) && pin.anguloDoSelo !== 0) forPlayer.anguloDoSelo = pin.anguloDoSelo
  if (pin.locked !== undefined) forPlayer.locked = pin.locked
  if (pin.hidden !== undefined) forPlayer.hidden = pin.hidden
  if (pin.secret !== undefined) forPlayer.secret = pin.secret
  if (pin.passagem !== undefined) forPlayer.passagem = pin.passagem
  // CAMADA: só o id, como na ficha (`tokenForPlayer`).
  if (pin.camada !== undefined) forPlayer.camada = pin.camada
  // TRANSIÇÃO ESPECIAL: só do pino de viagem e só com id na forma certa (a do
  // pacote de animações também passa). Diz qual animação toca, nada da outra cena.
  if (pin.kind === 'viagem') {
    const transicao = parseTransicao(pin.transicao)
    if (transicao !== undefined) forPlayer.transicao = transicao
  }
  // ANIMAÇÃO DO CENÁRIO: só do pino "!" (ou do pino novo) que o jogador lê e cuja imagem foi junto
  // (longe ou com imagem barrada, não há o que animar). A de lugar toca também sem imagem, e vai com
  // o nome da animação já resolvido: a intenção do pino é do mestre.
  if (readable && (pin.kind === 'exclamacao' || pin.estilo !== undefined)) {
    const cenario = cenarioParaElas(pin)
    if (cenario !== undefined && (forPlayer.image !== null || cenario.lugar !== undefined)) forPlayer.cenario = cenario
  }
  // Escada: o id da ESCADA desta cena, que o jogador já recebe — é por ele que
  // o toque na escada acha o pino. Só chega aqui pino de escada que saiu.
  if (pin.escadaId !== undefined) forPlayer.escadaId = pin.escadaId
  // O objeto em que o desafio está: o selo só sai com ele (`objetoChega`), e é por ele que a tela mede o alcance pela beira.
  if (pin.objetoId !== undefined) forPlayer.objetoId = pin.objetoId
  // O topo do desenho dele: o selo dela fica acima do objeto, como o do mestre. Sai do objeto que ela já recebe.
  if (pin.kind === 'minigame' && typeof pin.topoDoObjeto === 'number' && Number.isFinite(pin.topoDoObjeto)) forPlayer.topoDoObjeto = pin.topoDoObjeto
  // Pino trancado MUDO: a marca vai, para o cartão não oferecer "Pedir ao
  // mestre" que o host recusaria. Em qualquer outro modo ela não diz nada e
  // fica de fora (sobra de quando o pino era trancado).
  // MODO POR SAÍDA: a saída trancada numa encruzilhada que não é trancada
  // também precisa da marca — o cartão desliga só o botão dela.
  const escolhas = exitLabelsOf(pin)
  const encruzilhada = escolhas.length > 1
  const algumaSaidaTrancada = encruzilhada && escolhas.some((saida) => exitPassageOf(pin, saida.id) === 'trancada')
  if (pin.mudo === true && (passageOf(pin) === 'trancada' || algumaSaidaTrancada)) forPlayer.mudo = true
  // MOTIVO DO BLOQUEIO: só do pino de viagem trancado, e só um valor da lista.
  // Motivo guardado num pino reaberto é plano do mestre para depois — não sai.
  const motivo = blockReasonOf(pin)
  if (motivo !== null) forPlayer.motivo = motivo
  // ESPIAR: "Dá vista" vai, como `passagem` — o cartão precisa oferecer
  // "Espiar", e o número de casas não diz nada do outro lado. Só do pino de
  // viagem e só na forma certa: pino "!" com o campo vindo do disco não espia.
  if (pin.kind === 'viagem' && isDaVista(pin.daVista)) forPlayer.daVista = pin.daVista
  // ENCRUZILHADA: o jogador recebe `escolhas`, montado AQUI (nunca copiado do
  // mestre): por saída, só o id e o rótulo. Pino de uma saída não ganha o
  // campo: o cartão dele é o de sempre, e o recorte também. Placa "só de
  // perto" com a ficha longe: o rótulo é texto da placa e não sai — cada saída
  // vai só com o id e "Saída N", e o jogador ainda consegue pedir a passagem.
  // SÓ IDA: um booleano por saída, e só com o que o HOST mandou marcar
  // (`oneWay`, de `oneWayExitsOf`). `semVolta` gravado no pino do mestre
  // (arquivo editado à mão) não é lido: o recorte é lista do que vai.
  // MODO POR SAÍDA: o modo vai por saída só quando difere do pino — o
  // pacote da encruzilhada de um modo só fica o de sempre. O modo diz se a
  // porta abre, nunca para onde ela leva; vai também de longe da placa, como
  // o `passagem` do pino.
  const soIda = (exitId: string): boolean => oneWay !== undefined && oneWay.has(exitId)
  const modoDoPino = passageOf(pin)
  if (encruzilhada) {
    const visiveis = readable ? escolhas : unreadExitLabels(escolhas)
    forPlayer.escolhas = visiveis.map((saida) => {
      const paraJogador: PinExitLabel = soIda(saida.id) ? { ...saida, soIda: true } : saida
      const modo = exitPassageOf(pin, saida.id)
      return modo !== modoDoPino && isExitPassage(modo) ? { ...paraJogador, passagem: modo } : paraJogador
    })
  }
  if (escolhas.length === 1 && soIda(escolhas[0].id)) forPlayer.semVolta = true
  // ITEM PEGÁVEL: o cartão precisa do nome e de saber se pede ao mestre; o
  // pino de item (entrega 5), também da imagem (referência de mídia, nunca
  // embutida), da descrição, da categoria e da quantidade. Cópia limpa
  // (`itemOfPin`) e pela lista do que vai (`itemParaJogador`): o id do acervo
  // e o preço ficam no host.
  const item = itemOfPin(pin)
  // "Só de perto" com a ficha longe: o item vai sem nome, texto nem imagem, como o resto do pino.
  if (item !== null) forPlayer.item = readable ? itemParaJogador(item) : itemDeLonge(item)
  // ALCANCE PELO OBJETO (J9): a ficha que encosta no objeto grande alcança a
  // passagem trancada no meio dele, como no host. `pelosObjetos` lê só os
  // objetos que este recorte entrega (o escondido dele não conta).
  const key = keyForPin(pin, ownTokens.filter((t) => alcancaPino(t, pin, grid, pelosObjetos)))
  if (key !== null) forPlayer.chave = key.item.nome
  // FECHADURA COM SEGREDO: `segredo` (resposta e porta ligada) nunca vai. O
  // jogador recebe `segredoPublico`, montado AQUI a partir do segredo — só a forma e
  // (nos volantes) as casas, e só enquanto ela está fechada. Um `segredoPublico` que viesse no
  // mapa do mestre não é copiado.
  const segredoPublico = publicLockOf(pin)
  if (segredoPublico !== null) forPlayer.segredoPublico = segredoPublico
  // LOJA COM PREÇOS: cada mercadoria sai pela lista do que vai (id, nome,
  // preço, estoque) — campo que o mestre guardar no item não viaja. Pino que
  // não passou pela névoa, zona oculta ou "Quem vê" nem chega aqui. Pino "só
  // de perto" com a ficha longe sai vazio: a banca também não vai.
  const loja = readable ? lojaParaJogador(pin) : null
  if (loja !== null) forPlayer.loja = loja
  // MINIGAME: do desafio sai só o jogo e como ele começa, montados aqui — um
  // `minigameVisivel` gravado no mapa do mestre não é copiado.
  if (pin.kind === 'minigame') forPlayer.minigameVisivel = minigameVisivelDe(pin, readable)
  return forPlayer
}

/**
 * O jogo e a entrada do pino de minigame, pela lista do que vai. Pino sem
 * desafio gravado joga a dança (como o host e o disco já fazem), e a dança
 * sempre começa pelo mestre. Valor torto (mapa montado sem passar pelo disco)
 * cai na dança e no mestre: o cartão nunca oferece começar sozinho por engano.
 */
function minigameVisivelDe(pin: Pin, readable: boolean): MinigameVisivel {
  // O recorte de cada jogo mora no registro (`minigames/registro.ts`): o fogo
  // começa sozinho no selo e leva o pedido de ajuda; a bolha leva a fala e só
  // começa sozinha quando o mestre deixou; selo "só de perto" visto de longe
  // não leva a fala, como não leva a descrição.
  return recorteDoMinigame(pin.minigame, readable)
}

/**
 * CABINE DE TRANSPORTE — a parada diz ao jogador se a cabine está nela.
 * Recebe os pinos que o recorte JÁ mandou (`filterMapForPlayer`): parada que a
 * névoa, a zona oculta, o "Quem vê" ou o segredo esconderam não está na lista,
 * e não ganha nada. Do que a cabine é, sai só `cabine` (`aqui`, `ocupada`,
 * `chamada`, `longe`) — nunca o id, o nome, as outras paradas, onde ela está
 * (a cena de lá diria que a outra cena existe), quem chamou nem quem está
 * dentro. `sceneId` é a cena do jogador na aventura (`null` no mapa solto, que
 * não tem cabine). `ocupadas`: as cabines em que OUTRO jogador embarcou.
 */
export function comCabineParaJogador(
  pins: readonly Pin[],
  sceneId: string | null,
  cabines: readonly CabineDeTransporte[] | undefined,
  ocupadas: ReadonlySet<string> = new Set(),
): Pin[] {
  if (cabines === undefined || cabines.length === 0 || sceneId === null) return [...pins]
  return pins.map((pin) => {
    if (pin.kind !== 'viagem') return pin
    const cabine = cabineNaParada(cabines, sceneId, pin.id, ocupadas)
    return cabine === null ? pin : { ...pin, cabine }
  })
}

/**
 * MINHAS PISTAS — o que do cartão vai para o caderno do jogador: título, texto
 * e foto. LISTA DO QUE VAI, como `pinForPlayer`: nada de posição (a pista
 * sobrevive a sair da sala, e a posição diria onde o pino está depois que a
 * névoa o esconde), nada de id do pino, de cena ou de destino.
 */
export interface PlayerClueContent {
  title: string
  text: string
  image: string | null
}

/**
 * A pista de um pino. Passa SEMPRE por `pinForPlayer` antes, mesmo que quem
 * chama já tenha o recorte: foto em caminho de disco vira `null` aqui também.
 * Cartão sem texto nem foto não é pista (`null`).
 *
 * Quem chama responde por o jogador PODER ver o pino agora: o host só aceita
 * pino que saiu no último recorte da cena onde o jogador está.
 */
export function pinClueForPlayer(pin: Pin): PlayerClueContent | null {
  // A pista não leva chave: sem fichas, `pinForPlayer` não calcula o `chave`.
  const safe = pinForPlayer(pin, [], 0, true, true)
  const text = clampClueText(safe.description.trim())
  if (text === '' && safe.image === null) return null
  return { title: clueTitleFrom(text, CLUE_TITLE_ONLY_IMAGE), text, image: safe.image }
}

/**
 * A pista de um texto de Sala. `title` é o nome da Sala COMO O JOGADOR O VÊ
 * (vazio quando oculto; aí a primeira linha do texto nomeia a pista). A nota
 * do mestre nunca passa por aqui: quem chama lê a Sala do recorte.
 */
export function roomClueForPlayer(title: string, text: string): PlayerClueContent | null {
  const clamped = clampClueText(text.trim())
  if (clamped === '') return null
  return { title: clueTitleFrom(title, clueTitleFrom(clamped, CLUE_TITLE_ONLY_IMAGE)), text: clamped, image: null }
}

/**
 * TRANCAS DO JOGADOR numa cena, como a sessão do host as guarda: o lado de
 * cada ferrolho (por id da parede com porta) e os pinos de viagem barrados.
 * Nome de quem trancou não entra aqui: nunca vai a jogador nenhum.
 */
export interface TrancasDaCena {
  ferrolhos: ReadonlyMap<string, LadoDaPorta>
  pinosBarrados: ReadonlySet<string>
}

/**
 * Põe no RECORTE a marca das trancas que ESTE jogador pode saber, depois do
 * `filterMapForPlayer` (e depois de o host lembrar as portas: a marca não
 * entra na memória de portas vistas).
 *
 * - Porta: `ferrolhoDoMeuLado` só se a porta está na visão AGORA, fechada, e
 *   uma ficha dele (do recorte: camada oculta e ficha escondida já saíram)
 *   ALCANÇA a porta do lado do ferrolho — o mesmo critério com que o host
 *   aceita tirá-lo ou abrir. A porta trancada pelo mestre não se distingue
 *   aqui: o recorte nunca traz cadeado (`withoutLock`: a trancada sai fechada
 *   e destrancada). Quem a filtra é o host, que não põe em `trancas` o
 *   ferrolho de porta trancada (`ferrolhoAtivo`, em `net/hostSession.ts`).
 *   Do outro lado a porta sai como sempre — a tentativa de abrir é que conta
 *   a ele que está trancada.
 * - Pino: `barradaDaqui` em pino que já saiu no recorte, e como a porta: o
 *   pino na visão AGORA (`visiblePinIds`) leva a barra de agora; o que saiu só
 *   por explorado (névoa) leva a barra LEMBRADA (`barrasLembradas`, a última
 *   vista por este jogador). Ao vivo na névoa, a marca surgindo ou sumindo
 *   contava a quem está longe que alguém barrou ou chegou por ali. A barra é
 *   desta cena; quem está na cena do outro lado recebe outro mapa e nunca a vê.
 *
 * Sem nenhuma marca a pôr, devolve o MESMO `view.map`.
 */
export function marcarTrancasParaJogador(
  view: PlayerMapView,
  ownTokenIds: ReadonlySet<string>,
  trancas: TrancasDaCena,
  barrasLembradas: ReadonlySet<string>,
): MapData {
  const map = view.map
  if (trancas.ferrolhos.size === 0 && trancas.pinosBarrados.size === 0 && barrasLembradas.size === 0) return map
  const visiveis = new Set(view.visibleDoorIds)
  const fichas = map.tokens.filter((t) => ownTokenIds.has(t.id))
  let mudouParede = false
  const walls = map.walls.map((wall) => {
    const lado = trancas.ferrolhos.get(wall.id)
    const door = wall.door
    if (lado === undefined || door === null || door.open || !visiveis.has(wall.id)) return wall
    // O mesmo critério do host (`fichaDoLadoAlcanca`): só ficha que ALCANÇA a porta conta.
    if (!fichaDoLadoAlcanca(fichas, wall, lado, map.grid)) return wall
    mudouParede = true
    const marcada: DoorState = { ...door, ferrolhoDoMeuLado: true }
    return { ...wall, door: marcada }
  })
  let mudouPino = false
  const pinosAVista = new Set(view.visiblePinIds)
  const pins = map.pins.map((pin) => {
    const barrado = pinosAVista.has(pin.id) ? trancas.pinosBarrados.has(pin.id) : barrasLembradas.has(pin.id)
    if (!barrado) return pin
    mudouPino = true
    const marcado: Pin = { ...pin, barradaDaqui: true }
    return marcado
  })
  if (!mudouParede && !mudouPino) return map
  return { ...map, walls: mudouParede ? walls : map.walls, pins: mudouPino ? pins : map.pins }
}

/**
 * "MOSTRAR AGORA A…": o cartão que o mestre abre na tela de um jogador. É o
 * recorte do cartão, não do mapa: vai o texto INTEIRO e a imagem mesmo com o
 * pino na névoa ou "só de perto" e a ficha longe — mostrar é o mestre
 * entregando a pista de propósito. Por isso mesmo não vai a POSIÇÃO: o pino
 * pode estar numa sala que o jogador nunca viu, e o cartão não diz onde.
 *
 * O pino OCULTO PARA JOGADORES sai também: é a carta escondida na gaveta que
 * o mestre entrega a quem revistou ("Entregar pista…"). Quem decide é sempre
 * o mestre — jogador nenhum consegue pedir um cartão por id.
 *
 * `null` (nada sai):
 * - pino de viagem (e a chegada oculta): o cartão de passagem é do mapa, e
 *   mostrá-lo longe ofereceria passar por onde o jogador não está;
 * - alavanca: o cartão dela é o botão de puxar, que só vale de perto.
 * - minigame: quem chama para o desafio é o mestre, pelo convite.
 *
 * LISTA DO QUE VAI, como em `pinForPlayer`: campo desconhecido não atravessa —
 * nem item, loja, fechadura ou coleção. O nome do local também não: o cartão
 * mostrado não abre a revelação, e o `PinCard` não tem onde levá-lo.
 */
export function pinCardForPlayer(pin: Pin): PinCard | null {
  if (isArrivalOnly(pin)) return null
  if (pin.kind !== 'exclamacao' && pin.kind !== 'interrogacao') return null
  const card: PinCard = {
    id: pin.id,
    kind: pin.kind,
    description: pin.description,
    image: isPlayerSafePinImage(pin.image) ? pin.image : null,
  }
  if (isPinIcon(pin.icon)) card.icon = pin.icon
  return card
}
