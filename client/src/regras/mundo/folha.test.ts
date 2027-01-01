// @vitest-environment node
/**
 * NADA DO QUE A JOGADORA NÃO CONHECE CHEGA A ELA, nem de lado: o tamanho, a contagem e a ordem também contam. A prova é trocar
 * tudo o que é desconhecido num mundo e exigir a mesma mensagem, letra por letra.
 */
import { expect, it } from 'vitest'
import { GROSSA, FINA, celula } from './base'
import { chaoDoGrupo } from './conhecido'
import { deFabrica, escolhasDoPronto, ligasDe, PRONTOS } from './escolhas'
import { type OQueVai, folhaDaJogadora, mundoDaFolha } from './folha'
import { folhaDoFio, folhaParaOFio } from './folhaNoFio'
import { fazerMundo } from './mundo'
import type { Mundo } from './tipos'

const ISCA = 'NAO-PODE-SAIR'
/** Um pedaço do meio do maior mar: o tamanho dele inteiro não pode sair. */
const RAIO_DO_MAR = 60
const opcoes = (m: Mundo, chao: Uint8Array): OQueVai => ({ chao, segredos: {}, pele: 77, estilo: 'ilustrado', ligas: ligasDe(), brasoes: Object.fromEntries(m.reinos.lista.map((r) => [r.id, 'data:image/webp;base64,AAAA'])) })

/** O mesmo mundo com tudo o que é desconhecido trocado: chão, donos, nomes, números de ordem, semente e quantos há de cada coisa. */
function outroPorFora(m: Mundo, chao: Uint8Array): Mundo {
  const o = structuredClone(m), { w, passo } = GROSSA, em = (x: number, y: number) => chao[celula(GROSSA, x, y)] === 1
  const donos = new Set([...chao.keys()].filter((k) => chao[k] && m.terra[k]).map((k) => m.reinos.de[k])), novoId = (r: number) => (r < 0 ? r : r + 5)
  o.semente = 1; o.escolhas = { ...o.escolhas, reinos: 3, cidades: 0, vulcoes: 9, sotaque: 'areia' }; o.subtitulo = ISCA; o.corte = m.corte; o.batismo = m.geografia
  for (let k = 0; k < chao.length; k += 1) {
    o.reinos.de[k] = novoId(m.reinos.de[k])
    if (chao[k]) continue
    o.terra[k] = m.terra[k] ? 0 : 60; o.altura[k] = 900; o.serra[k] = 0.9; o.T[k] = -20; o.bioma[k] = 7; o.lago[k] = 1; o.mar[k] = 5; o.reinos.de[k] = 11
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) o.nota[(Math.floor(k / w) * 3 + j) * FINA.w + (k % w) * 3 + i] = m.terra[k] ? -0.1 : 0.1
  }
  o.reinos.lista = [...o.reinos.lista.map((r) => ({ ...r, id: novoId(r.id), area: 1, folga: 1, x: 5, y: 5, nome: donos.has(r.id) ? r.nome : ISCA })), { ...o.reinos.lista[0], id: 99, nome: ISCA }].reverse()
  o.lugares = [{ ...m.lugares[0], id: 'novo', x: passo, y: passo, nome: ISCA }, ...o.lugares.map((l) => (em(l.x, l.y) && l.tipo !== 'misterio' ? l : { ...l, nome: ISCA, x: em(l.x, l.y) ? l.x + 3 : l.x }))].reverse()
  o.rios = o.rios.map((r, i) => ({ ...r, id: i + 40, nos: [], pts: r.pts.map((v, j) => (em(r.pts[j - (j % 2)], r.pts[j - (j % 2) + 1]) ? v : 3)) })).reverse()
  o.rotas = o.rotas.map((r) => ({ ...r, km: 1, dias: 1 })).reverse()
  const g = o.geografia, fora = g.regioes.length
  g.mares = g.mares.map((q) => (em(q.x, q.y) ? { ...q, folga: q.folga > RAIO_DO_MAR ? 400 : q.folga } : { ...q, nome: ISCA, folga: 400 })).reverse()
  g.serras = g.serras.map((q) => ({ ...q, id: ISCA, pts: q.pts.map((v, j) => (em(q.pts[j - (j % 2)], q.pts[j - (j % 2) + 1]) ? v : 4)) })).reverse()
  g.regiaoDe = g.regiaoDe.map((r, k) => (r < 0 ? r : chao[k] ? fora - 1 - r : 0))
  g.regioes = g.regioes.map((q) => ({ ...q, area: 9_999, x: 1, y: 1, folga: 1, id: ISCA })).reverse()
  o.vulcoes = [{ id: ISCA, x: 9, y: 9, r: 40, semente: 3 }, ...o.vulcoes.map((v) => ({ ...v, id: ISCA, semente: 5 }))]
  return o
}

