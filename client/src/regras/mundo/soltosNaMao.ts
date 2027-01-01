/** O NAVIO E O MONSTRO NA MÃO: mover, tamanho, trocar um pelo outro, copiar e apagar. O primeiro toque guarda a lista inteira na cena, onde cada um está. */
import type { LigaDoMundo, MundoDaCena, SoltoDoMar } from '../../types/mapa/mundo'
import { entre } from './base'
import { ESCALA_MAXIMA, ESCALA_MINIMA, naFolha } from './leitura'
import type { Forma, Mudanca } from './naMao'
import { LARGURA_DO_SOLTO, NOME_DO_SOLTO, SOLTOS_MAXIMOS, listaDeSoltos, naAgua } from './soltos'
import type { Mundo } from './tipos'

const PRECISA_DE_AGUA = 'O navio e o monstro ficam na água.'
const raioDo = ({ qual, escala }: SoltoDoMar): number => LARGURA_DO_SOLTO[qual] * escala / 2
/** O desenho sobe do ponto onde está: o círculo fica no meio dele. */
export const formaDoSolto = (q: SoltoDoMar): Forma => ({ nome: NOME_DO_SOLTO[q.qual], feitio: 'disco', pts: [q.x, q.y], raio: raioDo(q), alcas: [], pode: { mover: true, crescer: true, copiar: true, apagar: true } })
/** Os que estão debaixo do mouse. O que a folha não mostra não se pega. */
export const soltosEm = (mundo: Mundo, ligas: Record<LigaDoMundo, boolean>, x: number, y: number, fino: number): { q: SoltoDoMar; d: number }[] =>
  mundo.soltos.flatMap((q) => { const d = Math.hypot(q.x - x, q.y - y); return (q.qual === 'navio' ? ligas.navios : ligas.monstros) && d < Math.max(raioDo(q), fino) ? [{ q, d }] : [] })

function mudado(q: SoltoDoMar, m: Mudanca): SoltoDoMar {
  const noPapel = (v: number): number => Math.round(naFolha(v) * 2) / 2, comEscala = (escala: number): SoltoDoMar => ({ ...q, escala: entre(Math.round(escala * 1000) / 1000, ESCALA_MINIMA, ESCALA_MAXIMA) })
  if (m.tipo === 'andou') return { ...q, x: noPapel(q.x + m.dx), y: noPapel(q.y + m.dy) }
  if (m.tipo === 'cresceu') return comEscala(q.escala * m.fator)
  if (m.tipo !== 'trocou') return q
  return m.solto ? { ...q, qual: m.solto } : m.raio === undefined ? q : comEscala(m.raio * 2 / LARGURA_DO_SOLTO[q.qual])
}
export function mexerNoSolto(cena: MundoDaCena, mundo: Mundo, id: string, m: Mudanca): MundoDaCena | { erro: string } | null {
  const lista = listaDeSoltos(cena, mundo), era = lista.find((q) => q.id === id)
  if (!era) return null
  const novo = mudado(era, m)
  return naAgua(mundo, novo.x, novo.y) ? { ...cena, soltos: lista.map((q) => (q === era ? novo : q)) } : { erro: PRECISA_DE_AGUA }
}
export const apagarSolto = (cena: MundoDaCena, mundo: Mundo, id: string): MundoDaCena => ({ ...cena, soltos: listaDeSoltos(cena, mundo).filter((q) => q.id !== id) })
/** A cópia nasce do lado em que houver água. */
export function copiarSolto(cena: MundoDaCena, mundo: Mundo, id: string, novoId: (tipo: string) => string): { cena: MundoDaCena; id: string } | { erro: string } | null {
  const lista = listaDeSoltos(cena, mundo), era = lista.find((q) => q.id === id)
  if (!era) return null
  if (lista.length >= SOLTOS_MAXIMOS) return { erro: `Já há ${SOLTOS_MAXIMOS} navios e monstros neste mapa.` }
  const longe = raioDo(era) * 2 + 6, lado = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => mudado(era, { tipo: 'andou', dx: x * longe, dy: y * longe })).find((q) => naAgua(mundo, q.x, q.y))
  if (!lado) return { erro: 'Não há água livre ao lado para a cópia.' }
  const novo = { ...lado, id: novoId(era.qual) }
  return { cena: { ...cena, soltos: [...lista, novo] }, id: novo.id }
}
