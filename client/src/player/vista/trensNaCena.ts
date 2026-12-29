/**
 * OS TRENS NA TELA DA JOGADORA (28/12/2026): os vagões que o mestre mandou, andando entre dois quadros dele, cortados pela visão de agora.
 * Quem vai a bordo anda junto a cada quadro, e a câmera acompanha a ficha dela enquanto estiver na tela. No túnel, há pedra em volta
 * (`tunelNaCena.ts`), por cima de tudo o que é do morro. Parado, o relógio dorme.
 */
import { Container, Graphics, type Ticker } from 'pixi.js'
import { PARTES_DO_CARRO } from '../../regras/ferrovia/composicao'
import { criarDesenhoDosVagoes, type DesenhoDosVagoes, type VagaoNoDesenho } from '../../pixi/ferrovia/desenhoDosVagoes'
import type { TrensNaPagina, VagaoNaTela } from '../conexao/tremNaConexao'
import { levarCamera } from './cameraDaCena'
import type { Scene } from './cena'
import { prefersReducedMotion } from './constantes'
import { abrirPorCimaDoTunel } from './porCimaDoTunel'
import { criarTunelNaCena } from './tunelNaCena'

interface Ponto {
  x: number
  y: number
}
/** O que os trens mexem fora das faixas deles. */
export interface EmVoltaDosTrens {
  readonly levar: (de: Ponto, para: Ponto) => void
  /** A pedra do túnel apareceu ou sumiu. */
  readonly abrirTunel: (aberto: boolean) => void
}
export interface TrensNaCena {
  definir: (trens: TrensNaPagina | undefined, grid: number, minhas: readonly string[], emVolta: EmVoltaDosTrens) => void
}

export interface ContextoDosTrensNaCena {
  readonly relogio: Pick<Ticker, 'add' | 'remove'>
  readonly buscar: (tokenId: string) => { readonly wrapper: Container } | null
}

/** Sem quadro novo há mais que isto, o trem parou (ou a rede caiu): nada mais anda na tela. */
const SEM_NOVIDADE_MS = 300
const QUADRO_MAX_S = 0.1

