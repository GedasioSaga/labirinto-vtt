// Os três testes do relevo, no node, sem tela. Rodar da raiz do repositório:
//   node --test docs/design/relevo/relevo.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { sorte } from './fonte/contas.js'
import { CENAS } from './fonte/cenas.js'
import { criarMesa } from './fonte/mesa.js'
import {
  ESTREITA, MONTANHA_PADRAO, alturaDaFicha, alturaDoChao, andar, caminhoAte, celulaEm, criarEstado, degrausDaMontanha, lugarLivre, malhaDe, mudarForma, passarPincel, pisoDaPonte, porFicha, porLago, porMontanha, porPassagem, porPeca,
  porPenhasco, porRio, quedasDoRio, sortearDeNovo,
} from './fonte/relevo.js'
import { semMemoria, vistaDaJogadora } from './fonte/visao.js'
import { VISTAS, lugarTocado, paraTela } from './fonte/vistas.js'

const SEMENTES = 200
const BEIRAS = ['rochosa', 'aPique', 'emDegraus']

/** Um mapa sorteado só com os gestos do mestre: montanhas, penhasco, pincel, rio, lago, escadas e pontes. */
function mapaSorteado(semente) {
  const s = (k) => sorte(semente, k, 77)
  let e = criarEstado(64, 48, semente)
  const gesto = (r) => { e = r.estado }
  gesto(passarPincel(e, [[s(1) * 64, 4], [s(2) * 64, 10]], { tamanho: 8, degrau: 1 + Math.floor(s(3) * 5), desce: s(4) < 0.4 }))
  gesto(porMontanha(e, { x: 14 + s(5) * 8, y: 16 + s(6) * 16, raio: 9 + s(7) * 9, altura: 3 + Math.floor(s(8) * 15), andares: 1 + Math.floor(s(9) * 4), irregular: s(10), beira: BEIRAS[Math.floor(s(11) * 3)], semente: semente * 7 }))
  gesto(porMontanha(e, { x: 40 + s(12) * 12, y: 14 + s(13) * 20, raio: 8 + s(14) * 9, altura: 3 + Math.floor(s(15) * 12), andares: 1 + Math.floor(s(16) * 3), irregular: s(17), beira: BEIRAS[Math.floor(s(18) * 3)], semente: semente * 13 }))
  gesto(porPenhasco(e, [[2, 40 + s(19) * 5], [20, 38 + s(20) * 6], [44, 42], [62, 38 + s(21) * 6]], { altura: 2 + Math.floor(s(22) * 6), fundo: 4 + s(23) * 10 }))
  const x = 28 + s(24) * 6
  gesto(porRio(e, s(25) < 0.5 ? [[x, 0], [x + 3, 18], [x - 2, 47]] : [[x, 47], [x - 3, 25], [x + 2, 0]], { largura: 2 + s(26) * 3 }))
  gesto(porLago(e, [[s(27) * 60 + 2, s(28) * 44 + 2]], { tamanho: 5 }))
  for (let k = 0; k < 14; k += 1) {
    const [ax, ay, bx, by] = [0, 1, 2, 3].map((n) => 2 + sorte(semente, 300 + k, n) * (n % 2 ? 44 : 60))
    const l = Math.hypot(bx - ax, by - ay) || 1
    const c = Math.min(1, (k < 3 ? 16 : 22) / l)
    gesto(porPassagem(e, [ax, ay], [ax + (bx - ax) * c, ay + (by - ay) * c], { tipo: k < 3 ? ['escada', 'rampa', 'escada'][k] : ['pedra', 'corda', 'corda'][k % 3] }))
  }
  return e
}

