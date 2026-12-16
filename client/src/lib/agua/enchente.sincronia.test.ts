import { describe, expect, it } from 'vitest'
import type { Agua } from '../../types/map'
import { comEnchenteComecada, nivelDaEnchente, nivelNoInstante, origemDaEnchente, raioDaFrente, raioDoRecorte, raioMaximo, subidaDoRecorte } from './enchente'
import { aguaParaJogador } from './recorte'

/**
 * A SALA QUE INUNDA (6a), volta 2 do conselho: no mesmo instante, a água da jogadora é a do mestre. O mesmo nível,
 * contado do mesmo início (o instante que vai no pacote, não a hora em que ele chegou), e a mesma frente (a sala
 * medida pelas casas que ela conhece dá o mesmo raio que a forma do mestre). A sala da jornada:
 * `e2e/task-jornada-inundacao.spec.ts` (de 4 a 10 casas na largura, de 2 a 10 na altura, grade de 50).
 */
const G = 50
const SALA = [
  { x: 4 * G, y: 2 * G },
  { x: 10 * G, y: 2 * G },
  { x: 10 * G, y: 10 * G },
  { x: 4 * G, y: 10 * G },
]
const INICIO = 1_700_000_000_000
const conheceTudo = (): boolean => true
const nada = (): boolean => false

describe('a sala que inunda: a jogadora no mesmo relógio do mestre', () => {
  it('mesmo nível e mesma frente a cada 0,1 s, com o pacote saindo depois do Começar, chegando atrasado e reenviado', () => {
    const enchente = comEnchenteComecada({ sala: 'sala-porao', de: 0, ate: 100, segundos: 10 }, INICIO)
    const agua: Agua = { id: 'e1', tipo: 'lago', pontos: SALA, reto: true, parada: true, cor: '#2f6f9f', enchente }
    const origem = origemDaEnchente(agua)
    const raioDoMestre = raioMaximo(origem, SALA)
    // Dois pacotes: o do Começar (sai 0,3 s depois, chega 1,1 s depois) e um reenvio no meio da subida.
    const pacotes = [
      { saiu: INICIO + 300, chegou: INICIO + 1_100, ate: INICIO + 5_000 },
      { saiu: INICIO + 5_000, chegou: INICIO + 5_400, ate: INICIO + 12_000 },
    ]
    for (const pacote of pacotes) {
      const recebida = aguaParaJogador(agua, G, conheceTudo, nada, undefined, undefined, undefined, pacote.saiu)
      const recorte = recebida?.recorte
      const doRecorte = recorte?.enchente
      if (recorte === undefined || doRecorte?.origem === undefined) throw new Error('a jogadora conhece a sala inteira: a enchente chega com a origem')
      const subida = subidaDoRecorte(doRecorte, pacote.chegou)
      const raioDela = raioDoRecorte(doRecorte.origem, recorte)
      expect(raioDela, 'a sala medida pelas casas dela tem o raio da forma do mestre').toBeCloseTo(raioDoMestre, 0)
      for (let t = pacote.chegou; t <= pacote.ate; t += 100) {
        const doMestre = nivelDaEnchente(enchente, t)
        const dela = nivelNoInstante(subida, t)
        expect(dela, `o nível aos ${((t - INICIO) / 1000).toFixed(1)} s`).toBeCloseTo(doMestre, 6)
        expect(raioDaFrente(dela, raioDela), `a frente aos ${((t - INICIO) / 1000).toFixed(1)} s`).toBeCloseTo(raioDaFrente(doMestre, raioDoMestre), 0)
      }
    }
  })
})
