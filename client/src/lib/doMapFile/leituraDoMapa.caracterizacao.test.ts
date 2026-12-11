import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, lerMinigameDoArquivo, serializeMap } from '../mapFile'

/**
 * CARACTERIZAÇÃO da leitura do `map.json` (Fase 3 da arrumação, 11/12/2026):
 * prende o que `deserializeMap` devolve HOJE para um arquivo cheio de campo
 * bom e torto (desafios, documentos, pinos, minigames, salas, portas, paredes,
 * luzes e fichas), antes de os leitores saírem de `mapFile.ts`. Não diz o que
 * é certo: diz o que é igual. Snapshot gravado no código de antes do corte.
 */

const MIDIA = `midia:${'b'.repeat(64)}.ogg`

function mapaCheio(): string {
  const base: Record<string, unknown> = JSON.parse(serializeMap(createEmptyMap('m1', 'Caracterização', 30, 20, 64)))
  return JSON.stringify({
    ...base,
    gridOffset: { x: Number.NaN, y: 3 },
    encaixeNaGrade: { token: true, wall: 'sim', prop: true },
    desafios: [
      {
        id: 'd1',
        nome: 'Meu desafio',
        nomeProprio: true,
        quem: { nome: 'Ziza', tokenId: 't1', acervoId: '' },
        lugar: { tipo: 'ponto', x: 10, y: 20 },
        minigame: { jogo: 'tiro', npc: '  Zé  ', tentativas: 9.6, meta: 'ouro', entrada: 'x' },
        portaLigada: 'porta-1',
        outrosLugares: [{ lugar: { tipo: 'ponto', x: 1, y: 2 }, piso: 2 }, 'torto', { lugar: { tipo: 'objeto', propId: 'p1' } }],
        piso: 1,
        tamanho: 99,
        angulo: 370,
        eraPino: { x: 5, y: 6, kind: 'exclamacao', description: 7, notaDoMestre: 'some', nome: '  Velho  ', minigame: { jogo: 'danca' } },
      },
      { id: 'd1', lugar: { tipo: 'nenhum' }, minigame: { jogo: 'pesca' } },
      { id: '', minigame: { jogo: 'pesca' } },
      { id: 'd2', minigame: { jogo: 'futuro' } },
      { id: 'd3', nome: 'Dança com Dona Ziza', lugar: { tipo: 'objeto', propId: '' }, minigame: { jogo: 'fogo', permitida: 'dificil', premio: { texto: 'x'.repeat(500) } }, tamanho: -1, angulo: 0 },
      { id: 'd4', quem: { nome: 'Outro' }, lugar: 'torto', minigame: { jogo: 'bolha', cenario: 'nada', entrada: 'pino', permitida: 'escolha' } },
      { id: 'd5', minigame: { jogo: 'alavanca', cena: 'desconhecida', tempo: 100, dificuldade: 'nada' } },
      { id: 'd6', minigame: { jogo: 'puzzle', modelo: 'lixo' }, progressoDoPuzzle: { lixo: true } },
      {
        id: 'd7',
        minigame: {
          jogo: 'danca',
          npc: 'Lu',
          permitida: 'expert',
          notaMin: 'Z',
          premio: { tipo: 'item', texto: 'Chave' },
          consequencia: 'torta',
          musica: { tipo: 'arquivo', midia: MIDIA, nome: 'Forró', bpm: 120, primeiraBatida: 0.1, fase4: 1, duracaoS: 60, coreografias: { diversao: [{ t: 1, lane: 2, len: 0, sub: 8 }, { t: -1 }], expert: [] } },
        },
      },
      { id: 'd8', minigame: { jogo: 'pesca', lances: 0.2, lago: 3, premio: { texto: 4 } } },
    ],
    documentos: [
      { id: 'doc-1', docId: 'doc-a', lugar: { tipo: 'ponto', x: 1, y: 1 }, depois: 'some', pego: { por: '   ', em: 1000 }, piso: 2, tamanho: 1 },
      { id: 'doc-1', docId: 'doc-a', lugar: { tipo: 'ponto', x: 2, y: 2 } },
      { id: 'doc-2', docId: 'doc-b', lugar: { tipo: 'objeto', propId: 'p9' }, depois: 'x', pego: { por: 'Ana', em: -1 }, tamanho: 3.5 },
      { id: 'doc-3', docId: 'doc-c', lugar: { tipo: 'nenhum' } },
      'lixo',
    ],
    pins: [
      {
        id: 'pin-1',
        x: 1,
        y: 2,
        kind: 'desconhecido',
        icon: 'nada',
        description: 'Desc',
        nome: '  Portão  ',
        image: 5,
        passagem: 'livre',
        mudo: 'sim',
        motivo: 'inventado',
        soChegada: true,
        escadaId: '',
        marco: true,
        lerDePerto: 3,
        semHaste: 1,
        cor: '#ABCDEF',
        escala: 1,
        notaDoMestre: 'apagar',
        minigameVisivel: { jogo: 'danca' },
        escolhas: [],
        chave: 'x',
      },
      { id: 'pin-2', x: 3, y: 4, kind: 'minigame', minigame: { jogo: 'tiro', barraca: 'B' } },
      { id: 'pin-3', x: 5, y: 6, kind: 'exclamacao', quando: 'chegar', chegarCasas: 2, abreAoChegar: true, portaLigada: 'porta-2', aguaLigada: 'agua-1' },
      null,
    ],
    regions: [
      {
        id: 'r1',
        points: [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }],
        room: {
          name: 'Sala',
          rotation: 'torta',
          textoAoEntrar: 12,
          notaDoMestre: 'Nota',
          dark: 'sim',
          dentroVeFora: true,
          foraVeDentro: 1,
          faccao: { x: 1 },
          raioDeVisao: -2,
          chamine: 'x',
          modeloDoTeto: 'inventado',
          corDoTeto: '#123456',
          camadaDoTelhado: 42,
        },
      },
      {
        id: 'r2',
        points: [{ x: 0, y: 0 }, { x: 32, y: 0 }, { x: 32, y: 32 }],
        room: { name: 'Outra', rotation: 45, dark: true, faccao: 'Guarda', raioDeVisao: 4, chamine: true, modeloDoTeto: 'palha', corDoTeto: 'azul' },
      },
    ],
    walls: [
      {
        id: 'w1',
        x1: 0,
        y1: 0,
        x2: 64,
        y2: 0,
        grade: 'x',
        feitio: 'curvo',
        material: 'nada',
        door: { open: true, locked: true, secret: 'sim', opensFrom: 'cima', semEspiar: true, animacao: '???', cor: '#FFAA00', abreCom: 7, fechadura: { lixo: 1 }, porEstado: 'torta' },
      },
      { id: 'w2', x1: 0, y1: 64, x2: 64, y2: 64, grade: true, feitio: 'linha', door: { open: false, locked: false, kind: 'dupla', opensFrom: 'left', secret: true, abreCom: 'Chave dourada', cor: 'verde' } },
    ],
    lights: [
      { id: 'l1', x: 1, y: 1, radius: 3, apagada: 'sim', acesaEm: ['noite', 'nada'], porEstado: { lixo: true } },
      { id: 'l2', x: 2, y: 2, radius: 4, apagada: true },
    ],
    concealZones: [{ id: 'z1', points: [], porEstado: 'torta' }],
    tokens: [
      { id: 't1', x: 1, y: 1, name: 'Ficha', moedas: 'muitas', veiculo: { lixo: true } },
      { id: 't2', x: 2, y: 2, name: 'Outra', moedas: { ouro: 3 } },
    ],
  })
}