test('200 sementes: ninguém atravessa andar, toda escada liga dois andares, toda ponte tem chão nas pontas e o rio nunca sobe', () => {
  const vistos = { passagem: 0, ponte: 0, rio: 0, queda: 0, passo: 0 }
  for (let semente = 1; semente <= SEMENTES; semente += 1) {
    const e = mapaSorteado(semente)
    const M = malhaDe(e)
    const onde = `semente ${semente}`
    assert.deepEqual(M.semApoio, [], `${onde}: sobrou coisa sem apoio`)

    for (const p of M.passagens) {
      vistos.passagem += 1
      const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1])
      const fora = (t) => celulaEm(M, p.a[0] + ((p.b[0] - p.a[0]) * t) / l, p.a[1] + ((p.b[1] - p.a[1]) * t) / l)
      const [pe, topo] = [fora(-0.6), fora(l + 0.6)]
      assert.ok(pe >= 0 && topo >= 0 && !M.face[pe] && !M.face[topo], `${onde}: escada que acaba na rocha`)
      assert.ok(M.H[topo] > M.H[pe], `${onde}: escada que não sobe (${M.H[pe]} e ${M.H[topo]})`)
      assert.deepEqual([M.H[pe], M.H[topo]], [p.de, p.para], `${onde}: escada que diz uma altura e chega em outra`)
    }
    for (const p of M.pontes) {
      vistos.ponte += 1
      for (const [ponta, z] of [[p.a, p.za], [p.b, p.zb]]) {
        const q = celulaEm(M, ...ponta)
        assert.ok(q >= 0 && !M.face[q] && !M.agua[q] && M.H[q] === z, `${onde}: ponte com a ponta no ar`)
      }
    }
    for (const rio of M.rios) {
      vistos.rio += 1
      for (let k = 1; k < rio.curso.length; k += 1) assert.ok(rio.curso[k].nivel <= rio.curso[k - 1].nivel, `${onde}: rio que sobe`)
      rio.curso.forEach((p, k) => {
        const q = celulaEm(M, p.x, p.y)
        // No lábio da cachoeira a célula pode já ser do trecho de baixo.
        if (q >= 0) assert.ok(M.agua[q] && (M.H[q] === p.nivel || M.H[q] === rio.curso[k + 1]?.nivel), `${onde}: rio fora do nível dele`)
      })
      vistos.queda += quedasDoRio(M, rio.id).length
    }

    // Um andarilho cego: 300 passos para qualquer lado. Só troca de altura em cima de escada, rampa ou ponte.
    let ficha = null
    for (let k = 0; k < 400 && !ficha; k += 1) {
      const [x, y] = [Math.floor(sorte(semente, k, 5) * 64) + 0.5, Math.floor(sorte(semente, k, 6) * 48) + 0.5]
      const q = celulaEm(M, x, y)
      if (!M.face[q] && !M.agua[q] && !M.sob[q] && !M.pass[q]) ficha = { x, y, camada: 'chao' }
    }
    let andarDela = M.H[celulaEm(M, ficha.x, ficha.y)]
    let porPassagemOuPonte = false
    for (let k = 0; k < 300; k += 1) {
      const nova = andar(M, ficha, Math.floor(sorte(semente, k, 7) * 3) - 1, Math.floor(sorte(semente, k, 8) * 3) - 1)
      if (nova === ficha) continue
      vistos.passo += 1
      ficha = nova
      const q = celulaEm(M, ficha.x, ficha.y)
      if (ficha.camada !== 'chao') {
        assert.notEqual(pisoDaPonte(M.pontes.find((p) => p.id === ficha.camada), ficha.x, ficha.y, 0.3), null, `${onde}: andou no ar`)
        porPassagemOuPonte = true
        continue
      }
      assert.ok(!M.face[q] && !M.agua[q], `${onde}: de pé na rocha ou na água`)
      if (M.pass[q]) {
        porPassagemOuPonte = true
        continue
      }
      if (M.H[q] !== andarDela) assert.ok(porPassagemOuPonte, `${onde}: passou do andar ${andarDela} para o ${M.H[q]} a seco em ${ficha.x},${ficha.y}`)
      andarDela = M.H[q]
      porPassagemOuPonte = false
    }
  }
  // O sorteio tem de ter posto de tudo, senão o teste passaria vazio.
  assert.ok(vistos.passagem > 200 && vistos.ponte > 40 && vistos.rio > 100 && vistos.queda > 40 && vistos.passo > 20000, JSON.stringify(vistos))
})

