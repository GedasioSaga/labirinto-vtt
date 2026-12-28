import { describe, expect, it } from 'vitest'
import { idDoItemDaPeca, novoItemDoCatalogo, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Desafio, MapData } from '../../types/map'
import { camadasPadrao, descricaoDaLamina, idDoItemDaLamina, marcasDas, nomeDaLamina, puzzleDasCamadas } from '../camadas/camadas'
import { combinacaoPadrao } from '../combinacao'
import { idDoItemDaPecaQueFalta, nomeDaPecaQueFalta } from '../deslizantes/deslizantes'
import { PECAS_DESENHADAS, puzzleDoModelo } from '../padroes'
import { idDoItemDaPlaca, nomeDaPlaca, puzzleDoRelevo, visualDoRelevo } from '../relevo/relevo'
import { CATEGORIA_DA_PECA_DE_PUZZLE, type CenaDoRelevo, type FiguraDasCamadas, type IdDaPecaDesenhada, type Puzzle } from '../tipos'
import { cartaoCasa, ehPecaDePuzzle, naOrdem, pecasAPor, pecasQueCasam, placaQueEntra, puzzlesDoAcervo, type EntradaDosPuzzles } from './agrupar'
import { jogosSemUso, pecasCitadas } from './limpar'
import { PECA_APAGADA } from './pecasDoPuzzle'
import { contaDasPecas, ondeAPecaEsta, ondeOPuzzleEsta } from '../../components/acervoDePuzzles/frases'
import { textoDoLugar, type MapaDosPuzzles } from './ondeEsta'

/** O acervo do teste: 88 peças de vários puzzles na mesma pasta, como o de um mestre que montou muita coisa. */
const PASTA = 'pasta_peca_de_puzzle'
const IMAGEM = `midia:${'a'.repeat(64)}.png`
const item = (id: string, nome: string, extra: Partial<ItemDoCatalogo> = {}): ItemDoCatalogo => ({ ...novoItemDoCatalogo(CATEGORIA_DA_PECA_DE_PUZZLE), id, nome, pasta: PASTA, ...extra })
const DESENHADAS: readonly IdDaPecaDesenhada[] = ['med-garca', 'med-sapo', 'med-junco', 'joia-ambar', 'joia-safira', 'bra-lobo', 'bra-lua', 'bra-sol']
const PAINEIS: readonly (readonly [CenaDoRelevo, readonly number[]])[] = [
  ['navio', [0, 3, 4, 6, 7, 9]],
  ['leao', [0, 1, 3, 4, 5, 7, 9, 11]],
  ['dragao', [0, 1, 3, 4, 7, 8, 9, 11]],
  ['solELua', [0, 2, 5, 7, 10, 11]],
  ['serpente', [0, 3, 4, 5, 6, 7]],
  ['cavaleiro', [0, 3, 5, 6, 10, 11]],
]
const MESAS: readonly (readonly [FiguraDasCamadas, number, number])[] = [['farol', 1001, 4], ['rosa', 1002, 3], ['chave', 1003, 5], ['mariposa', 1004, 4], ['farol', 1005, 4], ['rosa', 1006, 5], ['chave', 1007, 3], ['mariposa', 1008, 4], ['farol', 1009, 5]]
const TABULEIROS = [{ figura: 'farol', material: 'madeira', lado: 3 }, { figura: 'rosa', material: 'bronze', lado: 4 }, { figura: 'chave', material: 'madeira', lado: 3 }] as const
const idDaPlaca = (cena: CenaDoRelevo, placa: number) => idDoItemDaPlaca(visualDoRelevo(cena), placa) ?? ''

function pecasDoDono(): ItemDoCatalogo[] {
  return [
    ...DESENHADAS.map((peca) => item(idDoItemDaPeca(peca), PECAS_DESENHADAS[peca].nome)),
    ...PAINEIS.flatMap(([cena, placas]) => placas.map((placa) => item(idDaPlaca(cena, placa), nomeDaPlaca(visualDoRelevo(cena), placa)))),
    ...MESAS.flatMap(([figura, semente, quantas]) => {
      const camadas = { ...camadasPadrao(semente), figura }
      return marcasDas(camadas, quantas).map((marca) => item(idDoItemDaLamina(camadas, quantas, marca), nomeDaLamina(camadas, marca), { descricao: descricaoDaLamina(camadas) }))
    }),
    ...TABULEIROS.map((tabuleiro) => item(idDoItemDaPecaQueFalta({ ...tabuleiro, imagem: null }) ?? '', nomeDaPecaQueFalta(tabuleiro))),
  ]
}

