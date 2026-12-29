// Os três testes das ilhas do seu jeito, das escolhas de cada cidade e do estilo branco e azul. Rodar da raiz do repositório:
//   node --test docs/design/cidades/ilhasECosteira.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import test from 'node:test'
import { ESCOLHAS_DO_ESTILO } from './fonte/branca/escolhasDoEstilo.js'
import { cenaDoMestre, quintaisDoEstado } from './fonte/cena.js'
import { conferir, linhaDaRua } from './fonte/cidade.js'
import { fazerGesto } from './fonte/conta.js'
import { comprimento, sorte } from './fonte/contas.js'
import { ESCOLHAS, valorDaEscolha } from './fonte/escolhas/escolhas.js'
import { grandeDoTipo, prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { ilhaCabe } from './fonte/ilhas/gestosDasIlhas.js'
import { terrasDoEstado } from './fonte/ilhas/terras.js'
import { criarMesa } from './fonte/mesa.js'
import { abrirPonte } from './fonte/ponteDaConta.js'
import { portoDoEstado } from './fonte/porto.js'
import { tipoPeloId } from './fonte/tipos.js'
import { ALCANCE_DOS_OLHOS, andar, lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'
import { conferirCasos } from './sementesDasIlhas.mjs'

const { pecas, pintorNoNode } = createRequire(import.meta.url)('./fonte/montar.cjs')

/** Tirado em 29/12/2026, antes da primeira linha das escolhas. Os outros cinco tipos estão em `cidadesAltas.test.mjs`. */
const OURO = {
  'montanhosa: 12 sementes': '97463efa8cf86358105e',
  'montanhosa: cheia de 1.000': '4850625543651a883629',
  'montanhosa: azulejo do nível 0': 'a6fce6b9d5ad98b81183',
  'montanhosa: azulejo do nível 2': '297c30ed88f3dcb7c6c3',
  'montanhosa: azulejo do nível 5': '5ef1a1f7f26359c0bb73',
  'subterranea: 12 sementes': '6cd41df09e7cf30ef5bd',
  'subterranea: cheia de 1.000': '79d031fefb9861237af5',
  'subterranea: azulejo do nível 0': '9762c2585fca38e28189',
  'subterranea: luz do nível 0': 'd2df5ea6d6d9b344d744',
  'subterranea: azulejo do nível 2': '5f5d50120a3bfe14d06c',
  'subterranea: luz do nível 2': '991d87345892fc68d7a2',
  'subterranea: azulejo do nível 5': 'f70a9ab322adde288102',
  'subterranea: luz do nível 5': 'e941b6f77e459ab33737',
}
/** Estas mexem na cidade que está na mesa: voltar o controle não traz a casa que abriu espaço. Quem desfaz é o Ctrl+Z. */
const NO_LUGAR = ['ligacao', 'moinhos', 'armazens']
const BRANCA = { estilo: { qual: 'branca' }, agua: { cor: 'turquesa', areia: 'dourada', rocha: 'rosada' } }
const SEMENTES = Array.from({ length: Number(process.env.SEMENTES) || 200 }, (_, k) => k + 1)

const resumo = (coisa) => {
  const h = createHash('sha256')
  const entrar = (v) => {
    if (ArrayBuffer.isView(v)) return h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength))
    if (Array.isArray(v)) return void (h.update('['), v.forEach(entrar), h.update(']'))
    if (v && typeof v === 'object') return void Object.keys(v).sort().forEach((k) => (h.update(k), entrar(v[k])))
    return h.update(`${JSON.stringify(v)},`)
  }
  entrar(coisa)
  return h.digest('hex').slice(0, 20)
}
/** O que não está na cena e vai à parte para a página: o giro das pás e os barcos que navegam. */
const oQueAnda = (estado) => [estado.jeito?.vento ?? null, portoDoEstado(estado).rotas]
const mudar = (estado, muda) => fazerGesto(estado, 'mudar', ['cidade', 0, muda]).estado
/** Outro valor que o controle aceita, longe do de agora. */
function outroValor(item, estado) {
  const agora = valorDaEscolha(item, estado)
  if (item.controle === 'liga') return !agora
  if (item.itens) return item.itens.map(([v]) => v).find((v) => v !== agora)
  return agora > (item.min + item.max) / 2 ? item.min : Math.min(item.max, agora + 3 * (item.passo || 0.1))
}

