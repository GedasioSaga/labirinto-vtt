// Os três testes da cidade moderna e da sci-fi. Rodar da raiz do repositório:
//   node --test docs/design/cidades/cidadeDeHoje.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import test from 'node:test'
import { caixasMudadas, cenaDoMestre } from './fonte/cena.js'
import { fazerGesto } from './fonte/conta.js'
import { comprimento, medirLinha, sorte } from './fonte/contas.js'
import { abreEste } from './fonte/hoje/gestosDeHoje.js'
import { conferirHoje } from './fonte/hoje/conferirHoje.js'
import { transitoDoEstado } from './fonte/hoje/transito.js'
import { linhaDaVia } from './fonte/hoje/vias.js'
import { abrirPonte } from './fonte/ponteDaConta.js'
import { tipoPeloId } from './fonte/tipos.js'
import { ALCANCE_DOS_OLHOS, andar, barcosQueElaVe, lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'
import { VOLTAS_NO_CHAO, conferirSementes, voltasNoChao } from './sementesDeHoje.mjs'

const { pecas, pintorNoNode } = createRequire(import.meta.url)('./fonte/montar.cjs')

/** Tirado em 29/12/2026, antes da primeira linha destas duas cidades. Mudar um número destes é mudar a cidade do dono. */
const OURO = {
  'murada: 12 sementes': 'eca07df958f3463faeda',
  'murada: azulejo do nível 0': 'f01d8dbdb61ea51adf6d',
  'murada: azulejo do nível 2': '1bf209897a7e4b4d86bf',
  'murada: azulejo do nível 5': '827acdec5b20d2e61bfd',
  'costeira: 12 sementes': '5300d4faf93624bafb87',
  'costeira: cheia de 1.000': '92e2bab8147057d4bbe7',
  'costeira: azulejo do nível 0': '4e6e3a1943108ada87a6',
  'costeira: azulejo do nível 2': 'c96119974fa6f0afe9b0',
  'costeira: azulejo do nível 5': '5c6a3dc808838e4ba2ba',
  'arquipelago: 12 sementes': 'b6b9eac5d15f4822afb9',
  'arquipelago: cheia de 1.000': '69bb0f9692c58d0abafe',
  'arquipelago: azulejo do nível 0': 'd838ad3329c14a4ec014',
  'arquipelago: azulejo do nível 2': '0c5a27b7243b0b74533d',
  'arquipelago: azulejo do nível 5': '5633193bbe1cc3ab1ab2',
}

const resumo = (coisa) => {
  const h = createHash('sha256')
  // Vetor de números vai em bytes: em texto, o campo da água de um mapa grande passa de cem megabytes.
  const andar = (v) => {
    if (ArrayBuffer.isView(v)) return h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength))
    if (Array.isArray(v)) return void (h.update('['), v.forEach(andar), h.update(']'))
    if (v && typeof v === 'object') return void Object.keys(v).sort().forEach((k) => (h.update(k), andar(v[k])))
    return h.update(`${JSON.stringify(v)},`)
  }
  andar(coisa)
  return h.digest('hex').slice(0, 20)
}

test('as três cidades de antes saem iguais, byte a byte: estado, cena e azulejo', () => {
  const pintor = pintorNoNode().criarPintor(pecas())
  const tirado = {}
  for (const id of ['murada', 'costeira', 'arquipelago']) {
    const { pronta, grande } = tipoPeloId(id)
    const cidades = Array.from({ length: 12 }, (_, k) => pronta(k + 1))
    tirado[`${id}: 12 sementes`] = resumo(cidades.map((e) => [e, cenaDoMestre(e)]))
    let cheia = null
    if (id !== 'murada') for (const passo of grande(7, 1000)) cheia = passo.estado
    if (cheia) tirado[`${id}: cheia de 1.000`] = resumo([cheia, cenaDoMestre(cheia)])
    for (const [nivel, i, j] of [[0, 14, 14], [2, 3, 3], [5, 0, 0]]) {
      pintor.trocarCena(cenaDoMestre(cidades[3]))
      tirado[`${id}: azulejo do nível ${nivel}`] = resumo(pintor.pintarAzulejo(nivel, i, j))
    }
  }
  assert.deepEqual(tirado, OURO)
})

const SEMENTES = Array.from({ length: 200 }, (_, k) => k + 1)
/** Quanto a cidade cheia pode passar do número pedido: o último bairro começado termina. Faltar, não pode. */
const SOBRA_DA_CHEIA = 0.04