const desafio = (id: string, nome: string, puzzle: Puzzle): Desafio => ({ id, nome, nomeProprio: true, lugar: { tipo: 'ponto', x: 0, y: 0 }, minigame: { jogo: 'puzzle', versao: 1, npc: '', modeloId: null, puzzle: { ...puzzle, nome } } })
const mapa = (nome: string, dados: Partial<MapData>, onde: Partial<MapaDosPuzzles> = {}): MapaDosPuzzles => ({ id: nome, nome, aqui: false, naMesa: false, map: { ...createEmptyMap(nome, nome, 640, 640, 64), ...dados }, ...onde })
const entrada = (extra: Partial<EntradaDosPuzzles> = {}): EntradaDosPuzzles => ({ itens: pecasDoDono(), pastaDasPecas: PASTA, mapas: [], fichas: [], modelos: [], ...extra })

const oDragao = puzzleDoRelevo(visualDoRelevo('dragao'), 4)
const doDragao = oDragao.encaixes.flatMap((encaixe) => (encaixe.jeito === 'peca' && encaixe.itemId !== null ? [encaixe.itemId] : []))

describe('os puzzles do acervo', () => {
  it('junta as 88 peças soltas em puzzles, sem perder nem repetir nenhuma', () => {
    const itens = pecasDoDono()
    expect(itens).toHaveLength(88)
    const aqui = mapa('Farol', { desafios: [desafio('d1', 'A porta do dragão', oDragao), desafio('d2', 'Rodas', { ...oDragao, futuro: combinacaoPadrao('numeros') })] }, { aqui: true, naMesa: true })
    const mesaDoFarol = puzzleDasCamadas(puzzleDoModelo('fonte'), { ...camadasPadrao(1001), figura: 'farol' }, 4)
    const fora = mapa('Gruta', { desafios: [desafio('d3', 'Luz do farol', mesaDoFarol)] })
    const tudo = puzzlesDoAcervo(entrada({ itens, mapas: [fora, aqui, { ...fora, id: 'copia', nome: 'Gruta (2)' }], figuras: new Map([[idDoItemDaLamina({ ...camadasPadrao(1002), figura: 'rosa' }, 3, 'sol').replace(/_sol$/, ''), 'rosa']]) }))

    // O puzzle do mestre com o nome dele; a cópia do mapa não vira outro cartão; o que virou rodas não pede as placas guardadas.
    expect(naOrdem(tudo.montados, 'aqui').map(({ nome, mapas }) => [nome, mapas.map((onde) => onde.nome)])).toEqual([['A porta do dragão', ['Farol']], ['Luz do farol', ['Gruta', 'Gruta (2)']]])
    expect(tudo.semPeca.map(({ nome }) => nome)).toEqual(['Rodas'])
    const dragao = tudo.montados.find(({ nome }) => nome === 'A porta do dragão')
    expect(dragao?.pecas.map(({ itemId }) => itemId)).toEqual(doDragao)
    expect(dragao?.outras).toHaveLength(4)
    // As lâminas sem puzzle: a mesa reconhecida tem cartão próprio; as que ninguém olhou ainda esperam juntas num só.
    expect(tudo.orfaos.map(({ nome, jogos }) => [nome, jogos?.length])).toEqual([['Mesa de luz: Rosa dos ventos, vidro pintado', undefined], ['Mesas de luz', 7]])
    // Os painéis e tabuleiros com peça no acervo vêm antes das artes que ainda não têm nenhuma.
    const comPeca = tudo.prontos.filter(({ recente }) => recente >= 0).map(({ nome }) => nome)
    expect(tudo.prontos.slice(0, comPeca.length).map(({ nome }) => nome)).toEqual(comPeca)
    expect(comPeca).toEqual(expect.arrayContaining(['Navio na tempestade, bronze', 'Leão coroado, bronze', 'Tabuleiro deslizante: Rosa dos ventos, bronze']))

    const cartoes = [...tudo.montados, ...tudo.semPeca, ...tudo.orfaos, ...tudo.prontos.filter(({ id }) => !id.startsWith('pronto-modelo-'))]
    const nosCartoes = cartoes.flatMap(({ pecas, outras }) => [...pecas, ...outras]).filter((peca) => peca.item !== null).map(({ itemId }) => itemId)
    const nosGrupos = tudo.grupos.flatMap(({ pecas }) => pecas.map(({ itemId }) => itemId))
    expect([...nosCartoes, ...nosGrupos].sort()).toEqual(itens.map(({ id }) => id).sort())
    expect(tudo.grupos.filter(({ pecas }) => pecas.length > 0).map(({ nome, pecas }) => [nome, pecas.length])).toEqual([['Brasões', 3], ['Medalhões', 3], ['Joias, olhos e orbes', 2]])
  })

  it('a peça renomeada, com outra categoria, sem imagem, copiada ou apagada não some nem quebra', () => {
    const [primeira, segunda, terceira] = doDragao
    const copia = item('item_copiado', 'Cópia da placa')
    const itens = [...pecasDoDono().flatMap((peca) => {
      if (peca.id === primeira) return [{ ...peca, nome: 'Dente do bicho', categoria: 'Tesouro', pasta: 'pasta_do_mestre', imagem: null }]
      return peca.id === segunda ? [] : [peca]
    }), copia, item('item_comum', 'Lampião', { categoria: 'Luz', pasta: 'pasta_do_mestre' })]
    const bau = { id: 'b', src: '', x: 0, y: 0, width: 64, height: 64, rotation: 0, linkedMapPath: null, mobilia: 'bau', conteudo: { itens: [{ item: { nome: 'Placa', itemId: terceira }, quantidade: 1 }], moedas: 0, armadilha: null } } as MapData['props'][number]
    const aqui = mapa('Farol', { desafios: [desafio('d1', 'A porta do dragão', oDragao)], props: [bau] }, { aqui: true, naMesa: true })
    const tudo = puzzlesDoAcervo(entrada({ itens, mapas: [aqui], fichas: [{ nome: 'Helena', mochila: [{ id: 'v1', nome: 'Dente', itemId: primeira }] }] }))
    const pecas = tudo.montados[0].pecas
    expect(pecas[0]).toMatchObject({ nome: 'Dente do bicho', item: { categoria: 'Tesouro' } })
    expect(pecas.slice(0, 3).map(({ lugares }) => lugares.map((lugar) => textoDoLugar(lugar)))).toEqual([['Na mochila de Helena'], [], ['Dentro do baú, neste mapa']])
    // A apagada fica como falta, com o nome de fábrica; e só ela e a quarta ainda têm de ir para o mapa.
    expect(pecas[1]).toMatchObject({ item: null, nome: nomeDaPlaca(visualDoRelevo('dragao'), Number(segunda.split('_').at(-1))) })
    expect(pecasAPor(tudo.montados[0]).map(({ peca }) => peca.itemId)).toEqual([segunda, doDragao[3]])
    expect(tudo.grupos.find(({ id }) => id === 'suas')?.pecas.map(({ nome }) => nome)).toEqual(['Cópia da placa'])
    expect(ehPecaDePuzzle(itens[itens.length - 1], PASTA)).toBe(false)
    expect(['dragao', 'dente', 'farol', 'xadrez'].map((palavra) => cartaoCasa(tudo.montados[0], [palavra]))).toEqual([true, true, true, false])
    // A busca acha a própria peça pelo nome dela, uma vez só e dizendo de que puzzle é; o nome do puzzle não traz as peças todas dele.
    const cartoes = [...tudo.montados, ...tudo.orfaos, ...tudo.prontos]
    expect(pecasQueCasam(cartoes, ['dente'])).toMatchObject([{ de: 'A porta do dragão', peca: { item: {} } }])
    expect(pecasQueCasam(cartoes, ['porta', 'dragao'])).toEqual([])
  })

  it('a peça feita só para o mapa tem o nome que tem lá e diz onde está, sem contar como apagada', () => {
    const doMapa: Puzzle = { ...oDragao, encaixes: oDragao.encaixes.map((encaixe, i) => (encaixe.jeito === 'peca' && i < 2 ? { ...encaixe, itemId: `eixo-${i}` } : encaixe)) }
    const chao = { id: 'p', src: '', x: 0, y: 0, width: 32, height: 32, rotation: 0, linkedMapPath: null, item: { nome: 'Eixo partido', itemId: 'eixo-0', imagem: IMAGEM } } as MapData['props'][number]
    const tudo = puzzlesDoAcervo(entrada({ mapas: [mapa('Farol', { desafios: [desafio('d1', 'A porta do dragão', doMapa)], props: [chao] }, { aqui: true, naMesa: true })] }))
    const [doChao, perdida] = tudo.montados[0].pecas
    expect(doChao).toMatchObject({ nome: 'Eixo partido', item: null, soNoMapa: true, imagem: IMAGEM })
    expect(ondeAPecaEsta(doChao)).toBe('Só neste mapa: no chão')
    // A outra não está em lugar nenhum: essa, sim, saiu do acervo.
    expect(perdida).toMatchObject({ nome: PECA_APAGADA, soNoMapa: false })
    expect(contaDasPecas(tudo.montados[0])).toBe('4 peças, 1 só no mapa, 1 fora do acervo')
  })

  it('nove jogos da mesma figura são um cartão só, com o que está em uso primeiro', () => {
    const mesas = Array.from({ length: 9 }, (_, i) => ({ camadas: { ...camadasPadrao(2001 + i), figura: 'farol' as const }, quantas: i === 5 ? 4 : 3 }))
    const itens = mesas.flatMap(({ camadas, quantas }) => marcasDas(camadas, quantas).map((marca) => item(idDoItemDaLamina(camadas, quantas, marca), nomeDaLamina(camadas, marca), { descricao: descricaoDaLamina(camadas) })))
    const conjunto = ({ camadas, quantas }: (typeof mesas)[number]) => idDoItemDaLamina(camadas, quantas, 'sol').replace(/_sol$/, '')
    const daMesa = (i: number) => itens.filter(({ id }) => id.startsWith(`${conjunto(mesas[i])}_`)).map(({ id }) => id)
    const gruta = mapa('Gruta', { desafios: [desafio('d3', 'Luz do farol', puzzleDasCamadas(puzzleDoModelo('fonte'), mesas[7].camadas, 3))] })
    const tudo = puzzlesDoAcervo(entrada({ itens, mapas: [gruta], fichas: [{ nome: 'Helena', mochila: [{ id: 'v1', nome: 'Vidro', itemId: daMesa(4)[0] }] }], figuras: new Map(mesas.map((mesa) => [conjunto(mesa), 'farol'])) }))

    expect(tudo.orfaos.map(({ nome }) => nome)).toEqual(['Mesa de luz: Farol na noite'])
    const [farol] = tudo.orfaos
    expect([contaDasPecas(farol), ondeOPuzzleEsta(farol)]).toEqual(['9 jogos de peças', '2 em uso'])
    const jogos = farol.jogos ?? []
    // O que um puzzle usa, depois o que tem peça com alguém, depois os outros na ordem do acervo.
    expect(jogos.map(({ pecas }) => pecas[0].itemId)).toEqual([7, 4, 0, 1, 2, 3, 5, 6, 8].map((i) => jogos.flatMap(({ pecas }) => pecas).find(({ itemId }) => itemId.startsWith(conjunto(mesas[i])))?.itemId))
    expect(jogos[0]).toMatchObject({ tipo: 'montado', nome: 'Luz do farol' })
    expect(new Set(jogos.map(({ jogo }) => jogo)).size).toBe(9)
    expect(jogos[6].jogo).toMatch(/^4 lâminas: /)
    // Achada pela busca, cada lâmina diz de qual jogo é: sem isso, as linhas saem todas iguais.
    const luas = pecasQueCasam(tudo.orfaos, ['lua']).map(({ peca, de }) => `${peca.nome}, ${de}`)
    expect(luas.length).toBeGreaterThan(1)
    expect(new Set(luas).size).toBe(luas.length)
    // O puzzle que o mestre nomeou continua com o cartão dele, e as peças dele não se repetem no da figura.
    expect(tudo.montados.map(({ nome }) => nome)).toEqual(['Luz do farol'])
    expect(farol.pecas).toHaveLength(itens.length - 3)

    // Só sai o jogo inteiro que ninguém cita: nem o de Helena, nem o que outra aventura guarda num arquivo.
    const citadas = pecasCitadas(itens.map(({ id }) => id), [`{"mochila":[{"itemId":"${daMesa(2)[1]}"}]}`, '{"itemId":"item_comum"}'])
    expect([...citadas]).toEqual([daMesa(2)[1]])
    expect(jogosSemUso(farol, citadas).flatMap(({ pecas }) => pecas.map(({ itemId }) => itemId)).sort()).toEqual([0, 1, 3, 5, 6, 8].flatMap(daMesa).sort())
  })

  it('a placa apagada de um painel pronto: diz qual entra no lugar dela', () => {
    const leao = puzzlesDoAcervo(entrada()).prontos.find(({ nome }) => nome === 'Leão coroado, bronze')
    if (leao === undefined) throw new Error('sem o painel do leão')
    const [primeira] = leao.pecas
    const entra = placaQueEntra(leao, primeira.itemId)
    expect(leao.outras.map(({ itemId }) => itemId)).toContain(entra?.itemId)
    const depois = puzzlesDoAcervo(entrada({ itens: pecasDoDono().filter(({ id }) => id !== primeira.itemId) })).prontos.find(({ nome }) => nome === 'Leão coroado, bronze')
    expect(depois?.pecas.map(({ itemId }) => itemId)).toContain(entra?.itemId)
    expect(placaQueEntra(leao, leao.outras[0].itemId)).toBeNull()
  })
})
