import { Container, type Ticker } from 'pixi.js'
import { DURACAO_DO_PUXAO_S, type PontoDoMundo } from '../regras/ralo'

/**
 * O PUXÃO DO GÁS (R5 do ralo que suga, 21/12/2026; plano `docs/planos/ralo-que-suga/PLANO.md`, seção 4). A regra
 * tira as casas na hora (`gasSugado` de `regras/ralo.ts`); aqui mora só o desenho. As casas que SAÍRAM ganham uma
 * malha à parte (a mesma máscara e o mesmo shader da fumaça, montada por `gasDoPerigo.ts`), que afunila para o
 * centro do ralo e some em `DURACAO_DO_PUXAO_S`; as que VOLTARAM crescem do ralo e aparecem. O resto do gás já está
 * no estado novo. Por quadro só mudam a escala e o alfa de um contêiner por ralo: nenhuma textura, máscara ou malha
 * nova. No fim, as malhas extras são soltas. Movimento reduzido: sem escala, só o alfa, em `AJUSTE_DO_PUXAO.reduzidoS`.
 *
 * A PRESENÇA (1 = a nuvem no lugar dela, 0 = dentro do ralo) é o que anda: a ida a leva a 0, a volta a 1, na curva
 * de saída. O "Parar" no meio da ida (ou o "Sugar" no meio da volta) das MESMAS casas continua da presença de agora,
 * no tempo que falta, em vez de sumir e recomeçar.
 *
 * Quem chama: `gasDoPerigo.ts` (`desenhar` com `puxao`), no editor do mestre (`gasNoEditor.ts`) e na jogadora
 * (`player/vista/gasPintadoNaCena.ts`).
 */

/** Os números do puxão. O tempo é o da regra (`DURACAO_DO_PUXAO_S`), igual no mestre e na jogadora. */
export const AJUSTE_DO_PUXAO = {
  /** A escala dentro do ralo (presença 0): a nuvem entra nele sem virar um ponto. */
  escalaNoRalo: 0.15,
  /**
   * O expoente da curva de saída, 1 - (1 - t)^n. Nas folhas de 21/12 a cúbica (3) deixava a nuvem dentro do ralo aos
   * 0,7 s e a quadrática (2) aos 1,1 s, e o resto dos 2,5 s parecia parado; com 1,5 ela ainda freia no fim, sem quique.
   */
  curvaDeSaida: 1.5,
  /**
   * A nuvem fica inteira até a presença cair a isto e, daí até o ralo, some em linha reta. Com o alfa caindo desde o
   * começo (presença^0,5, folha de 21/12), a nuvem pequena e rala já não se via aos 1,1 s dos 2,5 s.
   */
  someAbaixoDe: 0.4,
  /** Movimento reduzido: sem escala, só o alfa, neste tempo (s). */
  reduzidoS: 0.2,
} as const

/** `saida`: as casas que o ralo sugou; `volta`: as que voltaram quando ele parou. */
export type SentidoDoPuxao = 'saida' | 'volta'

/** Uma malha do puxão, montada pela camada do gás, e como soltá-la. */
export interface PecaDoPuxao {
  mesh: Container
  soltar: () => void
}

/** As malhas que vão para o mesmo ralo (ou voltam dele). */
export interface ParteDoPuxao {
  sentido: SentidoDoPuxao
  ponto: PontoDoMundo
  pecas: readonly PecaDoPuxao[]
  /** As mesmas casas dão a mesma chave: a parte que inverte o sentido continua da presença da outra. */
  chave?: string
}

export interface PuxaoDoGas {
  /** Fica acima do gás (`gasDoPerigo.ts`, dentro do `recortada`: a máscara da visão da jogadora vale para ele). */
  readonly camada: Container
  /** Começa um puxão. O que ainda andava é solto na hora, sem chamar o `aoAcabar` dele. */
  comecar(partes: readonly ParteDoPuxao[], aoAcabar?: () => void): void
  /** Solta o puxão de agora, sem `aoAcabar`. */
  parar(): void
  andando(): boolean
  destruir(): void
}

export interface DependenciasDoPuxao {
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** O quadro em que o puxão andou (`desenhoSobPedido.pedir`). */
  pedir: () => void
  reducedMotion: () => boolean
  /** Relógio em ms (o mesmo do gás). */
  agora: () => number
}

/** A curva de saída (ease-out): rápida no começo, assenta no fim, sem passar do ponto (nada de ricochete). */
export function saidaSuave(t: number): number {
  return 1 - (1 - Math.min(1, Math.max(0, t))) ** AJUSTE_DO_PUXAO.curvaDeSaida
}

