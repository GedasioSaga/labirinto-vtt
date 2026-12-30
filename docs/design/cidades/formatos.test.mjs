// Os testes dos formatos de cidade. Rodar da raiz do repositório:
//   node --test docs/design/cidades/formatos.test.mjs
// `SEMENTES=5` encurta a primeira.
import assert from 'node:assert/strict'
import test from 'node:test'
import { FORMATOS_DO_TIPO } from './fonte/formatos/escolhasDoFormato.js'
import { conferirFormatos } from './sementesDosFormatos.mjs'

const SEMENTES = Array.from({ length: Number(process.env.SEMENTES) || 100 }, (_, k) => k + 1)
/** O que muda de semente para semente: cada formato passa por água, bairro e muralha de todo jeito. */
const variar = (semente) => ({
  ...(semente % 3 === 0 ? { margem: 'cais', serpente: 1 } : semente % 3 === 1 ? { largRio: 0.9 } : { margem: 'pedra', serpente: 0 }),
  ...(semente % 4 === 0 ? { muralhas: 2, parque: true } : semente % 4 === 1 ? { muralhas: 0, lago: true } : {}),
  ...(semente % 5 === 0 ? { caras: semente, bairros: 8 } : semente % 5 === 1 ? { favela: 3, aldeias: 6 } : {}),
  ...(semente % 7 === 0 ? { afluente: true, castelo: true } : semente % 7 === 1 ? { anel: true } : {}),
})

test('cem sementes de cada formato: nenhuma casa na água, toda casa dá para a rua, toda margem tem ponte, e cabem dez mil casas', async () => {
  const casos = Object.entries(FORMATOS_DO_TIPO).flatMap(([tipo, formatos]) => formatos.flatMap((formato) => [
    ...SEMENTES.map((semente) => ({ tipo, semente, jeito: { ...variar(semente), ...(formato === 'centro' ? { rios: 1 + (semente % 3) } : {}), formato } })),
    ...(process.env.SEMENTES ? [] : [{ tipo, semente: 7, jeito: { formato, ...(formato === 'centro' ? { rios: 2 } : {}) }, casas: 10000 }]),
  ]))
  const { erros, casas, menores } = await conferirFormatos(casos)
  console.log(`${casos.length} cidades, ${casas} casas`, menores)
  assert.deepEqual(erros.slice(0, 40), [], `${erros.length} erros`)
})
