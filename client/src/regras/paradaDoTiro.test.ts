/**
 * ONDE A BALA DO CANHÃO PARA (25/12/2026): o conferente viu o tiro reto atravessar a parede com a ficha prometendo "Para na
 * parede e arromba porta". A regra do que segura é a do olhar e do golpe à distância da batalha.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { DoorState, MapData, Prop, Token, Wall } from '../types/map'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../types/mapa/objetos'
import { bocaDoCanhao, mirar, pegosPelasBalas, resolverCanhao, soltarTiro } from './canhao'
import { paredesDoTiro, portasArrombadas } from './paradaDoTiro'

const G = 50
const PAREDE = 10 * G
const ALVO = { x: 14 * G, y: 5 * G }
const ficha = (id: string, col: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: col * G, y: 5 * G, size: 1, image: null, ...extra })
const porta = (extra: Partial<DoorState> = {}): DoorState => ({ open: false, locked: false, kind: 'normal', ...extra })
const parede = (extra: Partial<Wall> = {}): Wall => ({ id: 'w', x1: PAREDE, y1: 0, x2: PAREDE, y2: 10 * G, blocksLight: true, blocksMove: true, door: null, ...extra })

function atirar(walls: Wall[], modelo: ModeloDoCanhao = 'muralha', extra: Partial<CanhaoDoObjeto> = {}) {
  const canhao: CanhaoDoObjeto = { modelo, lado: 'grupo', quem: 'todos', ...extra }
  const peca: Prop = { id: 'p', src: '', x: 2 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao }
  const map: MapData = { ...createEmptyMap('m', 'M', 20, 10, G), walls, props: [peca], tokens: [ficha('antes', 9.6), ficha('atras', 10.4), ficha('no-alvo', 14)] }
  const c = resolverCanhao(canhao)
  const origem = bocaDoCanhao(peca)
  const { quedas, miradas } = soltarTiro(c, origem, mirar(c, origem, 0, ALVO, G), 1, () => 0, G, paredesDoTiro(map, peca))
  const tiro = { peca: 'p', origem, quedas, miradas }
  return { x: (quedas[0]?.x ?? 0) / G, pegos: pegosPelasBalas(c, tiro, map).map((a) => a.id), portas: portasArrombadas(c, tiro, map) }
}

describe('onde a bala do canhão para', () => {
  it('o tiro reto cai antes da parede, da porta fechada e da secreta; janela, grade, porta aberta e parede que não tapa a luz deixam passar', () => {
    const naParede = { x: 9.85, pegos: ['antes'], portas: [] }
    const noAlvo = { x: 14, pegos: ['no-alvo'], portas: [] }
    expect(atirar([])).toEqual(noAlvo)
    const casos: ReadonlyArray<readonly [string, Wall, object]> = [
      ['parede', parede(), naParede],
      ['porta fechada', parede({ door: porta() }), { ...naParede, portas: ['w'] }],
      ['porta trancada', parede({ door: porta({ locked: true }) }), { ...naParede, portas: ['w'] }],
      ['porta secreta, até aberta', parede({ door: porta({ secret: true, open: true }) }), naParede],
      ['janela', parede({ janela: true }), noAlvo],
      ['grade', parede({ door: porta({ kind: 'gate', locked: true }) }), noAlvo],
      ['porta aberta', parede({ door: porta({ open: true }) }), noAlvo],
      ['parede que não tapa a luz', parede({ blocksLight: false }), noAlvo],
      ['parede de outro piso', parede({ piso: 1 }), noAlvo],
    ]
    for (const [caso, w, esperado] of casos) expect(atirar([w]), caso).toEqual(esperado)
    // As duas chaves da ficha: desligada, a bala atravessa; sem arrombar, a porta continua fechada.
    expect(atirar([parede()], 'muralha', { paraNaParede: false })).toEqual(noAlvo)
    expect(atirar([parede({ door: porta() })], 'muralha', { arrombaPorta: false })).toEqual(naParede)
  })

  it('o arco passa por cima e o estrago da área não atravessa a parede', () => {
    // O morteiro mira logo atrás da parede: a área de 2,1 casas chega a quem está do lado de cá, e a parede o salva.
    const logoAtras = [parede({ x1: 13 * G, x2: 13 * G })]
    const comFichas = (extra: Partial<CanhaoDoObjeto>) => atirar(logoAtras, 'morteiro', extra)
    expect(comFichas({})).toMatchObject({ x: 14, pegos: ['no-alvo'], portas: [] })
    const perto = (walls: Wall[], extra: Partial<CanhaoDoObjeto> = {}) => atirar(walls.map((w) => ({ ...w, x1: 11.8 * G, x2: 11.8 * G })), 'gigante', { alcance: 19, ...extra }).pegos
    expect(perto([parede()])).toEqual(['no-alvo'])
    expect(perto([parede()], { paraNaParede: false }), 'o controle: sem a chave, a área pega os três').toEqual(['antes', 'atras', 'no-alvo'])
  })
})
