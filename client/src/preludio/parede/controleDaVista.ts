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
  /** O tamanho da parede em que ela foi feita; ausente = não se sabe (as guardadas antes de 27/12/2026). */
  readonly largura?: number
  readonly altura?: number
}

export interface Tamanho {
  readonly largura: number
  readonly altura: number
}

/** A mesma vista numa parede de outro tamanho: o mesmo meio, e mais de longe se ela encolheu, para ninguém sair da tela. */
export function vistaNoTamanho({ x, y, z }: Vista, de: Tamanho, para: Tamanho): Vista {
  const razao = Math.min(1, para.largura / de.largura, para.altura / de.altura)
  return { x: para.largura / 2 - (de.largura / 2 - x) * razao, y: para.altura / 2 - (de.altura / 2 - y) * razao, z: z * razao }
}

const AFASTA_ATE = 0.12
const LIMITES = { perto: 1.6, longe: AFASTA_ATE }
const TRAZER_MS = 260
const QUADRO_DEMORADO_MS = 50
/** Folga em volta do que se quer ver inteiro: metade da peça, o nome dela e o ar. */
const MARGEM = 96

const suave = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const entre = (a: number, b: number, t: number): number => a + (b - a) * t

export abstract class ControleDaVista {
  protected vista: Vista = { x: 0, y: 0, z: 1 }
  protected readonly pontos = new Map<string, Ponto>()
  /** Até onde a roda e os botões aproximam e afastam. */
  protected readonly limites: { readonly perto: number; readonly longe: number } = LIMITES
  protected tamanho: Tamanho | null = null
  /** A última vista que alguém fez (e não a que a janela mudou de tamanho): é dela que se refaz, senão o zoom encolheria a cada vaivém da borda. */
  private deGesto: Vista = this.vista
  private readonly observador: ResizeObserver | null
  private quadro = 0
  private pendente: (() => void) | null = null
  private animacao = 0
  private chegarLogo: (() => void) | null = null

