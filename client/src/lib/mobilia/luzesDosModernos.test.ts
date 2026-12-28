import { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { createPropsRenderer, MESA_POSTA_LABEL } from '../../pixi/drawProps'
import { claroDoGiroflex, criarLuzesQueAndam, GIROFLEX_MS } from '../../pixi/luzesQueAndam'
import type { Prop, TipoMobilia } from '../../types/map'
import { comAparenciaDoMovel, mobiliaParaJogador, movelComOutraVersao, propMobiliaFromFile } from '../doMobilia/mudancasDoMovel'
import { pegadaDeFabrica } from '../doMobilia/tamanhoDaVersao'
import { criarMovel } from '../mobilia'
import { ehLuminoso, lampadasDoTipo, versaoAcesa } from './luminosos'
import { LUZES_DOS_MODERNOS } from './luzesDosModernos'
import { versaoEmVigor, versoesDoMovel } from './versoes'

const G = 50
const LINHAS = Object.entries(LUZES_DOS_MODERNOS).flatMap(([tipo, versoes]) => Object.keys(versoes).map((versao) => ({ tipo: tipo as TipoMobilia, versao }))) // as: a chave da tabela é um tipo do catálogo
const peca = (tipo: TipoMobilia, versao: string, id = 'peca'): Prop => {
  const deFabrica = criarMovel(tipo, { x: 0, y: 0 }, G, id)
  return versaoEmVigor(tipo, undefined) === versao ? deFabrica : movelComOutraVersao(deFabrica, versao, G)
}
/** O claro de cada lâmpada de um objeto na tela, no instante. */
function clarosNaTela(prop: Prop, fase: number, tempo: number): number[] {
  const luzes = criarLuzesQueAndam(() => fase)
  const claros = luzes.colocar(prop, tempo, false)?.children[0]?.children.map((lampada) => lampada.alpha) ?? []
  luzes.destruir()
  return claros
}

describe('as luzes das peças modernas (28/12/2026)', () => {
  it('toda linha é uma versão que existe, com a lâmpada em cima da peça; a versão fora da tabela fica apagada', () => {
    expect(LINHAS.length).toBeGreaterThan(20)
    for (const { tipo, versao } of LINHAS) {
      expect(versoesDoMovel(tipo)?.opcoes.map((opcao) => opcao.id), tipo).toContain(versao)
      const { width, height } = pegadaDeFabrica(tipo, versao, 1, 'frente', 'retangular')
      for (const [x, y, raio, jeito] of lampadasDoTipo(tipo, versao)?.pontos ?? []) {
        // Do clarão só o meio fica na peça: ele é a luz que vaza para o chão em volta.
        const sobra = jeito?.clarao === undefined ? raio : 0
        expect(Math.abs(x) + sobra, `${tipo} ${versao} em x`).toBeLessThanOrEqual(width / 2)
        expect(Math.abs(y) + sobra, `${tipo} ${versao} em y`).toBeLessThanOrEqual(height / 2)
      }
    }
    expect([versaoAcesa('televisao', undefined), versaoAcesa('televisao', 'desligada'), versaoAcesa('celularNoChao', undefined), ehLuminoso('carroBatido')]).toEqual([true, false, false, false])
  })

  it('apagar e enfraquecer ficam no mapa e chegam à jogadora; acender de novo devolve a peça de fábrica', () => {
    const viatura = peca('viaturaDePolicia', 'suv')
    expect(mobiliaParaJogador(viatura)).not.toHaveProperty('luminoso')
    const fraca = comAparenciaDoMovel(viatura, { luminoso: { forca: 0.3 } })
    const apagada = comAparenciaDoMovel(fraca, { luminoso: { desligado: true } })
    expect(propMobiliaFromFile(apagada)).toBe(apagada)
    expect(mobiliaParaJogador(apagada).luminoso).toEqual({ forca: 0.3, desligado: true })
    expect([clarosNaTela(viatura, 0, 0).length > 0, clarosNaTela(apagada, 0, 0).length]).toEqual([true, 0])
    expect(comAparenciaDoMovel(apagada, { luminoso: { desligado: false, forca: 0.8 } })).not.toHaveProperty('luminoso')

    // O celular aceso já estava em mapa salvo antes de ter brilho: ele abre como era, e o mestre liga o brilho na ficha.
    for (const versao of ['aceso', 'tocando']) {
      const celular = peca('celularNoChao', versao)
      expect(clarosNaTela(celular, 0, 0), versao).toEqual([])
      const brilhando = comAparenciaDoMovel(celular, { luminoso: { desligado: false } })
      expect(propMobiliaFromFile(brilhando)).toBe(brilhando)
      expect(mobiliaParaJogador(brilhando).luminoso).toEqual({ desligado: false })
      expect(clarosNaTela(brilhando, 0, 0), versao).toHaveLength(1)
      // O celular que uma alavanca apaga e acende guarda a escolha, mesmo com o mapa salvo no meio.
      const apagadoNoDisco = propMobiliaFromFile(movelComOutraVersao(brilhando, 'apagado', G))
      expect(clarosNaTela(movelComOutraVersao(apagadoNoDisco, versao, G), 0, 0), versao).toHaveLength(1)
    }
    expect(clarosNaTela(peca('celularNoChao', 'inteiro'), 0, 0)).toHaveLength(1)
  })

  it('o giroflex bate até uma vez por segundo em cada lâmpada, uma cor na folga da outra, e duas viaturas batem juntas', () => {
    const [vermelha, azul] = [0, 1].map((lampada) => Array.from({ length: 200 }, (_nada, k) => claroDoGiroflex(lampada, k * 50)))
    const picos = vermelha.filter((claro, k) => k > 0 && k < 199 && claro > vermelha[k - 1] && claro >= vermelha[k + 1]).length
    expect(picos).toBeLessThanOrEqual(10)
    expect([claroDoGiroflex(0, 0) > 0.9, claroDoGiroflex(1, 0) < 0.1, claroDoGiroflex(1, GIROFLEX_MS / 2) > 0.9]).toEqual([true, true, true])
    // Nunca as duas no auge: a tela não dá um claro só, inteiro.
    expect(Math.max(...vermelha.map((claro, k) => Math.min(claro, azul[k])))).toBeLessThan(0.5)
    const daqui = clarosNaTela(peca('viaturaDePolicia', 'seda', 'uma'), 0.2, 430)
    expect(daqui).toEqual(clarosNaTela(peca('viaturaDePolicia', 'seda', 'outra'), 0.9, 430))
    expect(new Set(daqui).size).toBeGreaterThan(1)
  })

  // Visto no programa em 28/12/2026: a tela acesa em cima da mesa derrubava o desenho do mapa inteiro.
  it('no editor, a luz do que fica em cima da mesa mora na mesa posta, logo acima da peça, e desce com ela para o chão', () => {
    const container = new Container()
    const renderer = createPropsRenderer()
    const vista = { cameraScale: 1, rendererResolution: 1 }
    const vizinhos = (pai: Container | undefined): string[] => (pai?.children ?? []).map((no) => no.label).filter((nome) => nome === 'mobilia' || nome === 'luzesQueAndam')
    const mesaPosta = (): Container | undefined => container.children.find((no) => no.label === MESA_POSTA_LABEL) as Container | undefined // as: o pai de peças é sempre um Container
    const viatura = { ...criarMovel('viaturaDePolicia', { x: 0, y: 0 }, G, 'v'), emCima: true as const }
    renderer.draw(container, [criarMovel('televisao', { x: 0, y: 0 }, G, 'tv'), viatura], null, vista)
    expect(vizinhos(mesaPosta())).toEqual(['mobilia', 'luzesQueAndam', 'mobilia', 'luzesQueAndam'])
    const { emCima: _emCima, ...noChao } = viatura
    renderer.draw(container, [criarMovel('televisao', { x: 0, y: 0 }, G, 'tv'), noChao], null, vista)
    expect([vizinhos(mesaPosta()), vizinhos(container)]).toEqual([['mobilia', 'luzesQueAndam'], ['mobilia', 'luzesQueAndam']])
  })
})
