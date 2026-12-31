import { cleanPlayerName } from '../../lib/chat'
import { SAVED_EXPLORATION_VERSION, SAVED_TABLE_VERSION, type SavedExploration, type SavedSceneMemory, type SavedTable } from '../../lib/savedTable'
import { tokenFillColor } from '../../lib/tokenColor'
import type { MapData, Token } from '../../types/map'
import type { ToastSink } from '../avisosDaPonte'
import type { DancaAoVivo } from '../dancaNoHost'
import type { PescaAoVivo } from '../pescaNoHost'
import type { TiroAoVivo } from '../tiroNoHost'
import type { JogosDeMesaNoMestre } from '../jogoDeMesaNoHost'
import type { CassinoAoVivo } from '../cassinoNoHost'
import type { LojaAoVivo } from '../../regras/loja/aoVivo'
import { createHostBridge, type HostBridge, type HostBridgeDeps } from '../hostBridge'
import type { HostWorld, PlayerInfo } from '../hostSession'
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '../protocol'
import { criarAutomacaoDeTeste, criarRelogiosDoTeste, type FontesDaAutomacao, type RelogiosDoTeste } from './automacaoDeTeste'
import { criarAvisosDeTeste, type AvisosDeTeste } from './avisosDeTeste'
import { criarCamadaDeTeste, fantasmaDaFicha, mesmoFantasma, type CamadaDeTeste } from './camadaDeTeste'
import type { Canal } from './canal'
import { criarCasasDeTeste, type PrepararCasa } from './casasDeTeste'
import { criarEscritoresDeTeste } from './escritoresDeTeste'
import { criarFurtividadeDeTeste, type FurtividadeDeTeste } from './furtividadeDeTeste'
import { criarPlacasDeTeste, type PlacasDeTeste } from './placasDeTeste'
import { criarViagemDeTeste, type ViagemDeTeste } from './viagemDeTeste'
import type { JanelaDeTeste } from './janela'
import { lerMensagemDaJanela, type MensagemDaJanela, type MensagemDoHost } from './protocoloDoCanal'
import { sementeDosAssentos, type SementeDoDono } from './semente'
import type { FantasmaDeTeste, FichaParaTeste, ModoDoTeste } from './tipos'
import { criarTransporteLocal, type TransporteLocal } from './transporteLocal'

/**
 * VISÃO DE JOGADOR — o controlador, na janela principal.
 *
 * O host de teste roda AQUI: uma segunda ponte (`createHostBridge`), só para
 * o jogador de teste, lendo o mesmo mundo vivo do editor e falando com a
 * janela de teste por um transporte falso (`transporteLocal.ts`) sobre o
 * canal. A janela de teste é só o cliente do jogador.
 *
 * Nada do teste toca o jogo de verdade. O que o jogador de teste faz no Jogar
 * (andar, porta, piso, mochila, passar de cena…) e o que o mestre responde aos
 * pedidos dele ("Deixar ir", "Destrancar e abrir", "Deixar" esconder-se,
 * "Passar para pede") vai para a CAMADA DE TESTE da sessão (`camadaDeTeste.ts`,
 * pelos `escritoresDeTeste.ts`), reaplicada por cima do mundo vivo a cada
 * leitura: a janela vê o teste, o editor continua igual. Os pedidos chegam ao
 * editor pelos avisos do teste (`avisosDeTeste.ts`), na caixa "Pedidos do
 * teste", e os botões deles respondem à ponte de TESTE.
 * Esta ponte não grava mesa, explorado nem chat, não tem sala real nem
 * jogadores reais, e os avisos dela passam pelo filtro do teste
 * (`avisosDeTeste.ts`). O mundo entra só por `getMap`/`getWorld`.
 *
 * A camada é da janela, não da geração: "Trocar ficha" e recarregar a janela
 * mantêm o mundo do teste (só a névoa passa a ser a da ficha nova); fechar o
 * teste o esquece. Enquanto a ficha olhada estiver fora do lugar de verdade, o
 * estado leva o FANTASMA dela (`fantasma`), para o editor mostrar onde ela está
 * no teste.
 *
 * A MEMÓRIA DO DONO entra só por leitura (`lerSementeDoDono`): com a sala
 * aberta, da ponte da sala, que só expõe aqui o que lê (`seatSeedFor`); com
 * ela fechada, da mesa e do explorado gravados. O teste começa com o que o
 * dono já explorou, o raio e o fator dele; "Esquecer tudo" zera a memória do
 * jogador de TESTE, e o dono de verdade continua lembrando de tudo.
 *
 * Uma janela por vez. Escolher outra ficha (no painel, no "Trocar ficha" da
 * janela ou no "Ver tela" do Grupo) recomeça a ponte de teste com a ficha nova
 * na MESMA janela: a névoa passa a ser a dela. Ponte nova a cada troca é uma
 * GERAÇÃO; a janela sabe pela `geracao` do `config` que deve largar a conexão
 * de antes.
 */

/** O host pergunta se a janela está viva a cada… */
export const PING_DA_VISAO_MS = 2_000
/** …e sem resposta por este tempo dá a janela por morta (recarregar a janela no meio continua a sessão). */
export const PRAZO_SEM_RESPOSTA_MS = 10_000
/** Antes da primeira resposta, o prazo é maior: a janela nova ainda está carregando o app. */
export const PRAZO_DA_PRIMEIRA_RESPOSTA_MS = 30_000

/**
 * O broadcast agendado da ponte de teste (as edições do mestre juntas) sai no
 * máximo uma vez a cada… Medido em 08/10/2026 (`visaoDeTeste.bench.ts`): com
 * 990 paredes à vista, um broadcast do teste custa ~50 ms do thread do editor
 * (até 70); no intervalo de 50 ms da sala, arrastar uma parede com o teste
 * aberto tomava ~450 ms de cada segundo. O que o jogador de teste faz sai na
 * hora do mesmo jeito.
 */
