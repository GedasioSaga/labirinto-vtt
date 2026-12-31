// Os testes do protótipo da loja. Rodar da raiz: node --test docs/design/vendedor/vendedor.test.mjs
// Os robôs leem só o que a tela mostra, demoram 250 ms para reagir, leem o bilhete e erram a mão. Semente fixa: a mesma partida sempre.
import test from 'node:test'
import assert from 'node:assert/strict'
import { agir, criarMundo, mundoCheio } from './fonte/conta/loja.js'
import { mercadoria } from './fonte/conta/perguntas.js'
import { recorteDe } from './fonte/conta/recorte.js'
import { criarRobo } from './fonte/conta/robo.js'
import { deFabrica, tudoLigado } from './fonte/conta/escolhas.js'
import { JEITOS } from './fonte/conta/jeitos.js'
import { CENARIOS } from './fonte/conta/cenarios.js'
import { acervoDeExemplo, buscar, daPasta } from './fonte/conta/acervo.js'
import { grade } from './fonte/conta/grade.js'
import { sorteio, escolher, inteiro, chance } from './fonte/conta/sorteio.js'

const LUGARES = Object.keys(CENARIOS)
const COM_BALCAO = LUGARES.filter((c) => !CENARIOS[c].noLance)
/** O que a tela leva para mostrar a resposta: a balança pende e o bilhete chega. */
const RESPOSTA_DA_LOJA = 750
/** A loja de exemplo de um lugar, já com o leilão ligado quando o lugar pede. */
const cheia = (cenario, semente, escolhas = deFabrica()) => agir(agir(criarMundo({ semente, escolhas }), { t: 'mudarLoja', cenario }).mundo, { t: 'encher' }).mundo

/** Uma visita: escolhe, pechincha até o fim, e devolve quanto poupou e quanto a conversa durou. */
function visita(perfil, cenario, jeito, semente) {
  let mundo = agir(cheia(cenario, semente), { t: 'mudarPessoa', quem: 'garoa', bolsa: 2000 }).mundo
  mundo = agir(mundo, { t: 'mudarLoja', jeito }).mundo
  const robo = criarRobo({ quem: 'garoa', perfil, semente: semente * 31 + 7 })
  let relogio = 0
  let abriu = 0
  for (let i = 0; i < 80; i++) {
    const gesto = robo.proximo(recorteDe(mundo, 'garoa'))
    assert.ok(gesto, 'o robô ficou sem o que fazer')
    relogio += gesto.demora
    const passo = agir(mundo, gesto.acao)
    assert.equal(passo.erro, null)
    mundo = passo.mundo
    if (gesto.acao.t === 'abrirPechincha') abriu = relogio
    if (gesto.acao.t === 'oferecer' || gesto.acao.t === 'dizer') relogio += RESPOSTA_DA_LOJA
    const n = mundo.pessoas.garoa.negocio
    if (n?.fim) return { fim: n.fim, poupou: n.fim === 'aceito' ? (n.etiqueta - n.valor) / n.etiqueta : 0, segundos: (relogio - abriu) / 1000 }
  }
  throw new Error('a conversa não acabou em 80 gestos')
}
function visitas(perfil) {
  const todas = []
  for (const jeito of Object.keys(JEITOS)) for (const lugar of COM_BALCAO) for (let s = 1; s <= 20; s++) todas.push(visita(perfil, lugar, jeito, s))
  return todas
}
const media = (lista, f) => lista.reduce((s, x) => s + f(x), 0) / lista.length

