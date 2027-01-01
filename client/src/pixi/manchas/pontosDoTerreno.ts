/**
 * OS PONTOS DA BOCA DO ABISMO E DA LINHA DO BARRANCO (01/01/2027): o escolhido se puxa pelos pontos, no mesmo jeito do relevo
 * (`formaDoTraco/alcasNaMao.ts`). O losango no meio cria um ponto, e dois cliques tiram. Durante o arrasto só o risco muda; o mapa muda ao soltar.
 */
import { Graphics } from 'pixi.js'
import { alcaDoRisco, geosDoBarranco } from '../../lib/barranco'
import { contornoValeAbismo } from '../../lib/abismo'
import type { Ponto } from '../../regras/cidade/contas'
import { comLinhasNovas } from '../../regras/manchas/riscoDoBarranco'
import { useFerramentaDoAbismo } from '../../stores/ferramentaDoAbismo'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { Abismo, RegionPoint, RiscoDeBarranco } from '../../types/map'
import { LATAO } from '../bairro/riscos'
import { AVISO_DE_ABISMO_PEQUENO } from '../abismoNoEditor'
import { criarGestoDasAlcas, type ComAlcas } from '../formaDoTraco/alcasNaMao'
import { fioDe, lugaresDasAlcas, type AlcasDaForma } from '../relevo/edicao/alcasDaForma'
import { fechada, linha, riscar } from '../relevo/penaDoRelevo'

type Dono = { readonly tipo: 'abismo'; readonly item: Abismo } | { readonly tipo: 'risco'; readonly item: RiscoDeBarranco }

const POUCOS_PONTOS = 'O contorno precisa de pelo menos 3 pontos.'
const POUCOS_NA_LINHA = 'A linha precisa de pelo menos 2 pontos.'
const TRACO_DA_PREVIA_PX = 2.5
const ALFA_DO_BURACO = 0.3
const COR_DO_BURACO = 0x17120f

export interface PontosDoTerreno {
  readonly desenho: Graphics
  emGesto: () => boolean
  /** `true` = o aperto pegou um ponto do escolhido. */
  pegar: (p: RegionPoint, alt: boolean) => boolean
  mover: (p: RegionPoint) => void
  soltar: () => void
  cancelar: () => void
  /** O ponteiro solto passou por aqui. Devolve o cursor do ponto debaixo dele; `null` = nenhum. */
  passar: (p: RegionPoint) => string | null
  destruir: () => void
}

function escolhido(): Dono | null {
  const { map, activeTool, selection, barrancoEscolhido } = useMapStore.getState()
  const sozinho = activeTool === 'select' && selection.length === 1 ? selection[0] : null
  const abismo = activeTool === 'abismo' ? useFerramentaDoAbismo.getState().escolhido : sozinho?.kind === 'abismo' ? sozinho.id : null
  const risco = activeTool === 'barranco' ? barrancoEscolhido : sozinho?.kind === 'barranco' ? sozinho.id : null
  const oAbismo = abismo === null ? undefined : map.abismos?.find((a) => a.id === abismo)
  if (oAbismo !== undefined) return { tipo: 'abismo', item: oAbismo }
  const oRisco = risco === null ? undefined : map.barranco?.riscos.find((r) => r.id === risco)
  return oRisco === undefined ? null : { tipo: 'risco', item: oRisco }
}