test('de fábrica tudo sai igual, cada escolha muda alguma coisa e volta, é um desfazer por mudança e a receita guarda a cidade', () => {
  const pintor = pintorNoNode().criarPintor(pecas())
  const tirado = {}
  for (const id of ['montanhosa', 'subterranea']) {
    const { pronta, grande } = tipoPeloId(id)
    const cidades = Array.from({ length: 12 }, (_, k) => pronta(k + 1))
    tirado[`${id}: 12 sementes`] = resumo(cidades.map((e) => [e, cenaDoMestre(e)]))
    let cheia = null
    for (const passo of grande(7, 1000)) cheia = passo.estado
    tirado[`${id}: cheia de 1.000`] = resumo([cheia, cenaDoMestre(cheia)])
    pintor.trocarCena(cenaDoMestre(cidades[3]))
    for (const [nivel, i, j] of [[0, 14, 14], [2, 3, 3], [5, 0, 0]]) {
      tirado[`${id}: azulejo do nível ${nivel}`] = resumo(pintor.pintarAzulejo(nivel, i, j))
      if (cidades[3].noite) tirado[`${id}: luz do nível ${nivel}`] = resumo(pintor.luz())
    }
  }
  assert.deepEqual(tirado, OURO)

  const erros = []
  for (const tipo of ['murada', 'costeira', 'arquipelago']) {
    const deFabrica = tipoPeloId(tipo).pronta(6)
    for (const item of ESCOLHAS[tipo]) {
      const base = item.vale && !item.vale(deFabrica) ? mudar(deFabrica, { jeito: { moinhos: 2 } }) : deFabrica
      const outra = mudar(base, { jeito: { [item.id]: outroValor(item, base) } })
      const onde = `${tipo}, ${item.nome}`
      if (resumo([{ ...outra, jeito: 0 }, oQueAnda(outra), cenaDoMestre(outra)]) === resumo([{ ...base, jeito: 0 }, oQueAnda(base), cenaDoMestre(base)])) erros.push(`${onde}: o controle não muda nada`)
      if (NO_LUGAR.includes(item.id)) continue
      const volta = mudar(outra, { jeito: { [item.id]: valorDaEscolha(item, base) } })
      if (resumo([volta, cenaDoMestre(volta)]) !== resumo([base, cenaDoMestre(base)])) erros.push(`${onde}: voltar ao valor de antes não devolve a cidade`)
    }
    const branca = mudar(deFabrica, { estilo: { qual: 'branca' } })
    for (const item of ESCOLHAS_DO_ESTILO) {
      const outra = mudar(branca, { estilo: { [item.id]: outroValor(item, { ...branca, jeito: branca.estilo }) } })
      if (resumo(cenaDoMestre(outra)) === resumo(cenaDoMestre(branca))) erros.push(`${tipo}, estilo, ${item.nome}: o controle não muda nada`)
    }
    if (resumo(mudar(branca, { estilo: { qual: 'telhas' } })) !== resumo(deFabrica)) erros.push(`${tipo}: voltar às telhas não devolve a cidade`)
  }
  assert.deepEqual(erros, [])

  const mesa = criarMesa(tipoPeloId('costeira').pronta(3))
  const passos = [resumo(mesa.estado)]
  for (const muda of [{ jeito: { pierL: true } }, { jeito: { moinhos: 2 } }, { estilo: { qual: 'branca' } }, { estilo: { parede: 'creme' } }, { hora: 'tarde' }, { luz: 0.3 }]) {
    mesa.mudar('cidade', 0, muda)
    assert.notEqual(resumo(mesa.estado), passos.at(-1), `${JSON.stringify(muda)} não mudou a cidade`)
    passos.push(resumo(mesa.estado))
  }
  const receita = mesa.receita()
  assert.equal(resumo(prontaDaReceita(lerReceita(receita))), passos.at(-1), 'a receita não devolve a mesma cidade')
  mesa.cidadePronta()
  const semASemente = (texto) => texto.split(' ').filter((_, k) => k !== 1).join(' ')
  assert.equal(semASemente(receitaEmTexto(mesa.estado)), semASemente(receita), 'outra cidade pronta perdeu o que ele escolheu')
  mesa.trocarTipo('murada')
  mesa.trocarTipo('costeira')
  assert.equal(semASemente(receitaEmTexto(mesa.estado)), semASemente(receita), 'ida à murada e volta perdeu o que ele escolheu')
  for (let k = 0; k < 3; k += 1) mesa.desfazer()
  for (const antes of passos.reverse()) {
    assert.equal(resumo(mesa.estado), antes, 'um Ctrl+Z por mudança')
    mesa.desfazer()
  }
})

