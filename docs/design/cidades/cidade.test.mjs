// Os três testes do bairro. Rodar da raiz do repositório:
//   node --test docs/design/cidades/cidade.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { quintaisDoEstado } from './fonte/cena.js'
import { cenaPronta } from './fonte/cenaPronta.js'
import { cidadeGrande } from './fonte/cidadeGrande.js'
import {
  abrirCasa, ALCANCE_DO_GESTO, apagar, conferir, criarEstado, linhaDaRua, lugarDaCasa, mudarEscolhas, mudarRua, porBairro, porMuralha, porRua, sortearDeNovo,
} from './fonte/cidade.js'
import { pontoMaisPerto, sorte } from './fonte/contas.js'
import { criarMesa } from './fonte/mesa.js'
import { andar, lugarLivre, semMemoria, vistaDaJogadora } from './fonte/vista.js'

const PRONTA = { sobrepostas: 0, naRua: 0, noMuro: 0, repetidas: 0, quinaSemTorre: 0, cruzamentoSemPortao: 0 }
const faltas = (estado) => {
  const { casas, longeDaRua, ...resto } = conferir(estado)
  return { casas, longeDaRua, resto }
}

test('200 sorteios: nenhuma casa sobre outra, na rua ou repetida ao lado, frente na rua e sorteio em até 300 ms', () => {
  let casas = 0
  let longe = 0
  for (let s = 1; s <= 200; s += 1) {
    const cidade = cenaPronta(s)
    const [bairro] = cidade.bairros
    let ms = Infinity
    let nova = null
    // A menor de duas medidas: a máquina ocupada não pode reprovar a conta.
    for (let k = 0; k < 2; k += 1) {
      const t = performance.now()
      nova = sortearDeNovo(cidade, bairro.id, s + 5000).estado
      ms = Math.min(ms, performance.now() - t)
    }
    assert.ok(ms <= 300, `semente ${s}: o sorteio levou ${ms.toFixed(0)} ms`)
    for (const estado of [cidade, nova]) {
      const f = faltas(estado)
      assert.deepEqual(f.resto, PRONTA, `semente ${s}`)
      assert.ok(f.casas >= 230, `semente ${s}: só ${f.casas} casas`)
      casas += f.casas
      longe += f.longeDaRua
    }
  }
  assert.ok(longe / casas <= 0.05, `${longe} de ${casas} casas com a frente longe da rua`)

  // Treze bairros encostados: o beco de um não pode entrar na casa do vizinho.
  const cheia = faltas([...cidadeGrande(7)].pop())
  assert.deepEqual(cheia.resto, PRONTA, 'a cidade grande')
  assert.ok(cheia.casas >= 2900, `a cidade grande só tem ${cheia.casas} casas`)
})

