import { TAMANHO_DA_CAIXA } from '../../lib/preparo/arrumarFluxo'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import { desenharSeta, pontoDaCurva, type SetaDesenhada as Desenho } from '../../lib/preparo/setaDoFluxo'
import type { SetaDoFluxo } from '../../lib/preparo/tipos'
import { ControleDaVista, type Vista } from '../parede/controleDaVista'

/** A FOLHA DO FLUXO EM MOVIMENTO: as caixas e as setas que as acompanham. A vista e o andar são de `parede/controleDaVista.ts`. */

/** De longe, a caixa mostra só o nome, em letra maior, em degraus. */
const DEGRAUS_DA_LETRA = [0.72, 0.46]
/** A que distância (em px da tela) a caixa gruda na linha de outra. */
const IMA = 7
/** Na seta que desvia de uma caixa, o que está escrito começa nela e vai para fora: no meio, ficaria atrás da caixa. */
const ONDE_O_ROTULO_ABRE = { [-1]: 'calc(-100% + 6px)', 0: '-50%', 1: '-6px' } as const
const MARGEM: Ponto = { x: TAMANHO_DA_CAIXA.w / 2 + 40, y: TAMANHO_DA_CAIXA.h / 2 + 52 }

interface SetaDesenhada {
  readonly seta: SetaDoFluxo
  readonly caminho: SVGPathElement | undefined
  readonly rotulo: HTMLElement | undefined
  readonly saidas: number
  readonly entradas: number
}

export class ControleDaFolha extends ControleDaVista {
  private caixas = new Map<string, HTMLElement>()
  private setas = new Map<string, SetaDesenhada>()
  private setasDe = new Map<string, string[]>()
  /** A curva de cada seta como está na tela: é nela que o ponteiro acerta. */
  private readonly curvas = new Map<string, Desenho['curva']>()

  constructor(parede: HTMLElement, mundo: HTMLElement, aoMudarVista: (vista: Vista) => void) {
    super(parede, mundo, aoMudarVista, MARGEM)
  }

  /** O que o React acabou de desenhar: acha as caixas e as setas e põe cada uma no lugar. */
  ligar(setas: readonly SetaDoFluxo[], lugares: ReadonlyMap<string, Ponto>): void {
    this.caixas = new Map([...this.mundo.querySelectorAll<HTMLElement>('[data-caixa]')].map((caixa) => [caixa.dataset.caixa ?? '', caixa]))
    const caminhos = new Map([...this.mundo.querySelectorAll<SVGPathElement>('[data-seta]')].map((caminho) => [caminho.dataset.seta ?? '', caminho]))
    const rotulos = new Map([...this.mundo.querySelectorAll<HTMLElement>('[data-rotulo]')].map((rotulo) => [rotulo.dataset.rotulo ?? '', rotulo]))
    const conta = (ponta: 'de' | 'para') => setas.reduce((soma, seta) => soma.set(seta[ponta], (soma.get(seta[ponta]) ?? 0) + 1), new Map<string, number>())
    const saidas = conta('de')
    const entradas = conta('para')
    this.setas = new Map(setas.map((seta) => [seta.id, { seta, caminho: caminhos.get(seta.id), rotulo: rotulos.get(seta.id), saidas: saidas.get(seta.de) ?? 1, entradas: entradas.get(seta.para) ?? 1 }]))
    this.setasDe = new Map()
    this.curvas.clear()
    for (const { id, de, para } of setas) for (const ponta of [de, para]) this.setasDe.set(ponta, [...(this.setasDe.get(ponta) ?? []), id])
    for (const id of [...this.pontos.keys()]) if (!this.caixas.has(id)) this.pontos.delete(id)
    // Quem já está na folha fica onde está: quem a leva ao lugar novo é o `levar`.
    for (const [id, ponto] of lugares) if (this.caixas.has(id) && !this.pontos.has(id)) this.pontos.set(id, ponto)
    for (const id of this.caixas.keys()) this.porCaixa(id)
    for (const id of this.setas.keys()) this.porSeta(id)
  }

