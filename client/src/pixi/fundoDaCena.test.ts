import { Container, GraphicsContext } from 'pixi.js'
import { expect, it, vi } from 'vitest'
import { criarFundoDaCena, type FundoEscolhido } from './fundoDaCena'

// O ladrilho se desenha num canvas 2d, que o jsdom não tem.
vi.mock('../lib/vista/fundos/ladrilho', () => ({ ladrilhoDoFundo: async () => null, CASAS_DE_ALTURA: 30, CASAS_DE_LARGURA: 40, PONTOS_POR_CASA: 32 }))

/**
 * FUNDO NO LUGAR DO ESCURO: o que ela vê ou lembra não pode mudar com a chave, e quem garante é a ordem do palco. O fundo de
 * baixo do mundo fica onde sempre esteve (com a chave, ele saía dali, e o mar entrava no barco pelo escuro da lembrança); a
 * cópia que entra depois do mundo pinta por trás. No alto, o que o mapa deixa vazio é o piso de baixo: só a cópia, com máscara.
 */
it('a chave só acrescenta a cópia do nunca visto: o fundo de baixo do mundo não sai do lugar', () => {
  const palco = new Container()
  const mundo = new Container()
  mundo.label = 'mundo'
  palco.addChild(mundo)
  const mar: FundoEscolhido = { paisagem: 'marAberto', tamanho: 100, desfoque: 0, escuro: 0, mexe: 100 }
  const fundo = criarFundoDaCena({ palco, mundo, tela: () => ({ width: 800, height: 600 }), conhecido: new GraphicsContext() })
  const ordem = () => palco.children.map((no) => `${no.label}${no.blendMode === 'inherit' ? '' : ` ${no.blendMode}`}${no.mask ? ' com máscara' : ''}`)
  const com = (noEscuro: Parameters<typeof fundo.mostrar>[2]) => {
    fundo.mostrar(mar, { largura: 640, altura: 640, casa: 64 }, noEscuro)
    return ordem()
  }
  expect(com(false)).toEqual(['fundoDaCena', 'mundo'])
  expect(com(true)).toEqual(['fundoDaCena', 'mundo', 'fundoNoNuncaVisto por-tras'])
  expect(com('soNoNuncaVisto')).toEqual(['mundo', 'fundoNoNuncaVisto por-tras com máscara'])
  expect(com(false)).toEqual(['fundoDaCena', 'mundo'])
  fundo.mostrar(null, { largura: 640, altura: 640, casa: 64 })
  expect(ordem()).toEqual(['mundo'])
  fundo.destruir()
})
