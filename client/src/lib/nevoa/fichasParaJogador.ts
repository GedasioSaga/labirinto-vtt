/**
 * FICHAS PARA O JOGADOR: a ficha como ele a recebe (companheiro, sombra de outro jogador, o que é cortado), as fichas que ele pode pegar e as ondas dos olhos cegos.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { CompanionMarks } from './tiposDaVista'
import type { Light, MapData, Prop, RegionPoint, Token, TokenAboard, TokenCompanion, TokenContract, TokenHealth, WatchAlert } from '../../types/map'
import type { PastilhasDoToken } from '../condicoes/pastilhas'
import { tokenAsSeenByPlayer } from '../tokenPublicName'
import { isTokenPhotoData } from '../tokenPhoto'
import { parseHexColor } from '../tokenColor'
import { tokenConditionsOf } from '../tokenConditions'
import { condicoesPropriasOf } from '../condicoesProprias'
import { condicaoParaOJogador } from '../condicoes/paraOJogador'
import { readCarriedItems } from '../items'
import { semAsPecasDoEfeito } from '../leituraDoItem'
import { readMoedas } from '../troca'
import { estaCongelada } from '../../regras/congelado'
import { ehPiso } from '../pisos'
import { FALA_MAX_LETRAS } from '../npcPatrol'
import { lerAura } from '../auras'
import { ehImagemDaMesa } from '../midia'
import { vagaComoElaLe } from '../../regras/vagaComoElaLe'
import { leONomeDe, type LeitorDoPreludio } from '../../regras/reveladoNoPino'
import { fichasNaCamadaDoJogador } from './escondidoDosJogadores'
import { movimentoParaOJogador } from '../../regras/movimento/rotulo'
import { mobiliaParaJogador } from '../mobilia'
import type { MolduraNaTela, SegundaBarraNaTela } from '../../types/mapa/visualDasFichas'

/**
 * Por id de ficha, a marca do jogador dono dela — só fichas de OUTROS
 * jogadores. Ficha que o próprio jogador também tem não entra: ela é dele.
 */
export function companionsByToken(ownership: Record<string, string[]>, playerId: string, owned: ReadonlySet<string>, marks: CompanionMarks | undefined): Map<string, TokenCompanion> {
  const byToken = new Map<string, TokenCompanion>()
  if (marks === undefined) return byToken
  for (const [ownerId, tokenIds] of Object.entries(ownership)) {
    if (ownerId === playerId) continue
    const mark = marks.get(ownerId)
    if (mark === undefined) continue
    for (const id of tokenIds) {
      if (!owned.has(id) && !byToken.has(id)) byToken.set(id, { name: mark.name, color: mark.color })
    }
  }
  return byToken
}

/**
 * VULTO NO ESCURO: além desta fração do raio de visão de quem olha, a ficha de
 * outro jogador fora de toda luz chega sem rótulo. Metade do raio: perto o
 * bastante para ler o rosto, longe o bastante para o rótulo não entregar o
 * disfarce do outro lado da sala (a 700 px, na rodada 10).
 */
const SHADOW_DISTANCE_FRACTION = 0.5

/**
 * Quais fichas este jogador recebe como VULTO: as de OUTRO jogador (NPC não
 * muda; a própria nunca) mais longe que `SHADOW_DISTANCE_FRACTION` do raio de
 * TODA ficha dele e fora do raio de toda luz que ele recebe.
 * `otherPlayerTokenIds` já vem sem as fichas dele; `radiusOf` é o raio de
 * cada ficha dele (RAIO POR FICHA, ver `filterMapForGroup`). `litBy` diz se a
 * luz alcança o ponto de verdade (Luz L2): a parede entre a luz e a ficha
 * conta, senão a tocha do outro lado da cerca devolvia o rótulo de quem está
 * no escuro — à noite, com o raio curto, é um canal aberto.
 */
