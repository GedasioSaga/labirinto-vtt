import type { Graphics } from 'pixi.js'
import { avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaOcultaDoMestre, camadaTravada } from '../lib/camadas/trava'
import { dentroDoContorno, type Ponto } from '../regras/cidade/contas'
import { N, cantosDaCasa, casaNoPonto } from '../regras/cidade/modelos'
import { fazerNaCidade, outraSemente } from '../stores/cidade/fazerACidade'
import { useFerramentaDoBairro, type EscolhidoNaCidade } from '../stores/ferramentaDoBairro'
import { useMapStore } from '../stores/mapStore'
import type { MapData, RegionPoint } from '../types/map'
import type { CasaLeve } from '../types/mapa/cidade'
import { CORNER_HANDLE_KEYLINE_COLOR, CORNER_HANDLE_KEYLINE_WIDTH, HANDLE_VISUAL_RADIUS, STROKE_WEIGHT } from './constants'

/**
 * O BAIRRO no editor (P30): arrastar contorna à mão e, ao soltar, as casas nascem. Clicar numa casa ou num bairro escolhe;
 * clicar no vazio põe uma quina, e daí em diante cada clique é mais uma até o duplo clique ou o Enter. A conta corre fora
 * da página (`stores/cidade/fazerACidade.ts`): o contorno fica na tela até as casas chegarem.
 */

/** Arrasto menor que isto (casas) é clique. */
const CLIQUE_ATE = 0.3
const PASSO_DA_MAO = 0.3
/** Dois cliques mais perto que isto (px de TELA) são um só: o duplo clique repete o último. */
const QUINAS_JUNTAS_PX = 8
/** Latão, como o contorno da água e do trilho escolhidos. */
const COR_DA_ESCOLHIDA = 0xf3ba66
const AVISO_DO_TERREO = 'O bairro fica no térreo. Volte para o térreo e contorne o lugar lá.'

export interface GestoDoBairroNoEditor {
  comecar: (p: RegionPoint) => void
  mover: (p: RegionPoint) => void
  /** `null` = soltou fora do palco: o que já foi contornado vale. */
  soltar: (p: RegionPoint | null) => void
  /** O ponteiro sem botão: a linha da próxima quina segue ele. */
  pairar: (p: RegionPoint) => void
  /** Quantas quinas o traçado aberto tem. */
  quinasDoTracado: () => number
  terminar: () => void
  tirarUltimaQuina: () => void
  cancelar: () => void
  redesenhar: () => void
  /** `true` = havia uma casa ou um bairro escolhido, e ele saiu. */
  apagarEscolhido: () => boolean
  soltarEscolhido: () => void
  destruir: () => void
}

const grade = (): number => {
  const { map } = useMapStore.getState()
  return map.cidade?.grade ?? map.grid
}

/** A casa neste ponto. A camada que o mestre escondeu não tem casa para clicar. */
function casaAqui(map: MapData, p: RegionPoint): CasaLeve | null {
  const { cidade } = map
  if (cidade === undefined || camadaOcultaDoMestre(map, 'telhados') !== null) return null
  return casaNoPonto(cidade.casas, p.x / cidade.grade, p.y / cidade.grade)
}

/** A casa ou, no vão entre elas, o bairro neste ponto. O bairro de cima é o último contornado. */
function noPonto(p: RegionPoint): EscolhidoNaCidade | null {
  const { map } = useMapStore.getState()
  const { cidade } = map
  if (cidade === undefined) return null
  const casa = casaAqui(map, p)
  if (casa !== null) return { tipo: 'casa', n: casa[N] }
  const bairro = [...cidade.bairros].reverse().find((b) => dentroDoContorno(b.contorno, p.x / cidade.grade, p.y / cidade.grade))
  return bairro === undefined ? null : { tipo: 'bairro', id: bairro.id }
}

/** Pontos em casas da grade, no mundo. */
const naTela = (pontos: readonly Ponto[], grade: number): RegionPoint[] => pontos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

/** `z`: um px da tela, em px do mundo. */
function linha(rascunho: Graphics, pontos: readonly RegionPoint[], fechada: boolean, z: number, cheio: number): void {
  if (pontos.length < 2) return
  rascunho.poly(pontos.map((p) => ({ x: p.x, y: p.y })), fechada)
  if (cheio > 0) rascunho.fill({ color: COR_DA_ESCOLHIDA, alpha: cheio })
  // Dois traços: o claro some na grama, e o escuro, no telhado.
  rascunho.stroke({ width: (STROKE_WEIGHT.regular + 2) * z, color: CORNER_HANDLE_KEYLINE_COLOR, alpha: 0.55, join: 'round', cap: 'round' })
  rascunho.poly(pontos.map((p) => ({ x: p.x, y: p.y })), fechada)
  rascunho.stroke({ width: STROKE_WEIGHT.regular * z, color: COR_DA_ESCOLHIDA, join: 'round', cap: 'round' })
}

