import { movimentoReduzido } from '../../components/grimorio/comum'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'

/**
 * UMA PAREDE EM MOVIMENTO (a da Teia e a folha do Fluxo). O React diz quem está
 * nela; onde cada um está, a vista (mover e aproximar) e o que acompanha o que
 * se arrasta mudam aqui, direto no DOM, uma vez por quadro: passar pelo React a
 * cada pixel custaria as 200 peças.
 *
 * Um movimento só por vez, sempre a partir de onde as coisas estão: clicar em
 * outra peça no meio do caminho desvia, sem voltar ao começo.
 */

export interface Vista {
  readonly x: number
  readonly y: number
  readonly z: number
}

const APROXIMA_ATE = 1.6
const AFASTA_ATE = 0.12
const TRAZER_MS = 260
const QUADRO_DEMORADO_MS = 50
/** Folga em volta do que se quer ver inteiro: metade da peça, o nome dela e o ar. */
const MARGEM = 96

const suave = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const entre = (a: number, b: number, t: number): number => a + (b - a) * t

export abstract class ControleDaVista {
  protected vista: Vista = { x: 0, y: 0, z: 1 }
  protected readonly pontos = new Map<string, Ponto>()
  private quadro = 0
  private pendente: (() => void) | null = null
  private animacao = 0

  constructor(
    protected readonly parede: HTMLElement,
    protected readonly mundo: HTMLElement,
    private readonly aoMudarVista: (vista: Vista) => void,
    private readonly margem: Ponto = { x: MARGEM, y: MARGEM },
    /** A faixa do pé onde flutuam a dica e os botões: ninguém é enquadrado atrás dela. */
    private readonly pe = 0,
  ) {}

  /** Põe a peça no lugar, com o que a acompanha. */
  protected abstract mover(id: string, ponto: Ponto): void

  /** A vista chegou (ou vai chegar) a este tamanho. */
  protected abstract aoAproximar(z: number): void

  soltar(): void {
    cancelAnimationFrame(this.quadro)
    cancelAnimationFrame(this.animacao)
  }

  pontoDe(id: string): Ponto | undefined {
    return this.pontos.get(id)
  }

  vistaDeAgora(): Vista {
    return this.vista
  }

