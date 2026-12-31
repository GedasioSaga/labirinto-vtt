// Seis testes, no node, sem tela: node --test docs/design/pinos/fonte/conta/pinos.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { procurar } from './busca.js'
import { encher, jogoNovo, mundoDeExemplo } from './exemplo.js'
import { criarHistorico } from './historico.js'
import { juntar, leque, raioDoMonte } from './juntar.js'
import { apagar, cravar, criarMapa, estiloDe, mover, mudar, progresso } from './mapa.js'
import { estadoDoMestre, estadoPara, recorte } from './quemve.js'
import { MODELOS, acontecer, fraseDaRegra, novaRegra, novoFazer, regrasDoModelo } from './regras.js'

const mundoCom = (...pinos) => {
  let mapa = criarMapa()
  const ids = pinos.map(([qual, x, y, extra, cena = 'vila']) => { const r = cravar(mapa, qual, cena, x, y, extra); mapa = r.mapa; return r.id })
  const jogo = jogoNovo()
  for (const p of Object.values(jogo.pessoas)) { p.x = 20; p.y = 20 }
  return { mundo: { semente: 3, mapa, jogo }, ids }
}
const tipos = (efeitos) => efeitos.map((e) => e.tipo)

test('juntar em monte: ninguém some, a ordem não muda nada e o leque não encavala', () => {
  const { mapa } = encher(mundoDeExemplo(), 'vila', 300)
  const pinos = mapa.ordem.map((id) => mapa.pinos[id]).filter((p) => p.cena === 'vila')
  let antes = 0
  for (const escala of [16, 32, 64, 128]) {
    const grupos = juntar(pinos, raioDoMonte(escala, 300))
    assert.deepEqual(grupos.flatMap((g) => g.ids).sort(), pinos.map((p) => p.id).sort())
    assert.deepEqual(juntar([...pinos].reverse(), raioDoMonte(escala, 300)), grupos)
    assert.ok(grupos.length > antes, `de perto há mais pinos soltos (${escala}: ${grupos.length})`)
    antes = grupos.length
  }
  assert.ok(juntar(pinos, raioDoMonte(32, 300)).length < 100, 'com o mapa inteiro na tela, 300 pinos viram menos de cem montes')
  const solto = juntar(pinos, raioDoMonte(16, 300)).find((g) => g.ids.length > 2).ids[1]
  assert.ok(juntar(pinos, raioDoMonte(16, 300), new Set([solto])).some((g) => g.ids.length === 1 && g.ids[0] === solto), 'o pino aberto não entra em monte')
  for (const n of [2, 5, 9, 14, 30]) { const l = leque(n); l.forEach((a, i) => l.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 36, `leque de ${n}`))) }
})

