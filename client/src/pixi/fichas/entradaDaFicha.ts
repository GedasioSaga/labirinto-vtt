import type { Container, Graphics, Sprite, Text } from 'pixi.js'
import { mesmaMarca, type MarcaDaFichaNoCampo } from '../../lib/batalha/marcasNoCampo'
import type { Token, WatchAlert } from '../../types/map'
import { mesmaVida, type VidaDaFicha, type VidasDaCena } from '../../lib/vidaDaFicha'
import type { VistaDoMarcador } from '../vistaDoMarcador'
import type { FotosDaForma, SelosNasFichas } from '../tokenPhotoSprite'
import { mesmaMoldura } from '../../lib/molduras'
import type { MolduraNaTela } from '../../types/mapa/visualDasFichas'
import { mesmaSegunda, type SegundaDaFicha } from './aparenciaDasFichas'
import type { BalaoDaFala } from './balaoDaFala'
import type { CorpoNaTela } from './corpoDoVeiculo'
import type { VistaDaMoldura } from './moldura/vistaDaMoldura'

/*
 * A ENTRADA DE CADA FICHA NO CACHE (saiu de `tokensRenderer.ts` na Fase 3 da
 * arrumação, 11/12/2026): o que fica guardado por ficha (`TokenEntry`), a
 * última pintura (`TokenPaint`, `paintIsCurrent`), os vazios padrão do
 * `draw`, os tempos e tamanhos do renderer e as curvas das animações.
 * Teste: os `tokensRenderer.*.test.ts`.
 */

/** Escala do wrapper indo de `from` a `to` (levantar e assentar). */
export interface ScaleTween {
  from: number
  to: number
  start: number
  duration: number
}

export const NO_REMOTE_MOVES: ReadonlySet<string> = new Set()
export const NO_PINS: ReadonlyMap<string, string> = new Map()
export const SEM_VIDAS: VidasDaCena = new Map()
export const SEM_FORMAS: FotosDaForma = new Map()
export const SEM_SELOS: SelosNasFichas = new Map()
export const SEM_ALERTAS: ReadonlyMap<string, WatchAlert> = new Map()
export const SEM_CAMPO: ReadonlyMap<string, MarcaDaFichaNoCampo> = new Map()
/** O alvo que espera a reação pisca em degraus (~7 por segundo), não a cada quadro: cada mudança redesenha a tela. */
export const DEGRAU_DO_PULSO_MS = 140
/** CAMPO DE BATALHA: quanto a barra de vida fica à vista depois de mudar (o golpe que entrou). */
export const VIDA_NA_HORA_MS = 2600
/** O sinal do lado no nome: raio e vão até o nome, em px de tela (escalados como o nome). */
export const SINAL_RAIO = 3.5
export const SINAL_VAO = 5

/** Anel de seleção no chão do pino, em px de tela: a elipse de um anel deitado, na mesma inclinação do pino. */
export const MARCADOR_SELECAO_RX = 15
export const MARCADOR_SELECAO_RY = 6

/** Responde já e assenta no fim, como o degrau de zoom do jogador (`player/playerZoom.ts`). */
export function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/** Fração andada de uma animação, entre 0 e 1. */
export function progressOf(start: number, duration: number, now: number): number {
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
export interface TokenPaint {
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
  /** MOLDURA (22/12/2026, item 33): a do aro da foto; `null` = o aro liso. */
  moldura: MolduraNaTela | null
  /** SEGUNDA BARRA (item 34): embaixo da de vida; `null` = nenhuma. */
  segunda: SegundaDaFicha | null
}

/** A última pintura da ficha ainda vale para estas entradas? */
export function paintIsCurrent(painted: TokenPaint | null, agora: TokenPaint): boolean {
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
    mesmaVida(painted.vida, agora.vida) &&
    mesmaMoldura(painted.moldura, agora.moldura) &&
    mesmaSegunda(painted.segunda, agora.segunda)
  )
}

export interface TokenEntry {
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
  /** VEÍCULO COM CORPO (V3): a arte do objeto, no lugar do disco. `null` = ficha de sempre. */
  corpo: CorpoNaTela | null
  /** MOLDURA (item 33): o aro desenhado e o personagem que sai dele. `null` = o aro liso, no `ring`. */
  moldura: VistaDaMoldura | null
  /** Encaixa a foto e a moldura de novo com as medidas da última pintura: a textura chega depois dela. */
  reencaixar: (() => void) | null
  /** Põe as marcas e os selos acima da cabeça que a moldura deixou sair. Como o `reencaixar`, roda de novo quando a textura chega. */
  porNoAlto: (() => void) | null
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
  /** O balão da FALA (`balaoDaFala.ts`). Nasce na primeira vez que a ficha fala e depois só se esvazia, como os selos. */
  fala: BalaoDaFala | null
  /** O raio do disco (ou da moldura) da última pintura: o balão da fala se põe acima dele a cada zoom. */
  raio: number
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