export function shadowOfOtherPlayer(
  otherPlayerTokenIds: ReadonlySet<string>,
  ownTokens: readonly Token[],
  lights: readonly Light[],
  radiusOf: (token: Token) => number,
  litBy: (light: Light, at: RegionPoint) => boolean,
): (token: Token) => boolean {
  return (token) => {
    if (!otherPlayerTokenIds.has(token.id)) return false
    if (ownTokens.some((own) => Math.hypot(own.x - token.x, own.y - token.y) <= radiusOf(own) * SHADOW_DISTANCE_FRACTION)) return false
    const at = { x: token.x, y: token.y }
    return !lights.some((l) => Math.hypot(l.x - token.x, l.y - token.y) <= l.radius && litBy(l, at))
  }
}

/** O vulto: a peça no lugar, sem nome, sem cor (cinza da mesa), sem foto (a da forma inclusive), sem aura, sem moldura e sem altura. */
export function asShadow(token: Token): Token {
  const { aura: _aura, fotoDaForma: _fotoDaForma, molduraNaTela: _moldura, movimento: _movimento, naPonte: _naPonte, corpo: _corpo, ...semAparencia } = token
  return { ...semAparencia, name: '', color: null, image: null, imageData: null }
}

/** De um objeto guardado na ficha, o que o desenho sabe pintar e as medidas. */
const soODesenho = (objeto: Prop): Prop => ({ id: '', src: '', x: 0, y: 0, width: objeto.width, height: objeto.height, linkedMapPath: null, ...mobiliaParaJogador(objeto) })

/** O que o recorte já decidiu sobre UMA ficha antes de montá-la (`tokenForPlayer`). */
interface TokenCut {
  /** O objeto no gancho do guindaste aparece a quem joga (`cargaVistaPorTodos`); ausente = não. */
  cargaAVista?: boolean
  /** A ficha é de quem recebe o recorte (própria ou emprestada): a mochila vai. */
  isOwner: boolean
  /** O dono lê o nome de trabalho; o resto — a emprestada inclusive — lê o "Nome para os jogadores". */
  readsRealName: boolean
  /** PRELÚDIO: o que ela pode ler; ausente = nada além do revelado a todos. */
  preludio?: LeitorDoPreludio
  /** A marca do guarda que ESTE recorte decidiu; `null` = nenhuma. */
  alert: WatchAlert | null
  /** AJUDANTE CONTRATADO: o acordo da SESSÃO, só na emprestada que vai a quem a segura. */
  contract: TokenContract | undefined
  /**
   * NPC EMPRESTADO: a ficha de NPC na posse de quem recebe, sem acordo — a tela dele não oferece nome nem foto.
   * A peça NPC que o host conta como ficha do jogador (`PlayerOnlyView.fichasDoPersonagem`) não é emprestada.
   */
  lentNpc: boolean
  /** MARCA DE COMPANHEIRO que ESTE recorte decidiu (`companionsByToken`); `undefined` = nenhuma. */
  companion: TokenCompanion | undefined
  /** VEÍCULO: a ficha do DONO está a bordo (e se é a motorista); `undefined` = a pé, ou ficha de outro. */
  aBordo?: TokenAboard
  /** VEÍCULO: a ficha é um veículo em que o jogador deste recorte pode subir. */
  embarcavel?: boolean
  /** PUZZLE DO BARCO: as casas que o barco dirigido por esta ficha soma (`passoDoVeiculo`); só a do DONO. */
  passoDoBarco?: number
  /** MAPA DE CONTINENTE: a cor do pino que ESTE recorte decidiu (`pinoOf`); `undefined` = ficha de sempre. */
  pino?: string
  /** BARRA DE VIDA: a proporção que ESTE recorte decidiu (`barraVistaPeloJogador`); `undefined` = sem barra. */
  health?: TokenHealth
  /** SEGUNDA BARRA que ESTE recorte decidiu (`segundaVistaPeloJogador`); `undefined` = só a vida. */
  segundaBarra?: SegundaBarraNaTela
  /** MOLDURA já resolvida (`lib/molduras.ts`); `undefined` = o aro liso. */
  moldura?: MolduraNaTela
  /** MUDAR FICHA: a imagem da forma que o host achou na ficha de personagem ligada (`formas`); `undefined` = a foto de sempre. */
  fotoDaForma?: string
  /** CONDIÇÕES NA FICHA (E4a): as pastilhas que a ficha de personagem ligada acende (`pastilhas`); `undefined` = as do próprio token. */
  pastilhas?: PastilhasDoToken
  /** O guarda fala por causa de uma ficha que ESTE recorte não entrega: vai calado (o balão contaria que há alguém ali). */
  calada?: boolean
}

