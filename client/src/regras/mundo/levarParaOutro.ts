/**
 * OUTRO MUNDO COM O QUE ELE FEZ: sortear de novo troca o continente, e o que é dele vem junto: o que riscou e pintou, os lugares que pôs ou em que
 * mexeu (com nome, nota, segredo e a cena ligada), as estradas entre eles e os reinos que batizou. A viagem recomeça: o chão que o grupo conhecia
 * era do outro mundo.
 */
import type { GestoDoMundo, MundoDaCena } from '../../types/mapa/mundo'
import { GROSSA, celula } from './base'
import { nomesPresos } from './naMao'
import { soltosNoOutro } from './soltos'
import type { Lugar, Mundo } from './tipos'

/** O que é desenho no papel vale em qualquer continente. O resto cita um lugar ou um reino, e precisa achar o de lá. */
const DO_CHAO: readonly GestoDoMundo['tipo'][] = ['terra', 'mar', 'aplainar', 'clima', 'serra', 'rio', 'lago', 'ilha', 'vulcao', 'separar']
/** A cidade sorteada que nasceria embaixo de uma dele sai, em `u`. */
const EM_CIMA = 40
/** Até onde um nome de mar, serra ou mata procura o parecido mais perto, em `u`. */
const NOME_PERTO = 700

const comAlgo = (o: object | undefined): boolean => o !== undefined && Object.keys(o).length > 0
export const temCoisaDele = (c: MundoDaCena): boolean => comAlgo(c.gestos) || [c.nomes, c.reinos, c.segredos, c.pinos, c.brasoes, c.sementesDasCidades].some(comAlgo) || c.soltos !== undefined || Object.values(c.notas ?? {}).some(Boolean)

/** A ilha, o lago e a floresta que ele moveu são recortes deste mundo: no outro viram a ilha, o lago e a mancha de clima do mesmo lugar e tamanho. */
function noChaoDeLa(g: GestoDoMundo): GestoDoMundo[] {
  if (g.tipo !== 'pedaco' && g.tipo !== 'mata') return DO_CHAO.includes(g.tipo) ? [g] : []
  if (g.fora) return []
  const { x, y } = g, raio = Math.max(1, Math.round(g.raio * g.escala))
  return [g.tipo === 'mata' ? { tipo: 'clima', pts: [x, y], raio, bioma: g.bioma } : g.qual === 'ilha' ? { tipo: 'ilha', x, y, raio } : { tipo: 'lago', x, y, raio, a: 0.4 }]
}
/** O primeiro passo: o mundo novo já com o desenho dele, para saber onde há terra e quem está por perto. */
export const comODesenhoDele = (antes: MundoDaCena, de: Mundo, novo: MundoDaCena): MundoDaCena => ({ ...novo, gestos: (antes.gestos ?? []).flatMap(noChaoDeLa), nomes: nomesPresos(de, { gestos: antes.gestos }) })

type NoPapel = { x: number; y: number } | { pts: Float32Array }
const meio = (q: NoPapel): [number, number] => ('pts' in q ? [q.pts[Math.floor(q.pts.length / 4) * 2], q.pts[Math.floor(q.pts.length / 4) * 2 + 1]] : [q.x, q.y])
function maisPerto<T extends NoPapel>(livres: ReadonlySet<T>, q: NoPapel, longe: number): T | undefined {
  const [x, y] = meio(q)
  let melhor: T | undefined, d = longe
  for (const v of livres) { const [a, b] = meio(v), e = Math.hypot(a - x, b - y); if (e < d) { d = e; melhor = v } }
  return melhor
}
/** O lugar que cairia na água vai para a terra mais perto. */
function emTerra({ terra, lago }: Mundo, { x, y }: Lugar): [number, number] {
  const k0 = celula(GROSSA, x, y), { w, passo } = GROSSA
  if (terra[k0] > 0 && !lago[k0]) return [Math.round(x), Math.round(y)]
  let melhor = k0, d = Infinity
  for (let k = 0; k < terra.length; k += 1) if (terra[k] > passo && !lago[k]) { const e = Math.hypot(k % w - k0 % w, Math.floor(k / w) - Math.floor(k0 / w)); if (e < d) { d = e; melhor = k } }
  return [Math.round((melhor % w + 0.5) * passo), Math.round((Math.floor(melhor / w) + 0.5) * passo)]
}
const comAsChavesDeLa = <V>(o: Readonly<Record<string, V>> | undefined, chave: (k: string) => string | undefined): Record<string, V> | undefined => { const l = Object.entries(o ?? {}).flatMap(([k, v]) => { const nova = chave(k); return nova === undefined ? [] : [[nova, v] as const] }); return l.length ? Object.fromEntries(l) : undefined } // `as const`: o par tem dois lados, e não é lista