test('os blocos: disparam quando algo muda, uma vez só quando pedido, em corrente, e viram frase', () => {
  const { mundo, ids: [bau, runa, depois] } = mundoCom(['tesouro', 10, 10], ['emboscada', 5, 5], ['algo', 30, 5, { escondido: true, acharA: 0 }])
  mundo.mapa = mudar(mundo.mapa, [depois], { regras: [{ ...novaRegra('depois', [novoFazer('aparecer'), novoFazer('aviso')]), quando: { tipo: 'depois', pino: bau } }] })
  let r = acontecer(mundo, { tipo: 'tocar', pino: bau, quem: 'azul' })
  assert.deepEqual(tipos(r.efeitos), ['cartao', 'som', 'item', 'aparecer', 'aviso'])
  assert.ok(r.mundo.jogo.pessoas.azul.tem.includes('Bolsa de moedas') && r.mundo.jogo.usados[bau])
  assert.equal(estadoPara(r.mundo, r.mundo.mapa.pinos[depois], 'roxa'), 'novo', 'o segundo pino apareceu para todos')
  assert.equal(mundo.jogo.usados[bau], undefined, 'o mundo de antes não muda')
  assert.deepEqual(acontecer(r.mundo, { tipo: 'tocar', pino: bau, quem: 'verde' }).efeitos, [], 'o baú só abre uma vez')
  // A armadilha escondida: passar longe não dispara, entrar dispara, ficar perto não dispara de novo.
  r = acontecer(mundo, { tipo: 'andar', quem: 'verde', x: 8, y: 5 })
  assert.deepEqual(r.efeitos, [])
  assert.equal(estadoPara(r.mundo, r.mundo.mapa.pinos[runa], 'verde'), null)
  r = acontecer(r.mundo, { tipo: 'andar', quem: 'verde', x: 5.6, y: 5 })
  assert.deepEqual(tipos(r.efeitos), ['aparecer', 'som', 'cartao', 'batalha', 'aviso'])
  assert.deepEqual(r.efeitos.find((e) => e.tipo === 'aviso').para, [], 'o aviso é só do mestre')
  assert.deepEqual(acontecer(r.mundo, { tipo: 'andar', quem: 'verde', x: 5.2, y: 5 }).efeitos, [])
  // Sem o "só uma vez", ficar perto não repete; sair e voltar repete.
  const sino = mundoCom(['som', 5, 5]).mundo
  let volta = { mundo: sino }
  const passos = [6, 5.5, 5, 12, 6].map((x) => { volta = acontecer(volta.mundo, { tipo: 'andar', quem: 'azul', x, y: 5 }); return volta.efeitos.length })
  assert.deepEqual(passos, [1, 0, 0, 0, 1])
  // Tempo: dispara ao passar da hora, nunca duas vezes.
  const alarme = mundoCom(['algo', 10, 10, { regras: [{ ...novaRegra('minutos', [novoFazer('aviso')]), quando: { tipo: 'minutos', minutos: 10 } }] }]).mundo
  r = acontecer(alarme, { tipo: 'tempo', minutos: 9 })
  assert.equal(r.efeitos.length, 0)
  r = acontecer(r.mundo, { tipo: 'tempo', minutos: 5 })
  assert.equal(r.efeitos.length, 1)
  assert.equal(acontecer(r.mundo, { tipo: 'tempo', minutos: 50 }).efeitos.length, 0)
  const regra = novaRegra('perto', [novoFazer('cartao'), novoFazer('som')], { uma: true })
  assert.equal(fraseDaRegra(regra, mundo.mapa, 'vila'), 'Assim que alguém chegar a 3 casas, mostrar o cartão e tocar o sino, só uma vez.')
  for (const id of Object.keys(MODELOS)) assert.ok(regrasDoModelo(id).length > 0, id)
})

test('quem vê: cada pessoa recebe só o seu, e o segredo do mestre não sai no recorte dela', () => {
  const { mundo, ids: [todos, so, tem, meu, oculto, fechado] } = mundoCom(['algo', 10, 10, { nome: 'Aberto', nomeMeu: 'SEGREDO um', texto: 'SEGREDO dois' }], ['pista', 11, 11, { quem: { modo: 'alguns', pessoas: ['verde'], tem: '' } }], ['pista', 12, 12, { quem: { modo: 'tem', pessoas: [], tem: 'percepção' } }], ['nota', 13, 13, { nome: 'SEGREDO três' }], ['tesouro', 14, 14, { nome: 'SEGREDO quatro', escondido: true, acharA: 2 }], ['algo', 8, 5, { nome: 'SEGREDO cinco' }, 'caverna'])
  const ve = (quem, m = mundo) => [todos, so, tem, meu, oculto, fechado].map((id) => (estadoPara(m, m.mapa.pinos[id], quem) ? 1 : 0)).join('')
  assert.deepEqual(['azul', 'verde', 'roxa'].map((q) => ve(q)), ['101000', '110000', '100000'])
  assert.doesNotMatch(JSON.stringify(recorte(mundo, 'azul')), /SEGREDO|"p[0-9]+"|nomeMeu|regras/, 'nem o texto fechado, nem o id de verdade')
  // Achar é passar perto; quem não passou continua sem ver.
  const r = acontecer(mundo, { tipo: 'andar', quem: 'azul', x: 14, y: 15 })
  assert.deepEqual([tipos(r.efeitos), ve('azul', r.mundo)[4], ve('verde', r.mundo)[4]], [['achou'], '1', '0'])
  // Na caverna, o pino da câmara fechada só chega depois que a área se revela.
  mundo.jogo.pessoas.azul.cena = 'caverna'
  assert.equal(ve('azul')[5], '0')
  assert.equal(ve('azul', { ...mundo, jogo: { ...mundo.jogo, areas: { 'caverna.camara': true } } })[5], '1')
  // Trancado, usado e lembrança.
  const cofre = mundoCom(['tesouro', 10, 10, { tranca: { tipo: 'senha', valor: 'Sino' } }])
  let c = acontecer(cofre.mundo, { tipo: 'tentar', pino: cofre.ids[0], quem: 'azul', resposta: 'lua' })
  assert.deepEqual([tipos(c.efeitos), estadoDoMestre(c.mundo, c.mundo.mapa.pinos[cofre.ids[0]]).trancado], [['trancado'], true])
  c = acontecer(c.mundo, { tipo: 'tentar', pino: cofre.ids[0], quem: 'azul', resposta: ' sino ' })
  assert.equal(tipos(c.efeitos)[0], 'destrancou')
  assert.equal(recorte(c.mundo, 'verde').pinos[0].estado, 'lembranca')
})

