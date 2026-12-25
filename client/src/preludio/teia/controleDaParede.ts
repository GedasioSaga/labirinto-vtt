import { movimentoReduzido } from '../../components/grimorio/comum'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { FioNaParede } from '../../lib/preparo/teia'

/**
 * A PAREDE EM MOVIMENTO. O React diz quem está nela; onde cada um está, a
 * vista (mover e aproximar) e os fios que acompanham o rosto arrastado mudam
 * aqui, direto no DOM, uma vez por quadro: passar pelo React a cada pixel
 * custaria os 200 rostos.
 *
 * Um movimento só por vez, sempre a partir de onde as coisas estão: clicar em
 * outro rosto no meio do caminho desvia, sem voltar ao começo.
 */

export interface Vista {
  readonly x: number
  readonly y: number
  readonly z: number
}

export const APROXIMA_ATE = 1.6
export const AFASTA_ATE = 0.12
/** Quanto menor a parede na tela, maior a letra dos nomes, em degraus (mudar a cada pixel custaria os 200 rostos). No último, só os de quem tem mais fios. */
const DEGRAUS_DA_LETRA = [0.8, 0.58, 0.38]
const TRAZER_MS = 260
const QUADRO_DEMORADO_MS = 50
/** Folga em volta do que se quer ver inteiro: o nome embaixo e o ar. */
const MARGEM = 96

const suave = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const entre = (a: number, b: number, t: number): number => a + (b - a) * t

interface FioDesenhado {
  readonly fio: FioNaParede
  readonly caminhos: readonly SVGPathElement[]
  readonly rotulo: HTMLElement | undefined
}

