/**
 * O GESTO DA MANCHA PINTADA (01/01/2027). Com a seta, ou com o "Escolher" da ferramenta dela, o clique escolhe a mancha de cima e o clique de novo no
 * mesmo lugar passa para a de baixo. Só a já escolhida anda no arrasto: o laço continua começando em cima do chão pintado. O contorno e a prévia são
 * deste arquivo; o mapa só muda ao soltar.
 */
import { Container, Graphics } from 'pixi.js'
import { manchaDeAgora } from '../../regras/manchas/achar'
import { desenhoDaMancha } from '../../regras/manchas/contorno'
import { andarComAMancha, clicarNaMancha, dedoNaEscolhida, largarMancha, manchasDaFerramenta, useManchaEscolhida } from '../../stores/manchaEscolhida'
import { useMapStore } from '../../stores/mapStore'
import type { RegionPoint } from '../../types/map'
import { LATAO } from '../bairro/riscos'
import { criarBorrachaDoMato } from '../bordas/borrachaDoMato'
import { criarPontosDoTerreno } from './pontosDoTerreno'

/** A mão que treme não arrasta. */
const TREMOR_PX = 4
const TRACO_PX = 2.5
/** A prévia na mão: dá para ver o que está embaixo do lugar novo. */
const ALFA_DO_CORPO = 0.22

export interface GestoDasManchas {
  /** O contorno da escolhida e a prévia dela na mão, por cima do mapa. */
  readonly contorno: Container
  /** O aperto caiu na já escolhida? Então ela vai com a mão. */
  pegar: (p: RegionPoint) => boolean
  /** A borracha do mato está na mão, ou o aperto caiu num ponto da boca do abismo ou da linha do barranco? Então o gesto é dele. */
  pegarPonto: (p: RegionPoint, alt: boolean) => boolean
  /** O ponteiro solto: acende o ponto debaixo dele. */
  pairar: (p: RegionPoint) => void
  /** O cursor do ponto debaixo do ponteiro; `null` = nenhum. */
  cursorDoPonto: () => string | null
  /** O aperto do "Escolher" da ferramenta: pega a escolhida, ou espera o soltar para escolher outra. */
  apertar: (p: RegionPoint) => void
  mover: (p: RegionPoint) => void
  /** `null` = soltou fora do palco: fica onde estava. `true` = com a seta, foi um clique parado nela: quem decide é a ordem do clique. */
  soltar: (p: RegionPoint | null) => boolean
  cancelar: () => void
  largar: () => void
  destruir: () => void
}

