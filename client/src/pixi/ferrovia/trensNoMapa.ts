/**
 * OS TRENS NO MAPA DO MESTRE (28/12/2026): os vagões da cena aberta, no piso em edição, andando entre dois tiques do `trensStore`. Quem
 * vai em cima acompanha a cada quadro. O pedaço que está no túnel aparece fraco: só o mestre sabe que há trem lá dentro.
 *
 * Uma segunda (`embaixo`) mora no piso de baixo que ele vê por baixo do que edita (`pixi/pisoDeBaixoNoEditor.ts`): só os vagões passando,
 * sem som, sem fumaça e sem mexer em ficha.
 */
import { Container, type Ticker } from 'pixi.js'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { PoseDoVagao } from '../../regras/ferrovia/composicao'
import type { QuemVai } from '../../regras/ferrovia/naCena'
import { folgaDoCarro } from '../../regras/ferrovia/naFrente'
import { lugarNoMapa } from '../../regras/ferrovia/quemVai'
import { forcaDoEfeito } from '../../regras/ferrovia/trem'
import { carrosEm, type PreviaDoTrem } from '../../stores/arrastarOTrem'
import { useAndarDeBaixoNoEditor } from '../../stores/andarDeBaixoNoEditorStore'
import { useMapStore } from '../../stores/mapStore'
import { portasDe, quemVaiNoTrem, TIQUE_DO_TREM_MS, type TremVivo, useTrensStore } from '../../stores/trensStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import type { MapData, RegionPoint } from '../../types/map'
import { criarDesenhoDosVagoes, type VagaoNoDesenho } from './desenhoDosVagoes'
import { ouvirOsTrens } from './somDosTrensNoMapa'

/** O que está dentro do morro, na tela e na imagem do mestre. */
export const NO_TUNEL = 0.35
/** O trem na mão do mestre, onde ele não cabe. */
const SEM_LUGAR = 0.45
const QUADRO_MAX_S = 0.1

export interface TrensNoMapa {
  /** A faixa `trensDoMapa`: embaixo das fichas. */
  readonly camada: Container
  /** A faixa `fumacaDosTrens`: por cima delas. */
  readonly fumaca: Container
  /** O trem que o mestre arrasta aparece aqui, com quem vai nele, sem sair do lugar no mapa. `null` = volta para onde está. */
  prever: (previa: PreviaDoTrem | null) => void
  destruir: () => void
}

export interface ContextoDosTrensNoMapa {
  readonly el: HTMLElement
  readonly relogio: Pick<Ticker, 'add' | 'remove'>
  readonly calmo: () => boolean
  readonly buscar: (tokenId: string) => Container | null
  /** Os do piso de baixo, no lugar dos do piso em edição. */
  readonly embaixo?: true
}

/** Os trens da cena aberta, no piso em que o mestre está. */
const trensAqui = (): TremVivo[] => trensNoPiso(useMapStore.getState().pisoAtivo)
/** Os que ele vê embaixo do piso em edição. Em "Não ver", nenhum. */
const trensEmbaixo = (): TremVivo[] => (useAndarDeBaixoNoEditor.getState().modo === 'oculto' ? [] : trensNoPiso(useMapStore.getState().pisoAtivo - 1))

function trensNoPiso(piso: number): TremVivo[] {
  const cena = cenaAbertaDaVida()
  return [...useTrensStore.getState().trens.values()].filter((v) => v.sceneId === cena && v.percurso.piso === piso)
}

/** Onde a frente do trem está agora, entre os dois tiques; na volta fechada, pelo lado mais curto. */
function sDeAgora({ sDeAntes, estado, quando, percurso: { linha } }: TremVivo, agora: number): number {
  const k = Math.min(1, Math.max(0, (agora - quando) / TIQUE_DO_TREM_MS))
  let falta = estado.s - sDeAntes
  if (linha.fechada && Math.abs(falta) > linha.total / 2) falta -= Math.sign(falta) * linha.total
  return sDeAntes + falta * k
}

/** O trem cujo vagão está neste ponto. A ficha em cima dele ganha o clique. */
export function tremNoPonto(map: MapData, ponto: RegionPoint): string | null {
  const emCima = { id: '', ...ponto, raio: 0 }
  const vivo = trensAqui().find((v) => v.carros.some((c) => folgaDoCarro(c, emCima) <= 0))
  if (vivo === undefined || map.tokens.some((t) => pisoDe(t) === vivo.percurso.piso && Math.hypot(t.x - ponto.x, t.y - ponto.y) <= (t.size * map.grid) / 2)) return null
  return vivo.trem.id
}

