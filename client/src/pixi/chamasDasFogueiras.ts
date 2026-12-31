import { Container, Graphics, GraphicsContext, type Ticker } from 'pixi.js'
import type { MapData, Prop } from '../types/map'
import { chamaDoMovel } from '../lib/mobilia'
import { deslocamentoDaChama, sobeNaTela } from '../lib/mobilia/vistaTresQuartos'
import { rotatePointAround, rotationTrig } from '../lib/roomRotation'
import { ehChafariz } from '../lib/mobilia/chafariz'
import { corDaChamaDoMovel, TONS_DA_CHAMA, type CorDaChama } from '../lib/mobilia/corDaChama'
import {
  aguaCorrendo,
  aplicarPoseDaAgua,
  criarAguaNoPalco,
  criarFormasDaAgua,
  destruirFormasDaAgua,
  escreverPoseDaAgua,
  novaPoseDaAgua,
  POSE_FIXA_DA_AGUA,
  poseDaAgua,
  posicionarAgua,
  type AguaNoPalco,
  type FormasDaAgua,
} from './aguaDosChafarizes'
import {
  animacaoDoFio,
  aplicarPoseDoFio,
  criarFioNoPalco,
  criarFormasDoFio,
  destruirFormasDoFio,
  ehTipoComFioDeAgua,
  escreverPoseDoFio,
  fioDoMovel,
  novaPoseDoFio,
  POSE_PARADA_DO_FIO,
  posicionarFio,
  poseDoFio,
  type FioNoPalco,
  type FormasDoFio,
} from './fioDeAgua'
import { desenhoDoVento, ehMovelDeVento } from '../lib/mobilia/cataVento'
import {
  aplicarAnguloDasPas,
  criarFormasDoVento,
  criarVentoNoPalco,
  destruirFormasDoVento,
  posicionarVento,
  type FormasDoVento,
  type VentoNoPalco,
} from './pasDoVento'
import { ehMovelQueMexe } from '../lib/mobilia/animadores'
import { efeitosDaVersao, temEfeitos, vezesDoGiro } from '../lib/mobilia/efeitosDaPeca'
import { lugarDoLetreiro } from '../lib/mobilia/letreiros'
import { ehLuminoso } from '../lib/mobilia/luminosos'
import { criarLuzesQueAndam } from './luzesQueAndam'
import { criarLuzesDasMaquinas } from './maquinas/luzesDaMaquina'
import { criarTremorDoColosso } from './maquinas/tremorDoColosso'
import { carregarMoveisDoMeioTermo, moduloDosMoveisCarregado } from './drawPropSilhouettes'
import { aoMudarAHora } from './horaDaCena'
import { andaAlgo, aplicarPoseDoMovel, criarMovelQueMexe, mexeAlgo, montarPecas, podeMexer, type MovelQueMexeNoPalco, type PropQueMexe } from './pecasQueMexem'

/**
 * A CHAMA DAS FOGUEIRAS (protótipo aprovado em 14/10/2026,
 * `docs/design/mobilia-cozinha-fogueira/ESPEC.md`): a fogueira é o único móvel
 * com parte animada. Pedras e lenha saem no desenho de sempre do móvel
 * (`drawPropSilhouettes`, que NUNCA é repintado por causa da chama); a chama e
 * as fagulhas moram aqui, num nó por fogueira:
 *
 *   nó (posição = base da chama na tela, sem giro)
 *     ├ borda   (Graphics, contexto compartilhado; escala = H × pose)
 *     ├ miolo   (Graphics, contexto compartilhado; escala = H × pose, alpha da pose)
 *     └ 3 fagulhas (Graphics, um círculo compartilhado; posição e alpha da pose)
 *
 * As formas são desenhadas UMA vez por tela, em unidade de referência; por
 * quadro só mudam escala, posição e alpha. Nada de `clear()` nem de `visible`
 * por quadro: trocar `visible` refaz as instruções do grupo de render inteiro
 * (o mapa todo, no editor), e alpha 0 custa só três círculos.
 *
 * A chama fica SEMPRE EM PÉ na tela (ajuste do usuário na aprovação): o giro do
 * objeto leva a base junto com a lenha (`chamaDaFogueira`), mas não vira a
 * chama, e as fagulhas sobem para cima da tela.
 *
 * A LAREIRA e a FORNALHA (29/10/2026) usam a mesma chama, acesa ou apagada
 * pelo mestre (`chamaDoMovel`): a lareira tem três línguas no mesmo nó (as
 * duas de trás com borda e miolo próprios, cada uma na sua fase), a fornalha
 * uma. As fagulhas saem só da língua principal. Apagada, o nó sai.
 *
 * O CHAFARIZ (02/11/2026) anda no mesmo relógio: a água ligada (o jato, as
 * gotas e os anéis, `aguaDosChafarizes.ts`) é um nó por chafariz, posto pelo
 * mesmo `colocar` e podado pelo mesmo `podar`, então a névoa, a camada, a tela
 * do jogador e o "menos movimento" valem para a água como valem para a chama.
 * Desligada, o nó sai.
 *
 * Os objetos de VENTO (02/11/2026: cata-vento de fazenda, moinho, cata-vento
 * de brinquedo) também: as pás em pé (`pasDoVento.ts`) são um nó por objeto,
 * posto e podado pelos mesmos `colocar` e `podar`. Parado, o nó FICA (as pás
 * são o objeto) num ângulo fixo, e só os que giram seguram o relógio.
 *
 * Os MÓVEIS QUE MEXEM (29/11/2026: engrenagem, relógios, esfera, portal, lâmina,
 * semáforo; caldeira, respiradouro e caldeirão com vapor) também: as peças por
 * cima da parte parada e as nuvens (`pecasQueMexem.ts`), um nó por objeto. Com
 * "menos movimento" o nó FICA no repouso (as peças são o objeto).
 *
 * As LUZES QUE ANDAM e o letreiro de néon (26/12/2026, o Cassino) também: `luzesQueAndam.ts`, um nó por objeto aceso.
 *
 * As MÁQUINAS (29/12/2026, `lib/mobilia/efeitosDaPeca.ts`) juntam as peças que mexem e as luzes delas num nó só: `maquinas/luzesDaMaquina.ts`.
 *
 * O relógio só fica inscrito com ao menos uma fogueira e movimento normal; com
 * "menos movimento" do sistema a chama fica na pose fixa (`POSE_FIXA`). Sem
 * relógio nenhum (testes, exportar imagem), também.
 */

