import { noOcioso } from '../noOcioso'
import type { SignalAudioContext } from '../signalSound'

/**
 * CONTEXTO DE ÁUDIO DOS SONS DE CLIMA: um só por página, criado e destravado
 * no primeiro gesto do usuário. Celular e navegador deixam suspenso o contexto
 * criado fora de gesto, e o resume() pedido depois, por evento de rede, falha:
 * por isso só o gesto destrava, e nada toca antes dele.
 *
 * Criar o contexto liga a placa de som e prende a página por uns 100 ms, e isso caía no primeiro clique da jogadora no
 * mapa (25/12/2026). Agora a saída pode nascer antes, com a página parada (`preparar`): suspensa e escondida, porque
 * quem consulta antes do gesto continua recebendo `null`. O gesto só a mostra e a retoma; sem ela pronta, cria na hora.
 *
 * Os tipos são o subconjunto do Web Audio que os sons usam, para o teste
 * injetar um contexto falso; `N` é o tipo de nó (`AudioNode` no navegador).
 * Sem AudioContext (jsdom, navegador antigo) tudo vira no-op, nunca erro.
 */

export interface ParametroDeSom {
  setValueAtTime(valor: number, quando: number): unknown
  exponentialRampToValueAtTime(valor: number, quando: number): unknown
  setValueCurveAtTime(valores: Float32Array, quando: number, duracao: number): unknown
}

interface NoDeSom<N> {
  connect(destino: N): unknown
}

export interface GanhoDeSom<N> extends NoDeSom<N> {
  readonly gain: ParametroDeSom
}

export interface FiltroDeSom<N> extends NoDeSom<N> {
  type: BiquadFilterType
  readonly frequency: ParametroDeSom
  readonly Q: ParametroDeSom
}

export interface OsciladorDeSom<N> extends NoDeSom<N> {
  type: OscillatorType
  readonly frequency: ParametroDeSom
  start(quando: number): void
  stop(quando: number): void
}

export interface BufferDeSom {
  getChannelData(canal: number): Float32Array
}

export interface FonteDeBufferDeSom<N> extends NoDeSom<N> {
  buffer: BufferDeSom | null
  /** O ruído mais longo que o buffer dá a volta nele. */
  loop?: boolean
  start(quando: number, deslocamento?: number): void
  stop(quando: number): void
}

/**
 * Estende o tipo do contexto do bipe do mestre (`signalSound.ts`): o bipe toca
 * neste mesmo contexto (`obterContexto`), destravado aqui no gesto. Ele liga
 * direto no `destination`, fora do ganho mestre e do passa-baixa dos sons de clima.
 */
export interface ContextoDeSom<N> extends SignalAudioContext<N> {
  readonly sampleRate: number
  createOscillator(): OsciladorDeSom<N>
  createGain(): GanhoDeSom<N> & N
  createBiquadFilter(): FiltroDeSom<N> & N
  createBuffer(canais: number, quadros: number, taxa: number): BufferDeSom
  createBufferSource(): FonteDeBufferDeSom<N>
  /** A saída feita antes do gesto nasce parada, mesmo no navegador que deixaria tocar sem gesto (o app do mestre). */
  suspend(): Promise<void>
  /** O contexto muda de estado também fora do gesto: o bipe do mestre o retoma por evento de rede. */
  addEventListener(tipo: 'statechange', ouvinte: () => void): void
}

export interface SaidaDeSom<N> {
  readonly ctx: ContextoDeSom<N>
  /**
   * Entrada comum a todos os sons: ganho mestre -> passa-baixa geral ->
   * destination. O mestre fica em 1; o volume da mesa vai num ganho de cada
   * toque (`tocarReceita`), porque mexer aqui mudaria também o som que ainda soa.
   */
  readonly mestre: GanhoDeSom<N> & N
}

export interface MotorDeSom<N> {
  /** Cria a saída suspensa e a guarda para o 1º gesto; nada muda para quem consulta. Depois do gesto não faz nada. */
  preparar(): void
  /** O contexto já destravado por um gesto (rodando ou não). Nunca cria: antes do 1º gesto é `null`. */
  obterContexto(): ContextoDeSom<N> | null
  obterSaida(): SaidaDeSom<N> | null
  /**
   * Entrada dos SONS AO VIVO (`aoVivo/motor.ts`): ganho em 1 ligado DIRETO no
   * destination, sem o passa-baixa da `SaidaDeSom`. Música e efeito gravado já
   * vêm mixados; o abafador de 4 kHz, feito para o timbre fechado do clima, os
   * deixaria embaçados. Antes do 1º gesto é `null`.
   */
  obterEntradaAoVivo(): (GanhoDeSom<N> & N) | null
  /** Escuta os gestos que ativam o usuário em `alvo`; devolve a função que tira os ouvintes. */
  destravarNoPrimeiroGesto(alvo: EventTarget): () => void
  /**
   * Cria (no primeiro) e retoma o contexto AGORA. Só funciona chamado dentro
   * de um gesto que ativa o usuário (o toque na faixinha "Toque para ouvir"
   * dos sons ao vivo); fora dele o navegador deixa suspenso, sem erro.
   */
  destravarAgora(): void
  /**
   * Avisa cada vez que o contexto volta a rodar, uma vez por volta: pelo
   * gesto ou fora dele (o bipe do mestre o retoma por evento de rede, e o
   * navegador que já viu um gesto deixa). O que esperava o destravamento (o
   * loop ao vivo pedido antes do 1º toque) começa aí. Devolve a função que
   * tira o ouvinte.
   */
  quandoRodar(ouvinte: () => void): () => void
}

