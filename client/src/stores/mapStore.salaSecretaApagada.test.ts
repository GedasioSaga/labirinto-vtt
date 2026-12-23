import { beforeEach, describe, expect, it } from 'vitest'
import { objetoAberto, objetoReposto } from '../lib/conteudoDoObjeto'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { comPincelada } from '../regras/gas'
import type { Drawing, MapData, Pin, Prop, Region, RegionPoint, Stair, Token } from '../types/map'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * O QUE SAI E DEIXA O SEGREDO PARA TRÁS (caça de bugs, rodada 2, 23/12/2026): a sala secreta apagada, a mesa com a ponta
 * nela e o barril reposto. O que a jogadora não recebia por causa do que saiu continua fora da tela dela, com aviso e num
 * Ctrl+Z só.
 */

const G = 64
const loja = () => useMapStore.getState()
const mapa = (): MapData => loja().map
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const sala = (id: string, x: number, y: number, l: number, a: number, resto: Partial<Region> = {}): Region => ({
  id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id },
  points: [casa(x, y), casa(x + l, y), casa(x + l, y + a), casa(x, y + a)], ...resto,
})
const ficha = (id: string, x: number, y: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, ...casa(x, y), size: 1, image: null, ...resto })
const movel = (tipo: 'mesa' | 'barril' | 'pratos', id: string, x: number, y: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel(tipo, casa(x, y), G, id), ...resto })
const avisos = (): string[] => useToastStore.getState().toasts.map((aviso) => aviso.text)

/** Tudo o que a jogadora recebe, pelo id do mestre ou, no que vai com id opaco, pela quantidade. */
function chegam(): string[] {
  const dela = filterMapForPlayer(mapa(), 'p1', { p1: ['lara'] }, 1600).map
  const comId = [...dela.props, ...dela.pins, ...dela.tokens, ...dela.stairs, ...dela.drawings, ...dela.regions].map((item) => item.id)
  const semId = { poca: dela.pocas, gas: dela.gas?.gases, plataforma: dela.plataformasVistas }
  return [...comId, ...Object.entries(semId).flatMap(([nome, lista]) => (lista ?? []).map(() => nome))].sort()
}

const LARA = ficha('lara', 5, 9)
const pino: Pin = { id: 'carta', ...casa(6, 3), kind: 'exclamacao', description: 'O tesouro', image: null }
const escada: Stair = { id: 'escada', shape: 'straight', segments: [{ x1: 7 * G, y1: 3 * G, x2: 7 * G, y2: 5 * G }], stepWidth: G, direction: 'down' }
const risco: Drawing = { id: 'risco', kind: 'line', x1: 3 * G, y1: 5 * G, x2: 5 * G, y2: 5 * G, color: '#fff', width: 3 }