/** Um ciclo da chama, em ms: só harmônicos inteiros dele, então a volta não tem salto. */
export const CICLO_DA_CHAMA_MS = 2400
/** Vida de uma fagulha, em fração do ciclo (0,9 s). */
export const VIDA_DA_FAGULHA = 0.375

/** As três fagulhas: quando nascem (fração do ciclo), de onde saem e para onde derivam (em H), e a fase da onda (rad). */
const FAGULHAS = [
  { inicio: 0, x0: -0.1, deriva: -0.06, onda: 0 },
  { inicio: 0.36, x0: 0.12, deriva: 0.07, onda: 2.1 },
  { inicio: 0.68, x0: 0.02, deriva: -0.03, onda: 4.2 },
]
/** A fagulha nasce logo abaixo da ponta da chama (em H acima da base)... */
const NASCER_DA_FAGULHA = 0.9
/** ...e sobe mais isto, desacelerando. */
const SUBIDA_DA_FAGULHA = 0.5
/** Balanço lateral da fagulha, em H, e quantas ondas ela faz na vida. */
const BALANCO_DA_FAGULHA = 0.035
const ONDAS_DA_FAGULHA = 1.5
/** Fração da vida em que a fagulha acende, e o expoente do apagar. */
const ACENDER_DA_FAGULHA = 0.12
const APAGAR_DA_FAGULHA = 1.4
/** Alpha do miolo na pose parada. */
const ALPHA_DO_MIOLO_PARADO = 0.9

export interface PoseDaFagulha {
  /** Em H, a partir da base da chama; y negativo = para cima. */
  readonly x: number
  readonly y: number
  readonly alpha: number
}

export interface PoseDaChama {
  /** Escala da chama inteira (borda e miolo), com o pivô na base. */
  readonly escalaX: number
  readonly escalaY: number
  /** Alpha do MIOLO; a borda fica opaca. */
  readonly alpha: number
  /** Sempre 3, apagadas com alpha 0. */
  readonly fagulhas: readonly PoseDaFagulha[]
}

function fagulhaApagada(fagulha: (typeof FAGULHAS)[number]): PoseDaFagulha {
  return { x: fagulha.x0, y: -NASCER_DA_FAGULHA, alpha: 0 }
}

/** A chama parada ("menos movimento", ou sem relógio): sempre o mesmo objeto. */
export const POSE_FIXA: PoseDaChama = Object.freeze({
  escalaX: 1,
  escalaY: 1,
  alpha: ALPHA_DO_MIOLO_PARADO,
  fagulhas: Object.freeze(FAGULHAS.map(fagulhaApagada)),
})

function fracao(valor: number): number {
  return valor - Math.floor(valor)
}

/** Pose que o relógio reescreve a cada quadro: com dezenas de fogueiras, nada novo para o coletor de lixo. O objeto Fogo (`fogosDoMapa.ts`) reaproveita. */
export interface PoseReescrita {
  escalaX: number
  escalaY: number
  alpha: number
  fagulhas: { x: number; y: number; alpha: number }[]
}

export function novaPose(): PoseReescrita {
  return { escalaX: 1, escalaY: 1, alpha: ALPHA_DO_MIOLO_PARADO, fagulhas: FAGULHAS.map((fagulha) => ({ x: fagulha.x0, y: -NASCER_DA_FAGULHA, alpha: 0 })) }
}

/** Escreve em `destino` a pose da chama em movimento (ver `poseDaChama`) e devolve o próprio `destino`. */
export function escreverPose(tempoMs: number, fase: number, destino: PoseReescrita): PoseReescrita {
  const volta = 2 * Math.PI
  const u = fracao(tempoMs / CICLO_DA_CHAMA_MS + fase)
  destino.escalaY = 1 + 0.07 * Math.sin(volta * 2 * u) + 0.035 * Math.sin(volta * 5 * u + 1.3) + 0.015 * Math.sin(volta * 9 * u + 0.4)
  destino.escalaX = 1 - 0.4 * (destino.escalaY - 1) + 0.02 * Math.sin(volta * 3 * u + 2.1)
  destino.alpha = Math.min(1, 0.86 + 0.1 * Math.sin(volta * 4 * u + 0.9) + 0.04 * Math.sin(volta * 7 * u + 2.6))
  for (let i = 0; i < FAGULHAS.length; i += 1) {
    const fagulha = FAGULHAS[i]
    const saida = destino.fagulhas[i]
    const p = fracao(u - fagulha.inicio) / VIDA_DA_FAGULHA
    if (p >= 1) {
      saida.x = fagulha.x0
      saida.y = -NASCER_DA_FAGULHA
      saida.alpha = 0
      continue
    }
    // Sai rápido e desacelera.
    const subida = 1 - (1 - p) * (1 - p)
    saida.x = fagulha.x0 + fagulha.deriva * p + BALANCO_DA_FAGULHA * Math.sin(volta * ONDAS_DA_FAGULHA * p + fagulha.onda)
    saida.y = -(NASCER_DA_FAGULHA + SUBIDA_DA_FAGULHA * subida)
    saida.alpha = Math.min(1, p / ACENDER_DA_FAGULHA) * Math.pow(1 - p, APAGAR_DA_FAGULHA)
  }
  return destino
}

