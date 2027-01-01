/**
 * A CIDADE NA MÃO (P78): numa cidade de costa pronta, a árvore tirada não volta quando o bairro é refeito, e a árvore, o moinho e a terra
 * se põem, se mexem e se tiram um a um. O mapa de antes nunca muda, e é ele que o Ctrl+Z traz de volta.
 */
import { expect, it } from 'vitest'
import { usaCampoDoFormato84 } from '../../lib/doMapFile/formato84'
import { pieceDistance } from '../../lib/floorSdf'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { pecasPorCimaDaPintura } from '../../lib/pinturaDeCima'
import type { FloorPiece, MapData } from '../../types/map'
import { APARENCIA_PADRAO } from '../caverna/aparencia'
import { cavar } from '../caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../caverna/noMapa'
import { lerBlocoDoQuintal } from '../cidade/blocoDoQuintal'
import { curto, type Ponto } from '../cidade/contas'
import { grupoDaPeca } from '../cidade/doLugar/grupos'
import { semPlantasNoChaoAberto } from '../cidade/doLugar/noCavado'
import { quintalQueSeVe } from '../cidade/doLugar/queSeVe'
import type { GestoPedido } from '../cidade/gestos'
import { terrasDaTela } from '../cidade/mar/ilhas/noMapa'
import { beiraDaTerra, pontoNaTerra, type Terra } from '../cidade/mar/ilhas/terras'
import { cenaDoMapa, comACidade, contaDoGesto, gestoNoMapa } from '../cidade/noMapa'
import { pecasDaPraca } from '../cidade/praca'
import { branca, cidadeErguida, comIlhas, COSTEIRA, GRADE } from '../cidade/mar/mar.testkit'
import { arvoresSoltas, construtorNoMapa, verdesPerto } from './cidadeNaMao.testkit'
import { idDoMoinho, plantasDoLugar } from './pegarDoLugar'

const PINCEL = 6
const cidade = cidadeErguida(branca(COSTEIRA, 2), 7)
const noPincel = (em: Ponto): { readonly como: 'pincel'; readonly linha: readonly Ponto[]; readonly raio: number } => ({ como: 'pincel', linha: [em], raio: PINCEL })
/** As que nasceram ali, estejam tiradas ou não. */
const nasceram = (map: MapData, em: Ponto): number => (map.cidade === undefined ? 0 : verdesPerto({ ...map, cidade: { ...map.cidade, tirado: undefined } }, em, PINCEL - 1).length)
const lido = (map: MapData): MapData => deserializeMap(serializeMap(map))
const noDeHoje = (map: MapData, pedido: GestoPedido): MapData => {
  const gesto = gestoNoMapa(map, pedido)
  if (gesto === null) throw new Error(`sem gesto: ${pedido.tipo}`)
  return comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
}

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
  const sorteado = noDeHoje(refeito, { tipo: 'sortear', bairro: bairro.id, semente: 77 })
  for (const map of [refeito, sorteado]) expect([nasceram(map, em) > 0, verdes(map)]).toEqual([true, 0])

  expect(verdes(mesa.faz({ tipo: 'devolver', onde: noPincel(em), grupos: null }))).toBe(nasceram(refeito, em))
  // A peça da praça levada para onde ele tirou outra aparece: a marca velha não a esconde.
  const daPraca = cidade.cidade?.bairros.find((b) => b.praca !== undefined)
  const praca = daPraca?.praca
  if (daPraca === undefined || praca === undefined) throw new Error('sem praça')
  const coisas = pecasDaPraca(praca, cidade.cidade?.estilo).filter((p) => grupoDaPeca(p) === 'coisas')
  const [sai, entra] = [coisas[0], coisas[coisas.length - 1]]
  const naPraca = (map: MapData): readonly string[] => (map.cidade === undefined ? [] : quintalQueSeVe(map.cidade)).flatMap((b) => lerBlocoDoQuintal(b)).flatMap((p) => (p.tipo === 'objeto' && Math.hypot(p.x - sai.x, p.y - sai.y) < 0.05 ? [p.peca] : []))
  const semPeca = construtorNoMapa(cidade).faz({ tipo: 'arrancar', onde: { como: 'pincel', linha: [[sai.x, sai.y]], raio: 0.1 }, grupos: ['coisas'] })
  const qual = { peca: entra.peca, x: curto(entra.x - praca.x), y: curto(entra.y - praca.y) }
  const trocada = noDeHoje(semPeca, { tipo: 'mexerNaPraca', bairro: daPraca.id, qual, faz: { levar: [curto(sai.x - praca.x), curto(sai.y - praca.y)] } })
  expect([naPraca(cidade), naPraca(semPeca)]).toEqual([[sai.peca], []])
  expect(naPraca(trocada)).toContain(entra.peca)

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

