/**
 * O RELÓGIO DO FUNDO DA CENA (27/12/2026): faz as ondas, as nuvens e o vento andarem e o fundo correr com o veículo. Só bate
 * com um dos dois ligado; sem eles, a tela parada continua sem redesenhar.
 *
 * Bate no relógio do app, e não no `relogio` do desenho sob pedido: com um inscrito lá, todo quadro desenharia, e a vida do
 * fundo só precisa de uns poucos por segundo. Aqui cada batida pede o quadro dela (`pedir`).
 *
 * Máquina fraca: quadros lentos demais por alguns segundos descem um degrau, até o fundo trocar.
 *
 * AS ANIMAÇÕES MUDARAM COM O FUNDO NA TELA (B31, 29/12/2026): ele para, ou volta, no mesmo quadro, e a onda fica onde estava.
 * Congelado é um quadro parado, e não o desenho da fase zero: trocar de onda ao parar seria um salto.
 */
import type { Ticker } from 'pixi.js'
import { ouvirMovimento } from '../../lib/movimento'
import type { FamiliaDoFundo } from '../../regras/fundoDaCena'
import { andarRitmo, casasPorSegundo, faseInicial, FORCA_DO_RITMO, mudarRitmo, novoRitmo, passoDaVida } from '../../regras/movimentoDoFundo'
import { GIRO_DA_FRENTE, RUMO_DA_FRENTE, type ViagemDaCena } from '../../regras/veiculo/viagem'
import type { DesenhoNoPalco } from './desenhoNoPalco'

/** O que a tela empresta para o fundo se mexer. */
export interface MovimentoNoPalco {
  readonly ticker: Pick<Ticker, 'add' | 'remove'>
  /** Quem pede menos movimento, ou desligou os efeitos do mapa, vê o fundo parado. */
  readonly parado: () => boolean
  /** Desenha no próximo quadro. */
  readonly pedir: () => void
  /** Onde a prova lê a força da vida, a velocidade e as casas andadas. */
  readonly marcas?: DOMStringMap
}

export interface RelogioDoFundo {
  /** O desenho que está na tela; recebe na hora o que já andou. */
  entregar(desenho: DesenhoNoPalco | null): void
  /** "O fundo se mexe": a força de 10 a 100; `undefined` = parado. */
  viver(forca: number | undefined): void
  /** O veículo em volta desta cena anda (ou parou). `naHora`: a cena acabou de abrir, então ele já vinha andando. */
  viajar(viagem: ViagemDaCena | null, familia: FamiliaDoFundo, naHora: boolean): void
  /** Outro fundo ou outro mapa: volta ao começo. */
  recomecar(): void
  viajando(): boolean
  /** Mudou uma opção que o relógio não ouve sozinho ("Efeitos do mapa"): para ou volta já. */
  conferir(): void
  destruir(): void
}

/** Quantas vezes por segundo a vida anda em cada degrau; no último ela para. */
const VIDA_POR_SEGUNDO = [20, 10, 0] as const
const ULTIMO_DEGRAU = VIDA_POR_SEGUNDO.length - 1
/** No último degrau, a corrida também poupa quadros. */
const CORRIDA_POUPADA_S = 1 / 30
/** Um quadro passa disto (ms) = lento; acima do outro, a aba estava escondida, e não conta. */
const QUADRO_LENTO_MS = 50
const ABA_ESCONDIDA_MS = 500
const JANELA_DA_MEDIDA_S = 3
const PARTE_LENTA = 0.3
/** As marcas da prova mudam no máximo tantas vezes por segundo. */
const MARCAS_POR_SEGUNDO = 2
/** O relógio da tela não bate exato: um tique um pouco adiantado já vale. */
const FOLGA_S = 0.002
/** Tempo de sobra para qualquer passagem do desenho terminar de uma vez. */
const DE_UMA_VEZ_S = 10

