// node --test .github/testes/resumo.test.cjs
'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { lerVitest, lerPlaywright, resumir } = require('./resumo.cjs')

const vitest = (testResults, success = true) => lerVitest({ success, testResults })
const caso = (fullName, status, erro) => ({ fullName, status, failureMessages: erro ? [erro] : [] })
const base = { testes: [], faltando: [], tipos: 'success', soNoPc: [] }
const falha = { arquivo: 'e2e/a.spec.ts', teste: 'abre', estado: 'failed', erro: 'x' }

test('vitest: lê o que passou e o que falhou, com caminho a partir de client/', () => {
  const lidos = vitest([{ name: '/home/runner/work/r/r/client/src/a.test.ts', status: 'failed', assertionResults: [caso('soma', 'passed'), caso('divide', 'failed', '\u001b[31mErro: zero\u001b[0m\n  at x')] }], false)
  assert.deepEqual(lidos.map((t) => [t.arquivo, t.teste, t.estado, t.erro]), [['src/a.test.ts', 'soma', 'passed', ''], ['src/a.test.ts', 'divide', 'failed', 'Erro: zero']])
})

test('vitest: arquivo que nem abriu e erro solto não passam em silêncio', () => {
  assert.equal(vitest([{ name: '/r/client/src/a.test.ts', status: 'failed', message: 'sem módulo', assertionResults: [] }], false)[0].erro, 'sem módulo')
  assert.equal(vitest([{ name: '/r/client/src/a.test.ts', status: 'passed', assertionResults: [caso('ok', 'passed')] }], false)[1].estado, 'failed')
})

test('playwright: lê as pastas de dentro e o erro geral', () => {
  const lidos = lerPlaywright({
    suites: [{ title: 'a.spec.ts', specs: [{ title: 'abre', file: 'a.spec.ts', tests: [{ status: 'expected', results: [{}] }] }],
      suites: [{ title: 'mesa', specs: [{ title: 'cai', file: 'a.spec.ts', tests: [{ status: 'unexpected', results: [{ error: { message: 'tempo' } }] }] }] }] }],
    errors: [{ message: 'servidor não subiu' }],
  })
  assert.deepEqual(lidos.map((t) => [t.arquivo, t.teste, t.estado, t.erro]), [
    ['e2e/a.spec.ts', 'abre', 'passed', ''], ['e2e/a.spec.ts', 'mesa › cai', 'failed', 'tempo'], ['?', '(erro fora dos testes)', 'failed', 'servidor não subiu'],
  ])
})

test('verde só sem falha nova, sem máquina faltando e com os tipos certos', () => {
  assert.equal(resumir(base).ok, true)
  assert.equal(resumir({ ...base, testes: [falha] }).ok, false)
  assert.equal(resumir({ ...base, faltando: ['tela 3'] }).ok, false)
  assert.equal(resumir({ ...base, tipos: 'failure' }).ok, false)
})

test('o que só vale no PC não conta, por teste ou pelo arquivo inteiro; o vizinho conta', () => {
  assert.equal(resumir({ ...base, testes: [falha], soNoPc: [{ arquivo: falha.arquivo, teste: 'abre' }] }).ok, true)
  assert.equal(resumir({ ...base, testes: [falha], soNoPc: [{ arquivo: falha.arquivo }] }).ok, true)
  assert.equal(resumir({ ...base, testes: [falha], soNoPc: [{ arquivo: falha.arquivo, teste: 'fecha' }] }).ok, false)
})
