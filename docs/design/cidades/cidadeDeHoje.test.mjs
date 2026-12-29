// Os três testes da cidade moderna e da sci-fi. Rodar da raiz do repositório:
//   node --test docs/design/cidades/cidadeDeHoje.test.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import test from 'node:test'
import { cenaDoMestre } from './fonte/cena.js'
import { tipoPeloId } from './fonte/tipos.js'

const { pecas, pintorNoNode } = createRequire(import.meta.url)('./fonte/montar.cjs')

/** Tirado em 29/12/2026, antes da primeira linha destas duas cidades. Mudar um número destes é mudar a cidade do dono. */
const OURO = {
  'murada: 12 sementes': 'eca07df958f3463faeda',
  'murada: azulejo do nível 0': 'f01d8dbdb61ea51adf6d',
  'murada: azulejo do nível 2': '1bf209897a7e4b4d86bf',
  'murada: azulejo do nível 5': '827acdec5b20d2e61bfd',
  'costeira: 12 sementes': '5300d4faf93624bafb87',
  'costeira: cheia de 1.000': '92e2bab8147057d4bbe7',
  'costeira: azulejo do nível 0': '4e6e3a1943108ada87a6',
  'costeira: azulejo do nível 2': 'c96119974fa6f0afe9b0',
  'costeira: azulejo do nível 5': '5c6a3dc808838e4ba2ba',
  'arquipelago: 12 sementes': 'b6b9eac5d15f4822afb9',
  'arquipelago: cheia de 1.000': '69bb0f9692c58d0abafe',
  'arquipelago: azulejo do nível 0': 'd838ad3329c14a4ec014',
  'arquipelago: azulejo do nível 2': '0c5a27b7243b0b74533d',
  'arquipelago: azulejo do nível 5': '5633193bbe1cc3ab1ab2',
}

const resumo = (coisa) => {
  const h = createHash('sha256')
  // Vetor de números vai em bytes: em texto, o campo da água de um mapa grande passa de cem megabytes.
  const andar = (v) => {
    if (ArrayBuffer.isView(v)) return h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength))
    if (Array.isArray(v)) return void (h.update('['), v.forEach(andar), h.update(']'))
    if (v && typeof v === 'object') return void Object.keys(v).sort().forEach((k) => (h.update(k), andar(v[k])))
    return h.update(`${JSON.stringify(v)},`)
  }
  andar(coisa)
  return h.digest('hex').slice(0, 20)
}

test('as três cidades de antes saem iguais, byte a byte: estado, cena e azulejo', () => {
  const pintor = pintorNoNode().criarPintor(pecas())
  const tirado = {}
  for (const id of ['murada', 'costeira', 'arquipelago']) {
    const { pronta, grande } = tipoPeloId(id)
    const cidades = Array.from({ length: 12 }, (_, k) => pronta(k + 1))
    tirado[`${id}: 12 sementes`] = resumo(cidades.map((e) => [e, cenaDoMestre(e)]))
    let cheia = null
    if (id !== 'murada') for (const passo of grande(7, 1000)) cheia = passo.estado
    if (cheia) tirado[`${id}: cheia de 1.000`] = resumo([cheia, cenaDoMestre(cheia)])
    for (const [nivel, i, j] of [[0, 14, 14], [2, 3, 3], [5, 0, 0]]) {
      pintor.trocarCena(cenaDoMestre(cidades[3]))
      tirado[`${id}: azulejo do nível ${nivel}`] = resumo(pintor.pintarAzulejo(nivel, i, j))
    }
  }
  assert.deepEqual(tirado, OURO)
})
