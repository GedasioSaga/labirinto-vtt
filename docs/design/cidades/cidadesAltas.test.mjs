// Os três testes da cidade montanhosa e da subterrânea. Rodar da raiz do repositório:
//   node --test docs/design/cidades/cidadesAltas.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import test from 'node:test'
import { caixasMudadas, cenaDaJogadora, cenaDoMestre, quintaisDoEstado } from './fonte/cena.js'
import { conferir, ehEscavada, estaAberta } from './fonte/cidade.js'
import { lerAndar } from './fonte/altas/andares.js'
import { fazerGesto } from './fonte/conta.js'
import { comprimento, medirLinha, sorte } from './fonte/contas.js'
import { criarMesa } from './fonte/mesa.js'
import { abrirPonte } from './fonte/ponteDaConta.js'
import { partesDaRua } from './fonte/ruas.js'
import { tipoPeloId } from './fonte/tipos.js'
import { ALCANCE_DOS_OLHOS, andar, lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'
import { conferirAltas } from './sementesAltas.mjs'

const { pecas, pintorNoNode } = createRequire(import.meta.url)('./fonte/montar.cjs')

/** Tirado em 29/12/2026, antes da primeira linha destas duas cidades. Mudar um número destes é mudar a cidade do dono. */
const OURO = {
  'murada: 12 sementes': 'eca07df958f3463faeda',
  'murada: cheia de 1.000': 'c21ff528424e4b212a60',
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
  'moderna: 12 sementes': 'f28dbe2b3050e4822637',
  'moderna: cheia de 1.000': 'a219edc3e2ea43d027c0',
  'moderna: azulejo do nível 0': '7e82340ed7353e32a57e',
  'moderna: luz do nível 0': '996b28a6c2a152cd7fe4',
  'moderna: azulejo do nível 2': 'e3fef0f30815fa6ac4cb',
  // As quatro luzes de longe mudaram de propósito em 30/12/2026: à noite a cidade passou a se desenhar pelas ruas acesas.
  'moderna: luz do nível 2': '32d3ccb60c0e39d00a8c',
  'moderna: azulejo do nível 5': '038167ac469a211ee3a5',
  'moderna: luz do nível 5': '062e8f338280cc3b0057',
  'scifi: 12 sementes': '9c280826c42d57bc90c1',
  'scifi: cheia de 1.000': '7ae1838e97aee2024ee3',
  'scifi: azulejo do nível 0': 'b770d770a44ef154a432',
  'scifi: luz do nível 0': 'a123abea3143e2db7de8',
  'scifi: azulejo do nível 2': 'c40647f377daa2b0e8cf',
  'scifi: luz do nível 2': 'ce22569ed20a3536b06e',
  'scifi: azulejo do nível 5': '1b4a4c16cd96e5ad7577',
  'scifi: luz do nível 5': '0c5cb7481ec168a9c600',
}

const resumo = (coisa) => {
  const h = createHash('sha256')
  // Vetor de números vai em bytes: em texto, o campo da água de um mapa grande passa de cem megabytes.
  const entrar = (v) => {
    if (ArrayBuffer.isView(v)) return h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength))
    if (Array.isArray(v)) return void (h.update('['), v.forEach(entrar), h.update(']'))
    if (v && typeof v === 'object') return void Object.keys(v).sort().forEach((k) => (h.update(k), entrar(v[k])))
    return h.update(`${JSON.stringify(v)},`)
  }
  entrar(coisa)
  return h.digest('hex').slice(0, 20)
}

