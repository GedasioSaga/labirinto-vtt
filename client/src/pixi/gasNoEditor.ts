import type { Graphics, Renderer, Ticker } from 'pixi.js'
import type { Prop, RegionPoint } from '../types/map'
import type { GasDaCena } from '../types/mapa/gas'
import { casasDoPincel, quantasCasas, type Casa } from '../regras/gas'
import { casasQueSairam, ehRalo, gasSugado, pedacosDoPuxao } from '../regras/ralo'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDoGas } from '../stores/ferramentaDoGas'
import { criarPerigosDasSalas, malhasDoGas, type PedidoDoPuxao } from './gasDoPerigo'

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
/**
 * O GÁS SUGADO com a ferramenta Gás aberta: as casas que os ralos escondem aparecem a este tanto do alfa do gás,
 * embaixo dele, para o mestre ver o que está sugado e conseguir apagar. Com a ferramenta fechada, só o gás que vale.
 */
const ALFA_DO_SUGADO = 0.25

/** O que foi desenhado por último: o gás que vale (pela referência), o pintado de onde ele saiu, o piso, a grade. */
interface Pintado {
  gas: GasDaCena | undefined
  fonte: GasDaCena | undefined
  piso: number
  grid: number
  /** A ferramenta Gás estava aberta (o sugado aparece). */
  ferramenta: boolean
}

/** Os ralos do andar, pelo centro: o ponto do puxão de cada casa que sai ou volta. */
function ralosDoAndar(props: readonly Prop[], piso: number): { x: number; y: number }[] {
  return props.filter((p) => ehRalo(p) && (p.piso ?? 0) === piso).map((p) => ({ x: p.x, y: p.y }))
}

/**
 * O puxão de quando SÓ os ralos mudaram: as casas que saíram afunilam para o ralo mais perto delas e as que
 * voltaram crescem dele. `voltou` = as casas que o gás de baixo só desenha quando o puxão acaba.
 */
function puxaoDosRalos(antes: GasDaCena | undefined, depois: GasDaCena | undefined, props: readonly Prop[], piso: number, aoAcabar: () => void): { pedido: PedidoDoPuxao; voltou: GasDaCena | undefined } | undefined {
  const ralos = ralosDoAndar(props, piso)
  const saiu = casasQueSairam(antes, depois, piso)
  const voltou = casasQueSairam(depois, antes, piso)
  const partes = [
    ...pedacosDoPuxao(saiu, piso, ralos).map((p) => ({ sentido: 'saida' as const, ponto: p.ponto, malhas: malhasDoGas(p.casas, piso) })),
    ...pedacosDoPuxao(voltou, piso, ralos).map((p) => ({ sentido: 'volta' as const, ponto: p.ponto, malhas: malhasDoGas(p.casas, piso) })),
  ]
  return partes.length === 0 ? undefined : { pedido: { partes, aoAcabar }, voltou }
}

export interface GasNoEditor {
  /** O contêiner da faixa `gasPintadoDoMapa` (`lib/camadas/ordem.ts`). */
  camada: ReturnType<typeof criarPerigosDasSalas>['camada']
  /** O gás sugado (só com a ferramenta Gás aberta), filho da `camada`: a imagem exportada o esconde. */
  camadaDoSugado: ReturnType<typeof criarPerigosDasSalas>['camada']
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
  const dependencias = { renderer: dep.renderer, ticker: dep.ticker, pedir: dep.pedir, reducedMotion: dep.reducedMotion }
  const perigos = criarPerigosDasSalas(dependencias)
  perigos.camada.label = 'gasPintadoDoMapa'
  // O sugado fica embaixo do gás que vale, na mesma faixa (o alfa do gás no editor vale para os dois).
  const sugado = criarPerigosDasSalas(dependencias)
  sugado.camada.label = 'gasSugadoNoEditor'
  sugado.camada.alpha = ALFA_DO_SUGADO
  perigos.camada.addChildAt(sugado.camada, 0)
  let pincelada: { apagar: boolean; casas: Map<string, Casa>; ultimo: RegionPoint } | null = null

  let pintado: Pintado | null = null
  /** As casas que voltaram e ainda crescem do ralo: o gás de baixo só as desenha quando o puxão acaba. */
  let segurando: GasDaCena | undefined

  function desenharOGas(gas: GasDaCena | undefined, piso: number, grid: number, puxao?: PedidoDoPuxao): void {
    perigos.desenhar({ areas: [], malhas: malhasDoGas(gas, piso), grid, animar: true, ...(puxao === undefined ? {} : { puxao }) })
  }

  function desenharOSugado(p: Pintado): void {
    const casas = p.ferramenta && p.fonte !== p.gas ? casasQueSairam(p.fonte, p.gas, p.piso) : undefined
    sugado.desenhar({ areas: [], malhas: malhasDoGas(casas, p.piso), grid: p.grid, animar: true })
  }

  /** O puxão acabou sozinho: as casas que voltavam entram no gás de baixo. */
  function puxaoAcabou(): void {
    if (pintado === null || segurando === undefined) return
    segurando = undefined
    desenharOGas(pintado.gas, pintado.piso, pintado.grid)
  }

  function repintar(): void {
    const { map, pisoAtivo, activeTool } = useMapStore.getState()
    // O RALO QUE SUGA (21/12/2026, `regras/ralo.ts`): desenha e conta só o gás que vale. A conta devolve o mesmo
    // objeto enquanto o gás e os ralos que sugam não mudam: arrastar outra peça não repinta.
    const gas = gasSugado(map.gas, map.props, map.regions)
    const ferramenta = activeTool === 'gas'
    if (pintado !== null && pintado.gas === gas && pintado.piso === pisoAtivo && pintado.grid === map.grid) {
      if (pintado.ferramenta === ferramenta) return
      pintado = { ...pintado, ferramenta }
      desenharOSugado(pintado)
      return
    }
    const antes = pintado
    pintado = { gas, fonte: map.gas, piso: pisoAtivo, grid: map.grid, ferramenta }
    // O PUXÃO (R5, `puxaoDoGas.ts`): só quando a troca veio dos ralos (o gás pintado, o andar e a grade são os
    // mesmos). A pincelada do mestre, o Ctrl+Z dela e a troca de andar ou de cena não andam: o puxão de antes para.
    const soOsRalos = antes !== null && antes.fonte === map.gas && antes.piso === pisoAtivo && antes.grid === map.grid
    const puxao = soOsRalos ? puxaoDosRalos(antes.gas, gas, map.props, pisoAtivo, puxaoAcabou) : undefined
    if (puxao === undefined) perigos.pararOPuxao()
    segurando = puxao?.voltou
    desenharOGas(segurando === undefined ? gas : casasQueSairam(gas, segurando, pisoAtivo), pisoAtivo, map.grid, puxao?.pedido)
    // Sem shader o puxão não começa: as casas que voltavam entram já.
    if (segurando !== undefined && !perigos.puxando()) puxaoAcabou()
    desenharOSugado(pintado)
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
    if (mudou || estado.pisoAtivo !== antes.pisoAtivo || estado.map.grid !== antes.map.grid || estado.activeTool !== antes.activeTool) repintar()
  })
  repintar()

  return {
    camada: perigos.camada,
    camadaDoSugado: sugado.camada,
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
      // O sugado é filho da camada do gás: sai antes dela.
      sugado.destruir()
      perigos.destruir()
    },
  }
}
