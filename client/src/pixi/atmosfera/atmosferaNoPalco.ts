import { CanvasSource, Container, type Renderer, type Ticker } from 'pixi.js'
import { tremer } from '../../fechaduras/tremor'
import { brilhoDoClarao, criarPortaoDoClarao, duraOClarao, raioDaJanela } from '../../regras/atmosfera/raios'
import { NADA } from '../../regras/atmosfera/receitas'
import { criarAtmosferaNoTempo } from '../../regras/atmosfera/tempo'
import { sorteioDoFogo, VOLTA_DO_RELOGIO_DO_AMBIENTE_S } from '../../regras/chuvaDeFogo'
import type { Periodo, RegionPoint } from '../../types/map'
import type { AtmosferaNaTela, NumerosDaAtmosfera, RaioNaTela } from '../../types/mapa/atmosfera'
import { aquecerOCeu, criarCeuEVeu } from './ceuEVeu'
import { criarNevoaDaAtmosfera, type AltoNaNevoa } from './nevoaBaixa'
import { criarRaiosNoPalco } from './raioNoPalco'

/**
 * A ATMOSFERA NO PALCO (31/12/2026), a mesma na tela do mestre e na da jogadora: o céu (embaixo da neblina), a névoa dela, os raios e o véu (por
 * cima do que cai). A chuva, a neve e a areia caem pelo Ambiente de sempre (`drawAmbiente.ts`), e a cor da luz entra na tinta da cena
 * (`tinta.ts`): as duas perguntam os números daqui (`numeros`), que andam aos poucos quando o mestre pediu.
 *
 * O raio do relógio cai na mesma hora em toda tela; o LUGAR dele só existe se alguém contou (`raio`). Sem lugar, o céu acende e troveja. Com
 * "menos movimento", o céu clareia devagar, nada treme e as nuvens param. Sem atmosfera e sem raio, o relógio dorme.
 */

/** De quanto em quanto a troca "aos poucos" refaz os números (ms). */
const PASSO_DA_TROCA_MS = 60
/** Um raio do relógio que esta tela pega atrasada (acabou de abrir) já passou. */
const PERDEU_S = 0.5
/** Os lugares à espera da hora. Mais que isto são de um ritmo que o mestre já trocou: outra conta de números. */
const LUGARES_MAX = 6
/** O raio que o mestre solta sem atmosfera nenhuma ainda clareia e treme. */
const SEM_ATMOSFERA = { clarao: 0.8, tremor: 0.4 } as const
const TREMOR = { ate: 5, duracaoMs: 460, seguros: [1, -0.8, 0.6, -0.4, 0.2] } as const
/** Quanto a nuvem mais lenta e a mais rápida andam, em ladrilhos por segundo. */
const NUVEM = { minima: 0.0012, maxima: 0.021 } as const
/** Em quanto tempo o céu abafa quando ela entra em casa (s). */
const ABAFA_S = 0.35

const resto = (v: number): number => v - Math.floor(v)

export interface CenaDaAtmosfera {
  /** Outra cena não herda a atmosfera desta: ela já aparece pronta. */
  readonly id: string
  readonly largura: number
  readonly altura: number
  readonly grid: number
  readonly vento: readonly [number, number]
  /** `false` = só a cor e a névoa parada ("Efeitos do mapa" desligado, modo leve). */
  readonly efeitos: boolean
}

export interface AtmosferaNoPalco {
  /** Logo embaixo da neblina, acima da tinta da cena. */
  readonly ceu: Container
  /** Os raios e o véu: logo acima do que cai. */
  readonly ar: Container
  /** A marca do raio no chão e a névoa da cintura: embaixo dos telhados e das fichas. */
  readonly nevoaBaixa: Container
  /** Quem ouve: o som, e o que cai (os números mudaram no meio de uma troca). */
  ligar: (ouvintes: { readonly aoTrovejar?: (forca: number, atraso: number) => void; readonly aoMudar?: () => void }) => void
  definir: (alvo: AtmosferaNaTela | null, cena: CenaDaAtmosfera) => void
  /** O que mostrar agora; `null` = nenhuma. Parada, devolve sempre o mesmo objeto. */
  numeros: () => NumerosDaAtmosfera | null
  /** O mestre disse que conta como noite: a tela escurece na hora, junto com a visão. */
  escuro: () => boolean
  setAbrigo: (seco: CanvasSource | null, altos: readonly AltoNaNevoa[]) => void
  /** 0 = na rua; 1 = na caverna. */
  setAbafado: (quanto: number) => void
  setPeriodo: (periodo: Periodo | null) => void
  /** Sem `numero`: cai agora. Com ele: o raio do relógio, quando a hora dele chegar. */
  raio: (raio: RaioNaTela) => void
  destruir: () => void
}

export interface DepDaAtmosfera {
  readonly renderer: Renderer
  readonly mundo: Container
  readonly relogio: Pick<Ticker, 'add' | 'remove'>
  readonly semMovimento: () => boolean
  /** O que treme. */
  readonly tela: HTMLElement
  /** Leva `data-atmosfera`, para as provas. */
  readonly el: HTMLElement
  /** Quanto da luz da atmosfera esta tela mostra (`ATMOSFERA_NO_EDITOR`; 1 na jogadora). */
  readonly alfaDaTinta: number
  /** Quanto a casa tapa o céu: a jogadora está nela; o mestre vê o telhado. */
  readonly casaProtege: number
}

