// node --test .github/testes/resumo.test.cjs
'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { lerVitest, lerPlaywright, resumir, comRepeticao, paraRepetir } = require('./resumo.cjs')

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

test('playwright: o que só passou na 2ª tentativa conta como passou e aparece à parte', () => {
  const lidos = lerPlaywright({
    suites: [{ title: 'a.spec.ts', specs: [{ title: 'abre', file: 'a.spec.ts', tests: [{ status: 'flaky', results: [{ error: { message: 'tempo' } }, {}] }] }] }],
  })
  assert.equal(lidos[0].estado, 'oscilou')
  const { ok, texto } = resumir({ ...base, testes: lidos })
  assert.equal(ok, true)
  assert.match(texto, /Passaram: 1\n/)
  assert.match(texto, /Só passaram na 2ª tentativa: 1\n/)
  assert.match(texto, /`e2e\/a\.spec\.ts`: abre\n {2}- tempo/)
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

test('falha de tela sai com o comando para repetir no PC, cada arquivo uma vez; falha de código não', () => {
  const outra = { ...falha, teste: 'fecha' }
  const b = { ...falha, arquivo: 'e2e/pasta/b.spec.ts' }
  const codigo = { ...falha, arquivo: 'src/a.test.ts' }
  const { ok, texto } = resumir({ ...base, testes: [falha, outra, b, codigo, { ...falha, arquivo: '?' }] })
  assert.equal(ok, false)
  assert.match(texto, /playwright\.conhecidas\.config\.ts e2e\/a\.spec\.ts e2e\/pasta\/b\.spec\.ts\n/)
  assert.doesNotMatch(resumir({ ...base, testes: [codigo] }).texto, /Repita no PC/)
})

test('repetição em outra máquina: passou lá vira "oscilou"; falhou de novo, não rodou ou nem existe continua falha', () => {
  const de = (teste) => ({ ...falha, teste })
  const primeira = [de('passa'), de('falha'), de('pulou'), de('sumiu'), { ...de('ok'), estado: 'passed' }]
  const segunda = [['passa', 'passed'], ['falha', 'failed'], ['pulou', 'skipped'], ['ok', 'failed']].map(([teste, estado]) => ({ ...falha, teste, estado }))
  assert.deepEqual(comRepeticao(primeira, segunda).map((t) => t.estado), ['oscilou', 'failed', 'failed', 'failed', 'passed'])
  assert.deepEqual(comRepeticao(primeira, []), primeira)
})

test('para repetir: cada arquivo uma vez, tela e código separados; falha demais não é oscilação, então não repete', () => {
  const muitas = Array.from({ length: 31 }, (_, i) => ({ ...falha, arquivo: 'e2e/' + i + '.spec.ts' }))
  assert.deepEqual(paraRepetir([falha, { ...falha, teste: 'fecha' }, { ...falha, arquivo: '?' }, { ...falha, arquivo: 'e2e/b.spec.ts', estado: 'oscilou' }], 'tela'), ['e2e/a.spec.ts'])
  assert.equal(paraRepetir(muitas.slice(1), 'tela').length, 30)
  assert.deepEqual(paraRepetir(muitas, 'tela'), [])
  const misto = [falha, { ...falha, arquivo: 'src/a.test.ts' }, { ...falha, arquivo: 'vitest.projetos.test.mjs' }, { ...falha, arquivo: '?' }]
  assert.deepEqual(paraRepetir(misto, 'tela'), ['e2e/a.spec.ts'])
  assert.deepEqual(paraRepetir(misto, 'codigo'), ['src/a.test.ts', 'vitest.projetos.test.mjs'])
})

test('rodada só de código diz que a tela não rodou, em vez de contar só os arquivos do PC', () => {
  const { ok, texto } = resumir({ ...base, soNoPc: [{ arquivo: 'e2e/a.spec.ts' }], comTela: false })
  assert.equal(ok, true)
  assert.match(texto, /Testes de tela: nenhum rodou aqui/)
  assert.doesNotMatch(texto, /faltam no PC do dono/)
})

test('o resumo diz quantos arquivos ficaram para o PC, para ninguém achar que rodou tudo', () => {
  const soNoPc = [{ arquivo: 'e2e/a.spec.ts' }, { arquivo: 'e2e/b.spec.ts' }, { arquivo: 'e2e/c.spec.ts', teste: 'só um' }]
  assert.match(resumir({ ...base, soNoPc }).texto, /faltam no PC do dono: 2\n/)
})
