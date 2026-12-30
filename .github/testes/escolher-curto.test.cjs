// node --test .github/testes/escolher-curto.test.cjs
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const { distancias, escolher, SEMPRE } = require('./escolher-curto.cjs')

test('a distância segue quem importa quem, sem dar volta', () => {
  const donos = new Map([
    ['src/regra.ts', new Set(['src/tela.tsx', 'src/regra.test.ts'])],
    ['src/tela.tsx', new Set(['src/tela.test.tsx', 'src/regra.ts'])],
  ])
  const longe = distancias(['src/regra.ts'], donos)
  assert.deepEqual([...longe], [['src/regra.ts', 0], ['src/tela.tsx', 1], ['src/regra.test.ts', 1], ['src/tela.test.tsx', 2]])
})

test('o que mudou e o núcleo entram antes do que está longe, e o que não cabe é contado', () => {
  const longes = Array.from({ length: 400 }, (_, i) => `src/longe${i}.test.ts`)
  const longe = new Map([['src/mudou.test.ts', 0], ...longes.map((a) => [a, 3])])
  const testes = [...longes, 'src/mudou.test.ts', 'src/puzzles/roda.test.ts', 'src/nadaAVer.test.ts']
  const { maquinas, fora } = escolher({ testes, longe, tempos: {}, partes: 1 })
  assert.deepEqual(maquinas[0].arquivos.slice(0, 2), ['src/mudou.test.ts', 'src/puzzles/roda.test.ts'])
  assert.equal(maquinas[0].arquivos.includes('src/nadaAVer.test.ts'), false)
  assert.equal(maquinas[0].arquivos.length + fora.length, 402)
  assert.ok(maquinas[0].gasto <= 240)
})

test('a pureza da nuvem roda sempre, mesmo com a conta cheia de testes que mudaram', () => {
  const mudaram = Array.from({ length: 400 }, (_, i) => `src/mudou${i}.test.ts`)
  const { maquinas, fora } = escolher({ testes: [...mudaram, ...SEMPRE], longe: new Map(mudaram.map((a) => [a, 0])), tempos: {}, partes: 1 })
  assert.deepEqual([maquinas[0].arquivos[0], fora.length > 0], ['src/lib/nuvem/pureza.test.ts', true])
  // Mudou de nome ou de pasta? A lista tem de ir junto, senão ela para de rodar sem ninguém notar.
  for (const arquivo of SEMPRE) assert.ok(fs.existsSync(path.join(__dirname, '../../client', arquivo)), arquivo)
})

test('arquivo demorado só roda se ele mesmo mudou', () => {
  const tempos = { 'src/robo.test.ts': 300, 'src/outro.test.ts': 300 }
  const longe = new Map([['src/robo.test.ts', 0], ['src/outro.test.ts', 1]])
  const { maquinas, fora } = escolher({ testes: Object.keys(tempos), longe, tempos, partes: 1 })
  assert.deepEqual(maquinas[0].arquivos, ['src/robo.test.ts'])
  assert.deepEqual(fora, ['src/outro.test.ts'])
})

test('a segunda chance acha o arquivo do erro solto mesmo com a cor no meio da frase', () => {
  const { repetir } = require('./repetir-curto.cjs')
  const cor = (codigo) => `${String.fromCharCode(27)}[${codigo}m`
  const saida = `This error originated in "${cor(1)}src/player/main.x.test.tsx${cor(22)}" test file. It`
  const resultado = { testResults: [{ status: 'failed', name: '/home/r/client/src/a.test.ts' }, { status: 'passed', name: '/home/r/client/src/b.test.ts' }] }
  assert.deepEqual(repetir(resultado, saida), ['src/a.test.ts', 'src/player/main.x.test.tsx'])
})
