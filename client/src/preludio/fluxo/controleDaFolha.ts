import { TAMANHO_DA_CAIXA } from '../../lib/preparo/arrumarFluxo'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import { atrapalha, desenharSeta, type LugarDoRotulo, type SetaDesenhada as Desenho } from '../../lib/preparo/setaDoFluxo'
import type { SetaDoFluxo } from '../../lib/preparo/tipos'
import { ControleDaVista, type Vista } from '../parede/controleDaVista'

/** A FOLHA DO FLUXO EM MOVIMENTO: as caixas e as setas que as acompanham. A vista e o andar são de `parede/controleDaVista.ts`. */

/** De longe, a caixa mostra só o nome, em letra maior, em degraus. */
const DEGRAUS_DA_LETRA = [0.72, 0.46]
/** A que distância (em px da tela) a caixa gruda na linha de outra. */
const IMA = 7
/** Mais do que isto andando no mesmo quadro (só o Arrumar de uma folha grande), o caminho certo de cada seta espera a chegada. */
const MUITAS_SETAS = 60
const MARGEM: Ponto = { x: TAMANHO_DA_CAIXA.w / 2 + 40, y: TAMANHO_DA_CAIXA.h / 2 + 52 }
/** O ar em volta das setas e do que está escrito nelas, com a folha toda na tela. */
const MARGEM_DA_SETA = 20
/** Até onde, em volta das duas pontas, uma caixa pode ter feito a seta desviar. */
const ALCANCE_DO_DESVIO: Ponto = { x: TAMANHO_DA_CAIXA.w * 2, y: TAMANHO_DA_CAIXA.h * 2 }

interface SetaDesenhada {
  readonly seta: SetaDoFluxo
  readonly caminho: SVGPathElement | undefined
  readonly rotulo: HTMLElement | undefined
  readonly saidas: number
  readonly entradas: number
}