test('200 sementes por combinação: nada na rua, na água ou sobreposto, só barco sem ponte e com cais, pontes até toda ilha com casa, e cheia de 10.000', async () => {
  const [formas, arrumacoes] = ['forma', 'arruma'].map((id) => ESCOLHAS.arquipelago.find((i) => i.id === id).itens.map(([v]) => v))
  const ilhas = (k) => ({ quantas: 1 + (k % 24), forma: formas[k % formas.length], arruma: arrumacoes[k % arrumacoes.length], ...(k % 5 ? null : { principal: 34 + (k % 7) * 12, outras: 12 + (k % 6) * 7, distancia: 4 + (k % 4) * 11, varia: (k % 3) / 2 }) })
  const costas = ESCOLHAS.costeira.find((i) => i.id === 'costa').itens.map(([v]) => v)
  const COMBINACOES = {
    pontes: (k) => ({ tipo: 'arquipelago', ligacao: 'pontes', gosto: { jeito: { ...ilhas(k), ligacao: 'pontes' } } }),
    'só barco': (k) => ({ tipo: 'arquipelago', ligacao: 'barco', gosto: { jeito: { ...ilhas(k), ligacao: 'barco' } } }),
    'costeira branca': (k) => ({ tipo: 'costeira', gosto: { ...BRANCA, jeito: { muralha: k % 2 === 0, armazens: k % 11, pierL: k % 3 > 0, navio: true, moinhos: k % 6, costa: costas[k % costas.length], pieres: k % 7 } } }),
    'arquipélago branco': (k) => ({ tipo: 'arquipelago', gosto: { ...BRANCA, jeito: { ...ilhas(k + 7), moinhos: k % 8 } } }),
  }
  for (const [nome, caso] of Object.entries(COMBINACOES)) {
    const { erros, casas, longe } = await conferirCasos(SEMENTES.map((semente) => ({ semente, ...caso(semente) })))
    assert.deepEqual(erros.slice(0, 12), [], `${nome}: ${erros.length} erros`)
    assert.ok(longe / casas <= 0.05, `${nome}: ${longe} de ${casas} casas com a frente longe da rua`)
  }
  const extremos = ['murada', 'costeira'].flatMap((tipo) => ESCOLHAS[tipo].filter((i) => i.quando === 'monta').flatMap((item) => {
    const valores = item.itens ? item.itens.map(([v]) => v) : item.controle === 'liga' ? [true, false] : [item.min, item.max]
    return valores.flatMap((v) => SEMENTES.slice(0, 20).map((semente) => ({ tipo, semente, gosto: { jeito: { [item.id]: v } } })))
  }))
  const { erros } = await conferirCasos(extremos)
  assert.deepEqual(erros.slice(0, 12), [], `extremos: ${erros.length} erros`)

  for (const [tipo, jeito] of [['costeira', { armazens: 6, moinhos: 3, pierL: true }], ['arquipelago', { ligacao: 'barco', moinhos: 6 }]]) {
    for (const pedidas of SEMENTES.length < 200 ? [1000] : [1000, 10000]) {
      let cheia = null
      for (const passo of grandeDoTipo(tipoPeloId(tipo), 7, pedidas, { ...BRANCA, jeito })) cheia = passo.estado
      const { casas, longeDaRua, ...faltas } = conferir(cheia)
      assert.ok(longeDaRua / casas <= 0.05, `${tipo} branca de ${pedidas}: ${longeDaRua} casas com a frente longe da rua`)
      // As casas em cima da ponte saem quando só dá para ir de barco, e cada moinho abre espaço.
      assert.ok(casas >= pedidas * 0.95 && casas <= pedidas * 1.08, `${tipo} branca de ${pedidas}: nasceram ${casas}`)
      assert.deepEqual(Object.entries(faltas).filter(([, quantos]) => quantos), [], `${tipo} branca de ${pedidas}`)
      assert.ok(cenaDoMestre(cheia).telhados.every((t) => t.veste), `${tipo} branca de ${pedidas}: casa sem o estilo`)
    }
  }
})

const texto = (pacote) => JSON.stringify(pacote, (_, v) => (ArrayBuffer.isView(v) ? [...v] : v))
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v)
/** O passeio dela: 26 paradas pelas ruas da ilha onde ela nasce. */
function passeio(estado, s) {
  const enfeites = quintaisDoEstado(estado)
  let ficha = lugarLivre(estado, ...ondeElaNasce(estado))
  let memoria = semMemoria()
  const pacotes = []
  for (let k = 0; k < 26; k += 1) {
    const r = vistaDaJogadora(estado, ficha, memoria, { enfeites })
    memoria = r.memoria
    pacotes.push(r.pacote)
    const rumo = Math.floor(sorte(s, 800, Math.floor(k / 5)) * 4)
    for (let p = 0; p < 3; p += 1) ficha = andar(estado, ficha, [1, 0, -1, 0][rumo], [0, 1, 0, -1][rumo])
  }
  return { pacotes, memoria }
}