it('dois mundos que só diferem no que o grupo não conhece mandam a mesma folha', { timeout: 60_000 }, async () => {
  const m = fazerMundo({ semente: 20265, escolhas: deFabrica() }), misterio = m.lugares.find((l) => l.tipo === 'misterio'), [reino] = m.reinos.lista, [mar] = m.geografia.mares
  if (!misterio) throw new Error('este mundo devia ter um lugar misterioso')
  const chao = chaoDoGrupo(m, { conhecido: [{ tipo: 'abriu', pts: [misterio.x, misterio.y, reino.x, reino.y], raio: 150 }, { tipo: 'abriu', pts: [mar.x, mar.y], raio: RAIO_DO_MAR }, { tipo: 'fechou', pts: [reino.x + 60, reino.y], raio: 30 }] })
  const fio = await folhaParaOFio(folhaDaJogadora(m, opcoes(m, chao))), outro = outroPorFora(m, chao)
  expect(await folhaParaOFio(folhaDaJogadora(outro, { ...opcoes(m, chao), brasoes: Object.fromEntries(outro.reinos.lista.map((r) => [r.id, 'data:image/webp;base64,AAAA'])) }))).toBe(fio)
  const lida = await folhaDoFio(fio), { chao: _c, nota: _n, ...escrita } = lida
  expect(lida.lugares.length).toBeGreaterThan(2)
  expect(lida.estradas.length).toBeGreaterThan(0)
  expect(lida.mares.length).toBeGreaterThan(0)
  expect(lida.reinos.some((r) => r.nome && r.brasao)).toBe(true)
  expect(JSON.stringify(escrita)).not.toContain(misterio.nome)
  expect(JSON.stringify(mundoDaFolha(lida).lugares)).not.toContain(misterio.id)
})

it('a folha volta inteira do outro lado, e um planeta todo revelado cabe em 400 KB', { timeout: 60_000 }, async () => {
  const planeta = PRONTOS.find((p) => p.id === 'planeta')
  if (!planeta) throw new Error('falta o planeta pronto')
  const m = fazerMundo({ semente: planeta.semente, escolhas: escolhasDoPronto(planeta) }), folha = folhaDaJogadora(m, opcoes(m, chaoDoGrupo(m, { conhecido: [{ tipo: 'tudo' }] }))), fio = await folhaParaOFio(folha)
  expect(await folhaDoFio(fio)).toEqual(folha)
  expect(fio.length).toBeLessThan(400_000)
  const dela = mundoDaFolha(folha)
  // Sem papel em branco para onde fugir, o título e a legenda ficam nos cantos do mapa do mestre, e não em cima da terra.
  for (const w of [m, fazerMundo({ semente: 20265, escolhas: deFabrica() }), fazerMundo({ semente: 1234, escolhas: deFabrica() })]) expect(mundoDaFolha(folhaDaJogadora(w, opcoes(w, chaoDoGrupo(w, { conhecido: [{ tipo: 'tudo' }] })))).pecas).toEqual(w.pecas)
  // Com tudo revelado, a terra dela é a dele: a costa não anda por causa do arredondamento.
  expect(dela.terra.filter((v, k) => v > 0 !== m.terra[k] > 0).length).toBe(0)
  expect(dela.reinos.lista.map((r) => r.area).reduce((a, b) => a + b, 0)).toBe(m.reinos.de.filter((r, k) => r >= 0 && m.terra[k] > 0).length)
})