test('quem pechincha com calma poupa de 8% a 18% em 10 a 20 segundos; quem insulta ou força perde mais de 70% das vezes', () => {
  const todas = visitas('calmo')
  const poupou = media(todas, (v) => v.poupou)
  const segundos = media(todas, (v) => v.segundos)
  const perdeu = media(todas, (v) => (v.fim === 'perdeu' ? 1 : 0))
  console.log(`calmo: ${todas.length} visitas, poupou ${(poupou * 100).toFixed(1)}%, ${segundos.toFixed(1)} s, perdeu ${(perdeu * 100).toFixed(1)}%`)
  assert.ok(poupou >= 0.08 && poupou <= 0.18, `poupou ${poupou}`)
  assert.ok(segundos >= 10 && segundos <= 20, `durou ${segundos}`)
  assert.ok(perdeu < 0.05, `perdeu ${perdeu}`)
  for (const perfil of ['insulta', 'forca']) {
    const perdeu = media(visitas(perfil), (v) => (v.fim === 'perdeu' ? 1 : 0))
    console.log(`${perfil}: perdeu ${(perdeu * 100).toFixed(1)}%`)
    assert.ok(perdeu > 0.7, `${perfil} perdeu só ${perdeu}`)
  }
})

/** Tudo o que existe, contado: moedas e unidades de cada coisa. */
function contagem(mundo) {
  const c = mundo.loja.caixa
  const moedas = Object.values(mundo.pessoas).reduce((s, p) => s + p.bolsa, 0) + c.entrou - c.saiu - (c.dado ?? 0)
  const unidades = mundo.loja.estoque.reduce((s, m) => s + m.qtd, 0) + Object.values(mundo.pessoas).reduce((s, p) => s + p.mochila.reduce((t, v) => t + v.qtd, 0), 0) + mundo.loja.encomendas.filter((e) => e.chegou).length + (c.fora ?? 0) - (c.renovou ?? 0)
  return { moedas, unidades }
}
function conferirInteiros(mundo) {
  for (const p of Object.values(mundo.pessoas)) {
    assert.ok(Number.isInteger(p.bolsa) && p.bolsa >= 0, `bolsa ${p.bolsa}`)
    for (const v of p.mochila) assert.ok(Number.isInteger(v.qtd) && v.qtd > 0, `mochila ${v.coisa.nome} ${v.qtd}`)
  }
  for (const m of mundo.loja.estoque) assert.ok(Number.isInteger(m.qtd) && m.qtd >= 0, `estoque ${m.coisa.nome} ${m.qtd}`)
  for (const k of ['tem', 'entrou', 'saiu']) assert.ok(Number.isInteger(mundo.loja.caixa[k]) && mundo.loja.caixa[k] >= 0, `caixa ${k}`)
}
const ACERVO = acervoDeExemplo()
/** Um gesto qualquer, com sentido ou não, de qualquer pessoa ou do mestre. */
function gestoAoAcaso(r, mundo, agora) {
  const dentro = Object.keys(mundo.pessoas).filter((k) => mundo.pessoas[k].dentro)
  const quem = escolher(r, dentro.length && chance(r, 0.93) ? dentro : Object.keys(mundo.pessoas))
  const p = mundo.pessoas[quem]
  const m = escolher(r, mundo.loja.estoque)?.id
  const v = p.mochila.length ? escolher(r, p.mochila).id : 'nada'
  const n = p.negocio
  const valor = n ? Math.round(n.pedido * (0.5 + r())) : inteiro(r, 0, 300)
  const deles = ['porNaBandeja', 'porNaBandeja', 'porNaBandeja', 'tirarDaBandeja', 'entregar', 'entregar', 'desentregar', 'abrirPechincha', 'abrirPechincha', 'oferecer', 'oferecer', 'dizer', 'aceitarPedido', 'largarPechincha', 'fechar', 'fechar', 'fechar', 'fechar', 'fechar', 'largarPechincha', 'entrar', 'entrar', 'entrar', 'pegarDeVolta', 'encomendar', 'buscarEncomenda', 'pagarFiado', 'dizerSenha', 'entrar', 'sair', 'passarAVez', 'disputar', 'lance', 'olhar', 'rolar']
  const doMestre = ['passarDia', 'mudarMercadoria', 'porDoAcervo', 'porDoAcervo', 'moverMercadorias', 'tirarMercadorias', 'precoEmLote', 'arrumar', 'criarPrateleira', 'tirarPrateleira', 'mudarEvento', 'mudarPessoa', 'chamar', 'responderPor', 'configurar', 'abrirLote', 'mudarLoja', 'esvaziar', 'encher', 'guardarModelo', 'usarModelo', 'irParaCena']
  const t = chance(r, 0.86) ? escolher(r, deles) : escolher(r, doMestre)
  if (['usarModelo', 'irParaCena', 'esvaziar', 'mudarLoja'].includes(t) && chance(r, 0.8)) return { t: 'tempo', agora }
  return {
    t, quem, m, v, valor: t === 'lance' ? (mundo.leilao?.preco ?? 1) + inteiro(r, 0, 20) : valor, agora, perto: true, fiado: t === 'fechar' && chance(r, 0.2), fala: escolher(r, ['elogio', 'defeito', 'lote', 'blefe']), 
    r: mundo.loja.recompra.length ? escolher(r, mundo.loja.recompra).id : 'nada', preco: inteiro(r, 0, 300), qtd: inteiro(r, 0, 9), como: escolher(r, ['aceita', 'recusa', 'contra']),
    coisas: Array.from({ length: inteiro(r, 1, 4) }, () => escolher(r, ACERVO.itens)), ms: mundo.loja.estoque.filter(() => chance(r, 0.2)).map((x) => x.id), prateleira: escolher(r, mundo.loja.prateleiras).id, antesDe: m, vezes: escolher(r, [0.5, 0.9, 1.1, 2]), por: escolher(r, ['preco', 'nome', 'tipo']),
    ...(t === 'dizerSenha' ? { texto: chance(r, 0.5) ? mundo.loja.senha : 'abre' } : {}), ...(t === 'mudarLoja' ? { cenario: escolher(r, LUGARES) } : {}), ...(t === 'irParaCena' ? { cena: escolher(r, ['praca', 'porto', 'estrada']) } : {}), ...(t === 'tirarPrateleira' ? { id: escolher(r, mundo.loja.prateleiras).id } : {}), ...(t === 'usarModelo' ? { id: mundo.modelos[0]?.id } : {}),
    ...(t === 'configurar' ? { chave: escolher(r, Object.keys(mundo.escolhas)), liga: chance(r, 0.8), valor: undefined } : {}), ...(t === 'mudarEvento' ? { id: escolher(r, mundo.loja.eventos).id, ligado: chance(r, 0.6) } : {}), ...(t === 'mudarPessoa' ? { bolsa: inteiro(r, 0, 900), amizade: inteiro(r, 0, 100) } : {}),
  }
}