test('os cinco tipos de antes saem iguais, byte a byte, e a noite que o mestre ligou não se desliga sozinha', () => {
  const pintor = pintorNoNode().criarPintor(pecas())
  const tirado = {}
  for (const id of ['murada', 'costeira', 'arquipelago', 'moderna', 'scifi']) {
    const { pronta, grande } = tipoPeloId(id)
    const cidades = Array.from({ length: 12 }, (_, k) => pronta(k + 1))
    tirado[`${id}: 12 sementes`] = resumo(cidades.map((e) => [e, cenaDoMestre(e)]))
    let cheia = null
    for (const passo of grande(7, 1000)) cheia = passo.estado
    tirado[`${id}: cheia de 1.000`] = resumo([cheia, cenaDoMestre(cheia)])
    pintor.trocarCena(cenaDoMestre(cidades[3]))
    for (const [nivel, i, j] of [[0, 14, 14], [2, 3, 3], [5, 0, 0]]) {
      tirado[`${id}: azulejo do nível ${nivel}`] = resumo(pintor.pintarAzulejo(nivel, i, j))
      if (cidades[3].tema) tirado[`${id}: luz do nível ${nivel}`] = resumo(pintor.luz())
    }
  }
  assert.deepEqual(tirado, OURO)

  const mesa = criarMesa(tipoPeloId('moderna').pronta(3))
  mesa.mudar('cidade', 0, { noite: true })
  mesa.mudar('cidade', 0, { luz: 0.4 })
  const comoEsta = () => [mesa.tipo().id, mesa.estado.noite, mesa.estado.luz]
  mesa.cidadePronta()
  assert.deepEqual(comoEsta(), ['moderna', true, 0.4], 'outra cidade pronta')
  mesa.trocarTipo('scifi')
  assert.deepEqual(comoEsta(), ['scifi', true, 0.4], 'troca de tipo')
  // A caverna tem o escuro dela, e a murada não tem noite nenhuma: nenhuma das duas mexe na das outras.
  mesa.trocarTipo('subterranea')
  assert.equal(mesa.estado.noite, true)
  assert.notEqual(mesa.estado.luz, 0.4)
  mesa.mudar('cidade', 0, { noite: false })
  mesa.trocarTipo('murada')
  mesa.trocarTipo('moderna')
  assert.deepEqual(comoEsta(), ['moderna', true, 0.4], 'ida à murada e volta')
  mesa.comecarVazio()
  assert.deepEqual(comoEsta(), ['moderna', true, 0.4], 'mapa vazio')
  mesa.trocarTipo('subterranea')
  assert.equal(mesa.estado.noite, false, 'a escuridão que ele desligou na caverna')
  mesa.desfazer()
  assert.deepEqual(comoEsta(), ['moderna', true, 0.4], 'desfazer')
  mesa.casasDaObra = 400
  mesa.encherTudo()
  assert.deepEqual(comoEsta(), ['moderna', true, 0.4], 'cidade enchendo')
  mesa.pararAObra()
  // A neve e o que há no fundo são escolhas da cidade inteira como a noite: ficam com a cidade seguinte do mesmo tipo.
  for (const [tipo, qual, valor] of [['montanhosa', 'neve', 0], ['subterranea', 'fundo', 'lava']]) {
    mesa.trocarTipo(tipo)
    mesa.mudar('cidade', 0, { [qual]: valor })
    mesa.cidadePronta()
    assert.equal(mesa.estado[qual], valor, `${qual}: outra cidade pronta`)
    mesa.trocarTipo('murada')
    assert.ok(!(qual in mesa.estado), `${qual} não existe na murada`)
    mesa.trocarTipo(tipo)
    assert.equal(mesa.estado[qual], valor, `${qual}: ida à murada e volta`)
    mesa.comecarVazio()
    assert.equal(mesa.estado[qual], valor, `${qual}: mapa vazio`)
    mesa.encherTudo()
    assert.equal(mesa.estado[qual], valor, `${qual}: cidade enchendo`)
    mesa.pararAObra()
  }
})

const SEMENTES = Array.from({ length: 200 }, (_, k) => k + 1)
/** Quanto a cidade cheia pode passar do número pedido: o último bairro começado termina. Faltar, não pode. */
const SOBRA_DA_CHEIA = 0.08

test('200 sementes de cada tipo: nada na rua, na água, no abismo, na beira ou sobreposto, toda casa com caminho até o portão, e cheia de até 10.000', async () => {
  for (const tipo of ['montanhosa', 'subterranea']) {
    const erros = await conferirAltas(tipo, SEMENTES)
    assert.deepEqual(erros.slice(0, 12), [], `${erros.length} erros em ${tipo}`)
    for (const [semente, pedidas] of [[7, 1000], [7, 3000], [7, 10000]]) {
      let cheia = null
      for (const passo of tipoPeloId(tipo).grande(semente, pedidas)) cheia = passo.estado
      const sobra = cheia.casas.length / pedidas - 1
      assert.ok(sobra >= 0 && sobra <= SOBRA_DA_CHEIA, `${tipo} de ${pedidas}: nasceram ${cheia.casas.length}`)
      assert.deepEqual(Object.entries(conferir(cheia)).filter(([qual, quantos]) => quantos && qual !== 'casas'), [], `${tipo} de ${pedidas}`)
    }
  }
})

