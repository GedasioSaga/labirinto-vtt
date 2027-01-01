/**
 * O GESTO DA PLANTA E DA PEDRA SOLTAS (01/01/2027). Com a seta, o aperto já a escolhe e o arrasto a leva. Com o Relevo ou a Caverna na mão, o clique a
 * escolhe (`clicar`) e só a escolhida anda no arrasto: a montanha e o salão debaixo dela continuam se pegando como antes, e um segundo clique na
 * mesma planta passa para eles. O mapa só muda ao soltar.
 */
import { Graphics } from 'pixi.js'
import { EMPTY_SELECTION } from '../../lib/selectionModel'
import type { MapData, RegionPoint } from '../../types/map'
import { CORPO, carimboDaPlantaEm, comoCarimbo } from '../../regras/soltas/noMapa'
import { FERRAMENTAS_DA_SOLTA, andarComASolta, escolherCarimbo, escolherNatural, fantasmaDaSolta, largarSolta, meioDaSolta, soltaNaMao, useSoltaEscolhida } from '../../stores/soltaEscolhida'
import { useMapStore } from '../../stores/mapStore'
import { LATAO } from '../bairro/riscos'
import type { CoisaNoPonto } from '../canvas/ponteiro/descerNaOrdem'
import { terrenoTravado } from '../caverna/pincelada'
import type { CarimbosRenderer } from '../drawCarimbos'
import type { Naturais } from './naturais'

/** A mão que treme não arrasta. */
const TREMOR_PX = 4
const TRACO_PX = 2.5
const FOLGA_PX = 4
const NINGUEM: ReadonlySet<string> = new Set()

export interface GestoDasSoltas {
  /** O contorno da escolhida, por cima do mapa. */
  readonly contorno: Graphics
  /** O aperto pegou uma planta? `direto`: a seta pega qualquer uma; as ferramentas, só a já escolhida. */
  pegar: (p: RegionPoint, direto: boolean) => boolean
  /** O dedo está na planta da conta que já está escolhida? A que já é do mestre é peça comum. */
  dedoNaNatural: (p: RegionPoint) => boolean
  /** O que a seta pega neste ponto (`canvas/ponteiro/ordemDoClique.ts`). */
  noPonto: (p: RegionPoint) => readonly CoisaNoPonto[]
  /** O clique do Relevo e da Caverna. `true` = escolheu a planta debaixo dele. */
  clicar: (p: RegionPoint) => boolean
  mover: (p: RegionPoint) => void
  /** `null` = soltou fora do palco: fica onde estava. `true` = foi um clique na que já estava escolhida: ela solta, e o clique é de quem está embaixo. */
  soltar: (p: RegionPoint | null) => boolean
  cancelar: () => void
  largar: () => void
  destruir: () => void
}