export const INTERVALO_DO_BROADCAST_DE_TESTE_MS = 150

/** Nome do jogador de teste quando nem o dono nem a ficha dão um nome que sirva no `join`. */
export const NOME_PADRAO_DO_TESTE = 'Teste'

/** Letras do código da sala que o Rust sorteia (sem I, L, O, 0 e 1): a mesa-semente o aceita de volta. */
const LETRAS_DO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const TAMANHO_DO_CODIGO = 6

/** Quem está na janela de teste e pode ser chamado (jogando, com a página aberta): o painel da dança o lista. */
export interface JogadorDoTeste {
  playerId: string
  name: string
}

export interface EstadoDaVisao {
  aberta: boolean
  /** A ficha olhada agora; `null` com a janela fechada. */
  ficha: FichaParaTeste | null
  /** Onde a ficha está no teste, quando o teste a tirou do lugar real; ausente/null = sem fantasma no editor. */
  fantasma?: FantasmaDeTeste | null
  /**
   * MINIGAME DE DANÇA: a dança da ponte de TESTE, como o painel do pino a lê.
   * Com o teste aberto, o painel chama, acompanha e manda por ela, e não pela
   * da sala. `null` = nenhuma (cada geração e o fechar zeram).
   */
  danca: DancaAoVivo | null
  /**
   * MINIGAME DE PESCA: cada pino com pesca na ponte de TESTE. Com o teste
   * aberto, o painel do pino chama e acompanha por ela, e o jogador de teste
   * pode tocar no pino de "Jogador toca no pino". Vazio = nenhuma.
   */
  pesca: readonly PescaAoVivo[]
  /** MINIGAME DE TIRO: cada pino com barraca de tiro na ponte de TESTE, como a pesca. Vazio = nenhuma. */
  tiro: readonly TiroAoVivo[]
  /** Quem está na janela jogando agora (no teste, só o jogador de teste); vazio = ninguém ainda. */
  jogadores: readonly JogadorDoTeste[]
  /**
   * JOGOS DE MESA: os convites, as partidas e os avisos da ponte de TESTE, como a tela do mestre os lê. Com o teste
   * aberto, a ficha da mesa e a janela do mestre jogam por ela: o jogador de teste toca na mesa e desafia o mestre
   * como na LAN. Ausente = a ponte de teste ainda não teve jogo (cada geração e o fechar zeram).
   */
  jogosDeMesa?: JogosDeMesaNoMestre
  /** CASSINO: quem está em cada peça na ponte de TESTE, como os jogos de mesa. Ausente = ninguém abriu nenhuma nesta geração. */
  cassino?: readonly CassinoAoVivo[]
  lojas?: readonly LojaAoVivo[]
}

export const VISAO_FECHADA: EstadoDaVisao = { aberta: false, ficha: null, danca: null, pesca: [], tiro: [], jogadores: [] }

/**
 * O que o teste pode pedir à ponte da sala de verdade: só a leitura. O tipo é
 * a cerca: daqui não se alcança nenhum método que mande ou grave algo.
 */
export type LeituraDaSala = Pick<HostBridge, 'room' | 'seatSeedFor'>

/** De onde vem a memória do dono. Ausentes = o teste começa do zero. */
export interface FontesDaSemente {
  /** A ponte da sala de verdade (aberta ou não); `null` = nenhuma ainda. */
  ponteDaSala?: () => LeituraDaSala | null
  /** A mesa gravada desta aventura (a do disco), para quando a sala está fechada. */
  mesaGuardada?: () => SavedTable | null
  /** O explorado gravado desta aventura, junto com a mesa. */
  exploradoGuardado?: () => SavedExploration | null
}

export interface DepsDaVisao extends FontesDaSemente {
  /** O mundo vivo do editor: os mesmos da ponte da sala. */
  getMap: () => MapData
  getWorld: () => HostWorld
  getBatalha?: HostBridgeDeps['getBatalha']
  getPeriodo?: HostBridgeDeps['getPeriodo']
  getPassagem?: HostBridgeDeps['getPassagem']
  getHoraDoSol?: HostBridgeDeps['getHoraDoSol']
  getAtmosferaDoGrupo?: HostBridgeDeps['getAtmosferaDoGrupo']
  getCorpoNaTela?: HostBridgeDeps['getCorpoNaTela']
  getPreludio?: HostBridgeDeps['getPreludio']
  getAlquimiaDoGrupo?: HostBridgeDeps['getAlquimiaDoGrupo']
  getDiaDoMapa?: HostBridgeDeps['getDiaDoMapa']
  /** A LISTA "AO ACIONAR" no teste (`automacaoDeTeste.ts`): o que ela lê da mesa de verdade. Ausente = nada. */
  automacao?: FontesDaAutomacao
  /** CIDADE: os cômodos da casa que "Abrir esta casa" abre no teste. Ausente = a batida do teste não vira aviso. */
  prepararCasa?: PrepararCasa
  /** A pilha de avisos do editor: os do teste entram nela marcados "Teste ·". */
  avisos: ToastSink
  abrirCanal: () => Canal
  criarJanela: (aoFecharPorFora: () => void) => JanelaDeTeste
  /** MÍDIA DA MESA: onde a janela busca as imagens por referência (`baseDaMidiaNoMestre`); `null` ou ausente = só as embutidas. */
  baseDaMidia?: () => string | null
  /**
   * COMO O RUST (análise 18/11/2026, 2.2): a ponte de teste entrega como a sala
   * de verdade (`transporteLocal.ts`: depois de o comando voltar, fila de saída
   * com teto, taxa e tamanho do jogador). O App liga; ausente = entrega na hora,
   * que é com o que os testes da Visão contam.
   */
  comoORust?: boolean
  novaSessao?: () => string
  novoCodigo?: () => string
  agora?: () => number
}