test('18.000 gestos ao acaso: dinheiro inteiro e nunca negativo, nada some nem duplica, e desfazer volta ao mesmo lugar', () => {
  const r = sorteio(2024)
  let fechou = 0
  for (let partida = 0; partida < 18; partida++) {
    let mundo = cheia(LUGARES[partida % LUGARES.length], partida + 1, tudoLigado())
    for (let i = 0; i < 1000; i++) {
      const acao = gestoAoAcaso(r, mundo, i * 700)
      const antes = JSON.stringify(mundo)
      const passo = agir(mundo, acao)
      assert.equal(JSON.stringify(mundo), antes, `${acao.t} mexeu no mundo antigo: o Desfazer voltaria errado`)
      if (!['usarModelo', 'irParaCena'].includes(acao.t)) assert.deepEqual(contagem(passo.mundo), contagem(mundo), `${acao.t} criou ou perdeu algo`)
      mundo = passo.mundo
      conferirInteiros(mundo)
      if (passo.eventos.some((e) => e.t === 'fechou')) fechou++
    }
  }
  console.log(`ao acaso: ${fechou} negócios fechados`)
  assert.ok(fechou > 200, `só ${fechou} negócios: o teste não chegou aonde devia`)
})

test('10.000 idas e voltas de compra e venda nunca dão lucro, nem para quem sabe o segredo da loja', () => {
  const r = sorteio(99)
  let maior = -Infinity
  let voltas = 0
  const arrisca = (mundo, acao) => agir(mundo, { ...acao, quem: 'garoa' })
  /** Pechincha roubando: vê o segredo e oferece exatamente ele, depois de usar as falas que ajudam. */
  const melhorConversa = (mundo) => {
    let m = arrisca(mundo, { t: 'abrirPechincha' }).mundo
    if (!m.pessoas.garoa.negocio) return mundo
    for (const fala of ['defeito', 'lote', 'elogio']) if (fala !== 'defeito' || m.pessoas.garoa.negocio.defeito) m = arrisca(m, { t: 'dizer', fala }).mundo
    for (let k = 0; k < 6 && m.pessoas.garoa.negocio?.fim === null; k++) m = arrisca(m, { t: 'oferecer', valor: m.pessoas.garoa.negocio.segredo }).mundo
    return m
  }
  for (const paga of [50, 80, 100]) {
    for (let s = 1; s <= 10; s++) {
      const escolhas = tudoLigado()
      escolhas.vender.valor = paga
      escolhas.pechincha.valor = 30
      escolhas.cofre.liga = false
      let mundo = cheia(COM_BALCAO[s % COM_BALCAO.length], s, escolhas)
      mundo = agir(mundo, { t: 'mudarPessoa', quem: 'garoa', bolsa: 5000, amizade: s * 10 }).mundo
      // Só conta a volta que termina com a mesma mochila do começo.
      mundo.pessoas.garoa.mochila = []
      for (let volta = 0; volta < 334; volta++) {
        const antes = mundo.pessoas.garoa.bolsa
        const alvo = escolher(r, mundo.loja.estoque.filter((m) => m.qtd > 0 && !m.escondida))
        if (!alvo) { mundo = agir(mundo, { t: 'passarDia' }).mundo; continue }
        mundo = arrisca(mundo, { t: 'olhar', m: alvo.id, perto: true }).mundo
        for (let k = inteiro(r, 1, Math.min(4, alvo.qtd)); k > 0; k--) mundo = arrisca(mundo, { t: 'porNaBandeja', m: alvo.id }).mundo
        if (chance(r, 0.7)) mundo = melhorConversa(mundo)
        mundo = arrisca(mundo, { t: 'fechar' }).mundo
        if (chance(r, 0.3)) mundo = agir(mundo, { t: 'passarDia' }).mundo
        for (let k = 0; k < 12 && mundo.pessoas.garoa.mochila.length; k++) {
          const v = escolher(r, mundo.pessoas.garoa.mochila)
          const entregou = arrisca(mundo, { t: 'entregar', v: v.id })
          if (entregou.erro) break
          mundo = entregou.mundo
          if (chance(r, 0.6)) mundo = melhorConversa(mundo)
          mundo = arrisca(mundo, { t: 'fechar' }).mundo
        }
        mundo = arrisca(mundo, { t: 'largarPechincha' }).mundo
        if (mundo.pessoas.garoa.mochila.length) { mundo = structuredClone(mundo); mundo.pessoas.garoa.mochila = []; mundo.pessoas.garoa.bandeja = { leva: [], entrega: [] } }
        const lucro = mundo.pessoas.garoa.bolsa - antes
        maior = Math.max(maior, lucro)
        voltas++
        assert.ok(lucro <= 0, `a volta ${volta} (${COM_BALCAO[s % COM_BALCAO.length]}, paga ${paga}%) deu lucro de ${lucro} com ${alvo.coisa.nome}`)
        if (chance(r, 0.35)) mundo = agir(mundo, { t: 'passarDia' }).mundo
        if (mundo.pessoas.garoa.bolsa < 800) mundo = agir(mundo, { t: 'mudarPessoa', quem: 'garoa', bolsa: 5000 }).mundo
      }
    }
  }
  console.log(`${voltas} idas e voltas; o melhor resultado foi ${maior} moedas`)
  assert.ok(voltas >= 9000)
})

