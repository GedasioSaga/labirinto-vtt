/** A PRAÇA NA MÃO DO MESTRE E NA FESTA: cada peça se tira, troca e muda de lugar sem mexer nas outras, e a festa abre lugar e devolve tudo. */
import { expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData } from '../../types/map'
import { ENFEITES_DE_FABRICA } from '../../types/populacao'
import { chaoLimpoDaFesta } from '../populacao/enfeites/chaoLimpo'
import { comMudancaDosEnfeites, enfeitesQueFaltam } from '../populacao/enfeites/enfeitesDaFesta'
import { pecasDasPracas } from '../populacao/enfeites/pracaDaFesta'
import { manchaDasCasas } from '../populacao/rua/mancha'
import { lerBlocoDoQuintal } from './blocoDoQuintal'
import type { GestoPedido } from './gestos'
import { cidadeErguida, COSTEIRA, GRADE } from './mar/mar.testkit'
import { cenaDoMapa, comACidade, contaDoGesto, gestoNoMapa } from './noMapa'
import { caixaDaPeca, pecaEscolhida, pecaNoPonto, seTiraDaPraca, seTocam } from './pecasDaPraca'

const TETO_DA_PROVA_MS = 120_000
const SEMENTE = 7

function fazer(map: MapData, pedido: GestoPedido): MapData {
  const gesto = gestoNoMapa(map, pedido)
  if (gesto === null) throw new Error('o gesto não vale aqui')
  return comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
}
/** Tudo o que a cidade pinta fora das ruas e das casas, peça por peça. */
const pintadas = ({ cidade }: MapData): string[] => (cidade?.quintal ?? []).flatMap((b) => lerBlocoDoQuintal(b)).map((p) => JSON.stringify(p)).sort()
const soEm = (a: readonly string[], b: readonly string[]): string[] => a.filter((p) => !b.includes(p))
function aPraca(map: MapData) {
  const bairro = map.cidade?.bairros.find((b) => b.praca !== undefined)
  if (bairro?.praca === undefined) throw new Error('a cidade tem uma praça')
  return { bairro: bairro.id, praca: bairro.praca }
}

it('tirar, trocar e levar uma peça muda só ela, limpar abre o meio, e o arquivo guarda a praça como ficou', () => {
  const map = cidadeErguida(COSTEIRA, SEMENTE)
  const { bairro, praca } = aPraca(map)
  const alvo = pecasDasPracas(map).find(seTiraDaPraca)
  if (alvo === undefined) throw new Error('a praça tem peças')
  const clicada = pecaNoPonto(map, alvo.x, alvo.y, () => true)
  if (clicada === null) throw new Error('o clique acha a peça')
  const { qual } = clicada
  const mudou = (depois: MapData) => ({ saiu: soEm(pintadas(map), pintadas(depois)).length, entrou: soEm(pintadas(depois), pintadas(map)).length })

  const semEla = fazer(map, { tipo: 'mexerNaPraca', bairro, qual, faz: { tirar: true } })
  expect(mudou(semEla)).toEqual({ saiu: 1, entrou: 0 })
  expect(pecaEscolhida(semEla, bairro, qual)).toBeNull()
  expect(mudou(fazer(map, { tipo: 'mexerNaPraca', bairro, qual, faz: { trocar: qual.peca === 'poco' ? 'estatua' : 'poco' } }))).toEqual({ saiu: 1, entrou: 1 })
  // Levada para longe demais, ela para na beira da praça.
  const levada = fazer(map, { tipo: 'mexerNaPraca', bairro, qual, faz: { levar: [praca.raio * 3, 0] } })
  expect(mudou(levada)).toEqual({ saiu: 1, entrou: 1 })
  expect(pecaEscolhida(levada, bairro, { ...qual, x: praca.raio, y: 0 })).not.toBeNull()

  const limpa = fazer(map, { tipo: 'limparAPraca', bairro })
  expect(pecasDasPracas(limpa).filter((p) => Math.hypot(p.x - praca.x, p.y - praca.y) < praca.raio * 0.6)).toEqual([])
  expect(mudou(limpa).entrou).toBe(0)
  for (const m of [semEla, levada, limpa]) expect(deserializeMap(serializeMap(m)).cidade?.bairros).toEqual(m.cidade?.bairros)
}, TETO_DA_PROVA_MS)

it('a festa acha lugar para o palco e a fogueira em toda praça: o que estava ali sai enquanto ela dura e volta igual; sem a chave, nada sai', () => {
  const map = cidadeErguida(COSTEIRA, SEMENTE)
  const { x, y, raio } = aPraca(map).praca
  const naGrade = Array.from({ length: Math.ceil(raio) * 2 + 2 }, (_, k) => Math.floor(k - raio))
  const casas = naGrade.flatMap((c) => naGrade.map((l) => [Math.floor(x) + c, Math.floor(y) + l] as const)).filter(([c, l]) => Math.hypot(c + 0.5 - x, l + 0.5 - y) <= raio - 0.3) // as const: a coluna e a linha
  const mancha = manchaDasCasas(casas, { casa: GRADE })
  if (mancha === null) throw new Error('a praça tem chão')
  let n = 0
  const comFesta = (m: MapData, sala: string, limpa: boolean): MapData => {
    const mudanca = enfeitesQueFaltam(m, { enfeites: { ...ENFEITES_DE_FABRICA, limpa }, zona: 'z', salas: [sala] }, () => `n${(n += 1)}`)
    return mudanca === null ? m : comMudancaDosEnfeites(m, mudanca, 'z')
  }
  let abriu = 0
  for (let v = 0; v < 10; v += 1) {
    const comGente: MapData = { ...map, gente: [{ id: `rua-${v}`, sala: `rua-${v}`, quantidade: 24, zona: 'z', mancha }] }
    const emFesta = comFesta(comGente, `rua-${v}`, true)
    expect(emFesta.festaNoMapa?.[0]?.pecas.map((p) => p.papel), `sorteio ${v}`).toEqual(expect.arrayContaining(['palco', 'roda']))
    const saiu = soEm(pintadas(map), pintadas(emFesta))
    if (saiu.length > 0) abriu += 1
    // Nada pintado na praça fica debaixo do palco nem da fogueira.
    const lugares = chaoLimpoDaFesta(emFesta)
    const naPraca = pecasDasPracas(map).filter((p) => seTiraDaPraca(p) && !saiu.includes(JSON.stringify(p)))
    expect(lugares.length).toBe(2)
    expect(naPraca.filter((p) => lugares.some((c) => seTocam(caixaDaPeca(p), c))), `sorteio ${v}`).toEqual([])
    // Um gesto na cidade no meio da festa não põe nada debaixo do palco.
    if (v === 0) expect(soEm(pintadas(map), pintadas(fazer(emFesta, { tipo: 'mudarMoinhos', muda: {} })))).toEqual(saiu)
    const acabou = comMudancaDosEnfeites(emFesta, { tira: [`rua-${v}`], poe: [], acerta: [] }, null)
    expect(pintadas(acabou)).toEqual(pintadas(map))
    expect(pintadas(comFesta(comGente, `rua-${v}`, false))).toEqual(pintadas(map))
  }
  expect(abriu).toBeGreaterThan(0)
}, TETO_DA_PROVA_MS)
