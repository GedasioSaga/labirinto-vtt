// Os três testes do bairro e os três da água. Rodar da raiz do repositório:
//   node --test docs/design/cidades/cidade.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { aguaEm, campoDoEstado } from './fonte/agua.js'
import { cenaDoMestre, quintaisDoEstado } from './fonte/cena.js'
import { cenaPronta } from './fonte/cenaPronta.js'
import { cidadeGrande } from './fonte/cidadeGrande.js'
import {
  abrirCasa, ALCANCE_DO_GESTO, apagar, conferir, criarEstado, linhaDaRua, lugarDaCasa, mudarEscolhas, mudarRua, porBairro, porMuralha, porRua, sortearDeNovo,
} from './fonte/cidade.js'
import { pontoMaisPerto, sorte } from './fonte/contas.js'
import { fazerGesto } from './fonte/conta.js'
import { criarMesa } from './fonte/mesa.js'
import { abrirPonte } from './fonte/ponteDaConta.js'
import { tipoPeloId } from './fonte/tipos.js'
import { ALCANCE_DOS_OLHOS, andar, barcosQueElaVe, lugarLivre, semMemoria, vistaDaJogadora } from './fonte/vista.js'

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

/** Uma volta da ficha pela cidade, com o pacote de cada passo. */
function andada(estado, s, passos, comeco = estado.pracas[0].p[0]) {
  let ficha = lugarLivre(estado, ...comeco)
  let memoria = semMemoria()
  const [pacotes, fichas] = [[], []]
  for (let k = 0; k < passos; k += 1) {
    const r = vistaDaJogadora(estado, ficha, memoria, { enfeites: quintaisDoEstado(estado) })
    memoria = r.memoria
    pacotes.push(JSON.stringify(r.pacote))
    fichas.push(ficha)
    const rumo = Math.floor(sorte(s, 800, Math.floor(k / 12)) * 4)
    ficha = andar(estado, ficha, [1, 0, -1, 0][rumo], [0, 1, 0, -1][rumo])
  }
  return { pacotes, fichas, memoria }
}

test('a cidade murada que o mestre aprovou sai igual, letra por letra, com a mesma semente', () => {
  const soma = createHash('sha256')
  for (let s = 1; s <= 40; s += 1) soma.update(JSON.stringify(cenaPronta(s)))
  for (const s of [1, 4, 9]) {
    const cidade = cenaPronta(s)
    const mexida = porMuralha(porRua(cidade, [[30, 40], [90, 95], [160, 70]]).estado, [[60, 120], [120, 150], [170, 110]]).estado
    for (const e of [cidade, mexida]) soma.update(JSON.stringify([e, cenaDoMestre(e)]))
    soma.update(andada(mexida, s, 40).pacotes.join())
  }
  soma.update(JSON.stringify([...cidadeGrande(7)].pop()))
  assert.equal(soma.digest('hex').slice(0, 20), OURO)
})

/** O resumo do protótipo de antes da água, tirado do código daquela versão. */
const OURO = '9dcdf6cc247b5ace8d19'

const SECA = { ...PRONTA, naAgua: 0, ilhaSolta: 0, caisSolto: 0, pracaNaAgua: 0 }
const EM_PARTES = 4
test('200 sementes de cada cidade com água: nenhuma casa ou praça no mar, toda ilha ligada, todo cais na margem, porto completo, e cheia de até 10.000', async () => {
  const partes = ['costeira', 'arquipelago'].flatMap((tipo) => Array.from({ length: EM_PARTES }, (_, k) => ({ tipo, de: k * 50 + 1, ate: (k + 1) * 50, cheias: [[1000], [3000], [10000], []][k] })))
  const respostas = (await Promise.all([0, 1, 2, 3].map(async (n) => {
    const minhas = []
    for (const parte of partes.filter((_, i) => i % 4 === n)) minhas.push(...(await rodar(parte)).map((r) => ({ ...r, tipo: parte.tipo })))
    return minhas
  }))).flat()
  assert.equal(respostas.filter((r) => r.s).length, 400)
  let [casas, longe] = [0, 0]
  const ilhas = respostas.flatMap((r) => r.ilhas || [])
  assert.ok(ilhas.filter(Boolean).length >= ilhas.length * 0.95, `de ${ilhas.length} ilhas novas, só ${ilhas.filter(Boolean).length} ganharam píer`)
  for (const r of respostas) {
    if (r.ilhas) continue
    if (r.s) assert.equal(r.falta, '', `${r.tipo}, semente ${r.s}: falta ${r.falta}`)
    for (const nome of ['pronta', 'mexida', 'meia', 'toda', 'semMuro', 'cheia']) {
      if (!r[nome]) continue
      const { casas: quantas, longeDaRua, ...resto } = r[nome]
      // Ilha que o mestre acabou de contornar, ou de cortar com mar, ainda não tem ponte: quem liga é ele.
      if (nome !== 'pronta' && nome !== 'cheia') resto.ilhaSolta = 0
      assert.deepEqual(resto, SECA, `${r.tipo}, semente ${r.s || r.pedidas}, ${nome}`)
      casas += quantas
      longe += longeDaRua
    }
    if (r.s) assert.ok(r.pronta.casas >= 100, `${r.tipo}, semente ${r.s}: só ${r.pronta.casas} casas`)
    else assert.ok(Math.abs(r.feitas / r.pedidas - 1) <= 0.06 && r.lado <= 1400, `${r.tipo}: pediu ${r.pedidas}, vieram ${r.feitas} num mapa de ${r.lado}`)
  }
  assert.ok(longe / casas <= 0.05, `${longe} de ${casas} casas com a frente longe da rua`)
})

