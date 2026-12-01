import { Container, Sprite, Graphics, Text, Assets, Texture, type Ticker } from 'pixi.js'
import { convertFileSrc } from '@tauri-apps/api/core'
import { theme } from '../theme'
import { createTokenGlides, stepGlides, syncGlide, type GlidePoint } from '../player/tokenGlide'
import { curvaDePeso } from '../puzzles/estatuas/deslizeDaEstatua'
import { mesmaMarca, type MarcaDaFichaNoCampo } from '../lib/batalha/marcasNoCampo'
import { ALVO_PARADO_ALPHA, alphaDoPulso, BRASA, corDoLado, desenharAnel, desenharCantos, desenharLado, desenharSinalDoLado, raioDoAnel } from './drawMarcasDoCampo'
import type { Token, WatchAlert } from '../types/map'
import {
  SECRET_ITEM_ALPHA,
  SELECTION_COLOR,
  TOKEN_FRAME_COLOR,
  TOKEN_FRAME_WIDTH,
  TURN_RING_BEAT_EVERY_MS,
  TURN_RING_BEAT_MIN_ALPHA,
  TURN_RING_BEAT_MS,
  TURN_RING_BEAT_SCALE,
  TURN_RING_PULSE_FROM_SCALE,
} from './constants'
import { drawTokenCircle, tokenCircleRadius } from './drawTokens'
import { drawTokenHealthBar, HEALTH_BAR_LABEL, tokenLabelTop } from './drawTokenHealth'
import type { HealthAmount } from '../lib/tokenHealth'
import { mesmaVida, type VidaDaFicha, type VidasDaCena } from '../lib/vidaDaFicha'
import { parseHexColor, tokenFillColor } from '../lib/tokenColor'
import { isHidden, rotationToRadians } from '../lib/itemTransform'
import { isTokenPhotoData, tokenPhotoLabel, tokenPhotoRef } from '../lib/tokenPhoto'
import {
  criarTextoDosSelos,
  escalarTextoDosSelos,
  fitPhotoSprite,
  pintarTextoDosSelos,
  textoDosSelosNaFicha,
  texturaDaForma,
  textureFromDataUrl,
  type FotosDaForma,
  type SelosNasFichas,
} from './tokenPhotoSprite'
import { useToastStore } from '../stores/toastStore'
import { screenLabelSizing } from './screenLabel'
import { tokenConditionsOf } from '../lib/tokenConditions'
import { condicoesPropriasOf } from '../lib/condicoesProprias'
import { CONDITION_MARKS_LABEL, drawTokenConditions } from './drawTokenConditions'
import { WATCH_ALERT_LABEL, drawWatchAlert } from './drawNpcWatch'
import { estaCongelada } from '../lib/congelar'
import { drawFrostBadge } from './drawTokenFrozen'
import { faseDoMarcador } from './drawMarcadorDeContinente'
import { descidaDosNomes, type NomeNoMapa } from '../lib/nomesEncostados'
import { criarVistaDoMarcador, escalarVistaDoMarcador, pintarVistaDoMarcador, posarVistaDoMarcador, type VistaDoMarcador } from './vistaDoMarcador'
import { lerAura } from '../lib/auras'
import { criarAurasNoMapa } from './auras/vistaDaAura'

/** Token "Oculto no editor": fantasma bem transparente, mas ainda clicável. */
const HIDDEN_TOKEN_GHOST_ALPHA = 0.3
const GHOST_DASH_COUNT = 16
const GHOST_OUTLINE_WIDTH = 2
const GHOST_OUTLINE_COLOR = 0xffffff

/**
 * VOLTO JÁ: o disco (círculo ou foto) da ficha de quem saiu da mesa apaga até
 * aqui. Só o disco: o selo e o nome continuam nítidos, e é o selo que diz o
 * porquê — apagado sozinho se confundiria com a ficha oculta.
 */
export const AWAY_TOKEN_ALPHA = 0.55
/** Centro do selo, em fração do raio, no alto à direita do disco. */
const AWAY_SEAL_OFFSET = 0.75
/** Raio do selo em fração do raio da ficha, com piso para ficha pequena. */
const AWAY_SEAL_SCALE = 0.32
const AWAY_SEAL_MIN_RADIUS = 5
/** Selo no estilo do mapa: disco escuro chapado com linha fina clara, e o "pausa" dentro. */
const AWAY_SEAL_FILL = 0x1a1a1a
const AWAY_SEAL_LINE = 0xe8e8e8
const AWAY_SEAL_LINE_WIDTH = 1.5

/**
 * Selo de ausente do Volto já: disco pequeno no alto à direita com duas
 * barras de "pausa". Desenhado no anel da ficha, sem filho novo no wrapper.
 */
function drawAwaySeal(graphics: Graphics, radius: number): void {
  const sealRadius = Math.max(AWAY_SEAL_MIN_RADIUS, radius * AWAY_SEAL_SCALE)
  const cx = radius * AWAY_SEAL_OFFSET
  const cy = -radius * AWAY_SEAL_OFFSET
  const barWidth = sealRadius * 0.28
  const barHeight = sealRadius * 0.9
  graphics
    .circle(cx, cy, sealRadius)
    .fill({ color: AWAY_SEAL_FILL })
    .stroke({ width: AWAY_SEAL_LINE_WIDTH, color: AWAY_SEAL_LINE })
    .rect(cx - barWidth * 1.5, cy - barHeight / 2, barWidth, barHeight)
    .rect(cx + barWidth * 0.5, cy - barHeight / 2, barWidth, barHeight)
    .fill({ color: AWAY_SEAL_LINE })
}

const NO_AWAY_TOKENS: ReadonlySet<string> = new Set()

/**
 * Ficha OCULTA PARA JOGADORES (`secret` — escondida pelo mestre ou pelo pedido
 * de esconder-se): o mesmo tracejado claro e fino, mas POR FORA do disco, a
 * esta folga em px de mundo. Por fora para não se confundir com o fantasma do
 * "Oculto no editor" (tracejado na borda) e para continuar visível sobre a foto.
 */
const SECRET_RING_GAP = 4

/** Contorno tracejado: metade de cada fatia do círculo é traço, metade é vão. */
function strokeDashedCircle(graphics: Graphics, radius: number): void {
  const slice = (Math.PI * 2) / GHOST_DASH_COUNT
  for (let i = 0; i < GHOST_DASH_COUNT; i++) {
    const start = i * slice
    graphics.moveTo(Math.cos(start) * radius, Math.sin(start) * radius)
    graphics.arc(0, 0, radius, start, start + slice / 2)
  }
  graphics.stroke({ width: GHOST_OUTLINE_WIDTH, color: GHOST_OUTLINE_COLOR })
}

/** Fonte do nome do token em px de mundo; na tela nunca abaixo de 11 px (screenLabel.ts). */
export const TOKEN_LABEL_FONT_SIZE = 12

/**
 * FICHA NA MÃO — quanto a ficha cresce enquanto o mestre a arrasta: sai da
 * mesa sem cobrir a vizinha. É o que diferencia "segurando" de "selecionada"
 * (o anel amarelo já diz a segunda).
 */
export const TOKEN_LIFT_SCALE = 1.06
/** Pegar responde no tempo curto do tema; assentar, no base — um pouco mais calmo. */
const TOKEN_LIFT_MS = Number.parseFloat(theme.motion.fast)
const TOKEN_SETTLE_MS = Number.parseFloat(theme.motion.base)

/**
 * ANEL DA VEZ (batalha F1, decisão Q4) — quando a vez passa, o anel chega de
 * fora, maior e transparente, e fecha sobre a ficha seguinte: o olho vai
 * direto para quem joga, mesmo num mapa cheio. Enquanto é a vez, uma batida
 * curta a cada `TURN_RING_BEAT_EVERY_MS`, contada por um `setTimeout` — o
 * relógio de quadros do Pixi só roda durante a chegada e a batida, nunca o
 * tempo todo. Movimento reduzido: só o anel parado.
 */
const TURN_RING_PULSE_MS = Number.parseFloat(theme.motion.base)
/** Nome (`Container.label`) do anel da vez no wrapper — é por ele que um teste o acha. */
export const TURN_RING_LABEL = 'vez'

/** Uma animação do anel em curso: a chegada (vez trocou) ou a batida (a vez continua). */
interface PulsoDaVez {
  id: string
  start: number
  tipo: 'chegada' | 'batida'
}

/** O anel da vez num ponto da chegada: `k` 0 = de fora, transparente; 1 = assentado. */
function poseDaChegada(ring: Graphics, k: number): void {
  ring.scale.set(TURN_RING_PULSE_FROM_SCALE + (1 - TURN_RING_PULSE_FROM_SCALE) * k)
  ring.alpha = k
}

/** O anel num ponto da batida: cresce e apaga até o meio, e volta. `t` 0 e 1 = parado. */
function poseDaBatida(ring: Graphics, t: number): void {
  const onda = Math.sin(Math.PI * t)
  ring.scale.set(1 + (TURN_RING_BEAT_SCALE - 1) * onda)
  ring.alpha = 1 - (1 - TURN_RING_BEAT_MIN_ALPHA) * onda
}