export function criarAtmosferaNoPalco(dep: DepDaAtmosfera): AtmosferaNoPalco {
  const { renderer, mundo, relogio, semMovimento, tela, el } = dep
  const camada = (nome: string): Container => new Container({ label: nome, eventMode: 'none', interactiveChildren: false })
  const [ceu, ar] = [camada('ceu'), camada('veu')]
  // A posição dos dois retângulos sai do shader, e a vista só é conhecida na hora do desenho: a camada precisa do próprio grupo.
  ceu.enableRenderGroup()
  ar.enableRenderGroup()
  const quadros = criarCeuEVeu()
  const raios = criarRaiosNoPalco({ grid: () => cena.grid, umPx: () => 1 / (Math.abs(mundo.worldTransform.a) || 1) })
  const nevoa = criarNevoaDaAtmosfera(renderer, { ticker: relogio, reducedMotion: semMovimento }, ceu, dep.alfaDaTinta)
  ceu.addChildAt(quadros.ceu, 0)
  ar.addChild(raios.ar, quadros.veu)
  nevoa.baixa.addChildAt(raios.chao, 0)

  let ouvintes: Parameters<AtmosferaNoPalco['ligar']>[0] = {}
  let noTempo = criarAtmosferaNoTempo()
  const portao = criarPortaoDoClarao()
  const lugares = new Map<number, RegionPoint>()
  let cena: CenaDaAtmosfera = { id: '', largura: 1, altura: 1, grid: 1, vento: [0, 0], efeitos: false }
  let temAlvo = false
  let estaEscuro = false
  let pronto = false
  let destruido = false
  let acordado = false
  let mostrando: NumerosDaAtmosfera = NADA
  let contadoEm = -Infinity
  let ultimoNumero = -1
  let clarao: { inicio: number; forca: number; foco: readonly [number, number] } | null = null
  let raioAceso: { x: number; y: number; forca: number } | null = null
  let [abafado, alvoAbafado] = [0, 0]
  let deriva: [number, number, number, number] = [0.13, 0.57, 0.71, 0.29]
  let tempo = 0
  let vezes = 0

  void aquecerOCeu(renderer).then((ok) => {
    if (destruido) return
    pronto = ok
  })

  const vazia = (): boolean => !temAlvo && mostrando === NADA

  function contarNumeros(agora: number): void {
    const andando = noTempo.andando(agora)
    if (andando && agora - contadoEm < PASSO_DA_TROCA_MS) return
    const novos = noTempo.agora(agora)
    contadoEm = agora
    if (novos === mostrando) return
    mostrando = novos
    nevoa.definir(vazia() ? null : mostrando, cena, cena.efeitos)
    ouvintes.aoMudar?.()
  }

  function cairAgora({ forca, atraso, ponto }: RaioNaTela, t: number): void {
    const parada = semMovimento()
    vezes += 1
    const semente = Math.floor(t * 10) % 1e6
    if (portao.passa(t, parada)) {
      clarao = { inicio: t, forca, foco: [0.2 + 0.6 * sorteioDoFogo(semente, 0, 31), 0.05 + 0.4 * sorteioDoFogo(semente, 0, 32)] }
      // Com o botão do mouse apertado, a tela que anda levaria junto o que ele arrasta.
      const treme = (vazia() ? SEM_ATMOSFERA : mostrando).tremor * forca * (ponto === undefined ? 0.5 : 1)
      if (treme > 0.02 && !parada && !tela.matches(':active')) tremer(tela, false, TREMOR.seguros.map((k) => k * TREMOR.ate * treme), TREMOR.duracaoMs)
    }
    if (ponto !== undefined) raios.cair({ ...ponto, forca, semente }, t)
    ouvintes.aoTrovejar?.(forca, atraso)
  }

  function raioDoRelogio(t: number): void {
    const r = raioDaJanela(t, mostrando.raiosPorMinuto)
    if (r === null || t < r.inicio || r.numero === ultimoNumero) return
    ultimoNumero = r.numero
    if (t - r.inicio <= PERDEU_S) cairAgora({ numero: r.numero, forca: r.forca, atraso: r.atraso, ponto: lugares.get(r.numero) }, t)
    lugares.delete(r.numero)
  }

  function andarNuvens(dt: number): void {
    const [vx, vy] = cena.vento
    const forca = Math.hypot(vx, vy)
    const [rx, ry] = forca > 0.04 ? [vx / forca, vy / forca] : [1, 0]
    const quanto = (NUVEM.minima + (NUVEM.maxima - NUVEM.minima) * mostrando.velocidadeDaNuvem) * dt
    // A segunda camada mora girada e em outra escala (`massa`, em `glsl.ts`), e anda um pouco mais.
    deriva = [
      resto(deriva[0] - rx * quanto), resto(deriva[1] - ry * quanto),
      resto(deriva[2] - (0.8 * rx - 0.6 * ry) * quanto * 2.5), resto(deriva[3] - (0.6 * rx + 0.8 * ry) * quanto * 2.5),
    ]
  }

  const claraoAgora = (t: number): number => (clarao === null ? 0 : brilhoDoClarao(t - clarao.inicio, semMovimento()) * clarao.forca * (vazia() ? SEM_ATMOSFERA : mostrando).clarao)

  function quadro(relogioDoPixi: Pick<Ticker, 'deltaMS'>): void {
    const [agora, dt, parada] = [Date.now(), Math.min(0.1, relogioDoPixi.deltaMS / 1000), semMovimento()]
    const t = agora / 1000
    contarNumeros(agora)
    if (cena.efeitos) raioDoRelogio(t)
    if (!parada) {
      tempo = t % VOLTA_DO_RELOGIO_DO_AMBIENTE_S
      andarNuvens(dt)
    }
    abafado = Math.abs(alvoAbafado - abafado) < 0.005 ? alvoAbafado : alvoAbafado + (abafado - alvoAbafado) * Math.exp(-dt / ABAFA_S)
    if (clarao !== null && t - clarao.inicio > duraOClarao(parada)) clarao = null
    raioAceso = raios.quadro(t, parada)
    quadros.mostrar(pronto && cena.efeitos ? mostrando : null, claraoAgora(t))
    el.dataset.atmosfera = vazia() ? 'nenhuma' : noTempo.andando(agora) ? 'mudando' : 'posta'
    el.dataset.atmosferaRaios = String(vezes)
    if (podeDormir(agora, t, parada)) dormir()
  }

  function podeDormir(agora: number, t: number, parada: boolean): boolean {
    if (noTempo.andando(agora) || clarao !== null || raios.vivo(t, parada) || abafado !== alvoAbafado || !pronto) return false
    return vazia() || !cena.efeitos || (parada && mostrando.raiosPorMinuto <= 0)
  }
  function acordar(): void {
    if (acordado || destruido) return
    acordado = true
    relogio.add(quadro)
  }
  function dormir(): void {
    if (!acordado) return
    acordado = false
    relogio.remove(quadro)
  }

  ceu.onRender = () => {
    if (!quadros.ceu.visible && !quadros.veu.visible) return
    const [a, b] = [mundo.toLocal({ x: 0, y: 0 }), mundo.toLocal({ x: renderer.screen.width, y: renderer.screen.height })]
    if (![a.x, a.y, b.x, b.y].every(Number.isFinite) || b.x <= a.x || b.y <= a.y) return
    quadros.desenhar({
      n: mostrando, tempo, deriva, abafado,
      vista: { x: a.x, y: a.y, largura: b.x - a.x, altura: b.y - a.y },
      mapa: cena, vento: cena.vento,
      clarao: claraoAgora(Date.now() / 1000), foco: clarao?.foco ?? [0.5, 0.2],
      raio: raioAceso, casaProtege: dep.casaProtege,
    })
  }

  return {
    ceu,
    ar,
    nevoaBaixa: nevoa.baixa,
    ligar(novos) {
      ouvintes = novos
    },
    definir(alvo, nova) {
      if (nova.id !== cena.id) noTempo = criarAtmosferaNoTempo()
      const mudouACena = nova.largura !== cena.largura || nova.altura !== cena.altura || nova.grid !== cena.grid || nova.efeitos !== cena.efeitos
      cena = nova
      temAlvo = alvo !== null
      estaEscuro = alvo?.escuro === true
      const agora = Date.now()
      noTempo.definir(alvo, agora)
      contadoEm = -Infinity
      contarNumeros(agora)
      if (mudouACena) nevoa.definir(vazia() ? null : mostrando, cena, cena.efeitos)
      acordar()
    },
    numeros: () => (vazia() ? null : mostrando),
    escuro: () => estaEscuro,
    setAbrigo(seco, altos) {
      quadros.setSeco(seco)
      nevoa.setMascara(seco, altos, cena)
    },
    setAbafado(quanto) {
      if (quanto === alvoAbafado) return
      alvoAbafado = quanto
      acordar()
    },
    setPeriodo: nevoa.setPeriodo,
    raio(r) {
      const t = Date.now() / 1000
      if (r.numero === undefined) cairAgora(r, t)
      // O relógio desta máquina anda adiantado e o raio já passou: ele ainda risca o céu, sem acender outro clarão.
      else if (r.ponto !== undefined && r.numero === ultimoNumero) raios.cair({ ...r.ponto, forca: r.forca, semente: r.numero % 1e6 }, t)
      else if (r.ponto !== undefined) {
        if (lugares.size >= LUGARES_MAX) lugares.clear()
        lugares.set(r.numero, r.ponto)
      }
      acordar()
    },
    destruir() {
      if (destruido) return
      destruido = true
      dormir()
      ceu.onRender = null
      nevoa.destruir()
      raios.destruir()
      quadros.destruir()
      for (const no of [ceu, ar, nevoa.baixa]) if (!no.destroyed) no.destroy({ children: true })
    },
  }
}
