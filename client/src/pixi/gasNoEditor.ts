import type { Graphics, Renderer, Ticker } from 'pixi.js'
import type { RegionPoint } from '../types/map'
import type { GasDaCena } from '../types/mapa/gas'
import { casasDoPincel, quantasCasas, type Casa } from '../regras/gas'
import { gasSugado } from '../regras/ralo'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDoGas } from '../stores/ferramentaDoGas'
import { criarPerigosDasSalas, malhasDoGas } from './gasDoPerigo'

/**
 * A FERRAMENTA GÁS no editor (Perigo › Gás, `types/mapa/gas.ts`): o pincel
 * pinta casas de gás da cor do painel; a borracha (o modo Apagar do painel, Alt
 * ou o botão direito) tira o gás de qualquer cor. Uma pincelada inteira é UM
 * passo do desfazer, dado ao soltar: durante o arrasto só o rascunho muda (a
 * camada do gás não repinta a cada quadro).
 *
 * A camada (`camada`) é o gás do piso em edição, com o mesmo desenho do gás da
 * zona de perigo (`gasDoPerigo.ts`); ela se repinta sozinha quando o gás, o piso
 * ou a grade mudam.
 */

/** O rascunho da pincelada: a cor do pincel, ou o vermelho apagado da borracha. */
const RASCUNHO = { alfaDoPincel: 0.45, corDaBorracha: 0x8a2f2f, alfaDaBorracha: 0.35 } as const
/** Arrasto rápido: um carimbo do pincel a cada meia casa do caminho, para não pular casa. */
const PASSO_EM_CASAS = 0.5

export interface GasNoEditor {
  /** O contêiner da faixa `gasPintadoDoMapa` (`lib/camadas/ordem.ts`). */
  camada: ReturnType<typeof criarPerigosDasSalas>['camada']
  /** `apagar`: Alt ou o botão direito nesta pincelada. */
  comecar: (p: RegionPoint, apagar: boolean) => void
  mover: (p: RegionPoint) => void
  /** `null` = soltou fora do palco: a pincelada até ali vale. */
  soltar: (p: RegionPoint | null) => void
  cancelar: () => void
  emGesto: () => boolean
  destruir: () => void
}

export interface DependenciasDoGasNoEditor {
  renderer: Renderer
  ticker: Pick<Ticker, 'add' | 'remove'>
  pedir: () => void
  reducedMotion: () => boolean
  rascunho: Graphics
  /** Quantas casas de gás o piso em edição tem (a conferência lê no `data-gas` do canvas). */
  aoMudar?: (casas: number) => void
}

export function criarGasNoEditor(dep: DependenciasDoGasNoEditor): GasNoEditor {
  const perigos = criarPerigosDasSalas({ renderer: dep.renderer, ticker: dep.ticker, pedir: dep.pedir, reducedMotion: dep.reducedMotion })
  perigos.camada.label = 'gasPintadoDoMapa'
  let pincelada: { apagar: boolean; casas: Map<string, Casa>; ultimo: RegionPoint } | null = null

  /** O que foi desenhado por último: o gás que vale (pela referência), o piso e a grade. */
  let pintado: { gas: GasDaCena | undefined; piso: number; grid: number } | null = null

  function repintar(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    // O RALO QUE SUGA (21/12/2026, `regras/ralo.ts`): desenha e conta só o gás que vale. A conta devolve o mesmo
    // objeto enquanto o gás e os ralos que sugam não mudam: arrastar outra peça não repinta.
    const gas = gasSugado(map.gas, map.props, map.regions)
    if (pintado !== null && pintado.gas === gas && pintado.piso === pisoAtivo && pintado.grid === map.grid) return
    pintado = { gas, piso: pisoAtivo, grid: map.grid }
    perigos.desenhar({ areas: [], malhas: malhasDoGas(gas, pisoAtivo), grid: map.grid, animar: true })
    dep.aoMudar?.(gas === undefined ? 0 : gas.gases.reduce((n, g) => n + quantasCasas(gas, g, pisoAtivo), 0))
  }

  function casaDoGas(): number {
    const { map } = useMapStore.getState()
    return map.gas?.casa ?? map.grid
  }

  function rascunhar(): void {
    dep.rascunho.clear()
    if (pincelada === null) return
    const lado = casaDoGas()
    const cor = pincelada.apagar ? RASCUNHO.corDaBorracha : useFerramentaDoGas.getState().cor
    const alfa = pincelada.apagar ? RASCUNHO.alfaDaBorracha : RASCUNHO.alfaDoPincel
    for (const [x, y] of pincelada.casas.values()) dep.rascunho.rect(x * lado, y * lado, lado, lado)
    if (pincelada.casas.size > 0) dep.rascunho.fill({ color: cor, alpha: alfa })
  }

  /** Carimba o pincel de `de` até `ate`, a cada meia casa: só o conjunto da pincelada muda. */
  function carimbar(de: RegionPoint, ate: RegionPoint): void {
    if (pincelada === null) return
    const lado = casaDoGas()
    const { tamanho } = useFerramentaDoGas.getState()
    const passos = Math.max(1, Math.ceil(Math.hypot(ate.x - de.x, ate.y - de.y) / (lado * PASSO_EM_CASAS)))
    for (let i = 1; i <= passos; i += 1) {
      const t = i / passos
      for (const casa of casasDoPincel({ x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t }, tamanho, lado)) pincelada.casas.set(`${casa[0]},${casa[1]}`, casa)
    }
  }

  function encerrar(): void {
    pincelada = null
    dep.rascunho.clear()
  }

  const soltarAssinatura = useMapStore.subscribe((estado, antes) => {
    const mudou = estado.map.gas !== antes.map.gas || estado.map.props !== antes.map.props || estado.map.regions !== antes.map.regions
    if (mudou || estado.pisoAtivo !== antes.pisoAtivo || estado.map.grid !== antes.map.grid) repintar()
  })
  repintar()

  return {
    camada: perigos.camada,
    comecar(p, apagar) {
      pincelada = { apagar: apagar || useFerramentaDoGas.getState().modo === 'borracha', casas: new Map(), ultimo: p }
      carimbar(p, p)
      rascunhar()
    },
    mover(p) {
      if (pincelada === null) return
      carimbar(pincelada.ultimo, p)
      pincelada.ultimo = p
      rascunhar()
    },
    soltar(p) {
      if (pincelada === null) return
      if (p !== null) carimbar(pincelada.ultimo, p)
      const feita = pincelada
      encerrar()
      useMapStore.getState().pintarGas({ casas: [...feita.casas.values()], modo: feita.apagar ? 'borracha' : 'pincel', cor: useFerramentaDoGas.getState().cor })
    },
    cancelar() {
      if (pincelada !== null) encerrar()
    },
    emGesto: () => pincelada !== null,
    destruir() {
      soltarAssinatura()
      perigos.destruir()
    },
  }
}