  constructor(
    protected readonly parede: HTMLElement,
    protected readonly mundo: HTMLElement,
    private readonly aoMudarVista: (vista: Vista) => void,
    private readonly margem: Ponto = { x: MARGEM, y: MARGEM },
    /** A faixa do pé onde flutuam a dica e os botões: ninguém é enquadrado atrás dela. */
    private readonly pe = 0,
  ) {
    this.tamanho = this.medir()
    this.observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.conferirTamanho())
    this.observador?.observe(parede)
  }

  /** Põe a peça no lugar, com o que a acompanha. */
  protected abstract mover(id: string, ponto: Ponto): void

  /** A vista chegou (ou vai chegar) a este tamanho. */
  protected abstract aoAproximar(z: number): void

  /** Quanto o zoom estica a altura: a faixa do tempo só estica de lado. */
  protected escalaY(z: number): number {
    return z
  }

  /** Até onde a vista pode andar: a Teia e o Fluxo não têm fim. */
  protected prender(vista: Vista): Vista {
    return vista
  }

  /** Põe a vista na tela. */
  protected aplicar({ x, y, z }: Vista): void {
    this.mundo.style.transform = `translate(${x}px, ${y}px) scale(${z})`
  }

  /** A última vista de gesto, numa parede que passou a ter outro tamanho. */
  protected noTamanho(vista: Vista, de: Tamanho, para: Tamanho): Vista {
    return vistaNoTamanho(vista, de, para)
  }

  /** Escondida (tamanho zero), a parede não tem medida que valha. */
  private medir(): Tamanho | null {
    const { width, height } = this.parede.getBoundingClientRect()
    return width > 0 && height > 0 ? { largura: width, altura: height } : null
  }

  /** O observador só avisa depois de a tela desenhar. Quem mexe na vista a partir de como ela está confere antes, senão a guarda com o tamanho velho e ela se adapta duas vezes. */
  protected conferirTamanho(): void {
    const agora = this.medir()
    const antes = this.tamanho
    if (agora === null || (antes !== null && agora.largura === antes.largura && agora.altura === antes.altura)) return
    // Quem está a caminho chega primeiro: o lugar para onde ia era o do tamanho de antes.
    this.chegarLogo?.()
    this.tamanho = agora
    const { largura, altura } = this.deGesto
    if (largura === undefined || altura === undefined) return
    this.vista = { ...this.prender(this.noTamanho(this.deGesto, { largura, altura }, agora)), ...agora }
    this.aplicar(this.vista)
    this.aoAproximar(this.vista.z)
  }

  /** Uma vista guardada, no tamanho que a parede tem agora; `null` = não há, ou não se sabe de que tamanho era (enquadre tudo). */
  adaptar(guardada: Vista | null): Vista | null {
    if (guardada === null || this.tamanho === null) return guardada
    const { largura, altura } = guardada
    return largura === undefined || altura === undefined ? null : this.noTamanho(guardada, { largura, altura }, this.tamanho)
  }

  soltar(): void {
    this.observador?.disconnect()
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
    const { x, y, z } = this.prender(vista)
    this.vista = { x, y, z, ...this.tamanho }
    this.deGesto = this.vista
    this.aplicar(this.vista)
    if (assentada) this.aoAproximar(z)
    this.aoMudarVista(this.vista)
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
    this.chegarLogo = null
  }

  /** Aproxima ou afasta sem tirar do lugar o ponto `sobre` (em px da parede). */
  aproximar(fator: number, sobre?: Ponto): void {
    this.conferirTamanho()
    this.parar()
    const { width, height } = this.parede.getBoundingClientRect()
    const { x, y } = sobre ?? { x: width / 2, y: height / 2 }
    // "Ver tudo" pode ter ido mais longe que a roda: dali só se chega mais perto.
    const z = Math.min(this.limites.perto, Math.max(Math.min(this.limites.longe, this.vista.z), this.vista.z * fator))
    const razao = z / this.vista.z
    const razaoY = this.escalaY(z) / this.escalaY(this.vista.z)
    this.porVista({ x: x - (x - this.vista.x) * razao, y: y - (y - this.vista.y) * razaoY, z })
  }

  /** De px da tela para o lugar na parede. */
  naParede(clientX: number, clientY: number, caixa: { readonly left: number; readonly top: number } = this.parede.getBoundingClientRect()): Ponto {
    return { x: (clientX - caixa.left - this.vista.x) / this.vista.z, y: (clientY - caixa.top - this.vista.y) / this.escalaY(this.vista.z) }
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
    return { x: width / 2 - ((x0 + x1) / 2) * z, y: height / 2 - ((y0 + y1) / 2) * this.escalaY(z), z }
  }

  todosOsPontos(): Iterable<Ponto> {
    return this.pontos.values()
  }

  /** A vista em que este ponto aparece inteiro, andando o mínimo a partir de `base`; `null` = já aparece nela. */
  vistaCom(ponto: Ponto, folga: Ponto = { x: 70, y: 70 }, base: Vista = this.vista): Vista | null {
    const { width, height } = this.parede.getBoundingClientRect()
    const x = ponto.x * base.z + base.x
    const y = ponto.y * this.escalaY(base.z) + base.y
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
    // A vista pedida já foi feita na parede de agora: nada a adaptar, só o tamanho a anotar.
    if (vista !== null) this.tamanho = this.medir() ?? this.tamanho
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
    this.chegarLogo = () => {
      this.parar()
      passo(1)
    }
    const comeco = performance.now()
    let anterior = Number.POSITIVE_INFINITY
    const andar = (agora: number) => {
      // Um quadro demorado: a máquina não acompanha tanta gente. Chegar logo é melhor que engasgar no caminho.
      const engasgou = agora - anterior > QUADRO_DEMORADO_MS
      anterior = agora
      const t = engasgou ? 1 : Math.min(1, Math.max(0, (agora - comeco) / TRAZER_MS))
      passo(suave(t))
      this.animacao = t < 1 ? requestAnimationFrame(andar) : 0
      if (t === 1) this.chegarLogo = null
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
    this.conferirTamanho()
    const ponto = this.pontos.get(id)
    const vista = ponto === undefined ? null : this.vistaCom(ponto, folga)
    if (vista !== null) this.porVista(vista)
  }
}
