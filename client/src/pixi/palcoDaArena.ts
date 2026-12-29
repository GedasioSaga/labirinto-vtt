import { Application, Container, Graphics, Sprite, Texture, type Ticker } from 'pixi.js'
import type { ConsultaDaFicha } from '../components/batalha/MiraDoGolpe'
import { CASA_DA_ARENA, centroDaCasaSob } from '../lib/arena/grade'
import type { PalcoDaArenaProps } from '../lib/arena/tipos'
import { direcaoDaRotacao, type Direcao } from '../lib/batalha/area'
import { tokenRadiusOf } from '../lib/doorReach'
import { movimentoReduzido as prefersReducedMotion } from '../lib/movimento'
import type { CondicaoPropria, Token } from '../types/map'
import { mirasParaDesenhar, useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { criarAlcanceDoGolpe } from './alcanceDoGolpe'
import { aurasNoMapa, criarAurasDaBatalha, type AuraNoMapa } from './drawAuras'
import { desenharZonasNaCamada, zonasNoMapa, type ZonaNoMapa } from './drawZonas'
import { criarGradeDaBatalha } from './gradeDaBatalha'
import { ALTURA_DO_CORPO_EM_CASAS, createJudgeDoMapa } from './judgeDoMapa'
import { snapToPhysicalPixel } from './pixelAlign'
import { currentRendererResolution, watchDevicePixelRatio } from './rendererResolution'
import { createDebouncedTask, syncWorldTextResolution } from './textResolution'
import { findTokenAt } from './tokenInteraction'
import { createTokensRenderer } from './tokensRenderer'
import { guardarAsVagasDoLote } from './vagaNoLote'
import { porCaidasNasTelas, registrarFichasDoImpacto } from './impactoNasFichas'
import { fitCamera, freeArea, panBy, zoomAt, type Bounds, type Camera } from './world'

/**
 * O PALCO DA ARENA DE TESTES (Escritor B da fase 1, seção 3b "D1" de
 * docs/planos/batalha-arena-de-testes-plano.md): um Pixi próprio e leve, sem
 * store, montado só com peças que não leem o mapa:
 *
 *   stage
 *     └ world (câmera: pan no vazio, zoom na roda)
 *         ├ chão (um retângulo do tamanho da grade)
 *         ├ grade da batalha (`gradeDaBatalha.ts`)
 *         ├ fichas (`tokensRenderer.ts`: anel e pulso da vez, vida, selos, foto da forma)
 *         └ Judge (`judgeDoMapa.ts`: árbitro, ou o corpo do boneco)
 *
 * O RELÓGIO DE QUADROS SÓ ANDA COM ANIMAÇÃO: o app nasce parado
 * (`autoStart: false`) e as peças recebem um relógio que liga o `app.ticker`
 * enquanto alguém está inscrito (pulso da vez, ficha na mão, Judge respirando,
 * foto ainda carregando) e o desliga no último que sai. O resto (desenho
 * novo, pan, zoom) pede UM quadro (`pedirQuadro`).
 *
 * Duas telas Pixi ao mesmo tempo: com o mundo do livro aberto por cima do
 * editor, o `PixiCanvas` do editor continua vivo atrás (o relógio dele é dele;
 * pausá-lo é mexer no editor, fora deste palco). Este palco, parado, não custa
 * quadro nenhum.
 */

/** O que o palco desenha: as props sem as funções. */
export type DadosDoPalco = Omit<PalcoDaArenaProps, 'onMover' | 'onTocarFicha' | 'onConsulta'>

export interface OpcoesDoPalco {
  /** As props de agora (lidas a cada `atualizar` e ao ficar pronto). */
  dados: () => DadosDoPalco
  onMover: (tokenId: string, x: number, y: number) => void
  onTocarFicha: (tokenId: string) => void
  /** O WebGL não subiu: o palco fica vazio. */
  aoFalhar: (erro: unknown) => void
  /** O contexto WebGL caiu: quem montou troca este palco por um novo. */
  aoPerderContexto: () => void
  /**
   * O que flutua por cima do palco (faixa da ordem, menu da vez, placar), em px
   * relativos ao canvas: o enquadramento põe a grade na parte que sobra
   * (`freeArea`). Ausente = o canvas inteiro.
   */
  obstaculos?: () => Bounds[]
}

export interface PalcoPixiDaArena {
  /** As props mudaram: redesenha (antes de pronto, só guarda para a montagem). */
  atualizar: () => void
  /**
   * O que flutua sobre o palco mudou (o Registro abriu ou fechou, T0 do auditor do bloco 8): enquadra a grade de novo na
   * parte livre. A câmera que o mestre mexeu (pan ou zoom) fica onde ele deixou.
   */
  reenquadrar: () => void
  /** Onde a ficha está na tela, em px da janela; `null` antes de pronto, depois de destruído ou ficha desconhecida. */
  readonly consulta: ConsultaDaFicha
  destruir: () => void
}

/** Px de tela em volta da grade quando ela é enquadrada. */
const MARGEM_DO_ENQUADRE = 48
/** Px de tela que o ponteiro anda antes de o toque virar arrasto (abaixo disso é clique). */
const LIMIAR_DO_ARRASTO = 4
/** Teto da espera pela foto das fichas com o relógio ligado (a que não carrega fica vazia, sem segurar o relógio). */
const PRAZO_DAS_FOTOS_MS = 3000
/** Sem as condições criadas (o palco do Dragon Ball): a cor do raio sai da de fábrica ou do tipo. */
const SEM_CRIADAS: readonly CondicaoPropria[] = []
const COR_DO_FUNDO = 0x141417
const COR_DO_CHAO = 0x3b3934
const COR_DA_BORDA = 0x5a564d
const BORDA_DO_CHAO_PX = 2

/** Algum sprite de foto ainda sem textura (a carga é assíncrona e não pede quadro sozinha)? */
/** L4 (9b-SOS (a)): a seta da frente: quanto passa do aro, quanto entra nele e a meia largura (px do mundo). */
const SETA_FORA_PX = 9
const SETA_DENTRO_PX = 3
const SETA_MEIA_LARGURA_PX = 8
const COR_DA_FRENTE = 0xf2c94c
const COR_DO_CONTORNO_DA_FRENTE = 0x2a1f0a
const CONTORNO_DA_FRENTE_PX = 2
const PASSO_DA_FRENTE: Record<Direcao, readonly [number, number]> = { norte: [0, -1], leste: [1, 0], sul: [0, 1], oeste: [-1, 0] }

/**
 * L4 (9b-SOS (a)): A FRENTE DE CADA FICHA, uma seta no aro do lado para onde ela olha (`Token.rotation`, a mesma conta
 * do host, `direcaoDaRotacao`), para o mestre ver quem está de costas. Ficha sem frente fica sem seta (o "pelas costas"
 * fica "não sei"). Devolve "Nome:frente" de cada seta, para o `data-frentes` do palco.
 */
function desenharFrentes(camada: Graphics, tokens: readonly Token[]): string {
  camada.clear()
  const marcadas: string[] = []
  for (const token of tokens) {
    const frente = direcaoDaRotacao(token.rotation)
    if (frente === null) continue
    const [dx, dy] = PASSO_DA_FRENTE[frente]
    const raio = tokenRadiusOf(token, CASA_DA_ARENA)
    const ponta = { x: token.x + dx * (raio + SETA_FORA_PX), y: token.y + dy * (raio + SETA_FORA_PX) }
    const base = { x: token.x + dx * (raio - SETA_DENTRO_PX), y: token.y + dy * (raio - SETA_DENTRO_PX) }
    camada
      .poly([ponta.x, ponta.y, base.x - dy * SETA_MEIA_LARGURA_PX, base.y + dx * SETA_MEIA_LARGURA_PX, base.x + dy * SETA_MEIA_LARGURA_PX, base.y - dx * SETA_MEIA_LARGURA_PX])
      .fill({ color: COR_DA_FRENTE })
      .stroke({ width: CONTORNO_DA_FRENTE_PX, color: COR_DO_CONTORNO_DA_FRENTE })
    marcadas.push(`${token.name.trim() || token.id}:${frente}`)
  }
  return marcadas.join(' ')
}

function temFotoCarregando(no: Container): boolean {
  for (const filho of no.children) {
    if (filho instanceof Sprite && filho.visible && filho.texture === Texture.EMPTY) return true
    if (filho.children.length > 0 && temFotoCarregando(filho)) return true
  }
  return false
}

type Gesto =
  | { tipo: 'ficha'; pointerId: number; tokenId: string; inicioX: number; inicioY: number; difX: number; difY: number; movido: boolean }
  | { tipo: 'pan'; pointerId: number; ultimoX: number; ultimoY: number }

export function criarPalcoDaArena(el: HTMLElement, opcoes: OpcoesDoPalco): PalcoPixiDaArena {
  guardarAsVagasDoLote()
  const app = new Application()
  let destruido = false
  let desmontar: (() => void) | null = null
  let atualizarMontado: (() => void) | null = null
  let reenquadrarMontado: (() => void) | null = null
  let consultaMontada: ConsultaDaFicha | null = null

  const montar = () => {
    app.canvas.style.display = 'block'
    app.canvas.style.touchAction = 'none'
    el.appendChild(app.canvas)
    const perderContexto = () => {
      if (!destruido) opcoes.aoPerderContexto()
    }
    app.canvas.addEventListener('webglcontextlost', perderContexto)

    // Os cliques vêm do DOM (abaixo), testados à mão no mundo: o Pixi não procura alvo.
    app.stage.eventMode = 'none'
    const world = new Container()
    const chao = new Graphics()
    const grade = criarGradeDaBatalha()
    const fichas = new Container()
    app.stage.addChild(world)

    // ── Relógio: o ticker do app só roda com alguém inscrito ──
    const inscritos = new Set<unknown>()
    let quadroPedido = 0
    const pedirQuadro = () => {
      if (destruido || app.ticker.started || quadroPedido !== 0) return
      quadroPedido = requestAnimationFrame(() => {
        quadroPedido = 0
        if (!destruido) app.render()
      })
    }
    const acertarRelogio = () => {
      if (inscritos.size > 0 && !app.ticker.started) app.ticker.start()
      else if (inscritos.size === 0 && app.ticker.started) {
        app.ticker.stop()
        // O último quadro da animação fica na tela.
        pedirQuadro()
      }
      el.dataset.relogio = app.ticker.started ? 'ligado' : 'parado'
    }
    const relogio: Pick<Ticker, 'add' | 'remove'> = {
      add(fn, contexto, prioridade) {
        app.ticker.add(fn, contexto, prioridade)
        inscritos.add(fn)
        acertarRelogio()
        return app.ticker
      },
      remove(fn, contexto) {
        app.ticker.remove(fn, contexto)
        inscritos.delete(fn)
        acertarRelogio()
        return app.ticker
      },
    }

    // A AURA DA FICHA anda aqui também: no palco, o relógio é este mesmo (só roda com alguém inscrito).
    const tokensRenderer = createTokensRenderer({ ticker: relogio, reducedMotion: prefersReducedMotion, quadros: relogio, tela: () => app.screen })
    // T3 (D4 da batalha, `impactoNasFichas.ts`): a ficha atingida recua e a que cai tomba também no palco da Arena.
    const soltarImpactoDasFichas = registrarFichasDoImpacto((tokenId) => tokensRenderer.involucroDe?.(tokenId) ?? null, relogio)
    // L11: o que o Judge desenhado cobre (`medirOJudge`, abaixo) é medido depois que o desenho assenta.
    const tarefaDoJudge = createDebouncedTask(() => medirOJudge())
    const judge = createJudgeDoMapa({
      movimento: { ticker: relogio, reducedMotion: prefersReducedMotion },
      aoMudar: () => {
        pedirQuadro()
        tarefaDoJudge.schedule()
      },
    })
    // ALCANCE DO GOLPE (conserto de 23/11, 0.5.95): as casas da mira aberta, sobre a grade e por baixo das fichas, como no
    // mapa. A mira (`MiraDoGolpe`) escreve na store; o palco só lê. O brilho anda no relógio do palco (liga só com mira).
    const alcanceDoGolpe = criarAlcanceDoGolpe({ ticker: relogio, reducedMotion: prefersReducedMotion }, (estado) => {
      el.dataset.alcanceDoGolpe = `${estado.miras}:${estado.casas}:${estado.animando ? 'anima' : 'parado'}`
    })
    // L1 (laboratório de mecânicas): AS ZONAS E AS AURAS NO CHÃO, com a mesma camada do mapa (`drawAuras.ts`, e as zonas
    // por baixo dela, `drawZonas.ts`), sobre a grade e por baixo do alcance e das fichas. A entrada anda no relógio do palco.
    const auras = criarAurasDaBatalha({ ticker: relogio, reducedMotion: prefersReducedMotion })
    let aurasDeAgora: AuraNoMapa[] = []
    let zonasDeAgora: ZonaNoMapa[] = []
    const desenharOChaoDaBatalha = () => {
      auras.desenhar(aurasDeAgora, camera.scale)
      desenharZonasNaCamada(auras.camada, zonasDeAgora, camera.scale, { ticker: relogio, reducedMotion: prefersReducedMotion })
      el.dataset.zonas = String(zonasDeAgora.length)
      el.dataset.auras = String(aurasDeAgora.length)
    }
    // L4 (9b-SOS (a)): a seta da frente de cada ficha, por cima delas (`desenharFrentes`).
    const frentes = new Graphics()
    world.addChild(chao, grade.camada, auras.camada, alcanceDoGolpe.camada, fichas, frentes, judge.camada)
    const desenharAlcance = () => {
      if (destruido) return
      alcanceDoGolpe.desenhar(mirasParaDesenhar(useMiraNoMapa.getState()), camera.scale)
      pedirQuadro()
    }
    const pararDeOuvirAMira = useMiraNoMapa.subscribe((estado, antes) => {
      if (estado.local !== antes.local || estado.remotas !== antes.remotas || estado.foco !== antes.foco) desenharAlcance()
    })

    // A foto da ficha chega depois do desenho: o relógio fica ligado até ela chegar (ou o prazo vencer).
    let prazoDasFotos = 0
    const vigiarFotos = () => {
      if (!temFotoCarregando(fichas) || performance.now() > prazoDasFotos) relogio.remove(vigiarFotos)
    }
    const esperarFotos = () => {
      if (!temFotoCarregando(fichas)) return
      prazoDasFotos = performance.now() + PRAZO_DAS_FOTOS_MS
      relogio.add(vigiarFotos)
    }

    // ── Câmera ──
    let camera: Camera = { x: 0, y: 0, scale: 1 }
    /** A pessoa já mexeu (pan ou zoom): redimensionar não enquadra de novo. */
    let cameraMexida = false
    let colunas = 0
    let linhas = 0

    const sincronizarTextos = () => {
      if (destruido) return
      el.dataset.textResolution = String(syncWorldTextResolution(world, camera.scale, app.renderer.resolution))
      pedirQuadro()
    }
    const tarefaDosTextos = createDebouncedTask(sincronizarTextos)

    const aplicarCamera = () => {
      const res = app.renderer.resolution
      world.position.set(snapToPhysicalPixel(camera.x, res), snapToPhysicalPixel(camera.y, res))
      world.scale.set(camera.scale)
      const { width, height } = app.screen
      const minX = -camera.x / camera.scale
      const minY = -camera.y / camera.scale
      const maxX = (width - camera.x) / camera.scale
      const maxY = (height - camera.y) / camera.scale
      grade.ajustarAVista({ left: minX, top: minY, right: maxX, bottom: maxY }, camera.scale, res)
      judge.ajustarAVista({ minX, minY, maxX, maxY })
      tokensRenderer.setCameraScale(camera.scale)
      // A câmera em px de tela, como o `dataset.relogio`: a jornada por cliques acha a casa na tela e arrasta a ficha.
      el.dataset.camera = `${camera.x} ${camera.y} ${camera.scale}`
      tarefaDoJudge.schedule()
      // A borda das casas é em px de tela: o zoom a refaz (a mesma lista e a mesma escala não refazem nada).
      alcanceDoGolpe.desenhar(mirasParaDesenhar(useMiraNoMapa.getState()), camera.scale)
      desenharOChaoDaBatalha()
      pedirQuadro()
    }

    const enquadrar = () => {
      const { width, height } = app.screen
      if (width <= 0 || height <= 0 || colunas <= 0 || linhas <= 0) return
      // Na parte que a faixa, o menu e o placar não cobrem: a ficha do Lado A não nasce embaixo do menu.
      const livre = freeArea({ width, height }, opcoes.obstaculos?.() ?? [])
      const naArea = fitCamera(
        { minX: 0, minY: 0, maxX: colunas * CASA_DA_ARENA, maxY: linhas * CASA_DA_ARENA },
        { width: livre.maxX - livre.minX, height: livre.maxY - livre.minY },
        MARGEM_DO_ENQUADRE,
      )
      camera = { scale: naArea.scale, x: naArea.x + livre.minX, y: naArea.y + livre.minY }
      aplicarCamera()
      tarefaDosTextos.schedule()
    }

    // ── Desenho ──
    let dados = opcoes.dados()
    /** As fichas de agora, cópia mutável (o renderer e o toque pedem `Token[]`). */
    let fichasDeAgora: Token[] = []
    /** A ficha na mão: desenhada aqui até soltar. */
    let naMao: { tokenId: string; x: number; y: number } | null = null

    const desenharFichas = () => {
      fichasDeAgora = dados.tokens.map((token) => (naMao !== null && token.id === naMao.tokenId ? { ...token, x: naMao.x, y: naMao.y } : token))
      const nomesNovos = tokensRenderer.draw(
        fichas,
        fichasDeAgora,
        CASA_DA_ARENA,
        null,
        camera.scale,
        undefined,
        undefined,
        undefined,
        dados.vidas,
        undefined,
        dados.vezTokenId,
        dados.fotoDaForma,
        dados.selos,
      )
      // Na luta que já estava em curso, quem está no chão nasce deitado.
      porCaidasNasTelas()
      if (nomesNovos > 0) sincronizarTextos()
      esperarFotos()
      tarefaDoJudge.schedule()
      // As zonas e as auras pelas fichas de agora: a que anda com quem usa segue a ficha (até a que está na mão).
      zonasDeAgora = zonasNoMapa(dados.zonas, fichasDeAgora, CASA_DA_ARENA)
      aurasDeAgora = aurasNoMapa(dados.selosDaBatalha, fichasDeAgora, CASA_DA_ARENA, dados.condicoesCriadas ?? SEM_CRIADAS)
      desenharOChaoDaBatalha()
      el.dataset.frentes = desenharFrentes(frentes, fichasDeAgora)
      pedirQuadro()
    }

    const desenharJudge = () => {
      judge.definir({ judge: dados.judge, tamanhoDaCasa: CASA_DA_ARENA, alvo: dados.judgeAlvo })
      judge.lerFila(dados.gestoDoJudge)
      pedirQuadro()
      tarefaDoJudge.schedule()
    }

    /**
     * L11 (S0 do auditor do bloco 7, a fraqueza da jornada do Judge): o que o Judge DESENHADO cobre, medido no Pixi e não
     * pela regra `casasQueOJudgeTapa` (que o `data-judge-tapa` do `PalcoDaArena` repete): a caixa do sprite dele (o quadro
     * inteiro da folha, tudo o que pode ter tinta) contra a caixa desenhada de cada ficha (anel, foto, nome, vida e selos).
     * Dois atributos do palco, para a jornada: `data-judge-caixa` ("x y largura altura" em px do canvas; vazio = o Judge
     * não está desenhado, ainda sem a folha ou sem Judge) e `data-judge-cobre` (as fichas cruzadas, pelo id). No modo
     * boneco ele É a ficha do boneco, que fica fora da conta.
     */
    const medirOJudge = () => {
      if (destruido) return
      const doJudge = judge.posicao() === null ? null : judge.camada.getBounds()
      if (doJudge === null || !doJudge.isValid || doJudge.width <= 0 || doJudge.height <= 0) {
        el.dataset.judgeCaixa = ''
        el.dataset.judgeCobre = ''
        return
      }
      const cruza = (ficha: { left: number; right: number; top: number; bottom: number }): boolean =>
        ficha.right > doJudge.left && ficha.left < doJudge.right && ficha.bottom > doJudge.top && ficha.top < doJudge.bottom
      const cobertas = fichasDeAgora.filter((token) => {
        if (token.id === dados.bonecoTokenId) return false
        const desenho = tokensRenderer.involucroDe?.(token.id)
        if (desenho === null || desenho === undefined || !desenho.visible) return false
        const caixa = desenho.getBounds()
        return caixa.isValid && cruza(caixa)
      })
      el.dataset.judgeCaixa = [doJudge.x, doJudge.y, doJudge.width, doJudge.height].map((valor) => Math.round(valor)).join(' ')
      el.dataset.judgeCobre = cobertas.map((token) => token.id).join(' ')
    }

    const desenharChao = () => {
      const largura = colunas * CASA_DA_ARENA
      const altura = linhas * CASA_DA_ARENA
      chao.clear().rect(0, 0, largura, altura).fill({ color: COR_DO_CHAO }).stroke({ width: BORDA_DO_CHAO_PX, color: COR_DA_BORDA })
      grade.definir(true, { width: colunas, height: linhas, grid: CASA_DA_ARENA, gridShape: 'square' })
    }

    const atualizar = () => {
      dados = opcoes.dados()
      if (dados.grade.colunas !== colunas || dados.grade.linhas !== linhas) {
        // Grade nova (sessão nova ou trocada): chão novo e enquadra de novo.
        colunas = dados.grade.colunas
        linhas = dados.grade.linhas
        desenharChao()
        cameraMexida = false
        enquadrar()
      }
      desenharFichas()
      desenharJudge()
    }
    atualizarMontado = atualizar
    reenquadrarMontado = () => {
      if (!cameraMexida) enquadrar()
    }

    // ── Consulta (a mira e os efeitos) ──
    consultaMontada = (tokenId) => {
      if (destruido) return null
      const caixa = app.canvas.getBoundingClientRect()
      if (dados.bonecoTokenId !== null && tokenId === dados.bonecoTokenId) {
        // O Judge é o corpo do boneco: o meio do corpo, dos pés até o alto da cabeça.
        const corpo = judge.posicao()
        if (corpo !== null) {
          const meio = corpo.y + CASA_DA_ARENA / 2 - ((ALTURA_DO_CORPO_EM_CASAS + 1) * CASA_DA_ARENA) / 2
          return { x: caixa.left + camera.x + corpo.x * camera.scale, y: caixa.top + camera.y + meio * camera.scale, raio: (CASA_DA_ARENA / 2) * camera.scale }
        }
      }
      const token = dados.tokens.find((candidato) => candidato.id === tokenId)
      if (token === undefined) return null
      return { x: caixa.left + camera.x + token.x * camera.scale, y: caixa.top + camera.y + token.y * camera.scale, raio: tokenRadiusOf(token, CASA_DA_ARENA) * camera.scale }
    }

    // ── Toque: arrastar ficha, pan no vazio, clique na ficha, roda ──
    const pontoNaTela = (evento: { clientX: number; clientY: number }) => {
      const caixa = app.canvas.getBoundingClientRect()
      return { x: evento.clientX - caixa.left, y: evento.clientY - caixa.top }
    }
    const noMundo = (tela: { x: number; y: number }) => ({ x: (tela.x - camera.x) / camera.scale, y: (tela.y - camera.y) / camera.scale })

    /** A ficha sob o ponto: no modo boneco o corpo do Judge vem primeiro (ele está por cima). */
    const fichaSob = (ponto: { x: number; y: number }): Token | null => {
      const boneco = dados.bonecoTokenId
      if (boneco !== null && judge.acertou(ponto)) {
        const doBoneco = fichasDeAgora.find((token) => token.id === boneco)
        if (doBoneco !== undefined) return doBoneco
      }
      return findTokenAt(fichasDeAgora, ponto, CASA_DA_ARENA)
    }

    let gesto: Gesto | null = null

    const aoApertar = (evento: PointerEvent) => {
      if (evento.button !== 0 || gesto !== null) return
      const tela = pontoNaTela(evento)
      const mundo = noMundo(tela)
      const ficha = fichaSob(mundo)
      app.canvas.setPointerCapture(evento.pointerId)
      if (ficha !== null) {
        gesto = { tipo: 'ficha', pointerId: evento.pointerId, tokenId: ficha.id, inicioX: tela.x, inicioY: tela.y, difX: ficha.x - mundo.x, difY: ficha.y - mundo.y, movido: false }
      } else {
        gesto = { tipo: 'pan', pointerId: evento.pointerId, ultimoX: tela.x, ultimoY: tela.y }
        app.canvas.style.cursor = 'grabbing'
      }
    }

    const aoMover = (evento: PointerEvent) => {
      const tela = pontoNaTela(evento)
      if (gesto === null) {
        const mundo = noMundo(tela)
        app.canvas.style.cursor = fichaSob(mundo) === null ? '' : 'grab'
        // A forma que olha para um lado (linha, leque) segue o mouse, como no mapa; sem mira, a store não muda.
        useMiraNoMapa.getState().apontar(mundo.x, mundo.y)
        return
      }
      if (evento.pointerId !== gesto.pointerId) return
      if (gesto.tipo === 'pan') {
        camera = panBy(camera, tela.x - gesto.ultimoX, tela.y - gesto.ultimoY)
        gesto.ultimoX = tela.x
        gesto.ultimoY = tela.y
        cameraMexida = true
        aplicarCamera()
        return
      }
      if (!gesto.movido) {
        if (Math.hypot(tela.x - gesto.inicioX, tela.y - gesto.inicioY) < LIMIAR_DO_ARRASTO) return
        // Só o primeiro passo que anda levanta a ficha: clique de mira não pulsa.
        gesto.movido = true
        tokensRenderer.levantar(gesto.tokenId)
        app.canvas.style.cursor = 'grabbing'
      }
      const mundo = noMundo(tela)
      naMao = { tokenId: gesto.tokenId, x: mundo.x + gesto.difX, y: mundo.y + gesto.difY }
      if (gesto.tokenId === dados.bonecoTokenId) judge.arrastar({ x: naMao.x, y: naMao.y })
      desenharFichas()
    }

    /** Fim do gesto: `soltou` = o dedo saiu (cancelado = a ficha volta para onde estava). */
    const terminar = (evento: PointerEvent, soltou: boolean) => {
      if (gesto === null || evento.pointerId !== gesto.pointerId) return
      const fim = gesto
      gesto = null
      if (app.canvas.hasPointerCapture(evento.pointerId)) app.canvas.releasePointerCapture(evento.pointerId)
      app.canvas.style.cursor = ''
      if (fim.tipo === 'pan') return
      if (!fim.movido) {
        if (soltou) opcoes.onTocarFicha(fim.tokenId)
        return
      }
      const solta = naMao
      naMao = null
      tokensRenderer.levantar(null)
      judge.arrastar(null)
      // A store responde antes do próximo quadro: este desenho (do lugar antigo) nunca chega à tela se ela aceitar.
      if (soltou && solta !== null) {
        const casa = centroDaCasaSob(solta, { colunas, linhas })
        opcoes.onMover(fim.tokenId, casa.x, casa.y)
      }
      desenharFichas()
    }
    const aoSoltar = (evento: PointerEvent) => terminar(evento, true)
    const aoCancelar = (evento: PointerEvent) => terminar(evento, false)
    const aoSairDoPalco = () => useMiraNoMapa.getState().soltarPonteiro()

    const aoRodar = (evento: WheelEvent) => {
      evento.preventDefault()
      camera = zoomAt(camera, pontoNaTela(evento), evento.deltaY)
      cameraMexida = true
      aplicarCamera()
      tarefaDosTextos.schedule()
    }

    /** Duplo clique no vazio: enquadra a grade de novo. */
    const aoDuploClique = (evento: MouseEvent) => {
      if (fichaSob(noMundo(pontoNaTela(evento))) !== null) return
      cameraMexida = false
      enquadrar()
    }

    app.canvas.addEventListener('pointerdown', aoApertar)
    app.canvas.addEventListener('pointermove', aoMover)
    app.canvas.addEventListener('pointerup', aoSoltar)
    app.canvas.addEventListener('pointercancel', aoCancelar)
    app.canvas.addEventListener('pointerleave', aoSairDoPalco)
    app.canvas.addEventListener('wheel', aoRodar, { passive: false })
    app.canvas.addEventListener('dblclick', aoDuploClique)

    // ── Tamanho e densidade ──
    const observador = new ResizeObserver(() => {
      if (destruido) return
      app.resize()
      if (cameraMexida) aplicarCamera()
      else enquadrar()
    })
    observador.observe(el)
    const pararDeVigiarDensidade = watchDevicePixelRatio((resolucao) => {
      if (destruido) return
      app.renderer.resolution = resolucao
      app.resize()
      aplicarCamera()
      tarefaDosTextos.flush()
    })

    atualizar()
    // A mira já aberta (o palco trocado por perda do contexto) acende de novo.
    desenharAlcance()

    desmontar = () => {
      if (quadroPedido !== 0) cancelAnimationFrame(quadroPedido)
      quadroPedido = 0
      tarefaDosTextos.cancel()
      tarefaDoJudge.cancel()
      observador.disconnect()
      pararDeVigiarDensidade()
      app.canvas.removeEventListener('pointerdown', aoApertar)
      app.canvas.removeEventListener('pointermove', aoMover)
      app.canvas.removeEventListener('pointerup', aoSoltar)
      app.canvas.removeEventListener('pointercancel', aoCancelar)
      app.canvas.removeEventListener('pointerleave', aoSairDoPalco)
      app.canvas.removeEventListener('wheel', aoRodar)
      app.canvas.removeEventListener('dblclick', aoDuploClique)
      app.canvas.removeEventListener('webglcontextlost', perderContexto)
      app.ticker.remove(vigiarFotos)
      soltarImpactoDasFichas()
      tokensRenderer.cancelarAnimacoes()
      // O Judge sai do relógio antes do app (a folha fica no cache do `Assets` para o próximo palco).
      judge.destruir()
      pararDeOuvirAMira()
      alcanceDoGolpe.destruir()
      auras.destruir()
      app.ticker.stop()
      app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text do editor vivo atrás
    }
  }

  app
    .init({
      // SÓ WebGL, como o editor e o jogador: sem ele o init lança e o palco avisa.
      preference: ['webgl'],
      backgroundColor: COR_DO_FUNDO,
      resizeTo: el,
      resolution: currentRendererResolution(),
      autoDensity: true,
      antialias: true,
      // O relógio só liga com animação (acima).
      autoStart: false,
    })
    .then(() => {
      if (destruido) {
        app.destroy({ removeView: true }, { children: true })
        return
      }
      montar()
    })
    .catch((erro: unknown) => {
      if (!destruido) opcoes.aoFalhar(erro)
    })

  return {
    atualizar: () => {
      if (!destruido) atualizarMontado?.()
    },
    reenquadrar: () => {
      if (!destruido) reenquadrarMontado?.()
    },
    consulta: (tokenId) => consultaMontada?.(tokenId) ?? null,
    destruir: () => {
      if (destruido) return
      destruido = true
      desmontar?.()
      desmontar = null
      atualizarMontado = null
      reenquadrarMontado = null
      consultaMontada = null
    },
  }
}
