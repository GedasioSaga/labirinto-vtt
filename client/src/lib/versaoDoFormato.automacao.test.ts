/**
 * O FORMATO 6 DO MAPA (a automação dos acionáveis, fatia f, 20/12/2026): a lista do objeto ou do pino e o gás
 * desligado sobem o `versaoDoFormato` do `map.json` para 6. O app de antes (que conhece até o 5) abre esse mapa só
 * para leitura e avisa, em vez de gravar por cima sem a lista. Mapa sem nada disso grava o mesmo número de hoje.
 */
import { describe, expect, it } from 'vitest'
import type { AutomacaoDoAcionavel, MapData, Prop } from '../types/map'
import { buildPin, createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'
import { VERSAO_DO_FORMATO_DO_MAPA } from './versaoDoFormato'

const LISTA: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  soDePerto: true,
  deNovo: 'volta',
  travaS: 2,
  efeitos: [
    { tipo: 'nivel', ligado: true, alvo: 'agua_coletor', valor: 'baixa' },
    { tipo: 'relogio', ligado: true, alvo: 'cron_esgoto', valor: 'somar', segundos: -60, umaVezSo: true },
    { tipo: 'gas', ligado: true, alvo: 'gas_metano', valor: 'desligar', atrasoS: 5 },
  ],
}
const VALVULA: Prop = { id: 'p_valvula', src: '', x: 128, y: 128, width: 64, height: 64, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: LISTA }
const GAS: NonNullable<MapData['gas']> = { casa: 64, colunas: 4, linhas: 4, gases: [{ id: 'gas_metano', cor: '#6fa452', casas: [{ bits: 'AQA=' }] }] }

const base = (): MapData => createEmptyMap('m_esgoto', 'Esgoto', 256, 256, 64)
const formatoGravado = (mapa: MapData): unknown => JSON.parse(serializeMap(mapa)).versaoDoFormato

describe('formato 6: a automação dos acionáveis', () => {
  it('a lista no objeto, a lista no pino e o gás desligado gravam o 6, e voltam iguais', () => {
    // O app conhece o 15 desde a grade, a jaula e o portão que abrem (27/12/2026); a lista sozinha segue gravando o 6.
    expect(VERSAO_DO_FORMATO_DO_MAPA).toBe(15)
    const comLista = { ...base(), props: [VALVULA] }
    const chave = { ...buildPin('pin_chave', { x: 64, y: 64 }, 'alavanca'), automacao: LISTA }
    const comPino = { ...base(), pins: [chave] }
    const comGasDesligado: MapData = { ...base(), gas: { ...GAS, gases: [{ ...GAS.gases[0], desligado: true }] } }
    expect([comLista, comPino, comGasDesligado].map(formatoGravado)).toEqual([6, 6, 6])
    const lido = deserializeMap(serializeMap(comLista))
    expect(lido.props[0]?.automacao, 'a lista volta igual, efeito por efeito').toEqual(LISTA)
    expect(deserializeMap(serializeMap(comPino)).pins[0]?.automacao).toEqual(LISTA)
    expect(deserializeMap(serializeMap(comGasDesligado)).gas?.gases[0]?.desligado).toBe(true)
  })

  it('o mapa sem automação grava o número de hoje: nenhum, 4 com gás ligado, 5 com rastros; e regrava o mesmo texto', () => {
    const vazio = base()
    const comGas = { ...base(), gas: GAS }
    const comRastros: MapData = { ...base(), gas: GAS, rastros: { ligado: true, duracaoMin: 45, pegadas: true, sangue: { ligado: false, limiarDaVida: 40 }, arrasto: true, molhada: true, casasMolhadas: 6, quem: 'todos' } }
    expect([vazio, comGas, comRastros].map(formatoGravado)).toEqual([undefined, 4, 5])
    for (const mapa of [vazio, comGas, comRastros]) {
      const texto = serializeMap(mapa)
      expect(texto).not.toContain('automacao')
      expect(texto).not.toContain('desligado')
      expect(serializeMap(deserializeMap(texto)), 'ler e gravar de novo dá o mesmo texto, byte a byte').toBe(texto)
    }
  })
})