test('gestos: o que está longe não se mexe, por cima e por baixo da ponte não se encontram, e o que perde o apoio volta no Ctrl+Z', () => {
  let mudou = 0
  for (let semente = 1; semente <= SEMENTES; semente += 1) {
    const s = (k) => sorte(semente, k, 78)
    let e = criarEstado(80, 48, semente)
    e = porMontanha(e, { x: 62, y: 24, raio: 9, altura: 6, andares: 2, irregular: 0.6, semente }).estado
    const m = porMontanha(e, { x: 18 + s(1) * 4, y: 20 + s(2) * 8, raio: 6 + s(3) * 5, altura: 3 + Math.floor(s(4) * 9), andares: 1 + Math.floor(s(5) * 3), irregular: s(6), semente: semente * 3 })
    const [x, y] = [18 + s(7) * 6, 20 + s(8) * 8]
    const f = m.estado.formas.find((v) => v.id === m.id)
    const longe = f.raio * 1.9 + 7
    // Sem escada: a da própria montanha muda de lado quando o pincel tira o chão dela, e isso é o certo.
    const lisa = mudarForma(m.estado, m.id, { trilha: false }).estado
    for (const [gesto, antes, depois, raio] of [
      ['Sorteio novo', m.estado, sortearDeNovo(m.estado, m.id, semente * 5 + 1).estado, longe],
      ['pincel', lisa, passarPincel(lisa, [[x, y], [x + 4, y + 2]], { tamanho: 5, degrau: 2, desce: s(9) < 0.5 }).estado, 13],
    ]) {
      const [A, B] = [malhaDe(antes), malhaDe(depois)]
      const [cx, cy] = gesto === 'pincel' ? [x + 2, y + 1] : [f.x, f.y]
      for (let q = 0; q < A.H.length; q += 1) {
        const igual = A.H[q] === B.H[q] && A.Z[q] === B.Z[q] && A.mat[q] === B.mat[q] && A.face[q] === B.face[q] && Boolean(A.pass[q]) === Boolean(B.pass[q])
        if (igual) continue
        mudou += 1
        const [px, py] = [((q % A.L) + 0.5) / 2, (Math.floor(q / A.L) + 0.5) / 2]
        assert.ok(Math.hypot(px - cx, py - cy) < raio, `semente ${semente}: ${gesto} mexeu em ${px},${py}`)
      }
    }
  }
  assert.ok(mudou > 10000, 'os gestos não mudaram nada')

  // Um vale entre dois paredões, com a ponte de um lado ao outro.
  let vale = criarEstado(48, 32, 1)
  vale = porPenhasco(vale, [[18, -1], [18, 33]], { lado: -1, altura: 6, fundo: 16 }).estado
  vale = porPenhasco(vale, [[30, -1], [30, 33]], { lado: 1, altura: 6, fundo: 16 }).estado
  const comPonte = porPassagem(vale, [16, 16], [32, 16], { tipo: 'pedra' })
  const M = malhaDe(comPonte.estado)
  assert.equal(M.pontes.length, 1, 'a ponte não coube')
  const cy = Math.floor(M.pontes[0].a[1]) + 0.5
  let emCima = { x: 14.5, y: cy, camada: 'chao' }
  let embaixo = { x: 24.5, y: cy - 6, camada: 'chao' }
  let cruzou = false
  for (let k = 0; k < 20; k += 1) {
    emCima = andar(M, emCima, 1, 0)
    if (k >= 4 && k < 16) embaixo = andar(M, embaixo, 0, 1)
    if (emCima.x !== embaixo.x || emCima.y !== embaixo.y) continue
    cruzou = true
    assert.notEqual(emCima.camada, embaixo.camada, 'as duas na mesma camada')
    assert.ok(alturaDaFicha(M, emCima) - alturaDaFicha(M, embaixo) > 5, 'as duas na mesma altura')
  }
  assert.ok(cruzou, 'as duas não chegaram ao mesmo lugar')
  assert.deepEqual([emCima.x, emCima.camada, embaixo.y, embaixo.camada], [34.5, 'chao', cy + 6, 'chao'], 'alguém parou no caminho')

  // O clique em cima de uma ponte leva para cima dela, em todas as pontes das cenas prontas: por baixo seria outro lugar.
  for (const c of CENAS) {
    const e = c.fazer()
    const N = malhaDe(e)
    for (const p of N.pontes) {
      const [px, py] = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2]
      const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1])
      const naPonta = { x: Math.floor(p.a[0] - ((p.b[0] - p.a[0]) / l) * 1.2) + 0.5, y: Math.floor(p.a[1] - ((p.b[1] - p.a[1]) / l) * 1.2) + 0.5, camada: 'chao' }
      for (const vista of VISTAS) {
        const proj = { vista, cx: 30, cy: 20 }
        const onde = lugarTocado(proj, ...paraTela(proj, px, py, pisoDaPonte(p, px, py)), N.pontes, (x, y) => alturaDoChao(N, x, y))
        const rota = caminhoAte(N, naPonta, onde.x, onde.y, () => true, onde.piso)
        assert.ok(rota, `${c.id}, ${vista}: o clique na ponte foi recusado`)
        const fim = rota[rota.length - 1]
        assert.ok(fim.camada === p.id && Math.hypot(fim.x - px, fim.y - py) < 0.8, `${c.id}, ${vista}: o clique na ponte em ${px},${py} levou para ${fim.x},${fim.y} (${fim.camada})`)
      }
    }
  }

  // Um traço de fora até o topo: nasce uma por andar, e a que não coube tem de ser contada no recado.
  const conta = { inteiras: 0, incompletas: 0 }
  for (let semente = 1; semente <= SEMENTES; semente += 1) {
    const m = porMontanha(criarEstado(72, 60, semente), { ...MONTANHA_PADRAO, x: 36, y: 28, raio: 13, trilha: false, semente })
    const { coube: andares, meios } = degrausDaMontanha(m.estado.formas[0])
    const topo = meios[andares - 1]
    const pe = [topo.x + Math.cos(semente * 2.4) * 25, topo.y + Math.sin(semente * 2.4) * 25]
    const largura = [ESTREITA, 2, 3][semente % 3]
    for (const tipo of ['escada', 'rampa']) {
      const r = porPassagem(m.estado, pe, [topo.x, topo.y], { tipo, largura })
      const nasceu = r.estado.formas.filter((f) => f.tipo === 'passagem').length
      if (!nasceu) continue
      assert.deepEqual(r.saiu, [], `semente ${semente}: ${tipo} que nasce e já cai`)
      if (!r.avisos.length) {
        conta.inteiras += 1
        assert.ok(nasceu >= andares, `semente ${semente}: ${tipo} pela metade sem avisar (${nasceu} de ${andares})`)
        const N = malhaDe(r.estado)
        assert.ok(caminhoAte(N, lugarLivre(N, ...pe), topo.x, topo.y), `semente ${semente}: ${tipo} de ${largura} que não leva ao topo`)
        continue
      }
      conta.incompletas += 1
      const [, couberam, todas] = r.avisos[0].match(/(\d+) das (\d+) /).map(Number)
      assert.ok(couberam === nasceu && todas > nasceu, `semente ${semente}: ${tipo} com a conta errada, "${r.avisos[0]}"`)
    }
  }
  assert.ok(conta.inteiras > 200 && conta.incompletas > 20, JSON.stringify(conta))

  // No mapa vazio já há quem ande, e nem uma montanha em cima dela a deixa presa.
  const vazia = criarMesa('penhascos')
  vazia.comecarVazio()
  for (const montanha of [false, true]) {
    const dela = () => vazia.estado.fichas.find((f) => f.dela)
    assert.ok(dela(), 'o mapa vazio não tem a ficha da jogadora')
    if (montanha) vazia.porMontanha(dela().x, dela().y - 5, 9, 4)
    const N = malhaDe(vazia.estado)
    assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => andar(N, dela(), dx, dy) !== dela()), 'a ficha do mapa vazio nasceu presa')
    if (!montanha) assert.equal(caminhoAte(N, dela(), 10.2, 10.8)?.at(-1).x, 10.5, 'o clique na grama lisa não a levou')
  }

  const mesa = criarMesa('desfiladeiro')
  const antes = mesa.estado
  const ponte = malhaDe(antes).pontes[0]
  const apoio = antes.formas.find((f) => f.tipo === 'montanha' && Math.hypot(f.x - ponte.a[0], f.y - ponte.a[1]) < f.raio)
  mesa.apagar({ tipo: 'montanha', id: apoio.id })
  assert.ok(!mesa.estado.formas.some((f) => f.id === ponte.id), 'a ponte ficou no ar')
  assert.match(mesa.recado.texto, /ponte.* o apoio/)
  mesa.desfazer()
  assert.equal(mesa.estado, antes, 'o Ctrl+Z não devolveu tudo')

  const beira = porPenhasco(criarEstado(48, 32, 1), [[4, 16], [44, 16]], { altura: 5, fundo: 10 })
  const [norte, sul] = [[24, 12], [24, 20]]
  const alturas = (e) => [norte, sul].map((p) => malhaDe(e).H[celulaEm(malhaDe(e), ...p)])
  assert.deepEqual(alturas(beira.estado), [5, 0])
  assert.deepEqual(alturas(mudarForma(beira.estado, beira.id, { lado: -beira.estado.formas[0].lado }).estado), [0, 5], 'virar não trocou o lado')
})

