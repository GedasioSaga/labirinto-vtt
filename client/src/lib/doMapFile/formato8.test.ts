/**
 * O FORMATO 8 DO MAPA (22/12/2026): cada campo novo sobe o `versaoDoFormato` para 8 e volta igual do arquivo; o mapa sem
 * nenhum deles continua com o número e o texto de antes; o valor torto sai sozinho.
 */
import { describe, expect, it } from 'vitest'
import type { Carimbo, Light, MapData, Prop, Region, Token, Wall } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { comMapaNovo } from '../mapaNovo'

const base = (): MapData => createEmptyMap('m_torre', 'Torre', 640, 640, 64)
const formatoGravado = (texto: string): unknown => JSON.parse(texto).versaoDoFormato
const quadrado = [{ x: 0, y: 0 }, { x: 256, y: 0 }, { x: 256, y: 256 }, { x: 0, y: 256 }]

const FICHA: Token = { id: 'guarda', characterId: null, name: 'Guarda', x: 96, y: 96, size: 1, image: null }
const OBJETO: Prop = { id: 'mesa', src: '', x: 128, y: 128, width: 128, height: 64, linkedMapPath: null, mobilia: 'mesa' }
const PAREDE: Wall = { id: 'muro', x1: 0, y1: 0, x2: 256, y2: 0, blocksLight: true, blocksMove: true, door: null }
const JANELA: Wall = { id: 'janela', x1: 0, y1: 0, x2: 0, y2: 128, blocksLight: false, blocksMove: true, door: null, janela: true }
const LUZ: Light = { id: 'tocha', x: 64, y: 64, radius: 192, color: '#ffcc88', intensity: 0.8 }
const CARIMBO: Carimbo = { id: 'pedras', tipo: 'pedras', x: 96, y: 96, tamanho: 64, giro: 0 }