/**
 * O que o renderer precisa para animar. Sem isto (exportação de imagem,
 * testes), nada anima: a ficha vai direto ao estado final.
 */
export interface TokensMotion {
  /** O relógio de quadros do Pixi (`app.ticker`): o renderer só se inscreve enquanto alguma ficha anima. */
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `prefers-reduced-motion`, lido quando uma animação vai começar — a pessoa pode mudar com o app aberto. */
  reducedMotion: () => boolean
  /** Agora, em ms. Padrão `performance.now()`, o relógio do deslize (`player/tokenGlide.ts`). */
  now?: () => number
  /**
   * AURA DA FICHA (`pixi/auras/`): o relógio CRU (`app.ticker`, não o do
   * desenho sob pedido) e o tamanho da tela. A aura bate nele só enquanto
   * alguma ficha tem aura acesa, e só pinta a que está à vista: fora da tela
   * nada muda, e a tela não desenha por causa dela. Omitidos = a aura fica no
   * quadro parado da página de prova.
   */
  quadros?: Pick<Ticker, 'add' | 'remove'>
  tela?: () => { width: number; height: number }
}

/**
 * Quem pode deslizar neste desenho. A ficha que o JOGADOR andou desliza do
 * lugar antigo ao novo, como na tela dele; a que o MESTRE mexeu (arrasto,
 * setas, desfazer) continua indo direto, porque foi a mão dele que a pôs lá.
 */
export interface TokenGlideContext {
  /** Identidade da cena desenhada: troca de cena não atravessa a tela. */
  sceneId: string
  /** Fichas que o jogador acabou de mover (`lib/movimentoRemoto.ts`). */
  remoteMoveIds: ReadonlySet<string>
  /** ESTÁTUAS NO MAPA: as que empurram ou puxam uma estátua agora andam na curva da pedra, junto com ela. */
  pesadas?: ReadonlySet<string>
}

export interface TokensRenderer {
  /**
   * `cameraScale` omitido mantém o último zoom informado.
   * `awayTokenIds`: as fichas de quem está no Volto já, que levam o selo de
   * ausente; omitido = nenhuma (a exportação de imagem não leva estado da sessão).
   * `glide`: quem pode deslizar; omitido = tudo no lugar final, e deslize em
   * curso termina já (a exportação de imagem sai com as fichas paradas).
   * `pinos`: MAPA DE CONTINENTE — a cor (`#rrggbb`) de cada ficha de jogador,
   * que é desenhada como o pino no lugar do disco (`lib/marcadorDeContinente.ts`):
   * só o nome embaixo, sem vida nem condições. Omitido = nenhuma.
   * `vidas`: BARRA DE VIDA — a vida da ficha do sistema ligada a cada token
   * (`lib/vidaDaFicha.ts`, `vidasDaCena`); o mestre vê a de toda ficha ligada.
   * Omitido = nenhuma barra. `Token.health` (a vida antiga do token) não é lido.
   * `noDaFicha`: CAMADAS (fatia 3b) — o nó da pilha da camada de cada ficha; a
   * vista dela muda de nó (o cache segue um só). Omitido = tudo em `container`.
   * `vezTokenId`: BATALHA F1 — a ficha da vez, que ganha o anel da vez (e o
   * pulso, com `motion`). Omitido = nenhuma (fora de batalha, exportação).
   * `fotoDaForma`: BATALHA F3 — por tokenId, a imagem da forma ligada (src já
   * pronto: embutida ou URL da mídia), que vence a foto do token enquanto vale.
   * `selos`: BATALHA F3 — por tokenId, os selos da ficha ("ATORDOADO 2"),
   * escritos logo acima do disco. Omitidos = nenhum (fora de batalha, exportação).
   * `alertas`: OLHOS DO GUARDA — por tokenId do guarda, a marca "?" ou "!" de
   * quem tem ficha de jogador no olhar (`alertasNoEditor`), no balão do alto à
   * direita. Omitido = nenhuma (exportação: a imagem é do mapa, não da sessão).
   * `campo`: CAMPO DE BATALHA (19/11) — por tokenId, o lado (anel fino na cor do
   * time e o sinal no nome), o anel tracejado de quem espera o contra-ataque e
   * os cantos do alvo (`lib/batalha/marcasNoCampo.ts`). Omitido = nenhuma.
   *
   * Só repinta a ficha cuja pintura mudou (`TokenPaint`); a outra só anda.
   * Devolve quantos nomes nasceram ou trocaram de texto neste desenho: só
   * então a resolução do texto precisa ser refeita (`syncWorldTextResolution`
   * percorre o mundo inteiro, e o arrasto chama `draw` a cada passo).
   */
  draw: (
    container: Container,
    tokens: Token[],
    gridSize: number,
    selectedTokenId?: string | null,
    cameraScale?: number,
    awayTokenIds?: ReadonlySet<string>,
    glide?: TokenGlideContext,
    pinos?: ReadonlyMap<string, string>,
    vidas?: VidasDaCena,
    noDaFicha?: (token: Token) => Container,
    vezTokenId?: string | null,
    fotoDaForma?: FotosDaForma,
    selos?: SelosNasFichas,
    alertas?: ReadonlyMap<string, WatchAlert>,
    campo?: ReadonlyMap<string, MarcaDaFichaNoCampo>,
  ) => number
  /** Só o zoom mudou: reescala e mostra/esconde os nomes e o tamanho dos pinos, sem redesenhar os tokens. */
  setCameraScale: (cameraScale: number) => void
  /**
   * A ficha na mão do mestre (`null` = soltou): ela cresce até
   * `TOKEN_LIFT_SCALE` e, solta, assenta. Chamar no primeiro passo em que a
   * ficha anda, nunca no apertar: clique de seleção não pulsa. A ficha na mão
   * também nunca desliza atrás do ponteiro.
   */
  levantar: (tokenId: string | null) => void
  /** Desmonte: sai do relógio de quadros e esquece toda animação em curso. */
  cancelarAnimacoes: () => void
  /** D4 da batalha (`pixi/impactoNasFichas.ts`): o invólucro desenhado da ficha, para o recuo e o tombo. */
  involucroDe?: (tokenId: string) => Container | null
  /**
   * CAMPO DE BATALHA: a ficha sob o mouse (`null` = nenhuma). Na batalha a
   * barra de vida só aparece com o mouse em cima ou logo depois de mudar.
   */
  mostrarVidaDe?: (tokenId: string | null) => void
}

/** Escala do wrapper indo de `from` a `to` (levantar e assentar). */
interface ScaleTween {
  from: number
  to: number
  start: number
  duration: number
}

const NO_REMOTE_MOVES: ReadonlySet<string> = new Set()
const NO_PINS: ReadonlyMap<string, string> = new Map()
const SEM_VIDAS: VidasDaCena = new Map()
const SEM_FORMAS: FotosDaForma = new Map()
const SEM_SELOS: SelosNasFichas = new Map()
const SEM_ALERTAS: ReadonlyMap<string, WatchAlert> = new Map()
const SEM_CAMPO: ReadonlyMap<string, MarcaDaFichaNoCampo> = new Map()
/** O alvo que espera a reação pisca em degraus (~7 por segundo), não a cada quadro: cada mudança redesenha a tela. */
const DEGRAU_DO_PULSO_MS = 140
/** CAMPO DE BATALHA: quanto a barra de vida fica à vista depois de mudar (o golpe que entrou). */
const VIDA_NA_HORA_MS = 2600
/** O sinal do lado no nome: raio e vão até o nome, em px de tela (escalados como o nome). */
const SINAL_RAIO = 3.5
const SINAL_VAO = 5

/** Anel de seleção no chão do pino, em px de tela: a elipse de um anel deitado, na mesma inclinação do pino. */
const MARCADOR_SELECAO_RX = 15
const MARCADOR_SELECAO_RY = 6

/** Responde já e assenta no fim, como o degrau de zoom do jogador (`player/playerZoom.ts`). */
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/** Fração andada de uma animação, entre 0 e 1. */
function progressOf(start: number, duration: number, now: number): number {
  if (duration <= 0) return 1
  return Math.min(1, Math.max(0, (now - start) / duration))
}

/**
 * Tudo o que a pintura de uma ficha leu. Igual ao da última pintura = nada a
 * limpar nem a refazer: a ficha só anda. Cada Graphics limpo refaz a geometria
 * e obriga o Pixi a refazer os lotes do grupo de render — com 800 fichas, um
 * arrasto de 30 passos limpava ~75 mil (medido no dev, 01/10/2026).
 *
 * A ficha entra pela REFERÊNCIA: a store troca o objeto a cada mudança e
 * conserva o das fichas que não mudaram (`moveTokenLive`, `setTokenPosition`),
 * então a referência cobre todo campo que o desenho lê — cor, foto, tamanho,
 * giro, nome, condições, oculta, secreta, congelada. O resto vem de fora da
 * ficha: a grade (raio), a seleção, o Volto já e a vida da ficha do
 * sistema (comparada por VALOR: o mapa de vidas é refeito a cada desenho). O
 * zoom não entra: ele só muda a escala do nome, refeita a cada `draw` e em `setCameraScale`.
 */
