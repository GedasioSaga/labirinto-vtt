// Os três testes do relevo, no node, sem tela. Rodar da raiz do repositório:
//   node --test docs/design/relevo/relevo.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { sorte } from './fonte/contas.js'
import {
  andar, celulaEm, criarEstado, malhaDe, passarPincel, pisoDaPonte, porLago, porMontanha, porPassagem, porPenhasco, porRio, quedasDoRio,
} from './fonte/relevo.js'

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
