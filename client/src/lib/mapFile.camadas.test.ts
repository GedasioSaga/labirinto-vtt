import { describe, expect, it } from 'vitest'
import type { MapData } from '../types/map'
import { parseAdventure, serializeAdventure, type Adventure } from './adventure'
import { andar6 } from './__fixtures__/andar6'
import { caminho, carimbo, escada, ficha, linha, luz, marcador, objeto, parede, peca, pino, porta, rabisco, regiao, texto } from './__fixtures__/itensDeCamada'
import { torre } from './__fixtures__/hazardTower'
import legacyMapJson from './__fixtures__/legacy-map.json'
import legacyRoomDoorJson from './__fixtures__/legacy-room-door.json'
import l1Json from '../../../maps/L1.json'
import antesAndar6 from './__fixtures__/roundtrip-924c2bdd/andar6.json'
import antesL1 from './__fixtures__/roundtrip-924c2bdd/L1.json'
import antesLegacyMap from './__fixtures__/roundtrip-924c2bdd/legacy-map.json'
import antesLegacyRoomDoor from './__fixtures__/roundtrip-924c2bdd/legacy-room-door.json'
import antesTorre from './__fixtures__/roundtrip-924c2bdd/torre.json'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'

/** Chaves que só um mapa com camadas novas pode ter. */
const CHAVES_NOVAS = ['"ocultasDoJogador"', '"opacidadeDasCamadas"', '"versaoDasCamadas"', '"modeloCamadas"', '"camada"', '"camadaDoTelhado"']


describe('camadas no arquivo: mapa de antes', () => {
  // Todo mapa de fixture/teste do repo: os JSON de arquivo (o L1 real e as duas
  // cópias congeladas) e os montados em código (andar6, torre). O terceiro
  // valor é a saída de serializeMap(deserializeMap(x)) gerada pelo código de
  // ANTES da fatia 1 (924c2bdd, num checkout descartável) e congelada em
  // `__fixtures__/roundtrip-924c2bdd/`: a leitura de hoje tem de dar a mesma.
  const fixtures: [string, string, unknown][] = [
    ['maps/L1.json', JSON.stringify(l1Json), antesL1],
    ['__fixtures__/legacy-map.json', JSON.stringify(legacyMapJson), antesLegacyMap],
    ['__fixtures__/legacy-room-door.json', JSON.stringify(legacyRoomDoorJson), antesLegacyRoomDoor],
    // Os montados em código nascem do `createEmptyMap`, e desde a qualidade de vida de 26/11/2026 o mapa novo nasce
    // COM grade (`NEW_MAP_SHOW_GRID`). Antes nascia sem: o `showGrid: false` refaz a entrada de quando a saída foi
    // congelada, e a ida e volta confere que o mapa salvo sem grade continua sem.
    ['__fixtures__/andar6.ts', serializeMap({ ...andar6(), showGrid: false }), antesAndar6],
    ['__fixtures__/hazardTower.ts', serializeMap({ ...torre(), showGrid: false }), antesTorre],
  ]

  for (const [nome, bruto, antes] of fixtures) {
    it(`${nome}: deserialize -> serialize dá EXATAMENTE a saída de antes da fatia 1 e não ganha chave de camada`, () => {
      const uma = serializeMap(deserializeMap(bruto))
      expect(JSON.parse(uma)).toStrictEqual(antes)
      expect(serializeMap(deserializeMap(uma))).toBe(uma)
      for (const chave of CHAVES_NOVAS) expect(uma).not.toContain(chave)
    })
  }
})