/**
 * A pose da chama no instante `tempoMs`, na fase `fase` ([0, 1), a da
 * fogueira). Função pura, o mesmo código do protótipo: o pulso principal é de
 * 1,2 s e o mais rápido de 3,75 Hz; quando a chama sobe, afina. `reduzir` =
 * `POSE_FIXA`.
 */
export function poseDaChama(tempoMs: number, fase: number, reduzir: boolean): PoseDaChama {
  if (reduzir) return POSE_FIXA
  return escreverPose(tempoMs, fase, novaPose())
}

/**
 * A fase da fogueira, do id dela (FNV-1a de 32 bits levado a [0, 1)): duas
 * fogueiras não pulsam juntas, e a mesma tem a mesma fase no editor e na tela
 * do jogador (o relógio é o de cada tela; não precisa sincronizar).
 */
export function faseDaFogueira(id: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) / 2 ** 32
}

/**
 * A borda da chama em unidade de H (origem na base, ponta em (0, −1)), a partir
 * da ponta: 4 cúbicas de Bézier, cada uma [c1x, c1y, c2x, c2y, x, y].
 */
const CURVA_DA_CHAMA: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.13, -0.75, 0.4, -0.52, 0.36, -0.25],
  [0.33, -0.06, 0.18, 0, 0, 0],
  [-0.18, 0, -0.33, -0.06, -0.36, -0.25],
  [-0.4, -0.52, -0.13, -0.75, 0, -1],
]
/** O miolo é a mesma curva, menor e um pouco acima da base. */
const MIOLO = { escalaX: 0.5, escalaY: 0.56, deslocamento: -0.04 }
/**
 * Unidades do contexto por H. O Pixi divide a curva com tolerância de ~0,5
 * unidade: desenhada em H = 1 a chama sairia um losango; a 256 a curva fica lisa
 * até ~400 px de tela.
 */
export const ALTURA_DE_REFERENCIA = 256
export const RAIO_DE_REFERENCIA = 16
/** A fagulha nunca fica menor que isto na tela... */
const RAIO_MINIMO_DA_FAGULHA_EM_PX = 1.2
/** ...e no mais é esta fração do lado menor da fogueira (0,022 casa no tamanho padrão). */
const RAIO_DA_FAGULHA = 0.022
/** De quanto em quanto tempo, com a chama viva, o relógio confere se a pessoa passou a pedir menos movimento. */
const CONFERIR_MOVIMENTO_MS = 1000

function contextoDaChama(cor: number, escalaX: number, escalaY: number, deslocamento: number): GraphicsContext {
  const ponto = (x: number, y: number) => ({ x: x * escalaX * ALTURA_DE_REFERENCIA, y: (y * escalaY + deslocamento) * ALTURA_DE_REFERENCIA })
  const contexto = new GraphicsContext()
  const ponta = ponto(0, -1)
  contexto.moveTo(ponta.x, ponta.y)
  for (const [c1x, c1y, c2x, c2y, x, y] of CURVA_DA_CHAMA) {
    const c1 = ponto(c1x, c1y)
    const c2 = ponto(c2x, c2y)
    const fim = ponto(x, y)
    contexto.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, fim.x, fim.y)
  }
  return contexto.closePath().fill({ color: cor })
}

/** As três formas da chama (borda, miolo e fagulha), em unidade de referência: a fogueira e o objeto Fogo desenham as mesmas. */
export interface FormasDaChama {
  borda: GraphicsContext
  miolo: GraphicsContext
  fagulha: GraphicsContext
}

/** As formas na cor pedida (I0-c, 28/11/2026: laranja, a de sempre, azul, verde ou roxa; `lib/mobilia/corDaChama.ts`). */
export function criarFormasDaChama(cor: CorDaChama = 'laranja'): FormasDaChama {
  const tons = TONS_DA_CHAMA[cor]
  return {
    borda: contextoDaChama(tons.borda, 1, 1, 0),
    miolo: contextoDaChama(tons.miolo, MIOLO.escalaX, MIOLO.escalaY, MIOLO.deslocamento),
    fagulha: new GraphicsContext().circle(0, 0, RAIO_DE_REFERENCIA).fill({ color: tons.fagulha }),
  }
}

/** O que a chama lê do objeto. A versão (I0-c) dá a cor da chama. */
export type PropDaChama = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVista' | 'mobiliaForma' | 'mobiliaVersao' | 'mobiliaTresQuartos' | 'luminoso' | 'efeitos'> &
  // O móvel que mexe (29/11/2026) pede a imagem das peças: o tamanho, os materiais e o desenho dele.
  PropQueMexe

/** Zoom do quadro: a fagulha tem um raio mínimo em px de tela. */
export interface TelaDasChamas {
  cameraScale: number
  /** Pixels de tela por px CSS: o nível da imagem das peças que mexem (ausente = 1). */
  rendererResolution?: number
  /**
   * Vista dos móveis do mapa (MT11). No móvel em 3/4 (a escolha dele ou, sem
   * escolha, esta), com a chave de obra ligada, a lenha sobe na imagem e a
   * chama sobe junto (`deslocamentoDaChama`). Ausente = "de cima", a chama no
   * lugar de sempre.
   */
  vistaDosMoveis?: MapData['vistaDosMoveis']
}