test('nada do que é do mestre chega à tela dela', () => {
  const r = sorteio(5)
  const proibido = /"(segredo|limite|humor|jeito|semente|perfil|escondida|insultos|forcou|quando|dificuldade|comum|qual|perdoa|seria|pct|desistiu|modelos|outras)":/
  let olhou = 0
  for (const lugar of LUGARES) {
    let mundo = cheia(lugar, 11, tudoLigado())
    const senha = 'corvo de vidro'
    mundo = agir(mundo, { t: 'mudarLoja', senha }).mundo
    for (let i = 0; i < 400; i++) {
      const acao = gestoAoAcaso(r, mundo, i * 900)
      if (['mudarLoja', 'dizerSenha', 'configurar', 'mudarPessoa', 'usarModelo', 'irParaCena', 'esvaziar'].includes(acao.t)) continue
      mundo = agir(mundo, acao).mundo
      const texto = JSON.stringify(recorteDe(mundo, 'garoa'))
      assert.equal(proibido.exec(texto)?.[0], undefined)
      assert.ok(!texto.includes(senha), 'a senha saiu')
      for (const m of mundo.loja.estoque) if (m.escondida && mundo.leilao?.tipo !== 'leilao' && !mundo.pessoas.garoa.mochila.some((v) => v.coisa.id === m.coisa.id)) assert.ok(!texto.includes(`"${m.id}"`), `${m.coisa.nome} está debaixo do balcão e ela recebeu`)
      const n = mundo.pessoas.garoa.negocio
      if (n && n.fim === null) { olhou++; assert.deepEqual(Object.keys(recorteDe(mundo, 'garoa').negocio).sort(), ['coisas', 'defeito', 'etiqueta', 'fim', 'lado', 'marcas', 'oferta', 'paciencia', 'pacienciaMax', 'pedido', 'pensando', 'quantas', 'rodada', 'ultima', 'usou', 'valor']) }
    }
  }
  assert.ok(olhou > 40, `só ${olhou} conversas abertas olhadas`)
})

