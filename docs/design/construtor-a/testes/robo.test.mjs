// O ROBÔ: 300 gestos sorteados com semente fixa, conferidos um a um. Rodar da raiz do repositório:
//   node --test docs/design/construtor-a/testes/robo.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { terrenoVazio } from '../fonte/mundo.js'
import * as g from '../fonte/gestos.js'
import * as t from '../fonte/terreno.js'
import * as b from '../fonte/bairro.js'
import { dosDados, emDados, porQueNaoAbre } from '../fonte/arquivo.js'
import { mudarPessoa, pincelDeGente, quantosMoram } from '../fonte/gente.js'
import { circulo } from '../fonte/indice.js'

const GESTOS = 300
/** Outra partida: ROBO_SEMENTE=5 node --test ... */
const SEMENTE = Number(process.env.ROBO_SEMENTE) || 2027
const TIPOS = ['simples', 'densas', 'nobre', 'comercio', 'oficina', 'porto', 'templo']
const ESTILOS = ['medieval', 'costeiro', 'imperio', 'moderno']
const TRACADOS = ['torto', 'grade', 'anel', 'nenhum']

/** Sorteio com semente (mulberry32): a mesma semente, a mesma partida. */
function dados(semente) {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let v = Math.imul(a ^ (a >>> 15), 1 | a)
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296
  }
}