const maisCurto = (de: number, ate: number): number => ((((ate - de + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI

function entre(a: VagaoNaTela, b: VagaoNaTela, k: number): VagaoNaTela {
  const vai = (de: number, ate: number): number => de + (ate - de) * k
  return { x: vai(a.x, b.x), y: vai(a.y, b.y), ang: a.ang + maisCurto(a.ang, b.ang) * k, de: Math.round(vai(a.de, b.de)), ate: Math.round(vai(a.ate, b.ate)), andando: a.andando || b.andando, portas: k < 1 ? a.portas : b.portas }
}

export function montarTrensNaCena(el: HTMLElement, visao: Graphics, { relogio, buscar }: ContextoDosTrensNaCena): { trensMask: Graphics; trensDoMapa: Container; tunelMask: Container; tunelDoTrem: Container; fumacaMask: Graphics; fumacaDosTrens: Container; trens: TrensNaCena } {
  const faixa = (nome: string): { mask: Graphics; camada: Container } => {
    const mask = new Graphics(visao.context)
    const camada = new Container({ label: nome, eventMode: 'none', interactiveChildren: false })
    camada.mask = mask
    // Vazia e com máscara: escondida, para não custar uma passada de máscara por quadro.
    camada.visible = false
    return { mask, camada }
  }
  const chao = faixa('trensDoMapa')
  const dentro = faixa('tunelDoTrem')
  const ar = faixa('fumacaDosTrens')
  const tunelMask = new Container({ label: 'tunelMask', eventMode: 'none', interactiveChildren: false })
  tunelMask.addChild(dentro.mask)
  let desenho: DesenhoDosVagoes | null = null
  let trens: TrensNaPagina | undefined
  let largarOuvinte: (() => void) | null = null
  let casa = 1
  let minhas: ReadonlySet<string> = new Set()
  let emVolta: EmVoltaDosTrens = { levar: () => {}, abrirTunel: () => {} }
  let acordado = false
  let antes = 0
  let andados = new Map<number, { x: number; y: number; andou: number; v: number }>()
  let fichaAntes: { id: string; em: Ponto } | null = null
  /** Destes trens já houve quadro com ela fora do túnel. */
  let jaEsteveFora = false
  const tunel = criarTunelNaCena(dentro.camada, acordar)

  function dormir(): void {
    if (acordado) relogio.remove(quadro)
    acordado = false
    fichaAntes = null
  }
  function acordar(): void {
    if (acordado || desenho === null) return
    acordado = true
    antes = performance.now()
    relogio.add(quadro)
  }

  function quadro(): void {
    const agora = performance.now()
    const dt = Math.min(QUADRO_MAX_S, (agora - antes) / 1000)
    antes = agora
    if (desenho === null) return
    if (trens === undefined) {
      desenho.mostrar([], casa, dt, prefersReducedMotion())
      sairDoTunel()
      if (!desenho.temFumaca()) soltar()
      return
    }
    const quadros = trens.quadros()
    const hora = trens.hora()
    const ultimo = quadros[quadros.length - 1]
    const depois = quadros.findIndex((q) => q.t > hora)
    const b = depois === -1 ? ultimo : quadros[depois]
    const a = depois > 0 ? quadros[depois - 1] : b
    const k = a === b ? 1 : (hora - a.t) / (b.t - a.t)
    const vagoes: VagaoNoDesenho[] = []
    const agoraAndados: typeof andados = new Map()
    const poses = new Map<number, VagaoNaTela>()
    for (const [n, ate] of b.vagoes) {
      const cara = trens.cara(n)
      if (cara === undefined) continue
      const de = a.vagoes.get(n) ?? ate
      const p = entre(de, ate, k)
      poses.set(n, p)
      const la = andados.get(n)
      const passo = la === undefined ? 0 : (p.x - la.x) * Math.cos(p.ang) + (p.y - la.y) * Math.sin(p.ang)
      const v = dt > 0 && la !== undefined ? la.v + (passo / dt - la.v) * Math.min(1, dt * 8) : 0
      agoraAndados.set(n, { x: p.x, y: p.y, andou: (la?.andou ?? 0) + passo, v })
      vagoes.push({
        chave: String(n), tipo: cara.tipo, cor: cara.cor, carga: cara.carga, x: p.x * casa, y: p.y * casa, ang: p.ang, comprimento: cara.comprimento * casa, largura: cara.largura * casa,
        parte: p.ate > p.de ? [p.de, Math.min(p.ate, PARTES_DO_CARRO)] : null, andou: (la?.andou ?? 0) + passo, v: p.andando ? v : 0, fumaca: p.andando ? cara.fumaca : 0, balanco: cara.balanco, portas: p.portas,
      })
    }
    andados = agoraAndados
    desenho.mostrar(vagoes, casa, dt, prefersReducedMotion())
    const andando = b.t > hora || (ultimo.vagoes.size > 0 && hora - ultimo.t < SEM_NOVIDADE_MS)
    if (andando) levarQuemVai(b.gente, poses)
    // A visão muda quando o mestre manda, um instante antes do que esta tela mostra do trem: na saída vale o quadro mais novo.
    const meuVagao = b.tunel && ultimo.tunel ? b.gente.find((p) => minhas.has(p.tokenId))?.n : undefined
    const vagaoNoTunel = meuVagao === undefined ? undefined : poses.get(meuVagao)
    if (vagaoNoTunel === undefined) {
      jaEsteveFora = true
      sairDoTunel()
    } else {
      tunel.mostrar(vagaoNoTunel, casa, dt, jaEsteveFora)
      entrarNoTunel(desenho.carros)
    }
    el.dataset.vagoes = String(desenho.quantos())
    if (!andando && !desenho.temFumaca() && !desenho.portasMexendo() && !tunel.surgindo()) dormir()
  }

  /** A ficha chega ao mapa mais devagar que o trem: a cada quadro ela vai para o lugar dela no vagão. */
  function levarQuemVai(gente: ReturnType<TrensNaPagina['quadros']>[number]['gente'], poses: ReadonlyMap<number, VagaoNaTela>): void {
    let minha: typeof fichaAntes = null
    for (const { tokenId, n, frente, lado } of gente) {
      const p = poses.get(n)
      const ficha = buscar(tokenId)
      if (p === undefined || !p.andando || ficha === null || ficha.wrapper.destroyed) continue
      const [c, s] = [Math.cos(p.ang), Math.sin(p.ang)]
      const em = { x: (p.x + c * frente - s * lado) * casa, y: (p.y + s * frente + c * lado) * casa }
      ficha.wrapper.position.set(em.x, em.y)
      if (minha === null && minhas.has(tokenId)) minha = { id: tokenId, em }
    }
    if (minha !== null && fichaAntes?.id === minha.id) emVolta.levar(fichaAntes.em, minha.em)
    fichaAntes = minha
  }

  /** Os carros vão junto com a pedra para a faixa de cima: a copa, o perigo e o gás do morro ficam embaixo dela. */
  function entrarNoTunel(carros: Container): void {
    if (dentro.camada.visible) return
    dentro.camada.addChild(carros)
    dentro.camada.visible = true
    emVolta.abrirTunel(true)
  }
  function sairDoTunel(): void {
    tunel.soltar()
    if (dentro.camada.destroyed || !dentro.camada.visible) return
    dentro.camada.visible = false
    if (desenho !== null && !chao.camada.destroyed) chao.camada.addChild(desenho.carros)
    emVolta.abrirTunel(false)
  }

  function soltar(): void {
    dormir()
    sairDoTunel()
    desenho?.destruir()
    desenho = null
    andados = new Map()
    if (!chao.camada.destroyed) chao.camada.visible = false
    if (!ar.camada.destroyed) ar.camada.visible = false
    delete el.dataset.vagoes
  }

  chao.camada.on('destroyed', () => {
    largarOuvinte?.()
    largarOuvinte = null
    soltar()
  })

  return {
    trensMask: chao.mask,
    trensDoMapa: chao.camada,
    tunelMask,
    tunelDoTrem: dentro.camada,
    fumacaMask: ar.mask,
    fumacaDosTrens: ar.camada,
    trens: {
      definir(novos, grid, fichas, aoRedor) {
        casa = grid
        minhas = new Set(fichas)
        emVolta = aoRedor
        if (novos === trens) return
        trens = novos
        largarOuvinte?.()
        largarOuvinte = null
        andados = new Map()
        jaEsteveFora = false
        if (novos === undefined) {
          acordar()
          return
        }
        if (desenho === null) {
          desenho = criarDesenhoDosVagoes(acordar)
          chao.camada.addChild(desenho.carros)
          ar.camada.addChild(desenho.fumacas)
          chao.camada.visible = true
          ar.camada.visible = true
        }
        largarOuvinte = novos.ouvir(acordar)
        acordar()
      },
    },
  }
}

/** O que a página sabe dos trens, na cena: chamado quando muda e a cada tela nova. */
export function definirTrens(scene: Scene, trens: TrensNaPagina | undefined, grid: number, minhas: readonly string[], refazer: () => void): void {
  scene.trens.definir(trens, grid, minhas, {
    levar: (de, para) => levarCamera(scene, de, para),
    abrirTunel: (aberto) => abrirPorCimaDoTunel(scene, aberto, refazer),
  })
}