/**
 * A ficha como o jogador pode recebê-la. Quem decide SE ela vai é o filtro de
 * `filterMapForGroup`; aqui se decide O QUE vai, e sai SEMPRE numa cópia.
 *
 * LISTA DO QUE VAI, no molde de `lightForPlayer`, e não "copia tudo e apaga o
 * que não pode": campo que o arquivo trouxer e o recorte não conhece (versão
 * futura, edição à mão, a agenda de um NPC) fica na máquina do mestre por
 * padrão. Campo novo na ficha só chega ao jogador entrando aqui.
 * - `name`: quem lê o real, o real; os outros, o "Nome para os jogadores"
 *   (`tokenAsSeenByPlayer`). `publicName` em si nunca vai.
 * - `image`/`imageData`: só foto AUTO-CONTIDA (`data:image/...`); caminho no
 *   disco do mestre vira `null`. Filtro por FORMA, não por nome.
 * - `rotation`: presente (0 inclusive) é a frente da ficha — nunca vira ausente.
 * - `corpo`: o desenho do objeto que virou veículo e as medidas dele, nada mais.
 * - `color`: só `#rrggbb`; texto torto no campo não sai.
 * - `conditions`: só os ids da lista (`tokenConditionsOf`).
 * - `health`: só a deste recorte (`cut.health`): a PROPORÇÃO da ficha do
 *   sistema ligada, na ficha de jogador ou na que ele controla (`lib/vidaDaFicha.ts`).
 *   A vida antiga gravada no token (`Token.health` do mapa) nunca sai.
 * - `segundaBarra`: só a deste recorte (`cut.segundaBarra`), a proporção e o tom, onde a vida já vai.
 * - `molduraNaTela`: só a deste recorte (`cut.moldura`), pronta; a escolha do mestre (`moldura`) fica.
 * - `movimento`: a dona recebe tudo; os outros, só a altura (`movimentoParaOJogador`).
 * - `alerta`: só a marca deste recorte; a gravada no mapa e o cone (`vigia`) ficam.
 * - `secret`: a tela do dono pinta a própria ficha secreta mais apagada.
 * - `mochila`: só a do DONO, item a item com id e nome (`readCarriedItems`).
 * - `moedas`: só a bolsa do DONO, e só inteiro positivo (`readMoedas`).
 * - `contrato`: só o da sessão (`cut.contract`); o gravado no mapa nunca.
 * - `emprestada`: só a deste recorte (`cut.lentNpc`); a gravada no mapa nunca.
 * - `locked`: só na ficha do DONO, e só travada (o cadeado da tela dele); na
 *   de outro diria quem o mestre está segurando.
 * - `congelado`: a mesma regra do `locked` — só na do DONO e só `true` (o
 *   floco e o aviso "Congelado pelo mestre"; `lib/congelar.ts`).
 * - `piso`: o da ficha (só as do piso do recorte chegam aqui, então não conta
 *   nada de outro piso); a escada da tela dele decide subir ou descer por ele.
 * - `companion`: só a marca deste recorte (`cut.companion`, nome e cor de quem
 *   está na mesa); a gravada no mapa do mestre nunca.
 * - `fala`: o que o NPC diz agora (passo "Falar" da patrulha), só texto e no teto.
 * - `aBordo`: só na ficha do DONO e só `{ motorista, soNaAgua, movimento, leva }` (`cut.aBordo`) — a tela
 *   dele diz "No veículo · motorista" e oferece "Descer"; quem mais vai a bordo, só ao motorista do
 *   veículo de disco e só quem ele já vê (`leva`, `quemAndaComEla` em `regras/veiculo.ts`).
 * - `embarcavel`: só a marca deste recorte (`cut.embarcavel`) no veículo que ele
 *   vê — o botão "Subir"; lugares e passageiros, não.
 * - `pino`: só a cor que este recorte decidiu (`cut.pino`, MAPA DE CONTINENTE),
 *   na ficha de jogador que já sai; a lista de donos fica no mestre.
 * - `aura`: o tipo da lista e o interruptor (`lerAura`), em toda ficha que ele
 *   vê: é aparência, como a cor. O vulto sai sem ela (`asShadow`).
 * - `fotoDaForma`: só a imagem deste recorte (`cut.fotoDaForma`, MUDAR FICHA),
 *   e só referência de mídia ou a embutida. O id do cartão (`formaVisivel`) fica:
 *   a ficha de personagem é do mestre.
 * Ficam de fora, entre outros: `areas` (as casas à vista vão à parte, em `areasVistas`), `vigia`, `patrulha` (por onde o NPC vai passar),
 * `rotina` (os postos, com a cena de cada um), `levadoPor` (aponta para ficha
 * que o recorte pode ter escondido), `veiculo` (lugares e a lista de quem vai
 * a bordo: o id entregaria ficha que a névoa ou o mestre escondem — de TODA
 * ficha, a do dono inclusive), `npc`, `playerCharacter` (diria quais
 * fichas estão sem dono), `hidden` (ficha oculta nem chega aqui),
 * `characterId` (vínculo do mestre; o jogador recebe `null`) e `vida` (a
 * rotina de NPC: a sala, e depois o jeito, o dia, a ronda, o estado e a
 * suspeita; prova em `net/hostSession.vidaSecreta.test.ts`).
 */
