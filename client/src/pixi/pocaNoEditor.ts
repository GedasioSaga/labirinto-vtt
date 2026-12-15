import { Container, Graphics } from 'pixi.js'
import type { RegionPoint } from '../types/map'
import type { Poca } from '../types/mapa/pocas'
import { limitarRaioDaPoca, pocaEm, raioEmPx } from '../regras/pocas'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDaPoca } from '../stores/ferramentaDaPoca'
import { BORDA_MAXIMA_DA_POCA, desenharPocas } from './pocasDoMapa'

/**
 * A FERRAMENTA POÇA no editor (`types/mapa/pocas.ts`), fora da água do rio
 * (ordem do conselho): o clique no chão põe uma poça com o raio do painel, o
 * arrasto a partir do chão abre o raio; o clique numa poça a escolhe para o
 * painel, arrastar o miolo a move e arrastar a beira muda o raio; Alt+clique
 * apaga. Cada gesto é um passo do desfazer, dado só ao soltar: durante o
 * arrasto só o rascunho muda (a lista inteira não repinta a cada quadro).
 *
 * A camada (`camada`) tem o corpo de todas as poças do piso em edição e o anel
 * da escolhida; ela se repinta sozinha quando a lista, o piso, a escolha ou a
 * ferramenta mudam.
 */

/** Abaixo disto (px de tela no mundo), o gesto é clique, não arrasto. */
const CLIQUE_PX = 5
/** O miolo que move; da fração para fora, o arrasto muda o raio. */
const MIOLO = 0.65
const COR_DO_ANEL = 0xf3efe2
const COR_DA_SOMBRA_DO_ANEL = 0x2b2620
/**
 * O anel da escolhida, rente à borda máxima da poça: a largura do traço é uma
 * fração da casa, com piso em px do mundo; a sombra, a alça da beira e o
 * contorno da alça são múltiplos dessa largura.
 */
const ANEL = {
  larguraPorCasa: 0.035,
  larguraMinima: 1.5,
  alfa: 0.95,
  sombra: 2.2,
  alfaDaSombra: 0.35,
  alca: 2.4,
  contornoDaAlca: 0.8,
  alfaDoContornoDaAlca: 0.6,
} as const

type Modo = { tipo: 'nada' } | { tipo: 'nova'; centro: RegionPoint } | { tipo: 'mover'; poca: Poca; pega: RegionPoint } | { tipo: 'raio'; poca: Poca }

export interface PocasNoEditor {
  /** O contêiner da faixa `pocasDoMapa` (`lib/camadas/ordem.ts`). */
  camada: Container
  comecar: (p: RegionPoint, altKey: boolean) => void
  mover: (p: RegionPoint) => void
  /** `null` = soltou fora do palco: o gesto não vira passo. */
  soltar: (p: RegionPoint | null) => void
  cancelar: () => void
  emGesto: () => boolean
  /** Delete com a ferramenta Poça: apaga a escolhida. `false` = não havia o que apagar (o Delete segue para o resto). */
  apagarEscolhida: () => boolean
  destruir: () => void
}