test('o pacote da jogadora não conta a ilha que ela não viu nem o que o mestre escolheu, e a página guarda a mesma cidade que a conta', async () => {
  const proibidas = /"(total|n|id|semente|bairro|nome|vazios|marcas|planta|modelo|aberta|escolhas|formas|tipoDaCidade|travessia|rotas|fase|marcos|ilhas|ilha|qual|cupulas|cones|abobadas|terracos|flores|palmeiras|quantas|moinhos|proximo)":|"jeito":(?!\d)/
  for (const s of [3, 5]) {
    const cidade = prontaDoTipo(tipoPeloId('arquipelago'), s, { ...BRANCA, jeito: { quantas: 12, ligacao: 'barco', moinhos: 8 }, hora: 'tarde', luz: 0.7 })
    const { pacotes, memoria } = passeio(cidade, s)
    const escritos = pacotes.map(texto)
    assert.ok(pacotes.at(-1).telhados.length > 3 && pacotes.at(-1).telhados.length < cidade.casas.length)
    for (const e of escritos) assert.ok(!proibidas.test(e), `chave que só o mestre pode ter, ${(proibidas.exec(e) || [])[0]}`)
    const vistos = [...memoria.pisado].map((q) => [q % cidade.largura, Math.floor(q / cidade.largura)])
    const longe = ([x, y]) => vistos.every(([a, b]) => comprimento(a - x, b - y) > ALCANCE_DOS_OLHOS + 8)
    const terras = terrasDoEstado(cidade)
    const dela = (id) => cidade.ruas.filter((r) => linhaDaRua(r).some((p) => terras.quem(...p, 3) === id))
    const soltas = [...terras.ilhas.keys()].filter((id) => terras.beiraDaIlha(id, 6).every(longe) && dela(id).every((r) => linhaDaRua(r).every(longe)))
    assert.ok(soltas.length, `semente ${s}: não há ilha inteira fora da vista`)
    const id = soltas[0]
    const [dx, dy] = [[2, 0], [-2, 0], [0, 2], [0, -2]].find(([a, b]) => ilhaCabe(cidade, id, { dx: a, dy: b }))
    const outras = {
      movida: fazerGesto(cidade, 'mudar', ['ilha', id, { dx, dy }]).estado,
      apagada: fazerGesto(cidade, 'apagar', [{ tipo: 'ilha', id }]).estado,
      'com outras escolhas anotadas': { ...cidade, jeito: { ...cidade.jeito, quantas: 3, semCasa: 2, varia: 0.1 }, ilhas: {} },
    }
    for (const [como, outra] of Object.entries(outras)) {
      assert.notEqual(outra, cidade, `ilha ${como}`)
      passeio(outra, s).pacotes.forEach((p, k) => assert.ok(texto(p) === escritos[k], `semente ${s}, parada ${k}: o pacote muda com a ilha ${como}`))
    }
  }

  const ponte = abrirPonte({ codigo: '', portasDosPintores: null, aoPintorDaPagina: () => {} })
  let naPagina = await ponte.comecar('arquipelago', 4)
  let direto = tipoPeloId('arquipelago').pronta(4)
  const id = [...terrasDoEstado(direto).ilhas.keys()][2]
  const cidade = (muda) => ['mudar', 'cidade', 0, muda]
  const ilha = (muda) => ['mudar', 'ilha', id, muda]
  const gestos = [
    ilha({ rumo: 0.4 }), ilha({ rumo: 0.4 }), ilha({ dx: 2, dy: -1 }), ilha({ tem: 'mata' }), ilha({ forma: 'redonda' }), ilha({ r: 14 }), ilha({ tem: 'vila' }),
    cidade({ jeito: { ligacao: 'barco' } }), cidade({ estilo: { qual: 'branca' } }), cidade({ estilo: { cor: '#7a3fa0' } }), cidade({ hora: 'noite' }), cidade({ luz: 0.2 }),
    ['mudar', 'agua', 0, { areia: 'rosada', rocha: 'rosada' }], ['mudar', 'agua', 0, { areia: 'clara', rocha: 'cinza' }], cidade({ jeito: { moinhos: 4 } }), cidade({ jeito: { vento: 1 } }),
    ['apagar', { tipo: 'ilha', id }], cidade({ jeito: { quantas: 4 } }), cidade({ hora: 'dia' }), cidade({ estilo: { qual: 'telhas' } }), cidade({ fabrica: true }),
  ]
  for (const [k, [nome, ...args]] of gestos.entries()) {
    const r = await new Promise((ok) => ponte.fazer(naPagina, nome, args, ok))
    const certo = fazerGesto(direto, nome, args)
    // Pedir o mesmo rumo outra vez não gira de novo; o resto muda sempre.
    assert.equal(certo.estado === direto, k === 1, `gesto ${k}, ${JSON.stringify(args)}`)
    naPagina = r.estado
    direto = certo.estado
    assert.equal(JSON.stringify(ordenar(naPagina)), JSON.stringify(ordenar(direto)), `gesto ${k}, ${JSON.stringify(args)}`)
  }
  assert.equal(resumo(direto), resumo(tipoPeloId('arquipelago').pronta(4)), 'tudo de volta ao de fábrica é a cidade de sempre')
})