describe('caracterização: leitura do map.json', () => {
  it('o mapa cheio de campo bom e torto abre igual ao de antes do corte', () => {
    const json = mapaCheio()
    const lido = deserializeMap(json)
    expect(deserializeMap(json)).toEqual(lido)
    expect(lido).toMatchSnapshot()
  })

  it('a gravação do mapa lido é estável', () => {
    const primeira = serializeMap(deserializeMap(mapaCheio()))
    expect(serializeMap(deserializeMap(primeira))).toBe(primeira)
    expect(primeira).toMatchSnapshot()
  })

  it('lerMinigameDoArquivo: cada jogo, o torto e o desconhecido', () => {
    const entradas: unknown[] = [
      null,
      [],
      'danca',
      { jogo: 'futuro' },
      { jogo: 'danca' },
      { jogo: 'pesca', lances: 7, entrada: 'mestre' },
      { jogo: 'tiro', tentativas: 'x' },
      { jogo: 'fogo', entrada: 'pino', floresta: '  Mata  ' },
      { jogo: 'bolha', consequencia: { texto: 'y'.repeat(400) } },
      { jogo: 'alavanca', tempo: 20, lugar: 'Ponte' },
      { jogo: 'puzzle' },
    ]
    expect(entradas.map((entrada) => lerMinigameDoArquivo(entrada))).toMatchSnapshot()
  })
})