test('jogadora: de baixo ela não recebe nada do que há em cima, e do alto recebe quem está embaixo', () => {
  const PODE = new Set(['mapa', 'hora', 'nevoa', 'enfeites', 'queda', 'altura', 'metros', 'semFundo', 'ela', 'x', 'y', 'z', 'naPonte', 'celulas', 'onde', 'H', 'Z', 'mat', 'beira', 'agua', 'face', 'cai',
    'passagens', 'pontes', 'tipo', 'a', 'b', 'za', 'zb', 'largura', 'comeca', 'acaba', 'fichas', 'cor', 'pecas', 'peca', 'giro'])
  const chaves = (v, o = new Set()) => {
    if (v && typeof v === 'object') for (const [k, w] of Object.entries(v)) { if (!Array.isArray(v)) o.add(k); chaves(w, o) }
    return o
  }
  const passeio = (e) => {
    const M = malhaDe(e)
    let memoria = semMemoria()
    let ela = e.fichas[0]
    const recebeu = []
    for (let k = 0; k < 60; k += 1) {
      const r = vistaDaJogadora(e, ela, memoria)
      memoria = r.memoria
      recebeu.push(JSON.stringify(r.pacote))
      for (const nome of chaves(r.pacote)) assert.ok(PODE.has(nome), `o pacote leva "${nome}"`)
      assert.ok(r.pacote.celulas.onde.every((q) => memoria.celulas[q]), 'recebeu lugar que não viu')
      ela = andar(M, ela, k < 30 ? 1 : 0, k < 30 ? 0 : -1)
    }
    return recebeu
  }
  let base = criarEstado(72, 54, 1)
  const m = porMontanha(base, { x: 36, y: 24, raio: 15, altura: 6, andares: 1, irregular: 0.3, trilha: false, semente: 8 })
  base = porFicha(m.estado, 16.5, 48.5, { cor: '#fff', dela: true })
  const esperado = passeio(base)

  const comGente = porFicha(base, 36.5, 24.5, { cor: '#f00', dela: false })
  const outros = {
    'uma ficha': comGente,
    'um lago': porLago(base, [[34, 22], [37, 24]], { tamanho: 6 }).estado,
    'uma barraca': porPeca(base, 'tenda0', 36, 24),
    'mais um andar': porMontanha(base, { x: 36, y: 24, raio: 5, altura: 4, andares: 1, irregular: 0.2, trilha: false, semente: 3 }).estado,
    'outra semente': { ...base, semente: 999 },
  }
  for (const [nome, e] of Object.entries(outros)) {
    assert.ok(e !== base && (nome !== 'mais um andar' || Math.max(...malhaDe(e).H) === 10), `${nome}: não entrou no mapa`)
    const passo = passeio(e).findIndex((r, k) => r !== esperado[k])
    assert.equal(passo, -1, `de baixo dá para saber no passo ${passo}: ${nome} em cima`)
  }

  // Trocando de lugar: ela em cima, perto da beira, e a outra no pé.
  const M = malhaDe(comGente)
  const H = (x, y) => M.H[celulaEm(M, x, y)]
  let beira = 24.5
  while (H(36.5, beira + 1) === 6 && !M.face[celulaEm(M, 36.5, beira + 1)]) beira += 1
  const e = { ...comGente, fichas: [{ ...comGente.fichas[0], x: 36.5, y: beira }, { ...comGente.fichas[1], x: 36.5, y: beira + 9 }] }
  const { pacote } = vistaDaJogadora(e, e.fichas[0], semMemoria())
  assert.deepEqual(pacote.fichas.map((f) => [f.x, f.y, f.z]), [[36.5, beira + 9, 0]], 'do alto ela não vê quem está no pé')
  assert.deepEqual(pacote.queda, { altura: 6, metros: 9 })
  assert.deepEqual(vistaDaJogadora(e, e.fichas[1], semMemoria()).pacote.fichas, [], 'do pé ela vê quem está em cima')

  // Ela olhou, o mestre ergueu uma montanha ali, com lago, barraca e gente, e ela olhou de novo sem sair do lugar.
  const liso = porFicha(criarEstado(72, 54, 1), 36.5, 48.5, { cor: '#fff', dela: true })
  const lembra = vistaDaJogadora(liso, liso.fichas[0], semMemoria()).memoria
  let erguida = porMontanha(liso, { x: 36, y: 24, raio: 15, altura: 8, andares: 1, irregular: 0.3, trilha: false, semente: 8 }).estado
  erguida = porPeca(porLago(erguida, [[34, 22], [37, 24]], { tamanho: 6 }).estado, 'tenda0', 41, 22)
  const deCima = (p) => p.celulas.onde.filter((_, k) => p.celulas.H[k] === 8 && !p.celulas.face[k])
  const nunca = vistaDaJogadora(erguida, liso.fichas[0], semMemoria()).pacote
  const jaOlhou = vistaDaJogadora(erguida, liso.fichas[0], lembra).pacote
  assert.deepEqual(deCima(jaOlhou), deCima(nunca), 'o topo novo chegou a quem só tinha visto a grama de antes')
  // Atrás da parede nova a lembrança já não vale: sem isso o topo dela pareceria um buraco com a grama de antes.
  assert.deepEqual(jaOlhou.celulas.onde, nunca.celulas.onde, 'sobrou chão velho atrás da parede nova')
  assert.deepEqual([jaOlhou.celulas.agua.filter(Boolean).length, jaOlhou.pecas], [0, []], 'o lago ou a barraca de cima chegaram')

  // O que muda longe dos olhos dela não muda o pacote: nem o que entra, nem o que sai, nem a altura do chão.
  const doSul = vistaDaJogadora(base, { ...base.fichas[0], x: 36.5, y: 48.5 }, semMemoria()).memoria
  const noNorte = { ...base.fichas[0], x: 36.5, y: 3.5 }
  const daLembranca = JSON.stringify(vistaDaJogadora(base, noNorte, doSul).pacote)
  const mudado = {
    'uma barraca': porPeca(base, 'tenda0', 36, 47),
    'um buraco': passarPincel(base, [[33, 47], [39, 47]], { tamanho: 5, degrau: 3, desce: true }).estado,
    'um lago': porLago(base, [[34, 47], [38, 47]], { tamanho: 5 }).estado,
  }
  for (const [nome, e2] of Object.entries(mudado)) assert.equal(JSON.stringify(vistaDaJogadora(e2, noNorte, doSul).pacote), daLembranca, `de costas ela soube de ${nome}`)
  // E quem estava lá e saiu continua na lembrança, até ela olhar de novo.
  const comTenda = porPeca(base, 'tenda0', 36, 47)
  const viuATenda = vistaDaJogadora(comTenda, { ...base.fichas[0], x: 36.5, y: 48.5 }, semMemoria())
  assert.equal(viuATenda.pacote.pecas.length, 1)
  assert.equal(vistaDaJogadora(base, noNorte, viuATenda.memoria).pacote.pecas.length, 1, 'a barraca sumiu da lembrança sozinha')
  assert.equal(vistaDaJogadora(base, { ...noNorte, y: 48.5 }, viuATenda.memoria).pacote.pecas.length, 0, 'ela olhou e a barraca que saiu ainda está lá')
})
