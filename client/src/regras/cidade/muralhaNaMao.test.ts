/**
 * O MURO QUE SE EDITA PEÇA POR PEÇA: a torre, o portão e o canhão que ele pôs ou tirou continuam como ele deixou quando o muro anda, o muro
 * continua segurando quem anda a pé, e tudo volta igual do arquivo.
 */
import { describe, expect, it } from 'vitest'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { validateTokenMove } from '../../lib/moveValidation'
import type { MapData } from '../../types/map'
import { construtorNoMapa, type ConstrutorDeMentira } from '../construtor/cidadeNaMao.testkit'
import { abrirDoMapa } from '../construtor/combinar'
import type { GestoDoConstrutor } from '../construtor/gestos'
import { pecasNoMuro, porNoMuro, tirarDoMuro, type OQueVaiNoMuro, type PecaNoMuro, type RespostaDoMuro } from '../construtor/muroNaMao'
import { noLugarDoMuro } from '../construtor/noMuro'
import { ateOFim } from '../construtor/prontas'
import type { Muro } from '../construtor/tipos'
import { PECA_DO_CANHAO, canhoesEmCimaDoMuro } from './canhoesNaMuralha'
import { caminho, mapaDeCapim } from './cidadeGrande.testkit'
import { comprimento, type Ponto } from './contas'

const GRADE = 64
/** A volta do muro e a rua que entra por um lado e sai pelo outro, com um portão em cada. */
const VOLTA: readonly Ponto[] = [[24, 24], [70, 24], [70, 70], [24, 70]]
const Y_DA_RUA = 46
const vazio: MapData = { ...mapaDeCapim(96, GRADE), offFloor: 'free', floor: [...mapaDeCapim(96, GRADE).floor, caminho('rua', [[4, Y_DA_RUA], [92, Y_DA_RUA]], 3, GRADE)] }

const doArquivo = (map: MapData): MapData => deserializeMap(serializeMap(map))
const longe = ([x, y]: Ponto, [a, b]: Ponto): number => comprimento(x - a, y - b)
const muroDe = (map: MapData): Muro => {
  const [muro] = [...ateOFim(abrirDoMapa(map)).cidade.mesa.t.muros.values()]
  if (muro === undefined) throw new Error('sem muro')
  return muro
}
const so = (map: MapData, oQue: OQueVaiNoMuro): readonly PecaNoMuro[] => pecasNoMuro(map, muroDe(map)).filter((p) => p.oQue === oQue)
const ha = (map: MapData, oQue: OQueVaiNoMuro, em: Ponto): boolean => so(map, oQue).some((p) => longe([p.x, p.y], em) < 1)
/** Grava o que a mão pediu, do jeito que o programa grava. */
function grava(mesa: ConstrutorDeMentira, resposta: RespostaDoMuro): MapData {
  if ('partes' in resposta) return mesa.faz({ tipo: 'mudarMuro', id: muroDe(mesa.map()).id, partes: resposta.partes })
  throw new Error('frase' in resposta ? resposta.frase : 'esperava uma mudança no muro')
}
const poe = (mesa: ConstrutorDeMentira, oQue: OQueVaiNoMuro, em: Ponto): MapData => grava(mesa, porNoMuro(mesa.map(), muroDe(mesa.map()), oQue, em, `novo-${oQue}`))
const murado = (): ConstrutorDeMentira => {
  const mesa = construtorNoMapa(vazio)
  mesa.faz({ tipo: 'porMuro', linha: VOLTA, jeito: { fechada: true } })
  return mesa
}
const fechados = (map: MapData): MapData => ({ ...map, walls: map.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: false } })) })
const passa = (map: MapData, [x, y]: Ponto, [ax, ay]: Ponto): boolean => {
  const comAna: MapData = { ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * GRADE, y: y * GRADE, size: 1, image: null }] }
  return validateTokenMove(comAna, { playerId: 'p1', tokenId: 'ana', x: ax * GRADE, y: ay * GRADE }, { p1: ['ana'] }).ok
}