/** A pose de uma presença (0 a 1): a escala em volta do ponto do ralo e o alfa. Reduzido: só o alfa. */
export function poseDaPresenca(presenca: number, reduzido: boolean): { escala: number; alfa: number } {
  const p = Math.min(1, Math.max(0, presenca))
  if (reduzido) return { escala: 1, alfa: p }
  const { escalaNoRalo, someAbaixoDe } = AJUSTE_DO_PUXAO
  return { escala: escalaNoRalo + (1 - escalaNoRalo) * p, alfa: Math.min(1, p / someAbaixoDe) }
}

interface ParteAndando {
  sentido: SentidoDoPuxao
  chave: string | undefined
  caixa: Container
  pecas: readonly PecaDoPuxao[]
  /** A presença no começo desta parte e quando ela começou. */
  de: number
  inicio: number
  duracaoMs: number
}

interface PuxaoAndando {
  reduzido: boolean
  partes: ParteAndando[]
  aoAcabar?: () => void
}

const alvoDo = (sentido: SentidoDoPuxao): number => (sentido === 'saida' ? 0 : 1)

/** A presença da parte em `agora`: de `de` ao alvo, na curva de saída. */
function presencaEm(parte: ParteAndando, agora: number): number {
  const alvo = alvoDo(parte.sentido)
  return parte.de + (alvo - parte.de) * saidaSuave((agora - parte.inicio) / parte.duracaoMs)
}

export function criarPuxaoDoGas(dep: DependenciasDoPuxao): PuxaoDoGas {
  const camada = new Container()
  camada.label = 'puxaoDoGas'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  let atual: PuxaoAndando | null = null
  let noRelogio = false

  function posar(puxao: PuxaoAndando, agora: number): void {
    for (const parte of puxao.partes) {
      const { escala, alfa } = poseDaPresenca(presencaEm(parte, agora), puxao.reduzido)
      parte.caixa.scale.set(escala)
      parte.caixa.alpha = alfa
    }
  }

  function soltarAtual(): void {
    if (atual === null) return
    for (const parte of atual.partes) {
      for (const peca of parte.pecas) peca.soltar()
      parte.caixa.destroy()
    }
    atual = null
    if (noRelogio) {
      noRelogio = false
      dep.ticker.remove(quadro)
    }
    dep.pedir()
  }

  function quadro(): void {
    const puxao = atual
    if (puxao === null) return
    const agora = dep.agora()
    posar(puxao, agora)
    dep.pedir()
    if (puxao.partes.some((parte) => agora - parte.inicio < parte.duracaoMs)) return
    const aoAcabar = puxao.aoAcabar
    soltarAtual()
    aoAcabar?.()
  }

  /** A presença de agora de cada parte do puxão que anda, pela chave (para a que inverte continuar dali). */
  function presencasDeAgora(agora: number): Map<string, { sentido: SentidoDoPuxao; presenca: number }> {
    const presencas = new Map<string, { sentido: SentidoDoPuxao; presenca: number }>()
    for (const parte of atual?.partes ?? []) if (parte.chave !== undefined) presencas.set(parte.chave, { sentido: parte.sentido, presenca: presencaEm(parte, agora) })
    return presencas
  }

  return {
    camada,
    comecar(partes, aoAcabar) {
      const agora = dep.agora()
      const antes = presencasDeAgora(agora)
      soltarAtual()
      if (partes.length === 0) return
      const reduzido = dep.reducedMotion()
      const tempoMs = (reduzido ? AJUSTE_DO_PUXAO.reduzidoS : DURACAO_DO_PUXAO_S) * 1000
      const puxao: PuxaoAndando = {
        reduzido,
        partes: partes.map((parte) => {
          const caixa = new Container()
          caixa.eventMode = 'none'
          // A escala é em volta do ponto do ralo: o pivô e a posição no mesmo lugar deixam a malha onde estava em 1.
          caixa.pivot.set(parte.ponto.x, parte.ponto.y)
          caixa.position.set(parte.ponto.x, parte.ponto.y)
          for (const peca of parte.pecas) caixa.addChild(peca.mesh)
          camada.addChild(caixa)
          const inversa = parte.chave === undefined ? undefined : antes.get(parte.chave)
          const de = inversa !== undefined && inversa.sentido !== parte.sentido ? inversa.presenca : 1 - alvoDo(parte.sentido)
          // O caminho que falta leva a parte do tempo: inverter no meio volta na metade dos 2,5 s.
          const duracaoMs = Math.max(1, tempoMs * Math.abs(alvoDo(parte.sentido) - de))
          return { sentido: parte.sentido, chave: parte.chave, caixa, pecas: parte.pecas, de, inicio: agora, duracaoMs }
        }),
        ...(aoAcabar === undefined ? {} : { aoAcabar }),
      }
      atual = puxao
      posar(puxao, agora)
      if (!noRelogio) {
        noRelogio = true
        dep.ticker.add(quadro)
      }
      dep.pedir()
    },
    parar: soltarAtual,
    andando: () => atual !== null,
    destruir() {
      soltarAtual()
      camada.destroy({ children: true })
    },
  }
}
