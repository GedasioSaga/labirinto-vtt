// DADOS 3D, E9 (docs/design/dados-3d/PLANO.md; plano de encaixe tmp/dado-de-teste/plano.md seção 6, D-7): o detector do
// desempate de iniciativa na tela do mestre. Compara o `turnos.d20` de antes com o de agora; só o Ordenar e o Iniciar
// escrevem números novos ali (e escrevem o objeto inteiro de novo), então qualquer número novo quer dizer "rolou agora".
import { describe, expect, it } from 'vitest'
import { d20sNovosDoDesempate } from './desempateEmDados'

describe('d20sNovosDoDesempate', () => {
  it('o Iniciar e o Ordenar que rolam trazem o grupo inteiro; o mesmo objeto, nada', () => {
    expect(d20sNovosDoDesempate({}, { a: 12, b: 7 })).toEqual([
      { cartaId: 'a', d20: 12 },
      { cartaId: 'b', d20: 7 },
    ])
    const mesmo = { a: 12, b: 7 }
    expect(d20sNovosDoDesempate(mesmo, mesmo)).toEqual([])
    // Ordenar de novo: um número repetiu por acaso, mas o grupo rolou inteiro e vai inteiro à mesa.
    expect(d20sNovosDoDesempate({ a: 12, b: 7 }, { a: 12, b: 3 })).toEqual([
      { cartaId: 'a', d20: 12 },
      { cartaId: 'b', d20: 3 },
    ])
  })

  it('a carta que sai, a troca para "manual" e o mesmo número noutro objeto não rolam', () => {
    // A carta extra da rodada sai na virada (`semChaves`): o que ficou já estava na mesa.
    expect(d20sNovosDoDesempate({ a: 12, b: 7 }, { a: 12 })).toEqual([])
    expect(d20sNovosDoDesempate({ a: 12, b: 7 }, {})).toEqual([])
    expect(d20sNovosDoDesempate({ a: 12, b: 7 }, { a: 12, b: 7 })).toEqual([])
  })
})
