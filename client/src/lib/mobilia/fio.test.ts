import { describe, expect, it } from 'vitest'
import type { Prop } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { encaixarNosPostes, encaixaNumPoste, girosDosPostes, comGiros } from './fio'
import { comOsFiosNosPostes } from './fiosComOsPostes'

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

  it('o poste de rede elétrica da rua (28/12/2026) segura o fio igual: a ponta cai na travessa, e o fio vai junto quando ele anda', () => {
    const deRede = [poste('a', 1, 1), poste('b', 6, 1)].map((p) => ({ ...p, mobilia: 'posteDeRede' }))
    const cliques = [{ x: 1.2 * G, y: 0.9 * G }, { x: 5.8 * G, y: 1.1 * G }]
    expect(encaixaNumPoste(cliques[0], deRede, G)).toBe(true)
    const virados = comGiros(deRede, girosDosPostes(cliques, deRede, G))
    const [de, ate] = encaixarNosPostes(cliques, virados, G)
    expect([de, ate]).toEqual([1.13, 6.13].map((x) => ({ x: expect.closeTo(x * G), y: expect.closeTo(G) })))

    const base = { src: '', linkedMapPath: null } as const
    const fio: Prop = { ...base, id: 'fio', mobilia: 'fioEsticado', x: (de.x + ate.x) / 2, y: G, width: ate.x - de.x, height: G, tracado: [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }] }
    const antes = { ...createEmptyMap('m', 'Rua', 20, 20, G), props: [...virados.map((p): Prop => ({ ...base, ...p, mobilia: 'posteDeRede' })), fio] }
    const depois = comOsFiosNosPostes(antes, { ...antes, props: antes.props.map((p) => (p.id === 'b' ? { ...p, x: 9 * G } : p)) })
    const novo = depois.props.find((p) => p.id === 'fio')
    expect((novo?.x ?? 0) + (novo?.width ?? 0) / 2, 'a ponta foi com o poste').toBeGreaterThan(9 * G)

    // O de travessa partida não segura fio: a ponta fica onde foi posta, e o fio não anda com ele.
    const partidos = deRede.map((p) => ({ ...p, mobiliaVersao: 'quebrado' }))
    expect(encaixaNumPoste(cliques[0], partidos, G)).toBe(false)
    expect(encaixarNosPostes(cliques, partidos, G)).toEqual(cliques)
    const quebrado = { ...antes, props: antes.props.map((p) => (p.id === 'b' ? { ...p, mobiliaVersao: 'quebrado' } : p)) }
    const andou = comOsFiosNosPostes(quebrado, { ...quebrado, props: quebrado.props.map((p) => (p.id === 'b' ? { ...p, x: 9 * G } : p)) })
    expect(andou.props.find((p) => p.id === 'fio')).toEqual(fio)
  })
})