describe('o muro na mão', () => {
  it('a torre tirada não volta e a posta não sai quando ele puxa, parte e alarga o muro', () => {
    const mesa = murado()
    const inicio = mesa.map()
    const solta = so(inicio, 'torre').find((t) => !t.presa)
    if (solta === undefined) throw new Error('sem torre solta')
    const sem = grava(mesa, tirarDoMuro(muroDe(inicio), solta))
    expect([ha(sem, 'torre', [solta.x, solta.y]), so(sem, 'torre').length]).toEqual([false, so(inicio, 'torre').length - 1])
    const posta: Ponto = [70, 29]
    const com = poe(mesa, 'torre', posta)
    expect(ha(com, 'torre', posta)).toBe(true)

    const puxado = mesa.faz({ tipo: 'puxarPonto', tabela: 'muros', id: muroDe(com).id, k: 1, em: [80, 20] })
    const partido = mesa.faz({ tipo: 'porPonto', tabela: 'muros', id: muroDe(com).id, k: 1, em: [48, 18] })
    const largo = mesa.faz({ tipo: 'mudarMuro', id: muroDe(com).id, partes: { largura: 4 } })
    for (const map of [puxado, partido, largo, doArquivo(largo)]) {
      const muro = muroDe(map)
      const [tirada] = muro.tiradas ?? []
      const [daMao] = muro.postas ?? []
      expect([ha(map, 'torre', noLugarDoMuro(muro, tirada).em), ha(map, 'torre', noLugarDoMuro(muro, daMao).em)]).toEqual([false, true])
    }
    expect([JSON.parse(serializeMap(largo)).versaoDoFormato, JSON.parse(serializeMap(inicio)).versaoDoFormato === 90]).toEqual([90, false])
    expect(doArquivo(largo).cidade).toEqual(largo.cidade)
  })

  it('o portão da rua e o posto à mão vão com o muro dez casas adiante, trancados como estavam, e o muro não abre fresta', () => {
    const mesa = murado()
    expect(so(mesa.map(), 'portao')).toHaveLength(2)
    const comTres = poe(mesa, 'portao', [47, 24])
    expect([so(comTres, 'portao').length, ha(comTres, 'portao', [47, 24])]).toEqual([3, true])

    const norte = so(comTres, 'portao').find((p) => p.posta)?.id
    const trancado: MapData = { ...comTres, walls: comTres.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: false, locked: w.id === norte } })) }
    const longeDali = construtorNoMapa(trancado).faz({ tipo: 'mover', selecao: [{ tabela: 'muros', id: muroDe(trancado).id }], dx: 10, dy: 10 })
    expect(so(longeDali, 'portao').map((p) => [Math.round(p.x), Math.round(p.y)]).sort()).toEqual([[34, Y_DA_RUA], [57, 34], [80, Y_DA_RUA]])
    expect(longeDali.walls.filter((w) => w.door?.locked === true).map((w) => w.id)).toEqual([norte])

    const portoes = so(longeDali, 'portao')
    const alturas = Array.from({ length: 120 }, (_, k) => 36 + k * 0.35)
    expect(alturas.filter((y) => passa(longeDali, [30, y], [38, y])), 'fechado, ninguém passa').toEqual([])
    const aberto: MapData = { ...longeDali, walls: longeDali.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: true, locked: false } })) }
    const abre = alturas.filter((y) => passa(aberto, [30, y], [38, y]))
    expect([abre.length > 0, abre.every((y) => portoes.some((p) => Math.abs(p.y - y) < 4))]).toEqual([true, true])
    // Onde o muro estava, hoje se anda livre.
    expect(passa(longeDali, [20, 40], [28, 40])).toBe(true)
  })

  it('o canhão fica em cima do muro e atira para fora, vai junto quando o muro anda, e sai quando ele o tira', () => {
    const mesa = murado()
    const em: Ponto = [70, 60]
    const com = poe(mesa, 'canhao', em)
    const canhoes = (map: MapData): MapData['props'] => map.props.filter((p) => p.mobilia === PECA_DO_CANHAO)
    const paraOnde = (map: MapData): readonly number[] => canhoes(map).map(({ rotation = 0 }) => Math.round(Math.cos((rotation * Math.PI) / 180)))
    expect([canhoes(com).length, canhoesEmCimaDoMuro(com, com.props).length, paraOnde(com), ha(com, 'canhao', [canhoes(com)[0].x / GRADE, canhoes(com)[0].y / GRADE])]).toEqual([1, 1, [1], true])

    const andou = mesa.faz({ tipo: 'mover', selecao: [{ tabela: 'muros', id: muroDe(com).id }], dx: 8, dy: 0 })
    expect([Math.round((canhoes(andou)[0].x - canhoes(com)[0].x) / GRADE), canhoesEmCimaDoMuro(andou, andou.props).length]).toEqual([8, 1])
    expect(so(doArquivo(andou), 'canhao')).toHaveLength(1)
    const [dele] = so(andou, 'canhao')
    const semEle = grava(mesa, tirarDoMuro(muroDe(andou), dele))
    expect([canhoes(semEle).length, so(semEle, 'canhao').length]).toEqual([0, 0])
  })

  it('sem a porta da rua, as torres da passagem saem uma a uma, e o portão posto de novo ali é o da rua', () => {
    const mesa = murado()
    const inicio = mesa.map()
    const { id } = muroDe(inicio)
    const daRua: Ponto = [70, Y_DA_RUA]
    const naPassagem = (map: MapData): readonly PecaNoMuro[] => so(map, 'torre').filter((t) => longe([t.x, t.y], daRua) < 5)
    const porta = so(inicio, 'portao').find((p) => longe([p.x, p.y], daRua) < 1)
    if (porta === undefined) throw new Error('sem portão na rua')
    const [torre, outra] = naPassagem(inicio)
    expect([torre.presa, outra.presa]).toEqual([true, true])
    const tirar = (peca: PecaNoMuro): GestoDoConstrutor => ({ tipo: 'mexerNoMuro', id, pedido: { faz: 'tirar', peca } })
    expect(() => mesa.faz(tirar(torre))).toThrow('Tire o portão primeiro.')

    const semPorta = mesa.faz(tirar(porta))
    expect([so(semPorta, 'portao').length, naPassagem(semPorta).map((t) => t.presa)]).toEqual([1, [false, false]])
    const semTorre = mesa.faz(tirar(torre))
    expect([naPassagem(semTorre).length, naPassagem(doArquivo(semTorre)).length, ha(semTorre, 'torre', [outra.x, outra.y])]).toEqual([1, 1, true])
    // A rua continua ali: pôr o portão de novo devolve a porta dela.
    const deVolta = mesa.faz({ tipo: 'mexerNoMuro', id, pedido: { faz: 'por', oQue: 'portao', em: daRua, novoId: '' } })
    expect([so(deVolta, 'portao').length, muroDe(deVolta).portoes ?? []]).toEqual([2, []])
  })

  it('a volta aberta deixa passar e fechada segura, e o muro que para na água não barra o rio', () => {
    const mesa = murado()
    const { id } = muroDe(mesa.map())
    const aberta = mesa.faz({ tipo: 'mudarMuro', id, partes: { fechada: false } })
    // O lado que fecha a volta é o do oeste, sem a rua: o portão dele sai com ele.
    expect([passa(fechados(aberta), [18, 34], [30, 34]), so(aberta, 'portao').length]).toEqual([true, 1])
    const fechada = mesa.faz({ tipo: 'mudarMuro', id, partes: { fechada: true } })
    expect([passa(fechados(fechada), [18, 34], [30, 34]), so(fechada, 'portao').length]).toEqual([false, 2])

    mesa.faz({ tipo: 'desenharAgua', qual: 'rio', linha: [[47, 4], [47, 90]], jeito: { raio: 3 } })
    // Sem a água, que também segura quem anda: aqui só o muro conta.
    const peloRio = (map: MapData): boolean => passa({ ...fechados(map), aguas: [] }, [47, 19], [47, 29])
    expect(peloRio(mesa.map())).toBe(false)
    const parado = mesa.faz({ tipo: 'mudarMuro', id, partes: { paraNaAgua: true } })
    expect([peloRio(parado), peloRio(doArquivo(parado)), passa(fechados(parado), [18, 34], [30, 34])]).toEqual([true, true, false])
  })
})
