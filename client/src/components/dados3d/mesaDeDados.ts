/// <reference types="vite/client" />
/**
 * DADOS 3D, a mesa de tela: UM canvas, imperativa, sem React, para o Palco da batalha (E4), o rolador livre (E6)
 * e o desempate do mestre (E9) usarem igual. Encena os valores que VIERAM do host: nunca sorteia.
 * - rolar(pedido): arremessa e resolve quando tudo parou (dados e destaque do 20/1 natural).
 * - pular(): o que falta acaba em PULAR_EM (0,16 s), sem salto. Pulando já ligado = nasce na pose final.
 * - movimento reduzido: o dado aparece parado num fade de 0,2 s (sem giro, sem deslocamento).
 * - aba escondida: termina na hora (o RAF para em aba escondida e travaria a fila do Palco).
 * Provas: `data-leitura` (o que os dados mostram parados, lido dos sólidos), `data-assentado="1"` e, só em DEV,
 * `window.__dados3d.mostrarEm(t)` para a folha de contato. Porte de criarMesa (dados-3d.html:1895-1973).
 */
import './dados3d.css'
import { acasoDaRolagem } from '../../lib/dados3d/acaso'
import { cenaDe, type Cena } from '../../lib/dados3d/camera'
import { leiturasDosDados, planoDosValores, type DadoPedido, type PlanoDaMesa } from '../../lib/dados3d/corpos'
import { materialDe, type CorDoAtributo, type EstiloDoDado, type Material } from '../../lib/dados3d/estilos'
import { DURACAO_DO_DESTAQUE, PULAR_EM, assinatura, criarArremesso, largadasDasPoses, posesDoArremesso, type Arremesso, type ModoDaMesa, type Pose } from '../../lib/dados3d/lance'
import { desenharMesa, type DestaqueNatural } from './desenho'

/** O canvas não passa de 2x: acima disso o custo sobe e o olho não vê. */
const DPR_MAXIMO = 2
/** Um quadro perdido não pode virar salto: o relógio anda no máximo isto por quadro. */
const PASSO_MAXIMO_S = 0.05
/** Antes de medir (pai ainda sem tamanho), a cena do protótipo. */
const LARGURA_PADRAO = 600
const ALTURA_PADRAO = 240

export interface PedidoDaMesa {
  dados: readonly DadoPedido[]
  /** D-1: o `seq` do efeito da batalha ou `sementeDoTexto(id)` da rolagem livre. Mesma semente = mesmo arremesso. */
  semente: number
  /** 'teste' (um d20 à esquerda do meio) ou 'livre' (vários, em vagas). Padrão: 'livre'. */
  modo?: ModoDaMesa
  estilo: EstiloDoDado
  /** A cor do estilo C: `corDoAtributo(atributo)` ou, sem atributo, do nome de quem rola (D-6). */
  cor: CorDoAtributo
  /** Teste com UM d20: o 20 e o 1 natural ganham o destaque (só destacam; quem decide é o total). */
  destacarNatural?: boolean
  /** O número já deitou: a hora do veredito (chamado uma vez por rolagem, também ao pular e no reduzido). */
  aoRevelar?: () => void
}

export interface OpcoesDaMesa {
  /** Movimento reduzido, lido a cada rolagem (ex.: `movimentoReduzido` do menu da batalha). */
  reduzido?: () => boolean
  /** O Palco já está pulando quando a rolagem começa: a mesa nasce na pose final. */
  pulando?: () => boolean
  /** Classe extra no elemento da mesa (tamanho e lugar são de quem monta). */
  classe?: string
}

export interface ResultadoDaMesa {
  /** O que cada dado visível mostra parado, lido dos sólidos (a prova das faces). */
  leituras: number[]
  /** Quantos dados não couberam na mesa ("+N"). */
  ocultos: number
  /** Outra rolagem, `parar()` ou a prova cortaram esta antes do fim. */
  interrompida: boolean
}

export interface MesaDeDados {
  elemento: HTMLDivElement
  rolar(pedido: PedidoDaMesa): Promise<ResultadoDaMesa>
  pular(): void
  /** Para, solta o canvas e tira a mesa do DOM; a rolagem pendente resolve como interrompida. */
  parar(): void
  rolando(): boolean
}