test('100 ruas e 100 muralhas puxadas: abrem espaço, ganham torre e portão, e o que o mestre já fez não se mexe nem some', () => {
  for (let s = 1; s <= 200; s += 1) {
    const cidade = cenaPronta((s % 20) + 1, { muralha: false })
    const q = (k) => sorte(s, 700, k)
    const a = q(0) * Math.PI * 2
    const centro = [100 + (q(1) - 0.5) * 50, 92 + (q(2) - 0.5) * 50]
    const longe = 25 + q(3) * 45
    const traco = [-1, -0.35, 0.3, 1].map((t, i) => [centro[0] + Math.cos(a) * longe * t + (q(10 + i) - 0.5) * 14, centro[1] + Math.sin(a) * longe * t + (q(20 + i) - 0.5) * 14])
    const deRua = s % 2 === 0
    const r = deRua ? porRua(cidade, traco, { largura: 2 + Math.floor(q(4) * 3) }) : porMuralha(cidade, traco)
    const feito = r.estado
    assert.deepEqual(faltas(feito).resto, PRONTA, `traço ${s}`)

    const saiu = new Set(r.saiu)
    const depois = new Set(feito.casas)
    for (const c of cidade.casas) assert.equal(depois.has(c), !saiu.has(lugarDaCasa(c).n), `traço ${s}: casa ${lugarDaCasa(c).n}`)
    const linha = deRua ? linhaDaRua(feito.ruas.at(-1)) : traco
    const nasceu = new Set(r.nasceu)
    for (const c of feito.casas) {
      const { n, x, y } = lugarDaCasa(c)
      // 10 = meia casa de fundo mais o lote de quem saiu.
      if (nasceu.has(n)) assert.ok(pontoMaisPerto(linha, x, y).d <= ALCANCE_DO_GESTO + 10, `traço ${s}: casa nova longe do gesto`)
    }

    const alvo = lugarDaCasa(feito.casas[Math.floor(q(5) * feito.casas.length)])
    const semEla = sortearDeNovo(apagar(feito, { tipo: 'casa', id: alvo.n }).estado, alvo.bairro, s + 900).estado
    assert.ok(semEla.casas.every((c) => Math.hypot(lugarDaCasa(c).x - alvo.x, lugarDaCasa(c).y - alvo.y) > 2), `traço ${s}: o lote apagado ganhou casa`)
  }

  // O bairro do mapa vazio ganha uma rua sozinho: dali em diante ela é do mestre, e só os becos se refazem.
  const campo = [[15, 15], [105, 15], [105, 95], [15, 95]]
  const sozinho = porBairro(criarEstado(300, 260), campo, { semente: 3 }).estado
  const { id } = sozinho.bairros[0]
  const { id: principal } = sozinho.ruas.find((r) => !r.beco)
  const { id: beco } = sozinho.ruas.find((r) => r.beco)
  let cidade = porRua(sozinho, [[20, 80], [60, 70], [100, 85]]).estado
  cidade = mudarRua(cidade, principal, { largura: 4, chao: 'cascalho' }).estado
  cidade = mudarRua(cidade, beco, { chao: 'lajotas' }).estado
  const mexido = mudarEscolhas(cidade, id, { torto: 0.9 }).estado
  for (const n of [principal, beco]) assert.ok(mexido.ruas.includes(cidade.ruas.find((r) => r.id === n)), 'mexer no Torto levou uma rua do mestre')
  assert.deepEqual(faltas(mexido).resto, PRONTA)

  const semPatio = mudarEscolhas(cidade, id, { patio: false }).estado
  assert.ok(semPatio.casas === cidade.casas && semPatio.ruas === cidade.ruas && !semPatio.bairros[0].escolhas.patio, 'o Pátio mexeu em casa ou rua')

  // A rua passa ao lado deste bairro, e o outro bairro tem as dele: aqui dentro não há nenhuma.
  const longe = campo.map(([x, y]) => [x + 130, y + 120])
  assert.match(porBairro(cidade, longe, { escolhas: { becos: false } }).avisos.join(), /não tem rua/)

  // A alça que vai e volta não manda 'change': o gesto seguinte não pode partir da cidade de antes dela.
  const mesa = criarMesa(cenaPronta(4))
  const deAntes = mesa.estado
  const [bairro] = deAntes.bairros
  mesa.experimentar('bairro', bairro.id, { aperto: 0.6 })
  mesa.experimentar('bairro', bairro.id, { aperto: bairro.escolhas.aperto })
  mesa.porRua([[60, 60], [140, 120]])
  const rua = mesa.estado.ruas.at(-1)
  mesa.experimentar('bairro', bairro.id, { torto: 0.8 })
  mesa.firmar('bairro', bairro.id, { torto: 0.8 })
  assert.ok(mesa.estado.ruas.includes(rua), 'a alça seguinte apagou a rua')
  mesa.desfazer()
  assert.ok(mesa.estado.ruas.includes(rua), 'o desfazer não passou pela rua')
  mesa.desfazer()
  assert.equal(mesa.estado, deAntes)
  // O Pátio não mexe em casa: a barra conta o que ele fez, senão num bairro apertado o botão parece quebrado.
  mesa.mudar('bairro', bairro.id, { patio: false })
  assert.match(mesa.recado.texto, /pátio/i)
})

test('a jogadora recebe o mesmo pacote com casas abertas, nome, semente e números diferentes', () => {
  const proibidas = /"(total|n|id|semente|bairro|nome|vazios|marcas|planta|modelo|aberta|escolhas|praca|beco|chave)":/
  for (let s = 1; s <= 3; s += 1) {
    const cidade = cenaPronta(s)
    const [bairro] = cidade.bairros
    let outra = cidade
    for (let k = 0; k < 40; k += 1) outra = abrirCasa(outra, lugarDaCasa(cidade.casas[(k * 7) % cidade.casas.length]).n).estado
    outra = {
      ...outra,
      proximo: outra.proximo + 9000,
      casas: outra.casas.map((c) => [c[0] + 5000, ...c.slice(1)]),
      bairros: [{ ...bairro, semente: 777, nome: 'Bairro da forja', vazios: [[20, 20, 0, 4, 5]] }],
    }
    const andada = (estado) => {
      const [x, y] = estado.pracas[0].p[0]
      let ficha = lugarLivre(estado, x, y)
      let memoria = semMemoria()
      const pacotes = []
      for (let k = 0; k < 60; k += 1) {
        const r = vistaDaJogadora(estado, ficha, memoria, { enfeites: quintaisDoEstado(estado) })
        memoria = r.memoria
        pacotes.push(JSON.stringify(r.pacote))
        const rumo = Math.floor(sorte(s, 800, Math.floor(k / 12)) * 4)
        ficha = andar(estado, ficha, [1, 0, -1, 0][rumo], [0, 1, 0, -1][rumo])
      }
      return pacotes
    }
    const [umas, outras] = [andada(cidade), andada(outra)]
    // Sem mostrar os dois lados: um pacote tem dezenas de milhares de letras.
    assert.ok(umas.every((p, k) => p === outras[k]), `semente ${s}: o pacote muda com o que é só do mestre`)
    const ultimo = JSON.parse(umas.at(-1))
    assert.ok(ultimo.telhados.length > 5 && ultimo.telhados.length < cidade.casas.length * 0.7, `ela viu ${ultimo.telhados.length} telhados`)
    for (const pacote of umas) assert.ok(!proibidas.test(pacote), `semente ${s}: chave que só o mestre pode ter`)
  }
})