export interface MovimentoDasChamas {
  /** O relógio de quadros do Pixi (`app.ticker`): inscrito só com fogueira e movimento normal. */
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `prefers-reduced-motion`, relido a cada passada e, com a chama viva, uma vez por segundo. */
  reducedMotion: () => boolean
  /** Agora, em ms. Padrão `performance.now()`: o relógio de cada tela. */
  agora?: () => number
  /** O que treme com o passo do colosso acordado. Ausente = nada treme por esta camada. */
  tela?: HTMLElement
}

/** O que a tela anota para a medida de desempenho e a conferência. */
export interface EstadoDasChamas {
  chamas: number
  /** Chafarizes com a água correndo (02/11/2026). */
  aguas: number
  /** Objetos de vento na tela, girando ou parados (02/11/2026). */
  ventos: number
  /**
   * Móveis que mexem na tela com peça ou vapor montado (29/11/2026): a engrenagem, o pêndulo, o semáforo no Ciclo, a
   * caldeira. O da versão parada (e o que espera o módulo dos móveis) não conta. Os de luz que anda contam aqui.
   */
  mexem: number
  animando: boolean
}

export interface OpcoesDasChamas {
  /** Sem isto nada anima: a chama fica na pose fixa. */
  movimento?: MovimentoDasChamas
  aoMudar?: (estado: EstadoDasChamas) => void
}

export interface ChamasDasFogueiras {
  /**
   * A chama de `prop` no zoom de agora: cria o nó na primeira vez e o põe na
   * base da chama. `null` = não é fogueira, ou não tem tamanho nem posição
   * desenháveis (a chama que havia sai). Quem chama põe o nó na árvore.
   */
  colocar: (prop: PropDaChama, tela: TelaDasChamas) => Container | null
  /**
   * Fim de uma passada: some a chama de quem não está em `presentes`, relê o
   * "menos movimento" e liga ou desliga o relógio.
   */
  podar: (presentes: ReadonlySet<string>) => void
  destruir: () => void
}

/** Uma língua a mais (a lareira): borda e miolo próprios, a altura e o atraso de fase dela. */
interface LinguaNoPalco {
  borda: Graphics
  miolo: Graphics
  fase: number
  /** H, em px de mundo. */
  altura: number
}

interface ChamaNoPalco {
  no: Container
  borda: Graphics
  miolo: Graphics
  fagulhas: Graphics[]
  fase: number
  /** H, em px de mundo. */
  altura: number
  /** As línguas de trás, antes da principal no nó (a da frente cobre a de trás). Fogueira: nenhuma. */
  extras: LinguaNoPalco[]
  /** A cor das formas deste nó: trocar a versão para outra cor troca o nó. */
  cor: CorDaChama
}

/**
 * Cria as chamas de uma tela, com os contextos e o relógio fechados por
 * closure: instanciar dentro do setup de cada montagem (editor e jogador),
 * nunca em escopo de módulo, como `createAnimadorDePortas`.
 */
