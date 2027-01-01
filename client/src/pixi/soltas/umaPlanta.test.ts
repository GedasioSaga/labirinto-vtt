/**
 * MEXER NUMA PLANTA OU PEDRA SÓ, no relevo e na caverna: a que o mestre pega vira dele com o mesmo desenho, as vizinhas não saem do lugar, e mudar a
 * régua ou a forma não a traz de volta. O arquivo grava o 91 só quando alguém mexeu, e volta igual.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { comACara } from '../../regras/caverna/noMapa'
import { mudarForma } from '../../regras/relevo/gestos'
import { cenaDoRelevo, comACaraDoRelevo, comOGestoNoRelevo } from '../../regras/relevo/noMapa'
import { aOutra, casasDoTipo, comoCarimbo, copiarSolta, mexerNaNatural, mexerNoCarimbo, semANatural, type SoltaNatural } from '../../regras/soltas/noMapa'
import type { MapData } from '../../types/map'
import { comMontanha, comSaloes, esperada, naturalEm, plantasDoRelevo, soltosDaCaverna, type Lugar } from './soltas.testkit'

const G = 50
const formato = (map: MapData): unknown => JSON.parse(serializeMap(map)).versaoDoFormato
const longe = (a: { readonly x: number; readonly y: number }, b: { readonly x: number; readonly y: number }): number => Math.hypot(a.x - b.x, a.y - b.y)

it('no relevo, a movida é um carimbo igual a ela, as outras ficam, e nem a régua nem a forma a trazem de volta', () => {
  const montanha = comMontanha({ ...createEmptyMap('m', 'Mapa', 60, 40, G), offFloor: 'free' }, [24, 20])
  const antes = plantasDoRelevo(montanha)
  const copa = antes.find((e) => e.nome.startsWith('copa'))
  const pedra = antes.find((e) => e.nome.startsWith('pedra'))
  if (copa === undefined || pedra === undefined) throw new Error('esperava árvore e pedra na montanha')
  for (const alvo of [copa, pedra]) {
    const s = esperada(montanha, [alvo.x, alvo.y])
    expect([s.x, s.y, s.tam]).toEqual([alvo.x, alvo.y, alvo.tam])
    const { map, id, aviso } = mexerNaNatural(montanha, 0, s, { para: { x: 40 * G, y: 8 * G } }, 'mexida')
    expect([id, aviso, map.carimbos]).toEqual(['mexida', null, [{ ...comoCarimbo(s, 0, 'mexida'), x: 40 * G, y: 8 * G }]])
    expect(plantasDoRelevo(map)).toEqual(antes.filter((e) => e !== alvo))

    const cheia = comACaraDoRelevo(map, 0, { plantas: { arvores: 1, mato: 1, pedras: 1 } })
    const maior = comOGestoNoRelevo(cheia, 0, mudarForma(cenaDoRelevo(cheia, 0), '1', { altura: 5 })).map
    for (const m of [cheia, maior]) expect([plantasDoRelevo(m).filter((e) => longe(e, alvo) < 0.01), m.carimbos]).toEqual([[], map.carimbos])

    // Trocar mantém a escala dela, e a cópia nasce ao lado, sem tirar nada do lugar.
    const outro = mexerNoCarimbo(map, 'mexida', { tipo: aOutra(s.tipo) }).map.carimbos?.[0]
    expect(outro?.tipo).not.toBe(s.tipo)
    expect((outro?.tamanho ?? 0) / casasDoTipo(outro?.tipo ?? '')).toBeCloseTo(G * s.tam)
    const copia = copiarSolta(montanha, 0, s, 'copia')
    expect([copia.map.carimbos?.length, plantasDoRelevo(copia.map)]).toEqual([1, antes])

    expect([formato(montanha) === 91, formato(map)]).toEqual([false, 91])
    const lido = deserializeMap(serializeMap(map))
    expect([lido.carimbos, plantasDoRelevo(lido)]).toEqual([map.carimbos, plantasDoRelevo(map)])
  }
})

it('na caverna, cada planta, cogumelo, pedra e ponta de pedra sai sozinha, e mudar a quantidade não a traz de volta', () => {
  const mina = comSaloes(G, [[12, 9], [46, 9]])
  const antes = soltosDaCaverna(mina)
  const chave = (s: { readonly x: number; readonly y: number }): string => `${s.x} ${s.y}`
  const vistos = new Map<string, SoltaNatural>()
  for (const solto of antes) {
    const s = naturalEm(mina, [solto.x, solto.y])
    if (s !== null && antes.some((a) => chave(a) === chave(s))) vistos.set(chave(s), s)
  }
  const familias = new Set([...vistos.values()].map((s) => s.tipo.split('-').slice(0, 3).join('-').replace(/\d+$/, '')))
  expect(vistos.size).toBeGreaterThan(20)
  expect(familias.size).toBeGreaterThan(4)

  let juntas = 0
  for (const s of vistos.values()) {
    const sem = semANatural(mina, 0, s)
    const ficaram = new Set(soltosDaCaverna(sem).map(chave))
    const sairam = antes.filter((a) => !ficaram.has(chave(a)))
    expect(sairam.map(chave)).toContain(chave(s))
    if (sairam.length > 1) juntas += 1
  }
  // Duas pedras do mesmo monte, no mesmo palmo de chão, dividem a marca: raro.
  expect(juntas / vistos.size).toBeLessThan(0.02)

  const [primeira] = [...vistos.values()].filter((s) => s.tipo.startsWith('solta-c-'))
  const onde: Lugar = [primeira.x, primeira.y]
  const { map } = mexerNaNatural(mina, 0, primeira, { para: { x: 46 * G, y: 9 * G }, vezes: 2 }, 'mexida')
  expect(map.carimbos?.[0]).toMatchObject({ tipo: primeira.tipo, x: 46 * G, y: 9 * G, tamanho: casasDoTipo(primeira.tipo) * primeira.tam * G * 2 })
  for (const plantas of [0.5, 1]) {
    const mudada = comACara(map, 0, { aparencia: { plantas } })
    expect(soltosDaCaverna(mudada).filter((a) => longe(a, primeira) < 0.01)).toEqual([])
    expect(mudada.carimbos).toEqual(map.carimbos)
  }
  expect(naturalEm(map, onde)?.tipo === primeira.tipo && longe(esperada(map, onde), primeira) < 0.01).toBe(false)
  expect([formato(mina) === 91, formato(semANatural(mina, 0, primeira))]).toEqual([false, 91])
  expect(soltosDaCaverna(deserializeMap(serializeMap(map)))).toEqual(soltosDaCaverna(map))
})