export function criarTrensNoMapa({ el, relogio, calmo, buscar, embaixo }: ContextoDosTrensNoMapa): TrensNoMapa {
  const osMeus = embaixo ? trensEmbaixo : trensAqui
  const desenho = criarDesenhoDosVagoes(() => acordar())
  const andados = new Map<string, { s: number; andou: number }>()
  let acordado = false
  let destruido = false
  let antes = 0
  let naMao: PreviaDoTrem | null = null

  function acordar(): void {
    // A pintura de um vagão pode ficar pronta depois de o mapa fechar: o relógio dele já não existe.
    if (acordado || destruido) return
    acordado = true
    antes = Date.now()
    relogio.add(quadro)
  }

  function quadro(): void {
    const agora = Date.now()
    const dt = Math.min(QUADRO_MAX_S, (agora - antes) / 1000)
    antes = agora
    const vivos = osMeus()
    const vagoes: VagaoNoDesenho[] = []
    let andando = false
    for (const vivo of vivos) {
      const { trem, estado, grid } = vivo
      const previa = naMao?.tremId === trem.id ? naMao : null
      const s = previa?.s ?? sDeAgora(vivo, agora)
      const movendo = previa !== null || estado.v > 0 || agora - vivo.quando < TIQUE_DO_TREM_MS
      andando ||= movendo
      const carros = movendo ? carrosEm(vivo, s) : vivo.carros
      const la = andados.get(trem.id)
      const passo = la === undefined ? 0 : (s - la.s) / grid
      // A volta fechada recomeça do zero: esse salto não é viagem.
      const andou = (la?.andou ?? 0) + (Math.abs(passo) < 4 ? passo * estado.rumo : 0)
      andados.set(trem.id, { s, andou })
      const v = previa === null ? estado.v * estado.dir : 0
      const [fumaca, balanco] = [v !== 0 && embaixo === undefined ? forcaDoEfeito(trem.efeitos, 'fumaca') : 0, forcaDoEfeito(trem.efeitos, 'balanco')]
      for (const carro of carros) {
        const { vagao, x, y, ang, comprimento, largura, parte } = carro
        vagoes.push({ chave: `${trem.id}|${vagao.id}`, tipo: vagao.tipo, cor: vagao.cor, carga: vagao.carga, x, y, ang, comprimento, largura, parte, alfaDoTunel: NO_TUNEL, andou, v, fumaca, balanco, portas: previa === null ? portasDe(vivo) : 0, ...(previa?.cabe === false ? { alfa: SEM_LUGAR } : {}) })
      }
      if (movendo) levarQuemVai(previa === null ? vivo.bordo : quemVaiNoTrem(vivo, useMapStore.getState().map.tokens), carros, grid)
    }
    for (const id of [...andados.keys()]) if (!vivos.some((v) => v.trem.id === id)) andados.delete(id)
    desenho.mostrar(vagoes, useMapStore.getState().map.grid, dt, calmo())
    if (embaixo === undefined) {
      if (vagoes.length > 0) el.dataset.vagoes = String(vagoes.length)
      else delete el.dataset.vagoes
    }
    if (andando || desenho.temFumaca() || desenho.portasMexendo()) return
    acordado = false
    relogio.remove(quadro)
  }

  function levarQuemVai(quem: readonly QuemVai[], carros: readonly PoseDoVagao[], grid: number): void {
    for (const p of quem) {
      const [carro, ficha] = [carros[p.vagao], buscar(p.tokenId)]
      if (carro === undefined || ficha === null || ficha.destroyed) continue
      const { x, y } = lugarNoMapa(carro, p, grid)
      ficha.position.set(x, y)
    }
  }

  /** O trem parado saiu da mão: quem estava na prévia volta ao lugar que tem no mapa. O que anda já se acerta no quadro seguinte. */
  function devolverQuemVai(tremId: string): void {
    const vivo = trensAqui().find((v) => v.trem.id === tremId)
    if (vivo === undefined || vivo.estado.v > 0) return
    const { tokens } = useMapStore.getState().map
    const vao = new Set(quemVaiNoTrem(vivo, tokens).map((p) => p.tokenId))
    for (const { id, x, y } of tokens) {
      const ficha = vao.has(id) ? buscar(id) : null
      if (ficha !== null && !ficha.destroyed) ficha.position.set(x, y)
    }
  }

  const largar = [
    embaixo
      ? useAndarDeBaixoNoEditor.subscribe(acordar)
      : ouvirOsTrens(trensAqui, () => {
          const meio = desenho.carros.toLocal({ x: el.clientWidth / 2, y: el.clientHeight / 2 })
          const beira = desenho.carros.toLocal({ x: el.clientWidth, y: el.clientHeight / 2 })
          return { meio, meia: beira.x - meio.x }
        }),
    useTrensStore.subscribe((agora, de) => {
      if (agora.trens !== de.trens) acordar()
    }),
    useMapStore.subscribe((agora, de) => {
      if (agora.pisoAtivo !== de.pisoAtivo || agora.map.id !== de.map.id) acordar()
    }),
  ]
  acordar()

  return {
    camada: desenho.carros,
    fumaca: desenho.fumacas,
    prever(previa) {
      const saiu = previa === null ? naMao : null
      naMao = previa
      if (saiu !== null) devolverQuemVai(saiu.tremId)
      acordar()
    },
    destruir() {
      destruido = true
      for (const soltar of largar) soltar()
      relogio.remove(quadro)
      desenho.destruir()
    },
  }
}