export function tokenForPlayer(token: Token, cut: TokenCut): Token {
  const forPlayer: Token = {
    id: token.id,
    characterId: null,
    // PRELÚDIO: revelado só a ela, é só ela que lê o nome (a todos, o "Nome para os jogadores" já abriu).
    name: token.nomeDoVerbete !== undefined && leONomeDe(cut.preludio, token.nomeDoVerbete) ? token.name : tokenAsSeenByPlayer(token, cut.readsRealName).name,
    x: token.x,
    y: token.y,
    size: token.size,
    image: isTokenPhotoData(token.image) ? token.image : null,
  }
  if (token.imageData !== undefined) forPlayer.imageData = isTokenPhotoData(token.imageData) ? token.imageData : null
  if (token.rotation !== undefined) forPlayer.rotation = token.rotation
  // VEÍCULO COM CORPO (V3, 26/12/2026): só o que o desenho sabe pintar e as medidas; o id do objeto, o rótulo do mestre e o resto ficam.
  if (token.corpo !== undefined) {
    const { objeto, carga } = token.corpo
    // A CARGA DO GUINDASTE (30/12/2026): o mesmo recorte do casco, com o giro; a que o mestre esconde não vai.
    forPlayer.corpo = { objeto: soODesenho(objeto), ...(carga === undefined || cut.cargaAVista !== true ? {} : { carga: { objeto: { ...soODesenho(carga.objeto), ...(carga.objeto.rotation === undefined ? {} : { rotation: carga.objeto.rotation }) }, giro: carga.giro } }) }
  }
  if (parseHexColor(token.color) !== null) forPlayer.color = token.color
  // CONDIÇÕES NA FICHA (E4a): com ficha de personagem ligada, as pastilhas vêm dela (`cut.pastilhas`,
  // montadas pelo host com as do token juntas); sem, as do próprio token, como sempre.
  const conditions = cut.pastilhas?.conditions ?? tokenConditionsOf(token)
  if (conditions.length > 0) forPlayer.conditions = [...conditions]
  // CONDIÇÃO CRIADA PELO MESTRE: já limpa campo a campo (`condicoesPropriasOf`): só texto curto, cor `#rrggbb`, id de
  // desenho da biblioteca e símbolo de até 2 caracteres. As da ficha passam pelo mesmo leitor. Depois, a lista do que PASSA
  // (`condicaoParaOJogador`; LC-2 (i) do laboratório, o 23 e o E6): o desenho, o tipo e as regras (as peças, o prazo e as
  // saídas; a regra de antes já em peças), as mesmas da lista da batalha; o "Confira", a origem e a regra crua (`regra`,
  // `n`, `gatilho`) ficam com o mestre.
  const condicoesProprias = (cut.pastilhas?.condicoesProprias ?? condicoesPropriasOf(token)).map(condicaoParaOJogador)
  if (condicoesProprias.length > 0) forPlayer.condicoesProprias = condicoesProprias
  if (cut.health !== undefined) forPlayer.health = { ...cut.health }
  if (cut.segundaBarra !== undefined) forPlayer.segundaBarra = { proporcao: { ...cut.segundaBarra.proporcao }, tom: cut.segundaBarra.tom }
  if (cut.alert !== null) forPlayer.alerta = cut.alert
  if (token.secret !== undefined) forPlayer.secret = token.secret
  if (cut.isOwner) {
    const mochila = readCarriedItems(token.mochila)
    // EFEITO DO ITEM (Fase 7, decisão C8): a vaga vai com a frase do efeito, nunca com as peças; o host lê as dele.
    if (mochila !== undefined) forPlayer.mochila = mochila.map((vaga) => semAsPecasDoEfeito(vagaComoElaLe(vaga, cut.preludio)))
    // BOLSA: mesma regra da mochila — só o dono lê quanto a ficha carrega.
    const moedas = readMoedas(token.moedas)
    if (moedas !== undefined) forPlayer.moedas = moedas
  }
  if (cut.contract !== undefined) forPlayer.contrato = { ...cut.contract }
  if (cut.lentNpc) forPlayer.emprestada = true
  // FICHA SEGURADA PELO MESTRE: a trava só atravessa na ficha do próprio
  // jogador, onde vira o cadeado da tela dele. Na de outro (colega, NPC que o
  // mestre segura) ela diria quem o mestre está segurando.
  if (cut.isOwner && token.locked === true) forPlayer.locked = true
  // CONGELAR FICHA: mesma mão da trava — só na do dono; na de outro diria quem o mestre congelou.
  if (cut.isOwner && estaCongelada(token)) forPlayer.congelado = true
  // PISOS NA MESMA CENA: a escada da tela dele (`escadaDaFicha`) lê o piso da
  // ficha para saber se sobe ou desce. Só vai piso válido e fora do térreo
  // (térreo é o campo ausente, como no arquivo — `comPiso`).
  if (ehPiso(token.piso) && token.piso !== 0) forPlayer.piso = token.piso
  if (cut.companion !== undefined) forPlayer.companion = { name: cut.companion.name, color: cut.companion.color }
  // FALA DO NPC (passo "Falar" da patrulha): vai junto com a ficha que ele vê,
  // só texto, no teto do balão. A macro que a produziu (`patrulha`) fica, e a causa da fala do guarda (`falaPor`) também.
  if (cut.calada !== true && typeof token.fala === 'string' && token.fala !== '') forPlayer.fala = token.fala.slice(0, FALA_MAX_LETRAS)
  if (cut.aBordo !== undefined) forPlayer.aBordo = { motorista: cut.aBordo.motorista, ...(cut.aBordo.soNaAgua === true ? { soNaAgua: true } : {}), ...(cut.aBordo.movimento === undefined ? {} : { movimento: { ...cut.aBordo.movimento } }), ...(cut.aBordo.leva === undefined ? {} : { leva: cut.aBordo.leva }) }
  if (cut.embarcavel === true) forPlayer.embarcavel = true
  if (cut.passoDoBarco !== undefined && cut.passoDoBarco > 0) forPlayer.passoDoBarco = cut.passoDoBarco
  if (cut.pino !== undefined) forPlayer.pino = cut.pino
  // AURA DA FICHA: aparência, vai com a ficha que ele vê; só o tipo da lista e o interruptor.
  const aura = lerAura(token.aura)
  if (aura !== null) forPlayer.aura = aura
  // Transformações (M4b): e a marca de que ela vem da forma ligada (o menu "Aura" dele some enquanto ela vale).
  if (aura !== null && token.auraDaForma === true) forPlayer.auraDaForma = true
  // MUDAR FICHA: a imagem da forma que o host achou na ficha ligada; caminho de disco ou URL de fora não sai.
  if (ehImagemDaMesa(cut.fotoDaForma)) forPlayer.fotoDaForma = cut.fotoDaForma
  if (cut.moldura !== undefined) forPlayer.molduraNaTela = { id: cut.moldura.id, grossura: cut.moldura.grossura, sai: cut.moldura.sai }
  const movimento = movimentoParaOJogador(token.movimento, cut.isOwner)
  if (movimento !== undefined) forPlayer.movimento = movimento
  // RELEVO: em cima da ponte. O recorte troca pelo número que a ponte tem para quem olha (`comAPonteQueConhece`).
  if (token.naPonte !== undefined) forPlayer.naPonte = token.naPonte
  // CAMADA: só o id (o nome fica no modelo do mestre), para a tela do jogador
  // pôr a ficha no nó da camada; a torta sai em `recorteSemCamadaTorta`.
  if (token.camada !== undefined) forPlayer.camada = token.camada
  return forPlayer
}

