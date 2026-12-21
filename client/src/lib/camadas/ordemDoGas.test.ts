import { describe, expect, it } from 'vitest'
import type { CamadaId, ModeloDeCamadas } from '../../types/map'
import { FAIXAS_EDITOR, FAIXAS_JOGADOR, ordemDeRender, type EntradaDaOrdem } from './ordem'
import { CAMADAS_PADRAO, MODELO_PADRAO } from './padrao'

/**
 * O GÁS POR CIMA DOS OBJETOS (pedido do dono de 20/12/2026: "os objetos deveriam ficar dentro da névoa e não em
 * cima"). No editor o gás da sala (`hazardsGraphics`) e o gás pintado (`gasPintadoDoMapa`) ficavam abaixo das
 * paredes e dos objetos, e os baús saíam nítidos por cima do gás; na tela do jogador o gás (`hazards`,
 * `gasPintadoContainer`) já cobria os objetos. O editor passa a fazer como o jogador: o gás cobre o desenho do mapa
 * (objetos, paredes, portas, escadas, nomes das salas, luzes) e fica embaixo das fichas, dos pinos, da grade de
 * batalha e das ferramentas de edição.
 */

const GAS_DO_EDITOR = ['hazardsGraphics', 'gasPintadoDoMapa']
const GAS_DO_JOGADOR = ['hazards', 'gasPintadoContainer']

/** Os ids da pilha, de baixo para cima. */
function ids(ordem: readonly EntradaDaOrdem[]): string[] {
  return ordem.map((e) => e.faixa)
}

function modelo(lista: readonly CamadaId[]): ModeloDeCamadas {
  return { ordem: lista.map((id) => ({ id })) }
}

/** As faixas fixas de edição do editor: tudo o que vem depois do Judge (fantasma, seleção, alças, régua, guias). */
function ferramentasDeEdicao(): string[] {
  const judge = FAIXAS_EDITOR.findIndex((f) => f.id === 'judgeContainer')
  return FAIXAS_EDITOR.slice(judge + 1).map((f) => f.id)
}

describe('o gás cobre os objetos', () => {
  it('no editor, com as camadas de fábrica, o gás fica por cima do desenho do mapa e embaixo das fichas, dos pinos, da grade de batalha e das ferramentas', () => {
    const pilha = ids(ordemDeRender(MODELO_PADRAO, FAIXAS_EDITOR))
    const abaixo = ['propsContainer', 'wallsGraphics', 'doorsGraphics', 'stairsGraphics', 'roomNamesContainer', 'lightsContainer']
    const acima = ['tokensContainer', 'pinsContainer', 'gradeDaBatalha', 'telhadosContainer', ...ferramentasDeEdicao()]
    expect(ferramentasDeEdicao()).toContain('handlesGraphics')
    for (const gas of GAS_DO_EDITOR) {
      const onde = pilha.indexOf(gas)
      expect(onde, gas).toBeGreaterThanOrEqual(0)
      for (const faixa of abaixo) expect(onde, `${gas} acima de ${faixa}`).toBeGreaterThan(pilha.indexOf(faixa))
      for (const faixa of acima) expect(onde, `${gas} abaixo de ${faixa}`).toBeLessThan(pilha.indexOf(faixa))
    }
  })

  it('no jogador (já era assim), o gás fica por cima dos objetos, das paredes, das portas e das luzes, sob a névoa', () => {
    const pilha = ids(ordemDeRender(MODELO_PADRAO, FAIXAS_JOGADOR))
    for (const gas of GAS_DO_JOGADOR) {
      const onde = pilha.indexOf(gas)
      for (const faixa of ['props', 'propImages', 'walls', 'doors', 'stairs', 'roomNames', 'lights']) {
        expect(onde, `${gas} acima de ${faixa}`).toBeGreaterThan(pilha.indexOf(faixa))
      }
      expect(onde, `${gas} abaixo da névoa`).toBeLessThan(pilha.indexOf('fogUnknown'))
    }
  })

  it('com as camadas reordenadas, o gás segue Salas: Objetos posta acima de Tokens sai de dentro do gás', () => {
    const lista: CamadaId[] = CAMADAS_PADRAO.filter((c) => c !== 'objetos')
    lista.splice(lista.indexOf('tokens') + 1, 0, 'objetos')
    const pilha = ordemDeRender(modelo(lista), FAIXAS_EDITOR)
    const objetos = pilha.findIndex((e) => e.faixa === 'propsContainer' && e.camadas.includes('objetos'))
    const decoracao = pilha.findIndex((e) => e.faixa === 'propsContainer' && e.camadas.includes('decoracao'))
    for (const gas of GAS_DO_EDITOR) {
      const onde = ids(pilha).indexOf(gas)
      expect(onde, `${gas} abaixo de Objetos movida`).toBeLessThan(objetos)
      expect(onde, `${gas} acima de Decoração, que ficou no lugar`).toBeGreaterThan(decoracao)
    }
  })
})
