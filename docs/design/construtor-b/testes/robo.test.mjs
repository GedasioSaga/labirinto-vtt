/**
 * O ROBÔ: trezentos gestos sorteados com semente fixa, como quem não sabe o que quer. Depois de cada um: nada em cima de
 * nada, toda casa com rua, o trancado no lugar, o mexido à mão de pé. No fim, desfazer tudo volta ao começo.
 * Rodar: node --test docs/design/construtor-b/testes/
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sorte } from '../../cidades/fonte/contas.js'
import { conferir } from '../fonte/conferir.js'
import * as G from '../fonte/gestos.js'
import { roda } from '../fonte/geometria.js'
import { LISTA_DOS_USOS, acharCoisa } from '../fonte/modelo.js'
import { passosDaCidade, terrenoVazio } from '../fonte/terreno.js'

/** `SEMENTE=12 node --test ...` sorteia outra partida. */
const SEMENTE = Number(process.env.SEMENTE || 7)
const GESTOS = 300
/** O gesto tem de responder em 50 ms; o teste roda junto com outras coisas na máquina, por isso mede o do meio e dá folga ao pior. */
const [MEIO_ATE, PIOR_ATE] = [50, 400]

function robo(semente) {
  let k = 0
  const q = () => { k += 1; return sorte(semente, k, 5) }
  const um = (lista) => lista[Math.floor(q() * lista.length)]
  const lugar = () => [130 + q() * 260, 60 + q() * 270]
  const forma = () => { const [x, y] = lugar(); const r = 14 + q() * 26; return roda(x, y, r, 7).map(([a, b]) => [a + (q() - 0.5) * r * 0.7, b + (q() - 0.5) * r * 0.7]) }
  const traco = (n = 3) => { const [x, y] = lugar(); return Array.from({ length: n }, (_, i) => [x + i * (6 + q() * 8), y + (q() - 0.5) * 22]) }
  const daMao = (e) => e.casas.filter((c) => c.mao && !c.tranca)
  const refDe = (e, tipos) => { const tipo = um(tipos); const lista = G.listaDe(e, tipo); return lista.length ? { tipo, id: um(lista).id } : null }
  const gestos = [
    ['forma', 5, (e) => G.desenharArea(e, forma(), { uso: um(LISTA_DOS_USOS), curva: q() < 0.5, tracado: um(['torto', 'torto', 'grade', 'anel']) })],
    ['rua', 4, (e) => G.novaRua(e, traco(), { largura: 2 + q() * 3, comCasas: q() < 0.6 })],
    ['grade', 1, (e) => { const [x, y] = lugar(); return G.ruasEmGrade(e, [x, y, x + 40 + q() * 30, y + 30 + q() * 30], { giro: q() }) }],
    ['ponto', 8, (e) => { const ref = refDe(e, ['area', 'rua', 'muro', 'agua']); if (!ref) return null; const p = G.pontosDe(e, ref); const i = Math.floor(q() * p.length); return G.puxarPonto(e, ref, i, p[i][0] + (q() - 0.5) * 24, p[i][1] + (q() - 0.5) * 24) }],
    ['casa', 5, (e) => { const [x, y] = lugar(); return G.novaCasa(e, um(['casa', 'sobrado', 'casarao', 'loja', 'oficina']), x, y, { giro: q() * 6 }) }],
    ['mover', 9, (e) => (e.casas.length ? G.pousarCasa(e, um(e.casas).id, ...lugar(), q() * 6) : null)],
    ['girar', 4, (e) => { const ref = refDe(e, ['casa', 'casa', 'objeto', 'area']); return ref && G.girar(e, [ref], (q() - 0.5) * 2) }],
    ['trancar', 4, (e) => (daMao(e).length ? G.mudarCasa(e, um(daMao(e)).id, { tranca: true }) : null)],
    ['crescer', 3, (e) => (e.casas.length ? G.mudarCasa(e, um(e.casas).id, { w: 4 + q() * 7, d: 4 + q() * 6 }) : null)],
    ['gente', 4, (e) => G.pintarGente(e, traco(), 8, q() < 0.5 ? 2 : -2, (c) => c.moradores ?? 4)],
    ['plantar', 4, (e) => G.plantar(e, traco(), 2 + q() * 8, um(['arvore', 'pinheiro', 'moita', 'rocha']), q())],
    ['apagar', 5, (e) => { const ref = refDe(e, ['casa', 'rua', 'objeto', 'area', 'muro']); return ref && G.apagar(e, [ref]) }],
    ['borracha', 3, (e) => G.apagarComPincel(e, traco(2), 3 + q() * 5, q() < 0.5 ? 'verde' : 'tudo')],
    ['refazer', 6, (e) => { if (!e.casas.length) return null; const c = um(e.casas); return G.refazerQuarteirao(e, c.x, c.y) }],
    ['uso', 4, (e) => (e.areas.length ? G.mudarArea(e, um(e.areas).id, { uso: um(LISTA_DOS_USOS) }) : null)],
    ['copiar', 3, (e) => { const ref = refDe(e, ['casa', 'casa', 'objeto', 'area']); return ref && G.colar(e, G.copiar(e, [ref]), ...lugar()) }],
    ['muro', 1, (e) => G.novoMuro(e, traco(4))],
    ['agua', 1, (e) => G.novaAgua(e, traco(3), { raio: 2 + q() * 2 })],
    ['trecho', 2, (e) => { const ruas = e.ruas.filter((r) => r.dona === undefined && !r.feitio); if (!ruas.length) return null; const r = um(ruas); return G.apagarTrecho(e, r.id, ...r.p[0]) }],
  ]
  const peso = gestos.reduce((s, g) => s + g[1], 0)
  return { q, sortear: () => { let r = q() * peso; return gestos.find((g) => (r -= g[1]) < 0) || gestos[0] } }
}