/** A curva de um fio: cai um pouco no meio, como lã presa em dois pregos. */
function curva(a: Ponto, b: Ponto, desvio: number): { readonly d: string; readonly controle: Ponto; readonly meio: Ponto } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const tamanho = Math.max(Math.hypot(dx, dy), 1)
  const controle = { x: (a.x + b.x) / 2 - (dy / tamanho) * desvio * 2, y: (a.y + b.y) / 2 + (dx / tamanho) * desvio * 2 + Math.min(30, tamanho * 0.09) }
  const meio = { x: a.x / 4 + controle.x / 2 + b.x / 4, y: a.y / 4 + controle.y / 2 + b.y / 4 }
  return { d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${controle.x.toFixed(1)} ${controle.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`, controle, meio }
}

export class ControleDaParede {
  private vista: Vista = { x: 0, y: 0, z: 1 }
  private readonly pontos = new Map<string, Ponto>()
  private rostos = new Map<string, HTMLElement>()
  private fios = new Map<string, FioDesenhado>()
  private fiosDe = new Map<string, string[]>()
  private quadro = 0
  private pendente: (() => void) | null = null
  private animacao = 0

  constructor(
    private readonly parede: HTMLElement,
    private readonly mundo: HTMLElement,
    private readonly aoMudarVista: (vista: Vista) => void,
  ) {}

  /** O que o React acabou de desenhar: acha os rostos e os fios e põe cada um no lugar. */
  ligar(fios: readonly FioNaParede[], lugares: ReadonlyMap<string, Ponto>): void {
    this.rostos = new Map([...this.mundo.querySelectorAll<HTMLElement>('[data-rosto]')].map((rosto) => [rosto.dataset.rosto ?? '', rosto]))
    const caminhos = new Map<string, SVGPathElement[]>()
    for (const caminho of this.mundo.querySelectorAll<SVGPathElement>('[data-fio]')) {
      const id = caminho.dataset.fio ?? ''
      caminhos.set(id, [...(caminhos.get(id) ?? []), caminho])
    }
    const rotulos = new Map([...this.mundo.querySelectorAll<HTMLElement>('[data-rotulo]')].map((rotulo) => [rotulo.dataset.rotulo ?? '', rotulo]))
    this.fios = new Map(fios.map((fio) => [fio.id, { fio, caminhos: caminhos.get(fio.id) ?? [], rotulo: rotulos.get(fio.id) }]))
    this.fiosDe = new Map()
    for (const { id, de, para } of fios) for (const ponta of [de, para]) this.fiosDe.set(ponta, [...(this.fiosDe.get(ponta) ?? []), id])
    for (const id of [...this.pontos.keys()]) if (!this.rostos.has(id)) this.pontos.delete(id)
    // Quem já está na tela fica onde está: quem o leva ao lugar novo é o `levar`.
    for (const [id, ponto] of lugares) if (this.rostos.has(id) && !this.pontos.has(id)) this.pontos.set(id, ponto)
    for (const id of this.rostos.keys()) this.porRosto(id)
    for (const id of this.fios.keys()) this.porFio(id)
  }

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

  private porRosto(id: string): void {
    const ponto = this.pontos.get(id)
    const rosto = this.rostos.get(id)
    if (ponto !== undefined && rosto !== undefined) rosto.style.transform = `translate(${ponto.x}px, ${ponto.y}px)`
  }

  private porFio(id: string): void {
    const desenhado = this.fios.get(id)
    if (desenhado === undefined) return
    const a = this.pontos.get(desenhado.fio.de)
    const b = this.pontos.get(desenhado.fio.para)
    if (a === undefined || b === undefined) return
    const { d, meio } = curva(a, b, desenhado.fio.desvio)
    for (const caminho of desenhado.caminhos) caminho.setAttribute('d', d)
    if (desenhado.rotulo !== undefined) {
      desenhado.rotulo.style.transform = `translate(${meio.x}px, ${meio.y}px) translate(-50%, -50%)`
      desenhado.rotulo.style.setProperty('--rumo', `${Math.atan2(b.y - a.y, b.x - a.x)}rad`)
    }
  }

  private mover(id: string, ponto: Ponto): void {
    this.pontos.set(id, ponto)
    this.porRosto(id)
    for (const fio of this.fiosDe.get(id) ?? []) this.porFio(fio)
  }

  private porLetra(z: number): void {
    const letra = String(DEGRAUS_DA_LETRA.filter((ate) => z < ate).length)
    if (this.parede.dataset.letra !== letra) this.parede.dataset.letra = letra
  }

  /** `assentada = false` no meio do caminho de `levar`: a letra já é a do fim. */
  private porVista(vista: Vista, assentada = true): void {
    this.vista = vista
    this.mundo.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.z})`
    if (assentada) this.porLetra(vista.z)
    this.aoMudarVista(vista)
  }

  /** Uma mudança por quadro: o ponteiro manda mais eventos do que a tela mostra. */
  private noProximoQuadro(fazer: () => void): void {
    this.pendente = fazer
    if (this.quadro !== 0) return
    this.quadro = requestAnimationFrame(() => {
      this.quadro = 0
      this.pendente?.()
      this.pendente = null
    })
  }

  arrastarRosto(id: string, ponto: Ponto): void {
    this.noProximoQuadro(() => this.mover(id, ponto))
  }

  arrastarParede(vista: Vista): void {
    this.parar()
    this.noProximoQuadro(() => this.porVista(vista))
  }

  /** O que o ponteiro está fazendo e não é mover rosto nem parede (o fio que se puxa). */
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
    const z = Math.min(APROXIMA_ATE, Math.max(AFASTA_ATE, this.vista.z * fator))
    const razao = z / this.vista.z
    this.porVista({ x: x - (x - this.vista.x) * razao, y: y - (y - this.vista.y) * razao, z })
  }

  /** De px da tela para o lugar na parede. */
  naParede(clientX: number, clientY: number): Ponto {
    const caixa = this.parede.getBoundingClientRect()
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
    const [x0, x1, y0, y1] = [Math.min(...xs) - MARGEM, Math.max(...xs) + MARGEM, Math.min(...ys) - MARGEM, Math.max(...ys) + MARGEM]
    const z = Math.min(maximo, Math.max(minimo, Math.min(width / (x1 - x0), height / (y1 - y0))))
    return { x: width / 2 - ((x0 + x1) / 2) * z, y: height / 2 - ((y0 + y1) / 2) * z, z }
  }

  todosOsPontos(): Iterable<Ponto> {
    return this.pontos.values()
  }

  /** Leva rostos e vista para o lugar, de onde estiverem. Sem `animado` (tecla) ou com movimento reduzido, na hora. */
  levar(destinos: ReadonlyMap<string, Ponto>, vista: Vista | null, animado: boolean): void {
    this.parar()
    const saem = [...destinos].flatMap(([id, para]) => {
      const de = this.pontos.get(id)
      return de === undefined || (de.x === para.x && de.y === para.y) ? [] : [{ id, de, para }]
    })
    const deOnde = this.vista
    const passo = (t: number) => {
      for (const { id, de, para } of saem) this.mover(id, { x: entre(de.x, para.x, t), y: entre(de.y, para.y, t) })
      if (vista !== null) this.porVista({ x: entre(deOnde.x, vista.x, t), y: entre(deOnde.y, vista.y, t), z: entre(deOnde.z, vista.z, t) }, t === 1)
    }
    if (!animado || movimentoReduzido()) {
      passo(1)
      return
    }
    if (vista !== null) this.porLetra(vista.z)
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

  /** O rosto debaixo do ponto (com uma folga: a ponta do fio gruda antes de encostar). */
  rostoEm(ponto: Ponto, folga = 12): string | null {
    let melhor: string | null = null
    let perto = Number.POSITIVE_INFINITY
    for (const [id, outro] of this.pontos) {
      const distancia = Math.hypot(outro.x - ponto.x, outro.y - ponto.y)
      const raio = (this.rostos.get(id)?.firstElementChild?.clientWidth ?? 64) / 2 + folga
      if (distancia <= raio && distancia < perto) {
        perto = distancia
        melhor = id
      }
    }
    return melhor
  }

  /** O fio mais perto do ponto, até `alcance` px da tela. */
  fioEm(ponto: Ponto, alcance = 9): string | null {
    let melhor: string | null = null
    let perto = alcance / this.vista.z
    for (const [id, { fio }] of this.fios) {
      const a = this.pontos.get(fio.de)
      const b = this.pontos.get(fio.para)
      if (a === undefined || b === undefined || fio.dentro) continue
      const folga = 60 + Math.abs(fio.desvio)
      if (ponto.x < Math.min(a.x, b.x) - folga || ponto.x > Math.max(a.x, b.x) + folga || ponto.y < Math.min(a.y, b.y) - folga || ponto.y > Math.max(a.y, b.y) + folga) continue
      const { controle } = curva(a, b, fio.desvio)
      for (let i = 1; i < 24; i += 1) {
        const t = i / 24
        const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * controle.x + t * t * b.x
        const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * controle.y + t * t * b.y
        const distancia = Math.hypot(x - ponto.x, y - ponto.y)
        if (distancia < perto) {
          perto = distancia
          melhor = id
        }
      }
    }
    return melhor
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

  /** O rosto que o teclado escolheu aparece inteiro, se estava fora da vista. */
  mostrar(id: string): void {
    const ponto = this.pontos.get(id)
    if (ponto === undefined) return
    const { width, height } = this.parede.getBoundingClientRect()
    const x = ponto.x * this.vista.z + this.vista.x
    const y = ponto.y * this.vista.z + this.vista.y
    const folga = 70
    const dx = x < folga ? folga - x : x > width - folga ? width - folga - x : 0
    const dy = y < folga ? folga - y : y > height - folga - 40 ? height - folga - 40 - y : 0
    if (dx !== 0 || dy !== 0) this.porVista({ ...this.vista, x: this.vista.x + dx, y: this.vista.y + dy })
  }
}