/** Passa-baixa geral, em Hz: todo som sai abafado, o clima pede timbre fechado. */
export const ABAFADOR_HZ = 4000

/**
 * Eventos que ativam o usuário pela especificação HTML. `pointerdown` fica de
 * fora: no toque ele NÃO ativa, e o resume() feito nele falharia em silêncio
 * justamente no celular.
 */
const GESTOS_QUE_DESTRAVAM: readonly string[] = ['pointerup', 'touchend', 'keydown', 'click']

/** Em captura: um `stopPropagation` de algum componente não esconde o gesto. Passivo: nunca impede o padrão. */
const OUVIR: AddEventListenerOptions = { capture: true, passive: true }

function montarSaida<N>(ctx: ContextoDeSom<N>): SaidaDeSom<N> {
  const mestre = ctx.createGain()
  const abafador = ctx.createBiquadFilter()
  abafador.type = 'lowpass'
  abafador.frequency.setValueAtTime(ABAFADOR_HZ, ctx.currentTime)
  mestre.connect(abafador)
  abafador.connect(ctx.destination)
  return { ctx, mestre }
}

/** Criada só quando o motor ao vivo pede: a página que toca só os sons de clima não ganha nó a mais. */
function montarEntradaAoVivo<N>(ctx: ContextoDeSom<N>): GanhoDeSom<N> & N {
  const aoVivo = ctx.createGain()
  aoVivo.connect(ctx.destination)
  return aoVivo
}

/** iOS só libera o áudio com um som começado dentro do gesto: 1 amostra muda basta. */
function tocarSilencio<N>(ctx: ContextoDeSom<N>): void {
  const fonte = ctx.createBufferSource()
  fonte.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
  fonte.connect(ctx.destination)
  fonte.start(0)
}

