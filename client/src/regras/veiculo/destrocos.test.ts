/**
 * OS DIRIGÍVEIS CAÍDOS (30/12/2026): a versão "Destruído" dos seis que voam. Ela fica no chão e barra a passagem, solta fumaça fraca e pega fogo
 * só se o mestre pedir; as outras versões voltam com tudo o que a peça tinha.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { luzDoObjeto } from '../../lib/luzDoFogo'
import { ROTULO_MOBILIA, TIPOS_MOBILIA } from '../../lib/mobilia'
import { TIPOS_QUE_VOAM } from '../../lib/mobilia/dirigivel'
import { efeitoEmVigor, parteDoEfeito } from '../../lib/mobilia/efeitosDaPeca'
import { acharObjetos } from '../../lib/mobilia/doGrupoDoObjeto/busca'
import { comAparenciaDoMovel } from '../../lib/doMobilia/mudancasDoMovel'
import { useMapStore } from '../../stores/mapStore'
import type { Prop, Token } from '../../types/map'
import { comOsCascos } from './casco'
import { objetoViraVeiculo } from './conversao'
import { temCorpo, type FichaComCorpo } from './corpo'
import { estaNoAr, nivelDe } from './noAr'

const G = 50
const nave = (id: string, mobilia: Prop['mobilia'], mais: Partial<Prop> = {}): Prop => ({ id, src: '', x: 10 * G, y: 10 * G, width: 7 * G, height: 3.5 * G, linkedMapPath: null, mobilia, ...mais })
const comAsPecas = (...props: Prop[]) => ({ ...createEmptyMap('m', 'Clareira', 40, 20, G), props })
const agora = (): Token & FichaComCorpo => {
  const v = useMapStore.getState().map.tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) throw new Error('o objeto não virou veículo')
  return v
}

describe('a versão Destruído dos que voam', () => {
  beforeEach(() => useMapStore.setState({ map: objetoViraVeiculo(comAsPecas(nave('d', 'dirigivelPequeno', { mobiliaCor: '#7a2f2f' })), 'd', 'v'), past: [], future: [] }))

  it('no ar, cai no chão num passo só do Ctrl+Z, não sobe mais e barra quem anda; nova de volta, voa com a cor dela', () => {
    const mapa = () => useMapStore.getState()
    mapa().mudarAlturaDoVeiculo('v', 'alto')
    const passos = mapa().past.length
    mapa().trocarVersaoDoVeiculo('v', 'destruido')
    expect([nivelDe(agora()), estaNoAr(agora()), mapa().past.length]).toEqual(['pousado', false, passos + 1])
    const ana: Token = { id: 'ana', characterId: null, name: 'Ana', x: 2 * G, y: 2 * G, size: 1, image: null }
    expect(comOsCascos([], { ...mapa().map, tokens: [...mapa().map.tokens, ana] }, ana)).toHaveLength(4)
    const caida = mapa().map
    mapa().mudarAlturaDoVeiculo('v', 'baixo')
    expect(mapa().map, 'subir não faz nada, nem gasta um passo').toBe(caida)
    mapa().undo()
    expect([nivelDe(agora()), agora().corpo.objeto.mobiliaVersao]).toEqual(['alto', undefined])

    mapa().trocarVersaoDoVeiculo('v', 'destruido')
    mapa().trocarVersaoDoVeiculo('v', 'gasto')
    mapa().mudarAlturaDoVeiculo('v', 'baixo')
    expect([nivelDe(agora()), agora().corpo.objeto.mobiliaCor]).toEqual(['baixo', '#7a2f2f'])
  })

  it('de fábrica sai fumaça fraca e o fogo está apagado; o fogo aceso ilumina e volta do arquivo, no formato 55', () => {
    for (const tipo of TIPOS_QUE_VOAM) {
      const caida = nave('p', tipo, { mobiliaVersao: 'destruido' })
      const [fumaca, fogo] = [efeitoEmVigor(caida, 'fumaca'), efeitoEmVigor(caida, 'fogo')]
      expect([fumaca?.ligado, fogo?.ligado, luzDoObjeto(caida)], tipo).toEqual([true, false, null])
      expect(parteDoEfeito(caida, 'fumaca'), tipo).toBeLessThan(parteDoEfeito({ ...caida, mobiliaVersao: 'avariado' }, 'fumaca') || 1)
      expect(efeitoEmVigor(caida, 'giro'), tipo).toBeNull()

      const acesa = comAparenciaDoMovel(caida, { efeitos: { fogo: { desligado: false }, fumaca: { valor: 0.8 } } })
      expect(luzDoObjeto(acesa)?.forca, tipo).toBeGreaterThan(0.5)
      const arquivo = serializeMap(comAsPecas(acesa))
      expect(JSON.parse(arquivo).versaoDoFormato, tipo).toBe(55)
      const voltou = deserializeMap(arquivo).props[0]
      expect([efeitoEmVigor(voltou, 'fogo')?.ligado, efeitoEmVigor(voltou, 'fumaca')?.valor], tipo).toEqual([true, 0.8])
      expect(comAparenciaDoMovel(voltou, { efeitos: { fogo: { desligado: true } } }).efeitos?.fogo, 'apagado de novo, nada se grava dele').toBeUndefined()
    }
  })

  it('a busca do catálogo acha os seis pela queda', () => {
    const itens = TIPOS_MOBILIA.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: '' }))
    for (const palavra of ['destroços', 'caído', 'queda', 'destruído']) {
      expect(acharObjetos(itens, palavra).map(({ tipo }) => tipo), palavra).toEqual(expect.arrayContaining([...TIPOS_QUE_VOAM]))
    }
  })
})
