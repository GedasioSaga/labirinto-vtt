/**
 * As armas em cima da muralha: quantas ele pediu, sempre no muro ou na torre, nunca num portão, viradas para fora, e uma a uma
 * pelo clique, sem mexer em casa nenhuma.
 * Rodar: node --test docs/design/cidades/armasNaMuralha.test.mjs   (SEMENTES=10 encurta)
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { cenaDoMestre } from './fonte/cena.js'
import { fazerGesto } from './fonte/conta.js'
import { comprimento, dentroDoContorno, pontoMaisPerto } from './fonte/contas.js'
import { prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { TIPOS_DE_ARMA, armasPostas, solidosDasMuralhas } from './fonte/grandes/armas.js'
import { partesDaMuralha, tracosDaMuralha } from './fonte/muralha.js'
import { tipoPeloId } from './fonte/tipos.js'

const CASOS = [['murada', null], ['murada', { formato: 'rio' }], ['imperio', null], ['murada', { formato: 'circulos' }], ['costeira', null], ['imperio', { formato: 'degraus' }], ['murada', { formato: 'fortaleza' }]]
const QUANTAS = Number(process.env.SEMENTES) || 100
const ONDE = ['torres', 'tudo', 'muro']

test('cem sementes: as armas ficam no muro, viradas para fora, longe dos portões, e o clique põe e tira uma só', () => {
  const erros = []
  for (let semente = 1; semente <= QUANTAS; semente += 1) {
    const [tipo, jeito] = CASOS[semente % CASOS.length]
    const errar = (oQue) => erros.push(`${tipo} ${semente}: ${oQue}`)
    const antes = prontaDoTipo(tipoPeloId(tipo), semente, { jeito })
    const deAntes = JSON.stringify(cenaDoMestre(antes))
    if (solidosDasMuralhas(antes).length) errar('muralha nua saiu com peça em cima')
    const armas = { tipo: TIPOS_DE_ARMA[1 + (semente % 5)][0], quantos: 1 + (semente % 23), onde: ONDE[semente % 3], andar: semente % 2 === 0, guardas: semente % 4 === 0 }
    const geral = fazerGesto(antes, 'mudar', ['cidade', 0, { armas }]).estado
    if (geral.casas !== antes.casas) errar('pôr arma mexeu nas casas')
    if (!antes.muralhas.length) continue
    for (const m of geral.muralhas) {
      const postas = armasPostas(geral, m)
      const { torres, portoes } = partesDaMuralha(geral, m)
      if (postas.length > armas.quantos) errar(`pediu ${armas.quantos} e saíram ${postas.length}`)
      if (!postas.length && armas.onde !== 'torres') errar('nenhuma arma no muro')
      for (const l of postas) {
        const noMuro = Math.min(...tracosDaMuralha(geral, m).map((p) => pontoMaisPerto(p, l.x, l.y).d))
        const naTorre = torres.some((t) => comprimento(t.x - l.x, t.y - l.y) < 0.1)
        if (noMuro > 0.6 && !naTorre) errar(`arma a ${noMuro.toFixed(1)} do muro`)
        if (armas.onde === 'torres' && !naTorre) errar('pediu só nas torres e saiu no muro')
        if (armas.onde === 'muro' && naTorre) errar('pediu só no muro e saiu na torre')
        if (!naTorre && portoes.some((p) => comprimento(p.x - l.x, p.y - l.y) < p.vao / 2)) errar('arma em cima do portão')
        if (m.fechada && !naTorre && dentroDoContorno(m.p, l.x + Math.cos(l.g) * 2.4, l.y + Math.sin(l.g) * 2.4)) errar('arma virada para dentro')
      }
    }
    if (!solidosDasMuralhas(geral).length && armas.andar) errar('andar ligado e nada em cima')

    const [m] = geral.muralhas
    const clicar = (estado, ponto) => fazerGesto(estado, 'mudar', ['muralha', m.id, { arma: ponto }]).estado
    const conta = (estado) => armasPostas(estado, estado.muralhas.find((v) => v.id === m.id))
    const [primeira] = conta(geral)
    if (primeira) {
      const sem = clicar(geral, [primeira.x + 0.3, primeira.y - 0.2])
      if (conta(sem).length !== conta(geral).length - 1) errar(`o clique tirou ${conta(geral).length - conta(sem).length}`)
      const deVolta = clicar(sem, [primeira.x, primeira.y])
      if (conta(deVolta).length !== conta(geral).length) errar('o segundo clique não devolveu a arma')
      if (deVolta.casas !== geral.casas) errar('o clique mexeu nas casas')
    }
    const nua = clicar(antes, tracosDaMuralha(antes, antes.muralhas[0])[0][1])
    if (armasPostas(nua, nua.muralhas[0]).length !== 1) errar('o primeiro clique na muralha nua não pôs uma arma')
    const longe = fazerGesto(antes, 'mudar', ['muralha', m.id, { arma: [antes.largura / 2, antes.altura / 2] }])
    if (longe.estado !== antes && antes.casas.some((c) => comprimento(c[1] - antes.largura / 2, c[2] - antes.altura / 2) < 8)) errar('clique no meio da cidade pôs arma')
    const refeita = prontaDaReceita(lerReceita(receitaEmTexto(geral)))
    if (JSON.stringify(refeita.armas) !== JSON.stringify(geral.armas)) errar('a receita perdeu as armas')
    const volta = fazerGesto(geral, 'mudar', ['cidade', 0, { armas: { tipo: 'nenhuma', quantos: 12, onde: 'tudo', andar: false, guardas: false } }]).estado
    if (JSON.stringify(cenaDoMestre(volta)) !== deAntes) errar('voltar ao de fábrica não devolveu a mesma cena')
  }
  assert.deepEqual(erros.slice(0, 40), [], `${erros.length} erros`)
})
