/**
 * O PALPITE LÊ A TABELA DE USO (Cidade viva, C1): assento e mesa servem ao `conversa`, balcão ao `atende`; as
 * barracas, a bancada e a cama seguem nas listas de `moveis.ts`.
 */
import { describe, expect, it } from 'vitest'
import type { Prop } from '../../../types/map'
import type { TipoMobilia } from '../../mobilia/tipos'
import { movelServe } from './moveis'

const movel = (mobilia: TipoMobilia): Prop => ({ id: mobilia, src: '', x: 0, y: 0, width: 50, height: 50, linkedMapPath: null, mobilia })

/** Os 6 assentos e mesas da tabela que não estavam no `SENTA` de antes (o 7º novo é o balcão de taverna). */
const NOVOS_NO_CONVERSA: readonly TipoMobilia[] = ['cadeiraDeInterrogatorio', 'tronoReal', 'bancosDeCapela', 'mesaQuadrada', 'mesaDeBanquete', 'mesinhaDeCela']

describe('para que serve cada móvel (C1)', () => {
  it('os 7 tipos que entraram pela tabela, e os que ficaram nas listas daqui', () => {
    for (const tipo of NOVOS_NO_CONVERSA) {
      expect(movelServe(movel(tipo), 'conversa'), tipo).toBe(true)
    }
    expect(movelServe(movel('balcaoDeTaverna'), 'atende')).toBe(true)
    expect(movelServe(movel('balcao'), 'atende')).toBe(true)
    expect(movelServe(movel('balcao'), 'conversa')).toBe(false)
    expect(movelServe(movel('barraca'), 'atende')).toBe(true)
    expect(movelServe(movel('mesaComComputador'), 'trabalha')).toBe(true)
    expect(movelServe(movel('mesaComComputador'), 'conversa')).toBe(false)
    expect(movelServe(movel('catre'), 'dorme')).toBe(true)
    expect(movelServe({ ...movel('cadeira'), mobilia: undefined }, 'conversa')).toBe(false)
  })
})
