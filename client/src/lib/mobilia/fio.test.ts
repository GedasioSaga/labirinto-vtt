import { describe, expect, it } from 'vitest'
import { encaixarNosPostes, girosDosPostes, comGiros } from './fio'

/** O FIO ESTICADO E OS POSTES (25/12/2026): o clique perto basta; a travessa cruza o fio e a ponta cai nela. */
const G = 64
const poste = (id: string, x: number, y: number, extra: { rotation?: number; locked?: boolean } = {}) => ({ id, mobilia: 'posteDeFio', x: x * G, y: y * G, width: G, height: G, ...extra })

describe('o fio esticado e os postes', () => {
  it('vira o poste reto para o fio, respeita o girado e o travado, e a ponta cai na travessa de cada um', () => {
    const objetos = [poste('reto', 1, 1), poste('canto', 6, 1), poste('girado', 6, 6, { rotation: 30 }), poste('travado', 11, 6, { locked: true }), { ...poste('mesa', 1, 1), mobilia: 'mesa' }]
    const cliques = [{ x: 1.3 * G, y: 0.8 * G }, { x: 5.8 * G, y: 1.2 * G }, { x: 6.1 * G, y: 5.7 * G }, { x: 11 * G, y: 6.2 * G }, { x: 15 * G, y: 9 * G }]
    const giros = girosDosPostes(cliques, objetos, G)
    // Na reta a travessa cruza o fio (90); no canto de 90 graus, pelo meio do ângulo (45, sem ficar de cabeça para baixo).
    expect([...giros]).toEqual([['reto', 90], ['canto', 315]])
    const pontas = encaixarNosPostes(cliques, comGiros(objetos, giros), G)
    pontas.slice(0, 4).forEach((ponta, i) => expect(Math.hypot(ponta.x - objetos[i].x, ponta.y - objetos[i].y)).toBeCloseTo(0.13 * G))
    expect(pontas[0]).toEqual({ x: expect.closeTo((1 + 0.13) * G), y: expect.closeTo(G) })
    // Longe de todo poste, o canto fica onde foi clicado.
    expect(pontas[4]).toBe(cliques[4])
  })

  it('o clique na beira ou no canto do poste também encaixa, do lado que for', () => {
    const objetos = [poste('a', 1, 1, { rotation: 90 }), poste('b', 6, 1, { rotation: 90 })]
    const cliques = [{ x: 0.5 * G, y: 1.5 * G }, { x: 5.6 * G, y: 1.4 * G }]
    expect(encaixarNosPostes(cliques, objetos, G)).toEqual([1.13, 6.13].map((x) => ({ x: expect.closeTo(x * G), y: expect.closeTo(G) })))
  })
})