interface TokenPaint {
  token: Token
  gridSize: number
  selected: boolean
  /** A ficha da vez (anel da vez). */
  isTurn: boolean
  away: boolean
  /** MAPA DE CONTINENTE: a cor do pino; `null` = disco ou foto de sempre. */
  pino: string | null
  /** BARRA DE VIDA: a vida da ficha ligada; `null` = sem barra. */
  vida: VidaDaFicha | null
  /** BATALHA F3: a imagem da forma que vence a foto; `null` = a foto (ou o disco) de sempre. */
  forma: string | null
  /** BATALHA F3: o texto dos selos ("ATORDOADO 2"); `''` = nenhum. */
  selos: string
  /** OLHOS DO GUARDA: a marca do guarda que tem ficha de jogador no olhar; `null` = nenhuma. */
  alerta: WatchAlert | null
  /** CAMPO DE BATALHA: o lado, o anel e o alvo da ficha; `null` = fora da batalha. */
  campo: MarcaDaFichaNoCampo | null
}

/** A última pintura da ficha ainda vale para estas entradas? */
function paintIsCurrent(painted: TokenPaint | null, agora: TokenPaint): boolean {
  return (
    painted !== null &&
    painted.token === agora.token &&
    painted.gridSize === agora.gridSize &&
    painted.selected === agora.selected &&
    painted.isTurn === agora.isTurn &&
    painted.away === agora.away &&
    painted.pino === agora.pino &&
    painted.forma === agora.forma &&
    painted.selos === agora.selos &&
    painted.alerta === agora.alerta &&
    mesmaMarca(painted.campo, agora.campo) &&
    mesmaVida(painted.vida, agora.vida)
  )
}

interface TokenEntry {
  /** Único filho que este renderer adiciona a `container` por token — carrega
   *  o visual (sprite OU graphics, nunca os dois), o anel de seleção, o
   *  rótulo de nome e as marcas de condição como filhos internos, e é
   *  posicionado em (token.x, token.y)
   *  inteiro. Mantém `container.children.length === tokens.length` sempre,
   *  mesmo quando o token troca de "círculo" pra "imagem" e vice-versa. */
  wrapper: Container
  sprite: Sprite | null
  /** Máscara circular do `sprite`: é ela que faz a foto sair RECORTADA no
   *  círculo em vez de ocupar o quadrado inteiro, cantos inclusive. Vive junto
   *  do sprite (nasce e morre com ele). */
  photoMask: Graphics | null
  graphics: Graphics | null
  ring: Graphics
  /** Anel da VEZ (`TURN_RING_*`): Graphics próprio, e não um traço a mais em
   *  `ring`, porque é ele que pulsa (escala e transparência). Nasce só na
   *  ficha da vez, logo acima de `ring`, e morre quando a vez sai: as outras
   *  fichas continuam com os filhos de sempre. */
  turnRing: Graphics | null
  /** Barra de vida sob o disco (`pixi/drawTokenHealth.ts`). Nasce só na
   *  ficha que TEM vida e morre quando a vida sai: ficha sem vida continua
   *  com os mesmos 4 filhos (visual, anel, nome, marcas) de antes da barra existir. */
  bar: Graphics | null
  label: Text
  /** O y do nome embaixo do disco (`tokenLabelTop`), sem o desvio do vizinho: `separarNomes` desce dele uma linha. */
  nomeTopo: number
  /** Marcas de condição (envenenado, caído...) em cima da ficha. Existe
   *  sempre, vazia quando não há condição — é o último slot desenhado, por
   *  cima do disco, do anel e do nome. Filha do wrapper e não do visual: o
   *  disco gira com `Token.rotation`, a marca fica em pé. */
  marks: Graphics
  /** BATALHA F3: os selos da ficha ("ATORDOADO 2") acima do disco. Nasce só
   *  na primeira vez que a ficha ganha selo e depois só se esvazia (`Text`
   *  nunca é destruído no meio da sessão): ficha sem selo continua com os
   *  filhos de sempre. */
  selos: Text | null
  /** OLHOS DO GUARDA: o balão "?" / "!" do guarda (`pixi/drawNpcWatch.ts`).
   *  Nasce só no guarda que tem ficha de jogador no olhar e morre quando ela
   *  sai: as outras fichas continuam com os filhos de sempre. */
  alerta: Graphics | null
  /** CAMPO DE BATALHA: os cantos do alvo na casa. Nasce só no alvo e morre quando ele sai. */
  cantos: Graphics | null
  /** CAMPO DE BATALHA: o ponto ou o losango do lado, à esquerda do nome. Nasce na primeira ficha com lado. */
  sinal: Graphics | null
  /** A ficha tem lado agora (o sinal aparece quando o nome aparece). */
  temSinal: boolean
  /** `Token.image` já carregado no `sprite` atual, ou null enquanto nenhuma
   *  imagem foi carregada ainda (token sem imagem, ou sprite recém-criado). */
  loadedSrc: string | null
  /** `Token.imageData` que acompanhava a foto carregada. É a TESTEMUNHA DO
   *  CONTEÚDO: `loadedSrc` sozinho não serve porque trocar a foto grava por
   *  cima do MESMO arquivo (`token_<id>_original.<ext>`, lib/imageImport.ts) e
   *  o caminho fica idêntico dos dois lados da troca. A cópia embutida é
   *  derivada dos BYTES da foto escolhida (lib/tokenPhoto.ts), então muda
   *  junto com o conteúdo. */
  loadedData: string | null
  /** Última URL de ARQUIVO que este token entregou ao `Assets.load` (o caminho
   *  já passado por `convertFileSrc`); null enquanto ele nunca carregou foto de
   *  arquivo, ou depois de perder a imagem. Foto embutida não passa pelo
   *  `Assets` e não mexe aqui. É por este campo que se sabe QUANDO o cache do
   *  Pixi precisa ser descarregado — ver `textureDoArquivo`. */
  loadedUrl: string | null
  /** Incrementado a cada novo Assets.load disparado para este token. O
   *  callback assíncrono só aplica a textura se o contador não mudou nesse
   *  meio-tempo — protege contra: (a) o token trocar de imagem de novo antes
   *  do primeiro load terminar (a textura antiga vence por engano) e (b) o
   *  próprio token ser removido do mapa antes do load terminar. */
  loadToken: number
  /** O que a última pintura leu (`TokenPaint`); null antes da primeira. */
  painted: TokenPaint | null
  /** MAPA DE CONTINENTE: o pino (`pixi/vistaDoMarcador.ts`). Nasce na primeira
   *  vez que a ficha vira pino e fica escondido quando ela volta a ser disco —
   *  o `Text` do nome nunca é destruído no meio da sessão. */
  marcador: VistaDoMarcador | null
  /** Anel de seleção no chão do pino (px de tela, dentro da raiz do pino); nasce junto com ele. */
  marcadorSelecao: Graphics | null
}

/**
 * Cria um renderer de tokens com cache por id, fechado por closure — MESMA
 * lifecycle de createPropsRenderer (pixi/drawProps.ts:10-16): instanciar uma
 * vez dentro do setup() de cada mount do PixiCanvas, NUNCA em escopo de
 * módulo. Um cache em escopo de módulo sobreviveria ao destroy()/remount do
 * StrictMode: o draw() seguinte encontraria entradas cujo `wrapper`/`sprite`
 * já foram destruídos pelo unmount anterior (app.destroy(true, {children:
 * true}) desce recursivamente), tentaria reaproveitá-los em vez de recriar, e
 * o token sumiria da tela sem erro — exatamente o "sprite fantasma" que o
 * comentário de drawProps.ts já documenta para Prop. Instanciado dentro do
 * setup(), o cache nasce vazio a cada mount e o bug não tem como ocorrer.
 *
 * `Token.image === null` desenha o círculo genérico de sempre (drawTokenCircle,
 * idêntico ao antigo drawTokens.ts:10-18). `Token.image !== null` carrega a
 * imagem pelo mesmo pipeline de Prop (convertFileSrc + Assets.load, textura
 * ausente = Texture.EMPTY até o load resolver; load que falha deixa o sprite
 * invisível sem quebrar o resto do mapa, mesmo padrão de createPropsRenderer).
 *
 * `motion` liga as três animações da ficha no mestre — levantar na mão,
 * pulso do anel da vez e deslize do passo do jogador —, todas só de
 * transform/alpha e todas num ticker que só existe enquanto alguma anima.
 * Sem `motion`, nada anima.
 */
