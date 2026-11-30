import { transmissao, type EstadoDoMecanismo, type QuadroVisivel, type Resultado } from './logica'

/**
 * O GIRO DA ALAVANCA, quadro a quadro (teste de jogos, camada 2): uma função
 * pura do tempo. A tela desenha exatamente isto (o requestAnimationFrame só
 * pergunta o tempo), o som marca o tique da catraca nos mesmos instantes e o
 * gráfico amostra a cada 0,1 s sem renderizar. Todo ângulo sai do ângulo da
 * manivela vezes a transmissão: duas engrenagens que engrenam andam o mesmo
 * arco na borda (ângulo × raio), em sentidos contrários.
 */

/** Quanto dura cada desfecho, em segundos: é o momento de ver a máquina funcionar (o dono pediu ambiente <= 5 s). */
export const DURACAO_DO_GIRO: Readonly<Record<Resultado['tipo'], number>> = { abriu: 1.5, solto: 1.2, falta_peca: 0.8, contramao: 0.8 }

/** Abriu: a manivela dá uma volta inteira (ease-in-out) em 1,2 s. */
const VOLTA_DO_ABRIU_GRAUS = 360
const TEMPO_DA_VOLTA_S = 1.2
/** O ferrolho corre de 0,85 s a 1,3 s (ease-out): a trava soltou. */
const FERROLHO_INICIO_S = 0.85
const FERROLHO_FIM_S = 1.3
/** Solto: meia volta que perde força (ease-out), sem carga na ponta. */
const VOLTA_DO_SOLTO_GRAUS = 180
const TEMPO_DO_SOLTO_S = 1.1
/** Travou (falta peça ou contramão): anda um pouco e para seco, com um tranco que morre. */
const ANDA_ATE_TRAVAR_GRAUS = 40
const TEMPO_ATE_TRAVAR_S = 0.3
const TRANCO_GRAUS = 4
const TRANCO_HZ = 18
const TRANCO_QUEDA_S = 0.07

export interface QuadroDoGiro {
  t: number
  /** Graus (horário positivo) de cada peça que gira: 'manivela', 'trava' e os eixos. As paradas não aparecem. */
  angulos: Readonly<Record<string, number>>
  /** 0 = trancado, 1 = o ferrolho correu todo. */
  ferrolho: number
}

const limitar = (v: number): number => Math.min(1, Math.max(0, v))
const easeInOutCubic = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const easeOutCubic = (x: number): number => 1 - (1 - x) ** 3

/** O ângulo da manivela no instante `t`. */
export function anguloDaManivela(tipo: Resultado['tipo'], t: number, reduzido = false): number {
  const fim = DURACAO_DO_GIRO[tipo]
  const tt = reduzido ? fim : Math.min(Math.max(t, 0), fim)
  if (tipo === 'abriu') return VOLTA_DO_ABRIU_GRAUS * easeInOutCubic(limitar(tt / TEMPO_DA_VOLTA_S))
  if (tipo === 'solto') return VOLTA_DO_SOLTO_GRAUS * easeOutCubic(limitar(tt / TEMPO_DO_SOLTO_S))
  if (tt < TEMPO_ATE_TRAVAR_S) return ANDA_ATE_TRAVAR_GRAUS * easeInOutCubic(tt / TEMPO_ATE_TRAVAR_S)
  if (reduzido) return ANDA_ATE_TRAVAR_GRAUS
  const desde = tt - TEMPO_ATE_TRAVAR_S
  return ANDA_ATE_TRAVAR_GRAUS - TRANCO_GRAUS * Math.exp(-desde / TRANCO_QUEDA_S) * Math.sin(2 * Math.PI * TRANCO_HZ * desde)
}

export function ferrolhoEm(tipo: Resultado['tipo'], t: number, reduzido = false): number {
  if (tipo !== 'abriu') return 0
  if (reduzido) return 1
  return easeOutCubic(limitar((t - FERROLHO_INICIO_S) / (FERROLHO_FIM_S - FERROLHO_INICIO_S)))
}

/** Quanto cada peça gira por grau da manivela, só das que giram com ela (a transmissão da lógica). */
export function relacoesDoGiro(m: QuadroVisivel, e: EstadoDoMecanismo): ReadonlyMap<string, number> {
  return transmissao(m, e)
}

/** O quadro do giro no instante `t`. Movimento reduzido: o quadro final, parado. */
export function amostrarGiro(relacoes: ReadonlyMap<string, number>, resultado: Resultado, t: number, reduzido = false): QuadroDoGiro {
  const manivela = anguloDaManivela(resultado.tipo, t, reduzido)
  const angulos: Record<string, number> = {}
  for (const [id, fator] of relacoes) angulos[id] = manivela * fator
  return { t, angulos, ferrolho: ferrolhoEm(resultado.tipo, t, reduzido) }
}

/** A linha do tempo a cada `passoS` (0,1 s no gráfico), de 0 ao fim do desfecho. */
export function grafico(relacoes: ReadonlyMap<string, number>, resultado: Resultado, passoS = 0.1, reduzido = false): QuadroDoGiro[] {
  const fim = DURACAO_DO_GIRO[resultado.tipo]
  const n = Math.round(fim / passoS)
  return Array.from({ length: n + 1 }, (_, i) => amostrarGiro(relacoes, resultado, Number((i * passoS).toFixed(3)), reduzido))
}

/**
 * Os instantes do tique da catraca: cada vez que um dente da manivela passa
 * (a cada 360/dentes graus). O som usa estes instantes; o tranco do travar
 * não conta tique (é o baque).
 */
export function tiquesDaCatraca(tipo: Resultado['tipo'], dentesDaManivela: number, taxa = 1000): number[] {
  const passoGraus = 360 / dentesDaManivela
  const fim = tipo === 'abriu' ? TEMPO_DA_VOLTA_S : tipo === 'solto' ? TEMPO_DO_SOLTO_S : TEMPO_ATE_TRAVAR_S
  const tiques: number[] = []
  let proximo = passoGraus
  for (let i = 1; i <= Math.round(fim * taxa); i++) {
    const t = i / taxa
    if (anguloDaManivela(tipo, t) >= proximo - 1e-9) {
      tiques.push(t)
      proximo += passoGraus
    }
  }
  return tiques
}

export const INSTANTE_DO_FERROLHO_S = FERROLHO_FIM_S
export const INSTANTE_DO_TRAVAR_S = TEMPO_ATE_TRAVAR_S