/** Só em DEV: a folha de contato e as provas da E10 desenham o último arremesso parado num instante. */
export interface ProvaDaMesaDeDados {
  mostrarEm(t: number): void
  duracao(): number
  tRevela(): number
  canvas: HTMLCanvasElement
}

declare global {
  interface Window {
    __dados3d?: ProvaDaMesaDeDados
  }
}

/** O que está na mesa agora (fica depois de assentar, até a próxima rolagem). */
interface NaMesa {
  A: Arremesso
  plano: PlanoDaMesa
  material: Material
  /** 20 ou 1 natural no teste com um d20; null = sem destaque. */
  natural: 20 | 1 | null
}

/** A rolagem que ainda não terminou. */
interface EmAndamento {
  relogio: number
  taxa: number
  ultimo: number | null
  revelado: boolean
  fim: number
  aoRevelar: (() => void) | undefined
  resolver: (resultado: ResultadoDaMesa) => void
}

function naturalDo(pedido: PedidoDaMesa, A: Arremesso): 20 | 1 | null {
  if (!pedido.destacarNatural || A.reduzido || pedido.dados.length !== 1) return null
  const [dado] = pedido.dados
  if (dado.lados !== 20) return null
  if (dado.valor === 20) return 20
  if (dado.valor === 1) return 1
  return null
}