export function criarGestoDasSoltas({ naturais, carimbos }: { readonly naturais: Naturais; readonly carimbos: Pick<CarimbosRenderer, 'mostrarPrevia' | 'limparPrevia' | 'aquecer'> }): GestoDasSoltas {
  const contorno = new Graphics()
  contorno.eventMode = 'none'
  let aperto: { readonly de: RegionPoint; readonly direto: boolean; andou: boolean } | null = null
  let comFantasma = false

  const noDedo = (p: RegionPoint) => {
    const { map, pisoAtivo } = useMapStore.getState()
    return carimboDaPlantaEm(map, pisoAtivo, p.x, p.y) ?? naturais.em(map, pisoAtivo, p)
  }
  /** O dedo está na que já está escolhida? */
  function naEscolhida(p: RegionPoint): boolean {
    const qual = soltaNaMao()
    if (qual === null) return false
    const meio = meioDaSolta(qual)
    const raio = 'marca' in qual ? qual.raio * qual.grade : qual.tamanho * CORPO
    return Math.hypot(p.x - meio.x, p.y - meio.y) <= raio
  }

  function desenhar(): void {
    contorno.clear()
    const { map, activeTool, camera } = useMapStore.getState()
    const { natural, andou } = useSoltaEscolhida.getState()
    const qual = FERRAMENTAS_DA_SOLTA.has(activeTool) ? soltaNaMao() : null
    const fantasma = qual === null ? null : fantasmaDaSolta()
    if (fantasma !== null) carimbos.mostrarPrevia([fantasma], qual !== null && !('marca' in qual) ? new Set([qual.id]) : NINGUEM, map.carimbosImportados)
    else if (comFantasma) carimbos.limparPrevia()
    comFantasma = fantasma !== null
    // Com a seta, o carimbo escolhido já tem a caixa e as alças dele.
    if (qual === null || (natural === null && activeTool === 'select' && andou === null)) return
    const meio = meioDaSolta(qual)
    const raio = ('marca' in qual ? qual.raio * qual.grade : qual.tamanho * CORPO) + FOLGA_PX / camera.scale
    contorno.circle(meio.x + (andou?.x ?? 0), meio.y + (andou?.y ?? 0), raio).stroke({ width: TRACO_PX / camera.scale, color: LATAO })
  }

  /** A natural ainda está no mapa? Um Refazer, uma régua ou um Ctrl+Z pode ter levado. */
  function aindaHa(map: MapData, piso: number): boolean {
    const { natural } = useSoltaEscolhida.getState()
    if (natural === null) return true
    const agora = naturais.em(map, piso, { x: natural.x * natural.grade, y: natural.y * natural.grade })
    return agora !== null && agora.tipo === natural.tipo && Math.abs(agora.x - natural.x) + Math.abs(agora.y - natural.y) < 0.01
  }

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    if (useSoltaEscolhida.getState().natural !== null) {
      const outroLugar = s.map.id !== antes.map.id || s.pisoAtivo !== antes.pisoAtivo || !FERRAMENTAS_DA_SOLTA.has(s.activeTool)
      const outraEscolha = (s.selection !== antes.selection && s.selection.length > 0) || (s.selectedPinId !== antes.selectedPinId && s.selectedPinId !== null)
      const mexeuNoChao = s.map.alturas !== antes.map.alturas || s.map.cavernas !== antes.map.cavernas
      if (outroLugar || outraEscolha || (mexeuNoChao && !aindaHa(s.map, s.pisoAtivo))) largarSolta()
    }
    if (s.camera.scale !== antes.camera.scale || s.selection !== antes.selection || s.activeTool !== antes.activeTool || (s.map !== antes.map && s.selection.length === 1)) desenhar()
  })
  const pararDeOuvirAEscolhida = useSoltaEscolhida.subscribe((s, antes) => {
    if (s.natural !== null && s.natural !== antes.natural) carimbos.aquecer(comoCarimbo(s.natural, useMapStore.getState().pisoAtivo, 'solta-na-mao'))
    desenhar()
  })

  return {
    contorno,
    pegar(p, direto) {
      aperto = null
      const { map } = useMapStore.getState()
      if (terrenoTravado(map)) return false
      if (direto) {
        const { pisoAtivo } = useMapStore.getState()
        const natural = naturais.em(map, pisoAtivo, p)
        if (natural === null) return false
        escolherNatural(natural)
      } else if (!naEscolhida(p)) return false
      aperto = { de: { x: p.x, y: p.y }, direto, andou: false }
      return true
    },
    dedoNaNatural: (p) => useSoltaEscolhida.getState().natural !== null && naEscolhida(p),
    noPonto(p) {
      const { map, pisoAtivo } = useMapStore.getState()
      const natural = terrenoTravado(map) ? null : naturais.em(map, pisoAtivo, p)
      if (natural === null) return []
      const { natural: antes } = useSoltaEscolhida.getState()
      return [{ escolhida: antes !== null && antes.tipo === natural.tipo && antes.x === natural.x && antes.y === natural.y, escolher: () => escolherNatural(natural) }]
    },
    clicar(p) {
      if (terrenoTravado(useMapStore.getState().map)) return false
      const qual = noDedo(p)
      if (qual === null) {
        largarSolta()
        return false
      }
      if ('marca' in qual) escolherNatural(qual)
      else escolherCarimbo(qual.id)
      return true
    },
    mover(p) {
      if (aperto === null) return
      const [x, y] = [p.x - aperto.de.x, p.y - aperto.de.y]
      if (!aperto.andou && Math.hypot(x, y) < TREMOR_PX / useMapStore.getState().camera.scale) return
      aperto.andou = true
      useSoltaEscolhida.setState({ andou: { x, y } })
    },
    soltar(p) {
      const solto = aperto
      aperto = null
      if (solto === null) return false
      if (solto.andou && p !== null) {
        andarComASolta(p.x - solto.de.x, p.y - solto.de.y)
        return false
      }
      useSoltaEscolhida.setState({ andou: null })
      if (solto.direto || p === null) return false
      largarSolta()
      useMapStore.getState().setSelection(EMPTY_SELECTION)
      return true
    },
    cancelar() {
      if (aperto === null) return
      aperto = null
      useSoltaEscolhida.setState({ andou: null })
    },
    largar: largarSolta,
    destruir() {
      pararDeOuvirOMapa()
      pararDeOuvirAEscolhida()
      largarSolta()
      contorno.destroy()
    },
  }
}