function robo(c, semente) {
  const h = dados(semente)
  const um = (lista) => lista[Math.floor(h() * lista.length)]
  const lugar = () => [132 + h() * 130, 200 + h() * 120]
  const dos = (tabela, filtro = () => true) => [...c.mesa.t[tabela].values()].filter(filtro)
  const jeito = () => ({ tipo: um(TIPOS), estilo: um(ESTILOS) })
  const perto = ([x, y], r) => [x + (h() - 0.5) * r, y + (h() - 0.5) * r]
  const mancha = () => {
    const p = lugar()
    if (h() < 0.4) return g.manchaDoTraco([p, perto(p, 40)], 3 + h() * 9)
    if (h() < 0.6) return g.manchaDoContorno(circulo(...p, 10 + h() * 20))
    return g.manchaDoQuarteirao(c, ...p) || g.manchaDoTraco([p], 12)
  }
  const comCasa = (f, filtro) => () => {
    const casa = um(dos('casas', filtro))
    return casa && f(casa)
  }
  const comRua = (f) => () => {
    const rua = um(dos('ruas'))
    return rua && f(rua)
  }
  const comBairro = (f) => () => {
    const z = um(dos('zonas', (v) => v.p))
    return z && f(z, [{ tabela: 'zonas', id: z.id }])
  }
  const roda = (p, r) => circulo(...p, r, 8 + Math.floor(h() * 10)).map((v) => perto(v, r * 0.3))
  const some = (ids, r) => ({ ...r, apagou: ids })
  const naZona = (id) => dos('casas', (v) => v.zona === id).map((v) => v.id)
  // O peso de cada gesto é quantas vezes ele aparece na lista.
  const gestos = [
    ...Array(5).fill(['desenhar bairro', () => b.porBairro(c, roda(lugar(), 16 + h() * 26), { tipo: h() < 0.1 ? 'vazio' : um(TIPOS), estilo: um(ESTILOS), tracado: um(TRACADOS), torto: h(), curva: h() < 0.5 })]),
    ['bairro sem fôlego', () => {
      // A tela abre as ruas aos poucos: a conta interrompida a cada passo tem de acabar igual de limpa.
      c.folego = 0
      const r = b.porBairro(c, roda(lugar(), 30 + h() * 20), { tipo: um(TIPOS), estilo: um(ESTILOS), tracado: 'torto' })
      let voltas = 0
      while (b.continuarRuas(c, 0) || !c.lotesEmDia()) assert.ok((voltas += 1) < 2000, 'sem fôlego, o bairro nunca acaba de encher')
      c.folego = Infinity
      c.atualizarLotes()
      return r
    }],
    ...Array(3).fill(['puxar ponto do bairro', comBairro((z) => {
      const k = Math.floor(h() * z.p.length)
      return b.moverPontoDoBairro(c, z.id, k, perto(z.p[k], 26))
    })]),
    ['ponto a mais no bairro', comBairro((z) => b.porPontoNoBairro(c, z.id, 1, perto(z.p[0], 14)))],
    ['ponto a menos no bairro', comBairro((z) => b.tirarPontoDoBairro(c, z.id, Math.floor(h() * z.p.length)))],
    ...Array(2).fill(['aumentar ou diminuir', comBairro((z) => {
      const p = um(z.p)
      return b.somarForma(c, z.id, h() < 0.7 ? { linha: [p, perto(p, 24)], raio: 5 + h() * 8 } : { contorno: circulo(...p, 8 + h() * 8) }, h() < 0.6)
    })]),
    ['refazer bairro', comBairro((z) => b.refazerBairro(c, z.id))],
    ...Array(2).fill(['mudar bairro', comBairro((z) => b.mudarBairro(c, z.id, um([{ tracado: um(TRACADOS) }, { tipo: um([...TIPOS, 'vazio']) }, { estilo: um(ESTILOS) }, { torto: h() }, { aperto: h() }]), 'Mudar'))]),
    ...Array(2).fill(['mover bairro', comBairro((z, sel) => b.moverTudo(c, sel, (h() - 0.5) * 50, (h() - 0.5) * 50))]),
    ['girar bairro', comBairro((z, sel) => b.girarTudo(c, sel, z.p[0], h() * 3))],
    ['copiar bairro', comBairro((z, sel) => b.colarTudo(c, b.copiarTudo(c, sel), lugar()))],
    ['apagar bairro', comBairro((z, sel) => some(naZona(z.id), b.apagarTudo(c, sel)))],
    ['encher vazios', comBairro((z) => b.encherVazios(c, z.id))],
    ...Array(2).fill(['encher só o quarteirão', comBairro((z) => {
      const m = g.manchaDoQuarteirao(c, ...um(z.p.map((v) => [(v[0] + z.p[0][0]) / 2, (v[1] + z.p[0][1]) / 2])))
      return m && b.encherPedaco(c, m, { tipo: um([...TIPOS, 'vazio']), estilo: um(ESTILOS) })
    })]),
    ['dar contorno', () => {
      const z = um(dos('zonas', (v) => !v.p))
      return z && b.darForma(c, z.id)
    }],
    ['praça no bairro', comBairro((z) => b.fazerArea(c, um(['praca', 'plantacao']), { contorno: circulo(...perto(z.p[0], 20), 4 + h() * 7, 12) }))],
    ['puxar praça', () => {
      const a = um(dos('areas'))
      return a && b.mudarLugar(c, a.id, { p: a.p.map((v, k) => (k ? v : perto(v, 14))) }, 'Puxar')
    }],
    ...Array(2).fill(['rua no bairro', comBairro((z) => b.puxarRua(c, [z.p[0], perto(z.p[0], 20), um(z.p)], { tipo: um(['pedra', 'cascalho']), nascem: h() < 0.5 ? jeito() : null, lados: 'ed' }))]),
    ['pincel de gente', () => pincelDeGente(c, mancha(), h() < 0.6 ? 2 : -2)],
    ['pincel de apagar', () => {
      const m = mancha()
      const casas = c.casas.perto(m.caixa).filter((v) => m.dentro(v.casa.x, v.casa.y)).map((v) => v.id)
      return some(casas, b.apagarNaMancha(c, m, um([{ casas: true }, { plantas: true }, { casas: true, plantas: true }])))
    }],
    ...Array(5).fill(['puxar rua', () => {
      const p = [lugar()]
      for (let k = 0; k < 1 + Math.floor(h() * 3); k += 1) p.push(perto(p[p.length - 1], 90))
      return g.porRua(c, p, { tipo: um(['beco', 'cascalho', 'pedra', 'avenida']), reta: h() < 0.3, nascem: h() < 0.8 ? jeito() : null, lados: um(['ed', 'e', 'd']) })
    }]),
    ['anel', () => g.porRua(c, g.anelDaRua(lugar(), 12 + h() * 20), { tipo: 'pedra', nascem: jeito() })],
    ['grade', () => {
      const p = lugar()
      return g.porRuas(c, g.linhasDaGrade(p, perto(p, 110), [30, 24]), { tipo: 'pedra', reta: true, nascem: jeito() })
    }],
    ...Array(4).fill(['pintar zona', () => g.pintarZona(c, mancha(), jeito())]),
    ['apagar zona', () => g.apagarZona(c, mancha())],
    ...Array(4).fill(['refazer quarteirão', () => g.refazerPedaco(c, mancha())]),
    ...Array(5).fill(['mover casa', comCasa((casa) => {
      const [x, y] = perto([casa.x, casa.y], 50)
      const lugarNovo = h() < 0.5 ? g.encaixe(c, x, y, casa.w, casa.d) : { x, y, giro: h() * 6 }
      return g.moverCasa(c, casa.id, { x: lugarNovo.x, y: lugarNovo.y, giro: lugarNovo.giro })
    })]),
    ['girar casa', comCasa((casa) => g.girarCasa(c, casa.id, casa.giro + 0.4))],
    ['crescer casa', comCasa((casa) => g.mudarCasa(c, casa.id, h() < 0.5 ? { andares: 1 + Math.floor(h() * 4) } : g.outraMedida(casa, h() < 0.5 ? 1 : -1)))],
    ['telhado', comCasa((casa) => g.mudarCasa(c, casa.id, { telhado: { forma: um(['duas', 'quatro', 'cupula', 'laje']), cor: '#5b6670' } }))],
    ...Array(2).fill(['trancar', comCasa((casa) => g.mudarCasa(c, casa.id, { trancada: h() < 0.75 }))]),
    ['morador', comCasa((casa) => (h() < 0.5 ? quantosMoram(c, casa.id, Math.floor(h() * 9)) : mudarPessoa(c, casa.id, 0, { nome: 'Dona Aurora', oficio: 'padeiro' })))],
    ['pôr casa', () => {
      const [x, y] = lugar()
      return g.porPredio(c, um(['casinha', 'loja', 'casarao', 'predio']), g.encaixe(c, x, y, 5, 5), jeito())
    }],
    ...Array(2).fill(['apagar casa', comCasa((casa) => ({ ...g.apagarCasa(c, casa.id), apagou: [casa.id] }))]),
    ['apagar rua', comRua((rua) => g.apagarRua(c, rua.id))],
    ['apagar trecho', comRua((rua) => g.apagarTrecho(c, rua.id, rua.p[0], perto(rua.p[1], 6)))],
    ...Array(3).fill(['puxar ponto', comRua((rua) => {
      const k = Math.floor(h() * rua.p.length)
      return g.moverPontoDaRua(c, rua.id, k, perto(rua.p[k], 40))
    })]),
    ['dividir', comRua((rua) => g.dividirRua(c, rua.id, [(rua.p[0][0] + rua.p[1][0]) / 2, (rua.p[0][1] + rua.p[1][1]) / 2]))],
    ['juntar', comRua((rua) => {
      const outra = um(dos('ruas', (r) => r.id !== rua.id))
      return outra && g.juntarRuas(c, rua.id, outra.id)
    })],
    ['mudar zona', () => {
      const z = um(dos('zonas'))
      return z && g.mudarZona(c, z.id, um([{ estilo: um(ESTILOS) }, { tipo: um(TIPOS) }, { aperto: h() }, { tamanho: h() }]))
    }],
    ['lago', () => t.porAgua(c, 'lago', circulo(...lugar(), 4 + h() * 8, 10))],
    ['puxar água', () => {
      const a = um(dos('aguas', (v) => v.qual === 'lago'))
      return a && t.moverPonto(c, 'aguas', a.id, 0, perto(a.p[0], 12))
    }],
    ['muralha', () => {
      const p = lugar()
      return t.porMuro(c, [p, perto(p, 60), perto(p, 60)])
    }],
    ['praça', () => t.porArea(c, 'praca', { contorno: circulo(...lugar(), 5 + h() * 7, 12) })],
    ['plantar', () => t.plantar(c, um(['arvore', 'moita', 'pedra']), mancha())],
    ['tirar plantas', () => t.arrancar(c, mancha(), h() < 0.5 ? null : new Set(['arvore']))],
    ['copiar e colar', () => {
      const casa = um(dos('casas'))
      const rua = um(dos('ruas'))
      return casa && rua && g.colar(c, g.copiar(c, [{ tabela: 'casas', id: casa.id }, { tabela: 'ruas', id: rua.id }]), lugar())
    }],
    ['mover seleção', () => {
      const sel = [...dos('casas').slice(0, 3).map((v) => ({ tabela: 'casas', id: v.id })), ...dos('ruas').slice(0, 1).map((v) => ({ tabela: 'ruas', id: v.id }))]
      return sel.length && g.moverVarios(c, sel, (h() - 0.5) * 30, (h() - 0.5) * 30)
    }],
    ...Array(4).fill(['desfazer', () => {
      const nome = c.mesa.desfazer()
      c.atualizarLotes()
      return { ok: Boolean(nome), voltou: true }
    }]),
    ['refazer o desfeito', () => {
      const nome = c.mesa.refazer()
      c.atualizarLotes()
      return { ok: Boolean(nome), voltou: true }
    }],
  ]
  return () => {
    const [nome, f] = um(gestos)
    return { nome, r: f() || { ok: false } }
  }
}

