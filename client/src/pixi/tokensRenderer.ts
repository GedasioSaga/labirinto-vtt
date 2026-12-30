import { Container, Graphics, type Sprite, Text, Texture } from 'pixi.js'
import { convertFileSrc } from '@tauri-apps/api/core'
import { createTokenGlides, stepGlides, syncGlide, type GlidePoint } from '../player/tokenGlide'
import { curvaDePeso } from '../puzzles/estatuas/deslizeDaEstatua'
import type { MarcaDaFichaNoCampo } from '../lib/batalha/marcasNoCampo'
import { ALVO_PARADO_ALPHA, alphaDoPulso, BRASA, corDoLado, desenharAnel, desenharCantos, desenharLado, desenharSinalDoLado, raioDoAnel } from './drawMarcasDoCampo'
import type { Token, WatchAlert } from '../types/map'
import {
  SECRET_ITEM_ALPHA,
  SELECTION_COLOR,
  TOKEN_FRAME_COLOR,
  TOKEN_FRAME_WIDTH,
  TURN_RING_BEAT_EVERY_MS,
  TURN_RING_BEAT_MS,
} from './constants'
import { drawTokenCircle, tokenCircleRadius } from './drawTokens'
import { tokenLabelTop } from './drawTokenHealth'
import { mesmaVida, type VidasDaCena } from '../lib/vidaDaFicha'
import { parseHexColor, tokenFillColor } from '../lib/tokenColor'
import { corDaFicha } from '../regras/vida/corDoJeito'
import { isHidden, rotationToRadians } from '../lib/itemTransform'
import { isTokenPhotoData, tokenPhotoLabel, tokenPhotoRef } from '../lib/tokenPhoto'
import {
  criarTextoDosSelos,
  escalarTextoDosSelos,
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
import { estaCongelada } from '../lib/congelar'
import { drawFrostBadge } from './drawTokenFrozen'
import { faseDoMarcador } from './drawMarcadorDeContinente'
import { descidaDosNomes, type NomeNoMapa } from '../lib/nomesEncostados'
import { criarVistaDoMarcador, escalarVistaDoMarcador, pintarVistaDoMarcador, posarVistaDoMarcador } from './vistaDoMarcador'
import { lerAura } from '../lib/auras'
import { criarAurasNoMapa } from './auras/vistaDaAura'
import { AWAY_TOKEN_ALPHA, desenharAroDoJeito, drawAwaySeal, HIDDEN_TOKEN_GHOST_ALPHA, NO_AWAY_TOKENS, poseDaBatida, poseDaChegada, SECRET_RING_GAP, strokeDashedCircle, TOKEN_LABEL_FONT_SIZE, TOKEN_LIFT_MS, TOKEN_LIFT_SCALE, TOKEN_SETTLE_MS, TURN_RING_LABEL, TURN_RING_PULSE_MS, type PulsoDaVez } from './fichas/desenhoDaFicha'
import { peDosSelos, topoDaFicha } from './fichas/altoDaFicha'
import { posarBalao, topoDoBalao } from './fichas/balaoDaFala'
import { escreverAFala, livrarAsMarcas } from './fichas/falasNaCena'
import { SEM_APARENCIA, type AparenciaDasFichas } from './fichas/aparenciaDasFichas'
import { raioDaFoto } from './fichas/moldura/medidas'
import { contornarCorpo, girarCorpos, pararCorpo, reescalarCorpo, sincronizarCorpo } from './fichas/corpoDoVeiculo'
import { andarAsViagens, criarViagens, poseNaTela, seguirViagem } from './fichas/viagemDoVeiculo'
import { createTokenTurns } from '../player/tokenTurn'
import { altoDoCorpoNoMeio, temCorpo } from '../regras/veiculo/corpo'
import { encaixarDentro, sincronizarMoldura, soltarMoldura, topoDaMoldura } from './fichas/moldura/vistaDaMoldura'
import { textoComAltura } from '../regras/movimento/rotulo'
import type { TokenGlideContext, TokensMotion, TokensRenderer } from './fichas/tiposDoRenderer'
import { ensureGraphics, ensureSprite, syncAlerta, syncHealthBar, textureDoArquivo } from './fichas/pecasDaFicha'
import { DEGRAU_DO_PULSO_MS, easeOutCubic, MARCADOR_SELECAO_RX, MARCADOR_SELECAO_RY, NO_PINS, NO_REMOTE_MOVES, paintIsCurrent, progressOf, SEM_ALERTAS, SEM_CAMPO, SEM_FORMAS, SEM_SELOS, SEM_VIDAS, SINAL_RAIO, SINAL_VAO, VIDA_NA_HORA_MS, type ScaleTween, type TokenEntry, type TokenPaint } from './fichas/entradaDaFicha'

// O desenho miúdo da ficha, o contrato do renderer e a entrada do cache moram em `fichas/` (Fase 3, 11/12/2026);
// o renderer reexporta o que era público daqui.
export { AWAY_TOKEN_ALPHA, TOKEN_LABEL_FONT_SIZE, TOKEN_LIFT_SCALE, TURN_RING_LABEL } from './fichas/desenhoDaFicha'
export type { TokenGlideContext, TokensMotion, TokensRenderer } from './fichas/tiposDoRenderer'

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
  let ultimaCasa = 1
  /** As fichas com a marca "?" ou "!" da vida (`definirMarcasDaVida`): nenhum balão fica por cima dela. */
  let marcadas: ReadonlySet<string> = new Set()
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
  /** Veículos com corpo virando para onde andam (`fichas/corpoDoVeiculo.ts`). */
  const girosDoCorpo = createTokenTurns()
  /** Veículos que a jogadora dirigiu, andando pelo caminho deles (`fichas/viagemDoVeiculo.ts`). */
  const viagens = criarViagens()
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
    girarCorpos(girosDoCorpo, now, (id) => cache.get(id)?.corpo)
    andarAsViagens(viagens, girosDoCorpo, now, (id) => cache.get(id))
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
    if (scaleTweens.size === 0 && glides.size === 0 && viagens.size === 0 && girosDoCorpo.size === 0 && pinosGirando.size === 0 && pulsoDaVez === null) stopTicking()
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
    if (relogioDaVida !== null) { clearTimeout(relogioDaVida); relogioDaVida = null }
    for (const { corpo } of cache.values()) pararCorpo(corpo)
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
    auras.sincronizar(token.id, entry.wrapper, lerAura(token.aura), outlineRadius, topoDaMoldura(entry.moldura, entry.turnRing ?? entry.ring), away ? AWAY_TOKEN_ALPHA : 1)
  }

  /** O deslize em curso desta ficha já vai para `target`? (redesenho sem relação não o corta) */
  function glidingTo(id: string, target: GlidePoint): boolean {
    const track = glides.get(id)
    return track !== undefined && track.toX === target.x && track.toY === target.y
  }

  function altoSemFala(entry: TokenEntry): number {
    return topoDaFicha(entry.raio, [entry.marks, entry.alerta, entry.selos], entry.moldura?.cabeca ?? null)
  }

  /** O y, contado do centro da ficha, do que ela tem mais alto agora: é em cima dele que o número do arrasto se põe. */
  function altoDe(tokenId: string): number | null {
    const entry = cache.get(tokenId)
    if (entry === undefined || entry.painted === null || entry.painted.pino !== null) return null
    const alto = altoSemFala(entry)
    return entry.fala === null || !entry.fala.raiz.visible ? alto : Math.min(alto, topoDoBalao(entry.fala))
  }

  /** Nome no zoom atual. A ficha que é pino esconde o nome dela: o pino leva o seu, do tamanho fixo dele. */
  function applyLabelSizing(entry: TokenEntry): void {
    const sizing = screenLabelSizing(TOKEN_LABEL_FONT_SIZE, lastCameraScale)
    entry.label.scale.set(sizing.scale)
    entry.label.visible = sizing.visible && (entry.painted === null || entry.painted.pino === null)
    if (entry.marcador !== null) escalarVistaDoMarcador(entry.marcador, lastCameraScale)
    if (entry.selos !== null) escalarTextoDosSelos(entry.selos, lastCameraScale)
    if (entry.fala !== null) posarBalao(entry.fala, altoSemFala(entry), lastCameraScale)
  }

  function livrarMarcas(): void {
    livrarAsMarcas({ fichas: ultimasFichas, vistaDe: (id) => cache.get(id), alto: altoSemFala, marcadas, casa: ultimaCasa })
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
    texto.position.y = peDosSelos(outlineRadius, entry.marks, entry.moldura?.cabeca ?? null, entry.corpo !== null)
    return mudou && conteudo !== ''
  }

  function setCameraScale(cameraScale: number): void {
    lastCameraScale = cameraScale
    for (const entry of cache.values()) {
      applyLabelSizing(entry)
      reescalarCorpo(entry.corpo, cameraScale)
    }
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
      // O nome do veículo com corpo cede a vez: fica embaixo dos de quem vai a bordo, e cada um deles junto da própria ficha.
      nomes.push({ x: token.x, topo: token.y + entry.nomeTopo, texto: entry.label.text, fonte: TOKEN_LABEL_FONT_SIZE * entry.label.scale.y, tamanho: temCorpo(token) ? 0 : token.size })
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
    escreverAFala(entry, '')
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
    aparencia: AparenciaDasFichas = SEM_APARENCIA,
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
        girosDoCorpo.delete(id)
        viagens.delete(id)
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
    /** Quem começou uma frase neste desenho: vem para a frente no fim, para a ficha vizinha não cobrir o balão. */
    const comecaramAFalar: Container[] = []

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
          corpo: null,
          moldura: null,
          reencaixar: null,
          porNoAlto: null,
          ring,
          turnRing: null,
          bar: null,
          label,
          nomeTopo: 0,
          marks,
          selos: null,
          fala: null,
          raio: 0,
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
      }
      // CAMADAS: a ficha de camada escolhida desenha no nó dela; mudou de camada, a vista muda de nó.
      const alvo = noDaFicha === undefined ? container : noDaFicha(token)
      // O veículo com corpo entra por baixo: quem vai a bordo aparece em cima dele.
      if (entry.wrapper.parent !== alvo) alvo.addChildAt(entry.wrapper, token.corpo === undefined ? alvo.children.length : 0)

      // Passo do jogador: do lugar antigo ao novo. A ficha na mão do mestre
      // nunca desliza atrás do ponteiro, e a que o mestre mexeu vai direto —
      // inclusive a que ainda deslizava, quando o alvo dela muda (Ctrl+Z, setas).
      // Antes da pintura: toda ficha anda, repintada ou não.
      const target = { x: token.x, y: token.y }
      const animate = glideAllowed && token.id !== handId && (remoteMoveIds.has(token.id) || glidingTo(token.id, target))
      const pesada = animate && glide?.pesadas?.has(token.id) === true
      const at = syncGlide(glides, token.id, { shown, target, now, animate, ...(pesada ? { curva: curvaDePeso } : {}) })
      entry.wrapper.position.set(at.x, at.y)
      // Na mão do mestre ele vira junto com o ponteiro; o passo do jogador e o Ctrl+Z giram até a frente nova.
      const animar = token.corpo !== undefined && sameScene && token.id !== handId && canAnimate()
      seguirViagem(viagens, token, tokens, gridSize, poseNaTela(token, shown, entry.corpo), { desliza: animate, andou: remoteMoveIds.has(token.id), now })
      entry.corpo = sincronizarCorpo(entry.corpo, pinos.has(token.id) ? { ...token, corpo: undefined } : token, gridSize, entry.ring, { escala: lastCameraScale, resolucao: 1, movimento: motion, ...aparencia.corpo }, { giros: girosDoCorpo, now, animar })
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
      const textoDosSelos = pino === null ? textoComAltura(textoDosSelosNaFicha(selos.get(token.id)), token, { tokens, grid: gridSize }) : ''
      // OLHOS DO GUARDA: o pino do continente não leva balão, como não leva condição.
      const alerta = pino === null ? (alertas.get(token.id) ?? null) : null
      // CAMPO DE BATALHA: o pino do continente não leva marca de batalha.
      const marcaDoCampo = pino === null ? (campo.get(token.id) ?? null) : null
      // MOLDURA E SEGUNDA BARRA (22/12/2026, itens 33 e 34): o pino do continente não leva nenhuma das duas.
      const moldura = pino === null && token.corpo === undefined ? aparencia.moldura(token) : null
      const segunda = pino === null ? (aparencia.segundas.get(token.id) ?? null) : null
      const pintura: TokenPaint = { token, gridSize, selected, isTurn, away, pino, vida, forma, selos: textoDosSelos, alerta, campo: marcaDoCampo, moldura, segunda }
      // Pintura em dia: a ficha só andou (acima). É o caso de quase toda ficha
      // a cada passo do arrasto de OUTRA.
      if (paintIsCurrent(entry.painted, pintura)) continue

      const ghost = isHidden(token)
      entry.wrapper.alpha = ghost ? HIDDEN_TOKEN_GHOST_ALPHA : token.secret ? SECRET_ITEM_ALPHA : 1
      if (pino !== null) {
        // O pino não leva moldura nem aura, como não leva vida nem condição.
        entry.moldura = soltarMoldura(entry.moldura)
        entry.reencaixar = null
        entry.porNoAlto = null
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
      // ROTINA DE NPC: a cor do jeito (ou a que o mestre deu) na ficha com vida. Só no mestre: a ficha chega à jogadora sem `vida`.
      const corDoJeito = token.vida === undefined ? null : parseHexColor(corDaFicha(token.vida))
      const corEscolhida = corDoJeito ?? parseHexColor(token.color)
      // CAMPO DE BATALHA: na batalha o lado da ficha toma o lugar da moldura, colado na foto.
      const molduraAgora = corDoCampo === null ? moldura : null
      const dona = entry
      const molduraEm = (raio: number, foto: Sprite | null) => (molduraAgora === null ? null : {
        wrapper: dona.wrapper,
        moldura: molduraAgora,
        raio,
        foto,
        corDoDisco: tokenFillColor(token),
        cor: corEscolhida,
        aneis: dona.ring,
        // O selo do Volto já e o floco são desenhados no anel: com um deles, a cabeça não passa por cima.
        cabecaSobre: away || estaCongelada(token) ? null : (dona.turnRing ?? dona.ring),
        alfa: away ? AWAY_TOKEN_ALPHA : 1,
      })

      // `tokenPhotoRef` devolve `null` (e não `undefined`) para token
      // construído fora do type-checker — mapa legado antes da migração, ou o
      // `addToken` cru que vários specs e2e fazem via `page.evaluate`. Sem
      // isso, `undefined !== null` entrava no ramo "tem imagem" e quebrava em
      // `convertFileSrc(undefined)` onde a ponte do Tauri não existe.
      // BATALHA F3: a imagem da forma vence a foto (e o disco) enquanto vale.
      const photoRef = forma ?? tokenPhotoRef(token)
      const comCorpo = temCorpo(token)
      if (comCorpo) {
        ensureGraphics(entry).clear()
        entry.moldura = soltarMoldura(entry.moldura)
        outlineRadius = baseDoLado = altoDoCorpoNoMeio(token, gridSize)
        if (selected) contornarCorpo(entry.ring, token, gridSize, { width: 4, color: SELECTION_COLOR })
        else if (ghost || token.secret === true) contornarCorpo(entry.ring, token, gridSize, { width: 2, color: 0xffffff })
      } else if (photoRef !== null) {
        const sprite = ensureSprite(entry)
        const radius = (gridSize * token.size) / 2
        // A foto é recortada DENTRO da moldura: raio do token menos a
        // espessura do anel, senão o latão cobriria a borda da foto.
        const photoRadius = raioDaFoto(radius, molduraAgora)
        entry.photoMask?.clear().circle(0, 0, photoRadius).fill({ color: 0xffffff })
        // Anchor já é 0.5 (ensureSprite), então gira em torno do centro do
        // token. `undefined` → 0 radiano: aparência idêntica à de hoje
        // (types/map.ts documenta Token.rotation undefined === 0).
        sprite.rotation = rotationToRadians(token.rotation)
        // Depois do giro: o personagem que sai do anel gira com a foto.
        entry.reencaixar = () => {
          dona.moldura = sincronizarMoldura(dona.moldura, molduraEm(radius, sprite))
          if (dona.moldura === null) encaixarDentro(sprite, photoRadius)
        }
        entry.reencaixar()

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
              // A proporção só é conhecida com a textura na mão, e a ficha pode ter mudado de tamanho enquanto ela vinha.
              currentEntry.reencaixar?.()
              currentEntry.porNoAlto?.()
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
        if (corDoCampo !== null) desenharLado(entry.ring, photoRadius, corDoCampo)
        else if (molduraAgora === null)
          entry.ring
            .circle(0, 0, radius - TOKEN_FRAME_WIDTH / 2)
            .stroke({ width: TOKEN_FRAME_WIDTH, color: corEscolhida ?? TOKEN_FRAME_COLOR })
        if (selected) {
          entry.ring.circle(0, 0, radius).stroke({ width: 4, color: SELECTION_COLOR })
        }
        outlineRadius = radius
        baseDoLado = photoRadius
      } else {
        const graphics = ensureGraphics(entry)
        // Com moldura o disco é do tamanho da ficha com foto, e a seleção vai no anel, como nela.
        const radius = molduraAgora === null ? tokenCircleRadius(gridSize, token.size) : (gridSize * token.size) / 2
        entry.moldura = sincronizarMoldura(entry.moldura, molduraEm(radius, null))
        if (molduraAgora === null) drawTokenCircle(graphics, radius, selected, tokenFillColor(token))
        else {
          graphics.clear().circle(0, 0, raioDaFoto(radius, molduraAgora)).fill({ color: tokenFillColor(token) })
          if (selected) entry.ring.circle(0, 0, radius).stroke({ width: 4, color: SELECTION_COLOR })
        }
        // Círculo genérico é simétrico hoje, mas gira igual ao sprite pra
        // não haver salto visual quando o token ganha/perde imagem depois.
        graphics.rotation = rotationToRadians(token.rotation)
        outlineRadius = radius
        baseDoLado = radius
        if (corDoCampo !== null) desenharLado(entry.ring, radius, corDoCampo)
        else if (corDoJeito !== null && molduraAgora === null) desenharAroDoJeito(entry.ring, radius, corDoJeito)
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
      if (ghost && !comCorpo) strokeDashedCircle(entry.ring, outlineRadius)
      else if (token.secret === true && !comCorpo) strokeDashedCircle(entry.ring, outlineRadius + SECRET_RING_GAP)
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
      // O personagem que sai da moldura as leva para cima da cabeça dele, com os selos e o balão (`fichas/altoDaFicha.ts`).
      const raioDaBorda = outlineRadius
      const marcar = () => drawTokenConditions(dona.marks, tokenConditionsOf(token), raioDaBorda, gridSize, condicoesPropriasOf(token), dona.moldura?.cabeca ?? null)
      marcar()
      // OLHOS DO GUARDA: "?" desconfia, "!" percebeu — o mestre lê no guarda se a ficha chamou atenção.
      syncAlerta(entry, alerta, outlineRadius)
      // BATALHA F3: os selos ("ATORDOADO 2") logo acima das marcas, em pé como elas.
      if (syncSelos(entry, textoDosSelos, outlineRadius)) changedLabels += 1
      entry.raio = outlineRadius
      entry.porNoAlto = () => {
        marcar()
        if (dona.selos !== null) dona.selos.position.y = peDosSelos(raioDaBorda, dona.marks, dona.moldura?.cabeca ?? null, comCorpo)
        applyLabelSizing(dona)
      }
      if (escreverAFala(entry, token.fala ?? '')) {
        changedLabels += 1
        comecaramAFalar.push(entry.wrapper)
      }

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
    for (const wrapper of comecaramAFalar) wrapper.parent?.addChild(wrapper)
    // Depois de toda ficha no lugar e com o nome no tamanho do zoom: nenhum nome por cima do outro.
    ultimasFichas = tokens
    ultimaCasa = gridSize
    separarNomes(tokens)
    livrarMarcas()
    for (const token of tokens) {
      const entry = cache.get(token.id)
      if (entry !== undefined) posarSinal(entry)
    }
    atualizarPulsoDosAlvos()
    if (glides.size > 0 || viagens.size > 0 || pinosGirando.size > 0 || girosDoCorpo.size > 0) startTicking()
    // Depois da pintura: o anel da vez nova já existe. Movimento reduzido (lido só na troca): o anel aparece parado.
    if (vezMudou && vezTokenId !== null) pulsar(vezTokenId, 'chegada')
    if (vezTokenId !== null) agendarBatida()
    return changedLabels
  }

  const definirMarcasDaVida = (ids: ReadonlySet<string>): void => { marcadas = ids; livrarMarcas() }
  return { draw, setCameraScale, levantar, cancelarAnimacoes, involucroDe: (tokenId) => cache.get(tokenId)?.wrapper ?? null, altoDe, mostrarVidaDe, definirMarcasDaVida }
}