export function criarMesaDeDados(pai: HTMLElement, opcoes: OpcoesDaMesa = {}): MesaDeDados {
  const elemento = document.createElement('div')
  elemento.className = opcoes.classe ? `dados3d-mesa ${opcoes.classe}` : 'dados3d-mesa'
  // Decorativa: o resultado é dito em texto por quem monta (rótulo, veredito, registro).
  elemento.setAttribute('aria-hidden', 'true')
  const canvas = document.createElement('canvas')
  canvas.className = 'dados3d-mesa__tela'
  elemento.append(canvas)
  pai.append(elemento)
  // Sem contexto 2D (jsdom nos testes, canvas recusado): o relógio anda igual e nada é desenhado.
  const ctx = canvas.getContext('2d')

  let cena: Cena = cenaDe(LARGURA_PADRAO, ALTURA_PADRAO, 1)
  let naMesa: NaMesa | null = null
  let poses: Pose[] | null = null
  let andamento: EmAndamento | null = null
  let raf = 0
  let parada = false

  const destaqueAgora = (): DestaqueNatural | null => {
    if (!naMesa?.natural || !andamento) return null
    return { tipo: naMesa.natural, p: (andamento.relogio - naMesa.A.tRevela) / DURACAO_DO_DESTAQUE }
  }

  function desenhar(): void {
    if (!ctx || !naMesa) return
    desenharMesa(ctx, cena, naMesa.A, poses, naMesa.material, destaqueAgora())
  }

  function medir(): void {
    const r = elemento.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return
    const dpr = Math.min(DPR_MAXIMO, window.devicePixelRatio || 1)
    canvas.width = Math.round(r.width * dpr)
    canvas.height = Math.round(r.height * dpr)
    cena = cenaDe(r.width, r.height, dpr)
  }

  const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    medir()
    desenhar()
  })
  observador?.observe(elemento)

  function cancelarQuadro(): void {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  function leituras(): number[] {
    if (!naMesa) return []
    return leiturasDosDados(naMesa.plano, posesDoArremesso(naMesa.A, naMesa.A.T))
  }

  function revelar(a: EmAndamento): void {
    if (a.revelado) return
    a.revelado = true
    a.aoRevelar?.()
  }

  /** Fecha a rolagem em andamento: parada no fim (assentou) ou cortada no meio (interrompida). */
  function encerrar(interrompida: boolean): void {
    const a = andamento
    if (!a) return
    andamento = null
    cancelarQuadro()
    const lidas = leituras()
    if (!interrompida) {
      elemento.dataset.leitura = lidas.join(' ')
      elemento.dataset.assentado = '1'
    }
    a.resolver({ leituras: lidas, ocultos: naMesa?.plano.ocultos.length ?? 0, interrompida })
  }

  /** Vai direto à pose final: o número, o veredito e o fim, sem animação. */
  function irAoFim(a: EmAndamento): void {
    if (!naMesa) return
    a.relogio = a.fim
    poses = posesDoArremesso(naMesa.A, naMesa.A.T)
    desenhar()
    revelar(a)
    encerrar(false)
  }

  function passo(agora: number): void {
    raf = 0
    const a = andamento
    if (!a || !naMesa) return
    const dt = a.ultimo === null ? 0 : Math.min(PASSO_MAXIMO_S, (agora - a.ultimo) / 1000)
    a.ultimo = agora
    a.relogio += dt * a.taxa
    poses = posesDoArremesso(naMesa.A, a.relogio)
    if (a.relogio >= naMesa.A.tRevela) revelar(a)
    desenhar()
    if (a.relogio < a.fim) raf = requestAnimationFrame(passo)
    else encerrar(false)
  }

  function aoMudarVisibilidade(): void {
    if (document.hidden && andamento) irAoFim(andamento)
  }
  document.addEventListener('visibilitychange', aoMudarVisibilidade)

  function registrarProva(): void {
    if (!import.meta.env.DEV) return
    window.__dados3d = {
      canvas,
      duracao: () => naMesa?.A.T ?? 0,
      tRevela: () => naMesa?.A.tRevela ?? 0,
      mostrarEm(t: number) {
        if (!naMesa) return
        encerrar(true)
        poses = posesDoArremesso(naMesa.A, t)
        if (ctx) desenharMesa(ctx, cena, naMesa.A, poses, naMesa.material, null)
      },
    }
  }

  function rolar(pedido: PedidoDaMesa): Promise<ResultadoDaMesa> {
    if (parada) return Promise.resolve({ leituras: [], ocultos: 0, interrompida: true })
    let plano: PlanoDaMesa
    try {
      plano = planoDosValores(pedido.dados)
    } catch (erro) {
      return Promise.reject(erro)
    }
    const anterior = naMesa
    const posesAnteriores = poses
    encerrar(true)
    medir()
    const reduzido = opcoes.reduzido?.() ?? false
    // Rolar de novo no meio (ou parado): os mesmos dados saem da pose em que estão, sem salto.
    const mesmos = !reduzido && anterior !== null && posesAnteriores !== null && assinatura(anterior.A.corpos) === assinatura(plano.corpos)
    const A = criarArremesso({
      corpos: plano.corpos,
      grupos: plano.grupos,
      acaso: acasoDaRolagem(pedido.semente, 0),
      cena,
      modo: pedido.modo ?? 'livre',
      de: mesmos && posesAnteriores ? largadasDasPoses(posesAnteriores) : null,
      reduzido,
    })
    const natural = naturalDo(pedido, A)
    naMesa = { A, plano, material: materialDe(pedido.estilo, pedido.cor), natural }
    elemento.dataset.estilo = pedido.estilo
    elemento.dataset.ocultos = String(plano.ocultos.length)
    elemento.dataset.assentado = ''
    delete elemento.dataset.leitura
    registrarProva()
    return new Promise<ResultadoDaMesa>((resolver) => {
      const a: EmAndamento = {
        relogio: 0,
        taxa: 1,
        ultimo: null,
        revelado: false,
        fim: natural === null ? A.T : Math.max(A.T, A.tRevela + DURACAO_DO_DESTAQUE),
        aoRevelar: pedido.aoRevelar,
        resolver,
      }
      andamento = a
      if (opcoes.pulando?.() || document.hidden) {
        irAoFim(a)
        return
      }
      poses = posesDoArremesso(A, 0)
      desenhar()
      raf = requestAnimationFrame(passo)
    })
  }

  function pular(): void {
    const a = andamento
    if (!a) return
    const falta = a.fim - a.relogio
    if (falta > PULAR_EM) a.taxa = falta / PULAR_EM
  }

  function parar(): void {
    if (parada) return
    parada = true
    encerrar(true)
    observador?.disconnect()
    document.removeEventListener('visibilitychange', aoMudarVisibilidade)
    if (import.meta.env.DEV && window.__dados3d?.canvas === canvas) delete window.__dados3d
    elemento.remove()
  }

  return { elemento, rolar, pular, parar, rolando: () => andamento !== null }
}