/** Abre aos pedaços, como a tela faz, e devolve a cidade pronta. */
function abrir(dado) {
  const passos = dosDados(dado)
  for (;;) {
    const { done, value } = passos.next()
    if (done) return value
  }
}

const doLugar = ({ x, y, giro, w, d }) => JSON.stringify([x, y, giro, w, d])
const daCara = ({ telhado, andares, pessoas, nome }) => JSON.stringify([telhado, andares, pessoas, nome])

test('a cidade guardada num arquivo abre igual, e arquivo estragado não abre', () => {
  const c = terrenoVazio(7)
  const jogar = robo(c, SEMENTE + 1)
  for (let k = 0; k < 60; k += 1) {
    jogar()
    if (!c.mesa.desfeitos.length) while (g.crescer(c, 200).length);
  }
  const dado = JSON.parse(JSON.stringify(emDados(c)))
  assert.equal(porQueNaoAbre(dado), null)
  const aberta = abrir(dado)
  assert.ok(aberta.mesa.retrato() === c.mesa.retrato(), 'a cidade abriu diferente da que foi guardada')
  assert.deepEqual(aberta.conferir().slice(0, 4), [])
  // Aberta, ela continua: o mesmo gesto dá o mesmo resultado nas duas.
  for (const cidade of [c, aberta]) while (cidade.mesa.desfeitos.length) cidade.mesa.desfeitos.pop()
  const forma = circulo(200, 260, 24, 12)
  for (const cidade of [c, aberta]) b.porBairro(cidade, forma, { tipo: 'simples', estilo: 'medieval', tracado: 'torto' })
  assert.ok(aberta.mesa.retrato() === c.mesa.retrato(), 'depois de aberta, a cidade seguiu outro caminho')
  for (const estraga of [(d) => delete d.tabelas.ruas, (d) => { d.versao = 99 }, (d) => { d.tabelas.casas[0].x = 'ali' }, (d) => { d.tabelas.casas[1].id = d.tabelas.casas[0].id }]) {
    const ruim = structuredClone(dado)
    estraga(ruim)
    assert.equal(typeof porQueNaoAbre(ruim), 'string')
  }
})