it('o chão da mão só sobe onde há pintura ou caverna embaixo, e as ruas continuam por cima dele', () => {
  const pintar = (map: MapData, [x, y]: Ponto, raio = PINCEL): MapData =>
    ({ ...map, texturas: [{ id: 'tinta', tipo: 'pincel', textura: 'pedra', forca: 1, raio: raio * GRADE, pontos: [{ x: x * GRADE, y: y * GRADE }], sobreOChao: 1 }] })
  const ruasEm = (map: MapData, [x, y]: Ponto): readonly FloorPiece[] => map.floor.filter((p) => p.shape.kind === 'corridor' && pieceDistance(p, x * GRADE, y * GRADE) <= 0)
  const por = (map: MapData, em: Ponto, material: string): MapData => construtorNoMapa(map).faz({ tipo: 'porChao', onde: noPincel(em), material, plantas: false })
  const daMao = (map: MapData): readonly FloorPiece[] => map.floor.filter((p) => p.id.startsWith('chao-'))
  const alturas = (pecas: readonly FloorPiece[]): readonly (number | undefined)[] => pecas.map((p) => p.sobreAPintura)
  const [rua] = cidade.floor.flatMap((p) => (p.shape.kind === 'corridor' && p.material !== undefined ? [p.shape.points[Math.floor(p.shape.points.length / 2)]] : []))
  const naRua: Ponto = [rua.x / GRADE, rua.y / GRADE]
  const [longe] = [...arvoresSoltas(cidade)].sort((a, b) => Math.hypot(b[0] - naRua[0], b[1] - naRua[1]) - Math.hypot(a[0] - naRua[0], a[1] - naRua[1]))

  const comTintaLonge = pintar(cidade, longe)
  const semSubir = por(comTintaLonge, naRua, 'terra')
  // É o que o programa faz em todo passo do mestre: aqui não sobra nada para ele acertar, e a cidade não se relê.
  expect(pecasPorCimaDaPintura(comTintaLonge, semSubir)).toBe(semSubir)
  expect([alturas(daMao(semSubir)), ruasEm(semSubir, naRua).every((p) => p.sobreAPintura === undefined)]).toEqual([[undefined], true])
  const onde = (map: MapData, p: FloorPiece): number => map.floor.indexOf(p)
  expect(ruasEm(semSubir, naRua).every((p) => onde(semSubir, p) > onde(semSubir, daMao(semSubir)[0]))).toBe(true)

  const comTinta = pintar(cidade, naRua, 2)
  const subiu = por(comTinta, naRua, 'terra')
  expect(pecasPorCimaDaPintura(comTinta, subiu)).toBe(subiu)
  expect([alturas(daMao(subiu)), ruasEm(subiu, naRua).map((p) => p.sobreAPintura)]).toEqual([[1], ruasEm(cidade, naRua).map(() => 1)])

  // A tinta que o Chão cobriu não esconde planta nenhuma, e a grama se põe por cima dela e do cavado.
  const escondePlanta = ({ cidade: dela, ...map }: MapData): boolean => dela !== undefined && semPlantasNoChaoAberto(dela.quintal, map, dela).length < dela.quintal.length
  expect([escondePlanta(cidade), escondePlanta(comTintaLonge)]).toEqual([false, true])
  const comGrama = por(comTintaLonge, longe, 'grama')
  expect([daMao(comGrama).map((p) => p.material), alturas(daMao(comGrama)), escondePlanta(comGrama)]).toEqual([['grama'], [1], false])
  const cavada = comOGesto(cidade, 0, cavar(cenaDaCaverna(cidade, 0, { casca: 3, irregular: 0 }), [longe, [longe[0] + 1, longe[1]]], PINCEL), { grao: 3, aparencia: APARENCIA_PADRAO })
  const [gramaNaCaverna, terraNaBeira] = [por(cavada, longe, 'grama'), por(cavada, longe, 'terra')]
  expect([daMao(gramaNaCaverna).map((p) => p.naCaverna), pecasPorCimaDaPintura(cavada, gramaNaCaverna) === gramaNaCaverna]).toEqual([[undefined, true], true])
  expect([daMao(terraNaBeira).map((p) => p.naCaverna), pecasPorCimaDaPintura(cavada, terraNaBeira) === terraNaBeira]).toEqual([[undefined, true], true])
})

