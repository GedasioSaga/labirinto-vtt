/**
 * UM GESTO SÓ PARA TODA FERRAMENTA QUE FAZ ÁREA POR FORMA (31/12/2026). A ferramenta diz, numa receita curta (`receitasDaForma.ts`), com que forma a mão
 * está e o que a área vira; daqui saem o clique, o arrasto, a prévia, o Shift, o Esc, o Enter e o Backspace, iguais em todas. Forma que a ferramenta já
 * fazia antes não passa por aqui: `forma()` devolve `null` e o gesto de sempre segue.
 */
import type { Graphics } from 'pixi.js'
import { comprimento, type Ponto } from '../../../regras/cidade/contas'
import type { AreaDoTraco, FormaDoTraco } from '../../../regras/formaDoTraco/formaDoTraco'
import type { FormaDaFerramenta } from '../../../stores/formaDasFerramentas'
import { useMapStore } from '../../../stores/mapStore'
import type { DrawingTool } from '../../../types/tools'
import { criarGestoDaForma } from '../../formaDoTraco/gestoDaForma'
import { riscarPreviaDaForma, tamanhoDaArea } from '../../formaDoTraco/previaDaForma'
import type { SnapTargetKind } from '../../grid'
import type { Point } from '../../world'

/** O clique em cima do primeiro canto fecha o polígono: a folga, em px da tela. */
const PERTO_PX = 12
/** Menos que isto de arrasto, em px da tela, é clique. */
const CLIQUE_PX = 4

export interface ReceitaDaForma {
  /** Com que forma a mão está; `null` = a ferramenta segue no gesto de antes. */
  readonly forma: () => FormaDaFerramenta | null
  /** Diâmetro do pincel e da linha, em quadrados. */
  readonly tamanho: () => number
  /** Os cantos do retângulo, do círculo e do polígono caem na grade (Alt inverte). A mão, o pincel e a linha nunca encaixam. */
  readonly encaixa: boolean
  /** O gesto tira em vez de pôr? O Alt é o do começo do gesto. */
  readonly tira?: (alt: boolean) => boolean
  /** O que a ferramenta muda na área do gesto, na prévia e no mapa: o que se vê é o que nasce. */
  readonly ajeita?: (area: AreaDoTraco, forma: FormaDaFerramenta) => AreaDoTraco
  /** A área ficou pronta. `inicio`: onde o gesto começou, em px de mundo. */
  readonly fazer: (area: AreaDoTraco, feito: { readonly forma: FormaDaFerramenta; readonly alt: boolean; readonly inicio: Point }) => void
  /** Clique sem arrasto, fora do polígono; sem isto, o clique do pincel é um carimbo e o das outras formas não faz nada. */
  readonly clicou?: (ponto: Point) => void
}

interface Teclas {
  readonly altKey: boolean
  readonly shiftKey: boolean
}

export interface DependenciasDoPorForma {
  readonly rascunho: Graphics
  readonly escala: () => number
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean) => Point
  /** O tamanho da área junto do ponteiro; `null` esconde. */
  readonly dizer: (texto: string | null, ponto: Point) => void
  readonly receita: (tool: DrawingTool) => ReceitaDaForma | null
}

export type PorForma = ReturnType<typeof criarPorForma>

/** A linha presa em deitada, em pé ou na diagonal. */
function emAnguloReto([ax, ay]: Ponto, [bx, by]: Ponto): Ponto {
  const [dx, dy] = [bx - ax, by - ay]
  const passo = Math.PI / 4
  const angulo = Math.round(Math.atan2(dy, dx) / passo) * passo
  const ate = dx * Math.cos(angulo) + dy * Math.sin(angulo)
  return [ax + Math.cos(angulo) * ate, ay + Math.sin(angulo) * ate]
}

const doTraco = (forma: FormaDaFerramenta): FormaDoTraco => (forma === 'linha' ? 'pincel' : forma)

