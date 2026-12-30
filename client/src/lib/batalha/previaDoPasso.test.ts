/**
 * B6 (docs/planos/modo-batalha-2026-10-24.md): a prévia do jogador, feita no
 * cliente sobre o recorte dele, dá o mesmo veredito, a mesma casa e os mesmos
 * blocos do host quando o caminho não encosta em parede fora do recorte. E,
 * para a prova ter dente: com a parede invisível no caminho, o host para antes
 * (é o esbarrão que a tela avisa).
 */
import { describe, expect, it } from 'vitest'
import { mapaComOJeitoDoVeiculo } from '../../regras/movimento/jeito'
import { objetoViraVeiculo } from '../../regras/veiculo/conversao'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap } from '../mapFactory'
import { validateTokenMove } from '../moveValidation'
import type { MapData, Prop, Token } from '../../types/map'
import { criarCalculoDoAlcance } from './alcanceNoCampo'
import { GRID, inteiro, parede, sorteador } from './batalha.fixture'
import { centroDaCasa, type Casa } from './blocos'
import { previaDoPassoEmBatalha } from './previaDoPasso'

const COLUNAS = 24
const LINHAS = 14
/** As paredes que a Lia conhece: estão no recorte dela e no host. */
const CONHECIDAS = [parede('p1', 4, 2, 4, 7), parede('p2', 7, 9, 12, 9), parede('p3', 9, 3, 9, 6)]
/** Só o host tem: na coluna 20, longe de todo caminho sorteado (colunas 0 a 12). */
const INVISIVEL = parede('invisivel', 20, 0, 20, LINHAS)

function ficha(id: string, casa: Casa): Token {
  const centro = centroDaCasa(casa, GRID)
  return { id, characterId: null, name: id, x: centro.x, y: centro.y, size: 1, image: null }
}

function mapa(walls: MapData['walls'], tokens: Token[]): MapData {
  return { ...createEmptyMap('mapa-previa', 'Prévia', COLUNAS, LINHAS, GRID), walls, tokens, movement: { tokensOccupy: true } }
}

/** O host como `hostSession` chama: todas as paredes no mapa, o recorte da Lia como `paredesDoJogador`. */
function passoNoHost(host: MapData, recorte: MapData, para: Casa) {
  const alvo = centroDaCasa(para, GRID)
  return validateTokenMove(host, { playerId: 'ana', tokenId: 'lia', x: alvo.x, y: alvo.y }, { ana: ['lia'] }, {
    occupants: recorte.tokens,
    batalha: { paredesDoJogador: recorte.walls },
  })
}

