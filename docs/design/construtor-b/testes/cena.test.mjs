/** A cena que viaja aos pedaços tem de dar sempre o mesmo desenho que a cena feita inteira. Uma peça esquecida aqui é uma casa fantasma na tela. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { sorte } from '../../cidades/fonte/contas.js'
import { criarCena } from '../fonte/cenaDaMesa.js'
import { apagar, mover, mudarArea, mudarCasa, pousarCasa, refazerArea } from '../fonte/gestos.js'
import { passosDaCidade, terrenoVazio } from '../fonte/terreno.js'

const GESTOS = 90
const emTexto = (pares) => pares.map(([k, v]) => [k, JSON.stringify(v)])

test('noventa gestos depois, a cena por pedaços é igual à cena inteira', () => {
  const cena = criarCena()
  const naTela = new Map()
  let estado = terrenoVazio()
  const levar = (r, nome) => {
    if (!r) return
    estado = r.estado
    const { delta } = cena.atualizar(estado)
    for (const k of delta.tira) naTela.delete(k)
    for (const [k, v] of emTexto(delta.poe)) naTela.set(k, v)
    const inteira = new Map(emTexto(criarCena().atualizar(estado, { tudo: true }).delta.poe))
    assert.deepEqual([...naTela.keys()].filter((k) => !inteira.has(k)), [], `${nome}: ficou o que devia sair`)
    assert.deepEqual([...inteira].filter(([k, v]) => naTela.get(k) !== v).map(([k]) => k), [], `${nome}: desenho velho`)
  }
  for (const [k, v] of emTexto(cena.atualizar(estado, { tudo: true }).delta.poe)) naTela.set(k, v)
  passosDaCidade().forEach((passo, i) => levar(passo(estado), `passo ${i}`))
  for (let k = 0; k < GESTOS; k += 1) {
    const uma = (lista, v) => lista[Math.floor(sorte(7, k, v) * lista.length)]
    const [casa, area, objeto] = [uma(estado.casas, 1), uma(estado.areas, 2), uma(estado.objetos, 3)]
    const gestos = [
      () => pousarCasa(estado, casa.id, casa.x + sorte(7, k, 4) * 30 - 15, casa.y + sorte(7, k, 5) * 30 - 15, casa.giro, true),
      () => mudarArea(estado, area.id, { cor: 'musgo' }), () => mudarArea(estado, area.id, { estilo: ['costeiro', 'moderno', 'imperio'][k % 3] }),
      () => apagar(estado, [{ tipo: 'objeto', id: objeto.id }]), () => mover(estado, [{ tipo: 'area', id: area.id }], 3, 2), () => refazerArea(estado, area.id),
      () => mudarCasa(estado, casa.id, { andares: 4, aberta: k % 2 === 0 }), () => apagar(estado, [{ tipo: 'casa', id: casa.id }]),
    ]
    levar(gestos[k % gestos.length](), `gesto ${k}`)
  }
})