export function criarMotorDeSom<N>(fabrica: () => ContextoDeSom<N> | null): MotorDeSom<N> {
  let saida: SaidaDeSom<N> | null = null
  /** Feita com a página parada, à espera do 1º gesto: ninguém a vê antes dele. */
  let guardada: SaidaDeSom<N> | null = null
  let aoVivo: (GanhoDeSom<N> & N) | null = null
  let semAudio = false
  /** Já avisou desde a última vez que o contexto foi visto fora de 'running': o gesto e o `statechange` não avisam duas vezes. */
  let avisouQueRoda = false
  const ouvintesDoRodar = new Set<() => void>()

  function avisarQueRoda(): void {
    for (const ouvinte of [...ouvintesDoRodar]) {
      try {
        ouvinte()
      } catch (erro) {
        // Um ouvinte quebrado não cala os outros nem o gesto; o erro ainda aparece no console.
        queueMicrotask(() => {
          throw erro
        })
      }
    }
  }

  /** Avisa uma vez por volta ao 'running'; fora dele, arma o próximo aviso. */
  function avisarSeRodando(ctx: ContextoDeSom<N>): void {
    if (ctx.state !== 'running') {
      avisouQueRoda = false
      return
    }
    if (avisouQueRoda) return
    avisouQueRoda = true
    avisarQueRoda()
  }

  function criarSaida(): SaidaDeSom<N> | null {
    try {
      const ctx = fabrica()
      if (ctx !== null) return montarSaida(ctx)
    } catch {
      // Construtor que lança (sem saída de áudio, limite de contextos): o app segue mudo.
    }
    semAudio = true
    return null
  }

  function preparar(): void {
    if (saida !== null || guardada !== null || semAudio) return
    guardada = criarSaida()
    // Recusado, ela só fica rodando em silêncio: nada a liga antes do gesto.
    guardada?.ctx.suspend().catch(() => undefined)
  }

  /** Só roda dentro de gesto: é daqui em diante que os outros veem a saída. */
  function saidaDoGesto(): SaidaDeSom<N> | null {
    if (saida !== null || semAudio) return saida
    saida = guardada ?? criarSaida()
    guardada = null
    if (saida === null) return null
    const { ctx } = saida
    ctx.addEventListener('statechange', () => avisarSeRodando(ctx))
    return saida
  }

  /** Dentro de um gesto: cria (no 1º) e retoma o contexto. `false` = este navegador não tem áudio. */
  function destravarNoGesto(): boolean {
    const atual = saidaDoGesto()
    if (atual === null) return false
    const { ctx } = atual
    // Já rodando, só avisa se ninguém avisou desde a última parada: o gesto com tudo rodando não muda nada para quem espera.
    avisarSeRodando(ctx)
    if (ctx.state === 'running') return true
    try {
      // Recusado (gesto que não ativa, como Esc): fica suspenso e o próximo gesto tenta de novo.
      void ctx.resume().then(
        () => avisarSeRodando(ctx),
        () => undefined,
      )
      tocarSilencio(ctx)
    } catch {
      // Contexto fechado ou nó recusado: sem som agora; o próximo gesto tenta de novo.
    }
    return true
  }

  return {
    preparar,
    obterContexto: () => (saida === null ? null : saida.ctx),
    obterSaida: () => saida,
    obterEntradaAoVivo: () => {
      if (saida === null) return null
      aoVivo ??= montarEntradaAoVivo(saida.ctx)
      return aoVivo
    },
    destravarNoPrimeiroGesto(alvo) {
      let ouvindo = true
      function parar(): void {
        if (!ouvindo) return
        ouvindo = false
        for (const tipo of GESTOS_QUE_DESTRAVAM) alvo.removeEventListener(tipo, aoGesto, OUVIR)
      }
      function aoGesto(): void {
        // Os ouvintes ficam: se o iOS suspender de novo (tela bloqueada, ligação), o próximo toque retoma.
        if (!destravarNoGesto()) parar()
      }
      for (const tipo of GESTOS_QUE_DESTRAVAM) alvo.addEventListener(tipo, aoGesto, OUVIR)
      return parar
    },
    destravarAgora() {
      destravarNoGesto()
    },
    quandoRodar(ouvinte) {
      ouvintesDoRodar.add(ouvinte)
      return () => {
        ouvintesDoRodar.delete(ouvinte)
      }
    },
  }
}

/**
 * O AudioContext de verdade, guardado quando é criado: o motor dos sons
 * ao vivo usa mais do Web Audio (decodificar arquivo, ligar `<audio>`) do que
 * o `ContextoDeSom` descreve, e lê o contexto com o tipo completo.
 */
let contextoDoNavegador: AudioContext | null = null

function criarContextoDoNavegador(): ContextoDeSom<AudioNode> | null {
  const Construtor = globalThis.AudioContext
  if (typeof Construtor !== 'function') return null
  contextoDoNavegador = new Construtor()
  return contextoDoNavegador
}

const motorDoApp = criarMotorDeSom(criarContextoDoNavegador)

/** Até quando esperar a página folgar para preparar a saída. Não folgou: o gesto cria, como antes. */
const ESPERA_DA_FOLGA_MS = 15_000

/** O 1º gesto destrava. Antes dele, na primeira folga da página, a saída fica pronta para o clique não pagar por ela. */
function destravarNoPrimeiroGestoDoApp(alvo: EventTarget): () => void {
  const parar = motorDoApp.destravarNoPrimeiroGesto(alvo)
  // `sobra` 0 = a página não folgou, ou o navegador não avisa quando folga (Safari): prender agora seria a mesma travada em outra hora.
  const desistir = noOcioso((sobra) => {
    if (sobra > 0) motorDoApp.preparar()
  }, ESPERA_DA_FOLGA_MS)
  return () => {
    desistir()
    parar()
  }
}

export const obterContexto = (): ContextoDeSom<AudioNode> | null => motorDoApp.obterContexto()
export const obterSaidaDeSom = (): SaidaDeSom<AudioNode> | null => motorDoApp.obterSaida()
export const destravarAudioNoPrimeiroGesto = destravarNoPrimeiroGestoDoApp
export const quandoOAudioRodar = (ouvinte: () => void): (() => void) => motorDoApp.quandoRodar(ouvinte)
/** Destrava o áudio agora; só funciona dentro de um gesto (a faixinha dos sons ao vivo). */
export const destravarAudioAgora = (): void => motorDoApp.destravarAgora()

/** A saída dos sons ao vivo do app, com o contexto de tipo completo; `null` antes do 1º gesto (e sem Web Audio). */
export function obterSaidaAoVivoDoNavegador(): { ctx: AudioContext; aoVivo: AudioNode } | null {
  const aoVivo = motorDoApp.obterEntradaAoVivo()
  if (aoVivo === null || contextoDoNavegador === null) return null
  return { ctx: contextoDoNavegador, aoVivo }
}
