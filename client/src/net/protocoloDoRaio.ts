/**
 * O RAIO DA ATMOSFERA no fio (31/12/2026). O clarão e o trovão dos raios sozinhos saem do relógio, sem mensagem. Esta leva só o que o relógio não
 * diz: ONDE um deles vai cair (`numero`), a quem vê o lugar, um instante antes; e o raio que o mestre soltou agora (sem `numero`), com o lugar só
 * a quem o vê. Quem não vê lê força e demora em quatro degraus. Nunca o dano, nem no que caiu. Página antiga ignora o tipo.
 */
export interface RaioHostMessage {
  readonly type: 'raio'
  /** O número do raio do relógio (`raioDaJanela`). Ausente = caiu agora, pela mão do mestre. */
  readonly numero?: number
  /** 0 a 1. */
  readonly forca: number
  /** Quanto o trovão demora, em segundos. */
  readonly atraso: number
  /** Onde, em px de mundo: só a quem vê o ponto. */
  readonly x?: number
  readonly y?: number
  /** Só o clarão, sem trovão. */
  readonly mudo?: true
}

const PONTO_MAX = 1_000_000
const ATRASO_MAX_S = 12

const ehNumeroEntre = (valor: unknown, minimo: number, maximo: number): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo && valor <= maximo

/** Tudo ou nada: um número torto derruba a mensagem. */
export function parseRaio({ numero, forca, atraso, x, y, mudo }: Record<string, unknown>): RaioHostMessage | null {
  if (!ehNumeroEntre(forca, 0, 1) || !ehNumeroEntre(atraso, 0, ATRASO_MAX_S)) return null
  if (numero !== undefined && !(ehNumeroEntre(numero, 0, Number.MAX_SAFE_INTEGER) && Number.isInteger(numero))) return null
  const extras: Pick<RaioHostMessage, 'numero' | 'mudo'> = { ...(numero === undefined ? {} : { numero }), ...(mudo === true ? { mudo: true } : {}) }
  if (x === undefined && y === undefined) return { type: 'raio', ...extras, forca, atraso }
  if (!ehNumeroEntre(x, -PONTO_MAX, PONTO_MAX) || !ehNumeroEntre(y, -PONTO_MAX, PONTO_MAX)) return null
  return { type: 'raio', ...extras, forca, atraso, x, y }
}
