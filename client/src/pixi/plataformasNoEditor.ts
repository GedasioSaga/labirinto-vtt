import { Container, Graphics } from 'pixi.js'
import type { Plataforma, PlataformaVista } from '../types/mapa/plataformas'
import { vistaNoPiso } from '../regras/plataforma'
import { useMapStore } from '../stores/mapStore'
import { criarDesenhoDasPlataformas } from './plataformasDoMapa'

/**
 * AS PLATAFORMAS NO EDITOR DO MESTRE (mecânica 3b, `types/mapa/plataformas.ts`): a camada da faixa
 * `plataformasDoMapa` (`lib/camadas/ordem.ts`, Chão). Mostra o piso em edição como a jogadora o veria
 * (`vistaNoPiso`): a plataforma parada ali, o vão dela quando está noutra parada e a viagem andando. A "Oculta para
 * jogadores" fica esmaecida. Repinta sozinha quando a lista, o piso ou a grade mudam; a viagem anima pelo relógio
 * do desenho (`plataformasDoMapa.ts`). O painel é o bloco "Plataforma" da Sala (`PlataformaDaSalaControls.tsx`).
 *
 * Sem destruir à mão: quando a pilha do editor destrói o contêiner, a assinatura e o relógio param junto.
 */
export function criarPlataformasNoEditor(dep: { el: HTMLElement; animar: () => boolean }): { camada: Container } {
  const camada = new Container()
  camada.label = 'plataformasDoMapa'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  const corpo = new Graphics()
  camada.addChild(corpo)
  const desenho = criarDesenhoDasPlataformas(corpo, (quantas, andando) => {
    dep.el.dataset.plataformas = String(quantas)
    dep.el.dataset.plataformaAndando = andando ? '1' : '0'
  })

  const repintar = (plataformas: readonly Plataforma[] | undefined, piso: number, grid: number): void => {
    const agora = Date.now()
    const vistas: PlataformaVista[] = []
    const esmaecidas = new Set<string>()
    for (const p of plataformas ?? []) {
      const vista = vistaNoPiso(p, piso, agora, p.id)
      if (vista === null) continue
      vistas.push(vista)
      if (p.secret === true) esmaecidas.add(p.id)
    }
    dep.el.dataset.plataformaEstados = vistas.map((v) => v.estado).join(',')
    desenho.mostrar(vistas, grid, { animar: dep.animar(), esmaecidas })
  }

  const inicial = useMapStore.getState()
  repintar(inicial.map.plataformas, inicial.pisoAtivo, inicial.map.grid)
  const parar = useMapStore.subscribe(
    (s) => [s.map.plataformas, s.pisoAtivo, s.map.grid] as const,
    ([plataformas, piso, grid]) => repintar(plataformas, piso, grid),
    { equalityFn: (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] },
  )
  camada.on('destroyed', () => {
    parar()
    desenho.destruir()
  })
  return { camada }
}
