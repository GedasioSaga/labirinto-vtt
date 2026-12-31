// O chão de dentro e o chão de fora. Rodar da raiz do repositório:
//   node --test docs/design/cidades/chaoDaCidade.test.mjs
// `SEMENTES=10` encurta: uma cidade de cada caso.
import assert from 'node:assert/strict'
import test from 'node:test'
import { caixasMudadas, cenaDoMestre } from './fonte/cena.js'
import { areaDoEstado, chaoNoPonto } from './fonte/chao/areaDaCidade.js'
import { CHAOS, numeroDoChao } from './fonte/chao/escolhasDoChao.js'
import { cantosDaCasa, lugarDaCasa, tracosDaMuralha } from './fonte/cidade.js'
import { fazerGesto } from './fonte/conta.js'
import { dentroDoContorno, pontoMaisPerto } from './fonte/contas.js'
import { prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { TERRENOS } from './fonte/terreno/escolhasDoTerreno.js'
import { tipoPeloId } from './fonte/tipos.js'
import { lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'

const CASOS = [
  ['murada', null], ['murada', { formato: 'circulos' }], ['imperio', null], ['costeira', null], ['arquipelago', null],
  ['murada', { formato: 'degraus' }], ['moderna', null], ['murada', { formato: 'separados', muralhas: 0 }], ['scifi', null], ['imperio', { formato: 'rio' }],
]
const QUANTAS = Number(process.env.SEMENTES) || 100
const meio = (P) => [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2]

test('cem sementes: toda casa de dentro da muralha pisa o chão da cidade, o campo fica com o dele, e tirar o chão devolve a mesma cidade', () => {
  const erros = []
  for (let semente = 1; semente <= QUANTAS; semente += 1) {
    const [tipo, jeito] = CASOS[semente % CASOS.length]
    const qual = CHAOS[1 + (semente % (CHAOS.length - 1))][0]
    const fora = TERRENOS[Math.floor(semente / 3) % TERRENOS.length][0]
    const errar = (oQue) => erros.push(`${tipo} ${semente} ${qual} em ${fora}: ${oQue}`)
    const antes = prontaDoTipo(tipoPeloId(tipo), semente, { jeito, ...(fora === 'grama' ? null : { terreno: { qual: fora } }) })
    const estado = fazerGesto(antes, 'mudar', ['cidade', 0, { chao: { qual } }]).estado
    const area = areaDoEstado(estado)
    const n = numeroDoChao(qual)
    const muros = estado.muralhas.filter((m) => m.fechada && m.p)
    const dentro = ([x, y]) => muros.some((m) => dentroDoContorno(m.p, x, y))
    const obras = [...(estado.tema ? [] : estado.casas.map((c) => meio(cantosDaCasa(c)))), ...(estado.monumentos || []).map((m) => [m.x, m.y])]
    const perdidas = obras.filter((p) => (muros.length ? dentro(p) : false) && chaoNoPonto(area, ...p) !== n)
    if (perdidas.length) errar(`${perdidas.length} de ${obras.length} obras de dentro ficaram no chão de fora`)
    if (muros.length && !estado.agua && !estado.tema) for (let k = 0; k < 200; k += 1) {
      const p = [((k * 37) % 200) / 200 * estado.largura, ((k * 91) % 200) / 200 * estado.altura]
      const doMuro = Math.min(...estado.muralhas.flatMap((m) => tracosDaMuralha(estado, m)).map((l) => pontoMaisPerto(l, ...p).d))
      if (!dentro(p) && doMuro > 12 && chaoNoPonto(area, ...p)) errar(`o campo em ${p.map(Math.round)} virou cidade`)
    }
    if (!area.K.includes(n)) errar('o chão não aparece em lugar nenhum')

    const volta = fazerGesto(estado, 'mudar', ['cidade', 0, { chao: { qual: 'igual' } }]).estado
    if (JSON.stringify(cenaDoMestre(volta)) !== JSON.stringify(cenaDoMestre(antes))) errar('tirar o chão não devolveu a mesma cidade')
    const refeita = prontaDaReceita(lerReceita(receitaEmTexto(estado)))
    if (JSON.stringify(refeita.chao) !== JSON.stringify(estado.chao)) errar('a receita perdeu o chão')

    const bairro = estado.bairros.find((b) => !b.nivel)
    const outro = qual === 'neve' ? 'areia' : 'neve'
    const comBairro = fazerGesto(estado, 'mudar', ['bairro', bairro.id, { chao: outro }]).estado
    const dele = areaDoEstado(comBairro)
    const dasCasas = estado.tema ? [] : estado.casas.filter((c) => lugarDaCasa(c).bairro === bairro.id).map((c) => meio(cantosDaCasa(c)))
    if (dasCasas.filter((p) => chaoNoPonto(dele, ...p) !== numeroDoChao(outro)).length > dasCasas.length * 0.1) errar('o bairro não ganhou o chão dele')
    if (!dele.K.includes(numeroDoChao(outro))) errar('o chão do bairro não aparece')
    const caixas = caixasMudadas(cenaDoMestre(comBairro), cenaDoMestre({ ...comBairro }))
    if (!caixas || caixas.length) errar('a mesma cidade pediu para repintar')

    const ficha = lugarLivre(comBairro, ...ondeElaNasce(comBairro))
    const { pacote, memoria } = vistaDaJogadora(comBairro, ficha, semMemoria())
    for (let k = 0; k < pacote.solo.celas.length; k += 4) if (!memoria.pisado.has(pacote.solo.celas[k + 1] * comBairro.largura + pacote.solo.celas[k])) errar('a jogadora recebeu chão que não viu')
    const vistos = new Set(pacote.solo.celas.filter((_v, k) => k % 4 === 2))
    if (Object.keys(pacote.solo.chaos).some((k) => !vistos.has(Number(k)))) errar('o pacote conta um chão que ela não viu')
  }
  assert.deepEqual(erros.slice(0, 30), [], `${erros.length} erros`)
})