export function criarRelogioDoFundo({ ticker, parado, pedir, marcas }: MovimentoNoPalco): RelogioDoFundo {
  let desenho: DesenhoNoPalco | null = null
  let vida = 0
  let fase = 0
  let viagem: ViagemDaCena | null = null
  /** A última viagem: na freada, é ela que diz para onde e quão depressa. */
  let ultima: ViagemDaCena | null = null
  let familia: FamiliaDoFundo = 'terra'
  let ritmo = novoRitmo(0)
  let velocidade = 0
  let casas: readonly [number, number] = [0, 0]
  let correu = false
  let quieto = parado()
  let misturando = false
  let inscrito = false
  let desdeAUltima = 0
  let desdeAsMarcas = Number.POSITIVE_INFINITY
  let degrau = 0
  let medida = { segundos: 0, quadros: 0, lentos: 0 }

  const corre = (): boolean => (ultima?.fundo ?? 0) > 0 && (ritmo.v > 0 || ritmo.ate > 0)
  const precisa = (): boolean => desenho?.mover !== undefined && !quieto && ((vida > 0 && degrau < ULTIMO_DEGRAU) || corre() || misturando)

  function marcar(dt: number): void {
    if (marcas === undefined) return
    desdeAsMarcas += dt
    if (desdeAsMarcas < 1 / MARCAS_POR_SEGUNDO) return
    desdeAsMarcas = 0
    marcas.fundoVida = quieto ? '0' : String(vida)
    marcas.fundoCorre = velocidade.toFixed(1)
    marcas.fundoAndou = casas.map((c) => c.toFixed(1)).join(',')
  }

  function aplicar(dt: number): void {
    misturando =
      desenho?.mover?.({
        fase: vida > 0 ? fase : 0,
        forca: vida / 100,
        casas,
        velocidade,
        giro: GIRO_DA_FRENTE[ultima?.frente ?? 'direita'],
        viajando: corre(),
        correu,
        dt,
      }) === true
    marcar(dt)
    pedir()
  }

  /** Quadros lentos demais: a vida anda menos vezes; depois para, e a corrida poupa quadros. */
  function medir(quadroMs: number): void {
    if (quadroMs >= ABA_ESCONDIDA_MS || degrau === ULTIMO_DEGRAU) return
    medida.segundos += quadroMs / 1000
    medida.quadros += 1
    if (quadroMs > QUADRO_LENTO_MS) medida.lentos += 1
    if (medida.segundos < JANELA_DA_MEDIDA_S) return
    const lenta = medida.lentos > medida.quadros * PARTE_LENTA
    medida = { segundos: 0, quadros: 0, lentos: 0 }
    if (!lenta) return
    degrau += 1
    arrumar()
  }

  const bater = (t: Pick<Ticker, 'deltaMS' | 'elapsedMS'>): void => {
    conferirOParado()
    if (!inscrito) return
    const dt = t.deltaMS / 1000
    medir(t.elapsedMS)
    desdeAUltima += dt
    const andava = velocidade > 0
    velocidade = casasPorSegundo(familia, andarRitmo(ritmo, dt), ultima?.fundo ?? 0)
    if (velocidade > 0) {
      const [x, y] = RUMO_DA_FRENTE[ultima?.frente ?? 'direita']
      casas = [casas[0] + x * velocidade * dt, casas[1] + y * velocidade * dt]
      correu = true
    }
    if (vida > 0 && degrau < ULTIMO_DEGRAU) fase += passoDaVida(dt, vida)
    const correndo = velocidade > 0 || misturando
    const espera = !correndo ? 1 / VIDA_POR_SEGUNDO[degrau] : degrau < ULTIMO_DEGRAU ? 0 : CORRIDA_POUPADA_S
    const parouAgora = andava && velocidade === 0
    if (!parouAgora && desdeAUltima + FOLGA_S < espera) return
    aplicar(desdeAUltima)
    desdeAUltima = 0
    arrumar()
  }

  function arrumar(): void {
    const quer = precisa()
    if (quer === inscrito) return
    inscrito = quer
    desdeAUltima = 0
    if (quer) ticker.add(bater)
    else ticker.remove(bater)
  }

  const alvo = (): number => (viagem === null || quieto ? 0 : FORCA_DO_RITMO[viagem.ritmo])

  /** Mudou "menos movimento" ou "Efeitos do mapa" com a tela aberta: para de uma vez, ou segue de onde parou (o veículo arranca). */
  function conferirOParado(): void {
    const agora = parado()
    if (agora === quieto) return
    quieto = agora
    ritmo = novoRitmo(0)
    mudarRitmo(ritmo, alvo())
    velocidade = 0
    desdeAsMarcas = Number.POSITIVE_INFINITY
    aplicar(quieto ? DE_UMA_VEZ_S : 0)
    arrumar()
  }
  const pararDeOuvirOMovimento = ouvirMovimento(conferirOParado)

  return {
    entregar(novo) {
      desenho = novo
      misturando = false
      if (novo !== null) aplicar(DE_UMA_VEZ_S)
      arrumar()
    },
    viver(forca = 0) {
      if (forca === vida) return
      if (vida === 0) fase = faseInicial(Date.now(), forca)
      vida = forca
      desdeAsMarcas = Number.POSITIVE_INFINITY
      aplicar(0)
      arrumar()
    },
    viajar(nova, daFamilia, naHora) {
      // "Fundo correndo" desligado com o veículo andando é uma parada para o fundo: ele freia, e o desenho parado volta.
      viagem = nova !== null && nova.fundo > 0 ? nova : null
      familia = daFamilia
      if (viagem !== null) ultima = viagem
      if (naHora) {
        ritmo = novoRitmo(alvo())
        const antes = velocidade
        velocidade = casasPorSegundo(familia, ritmo.v, ultima?.fundo ?? 0)
        // Parado não há batida que leve a velocidade nova ao desenho.
        if (velocidade !== antes) aplicar(DE_UMA_VEZ_S)
      } else mudarRitmo(ritmo, alvo())
      arrumar()
    },
    recomecar() {
      casas = [0, 0]
      correu = false
      degrau = 0
      medida = { segundos: 0, quadros: 0, lentos: 0 }
    },
    viajando: () => !quieto && corre(),
    conferir: conferirOParado,
    destruir() {
      if (inscrito) ticker.remove(bater)
      pararDeOuvirOMovimento()
      inscrito = false
      desenho = null
    },
  }
}
