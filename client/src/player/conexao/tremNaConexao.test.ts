import { describe, expect, it } from 'vitest'
import type { CaraNoFio, VagaoNoFio } from '../../net/protocoloDoTrem'
import { criarTrensNaPagina } from './tremNaConexao'

const cara = (n: number): CaraNoFio => [n, 'fechado', 8, 3, [0, 0, 100, 0], '', '']
const vagao = (n: number, x: number): VagaoNoFio => [n, x, 0, 0, 0, 1, 1]

describe('os quadros do trem na página da jogadora', () => {
  it('a mensagem repetida na mesma hora (um vagão entrou ou saiu da vista) troca o quadro, em vez de parecer um trem que parou', () => {
    const trens = criarTrensNaPagina(() => 2000)
    trens.receber({ type: 'trem.vista', t: 1000, v: [vagao(1, 100)], novos: [cara(1)] })
    trens.receber({ type: 'trem.vista', t: 1200, v: [vagao(1, 200)] })
    trens.receber({ type: 'trem.vista', t: 1200, v: [vagao(1, 200), vagao(2, 1100)], novos: [cara(2)] })
    const [antes, ultimo] = trens.quadros().slice(-2)
    expect(ultimo.t - antes.t).toBe(200)
    expect(ultimo.vagoes.size).toBe(2)
    expect(ultimo.vagoes.get(1)?.x).toBeGreaterThan(antes.vagoes.get(1)?.x ?? Infinity)
  })
})