test('300 gestos sorteados: nada em cima de nada, o que ele mexeu fica, e desfazer tudo volta ao começo', () => {
  const c = terrenoVazio(7)
  const comeco = c.mesa.retrato()
  const jogar = robo(c, SEMENTE)
  const feitos = {}
  for (let k = 1; k <= GESTOS; k += 1) {
    const antes = [...c.mesa.t.casas.values()].filter((v) => v.mao || v.trancada)
    const { nome, r } = jogar()
    if (r.ok) feitos[nome] = (feitos[nome] || 0) + 1
    // Com algo desfeito à espera, a cidade não cresce: refazer precisa achar o lugar como estava.
    if (!c.mesa.desfeitos.length) while (g.crescer(c, 200).length);
    assert.deepEqual(c.conferir().slice(0, 4), [], `depois do gesto ${k} (${nome})`)
    if (r.voltou) continue
    for (const v of antes) {
      if (r.apagou && r.apagou.includes(v.id)) continue
      const hoje = c.pega('casas', v.id)
      assert.ok(hoje, `gesto ${k} (${nome}): a casa ${v.id}, que ele mexeu, sumiu`)
      if (v.trancada && hoje.trancada) assert.equal(doLugar(hoje), doLugar(v), `gesto ${k} (${nome}): a casa trancada ${v.id} saiu do lugar`)
      if (!['crescer casa', 'telhado', 'morador', 'pincel de gente'].includes(nome)) assert.equal(daCara(hoje), daCara(v), `gesto ${k} (${nome}): a casa ${v.id} mudou de cara`)
    }
  }
  assert.ok(Object.keys(feitos).length > 36, `poucos tipos de gesto aconteceram: ${JSON.stringify(feitos)}`)
  assert.ok(c.mesa.t.casas.size > 40, 'a cidade do robô ficou vazia demais para provar alguma coisa')
  while (c.mesa.desfazer()) c.atualizarLotes()
  assert.ok(c.mesa.retrato() === comeco, 'desfazer tudo não devolveu o começo')
})
