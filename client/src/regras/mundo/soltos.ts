/**
 * O NAVIO E O MONSTRO DO MAR: onde o sorteio os põe, e a lista do mestre, que nasce inteira no primeiro em que ele mexe. Sem a lista, cada tela os
 * tira do próprio mapa: a das jogadoras, da folha cortada.
 */
import type { MundoDaCena, QualSolto, SoltoDoMar } from '../../types/mapa/mundo'
import { FINA, amostra } from './base'
import type { Mundo } from './tipos'

/** Largura do desenho no tamanho de fábrica, em `u`. */
export const LARGURA_DO_SOLTO: Record<QualSolto, number> = { navio: 24, monstro: 62 }
export const NOME_DO_SOLTO: Record<QualSolto, string> = { navio: 'Navio', monstro: 'Monstro do mar' }
export const SOLTOS_MAXIMOS = 500

/** Um navio a cada duas rotas, no meio do caminho, e um monstro na borda dos mares mais largos. */
export function soltosDoSorteio({ rotas, geografia }: Pick<Mundo, 'rotas' | 'geografia'>): SoltoDoMar[] {
  const lista: SoltoDoMar[] = []
  rotas.forEach((q, i) => { if (i % 2) return; const n = Math.floor(q.pts.length / 4) * 2; lista.push({ id: `navio-${i}`, qual: 'navio', x: q.pts[n], y: q.pts[n + 1], escala: 1 }) })
  geografia.mares.slice(0, 5).forEach((m, i) => { if (i % 2 === 0 && m.folga > 60) lista.push({ id: `monstro-${i}`, qual: 'monstro', x: m.x + (i % 4 ? -1 : 1) * m.folga * 0.4, y: m.y + m.folga * 0.52, escala: 1 }) })
  return lista
}
export const naAgua = ({ nota }: Pick<Mundo, 'nota'>, x: number, y: number): boolean => amostra(nota, FINA, x, y) <= 0
const noArquivo = (q: SoltoDoMar): SoltoDoMar => ({ ...q, x: Math.round(q.x * 2) / 2, y: Math.round(q.y * 2) / 2 })
/** A lista que ele vai mudar: a dele, ou a do sorteio, que a partir daqui fica onde está. */
export const listaDeSoltos = (cena: Pick<MundoDaCena, 'soltos'>, mundo: Mundo): SoltoDoMar[] => cena.soltos ?? mundo.soltos.map(noArquivo)
/** O que aparece. Onde ele trouxe terra por cima, o navio some do mapa, e volta quando a água volta. */
export const soltosAVista = (mundo: Mundo, dele: readonly SoltoDoMar[] | undefined): SoltoDoMar[] => (dele ? dele.filter((q) => naAgua(mundo, q.x, q.y)) : soltosDoSorteio(mundo))

/** Ao sortear outro mundo: os de lá, mais os que ele pôs ou mudou neste e que ainda caem na água. */
export function soltosNoOutro(antes: Pick<MundoDaCena, 'soltos'>, de: Mundo, para: Mundo, novoId: (tipo: string) => string): SoltoDoMar[] | undefined {
  const doSorteio = new Set(soltosDoSorteio(de).map((q) => JSON.stringify(noArquivo(q)))), dele = (antes.soltos ?? []).filter((q) => !doSorteio.has(JSON.stringify(q)) && naAgua(para, q.x, q.y))
  return dele.length ? [...soltosDoSorteio(para).map(noArquivo), ...dele.map((q) => ({ ...q, id: novoId(q.qual) }))] : undefined
}