export function criarGestoDasManchas(): GestoDasManchas {
  const contorno = new Container()
  contorno.label = 'contornoDaMancha'
  contorno.eventMode = 'none'
  const corpo = new Graphics()
  const linha = new Graphics()
  corpo.alpha = ALFA_DO_CORPO
  const pontos = criarPontosDoTerreno()
  const borracha = criarBorrachaDoMato()
  let cursorDoPonto: string | null = null
  contorno.addChild(corpo, linha, pontos.desenho, borracha.aro)
  let aperto: { readonly de: RegionPoint; readonly nela: boolean; andou: boolean } | null = null

  function desenhar(): void {
    corpo.clear()
    linha.clear()
    const { mancha } = useManchaEscolhida.getState()
    const { map, pisoAtivo, camera } = useMapStore.getState()
    const desenho = mancha === null ? null : desenhoDaMancha(map, pisoAtivo, mancha)
    if (desenho === null) return
    for (const traco of desenho.linhas) {
      const [primeiro, ...resto] = traco
      if (primeiro === undefined) continue
      linha.moveTo(primeiro.x, primeiro.y)
      for (const p of resto) linha.lineTo(p.x, p.y)
    }
    linha.stroke({ width: TRACO_PX / camera.scale, color: LATAO, cap: 'round', join: 'round' })
    for (const parte of desenho.corpo) {
      if (parte.tipo === 'faixa') corpo.rect(parte.x, parte.y, parte.w, parte.h).fill({ color: LATAO })
      else if (parte.tipo === 'area') corpo.poly(parte.pontos.flatMap(({ x, y }) => [x, y])).fill({ color: LATAO })
      else if (parte.pontos.length === 1) corpo.circle(parte.pontos[0].x, parte.pontos[0].y, parte.raio).fill({ color: LATAO })
      else {
        parte.pontos.forEach(({ x, y }, i) => (i === 0 ? corpo.moveTo(x, y) : corpo.lineTo(x, y)))
        corpo.stroke({ width: parte.raio * 2, color: LATAO, cap: 'round', join: 'round' })
      }
    }
  }

  /** No arrasto só o contorno anda: nada se refaz a cada passo do mouse. */
  function porNoLugar(): void {
    const { andou } = useManchaEscolhida.getState()
    contorno.position.set(andou?.x ?? 0, andou?.y ?? 0)
    corpo.visible = andou !== null
  }

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    if (s.activeTool !== antes.activeTool && useManchaEscolhida.getState().escolhendo) useManchaEscolhida.setState({ escolhendo: false })
    const { mancha } = useManchaEscolhida.getState()
    if (mancha === null) return
    const outroLugar = s.map.id !== antes.map.id || s.pisoAtivo !== antes.pisoAtivo || !(manchasDaFerramenta(s.activeTool)?.includes(mancha.onde) ?? false)
    const outraEscolha = (s.selection !== antes.selection && s.selection.length > 0) || (s.selectedPinId !== antes.selectedPinId && s.selectedPinId !== null)
    if (outroLugar || outraEscolha) {
      largarMancha()
      return
    }
    const mexeu = s.map.texturas !== antes.map.texturas || s.map.neblinaPintada !== antes.map.neblinaPintada || s.map.ambientePintado !== antes.map.ambientePintado || s.map.gas !== antes.map.gas || s.map.penhascos !== antes.map.penhascos || s.map.abismoPintado !== antes.map.abismoPintado || s.map.barranco !== antes.map.barranco
    if (mexeu) {
      const agora = manchaDeAgora(s.map, s.pisoAtivo, mancha)
      // Trocada de lista ou de gás no mesmo passo, a escolha nova chega logo depois: só o que sumiu de vez se larga, no quadro seguinte.
      if (agora === null) queueMicrotask(conferir)
      else if (agora !== mancha) useManchaEscolhida.setState({ mancha: agora })
    }
    if (mexeu || s.camera.scale !== antes.camera.scale || s.map.regions !== antes.map.regions || s.map.drawings !== antes.map.drawings) desenhar()
  })
  /** Um Ctrl+Z ou a borracha pode ter levado a escolhida. */
  function conferir(): void {
    const { mancha } = useManchaEscolhida.getState()
    const { map, pisoAtivo } = useMapStore.getState()
    if (mancha !== null && manchaDeAgora(map, pisoAtivo, mancha) === null) largarMancha()
  }
  const pararDeOuvirAEscolhida = useManchaEscolhida.subscribe((s, antes) => {
    if (s.mancha !== antes.mancha) desenhar()
    if (s.andou !== antes.andou) porNoLugar()
  })
  porNoLugar()

  return {
    contorno,
    pegar(p) {
      aperto = dedoNaEscolhida(p) ? { de: { x: p.x, y: p.y }, nela: true, andou: false } : null
      return aperto !== null
    },
    pegarPonto(p, alt) {
      aperto = null
      return borracha.pegar(p) || pontos.pegar(p, alt)
    },
    pairar(p) {
      borracha.pairar(p)
      cursorDoPonto = borracha.naMao() ? 'crosshair' : pontos.passar(p)
    },
    cursorDoPonto: () => (pontos.emGesto() ? 'grabbing' : cursorDoPonto),
    apertar(p) {
      aperto = { de: { x: p.x, y: p.y }, nela: dedoNaEscolhida(p), andou: false }
    },
    mover(p) {
      borracha.mover(p)
      if (pontos.emGesto()) pontos.mover(p)
      if (aperto === null) return
      const [x, y] = [p.x - aperto.de.x, p.y - aperto.de.y]
      if (!aperto.andou && Math.hypot(x, y) < TREMOR_PX / useMapStore.getState().camera.scale) return
      aperto.andou = true
      if (aperto.nela) useManchaEscolhida.setState({ andou: { x, y } })
    },
    soltar(p) {
      borracha.soltar()
      if (pontos.emGesto()) {
        if (p === null) pontos.cancelar()
        else pontos.soltar()
      }
      const solto = aperto
      aperto = null
      if (solto === null) return false
      if (solto.andou && solto.nela && p !== null) andarComAMancha(p.x - solto.de.x, p.y - solto.de.y)
      else if (solto.andou || p === null) useManchaEscolhida.setState({ andou: null })
      else if (useMapStore.getState().activeTool === 'select') return true
      else clicarNaMancha(solto.de)
      return false
    },
    cancelar() {
      borracha.soltar()
      pontos.cancelar()
      if (aperto === null) return
      aperto = null
      useManchaEscolhida.setState({ andou: null })
    },
    largar: largarMancha,
    destruir() {
      pararDeOuvirOMapa()
      pararDeOuvirAEscolhida()
      pontos.destruir()
      borracha.destruir()
      largarMancha()
      contorno.destroy({ children: true })
    },
  }
}