describe('prévia do passo em batalha (B6)', () => {
  it('50 de 50 movimentos sem parede fora do recorte: prévia = host', () => {
    const rnd = sorteador(20261028)
    const iguais: number[] = []
    for (let k = 0; k < 50; k += 1) {
      const de = { col: inteiro(rnd, 0, 12), row: inteiro(rnd, 0, LINHAS - 1) }
      const para = { col: inteiro(rnd, 0, 12), row: inteiro(rnd, 0, LINHAS - 1) }
      const tokens = [ficha('lia', de), ficha('goblin', { col: 11, row: 1 })]
      const recorte = mapa(CONHECIDAS, tokens)
      const host = mapa([...CONHECIDAS, INVISIVEL], tokens)
      const previa = previaDoPassoEmBatalha(recorte, 'lia', centroDaCasa(para, GRID))
      // Tudo o que o host responde (veredito, casa, blocos) a prévia diz igual; ela leva a mais só o caminho que desenha.
      expect({ k, previa }).toMatchObject({ k, previa: passoNoHost(host, recorte, para) })
      if (previa.ok) expect((previa.caminho?.length ?? 0) - 1).toBe(previa.blocos)
      iguais.push(k)
    }
    expect(iguais).toHaveLength(50)
  })

  it('a parede invisível no caminho: o host para antes da prévia', () => {
    const tokens = [ficha('lia', { col: 18, row: 5 })]
    const recorte = mapa(CONHECIDAS, tokens)
    const host = mapa([...CONHECIDAS, INVISIVEL], tokens)
    const para = { col: 22, row: 5 }
    const previa = previaDoPassoEmBatalha(recorte, 'lia', centroDaCasa(para, GRID))
    const noHost = passoNoHost(host, recorte, para)
    expect(previa).toMatchObject({ ok: true, blocos: 4 })
    expect(noHost).toMatchObject({ ok: true, blocos: 1, ...centroDaCasa({ col: 19, row: 5 }, GRID) })
  })

  it('quem dirige o que nada sai de baixo da ponte na prévia e no alcance, como no host; só ela recebe o jeito do veículo', () => {
    const naCasa = (col: number, row: number, mobilia: Prop['mobilia'], largura: number, altura: number): Prop => ({ id: mobilia ?? '', src: '', ...centroDaCasa({ col, row }, GRID), width: largura * GRID, height: altura * GRID, linkedMapPath: null, mobilia })
    const baia: NonNullable<MapData['aguas']>[number] = { id: 'baia', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: [[1, 1], [23, 1], [23, 13], [1, 13]].map(([x, y]) => ({ x: x * GRID, y: y * GRID })) }
    const debaixo = { col: 8, row: 6 }
    const gente = [ficha('ana', debaixo), ficha('bia', debaixo)]
    const vazia: MapData = { ...mapa([], gente), movement: {}, aguas: [baia], offFloor: 'free' }
    const ponte = naCasa(12, 6, 'ponte', 23, 1)
    const comGente = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => (t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: ['ana', 'bia'] } })) })
    const doBote = comGente(objetoViraVeiculo({ ...vazia, props: [ponte, naCasa(debaixo.col, debaixo.row, 'bote', 3, 1.5)] }, 'bote', 'v'))
    const deDisco: MapData = { ...vazia, props: [ponte], tokens: [...gente, { ...ficha('v', debaixo), movimento: { jeito: 'nadar', doDono: ['voar'] }, veiculo: { lugares: 4, passageiros: ['ana', 'bia'] } }] }
    for (const [nome, map] of Object.entries({ 'bote com corpo': doBote, 'veículo de disco': deDisco })) {
      const telaDe = (quem: string): MapData => filterMapForPlayer(map, 'p', { p: [quem] }, 30 * GRID).map
      const recorte = telaDe('ana')
      const veiculo = map.tokens.find((t) => t.id === 'v') ?? null
      for (const row of [2, 6, 11]) {
        const alvo = centroDaCasa({ col: 14, row }, GRID)
        const noHost = validateTokenMove(mapaComOJeitoDoVeiculo(map, 'ana', veiculo), { playerId: 'p', tokenId: 'ana', ...alvo }, { p: ['ana'] }, { occupants: [], batalha: { paredesDoJogador: recorte.walls } })
        expect(noHost, `${nome}: o host leva à linha ${row}`).toMatchObject({ ok: true, ...alvo })
        expect(previaDoPassoEmBatalha(recorte, 'ana', alvo), `${nome}: a prévia até a linha ${row}`).toMatchObject(noHost)
      }
      const [dela, doMestre] = [recorte, map].map((m) => criarCalculoDoAlcance()(m, 'ana', 5) ?? [])
      expect(dela, `${nome}: a água dos dois lados da ponte está ao alcance`).toEqual(expect.arrayContaining([{ col: 8, row: 3 }, { col: 8, row: 9 }]))
      expect(dela, `${nome}: o alcance é o do mestre`).toEqual(doMestre)

      const marca = (quem: string, tela: string) => telaDe(tela).tokens.find((t) => t.id === quem)?.aBordo
      expect([marca('ana', 'ana')?.movimento, marca('bia', 'bia')?.movimento, marca('ana', 'bia')], nome).toEqual([{ jeito: 'nadar' }, undefined, undefined])
      expect(JSON.stringify(telaDe('bia')), `${nome}: quem vai de carona não sabe como ele anda`).not.toContain('nadar')
      expect(JSON.stringify(recorte), `${nome}: o que o mestre deixa o veículo ligar não sai`).not.toContain('doDono')
    }
  })
})
