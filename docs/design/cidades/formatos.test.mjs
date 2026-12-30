// Os testes dos formatos de cidade. Rodar da raiz do repositório:
//   node --test docs/design/cidades/formatos.test.mjs
// `SEMENTES=5` encurta a primeira.
import assert from 'node:assert/strict'
import test from 'node:test'
import { cenaDoMestre } from './fonte/cena.js'
import { fazerGesto } from './fonte/conta.js'
import { ESCOLHAS, maximoDaEscolha, valorDaEscolha } from './fonte/escolhas/escolhas.js'
import { prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { FORMATOS_DO_TIPO, itensDoFormato } from './fonte/formatos/escolhasDoFormato.js'
import { prontasDoTipo } from './fonte/formatos/prontas.js'
import { sortearTudo } from './fonte/formatos/sortearTudo.js'
import { tipoPeloId } from './fonte/tipos.js'
import { conferirFormatos } from './sementesDosFormatos.mjs'

const SEMENTES = Array.from({ length: Number(process.env.SEMENTES) || 100 }, (_, k) => k + 1)
/** O que muda de semente para semente: cada formato passa por água, bairro e muralha de todo jeito. */
const variar = (semente) => ({
  ...(semente % 3 === 0 ? { margem: 'cais', serpente: 1 } : semente % 3 === 1 ? { largRio: 0.9 } : { margem: 'pedra', serpente: 0 }),
  ...(semente % 4 === 0 ? { muralhas: 2, parque: true } : semente % 4 === 1 ? { muralhas: 0, lago: true } : {}),
  ...(semente % 5 === 0 ? { caras: semente, bairros: 8 } : semente % 5 === 1 ? { favela: 3, aldeias: 6 } : {}),
  ...(semente % 7 === 0 ? { afluente: true, castelo: true } : semente % 7 === 1 ? { anel: true } : {}),
})

/** O que cada tipo aceita dessas: o império não tem castelo, e as de hoje só dividem com as outras a forma e a água. */
const doTipo = (tipo, jeito) => Object.fromEntries(Object.entries(jeito).filter(([id]) => ESCOLHAS[tipo].some((i) => i.id === id)))
const texto = (v) => JSON.stringify(v)
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v)
const semOJeito = (estado) => texto(cenaDoMestre({ ...estado, jeito: undefined }))
/** Os outros valores de uma escolha, do mais longe para o mais perto: um deles pode ser o que o sorteio já tinha dado. */
const outrosValores = (item, estado) => {
  const agora = valorDaEscolha(item, estado)
  if (item.controle === 'liga') return [!agora]
  if (item.itens) return item.itens.map(([v]) => v).filter((v) => v !== agora).reverse()
  const maior = maximoDaEscolha(item, estado)
  return (agora > (item.min + maior) / 2 ? [item.min, maior] : [maior, item.min]).filter((v) => v !== agora)
}

test('cem sementes de cada formato: nenhuma casa na água, toda casa dá para a rua, toda margem tem ponte, e cabem dez mil casas', async () => {
  const casos = Object.entries(FORMATOS_DO_TIPO).flatMap(([tipo, formatos]) => formatos.filter((f) => tipo === 'murada' || f !== 'centro').flatMap((formato) => [
    ...SEMENTES.map((semente) => ({
      tipo, semente, jeito: { ...doTipo(tipo, variar(semente)), ...(formato === 'centro' ? { rios: 1 + (semente % 3) } : {}), formato },
      ...(semente % 2 ? { terreno: ['neve', 'mata', 'pantano', 'seca'][((semente - 1) / 2) % 4] } : null),
    })),
    ...(process.env.SEMENTES ? [] : [{ tipo, semente: 7, jeito: { formato, ...(formato === 'centro' ? { rios: 2 } : {}) }, casas: 10000 }]),
  ]))
  const { erros, casas, menores } = await conferirFormatos(casos)
  console.log(`${casos.length} cidades, ${casas} casas`, menores)
  assert.deepEqual(erros.slice(0, 40), [], `${erros.length} erros`)
})

test('em cada formato toda escolha que o cartão mostra muda a cidade, a receita a refaz, e Sortear tudo e as cidades prontas abrem', () => {
  const erros = []
  for (const [tipo, formatos] of Object.entries(FORMATOS_DO_TIPO)) {
    const oTipo = tipoPeloId(tipo)
    const novas = itensDoFormato(tipo).filter((i) => !i.noQuadro && i.id !== 'formato')
    const outros = formatos.filter((f) => f !== 'centro')
    for (const [vez, formato] of outros.entries()) {
      const base = prontaDoTipo(oTipo, 5, { jeito: { formato } })
      // A murada passa por todas em todo formato; nos outros tipos, que usam a mesma conta, elas se revezam.
      for (const item of novas.filter((i, k) => (!i.vale || i.vale(base)) && (tipo === 'murada' || k % outros.length === vez))) {
        const onde = `${tipo} ${formato}, ${item.id}`
        let outra = null
        try {
          for (const valor of outrosValores(item, base)) {
            outra = fazerGesto(base, 'mudar', ['cidade', 0, { jeito: { [item.id]: valor } }]).estado
            if (semOJeito(outra) !== semOJeito(base)) break
          }
        } catch (erro) {
          erros.push(`${onde}: ${erro.message}`)
          continue
        }
        if (!outra || semOJeito(outra) === semOJeito(base)) erros.push(`${onde}: não muda nada`)
        if (texto(ordenar(prontaDaReceita(lerReceita(receitaEmTexto(outra), tipo)))) !== texto(ordenar(outra))) erros.push(`${onde}: a receita não a refaz`)
      }
    }
    for (const { nome, gosto } of prontasDoTipo(tipo)) if (prontaDoTipo(oTipo, 3, gosto).casas.length < 100) erros.push(`${tipo}, ${nome}: quase sem casa`)
    for (let k = 1; k <= 12; k += 1) {
      const gosto = sortearTudo(tipo, k * 7919)
      assert.deepEqual(sortearTudo(tipo, k * 7919), gosto)
      const sorteada = prontaDoTipo(oTipo, k, gosto)
      if (texto(ordenar(prontaDaReceita(lerReceita(receitaEmTexto(sorteada), tipo)))) !== texto(ordenar(sorteada))) erros.push(`${tipo}, sorteio ${k}: a receita não a refaz ${texto(gosto)}`)
    }
  }
  assert.deepEqual(erros, [])
})
