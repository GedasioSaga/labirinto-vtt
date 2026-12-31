// @vitest-environment node
/**
 * O MUNDO DO PROGRAMA É O DO PROTÓTIPO APROVADO: `__fixtures__/prototipo.json` guarda a impressão digital de cada mundo feita
 * pelo código de lá (os oito prontos e dois com desenho à mão). Mudou um número daqui, mudou o mapa de quem já tem um.
 */
import { expect, it } from 'vitest'
import { deFabrica } from './escolhas'
import { fazerMundo } from './mundo'
import prototipo from './__fixtures__/prototipo.json'
import { abrir } from './receita'
import type { Mundo } from './tipos'

/** Um número que muda se qualquer parte do mundo mudar. */
function resumo(m: Mundo): number {
  let h = 2166136261
  const por = (v: number) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619) }
  for (const c of [m.nota, m.altura, m.bioma, m.reinos.de]) for (let i = 0; i < c.length; i += 7) por(c[i])
  for (const r of m.rios) for (const v of r.pts) por(v)
  for (const e of [...m.estradas, ...m.rotas]) for (const v of e.pts) por(v)
  const texto = JSON.stringify([m.titulo, m.lugares, m.reinos.lista, m.geografia.mares, m.pecas, m.vulcoes])
  for (let i = 0; i < texto.length; i += 1) por(texto.charCodeAt(i))
  return h >>> 0
}

it('a mesma receita dá o mesmo mundo do protótipo, com e sem desenho à mão', { timeout: 120_000 }, () => {
  const vistos = prototipo.map(({ nome, receita }) => {
    const lida = abrir(receita)
    if (lida.erro !== undefined) return { nome, resumo: lida.erro }
    const { gestos, nomes, reinos, pecas } = lida.feito
    return { nome, resumo: resumo(fazerMundo({ semente: lida.semente, escolhas: lida.escolhas, gestos, ajustes: { nomes, reinos, pecas } })) }
  })
  expect(vistos).toEqual(prototipo.map(({ nome, resumo: esperado }) => ({ nome, resumo: esperado })))
})

it('um traço do mestre não troca nome nem lugar do que já existia', { timeout: 60_000 }, () => {
  const receita = { semente: 20265, escolhas: deFabrica() }, antes = fazerMundo(receita)
  const depois = fazerMundo({ ...receita, gestos: [{ tipo: 'terra', pts: [160, 160, 230, 190], raio: 30 }] })
  expect(depois.lugares.map((l) => [l.id, l.tipo, l.nome, l.x, l.y])).toEqual(antes.lugares.map((l) => [l.id, l.tipo, l.nome, l.x, l.y]))
  expect(depois.reinos.lista.map((r) => [r.id, r.nome, r.cor, r.tema])).toEqual(antes.reinos.lista.map((r) => [r.id, r.nome, r.cor, r.tema]))
})