const rodar = (workerData) => new Promise((ok, falhou) => {
  const respostas = []
  const w = new Worker(new URL('./sementes.mjs', import.meta.url), { workerData })
  w.on('message', (r) => respostas.push(r))
  w.on('error', falhou)
  w.on('exit', () => ok(respostas))
})

test('na água, a página e a conta guardam a mesma cidade, e a jogadora não sabe da ilha que não viu', async () => {
  // A ponte da página, com a conta do outro lado do correio: toda resposta tem de achar quem perguntou.
  const ponte = abrirPonte({ codigo: '', portasDosPintores: null, aoPintorDaPagina: () => {} })
  const pedir = (estado, nome, args) => new Promise((ok) => ponte.fazer(estado, nome, args, ok))
  let naPagina = await ponte.comecar('costeira', 5)
  let direto = tipoPeloId('costeira').pronta(5)
  const passado = []
  for (let k = 0; k < 40; k += 1) {
    const q = (v) => sorte(k, 950, v)
    const p = (v) => [12 + q(v) * (direto.largura - 24), 12 + q(v + 1) * (direto.altura - 24)]
    if (k % 7 === 6) {
      const antes = passado.splice(-2)[0]
      naPagina = antes.naPagina
      direto = antes.direto
      continue
    }
    passado.push({ naPagina, direto })
    const [nome, ...args] = [
      ['porAgua', [p(1), p(3)], { faz: q(5) < 0.7 ? 'agua' : 'terra', tamanho: 8 + q(6) * 10 }],
      ['porRua', [p(1), p(3)], { largura: 3, chao: 'cascalho' }],
      ['porCais', [p(1), p(3)], { feitio: 'quebramar' }],
      ['porMarco', 'farol', ...p(1)],
      ['mudar', 'agua', 0, { ondas: q(1), cor: ['rio', 'frio', 'mar'][k % 3] }],
      ['mudar', 'rua', (direto.ruas.find((r) => !r.feitio && !r.beco) || {}).id, { travessia: ['pedra', 'casas', 'balsa'][k % 3] }],
    ][k % 6]
    const r = await pedir(naPagina, nome, args)
    const certo = fazerGesto(direto, nome, args)
    naPagina = r.estado
    direto = certo.estado
    assert.equal(r.id, certo.id, `gesto ${k}, ${nome}: o cartão abriria outra coisa`)
    assert.equal(JSON.stringify(ordenar(naPagina)), JSON.stringify(ordenar(direto)), `gesto ${k}: ${nome}`)
  }

  await aMesaEspera(ponte)

  const proibidas = /"(total|n|id|semente|bairro|nome|vazios|marcas|planta|modelo|aberta|escolhas|praca|beco|chave|formas|tipoDaCidade|travessia|rotas|fase|marcos)":/
  for (const s of [2, 5, 8]) {
    const cidade = tipoPeloId('costeira').pronta(s)
    // Da praça ela desce até o cais: é onde o mar aparece.
    const cais = cidade.ruas.find((r) => r.feitio === 'cais').p
    const comeco = cais[Math.floor(cais.length / 2)]
    const { pacotes, fichas, memoria } = andada(cidade, s, 60, comeco)
    const ultimo = JSON.parse(pacotes.at(-1))
    assert.ok(ultimo.agua && ultimo.obras.length, `semente ${s}: ela foi ao cais e não viu o mar`)
    for (const pacote of pacotes) assert.ok(!proibidas.test(pacote), `semente ${s}: chave que só o mestre pode ter`)

    const longeDela = longeDoVisto(cidade, memoria)
    assert.ok(longeDela, `semente ${s}: não sobrou mar que ela não viu`)
    const comIlha = fazerGesto(cidade, 'porAgua', [[longeDela, longeDela], { faz: 'terra', tamanho: 12 }]).estado
    const outros = andada(comIlha, s, 60, comeco).pacotes
    const primeiro = pacotes.findIndex((p, k) => p !== outros[k])
    assert.ok(primeiro < 0, `semente ${s}: o pacote conta que há uma ilha fora da vista dela`)

    for (const [k, ficha] of fichas.entries()) {
      for (const barco of barcosQueElaVe(cidade, ficha, k * 3)) {
        assert.deepEqual(Object.keys(barco), ['peca', 'de', 'ate'])
        assert.ok(Math.hypot(barco.de.x - ficha.x, barco.de.y - ficha.y) <= ALCANCE_DOS_OLHOS + 1, 'barco fora da vista')
      }
    }
  }
})