export function createTokensRenderer(motion?: TokensMotion): TokensRenderer {
  const cache = new Map<string, TokenEntry>()
  // Onda 2, item 12 — caminho de imagem já avisado, pra não empilhar o
  // mesmo toast de erro a cada `draw()` (chamado a cada mudança relevante do
  // mapa, não só uma vez). Fechado por closure igual `cache`: nasce vazio a
  // cada mount, sem risco do "sprite fantasma" documentado acima. Guarda por
  // CAMINHO, não por token — dois tokens com a mesma imagem quebrada avisam
  // uma vez só, não duas.
  const warnedImagePaths = new Set<string>()
  let lastCameraScale = 1
  /** As fichas do último `draw`: `setCameraScale` separa os nomes de novo com elas. */
  let ultimasFichas: readonly Token[] = []
  /** AURA DA FICHA: as auras acesas, por ficha (`pixi/auras/vistaDaAura.ts`). */
  const auras = criarAurasNoMapa(
    () => lastCameraScale,
    motion?.quadros !== undefined && motion.tela !== undefined ? { quadros: motion.quadros, reducedMotion: motion.reducedMotion, tela: motion.tela } : undefined,
  )

  // ── Animação ──────────────────────────────────────────────────────────
  const clock = motion?.now ?? (() => performance.now())
  /** Levantar/assentar em curso, por id. */
  const scaleTweens = new Map<string, ScaleTween>()
  /** Passos do jogador deslizando (`player/tokenGlide.ts`). */
  const glides = createTokenGlides()
  /** A ficha na mão do mestre (`levantar`). */
  let handId: string | null = null
  /** A cena do último `draw` com deslize: só se desliza dentro da mesma. */
  let lastSceneId: string | null = null
  /**
   * MAPA DE CONTINENTE: os pinos girando agora, por id. Só existem numa cena
   * Continente com movimento liberado: cena Normal (ou movimento reduzido)
   * deixa o conjunto vazio, e o relógio de quadros não roda por causa deles.
   */
  const pinosGirando = new Set<string>()
  let ticking = false
  /** A vez do último `draw`; `undefined` antes do primeiro — abrir o mapa com a vez andando não pulsa a chegada. */
  let lastVez: string | null | undefined = undefined
  /** Chegada ou batida do anel da vez em curso. */
  let pulsoDaVez: PulsoDaVez | null = null
  /** O relógio da próxima batida (fora do Pixi: o ticker não roda entre uma batida e outra). */
  let relogioDaBatida: ReturnType<typeof setTimeout> | null = null
  /** CAMPO DE BATALHA: os alvos esperando a reação, que piscam; e se o pisca está inscrito no relógio cru. */
  const alvosPiscando = new Set<string>()
  let piscando = false
  /** CAMPO DE BATALHA: as fichas da batalha com barra (só na hora), a que está sob o mouse e quando cada vida mudou. */
  const vidaSoNaHora = new Set<string>()
  let vidaSobOMouse: string | null = null
  const vidaMudouEm = new Map<string, number>()
  let relogioDaVida: ReturnType<typeof setTimeout> | null = null

  /** Movimento reduzido ou sem relógio: nada anima, tudo vai ao estado final. */
  function canAnimate(): boolean {
    return motion !== undefined && !motion.reducedMotion()
  }

  function startTicking(): void {
    if (ticking || motion === undefined) return
    ticking = true
    motion.ticker.add(tick)
  }

  function stopTicking(): void {
    if (!ticking || motion === undefined) return
    ticking = false
    motion.ticker.remove(tick)
  }

  /** Um quadro: escala de quem levanta/assenta, o pulso da vez e os deslizes. Parado, solta o relógio. */
  function tick(): void {
    const now = clock()
    for (const [id, tween] of scaleTweens) {
      const entry = cache.get(id)
      if (!entry) {
        scaleTweens.delete(id)
        continue
      }
      const t = progressOf(tween.start, tween.duration, now)
      entry.wrapper.scale.set(tween.from + (tween.to - tween.from) * easeOutCubic(t))
      if (t >= 1) scaleTweens.delete(id)
    }
    if (glides.size > 0) {
      for (const { id, x, y } of stepGlides(glides, now)) {
        const entry = cache.get(id)
        if (entry) entry.wrapper.position.set(x, y)
      }
    }
    // O pino gira e flutua: só a pirâmide é redesenhada, o resto só anda.
    // "Reduzir movimento" ligado no meio da sessão para o pino na pose parada
    // já neste quadro, sem esperar a próxima repintura das fichas.
    const parado = !canAnimate()
    for (const id of pinosGirando) {
      const marcador = cache.get(id)?.marcador ?? null
      if (marcador !== null) posarVistaDoMarcador(marcador, now, parado)
      if (marcador === null || parado) pinosGirando.delete(id)
    }
    if (pulsoDaVez !== null) {
      const ring = cache.get(pulsoDaVez.id)?.turnRing ?? null
      const chegada = pulsoDaVez.tipo === 'chegada'
      const t = progressOf(pulsoDaVez.start, chegada ? TURN_RING_PULSE_MS : TURN_RING_BEAT_MS, now)
      if (ring !== null) {
        if (chegada) poseDaChegada(ring, easeOutCubic(t))
        else poseDaBatida(ring, t)
      }
      if (ring === null || t >= 1) pulsoDaVez = null
    }
    if (scaleTweens.size === 0 && glides.size === 0 && pinosGirando.size === 0 && pulsoDaVez === null) stopTicking()
  }

  /** Começa a chegada ou a batida do anel de `id` (se ele tem anel e dá para animar). */
  function pulsar(id: string, tipo: PulsoDaVez['tipo']): void {
    const ring = cache.get(id)?.turnRing ?? null
    if (ring === null || !canAnimate()) return
    pulsoDaVez = { id, start: clock(), tipo }
    if (tipo === 'chegada') poseDaChegada(ring, 0)
    startTicking()
  }

  function pararBatidas(): void {
    if (relogioDaBatida === null) return
    clearTimeout(relogioDaBatida)
    relogioDaBatida = null
  }

  /** Agenda a próxima batida da vez de agora. Sem `motion` (exportação, teste sem relógio), nunca. */
  function agendarBatida(): void {
    if (relogioDaBatida !== null || motion === undefined || lastVez === null || lastVez === undefined) return
    relogioDaBatida = setTimeout(() => {
      relogioDaBatida = null
      const vez = lastVez
      if (vez === null || vez === undefined) return
      // A chegada (ou uma batida) ainda correndo: esta batida cede a vez a ela.
      if (pulsoDaVez === null) pulsar(vez, 'batida')
      agendarBatida()
    }, TURN_RING_BEAT_EVERY_MS)
  }

  /**
   * O anel da vez desta ficha: nasce logo acima do anel da ficha — por baixo
   * da barra de vida, do nome e das marcas — e morre quando a vez sai. Fora
   * de uma animação em curso, fica assentado (escala 1, opaco).
   */
  function syncTurnRing(entry: TokenEntry, tokenId: string, isTurn: boolean, raioDoMeio: number): void {
    if (!isTurn) {
      if (entry.turnRing) {
        entry.wrapper.removeChild(entry.turnRing)
        entry.turnRing.destroy()
        entry.turnRing = null
      }
      return
    }
    if (!entry.turnRing) {
      const turnRing = new Graphics()
      turnRing.label = TURN_RING_LABEL
      entry.wrapper.addChildAt(turnRing, entry.wrapper.getChildIndex(entry.ring) + 1)
      entry.turnRing = turnRing
    }
    // CAMPO DE BATALHA (19/11): latão entre contornos escuros, no lugar do traço branco.
    entry.turnRing.clear()
    desenharAnel(entry.turnRing, raioDoMeio, false)
    if (pulsoDaVez?.id !== tokenId) poseDaChegada(entry.turnRing, 1)
  }

  /**
   * CAMPO DE BATALHA: os cantos do alvo na casa da ficha (`meiaCasa` = metade
   * do lado que ela ocupa), por cima do disco e por baixo do nome. O que espera
   * a reação pisca (`atualizarPulsoDosAlvos`); movimento reduzido: parado, um
   * pouco apagado.
   */
  function syncCantos(entry: TokenEntry, tokenId: string, alvo: MarcaDaFichaNoCampo['alvo'], meiaCasa: number): void {
    if (alvo === null) {
      alvosPiscando.delete(tokenId)
      if (entry.cantos) {
        entry.wrapper.removeChild(entry.cantos)
        entry.cantos.destroy()
        entry.cantos = null
      }
      return
    }
    if (!entry.cantos) {
      const cantos = new Graphics()
      cantos.label = 'cantos-do-alvo'
      entry.wrapper.addChildAt(cantos, entry.wrapper.getChildIndex(entry.label))
      entry.cantos = cantos
    }
    entry.cantos.clear()
    desenharCantos(entry.cantos, meiaCasa, BRASA)
    if (alvo === 'reagindo') {
      if (canAnimate() && motion?.quadros !== undefined) {
        alvosPiscando.add(tokenId)
      } else {
        alvosPiscando.delete(tokenId)
        entry.cantos.alpha = ALVO_PARADO_ALPHA
      }
    } else {
      alvosPiscando.delete(tokenId)
      entry.cantos.alpha = 1
    }
  }

  /** O pisca dos alvos que esperam a reação: em degraus, no relógio cru, só enquanto há algum. */
  function piscarAlvos(): void {
    const degrau = Math.floor(clock() / DEGRAU_DO_PULSO_MS) * DEGRAU_DO_PULSO_MS
    const alpha = canAnimate() ? alphaDoPulso(degrau) : ALVO_PARADO_ALPHA
    for (const id of alvosPiscando) {
      const cantos = cache.get(id)?.cantos ?? null
      if (cantos === null) {
        alvosPiscando.delete(id)
        continue
      }
      if (cantos.alpha !== alpha) cantos.alpha = alpha
    }
    atualizarPulsoDosAlvos()
  }

  function atualizarPulsoDosAlvos(): void {
    const quadros = motion?.quadros
    if (quadros === undefined) return
    const precisa = alvosPiscando.size > 0
    if (precisa && !piscando) {
      piscando = true
      quadros.add(piscarAlvos)
    } else if (!precisa && piscando) {
      piscando = false
      quadros.remove(piscarAlvos)
    }
  }

  /** CAMPO DE BATALHA: o sinal do lado (ponto ou losango) nasce na primeira ficha com lado e depois só some. */
  function syncSinal(entry: TokenEntry, lado: MarcaDaFichaNoCampo['lado']): void {
    const cor = corDoLado(lado)
    entry.temSinal = lado !== null && cor !== null
    if (lado === null || cor === null) {
      if (entry.sinal) entry.sinal.visible = false
      entry.label.x = 0
      return
    }
    if (!entry.sinal) {
      const sinal = new Graphics()
      sinal.label = 'sinal-do-lado'
      entry.wrapper.addChildAt(sinal, entry.wrapper.getChildIndex(entry.label) + 1)
      entry.sinal = sinal
    }
    entry.sinal.visible = true
    desenharSinalDoLado(entry.sinal, lado.forma, cor, SINAL_RAIO)
  }

  /** O sinal à esquerda do nome, com os dois centrados juntos; o nome desce com o vizinho (`separarNomes`), o sinal desce junto. */
  function posarSinal(entry: TokenEntry): void {
    const sinal = entry.sinal
    if (sinal === null || !entry.temSinal) return
    sinal.visible = entry.label.visible && entry.label.text !== ''
    const escala = entry.label.scale.y
    const raio = SINAL_RAIO * escala
    const vao = SINAL_VAO * escala
    entry.label.x = raio + vao / 2
    sinal.scale.set(escala)
    sinal.position.set(entry.label.x - entry.label.width / 2 - vao - raio, entry.label.y + entry.label.height / 2)
  }

  /** Leva a escala do wrapper de `id` até `to`, de onde ela estiver (soltar no meio do levantar assenta dali). */
  function animateScale(id: string, to: number, duration: number): void {
    const entry = cache.get(id)
    if (!entry) {
      scaleTweens.delete(id)
      return
    }
    // Sem animação a ficha não muda de tamanho nenhum — nem de uma vez: o
    // anel amarelo da seleção continua dizendo qual é.
    if (!canAnimate()) {
      scaleTweens.delete(id)
      entry.wrapper.scale.set(1)
      return
    }
    const from = entry.wrapper.scale.x
    if (from === to) {
      scaleTweens.delete(id)
      return
    }
    scaleTweens.set(id, { from, to, start: clock(), duration })
    startTicking()
  }

  function levantar(tokenId: string | null): void {
    if (tokenId === handId) return
    const previous = handId
    handId = tokenId
    if (previous !== null) animateScale(previous, 1, TOKEN_SETTLE_MS)
    if (tokenId !== null) animateScale(tokenId, TOKEN_LIFT_SCALE, TOKEN_LIFT_MS)
  }

  function vidaAparece(tokenId: string, agora: number): boolean {
    if (!vidaSoNaHora.has(tokenId) || tokenId === vidaSobOMouse) return true
    const em = vidaMudouEm.get(tokenId)
    return em !== undefined && agora - em < VIDA_NA_HORA_MS
  }

  /** Põe cada barra da batalha à vista ou não e arma o relógio para a próxima que deve sumir. */
  function aplicarVidaNaHora(): void {
    const agora = performance.now()
    let proxima = Infinity
    for (const [tokenId, em] of vidaMudouEm) {
      const resta = em + VIDA_NA_HORA_MS - agora
      if (resta <= 0) vidaMudouEm.delete(tokenId)
      else proxima = Math.min(proxima, resta)
    }
    for (const tokenId of vidaSoNaHora) {
      const bar = cache.get(tokenId)?.bar
      const aparece = vidaAparece(tokenId, agora)
      if (bar && bar.visible !== aparece) bar.visible = aparece
    }
    if (relogioDaVida !== null) clearTimeout(relogioDaVida)
    relogioDaVida = proxima === Infinity ? null : setTimeout(() => { relogioDaVida = null; aplicarVidaNaHora() }, proxima + 16)
  }

  function mostrarVidaDe(tokenId: string | null): void {
    if (tokenId === vidaSobOMouse) return
    vidaSobOMouse = tokenId
    if (vidaSoNaHora.size > 0) aplicarVidaNaHora()
  }

  function cancelarAnimacoes(): void {
    if (relogioDaVida !== null) clearTimeout(relogioDaVida)
    relogioDaVida = null
    vidaMudouEm.clear()
    scaleTweens.clear()
    glides.clear()
    pinosGirando.clear()
    pulsoDaVez = null
    pararBatidas()
    stopTicking()
    alvosPiscando.clear()
    atualizarPulsoDosAlvos()
    auras.destruir()
  }

  /**
   * AURA DA FICHA: a aura acesa da ficha atrás do disco, e o raio e a faísca
   * logo acima da moldura e dos aros (por baixo da barra, do nome e das
   * marcas). Desligada ou sem aura: apaga. Volto já apaga a aura com a foto.
   */
  function syncAura(entry: TokenEntry, token: Token, outlineRadius: number, away: boolean): void {
    auras.sincronizar(token.id, entry.wrapper, lerAura(token.aura), outlineRadius, entry.turnRing ?? entry.ring, away ? AWAY_TOKEN_ALPHA : 1)
  }

  /** O deslize em curso desta ficha já vai para `target`? (redesenho sem relação não o corta) */
  function glidingTo(id: string, target: GlidePoint): boolean {
    const track = glides.get(id)
    return track !== undefined && track.toX === target.x && track.toY === target.y
  }

  /** Nome no zoom atual. A ficha que é pino esconde o nome dela: o pino leva o seu, do tamanho fixo dele. */
  function applyLabelSizing(entry: TokenEntry): void {
    const sizing = screenLabelSizing(TOKEN_LABEL_FONT_SIZE, lastCameraScale)
    entry.label.scale.set(sizing.scale)
    entry.label.visible = sizing.visible && (entry.painted === null || entry.painted.pino === null)
    if (entry.marcador !== null) escalarVistaDoMarcador(entry.marcador, lastCameraScale)
    if (entry.selos !== null) escalarTextoDosSelos(entry.selos, lastCameraScale)
  }

  /**
   * BATALHA F3: os selos da ficha acima do disco. O texto nasce na primeira
   * ficha com selo e depois só se esvazia. Devolve `true` quando um `Text`
   * nasceu ou trocou de texto (a resolução do texto precisa ser refeita).
   */
  function syncSelos(entry: TokenEntry, conteudo: string, outlineRadius: number): boolean {
    let texto = entry.selos
    if (texto === null) {
      if (conteudo === '') return false
      texto = criarTextoDosSelos()
      // Por cima de tudo que é da ficha, marcas inclusive.
      entry.wrapper.addChild(texto)
      entry.selos = texto
    }
    const mudou = texto.text !== conteudo
    pintarTextoDosSelos(texto, conteudo, outlineRadius, lastCameraScale)
    return mudou && conteudo !== ''
  }

  /**
   * OLHOS DO GUARDA: o balão do guarda, logo acima das marcas de condição. Sem
   * animação de propósito: a marca troca a cada passo do arrasto de uma ficha,
   * e é o mesmo balão parado que o jogador vê (`player/PlayerView.tsx`).
   */
  function syncAlerta(entry: TokenEntry, alerta: WatchAlert | null, outlineRadius: number): void {
    if (alerta === null) {
      if (entry.alerta) {
        entry.wrapper.removeChild(entry.alerta)
        entry.alerta.destroy()
        entry.alerta = null
      }
      return
    }
    if (!entry.alerta) {
      const balao = new Graphics()
      balao.label = WATCH_ALERT_LABEL
      entry.wrapper.addChildAt(balao, entry.wrapper.getChildIndex(entry.marks) + 1)
      entry.alerta = balao
    }
    drawWatchAlert(entry.alerta, alerta, outlineRadius)
  }

  function setCameraScale(cameraScale: number): void {
    lastCameraScale = cameraScale
    for (const entry of cache.values()) applyLabelSizing(entry)
    // A aura é contada em px de tela: no zoom novo, o mesmo quadro no tamanho novo.
    auras.reescalar()
    // O nome tem tamanho fixo na tela: o zoom muda a caixa dele no mundo, e quem se cruza.
    separarNomes(ultimasFichas)
    for (const entry of cache.values()) posarSinal(entry)
  }

  /**
   * NOMES ENCOSTADOS (V6, caça 12/11 P32): cada nome volta ao lugar dele e desce as linhas que a regra única
   * (`lib/nomesEncostados.ts`, a mesma da janela do jogador) manda. Pela posição final da ficha: o deslize em curso
   * não conta.
   */
  function separarNomes(fichas: readonly Token[]): void {
    const labels: Text[] = []
    const nomes: NomeNoMapa[] = []
    for (const token of fichas) {
      const entry = cache.get(token.id)
      if (entry === undefined) continue
      entry.label.y = entry.nomeTopo
      if (!entry.label.visible || entry.label.text === '') continue
      labels.push(entry.label)
      nomes.push({ x: token.x, topo: token.y + entry.nomeTopo, texto: entry.label.text, fonte: TOKEN_LABEL_FONT_SIZE * entry.label.scale.y, tamanho: token.size })
    }
    descidaDosNomes(nomes).forEach((descida, i) => {
      labels[i].y += descida
    })
  }

  /**
   * MAPA DE CONTINENTE: a ficha vira o pino. O disco, a foto, a barra de vida,
   * as marcas, o anel da vez e os selos somem (nada de extras no pino); o nome
   * vai no pino. Selecionada, ganha o anel de seleção no chão do pino.
   * Devolve `true` quando um `Text` nasceu ou trocou de texto.
   */
  function paintMarcador(entry: TokenEntry, token: Token, cor: string, selected: boolean): boolean {
    let mudouNome = false
    let marcador = entry.marcador
    let selecao = entry.marcadorSelecao
    if (marcador === null || selecao === null) {
      marcador = criarVistaDoMarcador(faseDoMarcador(token.id))
      selecao = new Graphics()
      marcador.raiz.addChildAt(selecao, 0)
      entry.wrapper.addChild(marcador.raiz)
      entry.marcador = marcador
      entry.marcadorSelecao = selecao
      mudouNome = true
    }
    marcador.raiz.visible = true
    const visual = entry.sprite ?? entry.graphics
    if (visual !== null) visual.visible = false
    entry.ring.clear()
    syncHealthBar(entry, null, 0)
    syncTurnRing(entry, token.id, false, 0)
    syncCantos(entry, token.id, null, 0)
    syncSinal(entry, null)
    entry.marks.clear()
    syncAlerta(entry, null, 0)
    syncSelos(entry, '', 0)
    selecao.clear()
    if (selected) {
      selecao.ellipse(0, 0, MARCADOR_SELECAO_RX, MARCADOR_SELECAO_RY).fill({ color: SELECTION_COLOR, alpha: 0.18 })
      selecao.stroke({ width: 2, color: SELECTION_COLOR })
    }
    if (marcador.rotulo.text !== token.name) mudouNome = true
    pintarVistaDoMarcador(marcador, cor, token.name)
    escalarVistaDoMarcador(marcador, lastCameraScale)
    return mudouNome
  }

  function ensureSprite(entry: TokenEntry): Sprite {
    if (entry.graphics) {
      entry.wrapper.removeChild(entry.graphics)
      entry.graphics.destroy()
      entry.graphics = null
    }
    if (!entry.sprite) {
      const sprite = new Sprite(Texture.EMPTY)
      sprite.anchor.set(0.5)
      // A máscara precisa estar na árvore de exibição para o Pixi renderizá-la
      // como máscara; ela não aparece por si, só recorta o sprite.
      const photoMask = new Graphics()
      sprite.mask = photoMask
      entry.sprite = sprite
      entry.photoMask = photoMask
      entry.wrapper.addChildAt(sprite, 0)
      // A máscara entra no FIM, e não no começo: o índice 0 do wrapper é o
      // visual do token (Sprite ou Graphics do círculo) e o 1 é o anel, tanto
      // aqui quanto em ensureGraphics. Máscara não é desenhada, então a
      // posição dela na lista não muda nada na tela — e mudar os índices
      // mudaria o significado de "o visual é o filho 0".
      entry.wrapper.addChild(photoMask)
    }
    return entry.sprite
  }

  /**
   * Barra de vida da ficha: cria na primeira vida, redesenha a MESMA quando a
   * vida muda e destrói quando a vida sai. Entra logo antes do nome, para o
   * nome continuar por cima de tudo que é da ficha. Destruir Graphics é seguro
   * aqui — o cuidado de nunca destruir no meio da sessão é do `Text`.
   */
  function syncHealthBar(entry: TokenEntry, health: HealthAmount | null, radius: number): void {
    if (health === null) {
      if (entry.bar) {
        entry.wrapper.removeChild(entry.bar)
        entry.bar.destroy()
        entry.bar = null
      }
      return
    }
    if (!entry.bar) {
      const bar = new Graphics()
      bar.label = HEALTH_BAR_LABEL
      entry.wrapper.addChildAt(bar, entry.wrapper.getChildIndex(entry.label))
      entry.bar = bar
    }
    drawTokenHealthBar(entry.bar, radius, health)
  }

  function ensureGraphics(entry: TokenEntry): Graphics {
    if (entry.sprite) {
      entry.wrapper.removeChild(entry.sprite)
      entry.sprite.destroy()
      entry.sprite = null
      if (entry.photoMask) {
        entry.wrapper.removeChild(entry.photoMask)
        entry.photoMask.destroy()
        entry.photoMask = null
      }
      // Imagem removida do token (voltou a ser círculo): esquece a imagem
      // carregada, senão reatribuir a MESMA imagem depois não dispara reload
      // (o guard de loadedSrc abaixo compara contra este campo).
      entry.loadedSrc = null
      entry.loadedData = null
      entry.loadedUrl = null
    }
    if (!entry.graphics) {
      const graphics = new Graphics()
      entry.graphics = graphics
      entry.wrapper.addChildAt(graphics, 0)
    }
    return entry.graphics
  }

  /**
   * Textura de um arquivo do disco do mestre, ignorando a cópia que o Pixi
   * guardou para aquela URL quando o ARQUIVO mudou embaixo dela.
   *
   * `Assets.load` é um cache por URL, e a URL de uma foto de token não muda
   * quando a pessoa troca a foto: `lib/imageImport.ts` grava sempre por cima
   * de `token_<id>_original.<ext>`. Sem descarregar, o `load` devolveria a
   * textura velha sem chegar a tocar no disco — a pessoa escolhe uma cara nova
   * e continua vendo a antiga.
   *
   * Descarrega SÓ quando esta mesma URL já tinha sido carregada por ESTE token:
   * quem chama já só entra aqui quando o conteúdo mudou (nunca por quadro), e
   * descarregar uma URL que este token nunca carregou destruiria a textura de
   * outro dono (o fundo do mapa, uma peça) sem motivo. `Assets.unload` de uma
   * URL fora do cache é operação nula, então o caminho comum não paga nada.
   *
   * O sprite volta para `Texture.EMPTY` ANTES do `unload`: `unload` destrói a
   * textura, e deixar o sprite apontando para textura destruída é erro de
   * render até a foto nova chegar.
   */
  async function textureDoArquivo(entry: TokenEntry, url: string): Promise<Texture> {
    if (entry.loadedUrl === url) {
      if (entry.sprite) entry.sprite.texture = Texture.EMPTY
      entry.loadedUrl = null
      await Assets.unload(url)
    }
    entry.loadedUrl = url
    return Assets.load<Texture>(url)
  }

  function draw(
    container: Container,
    tokens: Token[],
    gridSize: number,
    selectedTokenId: string | null = null,
    cameraScale?: number,
    awayTokenIds: ReadonlySet<string> = NO_AWAY_TOKENS,
    glide?: TokenGlideContext,
    pinos: ReadonlyMap<string, string> = NO_PINS,
    vidas: VidasDaCena = SEM_VIDAS,
    noDaFicha?: (token: Token) => Container,
    vezTokenId: string | null = null,
    fotoDaForma: FotosDaForma = SEM_FORMAS,
    selos: SelosNasFichas = SEM_SELOS,
    alertas: ReadonlyMap<string, WatchAlert> = SEM_ALERTAS,
    campo: ReadonlyMap<string, MarcaDaFichaNoCampo> = SEM_CAMPO,
  ): number {
    if (cameraScale !== undefined) lastCameraScale = cameraScale
    // A vez só pulsa a chegada na TROCA: este `draw` roda a cada passo de arrasto.
    const vezMudou = lastVez !== undefined && vezTokenId !== lastVez
    if (vezTokenId !== lastVez) {
      pararBatidas()
      pulsoDaVez = null
    }
    lastVez = vezTokenId
    const currentIds = new Set(tokens.map((t) => t.id))

    for (const [id, entry] of cache) {
      if (!currentIds.has(id)) {
        // A aura morre já, com o invólucro (sem apagar devagar numa ficha que não existe mais).
        auras.esquecer(id)
        // A vista pode estar num nó de camada (`noDaFicha`), não só em `container`.
        entry.wrapper.removeFromParent()
        entry.wrapper.destroy({ children: true })
        cache.delete(id)
        // Animação de quem saiu do mapa morre junto: o quadro seguinte não mexe em wrapper destruído.
        scaleTweens.delete(id)
        glides.delete(id)
        pinosGirando.delete(id)
        alvosPiscando.delete(id)
      }
    }

    // Deslize só dentro da MESMA cena e só com algo a deslizar (passo novo do
    // jogador ou deslize em curso): sem isso, nem a preferência é lida.
    const sceneId = glide?.sceneId ?? null
    const sameScene = sceneId !== null && sceneId === lastSceneId
    lastSceneId = sceneId
    const remoteMoveIds = glide?.remoteMoveIds ?? NO_REMOTE_MOVES
    const glideAllowed = sameScene && (remoteMoveIds.size > 0 || glides.size > 0) && canAnimate()
    const now = clock()
    /** Nomes que nasceram ou trocaram de texto: o retorno de `draw`. */
    let changedLabels = 0

    for (const token of tokens) {
      let entry = cache.get(token.id)
      const born = entry === undefined
      // Onde a ficha está desenhada agora; `null` = acabou de aparecer, e aparece no lugar.
      let shown: GlidePoint | null = null
      if (entry) {
        shown = { x: entry.wrapper.position.x, y: entry.wrapper.position.y }
      } else {
        const wrapper = new Container()
        const ring = new Graphics()
        const label = new Text({ text: '', style: { fontSize: TOKEN_LABEL_FONT_SIZE, fill: 0xffffff } })
        label.anchor.set(0.5, 0)
        const marks = new Graphics()
        marks.label = CONDITION_MARKS_LABEL
        wrapper.addChild(ring, label, marks)
        entry = {
          wrapper,
          sprite: null,
          photoMask: null,
          graphics: null,
          ring,
          turnRing: null,
          bar: null,
          label,
          nomeTopo: 0,
          marks,
          selos: null,
          alerta: null,
          cantos: null,
          sinal: null,
          temSinal: false,
          loadedSrc: null,
          loadedData: null,
          loadedUrl: null,
          loadToken: 0,
          painted: null,
          marcador: null,
          marcadorSelecao: null,
        }
        cache.set(token.id, entry)
        container.addChild(wrapper)
      }
      // CAMADAS: a ficha de camada escolhida desenha no nó dela; mudou de camada, a vista muda de nó.
      const alvo = noDaFicha === undefined ? container : noDaFicha(token)
      if (entry.wrapper.parent !== alvo) alvo.addChild(entry.wrapper)

      // Passo do jogador: do lugar antigo ao novo. A ficha na mão do mestre
      // nunca desliza atrás do ponteiro, e a que o mestre mexeu vai direto —
      // inclusive a que ainda deslizava, quando o alvo dela muda (Ctrl+Z, setas).
      // Antes da pintura: toda ficha anda, repintada ou não.
      const target = { x: token.x, y: token.y }
      const animate = glideAllowed && token.id !== handId && (remoteMoveIds.has(token.id) || glidingTo(token.id, target))
      const pesada = animate && glide?.pesadas?.has(token.id) === true
      const at = syncGlide(glides, token.id, { shown, target, now, animate, ...(pesada ? { curva: curvaDePeso } : {}) })
      entry.wrapper.position.set(at.x, at.y)
      // O zoom de `draw` vale para todo nome, repintado ou não (só escala; o texto não muda).
      applyLabelSizing(entry)

      const selected = token.id === selectedTokenId
      // VOLTO JÁ: a ficha de quem saiu da mesa (disco apagado e selo, abaixo).
      const away = awayTokenIds.has(token.id)
      // MAPA DE CONTINENTE: ausente = a ficha de sempre (NPC, ou cena Normal).
      const pino = pinos.get(token.id) ?? null
      if (pino !== null && canAnimate()) pinosGirando.add(token.id)
      else pinosGirando.delete(token.id)
      // BARRA DE VIDA: o pino do continente não leva vida, então a dele não conta.
      const vida = pino === null ? (vidas.get(token.id) ?? null) : null
      const isTurn = token.id === vezTokenId
      // BATALHA F3: a forma e os selos, como a vida, não vão no pino do continente.
      const forma = pino === null ? (fotoDaForma.get(token.id) ?? null) : null
      const textoDosSelos = pino === null ? textoDosSelosNaFicha(selos.get(token.id)) : ''
      // OLHOS DO GUARDA: o pino do continente não leva balão, como não leva condição.
      const alerta = pino === null ? (alertas.get(token.id) ?? null) : null
      // CAMPO DE BATALHA: o pino do continente não leva marca de batalha.
      const marcaDoCampo = pino === null ? (campo.get(token.id) ?? null) : null
      const pintura: TokenPaint = { token, gridSize, selected, isTurn, away, pino, vida, forma, selos: textoDosSelos, alerta, campo: marcaDoCampo }
      // Pintura em dia: a ficha só andou (acima). É o caso de quase toda ficha
      // a cada passo do arrasto de OUTRA.
      if (paintIsCurrent(entry.painted, pintura)) continue

      const ghost = isHidden(token)
      entry.wrapper.alpha = ghost ? HIDDEN_TOKEN_GHOST_ALPHA : token.secret ? SECRET_ITEM_ALPHA : 1
      if (pino !== null) {
        // O pino não leva aura, como não leva vida nem condição.
        auras.sincronizar(token.id, entry.wrapper, null, 0, entry.ring, 1)
        if (paintMarcador(entry, token, pino, selected)) changedLabels += 1
        // Já na pose de agora: o pino recém-nascido não espera o próximo quadro para ter pirâmide.
        // Parado (movimento reduzido, exportação), é a pose fixa, e só aqui ela é desenhada.
        if (entry.marcador !== null) posarVistaDoMarcador(entry.marcador, now, !pinosGirando.has(token.id))
        entry.painted = pintura
        applyLabelSizing(entry)
        continue
      }
      // Voltou a ser disco (cena Normal, ficha sem dono): o pino some, o visual volta.
      if (entry.marcador !== null) entry.marcador.raiz.visible = false
      entry.ring.clear()
      let outlineRadius: number
      /** O raio do disco em que o anel do lado encosta (a foto fica dentro da moldura). */
      let baseDoLado: number
      const corDoCampo = corDoLado(marcaDoCampo?.lado ?? null)

      // `tokenPhotoRef` devolve `null` (e não `undefined`) para token
      // construído fora do type-checker — mapa legado antes da migração, ou o
      // `addToken` cru que vários specs e2e fazem via `page.evaluate`. Sem
      // isso, `undefined !== null` entrava no ramo "tem imagem" e quebrava em
      // `convertFileSrc(undefined)` onde a ponte do Tauri não existe.
      // BATALHA F3: a imagem da forma vence a foto (e o disco) enquanto vale.
      const photoRef = forma ?? tokenPhotoRef(token)
      if (photoRef !== null) {
        const sprite = ensureSprite(entry)
        const radius = (gridSize * token.size) / 2
        // A foto é recortada DENTRO da moldura: raio do token menos a
        // espessura do anel, senão o latão cobriria a borda da foto.
        const photoRadius = Math.max(1, radius - TOKEN_FRAME_WIDTH)
        entry.photoMask?.clear().circle(0, 0, photoRadius).fill({ color: 0xffffff })
        fitPhotoSprite(sprite, photoRadius)
        // Anchor já é 0.5 (ensureSprite), então gira em torno do centro do
        // token. `undefined` → 0 radiano: aparência idêntica à de hoje
        // (types/map.ts documenta Token.rotation undefined === 0).
        sprite.rotation = rotationToRadians(token.rotation)

        // CONTEÚDO, não só nome de arquivo. Trocar a foto de um token grava a
        // foto nova por cima do MESMO caminho, então `photoRef` é idêntico dos
        // dois lados da troca e sozinho ele deixaria a cara velha na tela. A
        // cópia embutida (`imageData`) é gerada a partir dos bytes da foto
        // escolhida, então é ela quem denuncia a troca.
        //
        // Os dois lados da comparação são as MESMAS instâncias de string que o
        // store guarda enquanto a foto não muda — comparar não aloca nada e não
        // percorre a base64: quadro que não trocou de foto sai por aqui na
        // primeira comparação, sem `Assets.load` nenhum.
        //
        // Limite conhecido: quando a cópia embutida não pôde ser gerada
        // (`null`, o melhor esforço de App.tsx, que já avisa a pessoa), não
        // sobra testemunha do conteúdo e o comportamento volta a ser o antigo.
        // A imagem da forma não tem cópia embutida a comparar: o src É o conteúdo.
        const photoData = forma === null ? (token.imageData ?? null) : null
        if (entry.loadedSrc !== photoRef || entry.loadedData !== photoData) {
          entry.loadToken += 1
          const localLoadToken = entry.loadToken
          const currentEntry = entry
          // Capturado num `const` separado: dentro do `.catch()` abaixo
          // (fronteira de função nova), o TS não carrega a narrowing feita
          // pelo `if` acima — precisa de uma variável própria para não perder
          // o tipo sem recorrer a `as`/`!`.
          const imagePath = photoRef
          const tokenName = token.name
          // Chave do aviso. Foto embutida NÃO pode entrar aqui pelo valor: são
          // dezenas de milhares de caracteres, e `warnedImagePaths` viveria a
          // sessão inteira guardando cada uma. Por token resolve — um token
          // tem uma foto embutida só.
          const warnKey = isTokenPhotoData(imagePath) ? `token:${token.id}` : imagePath
          entry.loadedSrc = photoRef
          entry.loadedData = photoData
          // Foto embutida (a que veio do jogador, ou a cópia que viaja) não
          // passa por `convertFileSrc`: ela já é auto-contida, e o Assets do
          // Pixi não sabe carregar data URL (ver pixi/tokenPhotoSprite.ts).
          // Ela também não precisa de descarga de cache: a própria referência
          // É o conteúdo, então conteúdo novo já é URL nova.
          // BATALHA F3: a forma vem pronta (embutida ou URL da mídia), sem
          // `convertFileSrc`. A foto do arquivo continua no cache do Pixi: a
          // marca da URL sai para a volta dela não descarregar o que não mudou.
          if (forma !== null) currentEntry.loadedUrl = null
          const carregar: Promise<Texture> =
            forma !== null
              ? texturaDaForma(imagePath)
              : isTokenPhotoData(imagePath)
                ? textureFromDataUrl(imagePath)
                : textureDoArquivo(currentEntry, convertFileSrc(imagePath))
          carregar
            .then((texture) => {
              if (cache.get(token.id) !== currentEntry || currentEntry.loadToken !== localLoadToken || !currentEntry.sprite) return
              currentEntry.sprite.texture = texture
              // A proporção só é conhecida com a textura na mão: reencaixa.
              fitPhotoSprite(currentEntry.sprite, photoRadius)
            })
            .catch(() => {
              // textura não carregou — sprite fica com Texture.EMPTY
              // (invisível), sem quebrar o resto do mapa. Onda 2, item 12:
              // antes isso era silencioso; agora avisa, uma vez por caminho
              // (warnedImagePaths), não uma vez por token nem por frame.
              if (!warnedImagePaths.has(warnKey)) {
                warnedImagePaths.add(warnKey)
                // `tokenPhotoLabel`: nome do arquivo quando é caminho, e uma
                // frase curta quando é foto embutida — despejar a base64 no
                // toast encheria a tela do mestre de lixo.
                useToastStore.getState().push('error', `Imagem do token "${tokenName}" não carregou: ${tokenPhotoLabel(imagePath)}`)
              }
            })
        }

        // Moldura SEMPRE, não só quando selecionado: foi o pedido do usuário
        // (token redondo com moldura em volta). O anel de seleção fica por
        // fora dela, para os dois continuarem legíveis ao mesmo tempo.
        // A cor escolhida pelo mestre manda na MOLDURA quando o token tem
        // foto: o disco inteiro é a cara do personagem, então é o aro que
        // sobra para dizer "este é aliado". Sem cor escolhida, o latão de
        // sempre — token com foto antigo não muda de aparência.
        // CAMPO DE BATALHA: na batalha o lado da ficha toma o lugar da moldura, colado na foto.
        if (corDoCampo !== null) desenharLado(entry.ring, photoRadius, corDoCampo)
        else
          entry.ring
            .circle(0, 0, radius - TOKEN_FRAME_WIDTH / 2)
            .stroke({ width: TOKEN_FRAME_WIDTH, color: parseHexColor(token.color) ?? TOKEN_FRAME_COLOR })
        if (selected) {
          entry.ring.circle(0, 0, radius).stroke({ width: 4, color: SELECTION_COLOR })
        }
        outlineRadius = radius
        baseDoLado = photoRadius
      } else {
        const graphics = ensureGraphics(entry)
        const radius = tokenCircleRadius(gridSize, token.size)
        drawTokenCircle(graphics, radius, selected, tokenFillColor(token))
        // Círculo genérico é simétrico hoje, mas gira igual ao sprite pra
        // não haver salto visual quando o token ganha/perde imagem depois.
        graphics.rotation = rotationToRadians(token.rotation)
        outlineRadius = radius
        baseDoLado = radius
        if (corDoCampo !== null) desenharLado(entry.ring, radius, corDoCampo)
      }

      // Barra de vida SOB o disco, e o nome logo abaixo dela. A vida é a da
      // ficha do sistema ligada ao token (`vidas`); sem ficha, sem barra.
      syncHealthBar(entry, vida === null ? null : { current: vida.atual, max: vida.maximo }, outlineRadius)
      // CAMPO DE BATALHA: na batalha a vida fica escondida (o lugar dela, não: o nome não pula), e
      // aparece com o mouse em cima ou por alguns segundos quando muda. Fora da batalha, sempre.
      if (marcaDoCampo !== null && vida !== null) {
        vidaSoNaHora.add(token.id)
        const antes = entry.painted?.vida ?? null
        if (antes !== null && !mesmaVida(antes, vida)) {
          vidaMudouEm.set(token.id, performance.now())
          aplicarVidaNaHora()
        }
      } else vidaSoNaHora.delete(token.id)
      if (entry.bar) entry.bar.visible = vidaAparece(token.id, performance.now())
      entry.nomeTopo = tokenLabelTop(outlineRadius, vida !== null)
      entry.label.position.set(0, entry.nomeTopo)

      // hidden === "Oculto no editor" (organização de cena do mestre). Antes
      // o token sumia de vez e não havia como clicar nele para desfazer; agora
      // fica como fantasma (alpha baixo acima + contorno tracejado), clicável.
      if (ghost) strokeDashedCircle(entry.ring, outlineRadius)
      else if (token.secret === true) strokeDashedCircle(entry.ring, outlineRadius + SECRET_RING_GAP)
      // A ficha da vez: anel solto por fora de tudo (moldura e seleção), para
      // ler de relance no meio do mapa sem esconder a seleção.
      // CAMPO DE BATALHA: o anel de quem age (latão, pulsa) e o tracejado de quem espera o contra-ataque (parado, no aro).
      const raioDoMeioDoAnel = corDoCampo !== null ? raioDoAnel(baseDoLado, true) : raioDoAnel(outlineRadius, false)
      syncTurnRing(entry, token.id, isTurn, raioDoMeioDoAnel)
      if (marcaDoCampo?.anel === 'espera' && !isTurn) desenharAnel(entry.ring, raioDoMeioDoAnel, true)
      syncCantos(entry, token.id, marcaDoCampo?.alvo ?? null, (gridSize * token.size) / 2)
      syncSinal(entry, marcaDoCampo?.lado ?? null)

      // Condição na ficha: pastilhas sentadas na borda de cima do disco que a
      // pessoa vê (`outlineRadius`), por cima de tudo. Fantasma e "Oculto para
      // jogadores" esmaecem a marca junto, pelo alpha do wrapper.
      drawTokenConditions(entry.marks, tokenConditionsOf(token), outlineRadius, gridSize, condicoesPropriasOf(token))
      // OLHOS DO GUARDA: "?" desconfia, "!" percebeu — o mestre lê no guarda se a ficha chamou atenção.
      syncAlerta(entry, alerta, outlineRadius)
      // BATALHA F3: os selos ("ATORDOADO 2") logo acima das marcas, em pé como elas.
      if (syncSelos(entry, textoDosSelos, outlineRadius)) changedLabels += 1

      // VOLTO JÁ: o disco apaga e o selo diz por quê. O alpha do wrapper
      // (fantasma/secreta) continua valendo por cima: o selo não revela nada.
      const visual = entry.sprite ?? entry.graphics
      if (visual !== null) {
        visual.alpha = away ? AWAY_TOKEN_ALPHA : 1
        visual.visible = true
      }
      if (away) drawAwaySeal(entry.ring, outlineRadius)
      // CONGELAR FICHA: o floco no alto à esquerda — depois do "Congelar todos"
      // o mestre vê quem está segurado sem abrir painel. No anel, como o selo:
      // sem slot novo no wrapper. Travada também: no editor não há cadeado.
      if (estaCongelada(token)) drawFrostBadge(entry.ring, outlineRadius)
      // AURA DA FICHA: depois do visual e dos aros, que ela envolve (atrás) e cruza (frente).
      syncAura(entry, token, outlineRadius, away)

      // Nome novo (Text que acabou de nascer, na resolução do renderer) ou
      // trocado: o tamanho do texto entra no teto da resolução dele.
      const renamed = entry.label.text !== token.name
      entry.label.text = token.name
      if (born || renamed) changedLabels += 1
      entry.painted = pintura
      applyLabelSizing(entry)
    }
    // Depois de toda ficha no lugar e com o nome no tamanho do zoom: nenhum nome por cima do outro.
    ultimasFichas = tokens
    separarNomes(tokens)
    for (const token of tokens) {
      const entry = cache.get(token.id)
      if (entry !== undefined) posarSinal(entry)
    }
    atualizarPulsoDosAlvos()
    if (glides.size > 0 || pinosGirando.size > 0) startTicking()
    // Depois da pintura: o anel da vez nova já existe. Movimento reduzido (lido só na troca): o anel aparece parado.
    if (vezMudou && vezTokenId !== null) pulsar(vezTokenId, 'chegada')
    if (vezTokenId !== null) agendarBatida()
    return changedLabels
  }

  return { draw, setCameraScale, levantar, cancelarAnimacoes, involucroDe: (tokenId) => cache.get(tokenId)?.wrapper ?? null, mostrarVidaDe }
}