/** O segundo passo: `base` é o que `comODesenhoDele` deu, e `para`, o mundo dele já erguido. */
export function levarParaOutro(antes: MundoDaCena, de: Mundo, base: MundoDaCena, para: Mundo, novoId: (tipo: string) => string): MundoDaCena {
  const { gestos = [], nomes = {}, notas = {} } = antes
  const citados = new Set([...Object.keys(nomes), ...Object.keys(notas).filter((id) => notas[id]), ...[antes.segredos, antes.pinos, antes.sementesDasCidades].flatMap((o) => Object.keys(o ?? {})), ...gestos.flatMap((g) => (g.tipo === 'lugar' || g.tipo === 'mover' ? [g.id] : g.tipo === 'estrada' && !g.fora ? [g.a, g.b] : []))])
  // O sorteado em que ele mexeu passa a ser dele: no mundo novo, aquele número pode ser de outro.
  const ids = new Map<string, string>(), postos: Extract<GestoDoMundo, { tipo: 'lugar' }>[] = [], doLugar: Record<string, string> = {}
  for (const l of de.lugares) if (citados.has(l.id)) { const id = l.dele && gestos.some((g) => g.tipo === 'lugar' && g.id === l.id) && l.id.startsWith('lugar-') ? l.id : novoId('lugar'), [x, y] = emTerra(para, l); ids.set(l.id, id); doLugar[id] = l.nome; postos.push({ tipo: 'lugar', id, qual: l.tipo, x, y }) }
  const embaixo = para.lugares.filter((q) => postos.some((p) => Math.hypot(p.x - q.x, p.y - q.y) < EM_CIMA)).map((q): GestoDoMundo => ({ tipo: 'tirar', id: q.id }))

  const dosReinos = new Map<number, number>(), livres = new Set(para.reinos.lista), tocado = (id: number): boolean => antes.reinos?.[id] !== undefined || antes.brasoes?.[id] !== undefined || nomes[`reino-${id}`] !== undefined || gestos.some((g) => g.tipo === 'fronteira' && g.reino === id)
  for (const r of de.reinos.lista) if (tocado(r.id)) { const m = maisPerto(livres, r, Infinity); if (m) { dosReinos.set(r.id, m.id); livres.delete(m) } }
  const reinoDeLa = (id: string): string | undefined => { const r = dosReinos.get(Number(id)); return r === undefined ? undefined : String(r) }

  const daTerra: Record<string, string> = {}
  for (const tipo of ['mares', 'serras', 'regioes', 'rios'] as const) { // `as const`: trava os nomes dos campos
    const sem = new Set<NoPapel & { id: string }>(para.geografia[tipo].filter((q) => base.nomes?.[q.id] === undefined))
    for (const q of de.geografia[tipo]) if (nomes[q.id] !== undefined && base.nomes?.[q.id] === undefined) { const m = maisPerto(sem, q, NOME_PERTO); if (m) { daTerra[m.id] = q.nome; sem.delete(m) } }
  }
  const estradas = gestos.flatMap((g): GestoDoMundo[] => { if (g.tipo === 'fronteira') { const reino = dosReinos.get(g.reino); return reino === undefined ? [] : [{ ...g, reino }] } const a = g.tipo === 'estrada' ? ids.get(g.a) : undefined, b = g.tipo === 'estrada' ? ids.get(g.b) : undefined; return g.tipo === 'estrada' && a && b ? [{ ...g, a, b }] : [] })
  const doMesmoLugar = (id: string): string | undefined => ids.get(id), leva = {
    nomes: { ...base.nomes, ...daTerra, ...comAsChavesDeLa(nomes, (id) => (id === 'titulo' || id === 'subtitulo' ? id : id.startsWith('reino-') && dosReinos.has(Number(id.slice(6))) ? `reino-${reinoDeLa(id.slice(6))}` : undefined)), ...doLugar },
    notas: comAsChavesDeLa(notas, doMesmoLugar), segredos: comAsChavesDeLa(antes.segredos, doMesmoLugar), pinos: comAsChavesDeLa(antes.pinos, doMesmoLugar), sementesDasCidades: comAsChavesDeLa(antes.sementesDasCidades, doMesmoLugar),
    reinos: comAsChavesDeLa(antes.reinos, reinoDeLa), brasoes: comAsChavesDeLa(antes.brasoes, reinoDeLa), pecas: antes.pecas,
  }
  const soltos = soltosNoOutro(antes, de, para, novoId)
  const { pinos: _pinos, brasoes: _brasoes, sementesDasCidades: _sementes, ...limpa } = base
  return { ...limpa, gestos: [...(base.gestos ?? []), ...embaixo, ...postos, ...estradas], ...(soltos && { soltos }), ...Object.fromEntries(Object.entries(leva).filter(([, v]) => v !== undefined)) }
}