/** Do ponto ao trecho reto entre `a` e `b`. */
function distanciaDoTrecho(ponto: Ponto, a: Ponto | undefined, b: Ponto | undefined): number {
  if (a === undefined || b === undefined) return Number.POSITIVE_INFINITY
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const quanto = Math.max(0, Math.min(1, ((ponto.x - a.x) * dx + (ponto.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(a.x + dx * quanto - ponto.x, a.y + dy * quanto - ponto.y)
}

function* escritosEm(postas: ReadonlyMap<string, Desenho>): Generator<LugarDoRotulo> {
  for (const { rotulo } of postas.values()) if (rotulo !== null) yield rotulo
}

export class ControleDaFolha extends ControleDaVista {
  private caixas = new Map<string, HTMLElement>()
  private setas = new Map<string, SetaDesenhada>()
  private setasDe = new Map<string, string[]>()
  /** Cada seta como está na tela: é no caminho dela que o ponteiro acerta, e o que se escreve numa foge do que está escrito nas outras. */
  private readonly desenhos = new Map<string, Desenho>()
  /** Alguma caixa saiu de onde as setas foram desenhadas. */
  private mexeu = false
  /** As caixas que andaram neste quadro, de onde saíram e aonde estão. */
  private andaram: { readonly de: Ponto; readonly ate: Ponto }[] = []
  /** Setas de caixas que mudaram de lugar neste quadro: cada uma se redesenha uma vez, mesmo com as duas pontas andando. */
  private readonly porRedesenhar = new Set<string>()

  /** `aoAssentar`: tudo está no lugar; as setas que não acharam caminho livre passam atrás de uma caixa. */
  constructor(
    parede: HTMLElement,
    mundo: HTMLElement,
    aoMudarVista: (vista: Vista) => void,
    private readonly aoAssentar: (apertadas: readonly string[]) => void = () => undefined,
  ) {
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
    this.desenhos.clear()
    for (const { id, de, para } of setas) for (const ponta of [de, para]) this.setasDe.set(ponta, [...(this.setasDe.get(ponta) ?? []), id])
    for (const id of [...this.pontos.keys()]) if (!this.caixas.has(id)) this.pontos.delete(id)
    // Quem já está na folha fica onde está: quem a leva ao lugar novo é o `levar`.
    for (const [id, ponto] of lugares) if (this.caixas.has(id) && !this.pontos.has(id)) this.pontos.set(id, ponto)
    for (const id of this.caixas.keys()) this.porCaixa(id)
    this.porSetas(this.setas)
    this.mexeu = false
  }

  private porCaixa(id: string): void {
    const ponto = this.pontos.get(id)
    const caixa = this.caixas.get(id)
    if (ponto !== undefined && caixa !== undefined) caixa.style.transform = `translate(${ponto.x}px, ${ponto.y}px)`
  }

  /** Desenha estas setas com as caixas nestes lugares e as junta às que já estão em `postas`: o que se escreve numa foge do que está escrito nas outras. */
  private tracar(ids: Iterable<string>, pontos: ReadonlyMap<string, Ponto>, postas: Map<string, Desenho>, depressa = false): Map<string, Desenho> {
    const outras = [...pontos.values()]
    for (const id of ids) {
      const ligada = this.setas.get(id)
      const a = pontos.get(ligada?.seta.de ?? '')
      const b = pontos.get(ligada?.seta.para ?? '')
      if (ligada === undefined || a === undefined || b === undefined) continue
      postas.set(id, desenharSeta(a, b, { rotulo: ligada.seta.rotulo, saidas: ligada.saidas, entradas: ligada.entradas, outras, rotulos: escritosEm(postas), depressa }))
    }
    return postas
  }

  private porSetas(ids: ReadonlySet<string> | ReadonlyMap<string, unknown>, depressa = false): void {
    // Quem se redesenha junto não foge de onde o escrito da outra estava: cada um volta ao lugar de sempre.
    for (const id of ids.keys()) this.desenhos.delete(id)
    this.tracar(ids.keys(), this.pontos, this.desenhos, depressa)
    for (const id of ids.keys()) {
      const desenho = this.desenhos.get(id)
      const { caminho, rotulo } = this.setas.get(id) ?? {}
      if (desenho === undefined) continue
      caminho?.setAttribute('d', desenho.d)
      if (rotulo !== undefined && desenho.rotulo !== null) rotulo.style.transform = `translate(${desenho.rotulo.x}px, ${desenho.rotulo.y}px) translate(-50%, -50%)`
    }
  }

  protected mover(id: string, ponto: Ponto): void {
    this.andaram.push({ de: this.pontos.get(id) ?? ponto, ate: ponto })
    this.mexeu = true
    this.pontos.set(id, ponto)
    this.porCaixa(id)
    for (const seta of this.setasDe.get(id) ?? []) this.porRedesenhar.add(seta)
  }

  protected depoisDeMover(): void {
    const depressa = this.porRedesenhar.size > MUITAS_SETAS
    const [uma, outra] = this.andaram
    // Uma caixa só, na mão: as setas das outras a contornam enquanto ela passa. Com a folha toda andando, só na chegada.
    if (uma !== undefined && outra === undefined) for (const id of this.quemMudaCom(uma.de, uma.ate)) this.porRedesenhar.add(id)
    this.andaram = []
    this.porSetas(this.porRedesenhar, depressa)
    this.porRedesenhar.clear()
  }

  /** As setas em cujo caminho a caixa entrou, e as que podem estar desviando de onde ela estava. */
  private quemMudaCom(de: Ponto, ate: Ponto): string[] {
    return [...this.desenhos].flatMap(([id, desenho]) => (atrapalha(ate, desenho) || (desenho.desviada && this.pertoDaSeta(id, de)) ? [id] : []))
  }

  private pertoDaSeta(id: string, caixa: Ponto): boolean {
    const seta = this.setas.get(id)?.seta
    const a = this.pontos.get(seta?.de ?? '')
    const b = this.pontos.get(seta?.para ?? '')
    if (a === undefined || b === undefined) return false
    const fora = (qual: 'x' | 'y') => Math.max(Math.min(a[qual], b[qual]) - caixa[qual], caixa[qual] - Math.max(a[qual], b[qual]))
    return fora('x') < ALCANCE_DO_DESVIO.x && fora('y') < ALCANCE_DO_DESVIO.y
  }

  /** Todas no lugar novo: a seta comprida desvia de quem está no meio, mesmo de quem não se liga a ela. */
  protected aoChegar(): void {
    this.andaram = []
    this.porRedesenhar.clear()
    if (this.mexeu) this.porSetas(this.setas)
    this.mexeu = false
    this.aoAssentar([...this.desenhos].flatMap(([id, { apertada }]) => (apertada ? [id] : [])))
  }

  /** A vista em que cabe a folha toda: as caixas, a curva das setas e o que está escrito nelas. `lugares` = aonde as caixas estão indo. */
  vistaDeTudo(lugares: ReadonlyMap<string, Ponto> = this.pontos): Vista {
    if (lugares.size === 0) return this.vistaPara([])
    const chegaram = [...lugares].every(([id, { x, y }]) => this.pontos.get(id)?.x === x && this.pontos.get(id)?.y === y)
    const setas = chegaram ? this.desenhos : this.tracar(this.setas.keys(), lugares, new Map())
    const areas = [
      ...[...lugares.values()].map(({ x, y }) => ({ x0: x - MARGEM.x, x1: x + MARGEM.x, y0: y - MARGEM.y, y1: y + MARGEM.y })),
      ...[...setas.values()].map(({ area: { x0, x1, y0, y1 } }) => ({ x0: x0 - MARGEM_DA_SETA, x1: x1 + MARGEM_DA_SETA, y0: y0 - MARGEM_DA_SETA, y1: y1 + MARGEM_DA_SETA })),
    ]
    return this.vistaDaArea({ x0: Math.min(...areas.map(({ x0 }) => x0)), x1: Math.max(...areas.map(({ x1 }) => x1)), y0: Math.min(...areas.map(({ y0 }) => y0)), y1: Math.max(...areas.map(({ y1 }) => y1)) })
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
    for (const [id, { pontos }] of this.desenhos) {
      for (let indice = 1; indice < pontos.length; indice += 1) {
        const distancia = distanciaDoTrecho(ponto, pontos[indice - 1], pontos[indice])
        if (distancia >= perto) continue
        perto = distancia
        melhor = id
      }
    }
    return melhor
  }
}