test('200 sementes de cada tipo: nada na rua, sobreposto ou sem acesso, viaduto no chão dos dois lados, tudo o que ele pediu, e cheia de até 10.000', async () => {
  for (const tipo of ['moderna', 'scifi']) {
    const erros = await conferirSementes(tipo, SEMENTES)
    assert.deepEqual(erros.slice(0, 12), [], `${erros.length} erros em ${tipo}`)
    // No mapa que o mestre desenha do zero os carros também andam.
    const aMao = fazerGesto(tipoPeloId(tipo).vazia(240, 200, 5), 'porBairro', [[[30, 30], [180, 30], [180, 150], [30, 150]], { semente: 3 }]).estado
    assert.ok(voltasNoChao(transitoDoEstado(aMao)) >= VOLTAS_NO_CHAO, `${tipo} feita à mão: ${voltasNoChao(transitoDoEstado(aMao))} voltas de carro`)
    // A semente 116 sorteia parque demais para as 10.000, e a 227 enche os anéis de plataformas.
    for (const [semente, pedidas] of [[7, 1000], [7, 3000], [116, 10000], [227, 10000]]) {
      let cheia = null
      for (const passo of tipoPeloId(tipo).grande(semente, pedidas)) cheia = passo.estado
      const sobra = cheia.casas.length / pedidas - 1
      assert.ok(sobra >= 0 && sobra <= SOBRA_DA_CHEIA, `${tipo} ${semente} de ${pedidas}: nasceram ${cheia.casas.length}`)
      const faltas = Object.entries(conferirHoje(cheia).faltas).filter(([, quantos]) => quantos)
      assert.deepEqual(faltas, [], `${tipo} ${semente} de ${pedidas}`)
    }
  }
})

function andada(estado, s, passos) {
  let ficha = lugarLivre(estado, ...ondeElaNasce(estado))
  let memoria = semMemoria()
  const [pacotes, fichas] = [[], []]
  for (let k = 0; k < passos; k += 1) {
    const r = vistaDaJogadora(estado, ficha, memoria, { enfeites: [] })
    memoria = r.memoria
    pacotes.push(JSON.stringify(r.pacote))
    fichas.push(ficha)
    const rumo = Math.floor(sorte(s, 800, Math.floor(k / 14)) * 4)
    ficha = andar(estado, ficha, [1, 0, -1, 0][rumo], [0, 1, 0, -1][rumo])
  }
  return { pacotes, fichas, memoria }
}
/** Um quadrado do mapa, de `lado`, com tudo a mais de 30 de onde ela já viu. */
function longeDoVisto({ largura, altura }, { pisado }, lado) {
  const vistos = [...pisado].map((q) => [q % largura, Math.floor(q / largura)])
  for (const [fx, fy] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88], [0.5, 0.1], [0.5, 0.9]]) {
    const [x, y] = [largura * fx, altura * fy]
    if (vistos.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > lado / 2 + 30)) return [[x - lado / 2, y - lado / 2], [x + lado / 2, y - lado / 2], [x + lado / 2, y + lado / 2], [x - lado / 2, y + lado / 2]].map(([a, b]) => [Math.min(largura - 2, Math.max(2, a)), Math.min(altura - 2, Math.max(2, b))])
  }
  return null
}
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v)