export interface ControladorDaVisao {
  /** Mesma referência enquanto nada muda: serve de `getSnapshot`. */
  estado(): EstadoDaVisao
  assinar(ouvinte: () => void): () => void
  /** Escolheu a ficha na lista: abre a janela com ela, ou troca a ficha da janela já aberta. */
  abrir(tokenId: string): void
  /**
   * "Ver tela" do Grupo: abre a janela (ou troca a da janela aberta) na
   * `ficha` dada, que pode estar numa cena de fundo, fora da lista do painel.
   */
  verTela(ficha: FichaParaTeste): void
  /** Traz a janela aberta para a frente. */
  mostrar(): void
  /** Fecha o teste inteiro: ponte, avisos, canal e janela. Idempotente. */
  fechar(): void
  /** As fichas da lista (a cena aberta no editor) e a selecionada no mapa: a barra da janela acompanha. */
  definirFichas(fichas: readonly FichaParaTeste[], fichaSelecionadaId: string | null): void
  /** A ponte de teste viva, para o editor avisar as mudanças do mundo; `null` sem teste. */
  ponte(): HostBridge | null
}

interface Sessao {
  id: string
  canal: Canal
  pararDeOuvir: () => void
  janela: JanelaDeTeste
  tokenId: string
  geracao: number
  ponte: HostBridge | null
  transporte: TransporteLocal | null
  /** Os avisos da ponte da geração atual: saem da tela junto com ela. */
  avisos: AvisosDeTeste | null
  /**
   * "Esquecer tudo" já foi pedido para esta ficha: recarregar a janela não
   * devolve a memória do dono. Trocar de ficha zera.
   */
  semMemoria: boolean
  /** A janela já falou alguma vez (o app dela carregou). */
  respondeu: boolean
  ultimaResposta: number
  relogio: ReturnType<typeof setInterval>
  /** O que o teste mudou no mundo: vale para todas as gerações da janela. */
  camada: CamadaDeTeste
  /** Os passos com atraso e as voltas da esteira do teste: da janela, como a camada; param no fechar. */
  relogiosDaAutomacao: RelogiosDoTeste
  /** A FURTIVIDADE da ficha olhada (o anel, a pedra, a lanterna): só da janela, como a camada. */
  furtividade: FurtividadeDeTeste
  /** O veículo que anda no teste, para quem está dentro dele: só da janela, como a camada. */
  viagem: ViagemDeTeste
  /** A PLACA DE PRESSÃO e a ponte que espera esvaziar, no mundo do teste: só da janela, como a camada. */
  placas: PlacasDeTeste
  /** Já há uma conferência do fantasma marcada para o fim desta volta do relógio. */
  fantasmaAgendado: boolean
  /** A janela está escondida (minimizada): o recorte agendado não sai até ela voltar. */
  oculta: boolean
  /**
   * O modo da página nova (abrir, recarregar): o de quem a abriu por último.
   * O painel abre no Jogar; o "Ver tela" do Grupo, no Olhar.
   */
  modoAoAbrir: ModoDoTeste
  /** O modo que o próximo `config` impõe à janela; `null` = ela fica no modo em que está. */
  modoPendente: ModoDoTeste | null
}

/**
 * A janela aberta na `ficha`; o fantasma só entra no estado quando existe
 * (ausente = sem fantasma no editor). A dança e quem joga vêm de `antes`: só a
 * ponte de teste os muda (`aoMudarDanca`, `aoMudarJogadores`).
 */
function estadoAberto(
  ficha: FichaParaTeste,
  fantasma: FantasmaDeTeste | null,
  antes: Pick<EstadoDaVisao, 'danca' | 'pesca' | 'tiro' | 'jogadores' | 'jogosDeMesa' | 'cassino' | 'lojas'>,
): EstadoDaVisao {
  const { danca, pesca, tiro, jogadores, jogosDeMesa, cassino, lojas } = antes
  const base = fantasma === null ? { aberta: true, ficha, danca, pesca, tiro, jogadores } : { aberta: true, ficha, fantasma, danca, pesca, tiro, jogadores }
  return { ...base, ...(jogosDeMesa === undefined ? {} : { jogosDeMesa }), ...(cassino === undefined ? {} : { cassino }), ...(lojas === undefined ? {} : { lojas }) }
}

/** Quem pode ser chamado para a dança: jogando e com a página aberta (a sessão recusaria o resto). */
export function jogadoresDoTeste(lista: readonly PlayerInfo[]): JogadorDoTeste[] {
  return lista.filter((jogador) => jogador.connected && jogador.status === 'playing').map(({ playerId, name }) => ({ playerId, name }))
}

