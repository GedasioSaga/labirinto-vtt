// Os três testes da capital imperial. Rodar da raiz do repositório:
//   node --test docs/design/cidades/imperio.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { caixasMudadas, cenaDoMestre, quintaisDoEstado } from './fonte/cena.js'
import { conferir, linhaDaRua } from './fonte/cidade.js'
import { fazerGesto } from './fonte/conta.js'
import { comprimento, medirLinha } from './fonte/contas.js'
import { ESCOLHAS, valorDaEscolha } from './fonte/escolhas/escolhas.js'
import { prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { CLASSES, ESTILOS_DO_IMPERIO, QUAIS_MONUMENTOS, imperioDe, jeitoCompleto } from './fonte/imperio/estilos.js'
import { encaixar, ondeCabe } from './fonte/imperio/gestosDoImperio.js'
import { MONUMENTOS } from './fonte/imperio/monumentos.js'
import { partesDoMonumento } from './fonte/imperio/obras.js'
import { criarMesa } from './fonte/mesa.js'
import { abrirPonte } from './fonte/ponteDaConta.js'
import { tipoPeloId } from './fonte/tipos.js'
import { ALCANCE_DOS_OLHOS, lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'
import { conferirCapitais } from './sementesDoImperio.mjs'

const ESTILOS = ESTILOS_DO_IMPERIO.map(([id]) => id)
const SEMENTES = Array.from({ length: Number(process.env.SEMENTES) || 200 }, (_, k) => k + 1)
const capital = tipoPeloId('imperio')
const mudarCidade = (estado, muda) => fazerGesto(estado, 'mudar', ['cidade', 0, muda]).estado
const semFaltas = (estado, onde) => {
  const { casas: _casas, ...faltas } = conferir(estado)
  assert.deepEqual(Object.entries(faltas).filter(([, n]) => n), [], onde)
}
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v)
/** Outro valor que o controle aceita. */
const outroValor = (item, agora) => {
  if (item.controle === 'liga') return !agora
  if (item.controle === 'varios') return agora.split('+').slice(1).join('+')
  if (item.controle === 'opcoes' || item.controle === 'cor') return item.itens.map(([v]) => v).find((v) => v !== agora)
  return agora > (item.controle === 'faixa' ? 0.5 : (item.min + item.max) / 2) ? (item.min ?? 0) : item.id === 'monumentos' ? 16 : (item.max ?? 1)
}

test('cada escolha da capital muda a cidade e volta, a receita refaz a mesma, e todo gesto é um passo só do desfazer e não deixa falta', () => {
  const texto = (v) => JSON.stringify(v)
  for (const estilo of ESTILOS) {
    // O estilo de fábrica não fica escrito na cidade.
    const base = prontaDoTipo(capital, 5, estilo === ESTILOS[0] ? null : { jeito: { estilo } })
    for (const item of ESCOLHAS.imperio) {
      const valor = outroValor(item, valorDaEscolha(item, base))
      const outra = mudarCidade(base, { jeito: { [item.id]: valor } })
      assert.notEqual(texto(cenaDoMestre(outra)), texto(cenaDoMestre(base)), `${estilo}: ${item.id} = ${valor} não muda nada`)
      assert.ok(texto(ordenar(prontaDaReceita(lerReceita(receitaEmTexto(outra), 'imperio')))) === texto(ordenar(outra)), `${estilo}: a receita com ${item.id} = ${valor}`)
      semFaltas(outra, `${estilo}: ${item.id} = ${valor}`)
      const deVolta = mudarCidade(outra, { jeito: { [item.id]: item.id === 'estilo' ? estilo : item.fabrica } })
      assert.ok(texto(cenaDoMestre(deVolta)) === texto(cenaDoMestre(base)), `${estilo}: ${item.id} não volta`)
      if (item.quando === 'naHora') assert.equal(outra.casas, base.casas, `${estilo}: ${item.id} mexeu em casa`)
    }
    // Com a riqueza no fundo os outros caem aos pedaços; o palácio envelhece, mas continua inteiro.
    const [nova, velha] = [1, 0].map((riqueza) => jeitoCompleto({ estilo, riqueza }))
    const corpos = (tipo, E) => partesDoMonumento({ ...base.monumentos.find((m) => m.tipo === tipo) }, E).corpos.length
    assert.equal(corpos('palacio', velha), corpos('palacio', nova), `${estilo}: o palácio perdeu parte`)
    assert.ok(base.monumentos.some((m) => corpos(m.tipo, velha) < corpos(m.tipo, nova)), `${estilo}: nada vira ruína`)

    const mesa = criarMesa(base)
    const passo = (nome, f) => {
      const antes = mesa.estado
      f()
      assert.notEqual(mesa.estado, antes, `${estilo}: ${nome} não fez nada: ${mesa.recado && mesa.recado.texto}`)
      semFaltas(mesa.estado, `${estilo}: ${nome}`)
      assert.notEqual(caixasMudadas(cenaDoMestre(antes), cenaDoMestre(mesa.estado))?.length, 0, `${estilo}: ${nome} não repinta nada`)
      const [depois, escolhido] = [mesa.estado, mesa.escolhido]
      mesa.desfazer()
      assert.equal(mesa.estado, antes, `${estilo}: ${nome} precisa de um Ctrl+Z só`)
      mesa.refazer()
      assert.equal(mesa.estado, depois)
      return escolhido
    }
    const doTipo = (tipo) => mesa.estado.monumentos.find((m) => m.tipo === tipo)
    /** Uma quadra onde este tipo cabe, longe dele. */
    const outroLugar = (tipo, id) => {
      const m = mesa.estado.monumentos.find((v) => v.id === id)
      for (let y = 60; y < base.altura - 60; y += 23) for (let x = 60; x < base.largura - 60; x += 23) {
        if (m && comprimento(x - m.x, y - m.y) < 60) continue
        const lugar = m ? ondeCabe(mesa.estado, id, { dx: x - m.x, dy: y - m.y }) : encaixar(mesa.estado, tipo, x, y)
        if (lugar) return [x, y]
      }
      return null
    }
    for (const tipo of ['arena', 'biblioteca', 'quartel', 'porto']) {
      const m = doTipo(tipo)
      const [x, y] = outroLugar(tipo, m.id)
      passo(`levar ${tipo}`, () => mesa.mudar('monumento', m.id, { dx: x - m.x, dy: y - m.y }))
      assert.ok(comprimento(doTipo(tipo).x - x, doTipo(tipo).y - y) < 40, `${estilo}: ${tipo} foi parar longe de onde ele soltou`)
    }
    passo('trocar arena por mercado', () => mesa.mudar('monumento', doTipo('arena').id, { tipo: 'mercado' }))
    passo('virar o quartel', () => mesa.mudar('monumento', doTipo('quartel').id, { vira: mesa.estado.monumentos.length && fazerGesto(mesa.estado, 'mudar', ['monumento', doTipo('quartel').id, { vira: 1 }]).estado !== mesa.estado ? 1 : -1 }))
    passo('apagar o jardim', () => mesa.apagar({ tipo: 'monumento', id: doTipo('jardim').id }))
    mesa.pegar('monumento')
    mesa.novoDaqui().monumento.tipo = 'arena'
    assert.equal(passo('pôr uma arena', () => mesa.porMonumento(...outroLugar('arena'))).tipo, 'monumento')
    passo('apagar o aqueduto', () => mesa.apagar({ tipo: 'aqueduto', id: mesa.estado.aquedutos[0].id }))
    Object.assign(mesa.novoDaqui().rua, { via: 'aqueduto' })
    const { p } = base.aquedutos[0]
    assert.equal(passo('puxar um aqueduto', () => mesa.porRua(p)).tipo, 'aqueduto')
    const bairro = mesa.estado.bairros.find((b) => b.classe === 'artesaos')
    for (const [classe] of CLASSES.filter(([v]) => v !== 'artesaos')) passo(`classe ${classe}`, () => mesa.mudar('bairro', bairro.id, { classe }))
    // Por cima de um monumento não passa nada: ele ouve o motivo, e a cidade fica como estava.
    const m = doTipo('palacio')
    const traco = [[m.x - 60, m.y], [m.x + 60, m.y + 1]]
    for (const via of ['rua', 'avenida']) {
      const r = fazerGesto(mesa.estado, 'porRua', [traco, { via, largura: 3, chao: 'lajotas' }])
      assert.equal(r.estado, mesa.estado)
      assert.match(r.avisos[0], /monumento no caminho/)
    }
    assert.match(fazerGesto(mesa.estado, 'porMuralha', [traco, { largura: 2, cadaTorre: 20, quina: 25 }]).avisos[0], /monumento no caminho/)
  }
})

test('200 capitais de cada estilo, com muralhas, avenida, canal, aqueduto e monumentos variados, não têm falta nenhuma; as cheias vão até 10.000 casas', async () => {
  const jeitoDaSemente = (s) => ({
    muralhas: s % 4, avenida: ['uma', 'cruz', 'estrela'][s % 3], monumentos: 3 + ((s * 7) % 14), tamanho: 70 + ((s * 3) % 17) * 5, canal: s % 5 !== 0, aqueduto: s % 4 !== 1,
    ...(s % 6 === 0 ? { quais: QUAIS_MONUMENTOS.map(([id]) => id).filter((_, k) => (s + k) % 3).join('+') } : null),
  })
  const casos = ESTILOS.flatMap((estilo) => [
    ...SEMENTES.map((semente) => ({ estilo, semente, jeito: semente % 10 === 1 ? {} : jeitoDaSemente(semente) })),
    ...(SEMENTES.length < 20 ? [1000] : [1000, 4000, 10000]).map((casas) => ({ estilo, semente: 7, jeito: {}, casas })),
  ])
  const { erros, casas, monumentos } = await conferirCapitais(casos)
  assert.deepEqual(erros.slice(0, 12), [], `${erros.length} faltas em ${casos.length} capitais, ${casas} casas e ${monumentos} monumentos`)
})

test('o pacote da jogadora não conta o monumento que ela não viu nem o que o mestre escolheu, e a página guarda a mesma cidade que a conta', async () => {
  const texto = (pacote) => JSON.stringify(pacote, (_, v) => (ArrayBuffer.isView(v) ? [...v] : v))
  const proibidas = /"(total|n|id|semente|bairro|nome|vazios|marcas|planta|modelo|aberta|escolhas|formas|tipoDaCidade|travessia|rotas|fase|marcos|monumentos|monumento|aquedutos|aqueduto|classe|quais|avenida|canal|bandeiras|proximo)":|"jeito":(?!\d)/
  const secretos = new Set([...Object.keys(MONUMENTOS), ...Object.values(MONUMENTOS).map((m) => m.nome), ...CLASSES.flat()])
  const segredoEm = (v) => (Array.isArray(v) ? v.map(segredoEm).find(Boolean) : v && typeof v === 'object' ? segredoEm(Object.values(v)) : secretos.has(v) ? v : undefined)
  for (const estilo of ESTILOS) {
    const cidade = prontaDoTipo(capital, 4, { jeito: { estilo }, hora: 'tarde', luz: 0.7 })
    const medida = medirLinha(linhaDaRua(cidade.ruas[0]))
    const [nx, ny] = ondeElaNasce(cidade)
    const muro = Math.min(...cidade.muralhas.flatMap((m) => m.p.map(([x, y]) => comprimento(x - nx, y - ny))))
    assert.ok(muro > 6, `${estilo}: ela nasce colada no muro`)
    const comeco = medida.total * 0.02
    const paradas = [[nx, ny], ...Array.from({ length: 22 }, (_, k) => medida.em(comeco + k * 9))].map(([x, y]) => lugarLivre(cidade, x, y))
    const passear = (estado) => {
      const enfeites = quintaisDoEstado(estado)
      let memoria = semMemoria()
      return paradas.map((ficha) => {
        const r = vistaDaJogadora(estado, ficha, memoria, { enfeites })
        memoria = r.memoria
        return r.pacote
      })
    }
    const pacotes = passear(cidade)
    const escritos = pacotes.map(texto)
    const ultimo = pacotes.at(-1)
    const cheia = cenaDoMestre(cidade)
    assert.ok(ultimo.corpos.length > 20 && ultimo.corpos.length < cheia.corpos.length * 0.7, `${estilo}: viu ${ultimo.corpos.length} de ${cheia.corpos.length} corpos`)
    assert.ok(ultimo.pisos.length && ultimo.pisos.length < cheia.pisos.length * 0.7, `${estilo}: viu ${ultimo.pisos.length} de ${cheia.pisos.length} pisos`)
    for (const [k, e] of escritos.entries()) {
      assert.ok(!proibidas.test(e), `${estilo}: chave que só o mestre pode ter, ${(proibidas.exec(e) || [])[0]}`)
      assert.equal(segredoEm(pacotes[k]), undefined, `${estilo}: o pacote diz o que é`)
    }
    const perto = (x, y, folga) => paradas.some((p) => comprimento(p.x - x, p.y - y) < ALCANCE_DOS_OLHOS + folga)
    for (const p of ultimo.pisos) assert.ok(perto(p.x, p.y, 8), `${estilo}: piso que ela não viu`)

    const longe = cidade.monumentos.filter((m) => m.tipo !== 'palacio' && !perto(m.x, m.y, (m.w + m.d) / 2 + 26))
    assert.ok(longe.length > 1, `${estilo}: não há monumento longe dela`)
    const outras = { 'com outras escolhas anotadas': { ...cidade, jeito: { ...cidade.jeito, monumentos: 5, quais: 'arena' } } }
    for (const m of longe) {
      outras[`${m.tipo} apagado`] = fazerGesto(cidade, 'apagar', [{ tipo: 'monumento', id: m.id }]).estado
      const levado = [[6, 0], [-6, 0], [0, 6], [0, -6]].map(([dx, dy]) => fazerGesto(cidade, 'mudar', ['monumento', m.id, { dx, dy }]).estado).find((e) => e !== cidade)
      if (levado) outras[`${m.tipo} levado`] = levado
      const trocado = ['jardim', 'mercado'].filter((t) => t !== m.tipo).map((tipo) => fazerGesto(cidade, 'mudar', ['monumento', m.id, { tipo }]).estado).find((e) => e !== cidade)
      if (trocado) outras[`${m.tipo} trocado`] = trocado
    }
    assert.ok(Object.keys(outras).length > 4)
    for (const [como, outra] of Object.entries(outras)) {
      assert.notEqual(outra, cidade, como)
      passear(outra).forEach((p, k) => assert.ok(texto(p) === escritos[k], `${estilo}, parada ${k}: o pacote muda com ${como}`))
    }
  }

  const ponte = abrirPonte({ codigo: '', portasDosPintores: null, aoPintorDaPagina: () => {} })
  let naPagina = await ponte.comecar('imperio', 4)
  let direto = capital.pronta(4)
  const doTipo = (tipo) => direto.monumentos.find((m) => m.tipo === tipo)
  const gestos = [
    () => ['mudar', 'monumento', doTipo('arena').id, { tipo: 'mercado' }], () => ['mudar', 'monumento', doTipo('biblioteca').id, { dx: 6, dy: 0 }], () => ['apagar', { tipo: 'monumento', id: doTipo('jardim').id }],
    () => ['apagar', { tipo: 'aqueduto', id: direto.aquedutos[0].id }], () => ['mudar', 'bairro', direto.bairros[3].id, { classe: 'povo' }], () => ['mudar', 'cidade', 0, { jeito: { riqueza: 0.1 } }],
    () => ['mudar', 'cidade', 0, { jeito: { bandeira: '#224466' } }], () => ['mudar', 'cidade', 0, { hora: 'noite' }], () => ['mudar', 'cidade', 0, { jeito: { estilo: 'oriental', canal: false } }], () => ['mudar', 'cidade', 0, { fabrica: true }],
  ]
  for (const [k, qual] of gestos.entries()) {
    const [nome, ...args] = qual()
    const r = await new Promise((ok) => ponte.fazer(naPagina, nome, args, ok))
    direto = fazerGesto(direto, nome, args).estado
    naPagina = r.estado
    assert.equal(JSON.stringify(ordenar(naPagina)), JSON.stringify(ordenar(direto)), `gesto ${k}, ${JSON.stringify(args)}`)
  }
  assert.equal(imperioDe(direto).estilo, 'classico')
})
