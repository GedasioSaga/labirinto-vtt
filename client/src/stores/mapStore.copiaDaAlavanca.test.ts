/**
 * A CÓPIA DA ALAVANCA (22/12/2026, bug 17): o objeto e o pino que acionam guardam na lista que já foram puxados. A cópia
 * nascia puxada e usada, e o toque do jogador nela não fazia nada. A recortada é a mesma alavanca: continua como estava.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import { createEmptyMap } from '../lib/mapFactory'
import { EMPTY_SELECTION } from '../lib/selectionModel'
import { planoDoToque } from '../regras/automacao/plano'
import type { AutomacaoDoAcionavel, Pin, Prop } from '../types/map'

const s = () => useMapStore.getState()

const PUXADA: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  soDePerto: true,
  deNovo: 'volta',
  travaS: 2,
  puxada: true,
  efeitos: [{ tipo: 'porta', valor: 'abrir', alvo: 'porta', ligado: true, umaVezSo: true, usado: true, antes: 'fechada' }],
}
const NUNCA_PUXADA: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ tipo: 'porta', valor: 'abrir', alvo: 'porta', ligado: true, umaVezSo: true }] }
const RODA: Prop = { id: 'roda', src: '', x: 200, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: PUXADA }
const ALAVANCA: Pin = { id: 'alavanca', kind: 'alavanca', x: 400, y: 200, description: '', image: null, automacao: PUXADA }

const daRoda = () => s().map.props.find((p) => p.id !== 'roda')?.automacao
const doPino = () => s().map.pins.find((p) => p.id !== 'alavanca')?.automacao

describe('a cópia da alavanca puxada', () => {
  beforeEach(() => {
    useMapStore.setState({ map: { ...createEmptyMap('m', 'M', 30, 20, 50), props: [RODA], pins: [ALAVANCA] }, past: [], future: [], selection: EMPTY_SELECTION, activeTool: 'select', clipboard: null, pisoAtivo: 0 })
    s().setSelection([{ kind: 'prop', id: 'roda' }, { kind: 'pin', id: 'alavanca' }])
  })

  it('nasce sem ter sido puxada no Ctrl+D e no Alt+arrastar; a recortada e colada continua como estava', () => {
    s().duplicateSelected()
    expect([daRoda(), doPino()]).toEqual([NUNCA_PUXADA, NUNCA_PUXADA])
    const copia = daRoda()
    if (copia === undefined) throw new Error('a cópia perdeu a lista')
    const toque = planoDoToque(copia, { origem: 'jogador', perto: true, agoraMs: 1e9, estados: [], mochila: [] })
    expect(toque).toMatchObject({ passos: [{ efeito: { tipo: 'porta', valor: 'abrir' } }] })
    expect(s().map.props[0]).toEqual(RODA)

    s().undo()
    s().insertClonedEntityLive({ kind: 'prop', entity: { ...RODA, id: 'pelo-alt' } })
    expect(daRoda()).toEqual(NUNCA_PUXADA)

    useMapStore.setState({ map: { ...s().map, props: [RODA] } })
    s().setSelection([{ kind: 'prop', id: 'roda' }])
    s().cutSelected()
    s().pasteClipboardAt({ x: 600, y: 600 })
    expect(daRoda()).toEqual(PUXADA)
  })
})
