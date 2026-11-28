/**
 * A FÍSICA DA BOLINHA NA TELA (28/11): a regra (onde a bolinha para) é a do
 * host, por casas (`bolinha.ts`); aqui só se desenha o caminho até lá. A
 * bolinha acelera com a caixa inclinada, bate na parede e quica até assentar.
 *
 * A conta corre em passo fixo (`PASSO_DA_FISICA_S`), nunca no tempo do quadro:
 * o mesmo caminho dá a mesma trajetória a 30 ou a 144 quadros por segundo, e um
 * quadro atrasado (a aba que volta, uma tarefa longa) não pula a parede, porque
 * a posição é presa entre o começo e o fim do caminho a cada passo.
 *
 * Também mora aqui a fila das inclinações: enquanto a bolinha rola, a próxima
 * inclinação espera (uma só, a mais recente) e nada mais vai pelo fio.
 *
 * Puro: sem React, sem rede.
 */

/** O passo fixo da conta (s). */
export const PASSO_DA_FISICA_S = 1 / 240
/** A aceleração com a caixa inclinada (casas por segundo ao quadrado) e a velocidade máxima (casas por segundo). */
export const ACELERACAO = 30
export const VELOCIDADE_MAX = 16
/** Quanto da velocidade volta no quique, e abaixo de que velocidade a bolinha assenta (casas por segundo). */
export const RESTITUICAO = 0.32
const ASSENTA = 1.1
/** A conta nunca passa disto (s): uma trajetória sempre acaba. */
const DURACAO_MAX_S = 4
/** No movimento reduzido e no teclado, a bolinha anda de casa em casa, sem rolar (ms por casa). */
export const MS_POR_CASA_REDUZIDO = 70
export const MS_POR_CASA_TECLADO = 34

export interface Trajetoria {
  /** A posição ao longo do caminho, em casas (0 = a de partida), a cada passo fixo. */
  amostras: Float32Array
  /** Quando a bolinha chega ao fim do caminho pela primeira vez (s): a batida, ou a queda no buraco. */
  chegadaS: number
  duracaoS: number
  comprimento: number
}

/**
 * A trajetória de uma rolagem de `comprimento` casas. `quica`: termina numa
 * parede (bate e quica); senão termina num buraco (a bolinha some nele ao
 * chegar).
 */
export function trajetoriaDaRolagem(comprimento: number, quica: boolean): Trajetoria {
  const amostras: number[] = [0]
  let s = 0
  let v = 0
  let chegadaS = -1
  const passos = Math.ceil(DURACAO_MAX_S / PASSO_DA_FISICA_S)
  for (let i = 1; i <= passos; i++) {
    v = Math.min(VELOCIDADE_MAX, v + ACELERACAO * PASSO_DA_FISICA_S)
    s += v * PASSO_DA_FISICA_S
    if (s >= comprimento) {
      s = comprimento
      if (chegadaS < 0) chegadaS = i * PASSO_DA_FISICA_S
      if (!quica || v < ASSENTA) {
        amostras.push(s)
        break
      }
      v = -v * RESTITUICAO
    }
    if (s < 0) s = 0
    amostras.push(s)
  }
  if (chegadaS < 0) chegadaS = (amostras.length - 1) * PASSO_DA_FISICA_S
  const ultima = amostras.length - 1
  amostras[ultima] = comprimento
  return { amostras: Float32Array.from(amostras), chegadaS, duracaoS: ultima * PASSO_DA_FISICA_S, comprimento }
}

/** Onde a bolinha está no instante `t` (s), entre duas amostras; sempre entre 0 e o fim do caminho. */
export function posicaoNaTrajetoria(trajetoria: Trajetoria, t: number): number {
  const { amostras } = trajetoria
  if (t <= 0) return 0
  const exato = t / PASSO_DA_FISICA_S
  const i = Math.floor(exato)
  if (i >= amostras.length - 1) return trajetoria.comprimento
  const a = amostras[i] ?? 0
  const b = amostras[i + 1] ?? a
  const s = a + (b - a) * (exato - i)
  return Math.max(0, Math.min(trajetoria.comprimento, s))
}

/** No movimento reduzido (e no teclado): a casa inteira em que a bolinha está, sem meio-termo. */
export function posicaoPorCasas(comprimento: number, t: number, msPorCasa: number): number {
  return Math.max(0, Math.min(comprimento, Math.floor((t * 1000) / msPorCasa)))
}

// ------------------------------------------------------------------ a fila das inclinações (o fio não inunda)

export interface FilaDasInclinacoes<T> {
  /** Pede uma inclinação: devolve a que deve ir agora, ou `null` (ficou esperando a bolinha parar). */
  pedir: (pedido: T) => T | null
  /** A bolinha parou: devolve a que esperava, para ir agora, ou `null` (a caixa fica livre). */
  parou: () => T | null
  /** Esquece a espera (o puzzle resolveu, a tela saiu). */
  limpar: () => void
  rolando: () => boolean
}

/**
 * Uma inclinação por vez: enquanto a bolinha rola, a nova espera, e uma mais
 * nova toma o lugar dela (segurar a seta ou dar vários petelecos manda no
 * máximo uma por rolagem).
 */
export function filaDasInclinacoes<T>(): FilaDasInclinacoes<T> {
  let ocupada = false
  let esperando: T | null = null
  return {
    pedir: (pedido) => {
      if (!ocupada) {
        ocupada = true
        return pedido
      }
      esperando = pedido
      return null
    },
    parou: () => {
      const proxima = esperando
      esperando = null
      if (proxima === null) ocupada = false
      return proxima
    },
    limpar: () => {
      ocupada = false
      esperando = null
    },
    rolando: () => ocupada,
  }
}