test('o leilão repete com a mesma semente, tem um dono só e ninguém paga mais do que tem', () => {
  const jogar = (semente) => {
    let mundo = agir(cheia('leilao', semente, tudoLigado()), { t: 'mudarPessoa', quem: 'garoa', bolsa: 400 }).mundo
    const robo = criarRobo({ quem: 'garoa', semente: semente + 50 })
    let agora = 0
    let mao = 0
    const lote = mundo.loja.estoque[semente % mundo.loja.estoque.length].id
    mundo = agir(mundo, { t: 'abrirLote', m: lote, agora }).mundo
    const antes = mundo.pessoas.garoa.bolsa
    while (mundo.leilao.fim === null) {
      agora += 100
      assert.ok(agora < 180_000, 'o leilão não acabou em 3 minutos')
      mundo = agir(mundo, { t: 'tempo', agora }).mundo
      if (agora < mao) continue
      const gesto = robo.proximo(recorteDe(mundo, 'garoa'))
      mao = agora + (gesto?.demora ?? 600)
      if (gesto && mundo.leilao.fim === null) mundo = agir(mundo, { ...gesto.acao, agora }).mundo
    }
    const ganhou = mundo.leilao.dono === 'garoa'
    assert.equal(mercadoria(mundo, lote).qtd, mundo.leilao.fim === 'vendido' ? 0 : 1)
    assert.equal(mundo.pessoas.garoa.bolsa, ganhou ? antes - mundo.leilao.preco : antes)
    assert.ok(mundo.pessoas.garoa.bolsa >= 0)
    return { ganhou, segundos: agora / 1000, preco: mundo.leilao.preco / mundo.loja.estoque.find((m) => m.id === lote).preco, conta: JSON.stringify(mundo.leilao.historico) }
  }
  const jogos = Array.from({ length: 60 }, (_, i) => jogar(i + 1))
  assert.equal(jogar(9).conta, jogos[8].conta)
  const ganhou = media(jogos, (j) => (j.ganhou ? 1 : 0))
  const segundos = media(jogos, (j) => j.segundos)
  console.log(`leilão: ela leva ${(ganhou * 100).toFixed(0)}% dos lotes, ${segundos.toFixed(0)} s cada, por ${(media(jogos, (j) => j.preco) * 100).toFixed(0)}% do valor`)
  assert.ok(ganhou >= 0.15 && ganhou <= 0.6, `levou ${ganhou}`)
  assert.ok(segundos >= 12 && segundos <= 60, `durou ${segundos}`)
})

