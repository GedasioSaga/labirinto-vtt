import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { CaixaDoRosto } from '../../lib/preparo/semCobrir'
import type { FioNaParede } from '../../lib/preparo/teia'
import { ControleDaVista, type Vista } from '../parede/controleDaVista'

/** A PAREDE DA TEIA EM MOVIMENTO: os rostos e os fios que os acompanham. A vista e o andar são de `parede/controleDaVista.ts`. */

export type { Vista }

/** Quanto menor a parede na tela, maior a letra dos nomes, em degraus (mudar a cada pixel custaria os 200 rostos). No último, só os de quem tem mais fios. */
const DEGRAUS_DA_LETRA = [0.8, 0.58, 0.38]

/** Quanto o nome anda no fio, por px de desvio dele. */
const ANDA_O_NOME = 0.0042

const NOME_LEGIVEL = 0.45
const CHEGAR_PERTO = 0.8

interface FioDesenhado {
  readonly fio: FioNaParede
  readonly caminhos: readonly SVGPathElement[]
  readonly rotulo: HTMLElement | undefined
}

/** A curva de um fio: cai um pouco no meio, como lã presa em dois pregos. */
function curva(a: Ponto, b: Ponto, desvio: number): { readonly d: string; readonly controle: Ponto; readonly doNome: Ponto } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const tamanho = Math.max(Math.hypot(dx, dy), 1)
  const controle = { x: (a.x + b.x) / 2 - (dy / tamanho) * desvio * 2, y: (a.y + b.y) / 2 + (dx / tamanho) * desvio * 2 + Math.min(30, tamanho * 0.09) }
  // Fios em pé, um ao lado do outro: os nomes no meio se cobririam. Cada um sobe ou desce no seu, conforme o lado em que o fio está.
  const t = 0.5 + Math.max(-0.28, Math.min(0.28, desvio * ANDA_O_NOME * Math.abs(dy / tamanho)))
  const em = (de: number, no: number, ate: number) => (1 - t) * (1 - t) * de + 2 * (1 - t) * t * no + t * t * ate
  const doNome = { x: em(a.x, controle.x, b.x), y: em(a.y, controle.y, b.y) }
  return { d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${controle.x.toFixed(1)} ${controle.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`, controle, doNome }
}

export class ControleDaParede extends ControleDaVista {
  private rostos = new Map<string, HTMLElement>()
  private fios = new Map<string, FioDesenhado>()
  private fiosDe = new Map<string, string[]>()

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
    const { d, doNome } = curva(a, b, desenhado.fio.desvio)
    for (const caminho of desenhado.caminhos) caminho.setAttribute('d', d)
    if (desenhado.rotulo !== undefined) {
      desenhado.rotulo.style.transform = `translate(${doNome.x}px, ${doNome.y}px) translate(-50%, -50%)`
      desenhado.rotulo.style.setProperty('--rumo', `${Math.atan2(b.y - a.y, b.x - a.x)}rad`)
    }
  }

  protected mover(id: string, ponto: Ponto): void {
    this.moverJuntos([[id, ponto]])
  }

  /** Vários rostos no mesmo quadro: o fio entre dois deles se desenha uma vez só. */
  moverJuntos(pontos: Iterable<readonly [string, Ponto]>): void {
    const fios = new Set<string>()
    for (const [id, ponto] of pontos) {
      this.pontos.set(id, ponto)
      this.porRosto(id)
      for (const fio of this.fiosDe.get(id) ?? []) fios.add(fio)
    }
    for (const fio of fios) this.porFio(fio)
  }

  /** O tamanho de cada rosto com o nome, na letra em que ele está agora. */
  caixas(): Map<string, CaixaDoRosto> {
    return new Map(
      [...this.rostos].map(([id, rosto]) => {
        const [foto, nome] = [rosto.querySelector<HTMLElement>('.tp-rosto__foto'), rosto.querySelector<HTMLElement>('.tp-rosto__nome')]
        const raio = (foto?.offsetWidth ?? 0) / 2
        return [id, { lado: Math.max(raio, (nome?.offsetWidth ?? 0) / 2), cima: raio, baixo: nome === null || foto === null ? raio : raio + nome.offsetTop - foto.offsetTop - foto.offsetHeight + nome.offsetHeight }]
      }),
    )
  }

  /** Quem o laço pega: basta o retrato tocar a área entre os dois cantos. */
  rostosEntre(a: Ponto, b: Ponto, caixas: ReadonlyMap<string, CaixaDoRosto>): Set<string> {
    const dentro = (onde: number, um: number, outro: number, raio: number) => onde + raio >= Math.min(um, outro) && onde - raio <= Math.max(um, outro)
    return new Set([...this.pontos].filter(([id, { x, y }]) => dentro(x, a.x, b.x, caixas.get(id)?.cima ?? 0) && dentro(y, a.y, b.y, caixas.get(id)?.cima ?? 0)).map(([id]) => id))
  }

  ondeEstao(): ReadonlyMap<string, Ponto> {
    return this.pontos
  }

  /** Procurar alguém: a vista vai até ele e chega perto o bastante para ler o nome; se já se lê ali, fica onde está. */
  vistaAchando(ponto: Ponto, base: Vista): Vista | null {
    if (base.z >= NOME_LEGIVEL && this.vistaCom(ponto, undefined, base) === null) return null
    const { width, height } = this.parede.getBoundingClientRect()
    const z = Math.max(base.z, CHEGAR_PERTO)
    return { x: width / 2 - ponto.x * z, y: height / 2 - ponto.y * z, z }
  }

  protected aoAproximar(z: number): void {
    const letra = String(DEGRAUS_DA_LETRA.filter((ate) => z < ate).length)
    if (this.parede.dataset.letra !== letra) this.parede.dataset.letra = letra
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
}
