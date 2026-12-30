// Os três testes das ilhas do seu jeito, das escolhas de cada cidade e do estilo branco e azul. Rodar da raiz do repositório:
//   node --test docs/design/cidades/ilhasECosteira.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import test from 'node:test'
import { ESCOLHAS_DO_ESTILO } from './fonte/branca/escolhasDoEstilo.js'
import { cenaDoMestre, quintaisDoEstado } from './fonte/cena.js'
import { conferir, linhaDaRua } from './fonte/cidade.js'
import { criarCorreio, fazerGesto } from './fonte/conta.js'
import { conferirHoje } from './fonte/hoje/conferirHoje.js'
import { comprimento, sorte } from './fonte/contas.js'
import { ESCOLHAS, maximoDaEscolha, valorDaEscolha } from './fonte/escolhas/escolhas.js'
import { grandeDoTipo, prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { contarMoinhos } from './fonte/ilhas/moinhos.js'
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
const COM_ESCOLHAS = ['murada', 'costeira', 'arquipelago', 'moderna', 'scifi']
const NO_LUGAR = ['moinhos', 'moinhoTam', 'armazens']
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
const cheiaDe = (tipo, casas, gosto, semente = 7) => {
  let cheia = null
  for (const passo of grandeDoTipo(tipoPeloId(tipo), semente, casas, gosto)) cheia = passo.estado
  return cheia
}
/** O que não está na cena e vai à parte para a página: o giro das pás e os barcos que navegam. */
const oQueAnda = (estado) => [estado.jeito?.vento ?? null, portoDoEstado(estado).rotas]
const mudar = (estado, muda) => fazerGesto(estado, 'mudar', ['cidade', 0, muda]).estado
const mudar2 = (estado, ...pares) => pares.reduce((e, [qual, v]) => fazerGesto(e, 'mudar', ['cidade', 0, { [qual]: v }]).estado, estado)
const conferirQualquer = (tipo, estado) => {
  if (!tipoPeloId(tipo).deHoje) return conferir(estado)
  const { casas, faltas } = conferirHoje(estado)
  return { casas, ...faltas }
}
/** A cidade em que esta escolha aparece no cartão: a de fábrica, ou a primeira destas em que ela vale. */
const ONDE_VALE = [{}, { moinhos: 2 }, { parque: true }, { rios: 1 }, { formato: 'rio' }, { formato: 'circulos' }, { formato: 'volta' }, { formato: 'degraus' }, { formato: 'separados' }, { formato: 'peninsula' }]
const comEscolha = (item, montar) => {
  // O quadro só mostra os bairros que a cidade tem.
  if (item.noQuadro) return montar({ bairros: 12 })
  for (const jeito of ONDE_VALE) {
    const estado = montar(jeito)
    if (!item.vale || item.vale(estado)) return estado
  }
  return null
}
/** Outro valor que o controle aceita; `naPonta`, o extremo mais longe do de agora. */
function outroValor(item, estado, naPonta = false) {
  const agora = valorDaEscolha(item, estado)
  if (item.controle === 'liga') return !agora
  if (item.controle === 'cara') return 'musgo-60-grade'
  // O último: o primeiro pode ser o Sorteado, que é o que a cidade já tem.
  if (item.itens) return item.itens.map(([v]) => v).findLast((v) => v !== agora)
  const maior = maximoDaEscolha(item, estado)
  return agora > (item.min + maior) / 2 ? item.min : naPonta ? maior : Math.min(maior, agora + 3 * (item.passo || 0.1))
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
  for (const tipo of COM_ESCOLHAS) {
    const deFabrica = tipoPeloId(tipo).pronta(6)
    for (const item of ESCOLHAS[tipo]) {
      const base = comEscolha(item, (jeito) => (Object.keys(jeito).length ? mudar(deFabrica, { jeito }) : deFabrica))
      if (!base) {
        erros.push(`${tipo}, ${item.nome}: não aparece em cidade nenhuma`)
        continue
      }
      const outra = mudar(base, { jeito: { [item.id]: outroValor(item, base) } })
      const onde = `${tipo}, ${item.nome}`
      if (resumo([{ ...outra, jeito: 0 }, oQueAnda(outra), cenaDoMestre(outra)]) === resumo([{ ...base, jeito: 0 }, oQueAnda(base), cenaDoMestre(base)])) erros.push(`${onde}: o controle não muda nada`)
      if (NO_LUGAR.includes(item.id)) continue
      const volta = mudar(outra, { jeito: { [item.id]: valorDaEscolha(item, base) } })
      // Onde é a semente que dá o valor de fábrica, o que ele escolheu fica guardado mesmo igual ao dela.
      const daSemente = typeof item.fabrica === 'function'
      const semJeito = (e) => (daSemente ? { ...e, jeito: 0 } : e)
      if (resumo([semJeito(volta), cenaDoMestre(volta)]) !== resumo([semJeito(base), cenaDoMestre(base)])) erros.push(`${onde}: voltar ao valor de antes não devolve a cidade`)
    }
    if (tipoPeloId(tipo).deHoje) continue
    const branca = mudar(deFabrica, { estilo: { qual: 'branca' } })
    for (const item of ESCOLHAS_DO_ESTILO) {
      const outra = mudar(branca, { estilo: { [item.id]: outroValor(item, { ...branca, jeito: branca.estilo }) } })
      if (resumo(cenaDoMestre(outra)) === resumo(cenaDoMestre(branca))) erros.push(`${tipo}, estilo, ${item.nome}: o controle não muda nada`)
    }
    if (resumo(mudar(branca, { estilo: { qual: 'telhas' } })) !== resumo(deFabrica)) erros.push(`${tipo}: voltar às telhas não devolve a cidade`)
  }
  // A cidade cheia obedece a toda escolha que o cartão dela mostra.
  for (const tipo of COM_ESCOLHAS) {
    const deSempre = cheiaDe(tipo, 1000, null)
    const repartida = ESCOLHAS[tipo].some((i) => i.noQuadro) && cheiaDe(tipo, 1000, { jeito: { bairros: 12 } })
    for (const item of ESCOLHAS[tipo].filter((i) => i.quando === 'monta')) {
      const base = item.noQuadro ? repartida : item.vale && !item.vale(deSempre) ? cheiaDe(tipo, 1000, { jeito: { semCasa: 3 } }) : deSempre
      if (item.vale && !item.vale(base)) continue
      const valor = outroValor(item, base, true)
      const outra = cheiaDe(tipo, 1000, { jeito: { ...base.jeito, [item.id]: valor } })
      const { casas, longeDaRua: _longe, ...faltas } = conferirQualquer(tipo, outra)
      const onde = `${tipo} cheia, ${item.nome} = ${valor}`
      if (resumo({ ...outra, jeito: 0 }) === resumo({ ...base, jeito: 0 })) erros.push(`${onde}: igual à de fábrica`)
      if (casas < 850 || casas > 1300) erros.push(`${onde}: nasceram ${casas} casas`)
      for (const [qual, quantos] of Object.entries(faltas)) if (quantos) erros.push(`${onde}: ${quantos} ${qual}`)
    }
  }
  for (const quantas of [0, 1, 2]) assert.equal(cheiaDe('murada', 1000, { jeito: { muralhas: quantas, campo: 60, tracado: 'grade' } }).muralhas.length, quantas)
  assert.deepEqual(erros, [])

  // O que o mestre escolheu não some quando a semente sorteia a mesma coisa, e as pontes voltam como eram.
  const murada = criarMesa(tipoPeloId('murada').pronta(2))
  murada.mudar('cidade', 0, { jeito: { tracado: 'redondo' } })
  for (let k = 0; k < 12; k += 1) {
    murada.cidadePronta()
    murada.mudar('cidade', 0, { jeito: { ruas: 3 + (k % 4) } })
    assert.equal(murada.estado.jeito?.tracado, 'redondo', `cidade ${k}: o traçado escolhido sumiu`)
  }
  const ilhas4 = tipoPeloId('arquipelago').pronta(4)
  let vaiEVolta = ilhas4
  for (const ligacao of ['barco', 'pontes', 'barco', 'algumas']) vaiEVolta = mudar(vaiEVolta, { jeito: { ligacao } })
  assert.equal(resumo(vaiEVolta), resumo(ilhas4), 'Só barco e de volta para Algumas pontes não devolve o mapa')
  for (const jeito of [{ moinhos: 5 }, { moinhos: 0 }]) vaiEVolta = mudar(vaiEVolta, { jeito })
  assert.equal(resumo(mudar(vaiEVolta, { fabrica: true })), resumo(ilhas4), 'Voltar ao de fábrica depois dos moinhos')

  // Mudar o tamanho de uma ilha não a tira do lugar nem leva os moinhos dela.
  for (const forma of ['natural', 'redonda', 'comprida', 'recortada', 'lua', 'atol']) {
    let e = prontaDoTipo(tipoPeloId('arquipelago'), 5, { ...BRANCA, jeito: { quantas: 4, distancia: 24, moinhos: 5, ...(forma === 'natural' ? null : { forma }) } })
    const ondeEsta = () => { const { x, y } = terrasDoEstado(e).ilhas.get(id); return [x, y] }
    const id = [...terrasDoEstado(e).ilhas.keys()][0]
    const refeita = (r) => { e = fazerGesto(e, 'mudar', ['ilha', id, { r }]).estado }
    const r = Math.round((e.ilhas?.[id].r ?? 60) - 2)
    refeita(r)
    const [x, y] = ondeEsta()
    const terra = e.agua.formas.flatMap((v) => v.p.flat())
    for (const mais of [1, 2, 3, 2, 1, 0]) refeita(r + mais)
    assert.ok(comprimento(ondeEsta()[0] - x, ondeEsta()[1] - y) < 0.2, `ilha ${forma} andou de ${[x, y]} para ${ondeEsta()}`)
    const agora = e.agua.formas.flatMap((v) => v.p.flat())
    // Meio décimo de quadrado: é o que o arredondamento do centro guardado soma, ida e volta.
    assert.ok(agora.length === terra.length && agora.every((v, k) => Math.abs(v - terra[k]) < 0.05), `ilha ${forma}: o tamanho de antes não devolve a mesma terra`)
    assert.equal(contarMoinhos(e), 5, `ilha ${forma}: moinho sumiu com o tamanho`)
  }

  // A receita traz a cidade inteira: a noite, a neve, a lava, as ondas e as casas da cheia.
  const daReceita = {
    'moderna de noite': mudar2(tipoPeloId('moderna').pronta(3), ['noite', true], ['luz', 0.8]),
    'montanhosa com neve': mudar2(tipoPeloId('montanhosa').pronta(3), ['neve', 0.9]),
    'subterrânea com lava': mudar2(tipoPeloId('subterranea').pronta(3), ['fundo', 'lava'], ['noite', false]),
    'costeira de mar agitado': fazerGesto(tipoPeloId('costeira').pronta(3), 'mudar', ['agua', 0, { ondas: 0.9 }]).estado,
    'costeira cheia': cheiaDe('costeira', 1000, { ...BRANCA, jeito: { muralha: false, moinhos: 3 }, hora: 'noite', luz: 0.4 }),
  }
  for (const [qual, cidade] of Object.entries(daReceita)) assert.equal(resumo(prontaDaReceita(lerReceita(receitaEmTexto(cidade)))), resumo(cidade), `${qual}: ${receitaEmTexto(cidade)}`)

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
    'costeira branca': (k) => ({ tipo: 'costeira', gosto: { ...BRANCA, jeito: { muralha: k % 2 === 0, armazens: k % 9, pierL: k % 3 > 0, navio: true, moinhos: k % 6, costa: costas[k % costas.length], pieres: k % 7 } } }),
    'arquipélago branco': (k) => ({ tipo: 'arquipelago', gosto: { ...BRANCA, jeito: { ...ilhas(k + 7), moinhos: k % 8 } } }),
  }
  for (const [nome, caso] of Object.entries(COMBINACOES)) {
    const { erros, casas, longe } = await conferirCasos(SEMENTES.map((semente) => ({ semente, ...caso(semente) })))
    assert.deepEqual(erros.slice(0, 12), [], `${nome}: ${erros.length} erros`)
    assert.ok(longe / casas <= 0.05, `${nome}: ${longe} de ${casas} casas com a frente longe da rua`)
  }
  const extremos = ['murada', 'costeira'].flatMap((tipo) => ESCOLHAS[tipo].filter((i) => i.quando === 'monta').flatMap((item) => {
    const valores = item.itens ? item.itens.map(([v]) => v) : item.controle === 'liga' ? [true, false] : [item.min, maximoDaEscolha(item, {})]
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

  // A costa trocou com a mesma semente: ela entra como quem nunca viu esta cidade.
  const deVolta = (correio, gestos) => {
    let { numero } = correio.atender({ pedido: 'comecar', tipo: 'costeira', semente: 5 })
    let { ficha } = correio.atender({ pedido: 'entrar', de: numero, versao: 1 })
    for (let k = 0; k < 8; k += 1) ficha = correio.atender({ pedido: 'olhar', ficha: { x: ficha.x + 1, y: ficha.y + 1 }, versao: 2 + k }).ficha
    for (const muda of gestos) ({ numero } = correio.atender({ pedido: 'fazer', de: numero, nome: 'mudar', args: ['cidade', 0, muda] }))
    return correio.atender({ pedido: 'entrar', de: numero, versao: 20 })
  }
  for (const costa of ['foz', 'cabo']) {
    const nova = fazerGesto(tipoPeloId('costeira').pronta(5), 'mudar', ['cidade', 0, { jeito: { costa } }]).estado
    const primeira = vistaDaJogadora(nova, lugarLivre(nova, ...ondeElaNasce(nova)), semMemoria(), { enfeites: quintaisDoEstado(nova) }).pacote
    const dela = deVolta(criarCorreio({ aosPintores: () => {} }), [{ jeito: { costa } }])
    assert.equal(texto(dela.pacote), texto(primeira), `costa ${costa}: ela recebeu o que nunca viu`)
    assert.ok(dela.outroMapa)
  }
  // Trocar só a aparência não faz a jogadora esquecer o que já andou.
  assert.ok(!deVolta(criarCorreio({ aosPintores: () => {} }), [{ estilo: { qual: 'branca' } }, { jeito: { mata: 0.9 } }]).outroMapa)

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