const cidade = () => passosDaCidade().reduce((e, passo) => passo(e)?.estado || e, terrenoVazio())

for (const [onde, comeco] of [['no terreno vazio', terrenoVazio], ['na cidade pronta', cidade]]) test(`trezentos gestos ${onde}: nada em cima de nada, o dele fica, e desfazer volta ao começo`, () => {
  const r = robo(SEMENTE)
  const inicio = comeco()
  const pilha = [inicio]
  const antes = JSON.stringify(inicio)
  const conta = {}
  const tempos = []
  let presas = new Map()
  for (let n = 0; n < GESTOS; n += 1) {
    const estado = pilha.at(-1)
    if (pilha.length > 2 && r.q() < 0.08) { pilha.pop(); presas = new Map(pilha.at(-1).casas.filter((c) => c.tranca).map((c) => [c.id, c])); conta.desfazer = (conta.desfazer || 0) + 1; continue }
    const [nome, , fazer] = r.sortear()
    const desde = performance.now()
    const feito = fazer(estado)
    tempos.push([performance.now() - desde, nome])
    conta[nome] = (conta[nome] || 0) + (feito ? 1 : 0)
    if (!feito) continue
    const novo = feito.estado
    const erros = conferir(novo).filter((e) => !e.startsWith('casa dele sem rua'))
    assert.deepEqual(erros, [], `gesto ${n} (${nome})`)
    for (const [id, c] of presas) { const a = acharCoisa(novo, { tipo: 'casa', id }); assert.ok(a && a.x === c.x && a.y === c.y && a.giro === c.giro, `gesto ${n} (${nome}): a casa trancada ${id} saiu do lugar`) }
    // O que ele fez à mão só sai quando é ele que apaga.
    if (!['apagar', 'borracha'].includes(nome)) for (const c of estado.casas) if (c.mao) assert.ok(acharCoisa(novo, { tipo: 'casa', id: c.id }), `gesto ${n} (${nome}): a casa ${c.id}, feita à mão, sumiu`)
    if (nome === 'trancar') for (const c of novo.casas) if (c.tranca) presas.set(c.id, c)
    for (const id of [...presas.keys()]) if (!acharCoisa(novo, { tipo: 'casa', id })) presas.delete(id)
    pilha.push(novo)
  }
  const fim = pilha.at(-1)
  assert.equal(JSON.stringify(pilha[0]), antes, 'desfazer tudo não voltou ao começo')
  tempos.sort((a, b) => a[0] - b[0])
  const [meio, p95, pior] = [0.5, 0.95, 1].map((f) => tempos[Math.min(tempos.length - 1, Math.floor(tempos.length * f))])
  console.log(`${fim.casas.length} casas, ${fim.casas.filter((c) => c.mao).length} à mão, ${presas.size} trancadas, ${conferir(fim).length} dele sem rua; gesto: meio ${meio[0].toFixed(0)} ms, p95 ${p95[0].toFixed(0)} ms (${p95[1]}), pior ${pior[0].toFixed(0)} ms (${pior[1]})`, JSON.stringify(conta))
  assert.ok(meio[0] < MEIO_ATE, `gesto do meio levou ${meio[0].toFixed(0)} ms`)
  assert.ok(pior[0] < PIOR_ATE, `o pior gesto (${pior[1]}) levou ${pior[0].toFixed(0)} ms`)
})