/** Uma ficha que quem chega sem personagem pode pedir: só o id e o nome. */
export interface ClaimableToken {
  tokenId: string
  name: string
}

/**
 * A LISTA DE FICHAS LIVRES de quem entra sem personagem. Vai a quem ainda não
 * tem visão nenhuma, então não passa pelo recorte da névoa: entra só o que o
 * MESTRE oferece — ficha marcada "Ficha de jogador" —, e nunca a que ele
 * esconde (secreta, oculta no editor, em camada oculta) nem a que já é de
 * alguém (`taken`: dono conectado ou não, assento guardado). Sai só id e o nome
 * que a mesa lê (o de trabalho é do mestre): nem cena, nem posição. Em ordem de nome; ficha repetida entre cenas, uma vez.
 */
export function claimableTokensForPlayer(maps: readonly MapData[], taken: ReadonlySet<string>): ClaimableToken[] {
  const seen = new Set<string>()
  const out: ClaimableToken[] = []
  for (const map of maps) {
    for (const token of fichasNaCamadaDoJogador(map)) {
      if (token.playerCharacter !== true || token.secret === true || token.hidden === true) continue
      if (taken.has(token.id) || seen.has(token.id)) continue
      seen.add(token.id)
      out.push({ tokenId: token.id, name: tokenAsSeenByPlayer(token, false).name })
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.tokenId.localeCompare(b.tokenId))
}

/**
 * CEGUEIRA: as ondas que os olhos cegos sentem — o centro de cada candidata
 * até o raio normal de algum olho, de centro a centro (a parede não para a
 * onda). Só a posição arredondada, sem repetida, em ordem de posição (y, depois
 * x): a ordem das fichas no mapa não pode ir junto.
 */
export function ondasDosOlhosCegos(olhos: readonly Token[], raioNormalDe: (olho: Token) => number, candidatas: readonly Token[]): RegionPoint[] {
  if (olhos.length === 0) return []
  const alcances = olhos.map((olho) => ({ x: olho.x, y: olho.y, r2: raioNormalDe(olho) ** 2 }))
  const vistas = new Set<string>()
  const ondas: RegionPoint[] = []
  for (const ficha of candidatas) {
    if (!alcances.some((o) => (o.x - ficha.x) ** 2 + (o.y - ficha.y) ** 2 <= o.r2)) continue
    const onda = { x: Math.round(ficha.x), y: Math.round(ficha.y) }
    const chave = `${onda.x},${onda.y}`
    if (vistas.has(chave)) continue
    vistas.add(chave)
    ondas.push(onda)
  }
  return ondas.sort((a, b) => a.y - b.y || a.x - b.x)
}
