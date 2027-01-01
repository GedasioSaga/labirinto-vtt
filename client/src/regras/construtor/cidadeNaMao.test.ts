/**
 * A CIDADE NA MÃO (P78): numa cidade de costa pronta, a árvore tirada não volta quando o bairro é refeito, e a árvore, o moinho e a terra
 * se põem, se mexem e se tiram um a um. O mapa de antes nunca muda, e é ele que o Ctrl+Z traz de volta.
 */
import { expect, it } from 'vitest'
import { usaCampoDoFormato84 } from '../../lib/doMapFile/formato84'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { cenaDoMapa, comACidade, contaDoGesto, gestoNoMapa } from '../cidade/noMapa'
import { branca, cidadeErguida, COSTEIRA } from '../cidade/mar/mar.testkit'
import { arvoresSoltas, construtorNoMapa, verdesPerto } from './cidadeNaMao.testkit'
import { idDoMoinho, plantasDoLugar } from './pegarDoLugar'

const PINCEL = 6
const cidade = cidadeErguida(branca(COSTEIRA, 2), 7)
const noPincel = (em: Ponto): { readonly como: 'pincel'; readonly linha: readonly Ponto[]; readonly raio: number } => ({ como: 'pincel', linha: [em], raio: PINCEL })
/** As que nasceram ali, estejam tiradas ou não. */
const nasceram = (map: MapData, em: Ponto): number => (map.cidade === undefined ? 0 : verdesPerto({ ...map, cidade: { ...map.cidade, tirado: undefined } }, em, PINCEL - 1).length)
const lido = (map: MapData): MapData => deserializeMap(serializeMap(map))

it('o que se tira não volta ao refazer o bairro, e devolver traz o mapa de antes', () => {
  const antes = JSON.stringify(cidade)
  const mesa = construtorNoMapa(cidade)
  const [bairro] = cidade.cidade?.bairros ?? []
  const [bx, by] = bairro.contorno[0]
  const [em] = [...arvoresSoltas(cidade)].sort((a, b) => Math.hypot(a[0] - bx, a[1] - by) - Math.hypot(b[0] - bx, b[1] - by))
  const verdes = (map: MapData): number => verdesPerto(map, em, PINCEL - 1).length
  expect(verdes(cidade)).toBeGreaterThan(0)
  expect(usaCampoDoFormato84(cidade)).toBe(false)

  const tirado = mesa.faz({ tipo: 'arrancar', onde: noPincel(em), grupos: null })
  expect(verdes(tirado)).toBe(0)
  expect(usaCampoDoFormato84(tirado)).toBe(true)
  expect(lido(tirado).cidade).toEqual(tirado.cidade)

  const refeito = mesa.faz({ tipo: 'refazerBairro', id: bairro.id })
  const sorteio = gestoNoMapa(refeito, { tipo: 'sortear', bairro: bairro.id, semente: 77 })
  if (sorteio === null) throw new Error('não sorteou')
  const sorteado = comACidade(refeito, contaDoGesto(cenaDoMapa(refeito), sorteio))
  for (const map of [refeito, sorteado]) expect([nasceram(map, em) > 0, verdes(map)]).toEqual([true, 0])

  expect(verdes(mesa.faz({ tipo: 'devolver', onde: noPincel(em), grupos: null }))).toBe(nasceram(refeito, em))
  const ida = construtorNoMapa(cidade)
  ida.faz({ tipo: 'arrancar', onde: noPincel(em), grupos: null })
  expect(JSON.stringify(ida.faz({ tipo: 'devolver', onde: noPincel(em), grupos: null }))).toBe(antes)
  expect(JSON.stringify(cidade)).toBe(antes)
})

it('a árvore, o moinho e a terra, um por um: pegar, mexer, tirar e abrir de novo igual', () => {
  const antes = JSON.stringify(cidade)
  const mesa = construtorNoMapa(cidade)
  const soltas = arvoresSoltas(cidade)
  const [x, y] = soltas.find((p) => soltas.every((q) => q === p || Math.hypot(p[0] - q[0], p[1] - q[1]) > 3)) ?? soltas[0]
  const aqui = (map: MapData, em: Ponto): number => verdesPerto(map, em, 0.3).length
  const arvore = plantasDoLugar(cidade.cidade).perto([x - 0.1, y - 0.1, x + 0.1, y + 0.1])[0]
  const andou = mesa.faz({ tipo: 'mover', selecao: [{ tabela: 'plantas', id: arvore.id }], dx: 1.25, dy: 0 })
  expect([aqui(andou, [x, y]), aqui(andou, [x + 1.25, y])]).toEqual([0, 1])

  const lugares = (map: MapData): readonly (readonly number[])[] => map.cidade?.moinhos?.lugares ?? []
  const [numero, mx, my] = lugares(cidade)[0]
  const moinho = [{ tabela: 'plantas', id: idDoMoinho(numero) }] as const // as const: 'plantas' é o literal que a seleção pede
  const virado = mesa.faz({ tipo: 'girar', selecao: moinho, meio: [mx, my], giro: 1 })
  expect(plantasDoLugar(virado.cidade).pega(idDoMoinho(numero))?.giro).not.toBe(plantasDoLugar(cidade.cidade).pega(idDoMoinho(numero))?.giro)
  const semEle = mesa.faz({ tipo: 'apagar', selecao: moinho })
  expect(lugares(semEle).map(([n]) => n)).toEqual(lugares(cidade).map(([n]) => n).filter((n) => n !== numero))
  expect(lugares(mesa.faz({ tipo: 'porPeca', qual: 'moinho', em: [mx, my] }))).toHaveLength(lugares(cidade).length)

  const em = soltas.find((p) => Math.hypot(p[0] - x, p[1] - y) > PINCEL * 3 && verdesPerto(cidade, p, PINCEL - 1).length > 2) ?? soltas[1]
  const daMao = (map: MapData): readonly (string | undefined)[] => map.floor.filter((p) => p.id.startsWith('chao-')).map((p) => p.material)
  const comTerra = mesa.faz({ tipo: 'porChao', onde: noPincel(em), material: 'terra', plantas: true })
  expect([daMao(comTerra), verdesPerto(comTerra, em, PINCEL - 1).length]).toEqual([['terra'], 0])
  expect(lido(comTerra).cidade).toEqual(comTerra.cidade)
  expect(lido(comTerra).floor).toEqual(comTerra.floor)
  const semTerra = mesa.faz({ tipo: 'tirarChao', onde: { ...noPincel(em), raio: PINCEL * 2 } })
  expect([daMao(semTerra), verdesPerto(semTerra, em, PINCEL - 1).length]).toEqual([[], verdesPerto(cidade, em, PINCEL - 1).length])
  expect(JSON.stringify(cidade)).toBe(antes)
})