/** Com a conta respondendo depois, como o Worker: nenhum gesto some, e conta que quebra não prende a mesa. */
async function aMesaEspera(ponte) {
  const [erros, deVerdade] = [[], console.error]
  console.error = (texto) => erros.push(texto)
  const conta = { ...ponte, fazer: (estado, nome, args, pronto) => ponte.fazer(estado, nome, args, (r) => setTimeout(pronto, 40, r)) }
  const mesa = criarMesa(await ponte.comecar('murada', 4), conta)
  const quieta = async () => {
    let antes = null
    while (antes !== mesa.estado) {
      antes = mesa.estado
      await new Promise((ok) => setTimeout(ok, 400))
    }
  }
  const [bairro] = mesa.estado.bairros
  const eram = mesa.estado.ruas
  const puxada = () => mesa.estado.ruas.some((r) => !r.beco && !eram.includes(r))
  mesa.sortear(bairro.id)
  mesa.porRua([[60, 60], [140, 120]])
  mesa.experimentar('bairro', bairro.id, { torto: 0.9 })
  mesa.firmar('bairro', bairro.id, { torto: 0.9 })
  await quieta()
  assert.ok(puxada() && mesa.estado.bairros[0].semente !== bairro.semente && mesa.estado.bairros[0].escolhas.torto === 0.9, 'a alça mexida com o gesto ainda na conta apagou o gesto')
  mesa.desfazer()
  await quieta()
  assert.ok(puxada() && mesa.estado.bairros[0].escolhas.torto !== 0.9, 'o desfazer da alça levou a rua junto')

  const inteira = mesa.estado
  mesa.porRua(null)
  await quieta()
  assert.ok(mesa.estado === inteira && /errado/.test(mesa.recado.texto) && erros.length === 1, 'a conta quebrou e a mesa não avisou')
  mesa.porRua([[40, 120], [120, 60]])
  await quieta()
  assert.ok(mesa.estado.ruas.length > inteira.ruas.length, 'depois da conta quebrada a mesa não aceita mais gesto')
  console.error = deVerdade

  const noMar = criarMesa(await ponte.comecar('arquipelago', 7), ponte)
  noMar.porMuralha([[6, 6], [6, 14], [14, 14]])
  noMar.novo.muralha.naAgua = 'beira'
  const ilhas = noMar.estado
  noMar.porMuralha([[6, 6], [6, 14], [14, 14]])
  await new Promise((ok) => setTimeout(ok, 300))
  assert.ok(noMar.estado === ilhas && /só há água/.test(noMar.recado.texto), 'muralha no mar aberto')
}

const ordenar = (estado) => Object.fromEntries(Object.entries(estado).sort(([a], [b]) => (a < b ? -1 : 1)))

/** Um lugar de mar onde uma ilha de 12 quadrados caberia sem encostar em nada que ela já viu. */
function longeDoVisto(cidade, { pisado }) {
  const campo = campoDoEstado(cidade)
  for (let y = 14; y < cidade.altura - 14; y += 3) {
    for (let x = 14; x < cidade.largura - 14; x += 3) {
      if (aguaEm(campo, x, y) < 12) continue
      let viu = false
      for (let v = -10; v <= 10 && !viu; v += 1) for (let u = -10; u <= 10 && !viu; u += 1) viu = pisado.has(Math.floor(y + v) * cidade.largura + Math.floor(x + u))
      if (!viu) return [x, y]
    }
  }
  return null
}
