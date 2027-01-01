/**
 * A ÁGUA, AS OBRAS DO MAR E O MURO NA MÃO: o que a cidade fez continua dele depois de criado. Cada gesto muda só a peça dele, o que vai com ela
 * (o farolete da ponta, a areia da praia, a ponte da rua) acompanha, e a cidade trancada ou mudada à mão fica onde está.
 */
import { describe, expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { validateTokenMove } from '../../lib/moveValidation'
import type { FloorPiece, MapData } from '../../types/map'
import { lerBlocoDoQuintal } from '../cidade/blocoDoQuintal'
import { comBairro, mapaDeCapim } from '../cidade/cidadeGrande.testkit'
import { comprimento, type Ponto } from '../cidade/contas'
import { COSTEIRA, cidadeErguida } from '../cidade/mar/mar.testkit'
import { travessiasDa } from '../cidade/mar/travessias'
import { comACidade, cenaDoMapa, contaDoGesto } from '../cidade/noMapa'
import { construtorNoMapa } from './cidadeNaMao.testkit'
import type { Cidade } from './cidade'
import { abrirDoMapa } from './combinar'
import { pedacoDaCosta, pontoDeDentro } from './costa'
import { emDados } from './dados'
import { linhaDaRua } from './lugares'
import { olharDe } from './olhar'
import { plantasDoLugar } from './pegarDoLugar'
import { ateOFim } from './prontas'
import type { Obra } from './tipos'

const GRADE = 64
const costeira = cidadeErguida(COSTEIRA, 5)
const lida = (map: MapData): Cidade['mesa']['t'] => ateOFim(abrirDoMapa(map)).cidade.mesa.t
const doArquivo = (map: MapData): MapData => deserializeMap(serializeMap(map))
const longe = ([x, y]: Ponto, [a, b]: Ponto): number => comprimento(x - a, y - b)
const faroletes = (map: MapData): readonly Ponto[] => (map.cidade?.quintal ?? []).flatMap(lerBlocoDoQuintal).flatMap((p): Ponto[] => (p.tipo === 'objeto' && p.peca === 'farolete' ? [[p.x, p.y]] : []))
function oUnico<T>(lista: readonly T[], qual: string): T {
  const [um] = lista
  if (um === undefined) throw new Error(`sem ${qual}`)
  return um
}
const quebraMarDe = (map: MapData): Obra => oUnico([...lida(map).obras.values()].filter((o) => o.feitio === 'quebramar'), 'quebra-mar')
/** As peças de chão que mudaram entre os dois mapas. */
const mudaram = (antes: MapData, depois: MapData): readonly FloorPiece[] => {
  const eram = new Map(antes.floor.map((p) => [p.id, JSON.stringify(p)]))
  return depois.floor.filter((p) => eram.get(p.id) !== JSON.stringify(p))
}

describe('as obras do mar que já estavam no mapa', () => {
  const obra = quebraMarDe(costeira)
  const linha = linhaDaRua(obra)
  const pontas = [linha[0], linha[linha.length - 1]] as const // as const: o par tem sempre as duas pontas
  const naPonta = (map: MapData, ponta: Ponto): number => faroletes(map).filter((f) => longe(f, ponta) < 1).length
  const daAgua = naPonta(costeira, pontas[0]) === 1 ? 0 : 1
  const k = daAgua === 0 ? 0 : obra.p.length - 1

  it('a cidade antiga abre e fecha sem se remontar, e puxar a ponta muda só o quebra-mar, com o farolete dela', () => {
    const mesa = construtorNoMapa(costeira)
    const antes = JSON.stringify(costeira)
    const [x, y] = obra.p[k]
    const [vx, vy] = obra.p[daAgua === 0 ? 1 : obra.p.length - 2]
    const para: Ponto = [x + ((x - vx) / longe([x, y], [vx, vy])) * 6, y + ((y - vy) / longe([x, y], [vx, vy])) * 6]
    const puxado = mesa.faz({ tipo: 'puxarPonto', tabela: 'obras', id: obra.id, k, em: para })

    expect(mudaram(costeira, puxado)).toHaveLength(1)
    expect([puxado.cidade?.casas, puxado.aguas, puxado.walls]).toEqual([costeira.cidade?.casas, costeira.aguas, costeira.walls])
    expect([naPonta(costeira, pontas[daAgua]), naPonta(puxado, para), naPonta(puxado, pontas[daAgua])]).toEqual([1, 1, 0])
    expect(quebraMarDe(doArquivo(puxado)).p[k].map(Math.round)).toEqual(para.map(Math.round))
    expect(JSON.stringify(costeira)).toBe(antes)
  })

  it('alargar, trocar o chão e trancar: a trancada não sai do lugar, e destrancada volta a obedecer', () => {
    const mesa = construtorNoMapa(costeira)
    const larga = mesa.faz({ tipo: 'mudarObra', id: obra.id, partes: { largura: obra.largura + 2, chao: 'terra-batida' } })
    const [peca] = mudaram(costeira, larga)
    expect([mudaram(costeira, larga).length, peca.material === costeira.floor.find((p) => p.id === peca.id)?.material]).toEqual([1, false])
    expect(quebraMarDe(doArquivo(larga))).toMatchObject({ largura: obra.largura + 2, chao: 'terra-batida' })

    mesa.faz({ tipo: 'mudarObra', id: obra.id, partes: { trancada: true } })
    const trancada = mesa.map()
    const selecao = [{ tabela: 'obras', id: obra.id }] as const // as const: 'obras' é o literal que a seleção pede
    const levar = { tipo: 'mover', selecao, dx: 4, dy: 0 } as const // as const: o gesto é uma união pelo `tipo`
    const puxar = { tipo: 'puxarPonto', tabela: 'obras', id: obra.id, k, em: [obra.p[k][0] + 3, obra.p[k][1]] } as const // as const: o mesmo motivo
    for (const gesto of [levar, puxar, { tipo: 'apagar', selecao } as const]) expect(() => mesa.faz(gesto)).toThrow(/trancad/) // as const: o mesmo motivo
    expect(mesa.map()).toBe(trancada)
    mesa.faz({ tipo: 'mudarObra', id: obra.id, partes: { trancada: false } })
    expect(mudaram(trancada, mesa.faz(levar))).toHaveLength(1)
  })

  it('o cais anda e nenhuma casa some, nem a que a cidade antiga deixou encostada', () => {
    const cais = oUnico([...lida(costeira).obras.values()].filter((o) => o.feitio === 'cais'), 'cais')
    const andou = construtorNoMapa(costeira).faz({ tipo: 'mover', selecao: [{ tabela: 'obras', id: cais.id }], dx: 1, dy: -4 })
    expect(mudaram(costeira, andou).length).toBeGreaterThan(0)
    expect(andou.cidade?.casas.length).toBe(costeira.cidade?.casas.length)
  })

  it('clicar na tábua pega o píer, mesmo com o barco encostado nele', () => {
    const dados = emDados(ateOFim(abrirDoMapa(costeira)).cidade)
    const olhar = olharDe(dados, plantasDoLugar(costeira.cidade, costeira))
    const piers = dados.tabelas.obras.filter((o) => o.feitio === 'pier')
    const pegos = piers.map((o) => {
      const [[ax, ay], [bx, by]] = [o.p[0], o.p[o.p.length - 1]]
      return [0.35, 0.5, 0.65, 0.8].map((u) => olhar.alvoEm(ax + (bx - ax) * u, ay + (by - ay) * u, 0.5)).filter((alvo) => alvo?.tabela === 'obras').length
    })
    expect(pegos).toEqual(piers.map(() => 4))
    expect(piers.length).toBeGreaterThan(1)
  })

  it('puxar a praia muda a água e a areia só ali, e a beira do outro lado do mapa fica igual', () => {
    const terra = [...lida(costeira).aguas.values()].filter((a) => a.faz === 'terra').reduce((maior, a) => (a.p.length > maior.p.length ? a : maior))
    const { grid, width, height } = costeira
    const meio = (v: number, lado: number): number => Math.min(v, lado - v)
    const [ponto] = terra.p.map((p, i) => ({ p, i })).filter(({ p: [x, y] }) => meio(x, width) > 8 && meio(y, height) > 8 && longe([x, y], pontas[0]) > 20 && longe([x, y], pontas[1]) > 20)
    expect(ponto).toBeDefined()
    const dentro = pontoDeDentro(terra)
    const passo = 6 / longe(dentro, ponto.p)
    const nova = terra.p.map((p, i): Ponto => (i === ponto.i ? [p[0] + (dentro[0] - p[0]) * passo, p[1] + (dentro[1] - p[1]) * passo] : p))
    const pedaco = pedacoDaCosta(terra, nova, ponto.i, nova[ponto.i])
    if (pedaco === null) throw new Error('a margem não andou')
    const conta = contaDoGesto(cenaDoMapa(costeira), { tipo: 'puxarABeira', ...pedaco, jeito: 'margem', tamanho: 0, beira: 'praia', marcos: [] })
    const depois = comACidade(costeira, conta)
    const longeDali = (map: MapData): readonly number[][] => (map.aguas ?? []).flatMap((a) => a.pontos).filter(({ x, y }) => longe([x / grid, y / grid], ponto.p) > 40).map(({ x, y }) => [Math.round(x), Math.round(y)])
    expect(depois.aguas).not.toEqual(costeira.aguas)
    const eram = new Set(longeDali(costeira).map(String))
    expect(longeDali(depois).filter((p) => !eram.has(String(p)))).toEqual([])
  })
})

describe('o rio, a ponte e o que ele trancou', () => {
  const RIO: readonly Ponto[] = [[40, 4], [40, 30], [44, 60], [44, 92]]
  const naAltura = (map: MapData, y: number): FloorPiece => oUnico(map.floor.filter(({ shape }) => shape.kind === 'corridor' && Math.abs(shape.points[0].y / GRADE - y) < 1), `rua em ${y}`)
  const [RUA, VIELA] = [30, 70]
  const pontes = (map: MapData, y: number): number => travessiasDa(naAltura(map, y).obra).length
  /** Uma rua que cruza o lugar do rio, e outra que já passava por cima de um córrego, sem ponte, antes de o Construtor fazer pontes. */
  function semRio(): MapData {
    const mesa = construtorNoMapa(mapaDeCapim(96, GRADE))
    mesa.faz({ tipo: 'puxarRua', linha: [[4, VIELA], [22, VIELA]], jeito: { largura: 2 } })
    const map = mesa.faz({ tipo: 'puxarRua', linha: [[6, RUA], [90, RUA]], jeito: { largura: 3 } })
    return { ...map, aguas: [{ id: 'corrego', tipo: 'rio', pontos: [{ x: 13 * GRADE, y: 60 * GRADE }, { x: 13 * GRADE, y: 88 * GRADE }], cor: '#3f6f8f', largura: 3 }] }
  }

  it('o rio largo volta do arquivo, a ponte nasce onde a rua o cruza, acompanha os dois e sai com "Sem ponte"', () => {
    const mesa = construtorNoMapa(semRio())
    const comRio = mesa.faz({ tipo: 'desenharAgua', qual: 'rio', linha: RIO, jeito: { raio: 6 } })
    const novo = oUnico((comRio.aguas ?? []).filter((a) => a.id !== 'corrego'), 'rio')
    expect([novo.tipo, novo.largura, novo.nome]).toEqual(['rio', 12, undefined])
    expect(doArquivo(comRio).aguas).toEqual(comRio.aguas)
    // A rua que já cruzava o córrego antes não ganha ponte sozinha: o mapa dele fica como estava.
    expect([pontes(comRio, RUA), pontes(comRio, VIELA)]).toEqual([1, 0])

    const rio = oUnico([...lida(comRio).aguas.values()].filter((a) => a.raio === 6), 'rio no Construtor')
    const daRua = oUnico([...lida(comRio).ruas.values()].filter((r) => linhaDaRua(r)[0][1] === 30), 'rua no Construtor')
    const ondeEsta = (map: MapData): number => {
      const [[, de, ate]] = travessiasDa(naAltura(map, RUA).obra)
      return (de + ate) / 2
    }
    const antes = ondeEsta(comRio)
    const meio = rio.p.findIndex(([, y]) => y === 30)
    const rioAndou = mesa.faz({ tipo: 'puxarPonto', tabela: 'aguas', id: rio.id, k: meio, em: [52, 30] })
    expect([pontes(rioAndou, RUA), ondeEsta(rioAndou) - antes > 6]).toEqual([1, true])
    const ruaAndou = mesa.faz({ tipo: 'puxarPonto', tabela: 'ruas', id: daRua.id, k: 1, em: [90, 40] })
    expect(pontes(ruaAndou, RUA)).toBe(1)
    const sem = mesa.faz({ tipo: 'mudarRua', id: daRua.id, partes: { travessia: 'nada' } })
    expect([travessiasDa(naAltura(sem, RUA).obra).filter(([tipo]) => tipo !== 'nada'), travessiasDa(naAltura(doArquivo(sem), RUA).obra).filter(([tipo]) => tipo !== 'nada')]).toEqual([[], []])
  })

  it('num mapa sem mar, o píer, o cais e o quebra-mar postos no rio ficam em cima da água, e se anda neles', () => {
    const mesa = construtorNoMapa({ ...mapaDeCapim(96, GRADE), offFloor: 'free' })
    mesa.faz({ tipo: 'desenharAgua', qual: 'rio', linha: RIO, jeito: { raio: 6 } })
    const passa = (map: MapData, y: number): boolean => {
      const comAna: MapData = { ...map, tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 31 * GRADE, y: y * GRADE, size: 1, image: null }] }
      return validateTokenMove(comAna, { playerId: 'p1', tokenId: 'ana', x: 41 * GRADE, y: y * GRADE }, { p1: ['ana'] }).ok
    }
    for (const [feitio, y] of [['pier', 20], ['quebramar', 50]] as const) { // as const: o feitio é o literal que o gesto pede
      expect(passa(mesa.map(), y), `${feitio}: antes, o rio barra`).toBe(false)
      const com = mesa.faz({ tipo: 'porObra', feitio, linha: [[31, y], [42, y]], largura: 3 })
      const peca = naAltura(com, y)
      expect([peca.obra?.feitio, peca.obra?.trechos]).toEqual([feitio, [[feitio, 0, 11 * GRADE]]])
      expect([passa(com, y), passa(doArquivo(com), y)], feitio).toEqual([true, true])
    }
    // O cais acompanha a margem, e sabe de que lado dele o rio está: descendo o mapa, a leste.
    const LADO_DO_RIO = -1
    const cais = mesa.faz({ tipo: 'porObra', feitio: 'cais', linha: [[36, 64], [36, 84]], largura: 3 }).floor.find((p) => p.obra?.feitio === 'cais')
    expect([cais?.obra?.trechos.length, cais?.obra?.mar]).toEqual([1, LADO_DO_RIO])
  })

  it('a água nova abre caminho no bairro, e a casa trancada não sai: o gesto diz por quê', () => {
    const cheio = comBairro(mapaDeCapim(96, GRADE), [[10, 10], [80, 10], [80, 84], [10, 84]], 3)
    const casas = (map: MapData): number => map.cidade?.casas.length ?? 0
    const mesa = construtorNoMapa(cheio)
    const comRio = mesa.faz({ tipo: 'desenharAgua', qual: 'rio', linha: RIO, jeito: { raio: 3 } })
    expect([casas(cheio) > 20, casas(comRio) < casas(cheio), casas(comRio) > casas(cheio) / 2]).toEqual([true, true, true])
    const naAgua = [...lida(comRio).casas.values()].filter((c) => RIO.some((p) => longe(p, [c.x, c.y]) < 2))
    expect(naAgua).toEqual([])

    const outra = construtorNoMapa(cheio)
    const alvo = [...lida(cheio).casas.values()].reduce((perto, c) => (longe([c.x, c.y], [41, 40]) < longe([perto.x, perto.y], [41, 40]) ? c : perto))
    outra.faz({ tipo: 'trancarCasa', id: alvo.id, trancada: true })
    expect(() => outra.faz({ tipo: 'desenharAgua', qual: 'lago', linha: [[alvo.x - 6, alvo.y - 6], [alvo.x + 6, alvo.y - 6], [alvo.x + 6, alvo.y + 6], [alvo.x - 6, alvo.y + 6]] })).toThrow()
  })
})