test('desfazer: um passo por gesto', () => {
  const h = criarHistorico(criarMapa())
  const { mapa, id } = cravar(h.agora, 'pista', 'vila', 10, 10)
  h.fazer(mapa)
  for (const nome of ['P', 'Po', 'Poço']) h.fazer(mudar(h.agora, [id], { nome }), 'nome')
  h.acabouGesto()
  for (let i = 0; i < 20; i++) h.fazer(mover(h.agora, [id], 0.1, 0), 'arrastar')
  h.acabouGesto()
  h.fazer(apagar(h.agora, [id]))
  assert.equal(h.agora.ordem.length, 0)
  h.desfazer(); assert.deepEqual([h.agora.pinos[id].nome, h.agora.pinos[id].x], ['Poço', 12])
  h.desfazer(); assert.equal(h.agora.pinos[id].x, 10)
  h.desfazer(); assert.equal(h.agora.pinos[id].nome, '')
  h.desfazer(); assert.equal(h.agora.ordem.length, 0)
  assert.equal(h.desfazer(), false)
  for (let i = 0; i < 4; i++) assert.equal(h.refazer(), true)
  assert.equal(h.refazer(), false)
})

test('achar e arrumar: a busca sem acento, o filtro por estado, o lote e o caminho', () => {
  const mundo = mundoDeExemplo()
  assert.equal(procurar(mundo, { texto: 'poco' })[0].nome, 'O poço seco')
  assert.equal(procurar(mundo, { texto: 'bau ferro' })[0].nome, 'O baú de ferro')
  assert.ok(procurar(mundo, { estado: 'trancado' }).every((p) => p.tranca))
  assert.equal(procurar(mundo, { texto: 'nada disso existe' }).length, 0)
  const pistas = procurar(mundo, { intencao: 'pista', cena: 'vila' }).map((p) => p.id)
  const modelo = mundo.mapa.pinos[procurar(mundo, { texto: 'altar' })[0].id]
  const depois = mudar(mundo.mapa, pistas, estiloDe(modelo))
  for (const id of pistas) { assert.equal(depois.pinos[id].forma, 'runa'); assert.equal(depois.pinos[id].texto, mundo.mapa.pinos[id].texto, 'o estilo não leva o texto') }
  const [trilha] = mundo.mapa.trilhas
  assert.deepEqual([progresso(mundo, trilha).feitos, progresso(mundo, trilha).total], [1, 5])
  const fio = recorte(mundo, 'azul').fios[0]
  assert.deepEqual([fio.pontos.length, fio.total], [1, undefined], 'ela vê só o que já visitou, sem saber quantos faltam')
})

test('300 pinos: tudo o que roda a cada gesto cabe num quadro', () => {
  const mundo = encher(mundoDeExemplo(), 'vila', 300)
  const pinos = mundo.mapa.ordem.map((id) => mundo.mapa.pinos[id]).filter((p) => p.cena === 'vila')
  assert.equal(pinos.length, 300)
  assert.equal(new Set(pinos.map((p) => p.nome)).size, 300, 'nenhum nome repetido')
  const conta = () => { juntar(pinos, raioDoMonte(30, 300)); recorte(mundo, 'azul'); procurar(mundo, { texto: 'baú de' }); acontecer(mundo, { tipo: 'andar', quem: 'azul', x: 12, y: 12 }) }
  for (let i = 0; i < 20; i++) conta()
  const tempos = Array.from({ length: 40 }, () => { const t = performance.now(); conta(); return performance.now() - t }).sort((a, b) => a - b)
  assert.ok(tempos[37] < 16, `p95 de ${tempos[37].toFixed(1)} ms`)
})