const SALA: Region = { id: 'sala', points: quadrado, tag: '', fillColor: '#8899aa', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' } }

/** Um campo por linha, sempre com valor fora do padrão: leitor que troca pelo padrão cai no vermelho. */
const CASOS: readonly (readonly [string, () => Partial<MapData>])[] = [
  ['sombras', () => ({ sombras: { ligado: true, pe: { largura: 0.8, forca: 0.55 }, sol: { modo: 'fixo', direcao: 210, comprimento: 1.2, desfoque: 0.12, forca: 0.35 }, fichas: { ligado: false, forca: 0.45 }, luzes: { ligado: true, forca: 0 } } })],
  ['luzViva', () => ({ luzViva: { realce: { ligado: true, valor: 60 }, brilho: { ligado: false, valor: 35 }, janelas: { ligado: true, valor: 80 }, anoitecer: { ligado: true, valor: 8 } } })],
  ['bordas', () => ({ bordas: { semente: 4242, beira: { ligado: true, valor: 70, folhas: false }, parede: { ligado: true, valor: 55, teias: false }, encontro: { ligado: true, valor: 60, texturas: { grama: 'quebrada', conves: 'reta' } }, margem: { ligado: false, valor: 40, pedras: false } } })],
  ['coberturas', () => ({ coberturas: { telhado: { ligado: true, forca: 85 }, copa: { ligada: true, forca: 90, clareira: 4 } } })],
  ['visualDasFichas', () => ({ visualDasFichas: { ligado: true, moldura: 'ferro', grossura: 130, sai: 40, segundaBarra: { ligada: true, recurso: 'sp', soMestre: true } } })],
  ['golpes', () => ({ golpes: { quais: 'todos', tamanho: 3 } })],
  ['efeitosNasFichas', () => ({ efeitosNasFichas: { visao: true, luz: true } })],
  ['movement.terreno', () => ({ movement: { maxStepCells: 7, tokensOccupy: true, terreno: { agua: 2.5, escalar: 3 } } })],
  ['movement.terreno vazio', () => ({ movement: { terreno: {} } })],
  ['ficha.movimento', () => ({ tokens: [{ ...FICHA, movimento: { jeito: 'voar', altura: 2.5, doDono: ['nadar', 'voar'] } }] })],
  ['ficha.moldura', () => ({ tokens: [{ ...FICHA, moldura: { id: 'osso', sai: false } }] })],
  ['ficha.areas em linha com diagonal', () => ({ tokens: [{ ...FICHA, areas: [{ id: 'raio', nome: 'Raio', cor: '#aa3311', forca: 0.35, forma: { tipo: 'linha', alcance: 4, diagonal: true } }] }] })],
  ['ficha.areas', () => ({ tokens: [{ ...FICHA, areas: [{ id: 'olho', nome: 'Olho do capitão', cor: '#aa3311', forca: 0.35, forma: { tipo: 'leque', casas: 3 }, gira: true, paredes: true, secret: true }] }] })],
  ['objeto.alturaDaSombra', () => ({ props: [{ ...OBJETO, alturaDaSombra: 3.5 }] })],
  ['objeto.emCima', () => ({ props: [{ ...OBJETO, emCima: true }] })],
  ['objeto.desgaste', () => ({ props: [{ ...OBJETO, desgaste: 'queimado' }] })],
  ['parede.alturaDaSombra', () => ({ walls: [{ ...PAREDE, alturaDaSombra: 1.25 }] })],
  ['parede.janelaDePerto', () => ({ walls: [{ ...JANELA, janelaDePerto: 3 }] })],
  ['luz.forma', () => ({ lights: [{ ...LUZ, forma: { claro: 40, cone: 90, giro: 45 } }] })],
  ['carimbo.alturaDaSombra zero', () => ({ carimbos: [{ ...CARIMBO, alturaDaSombra: 0 }] })],
  ['carimbo.copa', () => ({ carimbos: [{ ...CARIMBO, copa: true }] })],
  ['sala.custoDeAndar', () => ({ regions: [{ ...SALA, custoDeAndar: 1.5 }] })],
  ['sala.estadoDoInterior', () => ({ regions: [{ ...SALA, estadoDoInterior: { estado: 'queimada', forca: 70, vez: 2, sujeira: false, mexidas: [OBJETO], tiradas: [{ ...OBJETO, id: 'banco' }], postas: [{ kind: 'prop', id: 'entulho-1' }] } }] })],
]

describe('formato 8: o visual novo no arquivo do mapa', () => {
  it('cada campo novo grava o 8 e volta igual', () => {
    for (const [nome, campos] of CASOS) {
      const novos = campos()
      const texto = serializeMap({ ...base(), ...novos })
      expect(formatoGravado(texto), nome).toBe(8)
      expect(deserializeMap(texto), nome).toMatchObject(novos)
      expect(serializeMap(deserializeMap(texto)), `${nome}: ler e gravar de novo dá o mesmo texto`).toBe(texto)
    }
  })

  it('o mapa sem campo novo grava o mesmo texto de antes; o que nasce agora grava o 8 e volta igual', () => {
    const antigo: MapData = { ...base(), tokens: [FICHA], props: [OBJETO], walls: [PAREDE, JANELA], lights: [LUZ], carimbos: [CARIMBO], regions: [SALA], movement: { maxStepCells: 7 } }
    // O leitor completa os campos de sempre na primeira leitura; daí em diante o texto não muda mais.
    const texto = serializeMap(deserializeMap(serializeMap(antigo)))
    expect(formatoGravado(texto)).toBeUndefined()
    expect(serializeMap(deserializeMap(texto))).toBe(texto)
    const novo = serializeMap(comMapaNovo(deserializeMap(texto)))
    expect(formatoGravado(novo)).toBe(8)
    expect(serializeMap(deserializeMap(novo))).toBe(novo)
  })

  it('valor torto e marca que é só do recorte saem sozinhos, e o resto do mapa abre', () => {
    const bruto = JSON.parse(serializeMap({ ...base(), tokens: [FICHA], props: [OBJETO], walls: [PAREDE], lights: [LUZ], regions: [SALA] }))
    Object.assign(bruto, { sombras: 'forte', luzViva: 7, bordas: [], coberturas: null, visualDasFichas: 'ouro', golpes: { quais: 'alguns' }, fundoDoJogador: true, efeitosNasFichas: {}, bordasVistas: [{ id: 'b' }], areasVistas: [{ id: 'area-0' }] })
    Object.assign(bruto.tokens[0], { movimento: { jeito: 'teleportar' }, moldura: { id: 'plastico' }, areas: [{ nome: 'sem id' }], molduraNaTela: { id: 'ouro', grossura: 100, sai: 0 }, segundaBarra: { proporcao: 1, tom: 'azul' } })
    Object.assign(bruto.props[0], { alturaDaSombra: 'alta', video: { midia: 'c:/x.mp4' }, emCima: 'sim', desgaste: 'novo' })
    Object.assign(bruto.walls[0], { alturaDaSombra: null, janelaDePerto: 'perto' })
    Object.assign(bruto.lights[0], { forma: 'cone' })
    Object.assign(bruto.regions[0], { custoDeAndar: 'caro', estadoDoInterior: { estado: 'limpa' } })
    bruto.regions[0].room.tetoAberto = true
    const texto = serializeMap(deserializeMap(JSON.stringify(bruto)))
    expect(formatoGravado(texto)).toBeUndefined()
    for (const chave of ['sombras', 'luzViva', 'bordas', 'coberturas', 'visualDasFichas', 'golpes', 'fundoDoJogador', 'efeitosNasFichas', 'areasVistas', 'movimento', 'moldura', 'segundaBarra', 'alturaDaSombra', 'video', 'emCima', 'desgaste', 'janelaDePerto', 'forma', 'custoDeAndar', 'estadoDoInterior', 'tetoAberto']) {
      expect(texto, chave).not.toContain(`"${chave}`)
    }
  })
})