it('o moinho novo não repete número, e a ilha que anda leva o que foi tirado nela', () => {
  const mesa = construtorNoMapa(cidade)
  const lugares = (map: MapData): readonly (readonly number[])[] => map.cidade?.moinhos?.lugares ?? []
  const casas = cidade.cidade?.casas ?? []
  const [[a, ax, ay], [b, bx, by]] = lugares(cidade)
  for (const numero of [a, b]) mesa.faz({ tipo: 'apagar', selecao: [{ tabela: 'plantas', id: idDoMoinho(numero) }] })
  mesa.faz({ tipo: 'porPeca', qual: 'moinho', em: [ax, ay] })
  mesa.faz({ tipo: 'mudarCasa', id: casas[0][0], partes: { telhado: { cor: '#123456' } } })
  const dois = mesa.faz({ tipo: 'porPeca', qual: 'moinho', em: [bx, by] })
  expect(new Set(lugares(dois).map(([n]) => n)).size).toBe(2)
  expect(dois.cidade?.proximo).toBeGreaterThan(Math.max(...lugares(dois).map(([n]) => n)))
  expect(lugares(lido(dois))).toEqual(lugares(dois))

  const mar = cidadeErguida(comIlhas({ quantas: 5, ligacao: 'algumas' }), 1)
  const terras = terrasDaTela(mar)
  if (terras === null) throw new Error('sem ilhas')
  const naBorda = (terra: Terra, [dx, dy]: Ponto): readonly Ponto[] => beiraDaTerra(terra).map(([x, y]): Ponto => [x + dx, y + dy])
  const LADOS: readonly Ponto[] = [[18, 0], [0, 18], [-18, 0], [0, -18]]
  const [{ terra, passo: [dx, dy] }] = terras.todas.filter((t) => t.ehIlha).flatMap((t) => LADOS.filter((passo) => terras.cabeAli(t, naBorda(t, passo))).map((passo) => ({ terra: t, passo })))
  const em = pontoNaTerra(terras, terra)
  /** As plantas de dentro da ilha, com ela a (x, y) casas de onde nasceu. */
  const verdes = (map: MapData, [x, y]: Ponto): number => verdesPerto(map, [em[0] + x, em[1] + y], Infinity).filter((p) => terras.donoDe(p.x - x, p.y - y) === terra).length
  const pelada = construtorNoMapa(mar).faz({ tipo: 'arrancar', onde: { como: 'forma', contorno: naBorda(terra, [0, 0]) }, grupos: null })
  expect([verdes(mar, [0, 0]) > 0, verdes(pelada, [0, 0])]).toEqual([true, 0])
  const foi: GestoPedido = { tipo: 'moverIlha', em, dx, dy }
  const levada = noDeHoje(pelada, foi)
  expect([verdes(noDeHoje(mar, foi), [dx, dy]) > 0, verdes(levada, [dx, dy])]).toEqual([true, 0])
  // De volta ao lugar de antes, a marca é a mesma: nada ficou no mar por onde ela passou.
  const voltou = noDeHoje(levada, { tipo: 'moverIlha', em: [em[0] + dx, em[1] + dy], dx: -dx, dy: -dy })
  expect(voltou.cidade?.tirado).toEqual(pelada.cidade?.tirado)
  expect(noDeHoje(pelada, { tipo: 'apagarIlha', em }).cidade?.tirado).toBeUndefined()
}, 20_000)