test('o pacote da jogadora não muda com o que é só do mestre, e a página guarda a mesma cidade que a conta', async () => {
  // `nome` vai: é o da peça solta que ela viu (o banco, o carro parado), não o do bairro.
  const proibidas = /"(total|n|id|semente|bairro|vazios|marcas|planta|modelo|aberta|andar|andares|uso|lote|escolhas|contorno|chave|especie|rotas|fase|linhas|nivel|lajes|elevadas|daPlataforma|ordem|altos|paradas)":|"passeio"/
  for (const [tipo, s] of [['moderna', 3], ['moderna', 8], ['scifi', 3], ['scifi', 6]]) {
    const cidade = tipoPeloId(tipo).pronta(s)
    const { pacotes, fichas, memoria } = andada(cidade, s, 70)
    const ultimo = JSON.parse(pacotes.at(-1))
    assert.ok(ultimo.ruas.length && ultimo.corpos.length > 3 && ultimo.corpos.length < cidade.casas.length, `${tipo} ${s}: ela viu ${ultimo.corpos.length} construções`)
    for (const pacote of pacotes) assert.ok(!proibidas.test(pacote), `${tipo} ${s}: chave que só o mestre pode ter, ${(proibidas.exec(pacote) || [])[0]}`)

    // A estação fica no alto, mas da rua se vê.
    const trilho = cidade.elevadas.find((v) => (v.estacoes || []).length)
    const [ex, ey] = medirLinha(linhaDaVia(trilho)).em(trilho.estacoes[0])
    const daRua = lugarLivre(cidade, ex + 4, ey + 4)
    assert.ok(comprimento(daRua.x - ex, daRua.y - ey) < ALCANCE_DOS_OLHOS, `${tipo} ${s}: sem lugar perto da estação`)
    const perto = vistaDaJogadora(cidade, daRua, semMemoria(), { enfeites: [] }).pacote.corpos
    assert.ok(perto.some((c) => c.z0 >= trilho.z - 0.4 && comprimento(c.x - ex, c.y - ey) < 4), `${tipo} ${s}: ela não vê a estação de trem`)

    // Idade e Altura são alças do mestre: mexer nelas não apaga da memória dela o que ela já viu.
    let mexida = cidade
    for (const b of cidade.bairros) for (const k of ['idade', 'altura']) mexida = fazerGesto(mexida, 'mudar', ['bairro', b.id, { [k]: b.escolhas[k] > 0.5 ? 0.1 : 0.9 }]).estado
    const lembra = (estado) => vistaDaJogadora(estado, fichas.at(-1), memoria, { enfeites: [] }).pacote.corpos.length
    assert.ok(lembra(mexida) >= lembra(cidade), `${tipo} ${s}: ela lembrava de ${lembra(cidade)} corpos e ficou com ${lembra(mexida)}`)

    // Prédio aberto num andar qualquer, números trocados, sorteio de bairro trocado e um bairro e uma plataforma onde ela não esteve.
    const abrem = cidade.casas.filter(abreEste)
    let outra = cidade
    for (let k = 0; k < 40; k += 1) {
      const casa = abrem[(k * 5) % abrem.length]
      outra = fazerGesto(outra, 'abrirCasa', [casa[0]]).estado
      if (casa[6] > 1) outra = fazerGesto(outra, 'mudar', ['casa', casa[0], { andar: k % casa[6] }]).estado
    }
    assert.ok(outra.casas.filter((c) => c[8] & 1).length > 20)
    outra = { ...outra, proximo: outra.proximo + 9000, casas: outra.casas.map((c) => [c[0] + 5000, ...c.slice(1)]).reverse() }
    const longe = longeDoVisto(cidade, memoria, 40)
    assert.ok(longe, `${tipo} ${s}: não sobrou lugar que ela não viu`)
    outra = fazerGesto(outra, 'porBairro', [longe, { semente: 5, uso: tipo === 'moderna' ? 'centro' : 'torres', nivel: tipo === 'scifi' ? 1 : 0 }]).estado
    const outros = andada(outra, s, 70).pacotes
    assert.ok(pacotes.every((p, k) => p === outros[k]), `${tipo} ${s}: o pacote muda com o que é só do mestre`)

    for (const [k, ficha] of fichas.entries()) for (const [i, carro] of barcosQueElaVe(cidade, ficha, k * 2).entries()) {
      assert.deepEqual(carro, barcosQueElaVe(outra, ficha, k * 2)[i], `${tipo} ${s}: o carro muda com o que é só do mestre`)
      assert.deepEqual(Object.keys(carro), ['peca', 'z', 'de', 'ate'])
      assert.ok(Math.hypot(carro.de.x - ficha.x, carro.de.y - ficha.y) <= ALCANCE_DOS_OLHOS + 1, 'carro fora da vista')
    }
  }

  const ponte = abrirPonte({ codigo: '', portasDosPintores: null, aoPintorDaPagina: () => {} })
  for (const tipo of ['moderna', 'scifi']) {
    let naPagina = await ponte.comecar(tipo, 4)
    let direto = tipoPeloId(tipo).pronta(4)
    for (let k = 0; k < 27; k += 1) {
      const q = (v) => sorte(k, 950, v)
      const p = (v) => [12 + q(v) * (direto.largura - 24), 12 + q(v + 1) * (direto.altura - 24)]
      const [[x, y], chao] = [p(1), direto.bairros.filter((b) => !b.nivel)]
      const alvo = chao[Math.floor(q(7) * chao.length)].id
      const [nome, ...args] = [
        ['porBairro', [[x, y], [x + 44, y + 3], [x + 40, y + 40], [x - 2, y + 38]], { semente: k, nivel: tipo === 'scifi' ? k % 3 : 0 }],
        ['porRua', [p(1), p(3)], { via: ['avenida', 'viaduto', 'trilho', 'rio'][k % 4] }],
        ['mudar', 'bairro', alvo, k % 2 ? { altura: q(5) } : { uso: tipo === 'scifi' ? 'gasto' : 'fabrica' }],
        ['mudar', 'cidade', 0, { noite: k % 4 < 2, luz: q(4) }],
        ['sortearDeNovo', alvo, 600 + k],
        ['apagar', { tipo: 'casa', id: direto.casas[Math.floor(q(6) * direto.casas.length)][0] }],
        ['apagar', { tipo: 'rua', id: direto.ruas[Math.floor(q(6) * direto.ruas.length)].id }],
        ['encherVazios', alvo],
        ['apagar', { tipo: 'bairro', id: alvo }],
      ][k % 9]
      const r = await new Promise((ok) => ponte.fazer(naPagina, nome, args, ok))
      const certo = fazerGesto(direto, nome, args)
      // Caixa sem fim faria o círculo que revela o gesto quebrar no meio do quadro.
      const caixas = caixasMudadas(cenaDoMestre(direto), cenaDoMestre(certo.estado))
      assert.ok(caixas && caixas.every((c) => c.every(Number.isFinite)), `${tipo}, gesto ${k}, ${nome}: caixa sem tamanho`)
      naPagina = r.estado
      direto = certo.estado
      assert.equal(r.id, certo.id, `${tipo}, gesto ${k}, ${nome}: o cartão abriria outra coisa`)
      assert.equal(JSON.stringify(ordenar(naPagina)), JSON.stringify(ordenar(direto)), `${tipo}, gesto ${k}: ${nome}`)
    }
  }
})