  /** `assentada = false` no meio do caminho de `levar`: a letra já é a do fim. */
  private porVista(vista: Vista, assentada = true): void {
    this.vista = vista
    this.mundo.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.z})`
    if (assentada) this.aoAproximar(vista.z)
    this.aoMudarVista(vista)
  }

  /** Uma mudança por quadro: o ponteiro manda mais eventos do que a tela mostra. */
  private noProximoQuadro(fazer: () => void): void {
    this.pendente = fazer
    if (this.quadro !== 0) return
    this.quadro = requestAnimationFrame(() => {
      this.quadro = 0
      const agora = this.pendente
      this.pendente = null
      agora?.()
    })
  }

  /** Uma peça acompanha o ponteiro. */
  arrastar(id: string, ponto: Ponto): void {
    this.noProximoQuadro(() => {
      this.mover(id, ponto)
      this.depoisDeMover()
    })
  }

  /** Anda a vista já, dentro de um quadro que alguém pediu. */
  andar({ x, y }: Ponto): void {
    this.parar()
    this.porVista({ ...this.vista, x: this.vista.x + x, y: this.vista.y + y })
  }

  arrastarParede(vista: Vista): void {
    this.parar()
    this.noProximoQuadro(() => this.porVista(vista))
  }

  /** O que o ponteiro está fazendo e não é mover peça nem parede (o fio que se puxa). */
  desenhar(fazer: () => void): void {
    this.noProximoQuadro(fazer)
  }

  parar(): void {
    cancelAnimationFrame(this.animacao)
    this.animacao = 0
  }

  /** Aproxima ou afasta sem tirar do lugar o ponto `sobre` (em px da parede). */
  aproximar(fator: number, sobre?: Ponto): void {
    this.parar()
    const { width, height } = this.parede.getBoundingClientRect()
    const { x, y } = sobre ?? { x: width / 2, y: height / 2 }
    // "Ver tudo" pode ter ido mais longe que a roda: dali só se chega mais perto.
    const z = Math.min(APROXIMA_ATE, Math.max(Math.min(AFASTA_ATE, this.vista.z), this.vista.z * fator))
    const razao = z / this.vista.z
    this.porVista({ x: x - (x - this.vista.x) * razao, y: y - (y - this.vista.y) * razao, z })
  }

  /** De px da tela para o lugar na parede. */
  naParede(clientX: number, clientY: number, caixa: { readonly left: number; readonly top: number } = this.parede.getBoundingClientRect()): Ponto {
    return { x: (clientX - caixa.left - this.vista.x) / this.vista.z, y: (clientY - caixa.top - this.vista.y) / this.vista.z }
  }

  /** A vista em que todos estes pontos cabem, sem chegar perto demais nem passar de `minimo` de longe. */
  vistaPara(pontos: Iterable<Ponto>, maximo = 1, minimo = AFASTA_ATE): Vista {
    const { width, height } = this.parede.getBoundingClientRect()
    const xs: number[] = []
    const ys: number[] = []
    for (const { x, y } of pontos) {
      xs.push(x)
      ys.push(y)
    }
    if (xs.length === 0) return { x: width / 2, y: height / 2, z: Math.min(maximo, 1) }
    return this.vistaDaArea({ x0: Math.min(...xs) - this.margem.x, x1: Math.max(...xs) + this.margem.x, y0: Math.min(...ys) - this.margem.y, y1: Math.max(...ys) + this.margem.y }, maximo, minimo)
  }

  protected vistaDaArea({ x0, x1, y0, y1 }: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }, maximo = 1, minimo = AFASTA_ATE): Vista {
    const { width, height: inteira } = this.parede.getBoundingClientRect()
    const height = inteira - this.pe
    const z = Math.min(maximo, Math.max(minimo, Math.min(width / (x1 - x0), height / (y1 - y0))))
    return { x: width / 2 - ((x0 + x1) / 2) * z, y: height / 2 - ((y0 + y1) / 2) * z, z }
  }

  todosOsPontos(): Iterable<Ponto> {
    return this.pontos.values()
  }

  /** A vista em que este ponto aparece inteiro, andando o mínimo a partir de `base`; `null` = já aparece nela. */
  vistaCom(ponto: Ponto, folga: Ponto = { x: 70, y: 70 }, base: Vista = this.vista): Vista | null {
    const { width, height } = this.parede.getBoundingClientRect()
    const x = ponto.x * base.z + base.x
    const y = ponto.y * base.z + base.y
    const dx = x < folga.x ? folga.x - x : x > width - folga.x ? width - folga.x - x : 0
    const dy = y < folga.y ? folga.y - y : y > height - folga.y - 40 ? height - folga.y - 40 - y : 0
    return dx === 0 && dy === 0 ? null : { ...base, x: base.x + dx, y: base.y + dy }
  }

  /** Leva peças e vista para o lugar, de onde estiverem. Sem `animado` (tecla) ou com movimento reduzido, na hora. */
  levar(destinos: ReadonlyMap<string, Ponto>, vista: Vista | null, animado: boolean): void {
    this.parar()
    const saem = [...destinos].flatMap(([id, para]) => {
      const de = this.pontos.get(id)
      return de === undefined || (de.x === para.x && de.y === para.y) ? [] : [{ id, de, para }]
    })
    const deOnde = this.vista
    const passo = (t: number) => {
      for (const { id, de, para } of saem) this.mover(id, { x: entre(de.x, para.x, t), y: entre(de.y, para.y, t) })
      if (t < 1) this.depoisDeMover()
      if (vista !== null) this.porVista({ x: entre(deOnde.x, vista.x, t), y: entre(deOnde.y, vista.y, t), z: entre(deOnde.z, vista.z, t) }, t === 1)
      if (t === 1) this.aoChegar()
    }
    if (!animado || movimentoReduzido()) {
      passo(1)
      return
    }
    if (vista !== null) this.aoAproximar(vista.z)
    const comeco = performance.now()
    let anterior = Number.POSITIVE_INFINITY
    const andar = (agora: number) => {
      // Um quadro demorado: a máquina não acompanha tanta gente. Chegar logo é melhor que engasgar no caminho.
      const engasgou = agora - anterior > QUADRO_DEMORADO_MS
      anterior = agora
      const t = engasgou ? 1 : Math.min(1, Math.max(0, (agora - comeco) / TRAZER_MS))
      passo(suave(t))
      this.animacao = t < 1 ? requestAnimationFrame(andar) : 0
    }
    this.animacao = requestAnimationFrame(andar)
  }

  /** Todas as peças deste quadro já estão no lugar. */
  protected depoisDeMover(): void {
    // Só quem desenha o que liga uma peça à outra tem o que fazer aqui.
  }

  /** Todos chegaram ao lugar novo. */
  protected aoChegar(): void {
    // Só quem desenha o que há entre os cartões precisa refazer.
  }

  /** O vizinho de tela para as setas do teclado: o mais perto naquele rumo. */
  vizinho(id: string, dx: number, dy: number): string | null {
    const daqui = this.pontos.get(id)
    if (daqui === undefined) return null
    let melhor: string | null = null
    let menor = Number.POSITIVE_INFINITY
    for (const [outro, ponto] of this.pontos) {
      const aFrente = (ponto.x - daqui.x) * dx + (ponto.y - daqui.y) * dy
      const deLado = Math.abs((ponto.x - daqui.x) * dy) + Math.abs((ponto.y - daqui.y) * dx)
      if (outro === id || aFrente <= 0 || deLado > aFrente * 1.6) continue
      const custo = aFrente + deLado * 2
      if (custo < menor) {
        menor = custo
        melhor = outro
      }
    }
    return melhor
  }

  /** A peça que o teclado escolheu aparece inteira, se estava fora da vista. */
  mostrar(id: string, folga?: Ponto): void {
    const ponto = this.pontos.get(id)
    const vista = ponto === undefined ? null : this.vistaCom(ponto, folga)
    if (vista !== null) this.porVista(vista)
  }
}