describe('camadas no arquivo: campos novos', () => {
  function mapaComTudo(): MapData {
    const base = createEmptyMap('m-camadas', 'Camadas', 10, 10, 64)
    return {
      ...base,
      props: [{ ...objeto, camada: 'livre_d86ed5d3' }],
      carimbos: [{ ...carimbo, camada: 'tokens' }],
      walls: [{ ...parede, camada: 'livre_d86ed5d3' }],
      ocultasDoJogador: ['tokens', 'livre_d86ed5d3'],
      opacidadeDasCamadas: { salas: 0.5, livre_d86ed5d3: 0 },
      versaoDasCamadas: 2,
    }
  }

  it('mapa novo com todos os campos faz round-trip idêntico e guarda cada campo de camada', () => {
    // A 1ª leitura normaliza o resto do mapa (padrões de parede, objeto etc.), como em todo mapa novo.
    const uma = serializeMap(deserializeMap(serializeMap(mapaComTudo())))
    expect(serializeMap(deserializeMap(uma))).toBe(uma)
    const lido = deserializeMap(uma)
    expect(lido.ocultasDoJogador).toEqual(['tokens', 'livre_d86ed5d3'])
    expect(lido.opacidadeDasCamadas).toEqual({ salas: 0.5, livre_d86ed5d3: 0 })
    expect(lido.versaoDasCamadas).toBe(2)
    expect(lido.props[0].camada).toBe('livre_d86ed5d3')
    expect(lido.walls[0].camada).toBe('livre_d86ed5d3')
    expect(lido.carimbos?.[0].camada).toBe('tokens')
  })

  it('serializeMap tira a cópia em memória do modelo (modeloCamadas)', () => {
    const comModelo: MapData = { ...mapaComTudo(), modeloCamadas: { ordem: [{ id: 'chao' }, { id: 'livre_d86ed5d3', nome: 'Móveis' }] } }
    const json = serializeMap(comModelo)
    expect(json).not.toContain('modeloCamadas')
    expect(json).toBe(serializeMap(mapaComTudo()))
    // Arquivo que traga o campo (editado à mão) não o põe no mapa: o modelo mora na aventura.
    const cru = JSON.stringify({ ...JSON.parse(json), modeloCamadas: { ordem: [{ id: 'chao' }] } })
    expect(deserializeMap(cru).modeloCamadas).toBeUndefined()
  })

  it('cadeado e olho só guardam as 9 camadas de hoje: "terreno" ou "chao" saem (sem linha no painel, seriam trava sem saída)', () => {
    const base = JSON.parse(serializeMap(createEmptyMap('m-trava', 'Trava', 10, 10, 64)))
    const lido = deserializeMap(
      JSON.stringify({ ...base, lockedLayers: ['terreno', 'paredes', 'chao', 7, 'livre_16bcc5fe'], hiddenLayers: ['chao', 'objetos', null] }),
    )
    expect(lido.lockedLayers).toEqual(['paredes'])
    expect(lido.hiddenLayers).toEqual(['objetos'])
    // Só com valor que não é das 9: nada travado, nada oculto.
    const soTerreno = deserializeMap(JSON.stringify({ ...base, lockedLayers: ['terreno'], hiddenLayers: ['terreno'] }))
    expect(soTerreno.lockedLayers).toEqual([])
    expect(soTerreno.hiddenLayers).toEqual([])
  })

  it('valor torto é descartado, nunca recusa o mapa', () => {
    const base = JSON.parse(serializeMap(createEmptyMap('m-torto', 'Torto', 10, 10, 64)))
    const torto = {
      ...base,
      ocultasDoJogador: [1, 'tokens', 'livre_', 'grid', 'livre_405a3564', null],
      opacidadeDasCamadas: { tokens: 2, salas: 0.25, foo: 0.1, paredes: 'meio', livre_405a3564: 1 },
      versaoDasCamadas: 3,
      props: [{ ...objeto, camada: 5 }, { ...objeto, id: 'o2', camada: 'decoracao' }, { ...objeto, id: 'o3', camada: 'livre de espaço' }],
      carimbos: [{ ...carimbo, camada: { x: 1 } }, { ...carimbo, id: 'c2', camada: 'terreno' }],
    }
    const lido = deserializeMap(JSON.stringify(torto))
    expect(lido.ocultasDoJogador).toEqual(['tokens', 'livre_405a3564'])
    expect(lido.opacidadeDasCamadas).toEqual({ salas: 0.25, livre_405a3564: 1 })
    expect('versaoDasCamadas' in lido).toBe(false)
    expect(lido.props.map((p) => ('camada' in p ? p.camada : 'ausente'))).toEqual(['ausente', 'decoracao', 'ausente'])
    expect((lido.carimbos ?? []).map((c) => ('camada' in c ? c.camada : 'ausente'))).toEqual(['ausente', 'terreno'])

    const formaErrada = deserializeMap(JSON.stringify({ ...base, ocultasDoJogador: 'tokens', opacidadeDasCamadas: [0.5] }))
    expect('ocultasDoJogador' in formaErrada).toBe(false)
    expect('opacidadeDasCamadas' in formaErrada).toBe(false)
  })

  it('valor torto: camada que não é id some de TODA entidade e do telhado da sala (a chave sai); id válido fica', () => {
    const base = JSON.parse(serializeMap(createEmptyMap('m-torto-todos', 'Torto', 10, 10, 64)))
    const tortas: unknown[] = [5, 'Covil do Lich', { id: 'tokens' }, null, true]
    function cinco<T extends { id: string }>(item: T): object[] {
      return [...tortas.map((camada, i) => ({ ...item, id: `${item.id}-t${i}`, camada })), { ...item, id: `${item.id}-ok`, camada: 'livre_405a3564' }]
    }
    const salas = [...tortas, 'telhados'].map((camadaDoTelhado, i) => ({ ...regiao, id: `sala${i}`, room: { shape: 'rect', name: 'Sala', camadaDoTelhado } }))
    const entrada = {
      walls: [...cinco(parede), ...cinco(porta)],
      regions: [...cinco(regiao), ...salas],
      stairs: cinco(escada),
      drawings: [...cinco(rabisco), ...cinco(texto), ...cinco(caminho)],
      floor: cinco(peca),
      lines: cinco(linha),
      markers: cinco(marcador),
      lights: cinco(luz),
      tokens: cinco(ficha),
      pins: cinco(pino),
    }
    const lido = deserializeMap(JSON.stringify({ ...base, ...entrada }))
    const porTipo: [string, readonly { id: string; camada?: unknown }[], number][] = [
      ['walls', lido.walls, entrada.walls.length],
      ['regions', lido.regions, entrada.regions.length],
      ['stairs', lido.stairs, entrada.stairs.length],
      ['drawings', lido.drawings, entrada.drawings.length],
      ['floor', lido.floor, entrada.floor.length],
      ['lines', lido.lines, entrada.lines.length],
      ['markers', lido.markers, entrada.markers.length],
      ['lights', lido.lights, entrada.lights.length],
      ['tokens', lido.tokens, entrada.tokens.length],
      ['pins', lido.pins, entrada.pins.length],
    ]
    for (const [nome, itens, tamanho] of porTipo) {
      expect(itens, nome).toHaveLength(tamanho)
      const lidas = itens.map((item) => `${item.id}:${'camada' in item ? String(item.camada) : 'ausente'}`)
      expect(lidas, nome).toEqual(itens.map((item) => `${item.id}:${item.id.endsWith('-ok') ? 'livre_405a3564' : 'ausente'}`))
    }
    const telhados = lido.regions.filter((r) => r.id.startsWith('sala')).map((r) => (r.room !== undefined && 'camadaDoTelhado' in r.room ? r.room.camadaDoTelhado : 'ausente'))
    expect(telhados).toEqual(['ausente', 'ausente', 'ausente', 'ausente', 'ausente', 'telhados'])
    // E nada torto volta ao disco.
    const disco = serializeMap(lido)
    expect(disco).not.toContain('Covil do Lich')
    expect(disco).not.toMatch(/"camada(DoTelhado)?":\s*(5|null|true|\{)/)
  })

  it('ocultasDoJogador só com itens tortos FALHA FECHADA: vira ausente (segue hiddenLayers), nunca [] = "o jogador vê tudo"', () => {
    const base = JSON.parse(serializeMap(createEmptyMap('m-fechada', 'Fechada', 10, 10, 64)))
    for (const torta of [[1, null], ['camada_futura'], [{ id: 'tokens' }, 'livre de espaço']]) {
      const lido = deserializeMap(JSON.stringify({ ...base, hiddenLayers: ['tokens'], ocultasDoJogador: torta }))
      expect('ocultasDoJogador' in lido, JSON.stringify(torta)).toBe(false)
      expect(lido.hiddenLayers).toEqual(['tokens'])
    }
    // Lista vazia de verdade é escolha do mestre (nada oculto dos jogadores) e fica.
    expect(deserializeMap(JSON.stringify({ ...base, ocultasDoJogador: [] })).ocultasDoJogador).toEqual([])
    // Descarte parcial mantém os válidos.
    expect(deserializeMap(JSON.stringify({ ...base, ocultasDoJogador: ['camada_futura', 'salas'] })).ocultasDoJogador).toEqual(['salas'])
  })
})

describe('camadas na aventura (adventure.json)', () => {
  const aventura: Adventure = {
    version: 1,
    id: 'adv_1',
    name: 'Aventura',
    startSceneId: 'c1',
    scenes: [{ id: 'c1', name: 'Cena', file: 'scenes/c1/map.json' }],
  }

  it('aventura de antes continua sem a chave', () => {
    const json = serializeAdventure(aventura)
    expect(serializeAdventure(parseAdventure(json))).toBe(json)
    expect(json).not.toContain('camadas')
  })

  it('o modelo de camadas faz round-trip sem mudar ADVENTURE_VERSION', () => {
    const comModelo: Adventure = { ...aventura, camadas: { ordem: [{ id: 'chao' }, { id: 'livre_0e41e1c8', nome: 'Armadilhas' }, { id: 'tokens' }] } }
    const json = serializeAdventure(comModelo)
    expect(serializeAdventure(parseAdventure(json))).toBe(json)
    expect(parseAdventure(json).version).toBe(1)
  })

  it('entrada torta ou repetida sai; forma errada vira ausente', () => {
    const torto = { ...aventura, camadas: { ordem: [{ id: 'chao' }, { id: 'chao' }, { id: 'nada' }, 7, { id: 'livre_1cbccf70', nome: 3 }, { id: 'tokens', nome: 'Fichas' }] } }
    expect(parseAdventure(JSON.stringify(torto)).camadas).toEqual({ ordem: [{ id: 'chao' }, { id: 'livre_1cbccf70' }, { id: 'tokens', nome: 'Fichas' }] })
    expect('camadas' in parseAdventure(JSON.stringify({ ...aventura, camadas: 'tudo' }))).toBe(false)
    expect('camadas' in parseAdventure(JSON.stringify({ ...aventura, camadas: { ordem: 'x' } }))).toBe(false)
  })

  it('ordem só com entradas tortas vira ausente, não { ordem: [] }', () => {
    expect('camadas' in parseAdventure(JSON.stringify({ ...aventura, camadas: { ordem: [7, { id: 'nada' }, null, { nome: 'sem id' }] } }))).toBe(false)
  })

  it('nome de camada livre: aparado, no teto de 40 caracteres; em branco depois de aparar descarta a entrada', () => {
    const comprido = 'Covil do Lich e das Catacumbas Esquecidas do Norte'
    const torto = {
      ...aventura,
      camadas: { ordem: [{ id: 'livre_1dbcd103', nome: '  Covil  ' }, { id: 'livre_22bcd8e2', nome: comprido }, { id: 'livre_23bcda75', nome: '   ' }, { id: 'tokens', nome: ' ' }] },
    }
    expect(parseAdventure(JSON.stringify(torto)).camadas).toEqual({
      ordem: [{ id: 'livre_1dbcd103', nome: 'Covil' }, { id: 'livre_22bcd8e2', nome: comprido.slice(0, 40).trimEnd() }, { id: 'tokens' }],
    })
  })
})