const texto = (pacote) => JSON.stringify(pacote, (_, v) => (ArrayBuffer.isView(v) ? [...v] : v))
/** O passeio dela: 26 paradas pelas ruas, da praça para fora, uma a cada poucos passos. */
function passeio(estado, s) {
  const enfeites = quintaisDoEstado(estado)
  let ficha = lugarLivre(estado, ...ondeElaNasce(estado))
  let memoria = semMemoria()
  const [pacotes, fichas] = [[], []]
  for (let k = 0; k < 26; k += 1) {
    const r = vistaDaJogadora(estado, ficha, memoria, { enfeites })
    memoria = r.memoria
    pacotes.push(r.pacote)
    fichas.push(ficha)
    const rumo = Math.floor(sorte(s, 800, Math.floor(k / 5)) * 4)
    for (let p = 0; p < 3; p += 1) ficha = andar(estado, ficha, [1, 0, -1, 0][rumo], [0, 1, 0, -1][rumo])
  }
  return { pacotes, fichas, memoria }
}
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v)

test('o pacote da jogadora não muda com o que é só do mestre nem com o que ela não viu, e a página guarda a mesma cidade que a conta', async () => {
  const proibidas = /"(total|n|id|semente|bairro|vazios|marcas|planta|modelo|aberta|andar|andares|base|formas|escolhas|contorno|liquido|nivel|parcial|de|ate|queda[A-Z]\w*|jeitos|paradas|ligacoes|passagem|travessia|proximo|tipoDaCidade)":/
  for (const [tipo, s] of [['montanhosa', 3], ['montanhosa', 8], ['subterranea', 3], ['subterranea', 6]]) {
    const onde = `${tipo} ${s}`
    const cidade = tipoPeloId(tipo).pronta(s)
    const { pacotes, fichas, memoria } = passeio(cidade, s)
    const escritos = pacotes.map(texto)
    const ultimo = pacotes.at(-1)
    assert.ok(ultimo.ruas.length && ultimo.telhados.length > 3 && ultimo.telhados.length < cidade.casas.length, `${onde}: ela viu ${ultimo.telhados.length} casas`)
    for (const e of escritos) assert.ok(!proibidas.test(e), `${onde}: chave que só o mestre pode ter, ${(proibidas.exec(e) || [])[0]}`)
    const vistos = [...memoria.pisado].map((q) => [q % cidade.largura, Math.floor(q / cidade.largura)])
    const viu = (x, y, folga) => vistos.some(([a, b]) => comprimento(a + 0.5 - x, b + 0.5 - y) < folga)
    // Só vão os andares que ela viu, e nada de fora do que ela viu: nem luz, nem ponte, nem marco.
    const inteiro = cenaDoMestre(cidade).relevo
    const dosVistos = new Set()
    for (const [x, y] of vistos) for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) dosVistos.add(inteiro.campo.nivel[Math.floor((y + v) / inteiro.campo.passo) * inteiro.campo.L + Math.floor((x + u) / inteiro.campo.passo)])
    assert.deepEqual(ultimo.relevo.alturas.map(([n]) => n), [...dosVistos].sort((a, b) => a - b), `${onde}: andar que ela não viu`)
    for (const k of ['luzes', 'marcos', 'fachadas', 'quedas']) for (const v of ultimo.relevo[k] || []) assert.ok(viu(v.x, v.y, 5), `${onde}: ${k} fora da vista`)
    for (const p of ultimo.relevo.pontes) for (const [x, y] of p.linha) assert.ok(viu(x, y, 3), `${onde}: ponte fora da vista`)
    // De baixo, do andar de cima só a beira: nenhum quadrado visto fica a mais de 3 dentro de um andar mais alto que o dela.
    const { pacote: umaVista } = vistaDaJogadora(cidade, fichas[0], semMemoria(), { enfeites: [] })
    const meu = inteiro.campo.nivel[Math.floor(fichas[0].y / inteiro.campo.passo) * inteiro.campo.L + Math.floor(fichas[0].x / inteiro.campo.passo)]
    const { tiras } = umaVista.relevo
    for (let k = 0; k < tiras.length; k += 4) for (let i = tiras[k + 1]; i < tiras[k + 2]; i += 1) {
      const c = tiras[k] * inteiro.campo.L + i
      assert.ok(inteiro.campo.nivel[c] <= meu || inteiro.campo.desce[c] < 3 * 256, `${onde}: ela enxerga por cima do penhasco`)
    }
    // Em cima da ponte ela está no andar das cabeceiras, e não no fundo do vão: do meio dela vê casa dos dois lados.
    if (tipo === 'montanhosa') {
      const altas = cidade.ruas.flatMap((r) => partesDaRua(cidade, r).pontes).filter((p) => p.andar > 1 && p.tipo === 'corda')
      assert.ok(altas.length, `${onde}: sem ponte num andar de cima`)
      for (const { linha } of altas) {
        const medida = medirLinha(linha)
        const [mx, my] = medida.em(medida.total / 2)
        const [dx, dy] = [linha.at(-1)[0] - linha[0][0], linha.at(-1)[1] - linha[0][1]]
        const { pacote } = vistaDaJogadora(cidade, lugarLivre(cidade, mx, my), semMemoria(), { enfeites: [] })
        const lados = pacote.telhados.map(({ cantos: [a, , c] }) => Math.sign(((a[0] + c[0]) / 2 - mx) * dx + ((a[1] + c[1]) / 2 - my) * dy))
        assert.ok(lados.includes(1) && lados.includes(-1), `${onde}: do meio da ponte ela vê ${lados.length} casas, e não dos dois lados`)
      }
    }
    // No último degrau os olhos dela já passaram da beira: o andar de cima aparece antes de ela pisar nele.
    for (const { linha, de } of cidade.ruas.flatMap((r) => partesDaRua(cidade, r).lances)) {
      const { em } = medirLinha(linha)
      let s = 0
      while (lerAndar(inteiro.campo, ...em(s)).nivel === de) s += 0.1
      const [x, y] = em(s + 0.3)
      const { memoria } = vistaDaJogadora(cidade, { x, y }, semMemoria(), { enfeites: [] })
      const deCima = [...memoria.pisado].filter((q) => lerAndar(inteiro.campo, (q % cidade.largura) + 0.5, Math.floor(q / cidade.largura) + 0.5).nivel === de).length
      assert.ok(deCima > 60, `${onde}: do alto da escada ela vê só ${deCima} quadrados do andar de cima`)
    }
    // A cena dela se monta só com o pacote, e os números dela são todos números.
    const cena = cenaDaJogadora(ultimo, cidade.largura, cidade.altura)
    assert.equal(cena.relevo.campo.nivel.length, inteiro.campo.nivel.length)
    assert.ok(cena.relevo.campo.nivel.every((n) => n <= 12))

    // Casa aberta (também a escavada, dentro da vista), números trocados, e longe dela andar, salão e bairro novos.
    let outra = cidade
    const abrem = [...cidade.casas.filter(ehEscavada).slice(0, 12), ...cidade.casas.filter((_, k) => k % 4 === 0)]
    for (const casa of abrem) outra = fazerGesto(outra, 'abrirCasa', [casa[0]]).estado
    assert.ok(outra.casas.filter(estaAberta).length > 20)
    outra = { ...outra, proximo: outra.proximo + 9000, casas: outra.casas.map((c) => [c[0] + 5003, ...c.slice(1)]).reverse() }
    const antes = outra
    for (const [x, y] of lugaresLonge(cidade, vistos)) {
      outra = fazerGesto(antes, 'porTerreno', tipo === 'montanhosa' ? [[[x - 9, y - 8], [x + 9, y - 9], [x + 8, y + 9], [x - 8, y + 8]], { faz: 'novo' }] : [[[x, y], [x + 4, y + 2]], { faz: 'alargar', tamanho: 16 }]).estado
      if (outra.relevo.formas !== antes.relevo.formas) break
    }
    assert.notEqual(outra.relevo.formas, antes.relevo.formas, `${onde}: não sobrou lugar longe dela onde mexer`)
    const outros = passeio(outra, s).pacotes.map(texto)
    escritos.forEach((e, k) => assert.ok(e === outros[k], `${onde}, parada ${k}: o pacote muda com o que é só do mestre, em ${diferenca(e, outros[k])}`))
  }

  const ponte = abrirPonte({ codigo: '', portasDosPintores: null, aoPintorDaPagina: () => {} })
  for (const tipo of ['montanhosa', 'subterranea']) {
    let naPagina = await ponte.comecar(tipo, 4)
    let direto = tipoPeloId(tipo).pronta(4)
    const montanha = tipo === 'montanhosa'
    for (let k = 0; k < 27; k += 1) {
      const q = (v) => sorte(k, 950, v)
      const p = (v) => [12 + q(v) * (direto.largura - 24), 12 + q(v + 1) * (direto.altura - 24)]
      const [x, y] = p(1)
      const alvo = direto.bairros[Math.floor(q(7) * direto.bairros.length)].id
      const quadro = [[x, y], [x + 34, y + 3], [x + 31, y + 30], [x - 2, y + 28]]
      const faz = montanha ? ['puxar', 'subir', 'novo'][k % 3] : ['alargar', 'tunel', 'tapar'][k % 3]
      const [nome, ...args] = [
        ['porTerreno', faz === 'novo' ? quadro : [[x, y], [x + 16, y + 6]], { faz, tamanho: 12 }],
        ['porBairro', quadro, { semente: k, paleta: montanha ? 'serra' : 'laje' }],
        ['porRua', [p(1), p(3)], { largura: 2 + (k % 2), chao: 'paralelepipedo' }],
        ['mudar', 'cidade', 0, montanha ? { neve: q(4) } : { fundo: k % 2 ? 'lava' : 'agua', noite: k % 4 < 2 }],
        ['sortearDeNovo', alvo, 600 + k],
        ['apagar', { tipo: 'casa', id: direto.casas[Math.floor(q(6) * direto.casas.length)][0] }],
        ['apagar', { tipo: 'rua', id: direto.ruas[Math.floor(q(6) * direto.ruas.length)].id }],
        ['encherVazios', alvo],
        ['mudar', 'rua', direto.ruas[Math.floor(q(6) * direto.ruas.length)].id, k % 2 ? { passagem: 'ladeira' } : { travessia: 'corda' }],
      ][k % 9]
      const r = await new Promise((ok) => ponte.fazer(naPagina, nome, args, ok))
      const certo = fazerGesto(direto, nome, args)
      const caixas = caixasMudadas(cenaDoMestre(direto), cenaDoMestre(certo.estado))
      // Trocar a neve ou o fundo repinta o mapa inteiro: aí não há caixa.
      assert.ok(nome === 'mudar' && args[0] === 'cidade' ? true : caixas && caixas.every((c) => c.every(Number.isFinite)), `${tipo}, gesto ${k}, ${nome}: caixa sem tamanho`)
      naPagina = r.estado
      direto = certo.estado
      assert.equal(r.id, certo.id, `${tipo}, gesto ${k}, ${nome}: o cartão abriria outra coisa`)
      assert.equal(JSON.stringify(ordenar(naPagina)), JSON.stringify(ordenar(direto)), `${tipo}, gesto ${k}: ${nome}`)
    }
  }
})

/** Os pontos a mais de uma vista de tudo o que ela já viu, do mais longe para o mais perto. */
function lugaresLonge(cidade, vistos) {
  const pontos = []
  for (let y = 20; y < cidade.altura - 20; y += 6) for (let x = 20; x < cidade.largura - 20; x += 6) {
    const d = vistos.reduce((m, [a, b]) => Math.min(m, comprimento(a - x, b - y)), Infinity)
    if (d > ALCANCE_DOS_OLHOS + 12) pontos.push([x, y, d])
  }
  return pontos.sort((a, b) => b[2] - a[2])
}
function diferenca(a, b) {
  const [u, v] = [JSON.parse(a), JSON.parse(b)]
  const partes = Object.keys(u).flatMap((k) => (k === 'relevo' ? Object.keys(u.relevo).map((r) => [`relevo.${r}`, u.relevo[r], v.relevo[r]]) : [[k, u[k], v[k]]]))
  return partes.filter(([, m, n]) => JSON.stringify(m) !== JSON.stringify(n)).map(([k, m, n]) => `${k} ${JSON.stringify(m).slice(0, 90)} / ${JSON.stringify(n).slice(0, 90)}`).join('; ')
}
