/**
 * A CONTA DO FÔLEGO (23/12/2026): cada passo da jogadora gasta casas, e cada gasto volta inteiro `segundos` depois. O
 * mestre confere (`net/sessao/folegoNaSessao.ts`) e a tela dela para no mesmo ponto (`player/conexao/folegoDaFicha.ts`).
 * Quanto resta sai de `folegoQueResta` (`regras/vida/furtividade.ts`), a mesma do robô. Puro.
 */
interface Ponto {
  readonly x: number
  readonly y: number
}

/** Casas gastas num passo e quando elas voltam (ms, no relógio de quem guarda). */
export interface GastoDeFolego {
  readonly casas: number
  readonly ate: number
}

/** O que ainda não voltou, no fio: `[casas, daqui a quantos ms volta]`. Vai junto da resposta do passo. */
export type FolegoNoFio = [casas: number, faltaMs: number][]

/** Folga da conta em px: só o erro do ponto flutuante. */
const FOLGA_PX = 1e-6
/** Teto do leitor: gastos numa janela. */
const GASTOS_NO_FIO_MAX = 400

/** Quantas casas ela já gastou e ainda não voltaram. */
export function casasGastas(gastos: readonly GastoDeFolego[], agora: number): number {
  return gastos.reduce((soma, g) => (g.ate > agora ? soma + g.casas : soma), 0)
}

/** Daqui a quantos ms volta o próximo pedaço; 0 = está cheio. */
export function proximaVolta(gastos: readonly GastoDeFolego[], agora: number): number {
  const faltam = gastos.filter((g) => g.ate > agora).map((g) => g.ate - agora)
  return faltam.length === 0 ? 0 : Math.min(...faltam)
}

/** Até onde a ficha vai de `de` a `para` com `resta` casas: o próprio pedido se cabe, senão o último ponto da reta. */
export function ateOndeOFolegoDeixa<P extends Ponto>(de: Ponto, para: P, resta: number, grid: number): P | Ponto {
  const dx = para.x - de.x
  const dy = para.y - de.y
  const distancia = Math.hypot(dx, dy)
  const cabe = resta * grid
  if (!(distancia > cabe + FOLGA_PX)) return para
  const parte = cabe / distancia
  // Trunca na direção da saída: o ponto inteiro nunca passa do que resta.
  const px = (v: number): number => Math.trunc(v * parte + Math.sign(v) * FOLGA_PX)
  return { x: de.x + px(dx), y: de.y + px(dy) }
}

export function folegoParaOFio(gastos: readonly GastoDeFolego[], agora: number): FolegoNoFio {
  return gastos.filter((g) => g.ate > agora).map((g) => [g.casas, g.ate - agora])
}

/** O leitor da página, já no relógio dela; torto = `null` (ela segue com a conta que tinha). */
export function lerFolegoNoFio(valor: unknown, agora: number): GastoDeFolego[] | null {
  if (!Array.isArray(valor) || valor.length > GASTOS_NO_FIO_MAX) return null
  const gastos: GastoDeFolego[] = []
  for (const item of valor) {
    if (!Array.isArray(item) || item.length !== 2) return null
    const [casas, faltaMs]: unknown[] = item
    if (typeof casas !== 'number' || typeof faltaMs !== 'number' || !Number.isFinite(casas) || !Number.isFinite(faltaMs) || casas < 0 || faltaMs < 0) return null
    gastos.push({ casas, ate: agora + faltaMs })
  }
  return gastos
}