export function createChamasDasFogueiras(opcoes: OpcoesDasChamas = {}): ChamasDasFogueiras {
  const { movimento, aoMudar } = opcoes
  const agora = movimento?.agora ?? (() => performance.now())
  const chamas = new Map<string, ChamaNoPalco>()
  // A água dos chafarizes: um nó por chafariz com a água ligada, no mesmo relógio.
  const aguas = new Map<string, AguaNoPalco>()
  // O fio de água (a saída de esgoto e a fonte de parede, `fioDeAgua.ts`): um nó por objeto com a água correndo.
  const fios = new Map<string, FioNoPalco>()
  const poseDoFioDoQuadro = novaPoseDoFio()
  let contextosDoFio: FormasDoFio | null = null
  // As pás dos objetos de vento: um nó por objeto, girando ou parado.
  const ventos = new Map<string, VentoNoPalco>()
  let contextosDoVento: FormasDoVento | null = null
  // Os móveis que mexem (as peças e o vapor, `pecasQueMexem.ts`): um nó por objeto, com peça ou não (a versão parada).
  const mexem = new Map<string, MovelQueMexeNoPalco>()
  // As luzes do Cassino e o letreiro (`luzesQueAndam.ts`): um nó por objeto aceso.
  const luzes = criarLuzesQueAndam(faseDaFogueira)
  // A fornalha, a luz e a faísca das máquinas, no mesmo nó das peças delas.
  const maquinas = criarLuzesDasMaquinas(faseDaFogueira)
  const colosso = criarTremorDoColosso(movimento?.tela)
  let destruidas = false
  // Uma pose só para o quadro inteiro: `aplicar` lê na hora, antes da próxima fogueira reescrever.
  const poseDoQuadro = novaPose()
  const poseDaAguaDoQuadro = novaPoseDaAgua()
  // Um jogo de formas por cor da chama (I0-c), nascido com a primeira chama dessa cor.
  const contextos = new Map<CorDaChama, FormasDaChama>()
  let contextosDaAgua: FormasDaAgua | null = null
  let noRelogio = false
  let parada = movimento === undefined || movimento.reducedMotion()
  let conferidoEm = 0
  let avisado = ''

  /** As formas de cada cor nascem com a primeira fogueira dessa cor e ficam até o fim. */
  function formas(cor: CorDaChama): FormasDaChama {
    const prontas = contextos.get(cor)
    if (prontas !== undefined) return prontas
    const novas = criarFormasDaChama(cor)
    contextos.set(cor, novas)
    return novas
  }

  /** As formas da água nascem com o primeiro chafariz e ficam até o fim. */
  function formasDaAgua(): FormasDaAgua {
    if (contextosDaAgua !== null) return contextosDaAgua
    contextosDaAgua = criarFormasDaAgua()
    return contextosDaAgua
  }

  /** As formas do fio de água nascem com o primeiro objeto dele e ficam até o fim. */
  function formasDoFio(): FormasDoFio {
    if (contextosDoFio !== null) return contextosDoFio
    contextosDoFio = criarFormasDoFio()
    return contextosDoFio
  }

  /** As formas das pás nascem com o primeiro objeto de vento e ficam até o fim. */
  function formasDoVento(): FormasDoVento {
    if (contextosDoVento !== null) return contextosDoVento
    contextosDoVento = criarFormasDoVento()
    return contextosDoVento
  }

  /** Algum objeto de vento girando (só eles seguram o relógio; o parado fica no ângulo fixo). */
  function algumVentoGirando(): boolean {
    for (const vento of ventos.values()) if (vento.girando) return true
    return false
  }

  /** Algum móvel que mexe com peça ou vapor (o da versão parada e o desligado na ficha não seguram o relógio). */
  function algumQueMexe(): boolean {
    for (const movel of mexem.values()) if (andaAlgo(movel)) return true
    return false
  }

  function removerQueMexe(id: string): void {
    const movel = mexem.get(id)
    if (movel === undefined) return
    mexem.delete(id)
    if (!movel.no.destroyed) movel.no.destroy({ children: true })
  }

  /** Liga ou desliga o relógio pelo que está na tela agora (o fim da poda e a chegada do módulo dos móveis). */
  function acertarRelogio(): void {
    if (parada) return
    if (chamas.size > 0 || aguas.size > 0 || fios.size > 0 || algumVentoGirando() || algumQueMexe() || luzes.anda() || maquinas.anda() || colosso.anda(mexem.values())) entrarNoRelogio()
    else sairDoRelogio()
  }

  /**
   * O nó do móvel que mexe (`null` = em 3/4, em linhas ou sem tamanho: o nó que havia sai). As peças vêm do módulo
   * dos móveis; se ele ainda não chegou, o nó fica vazio e se monta quando chegar.
   */
  function colocarQueMexe(prop: PropDaChama, tela: TelaDasChamas): Container | null {
    if (!podeMexer(prop, tela.vistaDosMoveis)) {
      removerQueMexe(prop.id)
      return null
    }
    let movel = mexem.get(prop.id)
    if (movel !== undefined && movel.no.destroyed) {
      mexem.delete(prop.id)
      movel = undefined
    }
    if (movel === undefined) {
      movel = criarMovelQueMexe(prop, tela, faseDaFogueira(prop.id))
      mexem.set(prop.id, movel)
    }
    movel.prop = prop
    movel.tela = tela
    const modulo = moduloDosMoveisCarregado()
    if (modulo !== null) {
      montarPecas(movel, modulo)
      aplicarPoseDoMovel(movel, agora(), parada)
      return movel.no
    }
    const esperando = movel
    carregarMoveisDoMeioTermo().then(
      (chegou) => {
        if (destruidas || esperando.no.destroyed || mexem.get(esperando.prop.id) !== esperando) return
        montarPecas(esperando, chegou)
        aplicarPoseDoMovel(esperando, agora(), parada)
        acertarRelogio()
        avisar()
      },
      // A falha já avisa em `drawPropSilhouettes` (fica o desenho de linhas); o nó fica vazio.
      () => undefined,
    )
    return movel.no
  }

  function avisar(): void {
    // O fio de água conta como água (o chafariz e a bica são a mesma coisa para quem lê o estado).
    let quantosMexem = luzes.quantas()
    for (const movel of mexem.values()) if (mexeAlgo(movel)) quantosMexem += 1
    const estado = { chamas: chamas.size, aguas: aguas.size + fios.size, ventos: ventos.size, mexem: quantosMexem, animando: noRelogio }
    const chave = `${estado.chamas}:${estado.aguas}:${estado.ventos}:${estado.mexem}:${estado.animando}`
    if (chave === avisado) return
    avisado = chave
    aoMudar?.(estado)
  }

  function criar(id: string, quantasExtras: number, cor: CorDaChama): ChamaNoPalco {
    const { borda: deBorda, miolo: deMiolo, fagulha: deFagulha } = formas(cor)
    const no = new Container()
    no.label = `chama:${id}`
    no.eventMode = 'none'
    const extras: LinguaNoPalco[] = []
    for (let i = 0; i < quantasExtras; i += 1) {
      const lingua = { borda: new Graphics(deBorda), miolo: new Graphics(deMiolo), fase: 0, altura: 0 }
      lingua.borda.label = 'borda'
      lingua.miolo.label = 'miolo'
      no.addChild(lingua.borda, lingua.miolo)
      extras.push(lingua)
    }
    const borda = new Graphics(deBorda)
    borda.label = 'borda'
    const miolo = new Graphics(deMiolo)
    miolo.label = 'miolo'
    const fagulhas = FAGULHAS.map(() => {
      const fagulha = new Graphics(deFagulha)
      fagulha.label = 'fagulha'
      return fagulha
    })
    no.addChild(borda, miolo, ...fagulhas)
    return { no, borda, miolo, fagulhas, fase: faseDaFogueira(id), altura: 0, extras, cor }
  }

  /** Escala e alpha de uma língua (a borda opaca, o miolo com o alpha da pose). */
  function aplicarLingua(borda: Graphics, miolo: Graphics, altura: number, pose: Pick<PoseDaChama, 'escalaX' | 'escalaY' | 'alpha'>): void {
    const k = altura / ALTURA_DE_REFERENCIA
    borda.scale.set(k * pose.escalaX, k * pose.escalaY)
    miolo.scale.set(k * pose.escalaX, k * pose.escalaY)
    miolo.alpha = pose.alpha
  }

  /** As línguas de trás, cada uma na sua fase (`parada` = todas na pose fixa). */
  function aplicarExtras(chama: ChamaNoPalco, t: number, fixa: boolean): void {
    for (const lingua of chama.extras) aplicarLingua(lingua.borda, lingua.miolo, lingua.altura, fixa ? POSE_FIXA : escreverPose(t, fracao(chama.fase + lingua.fase), poseDoQuadro))
  }

  /** Só números: escala e alpha da chama, posição e alpha das fagulhas. */
  function aplicar(chama: ChamaNoPalco, pose: PoseDaChama): void {
    aplicarLingua(chama.borda, chama.miolo, chama.altura, pose)
    for (let i = 0; i < pose.fagulhas.length; i += 1) {
      const fagulha = pose.fagulhas[i]
      const desenho = chama.fagulhas[i]
      desenho.position.set(fagulha.x * chama.altura, fagulha.y * chama.altura)
      desenho.alpha = fagulha.alpha
    }
  }

  function remover(id: string): void {
    const chama = chamas.get(id)
    if (chama === undefined) return
    chamas.delete(id)
    // `children: true` não destrói os contextos compartilhados (Graphics só destrói o contexto próprio).
    if (!chama.no.destroyed) chama.no.destroy({ children: true })
  }

  function removerAgua(id: string): void {
    const agua = aguas.get(id)
    if (agua === undefined) return
    aguas.delete(id)
    if (!agua.no.destroyed) agua.no.destroy({ children: true })
  }

  function removerFio(id: string): void {
    const fio = fios.get(id)
    if (fio === undefined) return
    fios.delete(id)
    if (!fio.no.destroyed) fio.no.destroy({ children: true })
  }

  /** O nó do fio de água de um objeto (`null` = seco, em 3/4 ou sem tamanho: o nó que havia sai). */
  function colocarFio(prop: PropDaChama, tela: TelaDasChamas): Container | null {
    const tipo = prop.mobilia
    if (!ehTipoComFioDeAgua(tipo) || fioDoMovel(prop, tela.vistaDosMoveis) === null) {
      removerFio(prop.id)
      return null
    }
    let fio = fios.get(prop.id)
    if (fio !== undefined && (fio.tipo !== tipo || fio.no.destroyed)) {
      removerFio(prop.id)
      fio = undefined
    }
    if (fio === undefined) {
      fio = criarFioNoPalco(prop.id, tipo, formasDoFio(), faseDaFogueira(prop.id))
      fios.set(prop.id, fio)
    }
    posicionarFio(fio, prop, tela.cameraScale)
    aplicarPoseDoFio(fio, poseDoFio(animacaoDoFio(fio.tipo), agora(), fio.fase, parada))
    return fio.no
  }

  function removerVento(id: string): void {
    const vento = ventos.get(id)
    if (vento === undefined) return
    ventos.delete(id)
    if (!vento.no.destroyed) vento.no.destroy({ children: true })
  }

  /** O nó das pás de um objeto de vento (`null` = sem tamanho nem posição: o nó que havia sai). */
  function colocarVento(prop: PropDaChama, tipo: VentoNoPalco['tipo']): Container | null {
    let vento = ventos.get(prop.id)
    // Trocou de tipo (o moinho virou cata-vento) ou de forma (o Clássico virou Torre): outras pás, outro nó.
    if (vento !== undefined && (vento.tipo !== tipo || vento.no.destroyed)) {
      removerVento(prop.id)
      vento = undefined
    }
    if (vento === undefined) {
      vento = criarVentoNoPalco(prop.id, tipo, formasDoVento(), faseDaFogueira(prop.id))
      ventos.set(prop.id, vento)
    }
    if (!posicionarVento(vento, prop)) {
      removerVento(prop.id)
      return null
    }
    aplicarAnguloDasPas(vento, agora(), parada)
    return vento.no
  }

  /** O nó da água de um chafariz (`null` = desligada ou sem tamanho: o nó que havia sai). */
  function colocarAgua(prop: PropDaChama, tela: TelaDasChamas): Container | null {
    const medidas = aguaCorrendo(prop)
    if (medidas === null || !Number.isFinite(prop.x) || !Number.isFinite(prop.y)) {
      removerAgua(prop.id)
      return null
    }
    let agua = aguas.get(prop.id)
    if (agua === undefined || agua.no.destroyed) {
      agua = criarAguaNoPalco(prop.id, formasDaAgua(), medidas, faseDaFogueira(prop.id))
      aguas.set(prop.id, agua)
    }
    posicionarAgua(agua, prop, medidas, tela.cameraScale)
    aplicarPoseDaAgua(agua, poseDaAgua(agora(), agua.fase, parada))
    return agua.no
  }

  function entrarNoRelogio(): void {
    if (noRelogio || movimento === undefined) return
    noRelogio = true
    conferidoEm = agora()
    movimento.ticker.add(passo)
  }

  function sairDoRelogio(): void {
    if (!noRelogio || movimento === undefined) return
    noRelogio = false
    movimento.ticker.remove(passo)
  }

  function parar(): void {
    parada = true
    for (const chama of chamas.values()) {
      aplicar(chama, POSE_FIXA)
      aplicarExtras(chama, 0, true)
    }
    for (const agua of aguas.values()) if (!agua.no.destroyed) aplicarPoseDaAgua(agua, POSE_FIXA_DA_AGUA)
    for (const fio of fios.values()) if (!fio.no.destroyed) aplicarPoseDoFio(fio, POSE_PARADA_DO_FIO)
    for (const vento of ventos.values()) if (!vento.no.destroyed) aplicarAnguloDasPas(vento, 0, true)
    for (const movel of mexem.values()) if (!movel.no.destroyed) aplicarPoseDoMovel(movel, 0, true)
    luzes.parar()
    maquinas.parar()
    sairDoRelogio()
    avisar()
  }

  function passo(): void {
    const t = agora()
    if (Math.abs(t - conferidoEm) >= CONFERIR_MOVIMENTO_MS) {
      conferidoEm = t
      if (movimento === undefined || movimento.reducedMotion()) {
        parar()
        return
      }
    }
    for (const [id, chama] of chamas) {
      // O palco morreu antes do desmonte (não devia): esquece a chama em vez de mexer em nó destruído.
      if (chama.no.destroyed) {
        chamas.delete(id)
        continue
      }
      // As de trás primeiro: a pose do quadro é uma só, e a principal a reescreve por último.
      aplicarExtras(chama, t, false)
      aplicar(chama, escreverPose(t, chama.fase, poseDoQuadro))
    }
    for (const [id, agua] of aguas) {
      if (agua.no.destroyed) {
        aguas.delete(id)
        continue
      }
      aplicarPoseDaAgua(agua, escreverPoseDaAgua(t, agua.fase, poseDaAguaDoQuadro))
    }
    for (const [id, fio] of fios) {
      if (fio.no.destroyed) {
        fios.delete(id)
        continue
      }
      aplicarPoseDoFio(fio, escreverPoseDoFio(animacaoDoFio(fio.tipo), t, fio.fase, poseDoFioDoQuadro))
    }
    let girando = false
    for (const [id, vento] of ventos) {
      if (vento.no.destroyed) {
        ventos.delete(id)
        continue
      }
      if (!vento.girando) continue
      girando = true
      aplicarAnguloDasPas(vento, t, false)
    }
    let mexendo = false
    for (const [id, movel] of mexem) {
      if (movel.no.destroyed) {
        mexem.delete(id)
        continue
      }
      if (!andaAlgo(movel)) continue
      mexendo = true
      aplicarPoseDoMovel(movel, t, false)
    }
    // Depois das peças: a lente do holofote lê o giro da cabeça neste mesmo quadro.
    const luzAndando = [luzes.passo(t), maquinas.passo(t), colosso.passo(t, mexem.values())].includes(true)
    if (chamas.size === 0 && aguas.size === 0 && fios.size === 0 && !girando && !mexendo && !luzAndando) {
      sairDoRelogio()
      avisar()
    }
  }

  // A HORA DA CENA mudou (31/12/2026): os ponteiros dos relógios partem para ela.
  const largarAHora = aoMudarAHora(() => {
    let mudou = false
    for (const movel of mexem.values()) {
      if (movel.hora === null || movel.no.destroyed) continue
      aplicarPoseDoMovel(movel, agora(), parada)
      mudou = true
    }
    if (mudou) acertarRelogio()
  })

  return {
    colocar(prop, tela) {
      // O mestre trocou o tipo de uma peça com luz (o radar virou antena, a luminária virou chafariz): a luz da peça de antes sai já. O objeto
      // continua no mapa, e o `podar` não a tiraria.
      // O dirigível e o letreiro déco são máquinas e têm letra: o nome vai no nó da máquina, por cima dela.
      const temNome = lugarDoLetreiro(prop.mobilia, prop.mobiliaVersao) !== undefined
      const temLuzPropria = ehLuminoso(prop.mobilia) && (temNome || !ehMovelQueMexe(prop.mobilia))
      if (!temLuzPropria) luzes.remover(prop.id)
      const temEfeitoAgora = efeitosDaVersao(prop.mobilia, prop.mobiliaVersao) !== null
      if (!temEfeitoAgora) maquinas.remover(prop.id)
      // O chafariz tem água, não chama (e o que era fogueira e virou chafariz leva a chama embora).
      if (ehChafariz(prop.mobilia)) {
        remover(prop.id)
        removerVento(prop.id)
        removerFio(prop.id)
        removerQueMexe(prop.id)
        return colocarAgua(prop, tela)
      }
      removerAgua(prop.id)
      // A saída de esgoto e a fonte de parede têm o fio de água, não chama nem pás.
      if (ehTipoComFioDeAgua(prop.mobilia)) {
        remover(prop.id)
        removerVento(prop.id)
        removerQueMexe(prop.id)
        return colocarFio(prop, tela)
      }
      removerFio(prop.id)
      // Os objetos de vento têm pás, não chama nem água.
      if (ehMovelDeVento(prop.mobilia)) {
        remover(prop.id)
        removerQueMexe(prop.id)
        // O desenho das pás: o do tipo, ou as 6 velas do moinho de torre (03/11/2026).
        return colocarVento(prop, desenhoDoVento(prop.mobilia, prop.mobiliaForma))
      }
      removerVento(prop.id)
      // A máquina: as peças que mexem e, por cima, o que acende nela.
      if (temEfeitos(prop.mobilia)) {
        remover(prop.id)
        const sobe = sobeNaTela(prop, tela.vistaDosMoveis)
        // O cano reto e a peça quebrada não têm o que mexer nem acender: nenhum nó para eles, fora o nome de quem tem um.
        if (!temEfeitoAgora) {
          removerQueMexe(prop.id)
          return temNome ? luzes.colocar(prop, agora(), parada, sobe) : null
        }
        const pecas = ehMovelQueMexe(prop.mobilia) ? colocarQueMexe(prop, tela) : null
        const cabeca = mexem.get(prop.id)
        const giro = cabeca === undefined ? null : { deAgora: () => cabeca.pecas[0]?.pivo.rotation ?? 0, anda: vezesDoGiro(prop) !== 0 }
        const no = maquinas.juntar(prop, pecas, giro, agora(), parada, sobe)
        const nome = temNome ? luzes.colocar(prop, agora(), parada, sobe) : null
        if (no !== null && nome !== null) no.addChild(nome)
        return no ?? nome
      }
      // Os móveis que mexem (as peças e o vapor) não têm chama.
      if (ehMovelQueMexe(prop.mobilia)) {
        remover(prop.id)
        return colocarQueMexe(prop, tela)
      }
      removerQueMexe(prop.id)
      // As luzes que andam e o letreiro não têm chama.
      if (temLuzPropria) {
        remover(prop.id)
        return luzes.colocar(prop, agora(), parada, sobeNaTela(prop, tela.vistaDosMoveis))
      }
      const forma = chamaDoMovel(prop)
      if (forma === null || !Number.isFinite(prop.x) || !Number.isFinite(prop.y)) {
        remover(prop.id)
        return null
      }
      let chama = chamas.get(prop.id)
      // Trocou de tipo (fogueira virou lareira): outro número de línguas, outro nó. Trocou a cor (a versão): outro nó.
      const cor = corDaChamaDoMovel(prop)
      if (chama !== undefined && (chama.extras.length !== forma.extras.length || chama.cor !== cor)) remover(prop.id)
      chama = chamas.get(prop.id)
      if (chama === undefined || chama.no.destroyed) {
        chama = criar(prop.id, forma.extras.length, cor)
        chamas.set(prop.id, chama)
      }
      const centro = { x: prop.x, y: prop.y }
      const giro = rotationTrig(prop.rotation ?? 0)
      const ancora = rotatePointAround({ x: prop.x + forma.ancora.x, y: prop.y + forma.ancora.y }, centro, giro)
      // As línguas de trás: a base gira com o objeto (a lenha), a língua fica em pé.
      forma.extras.forEach((extra, i) => {
        const lingua = chama.extras[i]
        const base = rotatePointAround({ x: prop.x + forma.ancora.x + extra.dx, y: prop.y + forma.ancora.y + extra.dy }, centro, giro)
        lingua.borda.position.set(base.x - ancora.x, base.y - ancora.y)
        lingua.miolo.position.set(base.x - ancora.x, base.y - ancora.y)
        lingua.altura = extra.altura
        lingua.fase = extra.fase
      })
      // Na 3/4 a chama sobe com a lenha, sempre para cima na tela (não gira com a fogueira).
      chama.no.position.set(ancora.x, ancora.y + forma.desvio + deslocamentoDaChama(prop, tela.vistaDosMoveis))
      chama.altura = forma.altura
      const escala = Number.isFinite(tela.cameraScale) && tela.cameraScale > 0 ? tela.cameraScale : 1
      const raio = Math.max(RAIO_MINIMO_DA_FAGULHA_EM_PX / escala, RAIO_DA_FAGULHA * Math.min(prop.width, prop.height))
      for (const fagulha of chama.fagulhas) fagulha.scale.set(raio / RAIO_DE_REFERENCIA)
      const t = agora()
      aplicarExtras(chama, t, parada)
      aplicar(chama, poseDaChama(t, chama.fase, parada))
      return chama.no
    },
    podar(presentes) {
      for (const id of [...chamas.keys()]) if (!presentes.has(id)) remover(id)
      for (const id of [...aguas.keys()]) if (!presentes.has(id)) removerAgua(id)
      for (const id of [...fios.keys()]) if (!presentes.has(id)) removerFio(id)
      for (const id of [...ventos.keys()]) if (!presentes.has(id)) removerVento(id)
      for (const id of [...mexem.keys()]) if (!presentes.has(id)) removerQueMexe(id)
      luzes.podar(presentes)
      maquinas.podar(presentes)
      const reduzido = movimento === undefined || movimento.reducedMotion()
      if (reduzido) {
        // Passou a pedir menos movimento: a chama (e a água, e as pás) para na pose fixa, uma vez.
        if (!parada) parar()
      } else {
        parada = false
        acertarRelogio()
      }
      avisar()
    },
    destruir() {
      destruidas = true
      largarAHora()
      sairDoRelogio()
      maquinas.destruir()
      for (const id of [...mexem.keys()]) removerQueMexe(id)
      luzes.destruir()
      for (const id of [...chamas.keys()]) remover(id)
      for (const id of [...aguas.keys()]) removerAgua(id)
      for (const id of [...fios.keys()]) removerFio(id)
      for (const id of [...ventos.keys()]) removerVento(id)
      if (contextosDoFio !== null) {
        destruirFormasDoFio(contextosDoFio)
        contextosDoFio = null
      }
      if (contextosDoVento !== null) {
        destruirFormasDoVento(contextosDoVento)
        contextosDoVento = null
      }
      if (contextosDaAgua !== null) {
        destruirFormasDaAgua(contextosDaAgua)
        contextosDaAgua = null
      }
      for (const formasDaCor of contextos.values()) {
        formasDaCor.borda.destroy()
        formasDaCor.miolo.destroy()
        formasDaCor.fagulha.destroy()
      }
      contextos.clear()
      avisar()
    },
  }
}

/**
 * Tela do JOGADOR: todas as chamas numa camada só (logo acima das silhuetas),
 * dos mesmos objetos que a silhueta desenha — já recortados pela visão, então
 * fogueira que sai da visão leva a chama junto. Devolve quantas chamas há.
 */
export function sincronizarChamas(chamas: Pick<ChamasDasFogueiras, 'colocar' | 'podar'>, camada: Container, props: readonly PropDaChama[], tela: TelaDasChamas): number {
  const presentes = new Set<string>()
  for (const prop of props) {
    const no = chamas.colocar(prop, tela)
    if (no === null) continue
    presentes.add(prop.id)
    if (no.parent !== camada) camada.addChild(no)
  }
  chamas.podar(presentes)
  return presentes.size
}
