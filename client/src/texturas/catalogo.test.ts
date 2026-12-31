/**
 * O AGRUPAMENTO POR FORMA da biblioteca: texturas que são formas de uma mesma
 * (as Lajotas Clara e Escura) viram UM cartão no painel; as outras ficam
 * sozinhas, na ordem da lista.
 */
import { describe, expect, it } from 'vitest'
import { agruparPorForma, listarTexturas, type TexturaDoCatalogo } from './catalogo'

function textura(id: string, forma?: { grupo: string; nome: string }): TexturaDoCatalogo {
  return { id, nome: id.toUpperCase(), escala: 32, cor: () => 0, origem: 'embutida', ...(forma ? { forma } : {}) }
}

describe('agruparPorForma', () => {
  it('a biblioteca embutida: as Lajotas viram cartão de três formas, o Campo de seis, o Chão de metal de quatro, a Base militar de cinco, os Pisos de madeira de sete, os de cerâmica de sete, os de pedra de doze, o resto fica de uma', () => {
    const grupos = agruparPorForma(listarTexturas())
    const lajotas = grupos.find((g) => g.grupo === 'lajotas')
    expect(lajotas?.nome).toBe('Lajotas de pedra')
    expect(lajotas?.formas.map((t) => t.id)).toEqual(['lajotas', 'lajotas-escuras', 'piso-de-masmorra'])
    const campo = grupos.find((g) => g.grupo === 'grama')
    expect(campo?.nome).toBe('Campo')
    expect(campo?.formas.map((t) => t.id)).toEqual(['grama', 'grama-amarela', 'grama-morta', 'grama-escura', 'grama-calma', 'grama-seca'])
    const metal = grupos.find((g) => g.grupo === 'chao-de-metal')
    expect(metal?.nome).toBe('Chão de metal')
    expect(metal?.formas.map((t) => t.forma?.nome)).toEqual(['Placas', 'Chapa xadrez', 'Grade', 'Painéis de nave'])
    // Os três cartões de 14/11/2026 ("texturas novas de madeira, pedra, base militar").
    const madeira = grupos.find((g) => g.grupo === 'pisos-de-madeira')
    expect(madeira?.nome).toBe('Pisos de madeira')
    expect(madeira?.formas.map((t) => t.forma?.nome)).toEqual(['Assoalho claro', 'Tábua envernizada', 'Taco em espinha', 'Parquê em cesta', 'Madeira velha', 'Troncos', 'Tábuas com frestas'])
    const pedra = grupos.find((g) => g.grupo === 'pisos-de-pedra')
    expect(pedra?.nome).toBe('Pisos de pedra')
    // As Pedras com lama (15/11/2026) entraram no fim do cartão; o Mármore negro e a Moldura entalhada (lote das referências) depois delas.
    // E as duas do Mármore com faixa (29/12/2026), deitada e em pé.
    expect(pedra?.formas.map((t) => t.forma?.nome)).toEqual(['Paralelepípedo', 'Mármore', 'Pedra com musgo', 'Laje de templo', 'Rocha de caverna', 'Basalto em colunas', 'Pedras com lama', 'Mármore negro', 'Moldura entalhada', 'Mármore com faixa', 'Mármore com faixa (em pé)', 'Ladrilho azulado'])
    const militar = grupos.find((g) => g.grupo === 'base-militar')
    expect(militar?.nome).toBe('Base militar')
    expect(militar?.formas.map((t) => t.forma?.nome)).toEqual(['Concreto', 'Asfalto com faixa', 'Lona camuflada', 'Piso de borracha', 'Chapa de pouso'])
    // Os Pisos de cerâmica (lote das referências, 15/11/2026): sete formas, o Azulejo verde é a padrão.
    const ceramica = grupos.find((g) => g.grupo === 'pisos-de-ceramica')
    expect(ceramica?.nome).toBe('Pisos de cerâmica')
    expect(ceramica?.formas.map((t) => t.forma?.nome)).toEqual(['Azulejo verde', 'Azulejo branco', 'Losangos bege', 'Losangos amarelos', 'Escamas cinza', 'Estrelinhas', 'Bolinhas pretas'])
    // O Tabuleiro (onda 1 da arte) e a Rua e calçada (onda 2, 28/11/2026) são o oitavo e o nono cartão de várias formas.
    // A Neve (onda 3, L08: Fofa, Pisada e Gelo de lago) é o décimo.
    // O Esgoto (08/12/2026) é o décimo primeiro: as Lajotas (a padrão), a Galeria redonda e o Tijolo de esgoto de antes,
    // no lugar do cartão do Tijolo (o id dele não mudou).
    const esgoto = grupos.find((g) => g.grupo === 'esgoto')
    expect(esgoto?.nome).toBe('Esgoto')
    expect(esgoto?.formas.map((t) => [t.id, t.forma?.nome])).toEqual([
      ['lajotas-do-esgoto', 'Lajotas'],
      ['galeria-redonda', 'Galeria redonda'],
      ['tijolo-de-esgoto', 'Tijolo'],
    ])
    // A Chapa de ferro (14/12/2026) é o décimo segundo: a Remendada (a padrão), o Aço azulado e a Curva cor de vinho.
    const chapa = grupos.find((g) => g.grupo === 'chapa-de-ferro')
    expect(chapa?.nome).toBe('Chapa de ferro')
    expect(chapa?.formas.map((t) => [t.id, t.forma?.nome])).toEqual([
      ['chapa-enferrujada', 'Remendada'],
      ['chapa-azulada', 'Aço azulado'],
      ['chapa-vinho', 'Curva cor de vinho'],
    ])
    // A arte nova (22/12/2026, item 16): dezenove cartões de várias formas, cada um depois do parente de antes.
    const daArteNova = ['areia-com-ondas', 'grama-de-laminas', 'grama-com-folhagem', 'capim-de-outono', 'grama-gasta', 'folhico-da-mata', 'terra-batida', 'assoalho-empenado', 'laje-gasta',
      'laje-de-quina-clara', 'lajeado-miudo', 'blocos-misturados', 'caverna-lisa', 'caverna-de-lascas', 'neve-de-cacos', 'neve-com-cisco', 'neve-rala', 'pedra-vulcanica', 'claro-de-sol']
    expect(grupos.filter((g) => daArteNova.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([
      ['Areia com ondinhas', 5], ['Grama de lâminas', 5], ['Grama e folhas', 4], ['Capim de outono', 3], ['Grama gasta', 4], ['Folhiço da mata', 4], ['Terra batida', 5],
      ['Assoalho torto', 5], ['Laje gasta', 5], ['Laje de uma casa', 5], ['Lajeado miúdo', 4], ['Blocos misturados', 4], ['Caverna lisa', 5], ['Caverna de lascas', 5],
      ['Neve em cacos', 4], ['Neve com cisco', 3], ['Neve rala', 3], ['Pedra vulcânica', 4], ['Claro de sol', 3],
    ])
    // O subsolo (29/12/2026): três cartões de duas formas.
    const doSubsolo = ['caverna-com-cristais', 'caverna-umida', 'tunel-com-rodas']
    expect(grupos.filter((g) => doSubsolo.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Caverna com cristais', 2], ['Caverna úmida', 2], ['Túnel com marca de roda', 2]])
    // A casa de máquinas (29/12/2026): quatro.
    const daCasaDeMaquinas = ['ferro-rebitado', 'grade-sobre-o-vao', 'piso-de-latao', 'madeira-com-friso']
    expect(grupos.filter((g) => daCasaDeMaquinas.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Ferro rebitado', 2], ['Grade sobre o vão', 2], ['Piso de latão', 2], ['Madeira com friso de latão', 2]])
    // As bases no céu (30/12/2026): três.
    const doCeu = ['pedra-do-ceu', 'mosaico-do-ceu', 'grade-sobre-a-nuvem']
    expect(grupos.filter((g) => doCeu.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Pedra do céu', 2], ['Mosaico do céu', 2], ['Grade sobre a nuvem', 2]])
    // A base de transmissão (30/12/2026): um, com a laje lisa e as seis faixas.
    const daBase = ['laje-de-base']
    expect(grupos.filter((g) => daBase.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Laje de base', 7]])
    // O vulcão (30/12/2026): três, no fim.
    const doVulcao = ['crosta-com-brasa', 'cinza-funda', 'obsidiana']
    expect(grupos.filter((g) => doVulcao.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Crosta rachada com brasa', 2], ['Cinza funda', 2], ['Obsidiana', 2]])
    // O dieselpunk (31/12/2026): seis.
    const doDieselpunk = ['concreto-com-trilho', 'chapa-xadrez', 'grelha-sobre-vapor', 'ladrilho-de-fabrica', 'asfalto-com-oleo', 'patio-de-carvao']
    expect(grupos.filter((g) => doDieselpunk.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Concreto com trilho', 2], ['Chapa xadrez', 2], ['Grelha sobre vapor', 2], ['Ladrilho de fábrica', 2], ['Asfalto com óleo', 2], ['Pátio de carvão', 2]])
    // A Marinha (31/12/2026): quatro, no fim.
    const daMarinha = ['conves-de-navio', 'chapa-antiderrapante', 'patio-rosa-dos-ventos', 'concreto-do-cais']
    expect(grupos.filter((g) => daMarinha.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Convés de navio', 2], ['Chapa antiderrapante', 2], ['Pátio com rosa dos ventos', 2], ['Concreto do cais', 2]])
    // O frostpunk (31/12/2026): seis, no fim. A Neve derretida é cartão de uma forma.
    const doFrostpunk = ['neve-de-rua', 'gelo-rachado', 'passarela-com-neve', 'chapa-aquecida', 'grelha-com-gelo', 'terra-congelada']
    expect(grupos.filter((g) => doFrostpunk.includes(g.grupo)).map((g) => [g.nome, g.formas.length])).toEqual([['Neve pisada de rua', 2], ['Gelo rachado', 2], ['Passarela com neve', 2], ['Chapa aquecida', 2], ['Grelha com gelo', 2], ['Terra congelada', 2]])
    expect(grupos.filter((g) => g.formas.length > 1)).toHaveLength(12 + daArteNova.length + doSubsolo.length + daCasaDeMaquinas.length + doCeu.length + daBase.length + doVulcao.length + doDieselpunk.length + daMarinha.length + doFrostpunk.length)
    // O Cascalho (CHÃO E CAMINHO, 12/11/2026) é cartão de uma forma, depois da Terra; os três de 14/11/2026 no fim;
    // depois deles, os do lote das referências: os Pisos de cerâmica, o Linóleo verde e a Rua de tijolos.
    // A primeira forma é a que o cartão escolhe na primeira vez: em Grama e folhas é a Miúda, a que o conselho da arte aprovou.
    expect(grupos.map((g) => g.formas[0].id)).toEqual(['areia', 'duna', 'areia-com-ondas',
      // As duas areias em volta da cidade (31/12/2026).
      'areia-do-deserto', 'areia-de-ferro', 'neve-em-volta', 'mata-em-volta', 'pantano-em-volta', 'terra-seca-em-volta',
      'grama', 'grama-de-laminas', 'grama-com-folhagem-miuda', 'capim-de-outono', 'grama-gasta', 'floresta', 'bosque', 'pinheiros', 'chao-de-floresta', 'folhico-da-mata', 'pantano', 'terra', 'terra-rachada', 'terra-batida', 'cascalho', 'pedra', 'neve', 'conves', 'lajotas', 'calcamento', 'chao-de-metal', 'assoalho-claro', 'assoalho-empenado', 'paralelepipedo', 'laje-gasta', 'laje-de-quina-clara', 'lajeado-miudo', 'blocos-misturados', 'caverna-lisa', 'caverna-de-lascas', 'caverna-com-cristais', 'caverna-umida', 'tunel-com-rodas', 'concreto', 'azulejo-verde', 'linoleo-verde', 'rua-de-tijolos', 'tijolo-de-cela', 'granito-salpicado', 'lajeado-poligonal', 'tabuleiro-marmore', 'chao-de-mina', 'lajotas-do-esgoto', 'calcada-em-leque', 'terra-arada', 'neve-de-cacos', 'neve-com-cisco', 'neve-rala', 'cinzas', 'pedra-vulcanica', 'basalto-com-brasa', 'mosaico-de-engrenagem', 'ferro-rebitado', 'grade-sobre-o-vao', 'piso-de-latao', 'madeira-com-friso', 'pedra-do-ceu', 'mosaico-do-ceu', 'grade-sobre-a-nuvem', 'laje-de-base', 'arenito-em-lajes', 'chapa-enferrujada', 'chao-manchado-de-composto', 'sombra-lisa', 'claro-de-sol',
      // A leva de 15/12/2026, cada uma num cartão próprio.
      'grade-sobre-composto', 'placa-creme', 'faixa-de-perigo', 'mar-de-fumaca', 'mar-de-fumaca-escura',
      // O vulcão (30/12/2026).
      'crosta-com-brasa', 'cinza-funda', 'obsidiana',
      // O dieselpunk (31/12/2026).
      'concreto-com-trilho', 'chapa-xadrez', 'grelha-sobre-vapor', 'ladrilho-de-fabrica', 'asfalto-com-oleo', 'patio-de-carvao',
      // A Marinha (31/12/2026).
      'conves-de-navio', 'chapa-antiderrapante', 'patio-rosa-dos-ventos', 'concreto-do-cais',
      // O frostpunk (31/12/2026).
      'neve-de-rua', 'gelo-rachado', 'passarela-com-neve', 'chapa-aquecida', 'grelha-com-gelo', 'terra-congelada', 'neve-derretida'])
  })

  it('mantém a ordem da lista: o grupo fica onde a sua primeira forma aparece', () => {
    const grupos = agruparPorForma([textura('a'), textura('b1', { grupo: 'b', nome: 'Um' }), textura('c'), textura('b2', { grupo: 'b', nome: 'Dois' })])
    expect(grupos.map((g) => [g.grupo, g.formas.map((t) => t.id)])).toEqual([
      ['a', ['a']],
      ['b', ['b1', 'b2']],
      ['c', ['c']],
    ])
    // O nome do cartão é o da primeira forma.
    expect(grupos[1].nome).toBe('B1')
  })

  it('textura sem forma nunca entra num grupo, mesmo com o id igual ao nome de um', () => {
    const grupos = agruparPorForma([textura('x1', { grupo: 'x', nome: 'Um' }), textura('x')])
    expect(grupos.map((g) => g.formas.map((t) => t.id))).toEqual([['x1'], ['x']])
  })

  it('lista vazia, nenhum grupo', () => {
    expect(agruparPorForma([])).toEqual([])
  })
})