export function criarPocasNoEditor(dep: { rascunho: Graphics; avisar: (texto: string) => void; aoMudar?: (quantas: number) => void }): PocasNoEditor {
  const camada = new Container()
  camada.label = 'pocasDoMapa'
  camada.eventMode = 'none'
  const corpo = new Graphics()
  const anel = new Graphics()
  camada.addChild(corpo, anel)
  let modo: Modo = { tipo: 'nada' }
  let ultimo: RegionPoint | null = null

  const doPiso = (): Poca[] => {
    const { map, pisoAtivo } = useMapStore.getState()
    return (map.pocas ?? []).filter((p) => (p.piso ?? 0) === pisoAtivo)
  }

  function repintarCorpo(): void {
    const pocas = doPiso()
    const fora = modo.tipo === 'mover' || modo.tipo === 'raio' ? modo.poca.id : null
    desenharPocas(corpo, fora === null ? pocas : pocas.filter((p) => p.id !== fora), { grid: useMapStore.getState().map.grid, esmaecerSecretas: true })
    dep.aoMudar?.(pocas.length)
  }

  function repintarAnel(): void {
    anel.clear()
    const { activeTool, map } = useMapStore.getState()
    const id = useFerramentaDaPoca.getState().escolhida
    if (activeTool !== 'poca' || id === null || modo.tipo !== 'nada') return
    const poca = doPiso().find((p) => p.id === id)
    if (poca === undefined) return
    const r = raioEmPx(poca, map.grid) * BORDA_MAXIMA_DA_POCA
    const largura = Math.max(ANEL.larguraMinima, map.grid * ANEL.larguraPorCasa)
    anel.circle(poca.x, poca.y, r).stroke({ width: largura * ANEL.sombra, color: COR_DA_SOMBRA_DO_ANEL, alpha: ANEL.alfaDaSombra })
    anel.circle(poca.x, poca.y, r).stroke({ width: largura, color: COR_DO_ANEL, alpha: ANEL.alfa })
    // A alça da beira: arrastar daqui (ou de qualquer ponto da beira) muda o raio.
    anel.circle(poca.x + r, poca.y, largura * ANEL.alca).fill({ color: COR_DO_ANEL }).stroke({ width: largura * ANEL.contornoDaAlca, color: COR_DA_SOMBRA_DO_ANEL, alpha: ANEL.alfaDoContornoDaAlca })
  }

  function rascunhar(poca: Pick<Poca, 'x' | 'y' | 'raio' | 'liquido'>): void {
    desenharPocas(dep.rascunho, [{ id: 'rascunho', ...poca }], { grid: useMapStore.getState().map.grid })
  }

  /** A poça do gesto no ponto `p` (o centro e o raio que soltar agora daria). */
  function rascunhoEm(p: RegionPoint): Pick<Poca, 'x' | 'y' | 'raio' | 'liquido'> | null {
    const grid = useMapStore.getState().map.grid
    if (modo.tipo === 'nova') {
      const arrasto = Math.hypot(p.x - modo.centro.x, p.y - modo.centro.y)
      const raio = arrasto < CLIQUE_PX ? useFerramentaDaPoca.getState().raio : limitarRaioDaPoca(arrasto / grid)
      return { x: modo.centro.x, y: modo.centro.y, raio, liquido: useFerramentaDaPoca.getState().liquido }
    }
    if (modo.tipo === 'mover') return { ...modo.poca, x: modo.poca.x + p.x - modo.pega.x, y: modo.poca.y + p.y - modo.pega.y }
    if (modo.tipo === 'raio') return { ...modo.poca, raio: limitarRaioDaPoca(Math.hypot(p.x - modo.poca.x, p.y - modo.poca.y) / grid) }
    return null
  }

  function encerrar(): void {
    modo = { tipo: 'nada' }
    ultimo = null
    dep.rascunho.clear()
    repintarCorpo()
    repintarAnel()
  }

  const soltarAssinatura = useMapStore.subscribe((estado, antes) => {
    if (estado.map.pocas !== antes.map.pocas || estado.pisoAtivo !== antes.pisoAtivo || estado.map.grid !== antes.map.grid) repintarCorpo()
    if (estado.map.pocas !== antes.map.pocas || estado.pisoAtivo !== antes.pisoAtivo || estado.activeTool !== antes.activeTool) repintarAnel()
  })
  const soltarEscolha = useFerramentaDaPoca.subscribe((estado, antes) => {
    if (estado.escolhida !== antes.escolhida) repintarAnel()
  })
  repintarCorpo()

  return {
    camada,
    comecar(p, altKey) {
      const { map, pisoAtivo, apagarPoca } = useMapStore.getState()
      const tocada = pocaEm(map.pocas, p, map.grid, pisoAtivo)
      const ferramenta = useFerramentaDaPoca.getState()
      if (tocada !== null && altKey) {
        apagarPoca(tocada.id)
        if (ferramenta.escolhida === tocada.id) ferramenta.escolher(null)
        return
      }
      ultimo = p
      if (tocada === null) {
        modo = { tipo: 'nova', centro: { x: p.x, y: p.y } }
      } else {
        ferramenta.escolher(tocada.id)
        const naBeira = Math.hypot(p.x - tocada.x, p.y - tocada.y) > raioEmPx(tocada, map.grid) * MIOLO
        modo = naBeira ? { tipo: 'raio', poca: tocada } : { tipo: 'mover', poca: tocada, pega: { x: p.x, y: p.y } }
        repintarCorpo()
      }
      repintarAnel()
      const rascunho = rascunhoEm(p)
      if (rascunho !== null) rascunhar(rascunho)
    },
    mover(p) {
      if (modo.tipo === 'nada') return
      ultimo = p
      const rascunho = rascunhoEm(p)
      if (rascunho !== null) rascunhar(rascunho)
    },
    soltar(p) {
      const fim = p ?? ultimo
      const feito = modo
      if (p === null || fim === null || feito.tipo === 'nada') {
        encerrar()
        return
      }
      const rascunho = rascunhoEm(fim)
      encerrar()
      if (rascunho === null) return
      const acoes = useMapStore.getState()
      if (feito.tipo === 'nova') {
        const id = acoes.porPoca(rascunho)
        if (id === null) dep.avisar('O mapa já tem poças demais: apague alguma antes de pôr outra.')
        else useFerramentaDaPoca.getState().escolher(id)
        return
      }
      const andou = feito.tipo === 'mover' ? Math.hypot(rascunho.x - feito.poca.x, rascunho.y - feito.poca.y) >= CLIQUE_PX : rascunho.raio !== feito.poca.raio
      if (!andou) return
      acoes.mudarPoca(feito.poca.id, feito.tipo === 'mover' ? { x: rascunho.x, y: rascunho.y } : { raio: rascunho.raio })
    },
    cancelar() {
      if (modo.tipo !== 'nada') encerrar()
    },
    emGesto: () => modo.tipo !== 'nada',
    apagarEscolhida() {
      const ferramenta = useFerramentaDaPoca.getState()
      const id = ferramenta.escolhida
      if (id === null || modo.tipo !== 'nada') return false
      ferramenta.escolher(null)
      if (!doPiso().some((p) => p.id === id)) return false
      useMapStore.getState().apagarPoca(id)
      return true
    },
    destruir() {
      soltarAssinatura()
      soltarEscolha()
      camada.destroy({ children: true })
    },
  }
}