  private porCaixa(id: string): void {
    const ponto = this.pontos.get(id)
    const caixa = this.caixas.get(id)
    if (ponto !== undefined && caixa !== undefined) caixa.style.transform = `translate(${ponto.x}px, ${ponto.y}px)`
  }

  private porSeta(id: string): void {
    const desenhada = this.setas.get(id)
    const a = desenhada === undefined ? undefined : this.pontos.get(desenhada.seta.de)
    const b = desenhada === undefined ? undefined : this.pontos.get(desenhada.seta.para)
    if (desenhada === undefined || a === undefined || b === undefined) return
    const { d, rotulo, abre, curva } = desenharSeta(a, b, desenhada.saidas, desenhada.entradas, this.pontos.values())
    this.curvas.set(id, curva)
    desenhada.caminho?.setAttribute('d', d)
    if (desenhada.rotulo !== undefined) desenhada.rotulo.style.transform = `translate(${rotulo.x}px, ${rotulo.y}px) translate(${ONDE_O_ROTULO_ABRE[abre]}, -50%)`
  }

  protected mover(id: string, ponto: Ponto): void {
    this.pontos.set(id, ponto)
    this.porCaixa(id)
    for (const seta of this.setasDe.get(id) ?? []) this.porSeta(seta)
  }

  /** Todas no lugar novo: a seta comprida desvia de quem está no meio, mesmo de quem não se liga a ela. */
  protected aoChegar(): void {
    for (const id of this.setas.keys()) this.porSeta(id)
  }

  protected aoAproximar(z: number): void {
    const letra = String(DEGRAUS_DA_LETRA.filter((ate) => z < ate).length)
    if (this.parede.dataset.letra !== letra) this.parede.dataset.letra = letra
  }

  /** Perto da linha de uma vizinha, a caixa gruda nela: a coluna das ligadas e a fileira de quem está por perto. */
  comIma(id: string, ponto: Ponto): Ponto {
    const alcance = IMA / this.vista.z
    let { x, y } = ponto
    for (const setaId of this.setasDe.get(id) ?? []) {
      const seta = this.setas.get(setaId)?.seta
      const outra = seta === undefined ? undefined : this.pontos.get(seta.de === id ? seta.para : seta.de)
      if (outra !== undefined && Math.abs(outra.x - ponto.x) <= alcance) x = outra.x
    }
    for (const [outraId, outra] of this.pontos) if (outraId !== id && Math.abs(outra.y - ponto.y) <= alcance && Math.abs(outra.x - ponto.x) < TAMANHO_DA_CAIXA.w * 3) y = outra.y
    return { x, y }
  }

  caixaEm(ponto: Ponto, folga = 8): string | null {
    let melhor: string | null = null
    let perto = Number.POSITIVE_INFINITY
    for (const [id, outra] of this.pontos) {
      const dx = Math.abs(outra.x - ponto.x)
      const dy = Math.abs(outra.y - ponto.y)
      if (dx > TAMANHO_DA_CAIXA.w / 2 + folga || dy > TAMANHO_DA_CAIXA.h / 2 + folga || dx + dy >= perto) continue
      perto = dx + dy
      melhor = id
    }
    return melhor
  }

  /** A seta mais perto do ponto, até `alcance` px da tela. */
  setaEm(ponto: Ponto, alcance = 9): string | null {
    let melhor: string | null = null
    let perto = alcance / this.vista.z
    for (const [id, curva] of this.curvas) {
      const xs = curva.map(({ x }) => x)
      const ys = curva.map(({ y }) => y)
      if (ponto.x < Math.min(...xs) - perto || ponto.x > Math.max(...xs) + perto || ponto.y < Math.min(...ys) - perto || ponto.y > Math.max(...ys) + perto) continue
      for (let passo = 0; passo <= 24; passo += 1) {
        const { x, y } = pontoDaCurva(curva, passo / 24)
        const distancia = Math.hypot(x - ponto.x, y - ponto.y)
        if (distancia >= perto) continue
        perto = distancia
        melhor = id
      }
    }
    return melhor
  }
}