export function criarPontosDoTerreno(): PontosDoTerreno {
  const desenho = new Graphics()
  let prontas: (ComAlcas<Dono> & { readonly escala: number; readonly grade: number }) | null = null
  let previa: { readonly pontos: readonly Ponto[]; readonly fechado: boolean } | null = null
  let cursor: string | null = null

  const pena = () => {
    const { map, camera } = useMapStore.getState()
    return { g: desenho, z: 1 / camera.scale, grade: map.grid }
  }
  const pxPorQuadrado = (): number => useMapStore.getState().map.grid * useMapStore.getState().camera.scale

  function daMao(): ComAlcas<Dono> | null {
    const dono = escolhido()
    if (dono === null) return null
    const [escala, grade] = [pxPorQuadrado(), useMapStore.getState().map.grid]
    if (prontas?.dono.item !== dono.item || prontas.escala !== escala || prontas.grade !== grade) {
      const fio = fioDe(dono.item.pontos.map(({ x, y }): Ponto => [x / grade, y / grade]), dono.tipo === 'abismo', escala, false)
      const alcas: AlcasDaForma = { fios: [fio], caixa: null, cruz: null }
      prontas = { dono, id: dono.item.id, alcas, lugares: lugaresDasAlcas(alcas, escala), escala, grade }
    }
    return prontas
  }

  function gravar({ tipo, item }: Dono, pontos: readonly Ponto[]): void {
    const { map, mudarFormaDoAbismo, mudarBarranco } = useMapStore.getState()
    const noMapa = pontos.map(([x, y]) => ({ x: x * map.grid, y: y * map.grid }))
    if (tipo === 'risco') mudarBarranco((b) => comLinhasNovas(b, map.grid, new Map([[item.id, noMapa]])))
    else if (contornoValeAbismo(noMapa, map.grid)) mudarFormaDoAbismo(item.id, [noMapa])
    else useToastStore.getState().push('info', AVISO_DE_ABISMO_PEQUENO)
  }

  const gesto = criarGestoDasAlcas<Dono>({
    pxPorQuadrado,
    daMao,
    meio: () => [0, 0],
    comFio(dono, _qual, pontos) {
      previa = { pontos, fechado: dono.tipo === 'abismo' }
      return () => gravar(dono, pontos)
    },
    // Sem cantos nem giro: só os pontos.
    comLeva: () => () => undefined,
    faltamPontos: (fechado) => useToastStore.getState().push('info', fechado ? POUCOS_PONTOS : POUCOS_NA_LINHA),
    largar: () => {
      previa = null
    },
  })

  function desenhar(): void {
    desenho.clear()
    const com = pena()
    if (previa !== null) {
      const { pontos, fechado } = previa
      if (fechado) desenho.poly(pontos.flatMap(([x, y]) => [x * com.grade, y * com.grade])).fill({ color: COR_DO_BURACO, alpha: ALFA_DO_BURACO })
      riscar(com, () => linha(com, fechado ? fechada(pontos) : pontos), LATAO, TRACO_DA_PREVIA_PX)
    }
    gesto.riscar(com)
  }

  /** O botão Virar mora na parede do risco: ele ganha do ponto que cair em cima. */
  function noVirar(p: RegionPoint): boolean {
    const dono = escolhido()
    const { map, pisoAtivo, activeTool } = useMapStore.getState()
    if (dono?.tipo !== 'risco' || activeTool !== 'barranco') return false
    const geo = geosDoBarranco(map.barranco, pisoAtivo, map.grid).find((g) => g.id === dono.item.id)
    if (geo === undefined) return false
    const { x, y, raio } = alcaDoRisco(geo, map.grid)
    return Math.hypot(p.x - x, p.y - y) <= raio
  }
  const emQuadrados = ({ x, y }: RegionPoint): Ponto => {
    const { grid } = useMapStore.getState().map
    return [x / grid, y / grid]
  }

  const pararOMapa = useMapStore.subscribe((s, antes) => {
    if (
      s.map.abismos !== antes.map.abismos || s.map.barranco !== antes.map.barranco || s.map.grid !== antes.map.grid || s.camera.scale !== antes.camera.scale ||
      s.selection !== antes.selection || s.activeTool !== antes.activeTool || s.barrancoEscolhido !== antes.barrancoEscolhido
    ) desenhar()
  })
  const pararOAbismo = useFerramentaDoAbismo.subscribe((s, antes) => {
    if (s.escolhido !== antes.escolhido) desenhar()
  })
  desenhar()

  return {
    desenho,
    emGesto: gesto.emGesto,
    pegar(p, alt) {
      if (noVirar(p) || !gesto.apertar(emQuadrados(p), alt)) return false
      desenhar()
      return true
    },
    mover(p) {
      gesto.mover(emQuadrados(p), false)
      desenhar()
    },
    soltar() {
      gesto.soltar()
      desenhar()
    },
    cancelar() {
      if (!gesto.emGesto()) return
      gesto.cancelar()
      desenhar()
    },
    passar(p) {
      const agora = noVirar(p) ? null : gesto.cursorEm(emQuadrados(p))
      // O ponto debaixo do dedo acende: refaz só ao entrar, ao sair e enquanto passa de um para outro.
      if (agora !== null || cursor !== null) desenhar()
      cursor = agora
      return agora
    },
    destruir() {
      pararOMapa()
      pararOAbismo()
    },
  }
}