export function criarPorForma(dep: DependenciasDoPorForma) {
  let receita: ReceitaDaForma | null = null
  let forma: FormaDaFerramenta = 'pincel'
  let alt = false
  let inicio: Point = { x: 0, y: 0 }
  let apertou: Point | null = null
  let arrastou = false
  let reta: readonly [Ponto, Ponto] | null = null
  const grid = (): number => useMapStore.getState().map.grid
  const gesto = criarGestoDaForma({ forma: () => doTraco(forma), tamanho: () => receita?.tamanho() ?? 1, perto: () => PERTO_PX / (dep.escala() * grid()) })

  const naMao = (tool: DrawingTool): { receita: ReceitaDaForma; forma: FormaDaFerramenta } | null => {
    const r = dep.receita(tool)
    const f = r?.forma() ?? null
    return r === null || f === null ? null : { receita: r, forma: f }
  }

  function onde(p: Point, teclas: Pick<Teclas, 'altKey'>): Ponto {
    const naGrade = receita?.encaixa === true && (forma === 'retangulo' || forma === 'circulo' || forma === 'poligono')
    const q = naGrade ? dep.applySnap(p, grid(), 'wall', teclas.altKey) : p
    return [q.x / grid(), q.y / grid()]
  }

  const areaDaReta = (): AreaDoTraco | null => (reta === null || receita === null ? null : { tipo: 'pincel', traco: reta, tamanho: receita.tamanho() })

  const ajeitada = (area: AreaDoTraco | null): AreaDoTraco | null => (area === null ? null : (receita?.ajeita?.(area, forma) ?? area))

  function desenhar(ponto: Point | null): void {
    if (receita === null) return
    const area = ajeitada(forma === 'linha' ? areaDaReta() : gesto.previa())
    riscarPreviaDaForma(dep.rascunho, { area, cantos: gesto.cantos(), tira: receita.tira?.(alt) === true }, grid(), 1 / dep.escala())
    const texto = forma === 'retangulo' || forma === 'circulo' ? tamanhoDaArea(area) : null
    if (ponto !== null) dep.dizer(texto, ponto)
  }

  /** `true` = havia gesto. Nada entra no mapa. */
  function cancelar(): boolean {
    const havia = receita !== null
    gesto.cancelar()
    receita = null
    reta = null
    apertou = null
    arrastou = false
    if (havia) {
      dep.rascunho.clear()
      dep.dizer(null, { x: 0, y: 0 })
    }
    return havia
  }

  function entregar(doGesto: AreaDoTraco | null): void {
    const [area, pronta, feito] = [ajeitada(doGesto), receita, { forma, alt, inicio }]
    // O rascunho sai antes: o que a receita põe no mapa pode trocar de ferramenta, e a troca limpa o resto.
    cancelar()
    if (area !== null) pronta?.fazer(area, feito)
  }

  function mover(pontos: readonly Point[], teclas: Teclas): void {
    if (receita === null) return
    for (const ponto of pontos) {
      if (apertou !== null && comprimento(ponto.x - apertou.x, ponto.y - apertou.y) * dep.escala() > CLIQUE_PX) arrastou = true
      const p = onde(ponto, teclas)
      if (reta !== null) reta = [reta[0], teclas.shiftKey ? emAnguloReto(reta[0], p) : p]
      else gesto.mover(p, teclas.shiftKey)
    }
    desenhar(pontos[pontos.length - 1] ?? null)
  }

  return {
    /** Esta ferramenta está com uma forma das novas na mão? */
    pega: (tool: DrawingTool): boolean => naMao(tool) !== null,
    /** O raio do pincel em px de mundo, para o anel em volta do ponteiro; `null` = esta forma não tem; `undefined` = o anel é o de sempre. */
    raio(tool: DrawingTool): number | null | undefined {
      const agora = naMao(tool)
      if (agora === null) return undefined
      return agora.forma === 'pincel' || agora.forma === 'linha' ? (agora.receita.tamanho() / 2) * grid() : null
    },
    /** `false` = não é daqui, e a ferramenta segue no gesto dela. */
    comecar(tool: DrawingTool, ponto: Point, teclas: Teclas): boolean {
      const agora = naMao(tool)
      if (agora === null) return false
      // O polígono aberto segue com a receita e o Alt do primeiro canto.
      if (gesto.quantosCantos() === 0) {
        receita = agora.receita
        forma = agora.forma
        alt = teclas.altKey
        inicio = ponto
      }
      apertou = ponto
      arrastou = false
      const p = onde(ponto, teclas)
      if (forma === 'linha') reta = [p, p]
      else gesto.comecar(p)
      desenhar(ponto)
      return true
    },
    mover,
    /** Sem botão: a linha do polígono aberto acompanha o ponteiro. */
    pairar(ponto: Point, teclas: Teclas): void {
      if (receita === null || gesto.quantosCantos() === 0) return
      gesto.pairar(onde(ponto, teclas))
      desenhar(ponto)
    },
    /** `null` = soltou fora do palco: o feito até ali vale. */
    soltar(ponto: Point | null, teclas: Teclas): void {
      if (receita === null) return
      if (ponto !== null) mover([ponto], teclas)
      const clique = !arrastou && forma !== 'poligono' ? apertou : null
      apertou = null
      if (clique !== null && receita.clicou !== undefined) {
        const { clicou } = receita
        cancelar()
        clicou(clique)
        return
      }
      const area = forma === 'linha' ? areaDaReta() : gesto.soltar()
      if (area === null && gesto.aberto()) desenhar(null)
      else entregar(area)
    },
    /** Quantos cantos tem o polígono aberto; 0 = não há polígono aberto. */
    quantosCantos: (): number => (receita === null ? 0 : gesto.quantosCantos()),
    /** Backspace e Ctrl+Z: o último canto sai. Sem canto nenhum, o gesto acaba. */
    tirarUltimo(): void {
      if (receita === null || gesto.quantosCantos() === 0) return
      gesto.tirarUltimo()
      if (gesto.quantosCantos() === 0) cancelar()
      else desenhar(null)
    },
    /** Enter e dois cliques. */
    fechar: (): void => entregar(gesto.fechar()),
    cancelar,
  }
}
