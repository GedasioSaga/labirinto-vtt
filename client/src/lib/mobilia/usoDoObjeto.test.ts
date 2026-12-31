/**
 * A TABELA DE USO (Cidade viva, C1): os 28 tipos numerados da parte 1, cada um com o papel, os lugares e uma frente
 * de lados sem repetição. A lista abaixo é a da `PARTE-1-PREDIO-E-ASSENTO.md`, na mesma ordem.
 */
import { describe, expect, it } from 'vitest'
import type { TipoMobilia } from './tipos'
import { LADOS_DO_OBJETO, USO_DO_OBJETO, usoDoObjeto, type PapelDoUso } from './usoDoObjeto'

const DA_PARTE_1: ReadonlyArray<readonly [TipoMobilia, PapelDoUso, number | undefined]> = [
  ['cadeira', 'assento', 1],
  ['cadeiraDeEspaldarAlto', 'assento', 1],
  ['cadeiraRemendada', 'assento', 1],
  ['cadeiraDePlastico', 'assento', 1],
  ['cadeiraGiratoria', 'assento', 1],
  ['cadeiraDeFerro', 'assento', 1],
  ['cadeiraDeInterrogatorio', 'assento', 1],
  ['banqueta', 'assento', 1],
  ['poltrona', 'assento', 1],
  ['tronoReal', 'assento', 1],
  ['sofa', 'assento', 2],
  ['bancoCorrido', 'assento', 3],
  ['bancoDePraca', 'assento', 2],
  ['bancoDeTronco', 'assento', 2],
  ['bancoDePedra', 'assento', 2],
  ['bancosDeCapela', 'assento', 3],
  ['mesa', 'mesa', undefined],
  ['mesaQuadrada', 'mesa', undefined],
  ['mesaRedonda', 'mesa', undefined],
  ['mesaDeCaixote', 'mesa', undefined],
  ['mesaDeFerro', 'mesa', undefined],
  ['mesaDePatio', 'mesa', 4],
  ['mesaDeJogo', 'mesa', 2],
  ['mesaDeBanquete', 'mesa', undefined],
  ['mesaDoCarcereiro', 'mesa', undefined],
  ['mesinhaDeCela', 'mesa', 1],
  ['balcao', 'balcao', undefined],
  ['balcaoDeTaverna', 'balcao', 3],
]

/** Os que entraram depois da parte 1: os móveis de imagem da taverna, lote 1, e das 8 salas (20/12/2026). */
const DEPOIS_DA_PARTE_1: ReadonlyArray<readonly [TipoMobilia, PapelDoUso, number | undefined]> = [
  ['bancoDeEncosto', 'assento', 2],
  ['mesaRedondaDeSeis', 'mesa', 6],
  // Os móveis de imagem das 8 salas (20/12/2026, a curadoria de `scripts/importar-moveis-de-imagem.curadoria.cjs`).
  ['bancoDeEncostoAltoV2', 'assento', 2], ['reservadoMedieval', 'mesa', 4],
  ['cadeiraDeBalanco', 'assento', 1], ['mesaComTapete', 'mesa', undefined], ['mesaDeCentro', 'mesa', undefined],
  ['dosselDoSenhor', 'assento', 1], ['sofaDeCanto', 'assento', 1],
  ['penteadeiraComBanquinho', 'mesa', 1], ['ilhaDeCozinha', 'mesa', 2],
  ['bancoDeSauna', 'assento', 2], ['bancoDeSaunaComBetula', 'assento', 2],
  ['balcaoVitrine', 'balcao', undefined], ['balcaoVitrineB', 'balcao', undefined], ['balcaoDeSoda', 'balcao', undefined],
  ['banquetaDeSoda', 'assento', 1], ['banquetaDeSodaMadeira', 'assento', 1],
  ['barrilMesa', 'mesa', undefined], ['cadeiraDeBarril', 'assento', 1],
  ['escrivaninhaAlta', 'mesa', 1],
  // A mesa de comunicações da Marinha (25/12/2026) vem com a cadeira do operador desenhada na frente.
  ['mesaDeComunicacoes', 'mesa', 1],
  // O Cassino (26/12/2026): os lugares são os dos jogadores; o crupiê fica de fora.
  ['mesaDoCantador', 'mesa', 1], ['mesaDePoquer', 'mesa', 9], ['mesaDeVinteEUm', 'mesa', 7], ['mesaDeRoleta', 'mesa', 6], ['mesaDeDados', 'mesa', 8], ['mesaDeBacara', 'mesa', 9],
  ['balcaoDeFichas', 'balcao', 3], ['cadeiraDoCrupie', 'assento', 1], ['banquetaAlta', 'assento', 1],
  // A delegacia (28/12/2026).
  ['bancoDeEspera', 'assento', 3], ['mesaDeInterrogatorio', 'mesa', undefined], ['balcaoDeAtendimento', 'balcao', undefined],
  // A loja e a lanchonete (28/12/2026).
  ['balcaoComCaixa', 'balcao', undefined], ['mesaDeLanchonete', 'mesa', 4],
  // A casa de hoje e o hospital (28/12/2026).
  ['sofaModerno', 'assento', 3], ['poltronaReclinavel', 'assento', 1], ['cadeiraDeRodas', 'assento', 1], ['mesaDeCentroDeVidro', 'mesa', undefined],
  // A sala de rádio (29/12/2026).
  ['bancadaDeRadio', 'mesa', undefined], ['consoleDeControle', 'mesa', undefined], ['mesaDeComando', 'mesa', undefined], ['bancadaDeInventor', 'mesa', undefined],
  // Os pontos turísticos (30/12/2026).
  ['bilheteria', 'balcao', undefined], ['poltronasDeTeatro', 'assento', 3],
  // A Marinha (31/12/2026).
  ['bancadaDeRancho', 'mesa', 8],
  // A 2ª parte deles (31/12/2026).
  ['quiosqueDePalha', 'balcao', undefined], ['barracaDaFeira', 'balcao', undefined],
]

describe('a tabela de uso (C1)', () => {
  it('tem exatamente os 28 tipos da parte 1 e os que vieram depois, com o papel e os lugares da lista e uma frente de lados válidos', () => {
    expect(DA_PARTE_1).toHaveLength(28)
    const todos = [...DA_PARTE_1, ...DEPOIS_DA_PARTE_1]
    expect(Object.keys(USO_DO_OBJETO).sort()).toEqual(todos.map(([tipo]) => tipo).sort())
    for (const [tipo, papel, lugares] of todos) {
      const uso = usoDoObjeto(tipo)
      expect(uso?.papel, tipo).toBe(papel)
      expect(uso?.lugares, tipo).toBe(lugares)
      const frente = uso?.frente ?? []
      expect(frente.length, tipo).toBeGreaterThan(0)
      expect(new Set(frente).size, tipo).toBe(frente.length)
      for (const lado of frente) expect(LADOS_DO_OBJETO, tipo).toContain(lado)
    }
    // Fora da tabela não senta nem apoia: a cama, o caixote, e as mesas em que se trabalha (a do computador e a de escritório).
    expect(usoDoObjeto('catre')).toBeUndefined()
    expect(usoDoObjeto('caixa')).toBeUndefined()
    expect(usoDoObjeto('mesaComComputador')).toBeUndefined()
    expect(usoDoObjeto('mesaDeEscritorio')).toBeUndefined()
  })
})