/** O cofre secreto com o que o mestre pôs à mão nele, e um banco e um guarda do lado de fora. */
const COFRE: MapData = {
  ...createEmptyMap('m-cofre', 'Cofre', 20, 12, G),
  // A parede do pátio que corre na beira do cofre é do pátio: não conta como sobra da sala secreta.
  walls: [{ id: 'beira', x1: 8 * G, y1: 2 * G, x2: 8 * G, y2: 3 * G, blocksLight: false, blocksMove: false, door: null }],
  regions: [sala('cofre', 2, 2, 6, 4, { secret: true }), sala('alcova', 6, 4, 1, 1), sala('patio', 10, 2, 4, 4)],
  tokens: [LARA, ficha('guarda', 4, 4), ficha('vigia', 12, 9), ficha('bento', 5, 4, { playerCharacter: true })],
  props: [movel('mesa', 'mesa', 3, 3), movel('mesa', 'na-beira', 8.3, 4), movel('mesa', 'banco', 12, 7)],
  pins: [pino],
  stairs: [escada],
  drawings: [risco],
  pocas: [{ id: 'sangue', ...casa(5, 3), raio: 0.6, liquido: 'sangue' }],
  gas: comPincelada(undefined, { casas: [[3, 4], [4, 4], [5, 4]], piso: 0, cor: '#66aa66', modo: 'pincel' }, { casa: G, largura: 20 * G, altura: 12 * G }, () => 'g') ?? undefined,
  plataformas: [{ id: 'elevador', ...casa(3, 4), largura: G, altura: G, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira' }],
}

beforeEach(() => useToastStore.setState({ toasts: [] }))

describe('o que estava escondido só pelo que saiu', () => {
  it('apagar a sala secreta deixa secreto o que o mestre pôs dentro dela, por qualquer caminho, com aviso e Ctrl+Z', () => {
    const caminhos: Readonly<Record<string, () => void>> = {
      borracha: () => loja().removeRegion('cofre'),
      delete: () => {
        loja().setSelection([{ kind: 'region', id: 'cofre' }])
        loja().removeSelected()
      },
      'delete de vários': () => {
        loja().setSelection([{ kind: 'prop', id: 'banco' }, { kind: 'region', id: 'cofre' }])
        loja().removeSelected()
      },
    }
    for (const [nome, apagar] of Object.entries(caminhos)) {
      loja().loadMap(COFRE)
      const antes = chegam()
      expect({ nome, antes }).toEqual({ nome, antes: ['banco', 'lara', 'patio', 'vigia'] })
      apagar()
      // A ficha de jogador nunca vira secreta: o dono dela a perderia da tela.
      expect({ nome, depois: chegam() }).toEqual({ nome, depois: [...antes.filter((id) => id !== 'banco' || !nome.includes('vários')), 'bento'].sort() })
      expect({ nome, avisos: avisos() }).toEqual({ nome, avisos: ['10 itens viraram secretos: estavam escondidos dos jogadores só pelo que saiu. Ctrl+Z desfaz.'] })
      expect(loja().past).toHaveLength(1)
      loja().undo()
      expect(mapa()).toEqual(COFRE)
      useToastStore.setState({ toasts: [] })
    }
    // A luz não tem a chave de secreto: o aviso diz que ela ficou à vista.
    loja().loadMap({ ...COFRE, lights: [{ id: 'vela', ...casa(4, 5), radius: 90, color: '#ffcc88', intensity: 0.8 }] })
    loja().removeRegion('cofre')
    expect(avisos()[0]).toContain('fica à vista: cubra com uma Zona oculta.')
    useToastStore.setState({ toasts: [] })
    // A sala comum sai como sempre: nada vira secreto, e ninguém é avisado.
    loja().loadMap({ ...COFRE, regions: [sala('cofre', 2, 2, 6, 4)] })
    loja().removeRegion('cofre')
    expect([mapa().props, mapa().tokens, avisos()]).toEqual([COFRE.props, COFRE.tokens, []])
  })

  it('a mesa com só a ponta na sala secreta (ou na zona oculta) sai, e o prato travado do lado de fora não aparece', () => {
    const mesa = movel('mesa', 'mesa', 5, 5, { width: 4 * G, height: 2 * G })
    const prato = movel('pratos', 'prato', 6.4, 5, { width: 0.3 * G, height: 0.3 * G, locked: true })
    const base: MapData = { ...createEmptyMap('m-ponta', 'Ponta', 20, 12, G), tokens: [LARA], props: [mesa, prato] }
    const copa = sala('copa', 1, 2, 9, 6)
    const naSala: MapData = { ...base, regions: [copa, sala('nicho', 1, 3, 3, 4, { secret: true })] }
    const naZona: MapData = { ...base, regions: [copa], concealZones: [{ id: 'z', name: 'Nicho', revealed: false, points: sala('z', 1, 3, 3, 4).points }] }
    const saidas: readonly (() => void)[] = [() => loja().removeProp('mesa'), () => loja().mobiliarSala({ salaId: 'copa', modeloId: 'quarto', modo: 'trocar', vez: 1 }, 'interior:copa:1')]
    for (const cena of [naSala, naZona]) {
      for (const tirar of saidas) {
        useToastStore.setState({ toasts: [] })
        loja().loadMap(cena)
        expect(chegam()).not.toContain('prato')
        tirar()
        expect(mapa().props.find((p) => p.id === 'prato')?.secret).toBe(true)
        expect(chegam()).not.toContain('prato')
        expect(avisos()).toContain('1 item virou secreto: estava escondido dos jogadores só pelo que saiu. Ctrl+Z desfaz.')
      }
    }
  })

  it('quebrar e "Fechar e repor" o barril várias vezes não puxa para o meio o que está em cima dele', () => {
    const barril = movel('barril', 'barril', 5, 5)
    const prato = movel('pratos', 'prato', 5.25, 5.2, { width: 0.2 * G, height: 0.2 * G })
    loja().loadMap({ ...createEmptyMap('m-barril', 'Barril', 20, 12, G), props: [barril, prato] })
    const onde = (id: string): Prop => mapa().props.filter((p) => p.id === id)[0]
    for (let volta = 0; volta < 5; volta += 1) {
      // A jogadora quebra pela sessão: o mapa muda fora do Ctrl+Z, sem mexer no que está em cima.
      loja().loadMap({ ...mapa(), props: mapa().props.map((p) => (p.id === 'barril' ? objetoAberto(p, 'Lara', 1) : p)) })
      expect(onde('barril').width).toBeGreaterThan(barril.width)
      const { conteudo, mobilia, width, height } = objetoReposto(onde('barril'))
      loja().updateProp('barril', { conteudo, mobilia, width, height })
    }
    expect(onde('barril').width).toBe(barril.width)
    expect([onde('prato').x, onde('prato').y]).toEqual([prato.x, prato.y])
  })
})
