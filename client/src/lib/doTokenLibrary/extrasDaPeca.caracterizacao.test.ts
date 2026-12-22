import { describe, expect, it } from 'vitest'
import type { CarriedItem, Light, Token } from '../../types/map'
import { novoPersonagem, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { extrasDaPeca, fichaQueEntra, itensDoIndice, luzesDaPecaNoMapa, mochilaComVagasNovas, resumoDosExtras, type ExtrasDaPeca } from '../tokenLibrary'

/**
 * CARACTERIZAÇÃO dos extras da peça do acervo (Fase 3 da arrumação,
 * 11/12/2026): prende o que a leitura do `acervo.json`, `extrasDaPeca`,
 * `fichaQueEntra`, `luzesDaPecaNoMapa` e `resumoDosExtras` devolvem HOJE,
 * antes de saírem de `tokenLibrary.ts`. Não diz o que é certo: diz o que é igual.
 */

function personagem(): Personagem {
  return {
    ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Aira'),
    id: 'p1',
    dono: 'jogador-1',
    nomeDoJogador: 'Ana',
    historico: [],
    mochila: [{ id: 'v1', nome: 'Corda', quantidade: 1 }],
    moedas: 12,
  }
}

const LUZES: Light[] = [
  { id: 'l1', x: 0, y: 0, radius: 256, color: '#ffaa00', intensity: 1.4, attachedTokenId: 't1', apagada: true, acesaEm: ['noite'], crepita: true },
  { id: 'l2', x: 0, y: 0, radius: 3, color: '#fff', intensity: -1, attachedTokenId: 't1', vistaDeLonge: true },
  { id: 'l3', x: 0, y: 0, radius: 64, color: '#000', intensity: 0.5, attachedTokenId: 'outra' },
]

const TOKEN: Pick<Token, 'id' | 'characterId' | 'mochila' | 'moedas'> = {
  id: 't1',
  characterId: 'p1',
  mochila: [{ id: 'b1', nome: 'Pão', quantidade: 2 }],
  moedas: 3,
}

/** O id sorteado sai da foto: só a forma dele é comparada. */
function semIdSorteado<T extends { id: string }>(lista: readonly T[]): Omit<T, 'id'>[] {
  return lista.map(({ id: _sorteado, ...resto }) => resto)
}

describe('caracterização: extras da peça do acervo', () => {
  it('a leitura do acervo.json com extras bons e tortos', () => {
    const indice = {
      versao: 1,
      itens: [
        {
          id: 'a1',
          nome: 'Goblin',
          tamanho: 1,
          arquivo: 'token_a1.webp',
          ficha: { sistemaId: 'one-piece', personagem: personagem() },
          mochila: [{ id: 'v1', nome: 'Faca', quantidade: 1 }, 'torta'],
          moedas: 7,
          luzes: [
            { alcanceEmCasas: 999, cor: '#ABCDEF', intensidade: 3, apagada: true, vistaDeLonge: 'sim', acesaEm: ['dia', 'nada'], crepita: true },
            { alcanceEmCasas: 0, cor: '#fff', intensidade: 1 },
            { alcanceEmCasas: 2, cor: 'azul', intensidade: 1 },
            { alcanceEmCasas: 2, cor: '#fff', intensidade: Number.NaN },
            'lixo',
          ],
        },
        { id: 'a2', nome: 'Sem nada', tamanho: -2, arquivo: 'token_a2.png', ficha: { sistemaId: '' }, moedas: 'muitas', luzes: 'nenhuma' },
        { id: 'a3', nome: 'Ficha ilegível', tamanho: 2, arquivo: 'token_a3.png', ficha: { sistemaId: 'x', personagem: 5 } },
      ],
    }
    expect(itensDoIndice(JSON.stringify(indice))).toMatchSnapshot()
  })

  it('extrasDaPeca: a ficha dona da mochila, o boneco dono, sem sistema e grade torta', () => {
    const casos = [
      extrasDaPeca(TOKEN, { luzes: LUZES, grade: 64, personagens: [personagem()], mochilaNaFicha: false, sistemaId: 'one-piece' }),
      extrasDaPeca(TOKEN, { luzes: LUZES, grade: 0, personagens: [], mochilaNaFicha: true, sistemaId: undefined }),
      extrasDaPeca({ ...TOKEN, characterId: null }, { luzes: [], grade: Number.NaN, personagens: [personagem()], mochilaNaFicha: true, sistemaId: 'one-piece' }),
      extrasDaPeca(TOKEN, { luzes: [], grade: 32, personagens: [{ ...personagem(), mochila: undefined, moedas: undefined }], mochilaNaFicha: true, sistemaId: 'one-piece' }),
      extrasDaPeca({ id: 't9', characterId: null, mochila: [], moedas: undefined }, { luzes: [], grade: 64, personagens: [], mochilaNaFicha: false, sistemaId: undefined }),
    ]
    expect(casos).toMatchSnapshot()
  })

  it('fichaQueEntra, luzesDaPecaNoMapa, mochilaComVagasNovas e resumoDosExtras', () => {
    const extras: ExtrasDaPeca = extrasDaPeca(TOKEN, { luzes: LUZES, grade: 64, personagens: [personagem()], mochilaNaFicha: false, sistemaId: 'one-piece' })
    const entra = fichaQueEntra(extras, 'one-piece', { mochila: [{ id: 'z', nome: 'Lanterna', quantidade: 1 }], moedas: 4 })
    const mochila: CarriedItem[] = [{ id: 'v1', nome: 'Corda', quantidade: 1 }, { id: 'v2', nome: 'Pão', quantidade: 3 }]
    const vagas = mochilaComVagasNovas(mochila)
    expect({
      fichaQueEntra: entra === null ? null : { ...entra, id: entra.id.length > 0 ? 'sorteado' : '' },
      fichaDeOutroSistema: fichaQueEntra(extras, 'dragon-ball', { mochila: [], moedas: undefined }),
      fichaSemSistema: fichaQueEntra(extras, undefined, { mochila: [], moedas: undefined }),
      fichaSemBolso: fichaQueEntra(extras, 'one-piece', { mochila: [], moedas: undefined }) === null ? null : 'ficha',
      luzesNoMapa: semIdSorteado(luzesDaPecaNoMapa(extras.luzes ?? [], { id: 't1', x: 10, y: 20, piso: 2 }, 32)),
      luzesNoTerreo: semIdSorteado(luzesDaPecaNoMapa(extras.luzes ?? [], { id: 't1', x: 1, y: 2, piso: 0 }, 64)),
      vagas: semIdSorteado(vagas),
      vagasComPrefixo: vagas.every((vaga) => vaga.id.startsWith('item_')),
      resumos: [
        resumoDosExtras(extras),
        resumoDosExtras({}),
        resumoDosExtras({ mochila: [mochila[0]], moedas: 1, luzes: extras.luzes?.slice(0, 1) }),
      ],
    }).toMatchSnapshot()
  })
})

// A FORMA DA LUZ (22/12/2026, item 11): o guarda guardado com a lanterna de facho volta com o facho, não com a tocha redonda.
it('a luz de cone vai para o acervo, passa pelo arquivo e volta ao mapa com a mesma forma', () => {
  const forma = { claro: 40, cone: 90, giro: 180 }
  const mesa = { luzes: [{ id: 'l1', x: 0, y: 0, radius: 256, color: '#ffaa00', intensity: 1, attachedTokenId: 't1', forma }], grade: 64, personagens: [], mochilaNaFicha: false, sistemaId: undefined }
  const peca = { id: 'a1', nome: 'Guarda', tamanho: 1, arquivo: 'token_a1.webp', ...extrasDaPeca(TOKEN, mesa) }
  const [lida] = itensDoIndice(JSON.stringify({ versao: 1, itens: [peca] }))?.itens ?? []
  expect(luzesDaPecaNoMapa(lida?.luzes ?? [], { id: 'novo', x: 10, y: 20 }, 50).map((luz) => luz.forma)).toEqual([forma])
})
