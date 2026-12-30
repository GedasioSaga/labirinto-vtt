// Os três testes do terreno em volta da cidade. Rodar da raiz do repositório:
//   node --test docs/design/cidades/terreno.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { cenaDoMestre, quintaisDoEstado } from './fonte/cena.js'
import { contaNaHora, fazerGesto } from './fonte/conta.js'
import { prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { criarMesa } from './fonte/mesa.js'
import { criarPainel } from './fonte/painel.js'
import { ESCOLHAS_DO_TERRENO, SEM_TERRENO, TERRENOS } from './fonte/terreno/escolhasDoTerreno.js'
import { tempestadeDaCena } from './fonte/terreno/tempestadeDaCena.js'
import { TIPOS, tipoPeloId } from './fonte/tipos.js'
import { lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'
import { conferirTerrenos } from './sementesDoTerreno.mjs'

const SEMENTES = Array.from({ length: Number(process.env.SEMENTES) || 100 }, (_, k) => k + 1)
const AREIAS = TERRENOS.map(([id]) => id).filter((id) => id !== 'grama')
const COM_AREIA = TIPOS.filter((t) => !SEM_TERRENO.includes(t.id))
const mudar = (estado, terreno) => fazerGesto(estado, 'mudar', ['cidade', 0, { terreno }]).estado
const texto = (v) => JSON.stringify(v)
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v)
const outroValor = (item, agora) => (item.controle === 'liga' ? !agora : item.controle === 'opcoes' ? item.itens.map(([v]) => v).find((v) => v !== agora) : agora > 0.5 ? 0 : 1)

test('duna, espinho, pedra e ossada nunca ficam em cima de rua, casa ou monumento, nem na cidade de dez mil casas', async () => {
  // Tudo no máximo: é quando sobra menos chão.
  const cheio = { deserto: { qual: 'deserto', dunas: 1, oasis: 1, plantas: 1, ossadas: 1 }, ferro: { qual: 'ferro', dunas: 1, espinhos: 1, imas: 1, oasis: 1, plantas: 1, ossadas: 1 } }
  const casos = ['imperio', 'murada', 'moderna'].flatMap((tipo) => AREIAS.flatMap((qual) => [
    ...SEMENTES.map((semente) => ({ tipo, semente, terreno: semente % 2 ? cheio[qual] : { qual } })),
    ...(tipo === 'moderna' ? [] : [{ tipo, semente: 7, terreno: cheio[qual], casas: 10000 }]),
  ]))
  const { erros, postos, dunas, casas } = await conferirTerrenos(casos)
  assert.deepEqual(erros.slice(0, 12), [], `${erros.length} erros`)
  assert.ok(postos > casos.length * 40 && dunas > casos.length * 100, `quase nada no terreno: ${postos} coisas, ${dunas} pontos de duna`)
  console.log(`${casos.length} cidades, ${casas} casas, ${postos} coisas no terreno, ${dunas} pontos de duna`)
})

test('o terreno não mexe em casa nem em rua, cada escolha muda alguma coisa, a receita o refaz e a grama volta igual', () => {
  for (const tipo of TIPOS) {
    const base = prontaDoTipo(tipo, 5)
    if (SEM_TERRENO.includes(tipo.id)) {
      assert.equal(mudar(base, { qual: 'deserto' }), base, `${tipo.id} ganhou terreno`)
      continue
    }
    for (const qual of AREIAS) {
      const areia = mudar(base, { qual })
      for (const k of Object.keys(base)) assert.equal(areia[k], base[k], `${tipo.id} em ${qual}: mexeu em ${k}`)
      assert.equal(texto(ordenar(prontaDaReceita(lerReceita(receitaEmTexto(areia), tipo.id)))), texto(ordenar(areia)), `${tipo.id} em ${qual}: a receita`)
      assert.equal(texto(mudar(areia, { qual: 'grama' })), texto(base), `${tipo.id}: a grama não volta igual`)
      for (const item of ESCOLHAS_DO_TERRENO[qual]) {
        const ligada = item.vale ? mudar(areia, { tempestade: true }) : areia
        const valor = outroValor(item, (ligada.terreno || {})[item.id] ?? item.fabrica)
        const outra = mudar(ligada, { [item.id]: valor })
        if (tipo.id === 'imperio') assert.notEqual(texto(cenaDoMestre(outra)), texto(cenaDoMestre(ligada)), `${qual}: ${item.id} = ${valor} não muda nada`)
        assert.equal(outra.terreno[item.id], valor)
        assert.equal(texto(ordenar(prontaDaReceita(lerReceita(receitaEmTexto(outra), tipo.id)))), texto(ordenar(outra)), `${tipo.id} em ${qual}: a receita com ${item.id}`)
      }
    }
  }
})

test('o cartão da cidade mostra o terreno onde ele existe, os botões prontos montam o império, e a jogadora só recebe o que viu', () => {
  globalThis.document = new JSDOM(readFileSync(new URL('./fonte/pagina.html', import.meta.url))).window.document
  const mesa = criarMesa(prontaDoTipo(tipoPeloId('murada'), 5), contaNaHora(), (erro) => { throw erro })
  criarPainel({ mesa, verComo: () => {} })
  const grupo = (nome) => document.querySelector(`[aria-label="${nome}"]`)
  const aparece = (nome) => Boolean(grupo(nome)) && !grupo(nome).closest('[hidden]')
  const botao = (onde, nome) => [...onde.querySelectorAll('button')].find((b) => b.textContent.startsWith(nome))
  for (const tipo of COM_AREIA) {
    mesa.trocarTipo(tipo.id)
    mesa.pegar('mover')
    assert.ok(aparece('Terreno em volta'), `${tipo.id}: sem o terreno à vista`)
    botao(grupo('Terreno em volta'), 'Areia de ferro').click()
    assert.equal(mesa.estado.terreno.qual, 'ferro', tipo.id)
    assert.ok(aparece('Ferro e espinhos') && !aparece('Dunas e oásis'), `${tipo.id}: os controles do ferro`)
    mesa.desfazer()
    assert.equal(mesa.estado.terreno, undefined, `${tipo.id}: o Ctrl+Z`)
  }
  mesa.trocarTipo('subterranea')
  mesa.pegar('mover')
  assert.equal(grupo('Terreno em volta'), null)
  mesa.trocarTipo('imperio')
  mesa.pegar('mover')
  for (const [nome, qual] of [['Império no deserto', 'deserto'], ['Império na areia de ferro', 'ferro']]) {
    botao(document, nome).click()
    assert.deepEqual([mesa.estado.terreno.qual, mesa.estado.hora], [qual, 'tarde'], nome)
  }

  for (const id of ['imperio', 'moderna']) {
    const estado = mudar(prontaDoTipo(tipoPeloId(id), 5), { qual: 'ferro', tempestade: true })
    const { pacote } = vistaDaJogadora(estado, lugarLivre(estado, ...ondeElaNasce(estado)), semMemoria(), { enfeites: estado.tema ? [] : quintaisDoEstado(estado) })
    const doMestre = cenaDoMestre(estado)
    assert.deepEqual(pacote.terreno, doMestre.terreno, id)
    assert.ok(!texto(pacote.terreno).includes(String(estado.semente * 1000)) && !('semente' in pacote.terreno), `${id}: a semente vazou`)
    const existe = new Set(doMestre.enfeites.map((e) => `${e.x}|${e.y}`))
    const viu = pacote.enfeites || []
    assert.ok(viu.length < doMestre.enfeites.length / 3, `${id}: ela recebeu ${viu.length} de ${doMestre.enfeites.length}`)
    assert.ok(viu.every((e) => existe.has(`${e.x}|${e.y}`)), id)
    assert.ok(tempestadeDaCena({ ...pacote, enfeites: viu, muralhas: pacote.muralhas || [] }).pontas.length < tempestadeDaCena(doMestre).pontas.length, `${id}: as pontas contam o que ela não viu`)
  }
})