export interface PassadaNasCasas {
  abrir: () => void
  /** `true` = havia uma casa aqui: ela está por cima do resto, e a borracha para nela. */
  tocar: (p: RegionPoint) => boolean
  /** `noPasso`: o passo do desfazer que a mesma passada já gastou com paredes e desenhos. */
  fechar: (noPasso?: readonly MapData[]) => void
}

/**
 * A BORRACHA NAS CASAS: a que ela toca fica marcada, e todas saem juntas ao soltar, num pedido só. Pedidas a cada toque, a
 * resposta chegaria com a passada ainda aberta, e um gesto viraria dois passos do desfazer.
 */
export function criarPassadaNasCasas(rascunho: Graphics): PassadaNasCasas {
  let saindo = new Set<number>()
  return {
    abrir() {
      // As marcas da passada de antes, se a resposta dela ainda não chegou.
      if (saindo.size > 0) rascunho.clear()
      saindo = new Set()
    },
    tocar(p) {
      const { map, pisoAtivo, camera } = useMapStore.getState()
      const casa = pisoAtivo === 0 ? casaAqui(map, p) : null
      if (map.cidade === undefined || casa === null) return false
      const travada = camadaTravada(map, 'telhados')
      if (travada !== null) avisarCamadaTravada(travada)
      else if (!saindo.has(casa[N])) {
        saindo.add(casa[N])
        linha(rascunho, naTela(cantosDaCasa(casa, 0.25), map.cidade.grade), true, 1 / camera.scale, 0.35)
      }
      return true
    },
    fechar(noPasso) {
      if (saindo.size === 0) return
      const desta = saindo
      const aoAcabar = (): void => {
        if (saindo === desta) rascunho.clear()
      }
      fazerNaCidade({ tipo: 'apagarCasas', casas: [...desta] }, { aoAcabar, ...(noPasso === undefined ? {} : { noPasso }) })
    },
  }
}