/** As duas listas dizem o mesmo: o estado fica com a de antes (mesma referência). */
function mesmosJogadores(a: readonly JogadorDoTeste[], b: readonly JogadorDoTeste[]): boolean {
  if (a.length !== b.length) return false
  return a.every((jogador, i) => {
    const outro = b[i]
    return outro !== undefined && jogador.playerId === outro.playerId && jogador.name === outro.name
  })
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function codigoAleatorio(): string {
  const sorteio = crypto.getRandomValues(new Uint32Array(TAMANHO_DO_CODIGO))
  return Array.from(sorteio, (n) => LETRAS_DO_CODIGO[n % LETRAS_DO_CODIGO.length]).join('')
}

/** Corta por letra (nunca no meio de um emoji) no teto do nome do `join`. */
function cortarNome(nome: string): string {
  let cortado = ''
  for (const letra of nome) {
    if (cortado.length + letra.length > NAME_MAX_LENGTH) break
    cortado += letra
  }
  return cortado.trim()
}

/** Com que nome o jogador de teste entra: o do dono da ficha, senão o da ficha. */
export function nomeDoJogadorDeTeste(ficha: FichaParaTeste): string {
  const nome = cortarNome(cleanPlayerName(ficha.dono ?? ficha.nome))
  return nome.length >= NAME_MIN_LENGTH ? nome : NOME_PADRAO_DO_TESTE
}

/** Quem tem ficha: um jogador da sala aberta ou um assento da mesa guardada. */
interface DonoDeFichas {
  name: string
  tokenIds: readonly string[]
}

/** O dono de cada ficha (`tokenId` -> nome): os jogadores da sala aberta ou, com ela fechada, os assentos da mesa guardada. */
export function donosDasFichas(donos: readonly DonoDeFichas[]): Map<string, string> {
  const porFicha = new Map<string, string>()
  for (const dono of donos) {
    for (const tokenId of dono.tokenIds) if (!porFicha.has(tokenId)) porFicha.set(tokenId, dono.name)
  }
  return porFicha
}

/** Uma ficha na Visão de jogador. O retrato é só a cópia embutida (`imageData`), nunca o caminho do disco do mestre. */
export function fichaParaTeste(token: Token, dono: string | null): FichaParaTeste {
  return {
    id: token.id,
    nome: token.name,
    retrato: token.imageData ?? null,
    cor: `#${tokenFillColor(token).toString(16).padStart(6, '0')}`,
    dono,
    npc: token.npc === true,
  }
}

/** A lista da Visão de jogador: as fichas da cena aberta no editor. */
export function fichasParaTeste(tokens: readonly Token[], donos: ReadonlyMap<string, string>): FichaParaTeste[] {
  return tokens.map((token) => fichaParaTeste(token, donos.get(token.id) ?? null))
}

/** A ficha `tokenId` em qualquer cena que o host serve (a do "Ver tela" pode estar numa de fundo); `null` = sumiu. */
export function fichaDoMundo(world: HostWorld, tokenId: string, dono: string | null): FichaParaTeste | null {
  for (const cena of [world.open, ...world.background]) {
    const token = cena.map.tokens.find((t) => t.id === tokenId)
    if (token !== undefined) return fichaParaTeste(token, dono)
  }
  return null
}

/** As duas listas mostram o mesmo (a ficha andar no mapa não muda nada da lista): dá para manter a de antes. */
export function mesmasFichas(a: readonly FichaParaTeste[], b: readonly FichaParaTeste[]): boolean {
  if (a.length !== b.length) return false
  return a.every((ficha, i) => {
    const outra = b[i]
    return (
      outra !== undefined &&
      ficha.id === outra.id &&
      ficha.nome === outra.nome &&
      ficha.retrato === outra.retrato &&
      ficha.cor === outra.cor &&
      ficha.dono === outra.dono &&
      ficha.npc === outra.npc
    )
  })
}

/**
 * A mesa-semente da ponte de teste: um assento só, com a ficha e o raio do
 * dono. É o caminho de "Retomar a mesa": quem entra com o nome do assento pega
 * a ficha (e a memória de `exploradoSemente`) sem pedir a ninguém.
 */
export function mesaSemente(codigo: string, nome: string, tokenId: string, world: HostWorld, semente: SementeDoDono | null): SavedTable {
  const cena = [world.open, ...world.background].find((scene) => scene.map.tokens.some((token) => token.id === tokenId))
  const visionRadius = semente === null ? null : semente.visionRadius
  return { version: SAVED_TABLE_VERSION, code: codigo, seats: [{ name: nome, tokenIds: [tokenId], visionRadius, sceneKey: cena?.map.id ?? null }] }
}

/**
 * O explorado-semente: a memória do dono no assento do jogador de teste. Vai
 * com o nome de TESTE (não o do dono): é por ele que a sessão de teste acha o
 * assento. Sem cena nenhuma, `null` (a névoa começa do zero).
 */
export function exploradoSemente(nome: string, cenas: readonly SavedSceneMemory[]): SavedExploration | null {
  if (cenas.length === 0) return null
  return { version: SAVED_EXPLORATION_VERSION, seats: [{ name: nome, scenes: [...cenas] }] }
}

/**
 * A memória do dono da ficha, só LENDO. Com a sala aberta, a sessão viva é a
 * verdade (o disco pode estar atrás dela): se ela não conhece dono, não há
 * dono. Com a sala fechada, a mesa e o explorado gravados desta aventura. Sem
 * dono, `null`: o teste começa do zero.
 */
export function lerSementeDoDono(fontes: FontesDaSemente, tokenId: string): SementeDoDono | null {
  const sala = fontes.ponteDaSala === undefined ? null : fontes.ponteDaSala()
  if (sala !== null && sala.room() !== null) return sala.seatSeedFor(tokenId)
  const mesa = fontes.mesaGuardada === undefined ? null : fontes.mesaGuardada()
  if (mesa === null) return null
  const explorado = fontes.exploradoGuardado === undefined ? null : fontes.exploradoGuardado()
  // O fator de visão não vai para o disco: com a sala fechada, o teste usa o de fábrica.
  return sementeDosAssentos(mesa.seats, explorado === null ? [] : explorado.seats, tokenId, null)
}

export function criarControladorDaVisao(deps: DepsDaVisao): ControladorDaVisao {
  // Lido na hora (e não `Date.now` guardado): o relógio de quem testa vale a partir de quando ligar.
  const agora = deps.agora ?? (() => Date.now())
  const novaSessao = deps.novaSessao ?? (() => crypto.randomUUID())
  const novoCodigo = deps.novoCodigo ?? codigoAleatorio
  let fichas: readonly FichaParaTeste[] = []
  let fichaSelecionadaId: string | null = null
  let sessao: Sessao | null = null
  let estadoAtual: EstadoDaVisao = VISAO_FECHADA
  const ouvintes = new Set<() => void>()
  /** Erros da própria janela (não abriu, não fechou): ficam na tela depois de o teste acabar, para o mestre ler. */
  const avisosDaJanela = criarAvisosDeTeste(deps.avisos)

  const mudarEstado = (proximo: EstadoDaVisao) => {
    if (
      proximo.aberta === estadoAtual.aberta &&
      proximo.ficha === estadoAtual.ficha &&
      mesmoFantasma(proximo.fantasma, estadoAtual.fantasma) &&
      // A ponte só avisa a dança quando ela mudou (`notifyDancaIfChanged`): a referência basta.
      proximo.danca === estadoAtual.danca &&
      // A pesca também (`notifyPescaIfChanged`).
      proximo.pesca === estadoAtual.pesca &&
      // E o tiro (`notifyTiroIfChanged`).
      proximo.tiro === estadoAtual.tiro &&
      // E os jogos de mesa (`notifyJogosDeMesaIfChanged`).
      proximo.jogosDeMesa === estadoAtual.jogosDeMesa &&
      // E o cassino (`notifyCassinoIfChanged`).
      proximo.cassino === estadoAtual.cassino &&
      proximo.lojas === estadoAtual.lojas &&
      mesmosJogadores(proximo.jogadores, estadoAtual.jogadores)
    )
      return
    estadoAtual = proximo
    for (const ouvinte of [...ouvintes]) ouvinte()
  }

  /** A dança da ponte de teste mudou: o painel do pino lê a nova. */
  const aoMudarDanca = (danca: DancaAoVivo | null) => {
    mudarEstado({ ...estadoAtual, danca })
  }

  /** A pesca da ponte de teste mudou: o painel do pino lê a nova. */
  const aoMudarPesca = (pesca: readonly PescaAoVivo[]) => {
    mudarEstado({ ...estadoAtual, pesca })
  }

  /** O tiro da ponte de teste mudou: o painel do pino lê o novo. */
  const aoMudarTiro = (tiro: readonly TiroAoVivo[]) => {
    mudarEstado({ ...estadoAtual, tiro })
  }

  /** Os jogos de mesa da ponte de teste mudaram: a ficha da mesa e a janela do mestre leem os novos. */
  const aoMudarJogosDeMesa = (jogosDeMesa: JogosDeMesaNoMestre) => {
    mudarEstado({ ...estadoAtual, jogosDeMesa })
  }

  /** A lista da ponte de teste mudou; o estado só muda quando quem pode ser chamado mudou (o raio, a ficha… não contam). */
  const aoMudarJogadores = (lista: readonly PlayerInfo[]) => {
    const jogadores = jogadoresDoTeste(lista)
    if (mesmosJogadores(jogadores, estadoAtual.jogadores)) return
    mudarEstado({ ...estadoAtual, jogadores })
  }

  const enviar = (s: Sessao, mensagem: MensagemDoHost) => s.canal.enviar(mensagem)

  /** A ficha olhada fora do lugar de verdade, agora: onde ela está no teste; `null` = no mesmo lugar. */
  const fantasmaAgora = (s: Sessao): FantasmaDeTeste | null => {
    const real = deps.getWorld()
    return fantasmaDaFicha(real, s.camada.aplicarNoMundo(real), s.tokenId)
  }

  /**
   * Confere o fantasma UMA vez, no fim desta volta do relógio: um broadcast lê
   * o mundo várias vezes, e o editor só precisa saber do lugar final. Só avisa
   * quem assina quando o lugar mudou de fato (`mudarEstado`).
   */
  const agendarFantasma = (s: Sessao) => {
    if (s.fantasmaAgendado) return
    s.fantasmaAgendado = true
    // Promise, e não timer: com o relógio falso dos testes a conferência continua saindo.
    void Promise.resolve().then(() => {
      s.fantasmaAgendado = false
      const ficha = estadoAtual.ficha
      if (sessao !== s || ficha === null) return
      mudarEstado(estadoAberto(ficha, fantasmaAgora(s), estadoAtual))
      s.placas.conferir()
    })
  }

  /** O mundo que a ponte de teste serve: o vivo do editor com o que o teste mudou por cima. */
  const mundoDoTeste = (s: Sessao): HostWorld => {
    const mesa = deps.getWorld()
    const mundo = s.viagem.noMundo(s.furtividade.noMundo(s.camada.aplicarNoMundo(mesa)), mesa)
    // Toda mudança (do teste ou do mestre) chega à janela por uma leitura destas.
    agendarFantasma(s)
    return mundo
  }

  /** A ficha `tokenId` da lista; fora dela (o mestre a apagou ou trocou de cena), a que a janela já mostrava. */
  const fichaDe = (tokenId: string): FichaParaTeste | null =>
    fichas.find((ficha) => ficha.id === tokenId) ?? (estadoAtual.ficha?.id === tokenId ? estadoAtual.ficha : null)

  /** Larga a ponte da geração atual. `avisarJanela` falso: a janela não vê o "sala encerrada" de uma troca de ficha. */
  const encerrarPonte = (s: Sessao, avisarJanela: boolean) => {
    const { ponte, transporte, avisos } = s
    s.ponte = null
    s.transporte = null
    s.avisos = null
    if (!avisarJanela) transporte?.desligar()
    // O `room.closed` sai já, dentro do `stop`: o transporte só desliga depois.
    const parada = ponte?.stop() ?? Promise.resolve()
    transporte?.desligar()
    avisos?.dispensarTodos()
    // O que a ponte ainda puser enquanto fecha também sai.
    const dispensar = () => avisos?.dispensarTodos()
    void parada.then(dispensar, dispensar)
  }

  /** (Re)começa a ponte de teste com a ficha da sessão: uma geração nova. */
  const iniciarGeracao = (s: Sessao) => {
    const daLista = fichaDe(s.tokenId)
    if (daLista === null) return
    encerrarPonte(s, false)
    // A dança e quem jogava eram da ponte que acabou de sair: o painel volta ao zero até a nova contar.
    // Os jogos de mesa também: as partidas moravam na ponte que saiu.
    const { jogosDeMesa: _daPonteQueSaiu, cassino: _doCassinoQueSaiu, lojas: _dasLojasQueSairam, ...semJogosDeMesa } = estadoAtual
    mudarEstado({ ...semJogosDeMesa, danca: null, pesca: [], tiro: [], jogadores: [] })
    s.geracao += 1
    const geracao = s.geracao
    /** Só a ponte desta geração fala com o painel: a de antes ainda pode avisar enquanto fecha. */
    const daGeracaoAtual = () => sessao === s && s.geracao === geracao
    const codigo = novoCodigo()
    // Lida a cada geração: abrir, recarregar a janela e trocar de ficha começam com a memória de AGORA do dono.
    const semente = lerSementeDoDono(deps, daLista.id)
    // A barra diz de quem é a ficha sempre que o dono é conhecido, mesmo quando a lista não sabia.
    const ficha = daLista.dono === null && semente !== null ? { ...daLista, dono: semente.nome } : daLista
    const nome = nomeDoJogadorDeTeste(ficha)
    const cenas = semente === null || s.semMemoria ? [] : semente.cenas
    // O fator não vai na mesa: entra quando o jogador de teste pegar a ficha, uma vez por geração.
    let fatorPendente = semente === null ? null : semente.visionFactor
    const transporte = criarTransporteLocal({
      sessao: s.id,
      geracao,
      codigo,
      comoORust: deps.comoORust === true,
      enviar: (mensagem) => enviar(s, mensagem),
    })
    // Os pedidos que esperam o mestre também vão à janela de teste (caça J6): quem testa sozinho responde lá.
    const avisos = criarAvisosDeTeste(deps.avisos, (pedidos) => {
      if (daGeracaoAtual()) enviar(s, { de: 'host', tipo: 'pedidos', sessao: s.id, geracao, pedidos })
    })
    let alquimiaDoTeste: ReturnType<NonNullable<HostBridgeDeps['getAlquimiaDoGrupo']>>
    const ponte = createHostBridge({
      invoke: transporte.invoke,
      listen: transporte.listen,
      getMap: () => s.camada.aplicarNoMapa(deps.getMap()),
      getWorld: () => mundoDoTeste(s),
      getBatalha: deps.getBatalha,
      getPeriodo: deps.getPeriodo,
      getPassagem: deps.getPassagem,
      getHoraDoSol: deps.getHoraDoSol,
      getAtmosferaDoGrupo: deps.getAtmosferaDoGrupo,
      getCorpoNaTela: deps.getCorpoNaTela,
      getPreludio: deps.getPreludio,
      getDiaDoMapa: deps.getDiaDoMapa,
      // MISTURA LIVRE: a página que o teste abre fica só nesta janela; o caderno da campanha não muda.
      getAlquimiaDoGrupo: () => alquimiaDoTeste ?? deps.getAlquimiaDoGrupo?.(),
      definirAlquimiaDoGrupo: (grupo) => {
        alquimiaDoTeste = grupo
      },
      // Tudo o que o jogador de teste muda vai para a camada da sessão, nada para as stores.
      ...criarEscritoresDeTeste(s.camada, deps.getWorld),
      // A LISTA "AO ACIONAR" também (o motor do app, gravando na camada); a rodada atrasada vai à ponte de agora.
      ...criarAutomacaoDeTeste({
        camada: s.camada,
        mundoBase: deps.getWorld,
        fontes: deps.automacao ?? {},
        relogios: s.relogiosDaAutomacao,
        embrulhar: (aoRodar) => (rodada) => (daGeracaoAtual() ? aoRodar(rodada) : s.ponte?.notifyMapChanged()),
      }),
      furtividade: s.furtividade.acoes,
      ...(deps.prepararCasa === undefined ? {} : { casas: criarCasasDeTeste({ camada: s.camada, mundoBase: deps.getWorld, preparar: deps.prepararCasa, aoMudar: () => s.ponte?.notifyMapChanged() }) }),
      // O CANHÃO no teste: o tiro sai só nesta janela, sem carta e sem tomar o canhão da mesa.
      canhao: { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: () => undefined },
      // A ficha pode já estar em outro lugar no teste (geração nova depois de "Trocar ficha").
      loadTable: () => mesaSemente(codigo, nome, ficha.id, s.camada.aplicarNoMundo(deps.getWorld()), semente),
      loadExploration: () => exploradoSemente(nome, cenas),
      onPlayersChange: (jogadores) => {
        if (!daGeracaoAtual()) return
        aoMudarJogadores(jogadores)
        if (fatorPendente === null) return
        const jogador = jogadores.find((j) => j.tokenIds.includes(ficha.id))
        if (jogador === undefined) return
        const fator = fatorPendente
        fatorPendente = null
        ponte.setVisionFactor(jogador.playerId, fator)
      },
      // MINIGAME DE DANÇA: o painel do pino acompanha a dança do TESTE pelo estado do controlador.
      onDancaChange: (danca) => {
        if (daGeracaoAtual()) aoMudarDanca(danca)
      },
      // MINIGAME DE PESCA: idem — sem isto o painel não veria o jogador de teste entrar nem pescar.
      onPescaChange: (pesca) => {
        if (daGeracaoAtual()) aoMudarPesca(pesca)
      },
      // MINIGAME DE TIRO: idem, para o placar da barraca.
      onTiroChange: (tiro) => {
        if (daGeracaoAtual()) aoMudarTiro(tiro)
      },
      // JOGOS DE MESA: idem — sem isto o mestre não veria o desafio do jogador de teste nem jogaria contra ele.
      onJogosDeMesaChange: (jogos) => {
        if (daGeracaoAtual()) aoMudarJogosDeMesa(jogos)
      },
      // CASSINO: idem — a máquina em que o jogador de teste joga acende no mapa do mestre.
      onCassinoChange: (cassino) => {
        if (daGeracaoAtual()) mudarEstado({ ...estadoAtual, cassino })
      },
      // A LOJA: idem — quem testa a loja pela Visão de jogador aparece ao vivo na tela dela.
      onLojasChange: (lojas) => {
        if (daGeracaoAtual()) mudarEstado({ ...estadoAtual, lojas })
      },
      toasts: avisos,
      // O recorte do jogador de teste corre no thread do editor: mais espaçado que o da sala, e parado com a janela escondida.
      broadcastThrottleMs: INTERVALO_DO_BROADCAST_DE_TESTE_MS,
      broadcastPaused: () => s.oculta,
      // SONS AO VIVO: a sala de teste é local; a aba Sons continua mandando à mesa de verdade.
      redeDosSons: false,
      // CUTSCENE EM VÍDEO, MODO TREINO: com o teste aberto, "Tocar para todos" toca aqui, sem contar como exibida.
      lugarDaCutscene: 'teste',
      // JOGADORES VISTOS: o nome do jogador de teste não entra na lista do app inteiro (Livros > Jogadores).
      registrarJogadoresVistos: false,
    })
    s.ponte = ponte
    s.transporte = transporte
    s.avisos = avisos
    ponte.start({ resume: true }).then(
      () => {
        if (sessao !== s || s.geracao !== geracao) return
        const midia = deps.baseDaMidia?.() ?? null
        // O modo pendente sai no config que de fato sai: uma geração trocada antes de responder não o perde.
        const modo = s.modoPendente
        s.modoPendente = null
        enviar(s, {
          de: 'host',
          tipo: 'config',
          sessao: s.id,
          geracao,
          codigo,
          nome,
          ficha,
          fichas: [...fichas],
          fichaSelecionadaId,
          ...(midia !== null ? { midia } : {}),
          ...(modo !== null ? { modo } : {}),
        })
      },
      () => {
        // A ponte já pôs o motivo no aviso do teste ("Teste · Não foi possível abrir a sala").
      },
    )
  }

  const aoMensagem = (s: Sessao, mensagem: MensagemDaJanela) => {
    s.respondeu = true
    s.ultimaResposta = agora()
    switch (mensagem.tipo) {
      case 'ola':
        // Janela nova ou recarregada: a conexão de antes morreu com a página, então a ponte recomeça.
        s.oculta = false
        // A página nova não tem modo: o config diz o de quem a abriu.
        s.modoPendente = s.modoAoAbrir
        iniciarGeracao(s)
        return
      case 'pong':
        return
      case 'visibilidade': {
        const voltou = s.oculta && !mensagem.oculta
        s.oculta = mensagem.oculta
        // De volta à vista: um broadcast leva tudo o que o mestre mudou enquanto ela estava escondida.
        if (voltou) s.ponte?.notifyMapChanged()
        return
      }
      case 'trocar-ficha': {
        const ficha = fichaDe(mensagem.tokenId)
        if (ficha !== null) trocarFicha(s, ficha)
        return
      }
      case 'esquecer':
        esquecerTudo(s)
        return
      case 'pedir-fechar':
        fechar()
        return
      case 'responder-pedido':
        // A resposta do mestre dada na janela de teste: o mesmo botão da caixa "Pedidos do teste".
        s.avisos?.responder(mensagem.id, mensagem.botao, mensagem.texto)
        return
      default:
        s.transporte?.receber(mensagem)
    }
  }

  const trocarFicha = (s: Sessao, ficha: FichaParaTeste) => {
    if (ficha.id === s.tokenId) return
    s.tokenId = ficha.id
    // A ficha nova começa com a memória do dono dela: o "Esquecer tudo" era da outra.
    s.semMemoria = false
    // O mundo do teste continua (a camada é da janela): a ficha nova pode já estar fora do lugar nele.
    mudarEstado(estadoAberto(ficha, fantasmaAgora(s), estadoAtual))
    // Janela ainda carregando: o `ola` dela já começa com a ficha nova.
    if (s.respondeu) iniciarGeracao(s)
  }

  /** "Esquecer tudo": só o jogador de TESTE esquece (a ponte de teste só tem ele); a névoa da janela muda na hora. */
  const esquecerTudo = (s: Sessao) => {
    s.semMemoria = true
    const ponte = s.ponte
    if (ponte === null) return
    for (const jogador of ponte.players()) ponte.forgetPlayerMemory(jogador.playerId)
  }

  const conferirVida = (s: Sessao) => {
    if (sessao !== s) return
    enviar(s, { de: 'host', tipo: 'ping', sessao: s.id })
    const prazo = s.respondeu ? PRAZO_SEM_RESPOSTA_MS : PRAZO_DA_PRIMEIRA_RESPOSTA_MS
    if (agora() - s.ultimaResposta > prazo) fechar()
  }

  function fechar(): void {
    const s = sessao
    if (s === null) return
    sessao = null
    clearInterval(s.relogio)
    s.pararDeOuvir()
    encerrarPonte(s, true)
    // Reabrir começa do mundo de verdade: com a ficha onde ela está no editor, e sem passo atrasado do teste por rodar.
    s.relogiosDaAutomacao.pararTodos()
    s.camada.limpar()
    enviar(s, { de: 'host', tipo: 'encerrar', sessao: s.id })
    s.canal.fechar()
    s.janela.fechar().then(
      () => s.janela.desligar(),
      (error: unknown) => {
        s.janela.desligar()
        avisosDaJanela.push('error', `Não deu para fechar a janela da Visão de jogador: ${errorText(error)}`)
      },
    )
    mudarEstado(VISAO_FECHADA)
  }

  const abrirSessao = (ficha: FichaParaTeste, modo: ModoDoTeste) => {
    const id = novaSessao()
    const canal = deps.abrirCanal()
    const camada = criarCamadaDeTeste()
    const relogiosDaAutomacao = criarRelogiosDoTeste()
    const s: Sessao = {
      id,
      canal,
      pararDeOuvir: () => {},
      janela: deps.criarJanela(() => {
        if (sessao === s) fechar()
      }),
      tokenId: ficha.id,
      geracao: 0,
      ponte: null,
      transporte: null,
      avisos: null,
      semMemoria: false,
      respondeu: false,
      ultimaResposta: agora(),
      relogio: setInterval(() => conferirVida(s), PING_DA_VISAO_MS),
      camada,
      relogiosDaAutomacao,
      furtividade: criarFurtividadeDeTeste({
        ficha: () => s.tokenId,
        mundo: () => camada.aplicarNoMundo(deps.getWorld()),
        mesa: deps.getWorld,
        avisar: () => s.ponte?.notifyVidaChanged(),
        esperar: relogiosDaAutomacao.esperar,
        agora: () => Date.now(),
      }),
      viagem: criarViagemDeTeste({
        avisar: () => s.ponte?.notifyMapChanged(),
        esperar: relogiosDaAutomacao.esperar,
        agora: () => Date.now(),
      }),
      placas: criarPlacasDeTeste({
        camada,
        mundoBase: deps.getWorld,
        fontes: deps.automacao ?? {},
        relogios: relogiosDaAutomacao,
        ficha: () => s.tokenId,
        ponte: () => s.ponte,
        avisos: () => s.avisos,
      }),
      fantasmaAgendado: false,
      oculta: false,
      modoAoAbrir: modo,
      // O `ola` da janela nova é que pede o modo.
      modoPendente: null,
    }
    s.pararDeOuvir = canal.ouvir((dado) => {
      if (sessao !== s) return
      const mensagem = lerMensagemDaJanela(dado, id)
      if (mensagem !== null) aoMensagem(s, mensagem)
    })
    sessao = s
    mudarEstado(estadoAberto(ficha, null, VISAO_FECHADA))
    s.janela.abrir(id).catch((error: unknown) => {
      if (sessao !== s) return
      avisosDaJanela.push('error', `Não deu para abrir a janela da Visão de jogador: ${errorText(error)}`)
      fechar()
    })
  }

  /**
   * Uma janela por vez: com ela aberta, troca a ficha e a traz para a frente;
   * fechada, abre no `modo`. JOGAR É O PADRÃO (pedido do mestre, 12/11): o
   * painel abre no Jogar; o "Ver tela" do Grupo continua no Olhar, também
   * quando troca a ficha da janela já aberta. Escolher outra ficha no painel
   * com a janela aberta não muda o modo; a mesma ficha só traz a janela.
   */
  const abrirNaFicha = (ficha: FichaParaTeste, modo: ModoDoTeste) => {
    const s = sessao
    if (s === null) {
      abrirSessao(ficha, modo)
      return
    }
    s.modoAoAbrir = modo
    if (modo === 'olhar' && ficha.id !== s.tokenId) s.modoPendente = 'olhar'
    trocarFicha(s, ficha)
    void s.janela.mostrar()
  }

  return {
    estado: () => estadoAtual,
    assinar(ouvinte) {
      ouvintes.add(ouvinte)
      return () => {
        ouvintes.delete(ouvinte)
      }
    },
    abrir(tokenId) {
      const ficha = fichaDe(tokenId)
      if (ficha !== null) abrirNaFicha(ficha, 'jogar')
    },
    verTela: (ficha) => abrirNaFicha(ficha, 'olhar'),
    mostrar() {
      const s = sessao
      if (s === null) return
      void s.janela.mostrar().then((existe) => {
        // O Rust (ou o navegador) diz que a janela não existe mais: o teste acabou junto.
        if (!existe && sessao === s) fechar()
      })
    },
    fechar,
    definirFichas(novas, selecionada) {
      fichas = novas
      fichaSelecionadaId = selecionada
      const s = sessao
      if (s === null) return
      const atual = novas.find((ficha) => ficha.id === s.tokenId)
      // Nome ou retrato da ficha olhada mudou no editor: o painel mostra o de agora.
      if (atual !== undefined) mudarEstado(estadoAberto(atual, estadoAtual.fantasma ?? null, estadoAtual))
      if (s.respondeu) enviar(s, { de: 'host', tipo: 'fichas', sessao: s.id, fichas: [...novas], fichaSelecionadaId: selecionada })
    },
    ponte: () => sessao?.ponte ?? null,
  }
}