/** Quanto a mão leva até um alvo e volta: a lei de Fitts, com os números de um mouse comum. `longe` e `tamanho` em pontos da tela. */
const mao = (longe, tamanho) => 100 + 150 * Math.log2(longe / tamanho + 1)

test('vinte coisas na vitrine em menos de um minuto, por qualquer caminho; e a loja guardada como modelo serve em outra cena', () => {
  const acervo = acervoDeExemplo()
  const r = sorteio(3)
  /** A pessoa reage, vai com a mão e às vezes erra e faz de novo. */
  const gesto = (ms) => (250 + ms) * (chance(r, 0.07) ? 2 : 1)
  const caminhos = {
    /** Uma por uma, com o mouse: pega no Acervo e solta na vitrine. A cada cinco, rola a lista. */
    'arrastando uma por uma': (faz) => acervo.itens.slice(0, 20).reduce((ms, coisa, i) => { faz([coisa]); return ms + gesto(mao(700, 64) + mao(800, 300) + 120) + (i % 5 === 4 ? 600 : 0) }, 0),
    /** Pelo teclado: três letras e Enter. */
    'buscando e apertando Enter': (faz) => acervo.itens.slice(20, 40).reduce((ms, coisa) => {
      const tecla = [...coisa.nome].findIndex((_, i) => buscar(acervo, coisa.nome.slice(0, i + 1))[0] === coisa) + 1
      assert.ok(tecla > 0, `${coisa.nome} não chega ao topo da busca`)
      faz([coisa])
      return ms + gesto(tecla * 190 + 150)
    }, 0),
    'arrastando pastas inteiras': (faz) => ['armas', 'pocoes', 'livros'].reduce((ms, pasta) => { faz(daPasta(acervo, pasta)); return ms + gesto(mao(700, 40) + mao(800, 300) + 120) }, 0),
  }
  for (const [nome, vai] of Object.entries(caminhos)) {
    let mundo = criarMundo()
    const ms = vai((coisas) => { const p = agir(mundo, { t: 'porDoAcervo', coisas }); assert.equal(p.erro, null); mundo = p.mundo })
    console.log(`${nome}: ${mundo.loja.estoque.length} coisas em ${(ms / 1000).toFixed(1)} s`)
    assert.ok(mundo.loja.estoque.length >= 20 && ms < 60_000, `${nome}: ${mundo.loja.estoque.length} em ${ms} ms`)
    // Nada some nem se atropela na vitrine: cada coisa tem o seu lugar, e nenhum passa por cima do outro.
    const { lugares } = grade(mundo.loja.estoque.slice(0, 24).map((_, i) => i === 3))
    for (const [i, a] of lugares.entries()) for (const b of lugares.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, 'dois lugares se cruzam')
  }
  // Repetir soma mais uma; metade do preço nunca zera; o modelo leva tudo para outra cena, que era vazia.
  let mundo = agir(agir(criarMundo(), { t: 'porDoAcervo', coisas: acervo.itens.slice(0, 5) }).mundo, { t: 'porDoAcervo', coisas: [acervo.itens[2]] }).mundo
  assert.deepEqual(mundo.loja.estoque.map((m) => m.qtd), [1, 1, 2, 1, 1])
  mundo = agir(mundo, { t: 'mudarMercadoria', m: mundo.loja.estoque[0].id, preco: 1 }).mundo
  mundo = agir(mundo, { t: 'precoEmLote', ms: mundo.loja.estoque.map((m) => m.id), vezes: 0.5 }).mundo
  assert.equal(mundo.loja.estoque[0].preco, 1)
  mundo = agir(agir(mundo, { t: 'guardarModelo', nome: 'Banca' }).mundo, { t: 'irParaCena', cena: 'porto' }).mundo
  assert.equal(mundo.loja.estoque.length, 0)
  mundo = agir(mundo, { t: 'usarModelo', id: mundo.modelos[0].id }).mundo
  assert.equal(mundo.loja.estoque.length, 5)
  assert.equal(agir(mundo, { t: 'irParaCena', cena: 'praca' }).mundo.loja.estoque.length, 5)
})