export function criarGestoDoBairro({ rascunho, avisar }: { readonly rascunho: Graphics; readonly avisar: (texto: string) => void }): GestoDoBairroNoEditor {
  let mao: { readonly pontos: RegionPoint[]; arrastou: boolean } | null = null
  let quinas: RegionPoint[] = []
  let cursor: RegionPoint | null = null
  /** O contorno entregue, enquanto a conta corre. */
  let esperando: readonly RegionPoint[] | null = null

  const naMao = (): boolean => useMapStore.getState().activeTool === 'bairro'

  function desenharEscolhido(z: number): void {
    const { cidade } = useMapStore.getState().map
    const { escolhido } = useFerramentaDoBairro.getState()
    if (cidade === undefined || escolhido === null || useMapStore.getState().pisoAtivo !== 0) return
    if (escolhido.tipo === 'casa') {
      const casa = cidade.casas.find((c) => c[N] === escolhido.n)
      if (casa !== undefined) linha(rascunho, naTela(cantosDaCasa(casa, 0.25), cidade.grade), true, z, 0)
      return
    }
    const bairro = cidade.bairros.find((b) => b.id === escolhido.id)
    if (bairro !== undefined) linha(rascunho, naTela(bairro.contorno, cidade.grade), true, z, 0)
  }

  function redesenhar(): void {
    // O rascunho é de todas as ferramentas: só mexe nele quem está na mão.
    if (!naMao()) return
    rascunho.clear()
    const z = 1 / useMapStore.getState().camera.scale
    if (mao !== null && mao.arrastou) linha(rascunho, mao.pontos, true, z, 0.14)
    else if (quinas.length > 0) {
      linha(rascunho, cursor === null ? quinas : [...quinas, cursor], quinas.length > 2, z, 0.14)
      for (const q of quinas) {
        rascunho.circle(q.x, q.y, HANDLE_VISUAL_RADIUS * z)
        rascunho.fill({ color: COR_DA_ESCOLHIDA })
        rascunho.stroke({ width: CORNER_HANDLE_KEYLINE_WIDTH * z, color: CORNER_HANDLE_KEYLINE_COLOR })
      }
    } else if (esperando !== null) linha(rascunho, esperando, true, z, 0.14)
    else desenharEscolhido(z)
  }

  function contornar(pontos: readonly RegionPoint[]): void {
    const g = grade()
    const { escolhas, paleta } = useFerramentaDoBairro.getState()
    esperando = pontos
    fazerNaCidade({ tipo: 'contornar', contorno: pontos.map((p): Ponto => [p.x / g, p.y / g]), semente: outraSemente(), escolhas, paleta })
    redesenhar()
  }

  /** Segura o gesto antes de ele começar: o contorno perdido no fim dá raiva. */
  function impedido(): boolean {
    const { map, pisoAtivo } = useMapStore.getState()
    if (pisoAtivo !== 0) {
      avisar(AVISO_DO_TERREO)
      return true
    }
    const travada = camadaTravada(map, 'telhados') ?? camadaTravada(map, 'terreno')
    if (travada === null) return false
    avisarCamadaTravada(travada)
    return true
  }

  function largar(): void {
    mao = null
    quinas = []
    cursor = null
  }

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    if (s.map.id !== antes.map.id) {
      largar()
      esperando = null
      useFerramentaDoBairro.getState().escolher(null)
    }
    if (s.activeTool !== 'bairro') return
    if (s.camera.scale !== antes.camera.scale || s.map !== antes.map || s.pisoAtivo !== antes.pisoAtivo || s.activeTool !== antes.activeTool) redesenhar()
  })
  const pararDeOuvirAFerramenta = useFerramentaDoBairro.subscribe((s, antes) => {
    // A resposta da conta muda o recado ou o escolhido; o "fazendo", não.
    if (s.fazendo === antes.fazendo) esperando = null
    redesenhar()
  })

  return {
    comecar(p) {
      if (impedido()) return
      esperando = null
      mao = { pontos: [{ x: p.x, y: p.y }], arrastou: false }
    },
    mover(p) {
      if (mao === null) return
      const g = grade()
      const ultimo = mao.pontos[mao.pontos.length - 1]
      const andou = Math.hypot(p.x - ultimo.x, p.y - ultimo.y)
      if (quinas.length > 0) {
        cursor = { x: p.x, y: p.y }
        redesenhar()
        return
      }
      if (andou < (mao.arrastou ? PASSO_DA_MAO : CLIQUE_ATE) * g) return
      mao.arrastou = true
      mao.pontos.push({ x: p.x, y: p.y })
      redesenhar()
    },
    soltar(p) {
      const solto = mao
      mao = null
      if (solto === null) return
      if (solto.arrastou) {
        contornar(solto.pontos)
        return
      }
      const em = p ?? solto.pontos[0]
      if (quinas.length === 0) {
        const achado = noPonto(em)
        if (achado !== null) {
          useFerramentaDoBairro.getState().escolher(achado)
          return
        }
        useFerramentaDoBairro.getState().escolher(null)
      }
      const perto = QUINAS_JUNTAS_PX / useMapStore.getState().camera.scale
      const ultima = quinas[quinas.length - 1]
      if (ultima === undefined || Math.hypot(em.x - ultima.x, em.y - ultima.y) > perto) quinas = [...quinas, { x: em.x, y: em.y }]
      cursor = null
      redesenhar()
    },
    pairar(p) {
      if (quinas.length === 0) return
      cursor = { x: p.x, y: p.y }
      redesenhar()
    },
    quinasDoTracado: () => quinas.length,
    terminar() {
      const pontos = quinas
      largar()
      if (pontos.length > 2) contornar(pontos)
      else redesenhar()
    },
    tirarUltimaQuina() {
      if (quinas.length === 0) return
      quinas = quinas.slice(0, -1)
      redesenhar()
    },
    cancelar() {
      largar()
      esperando = null
    },
    redesenhar,
    apagarEscolhido() {
      const { escolhido } = useFerramentaDoBairro.getState()
      if (escolhido === null || impedido()) return escolhido !== null
      fazerNaCidade(escolhido.tipo === 'casa' ? { tipo: 'apagarCasas', casas: [escolhido.n] } : { tipo: 'apagarBairro', bairro: escolhido.id })
      return true
    },
    soltarEscolhido: () => useFerramentaDoBairro.getState().escolher(null),
    destruir() {
      pararDeOuvirOMapa()
      pararDeOuvirAFerramenta()
    },
  }
}
