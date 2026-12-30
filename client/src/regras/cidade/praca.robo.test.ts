/** A PRAÇA DO BAIRRO (P32): o que o cartão promete está lá em bairro de qualquer tamanho, e ela se lê de longe pelas casas grandes. */
import { expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import type { BairroDoMapa } from '../../types/mapa/cidade'
import { CHAVE_DA_VOLTA_DA_PRACA, CHAVE_DO_MIOLO_DA_PRACA } from './becos'
import { lerBlocoDoQuintal } from './blocoDoQuintal'
import { comBairro, mapaDeCapim, mapaDeUmBairro } from './cidadeGrande.testkit'
import { comprimento } from './contas'
import { ESCOLHAS_PADRAO } from './gestos'
import { MODELO, MODELOS, X, Y } from './modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from './noMapa'

const BAIRROS = 12
/** Da beira da volta até o meio da casa que dá a frente para ela, em casas. */
const NA_FRENTE = 5.5

const tamanho = (modelo: number): number => MODELOS[modelo][0] * MODELOS[modelo][1]
const media = (v: readonly number[]): number => v.reduce((soma, n) => soma + n, 0) / v.length

function conferir(map: MapData, bairro: BairroDoMapa | undefined, quem: string): readonly [emVolta: number, resto: number] {
  const praca = bairro?.praca
  if (praca === undefined) throw new Error(`${quem}: sem praça`)
  const daqui = (x: number, y: number): number => comprimento(x - praca.x, y - praca.y)
  const pecas = (map.cidade?.quintal ?? []).flatMap((b) => lerBlocoDoQuintal(b)).flatMap((p) => (p.tipo === 'objeto' && daqui(p.x, p.y) < praca.raio ? [p] : []))
  const quantas = (nome: string): number => pecas.filter((p) => p.peca.startsWith(nome)).length
  expect([quantas('chafariz'), quantas('banco'), quantas('canteiro') >= 4, quantas('poco')], quem).toEqual([1, 4, true, 0])
  const [feira, daFonte] = [pecas.filter((p) => daqui(p.x, p.y) > praca.raio * 0.5), pecas.filter((p) => p.peca === 'canteiro' && daqui(p.x, p.y) <= praca.raio * 0.5)]
  const colados = feira.filter((p) => daFonte.some((c) => comprimento(p.x - c.x, p.y - c.y) < 2))
  expect([daFonte.length, colados], `${quem}: a feira em cima de um canteiro`).toEqual([4, []])
  // A laje cobre as ruas que se cruzam nela, qualquer que seja o chão delas: a pedra clara é a praça.
  const lajes = new Set(bairro?.ruasDele.flatMap(([id, chave]) => (chave === CHAVE_DA_VOLTA_DA_PRACA || chave === CHAVE_DO_MIOLO_DA_PRACA ? [id] : [])))
  const ruas = map.floor.flatMap((p) => (p.shape.kind === 'corridor' ? [lajes.has(p.id)] : []))
  expect([lajes.size, ruas.slice(-lajes.size)], `${quem}: a laje por cima das ruas`).toEqual([2, [true, true]])
  const casas = (map.cidade?.casas ?? []).map((c) => ({ longe: daqui(c[X], c[Y]), area: tamanho(c[MODELO]) }))
  expect(casas.filter((c) => c.longe < praca.raio), `${quem}: casa na praça`).toEqual([])
  const perto = (c: { readonly longe: number }): boolean => c.longe < praca.raio + NA_FRENTE
  return [media(casas.filter(perto).map((c) => c.area)), media(casas.filter((c) => !perto(c)).map((c) => c.area))]
}

it('o bairro que nasce com praça conta as casas que ficaram, as mesmas do cartão', () => {
  const vazio = cenaDoMapa(mapaDeCapim(64))
  const feito = contaDoGesto(vazio, { tipo: 'contornar', contorno: [[8, 10], [54, 9], [55, 50], [9, 51]], semente: 3, escolhas: { ...ESCOLHAS_PADRAO, praca: true }, paleta: 'barro' })
  const ficaram = comACidade(mapaDeCapim(64), feito).cidade?.casas.length
  expect([feito.nasceram, feito.sairam]).toEqual([ficaram, 0])
})

it(`${BAIRROS} bairros comuns com praça: fonte, quatro bancos e canteiros em todos, e em volta dela as maiores casas`, () => {
  const maiores: number[] = []
  for (let semente = 1; semente <= BAIRROS; semente += 1) {
    const map = mapaDeUmBairro(semente, { praca: true })
    const [emVolta, resto] = conferir(map, map.cidade?.bairros[0], `bairro ${semente}`)
    expect(emVolta / resto, `bairro ${semente}: as casas da praça`).toBeGreaterThan(1)
    maiores.push(emVolta / resto)
  }
  expect(media(maiores)).toBeGreaterThan(1.2)
  const vila = comBairro({ ...mapaDeUmBairro(1), cidade: undefined }, [[18, 18], [44, 18], [44, 42], [18, 42]], 2, { praca: true })
  conferir(vila, vila.cidade?.bairros[0], 'a vila de 26 x 24')
})
