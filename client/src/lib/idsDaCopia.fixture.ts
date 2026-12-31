import { buildRoomFromDraft } from './drawingFactory'
import { createEmptyMap } from './mapFactory'
import { padraoDoJogo } from '../minigames/registro'
import { estatuasPadrao } from '../puzzles/estatuas/estatuas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import type { MapData } from '../types/map'

/**
 * UMA CENA EM QUE TUDO APONTA PARA TUDO (bugs 11 e 37, 22/12/2026): cada campo do mapa que guarda o id de uma sala,
 * parede, objeto, luz, ficha, desenho ou pino está preenchido, e todo id desses começa por `velho-`. Copiada a cena, um
 * `velho-` que sobrar é um campo que aponta para coisa que a cópia não tem. CAMPO NOVO QUE GUARDE UM ID ENTRA AQUI.
 */
export function cenaQueApontaParaTudo(): MapData {
  const sala = buildRoomFromDraft('velho-sala', ['velho-p0', 'velho-porta', 'velho-p2', 'velho-p3'], { x: 100, y: 100 }, { x: 500, y: 500 })
  const quarto = buildRoomFromDraft('velho-quarto', ['velho-q0', 'velho-q1', 'velho-q2', 'velho-q3'], { x: 150, y: 150 }, { x: 250, y: 250 })
  const sempre = { ligado: true as const }
  const objeto = (id: string, x: number): MapData['props'][number] => ({ id, src: '', x, y: 300, width: 50, height: 50, linkedMapPath: null })
  const automacao: NonNullable<MapData['props'][number]['automacao']> = {
    quem: 'sozinho',
    soDePerto: true,
    deNovo: 'volta',
    travaS: 2,
    efeitos: [
      { ...sempre, tipo: 'porta', valor: 'abrir', alvo: 'velho-porta' },
      { ...sempre, tipo: 'luz', valor: 'acender', alvo: 'velho-luz' },
      { ...sempre, tipo: 'comporta', valor: 'abrir', alvo: 'velho-objeto' },
      { ...sempre, tipo: 'versao', valor: 'aberta', alvo: 'velho-objeto' },
      { ...sempre, tipo: 'ralo', valor: 'sugar', alvo: 'velho-objeto' },
      { ...sempre, tipo: 'perigo', valor: 'por', perigo: 'vapor', alvo: 'velho-sala' },
      { ...sempre, tipo: 'esteira', valor: 'avancar', rodadas: 1, cadaS: 1, alvo: 'velho-sala' },
      { ...sempre, tipo: 'avisar', valor: 'sala', frase: 'Um estalo.', alvo: 'velho-quarto' },
    ],
  }
  const puzzle = padraoDoJogo('puzzle')
  const noMapa = { estatuas: [{ propId: 'velho-estatua', x: 350, y: 300 }], marcas: [{ propId: 'velho-marca', estatua: 'velho-estatua' }] }
  const galeria = { ...puzzle, puzzle: { ...puzzle.puzzle, futuro: { ...estatuasPadrao(7), noMapa } } }
  const pino = (id: string): MapData['pins'][number] => ({ id, kind: 'alavanca', x: 320, y: 320, description: '', image: null })
  return {
    ...createEmptyMap('map_original', 'Cripta', 20, 20, 50),
    regions: [
      { ...sala.region, room: { shape: 'rect', name: 'Cripta' }, planta: { tipo: 'familia', estrategia: 'hallCentral', vez: 1, comodos: [] } },
      {
        ...quarto.region,
        parentId: 'velho-sala',
        room: { shape: 'rect', name: 'Quarto' },
        estadoDoInterior: {
          estado: 'saqueada', forca: 60, vez: 1,
          mexidas: [{ ...objeto('velho-objeto', 300), planta: { casa: 'velho-sala' }, automacao }],
          tiradas: [{ ...objeto('tirada', 310), planta: { casa: 'velho-sala' } }],
          postas: [{ kind: 'prop', id: 'velho-marca' }],
        },
      },
    ],
    walls: [
      ...sala.walls.map((w) => (w.id === 'velho-porta' ? { ...w, door: { open: false, locked: false, kind: 'normal' as const } } : w)),
      ...quarto.walls,
      { id: 'velho-divisoria', x1: 300, y1: 100, x2: 300, y2: 500, blocksLight: true, blocksMove: true, door: null, planta: { casa: 'velho-sala', assinatura: 'a' } },
    ],
    props: [{ ...objeto('velho-objeto', 300), planta: { casa: 'velho-sala' }, automacao }, objeto('velho-estatua', 350), objeto('velho-marca', 400)],
    drawings: [{ id: 'velho-desenho', kind: 'rect', x: 0, y: 0, w: 50, h: 50, color: '#000000', width: 2, filled: true, fillAlpha: 1 }],
    lights: [{ id: 'velho-luz', x: 300, y: 300, radius: 100, color: '#ffffff', intensity: 1, attachedTokenId: 'velho-guarda' }],
    tokens: [
      {
        id: 'velho-guarda', characterId: null, name: 'Guarda', x: 300, y: 300, size: 1, image: null, npc: true,
        vida: {
          sala: 'velho-sala',
          jeito: 'guarda',
          dia: {
            dia: { faz: 'passeia', onde: { t: 'sala', id: 'velho-quarto' } },
            tarde: { faz: 'trabalha', onde: { t: 'movel', id: 'velho-objeto', x: 300, y: 320 } },
            noite: { faz: 'dorme', onde: { t: 'ponto', x: 200, y: 200 } },
          },
        },
      },
    ],
    pins: [
      { ...pino('velho-alavanca'), automacao, portaLigada: 'velho-porta', presoA: 'velho-guarda' },
      { ...pino('velho-catraca'), kind: 'exclamacao', cabineContinua: 'velho-alavanca', segredo: { resposta: '123', forma: 'teclado', abrePorta: 'velho-porta' }, passe: { fichas: ['velho-guarda'] }, minigame: galeria },
      // O PINO DE INTENÇÃO: a sala em que se entra, o pino usado antes, para quem é e o alvo de um bloco.
      {
        ...pino('velho-placa'),
        kind: 'exclamacao',
        estilo: { intencao: 'algo', forma: 'alfinete', material: 'esmalte', icone: 'exclamacao' },
        regra: { soPara: ['velho-guarda'], frases: [{ id: 'f1', ligada: true, quando: { tipo: 'entrar', area: 'velho-quarto' }, lista: automacao }, { id: 'f2', ligada: true, quando: { tipo: 'depois', pino: 'velho-catraca' }, lista: { ...automacao, efeitos: [{ ligado: true, alvo: 'velho-sala', tipo: 'revelar', valor: 'revelar' }] } }] },
      },
    ],
    trilhasDePinos: [{ id: 'trilha', nome: 'Pistas', cor: '#b4473d', mostrar: 'fio', passos: [{ pinId: 'velho-placa', n: 1 }] }],
    texturas: [
      { id: 't1', tipo: 'sala', regiao: 'velho-sala' },
      { id: 't2', tipo: 'balde', textura: 'pedra', forca: 1, alvo: { tipo: 'regiao', id: 'velho-sala' } },
      { id: 't3', tipo: 'esvaziar', alvo: { tipo: 'desenho', id: 'velho-desenho' } },
    ],
    hazards: [{ id: 'fogo', kind: 'fogo', roomIds: ['velho-sala', 'velho-quarto'] }],
    perigos: [{ id: 'incendio', tipo: 'fogo', salas: ['velho-sala'], cinzas: ['velho-quarto'] }],
    gatilhos: [{ id: 'g', kind: 'armadilha', regionId: 'velho-quarto', revealed: false }],
    conveyors: [{ id: 'c', roomId: 'velho-sala', direction: 'norte', stepCells: 2 }],
    gente: [{ id: 'gente', sala: 'velho-sala', quantidade: 24 }],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'velho-sala' }, moradores: 3, camas: ['velho-objeto#0', '', 'velho-objeto#1'] }], lojas: [{ id: 'loja-1', lugar: { sala: 'velho-sala' }, balcao: 'velho-objeto', banca: 'velho-catraca', ficha: 'velho-guarda' }] },
    lugares: [{
      id: 'circo', tipo: 'circo', tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: 7, x: 0, y: 0, largura: 500, altura: 500, placa: 'velho-objeto',
      pecas: [{ tipo: 'sala', id: 'velho-sala' }, { tipo: 'parede', id: 'velho-porta' }, { tipo: 'objeto', id: 'velho-marca' }],
    }],
    basesDaMarinha: [{
      id: 'forte', nome: 'Forte', tipo: 'simples', jeito: 'fortim', tamanho: 'normal', faixa: '#2f5d9b', telhado: '#3b6ea8', emblema: 'nosso', canhoesDeQuem: 'grupo', entorno: 'mar', hora: 'dia', guarnicao: 4,
      estado: 'nova', entrada: 0, semente: 7, x: 0, y: 0, largura: 500, altura: 500, marca: 'x', placa: 'velho-objeto', pecas: [{ tipo: 'sala', id: 'velho-sala' }, { tipo: 'objeto', id: 'velho-marca' }],
    }],
    megaestruturas: [{
      id: 'torre', nome: 'Torre', tipo: 'torreFabrica', tamanho: 'media', andares: 4, material: 'ferro', cor: '#8a5a3c', estado: 'funcionando', mexe: { ligado: true, forca: 1, velocidade: 1 }, canhoes: 2, canhoesDeQuem: 'grupo', chamines: 5,
      hora: 'dia', gente: 12, entrada: 0, semente: 7, x: 0, y: 0, largura: 500, altura: 500, marca: 'x', placa: 'velho-objeto', pecas: [{ tipo: 'sala', id: 'velho-sala' }, { tipo: 'objeto', id: 'velho-marca' }, { tipo: 'ficha', id: 'velho-guarda' }],
    }],
    alturas: [{ grade: 50, proximo: 2, formas: [{ id: 'muralha-velho-objeto', tipo: 'muralha', objeto: 'velho-objeto', altura: 3, altos: [[[0, 0], [4, 0], [4, 4]]] }], cara: CARA_PADRAO }],
    bancasDaFeira: [{ sala: 'velho-sala', pedidas: 1, ids: ['velho-objeto'] }],
    festaNoMapa: [{ sala: 'velho-sala', pecas: [{ papel: 'palco', id: 'velho-objeto' }], pedidas: { palco: true, roda: 'nada', bandeirinhas: 0, lanternas: 0, musicos: 0 } }],
    arrumacoesGuardadas: [
      { evento: 'feira', sala: 'velho-quarto', props: [], feira: { sala: 'velho-quarto', pedidas: 1, ids: ['velho-objeto'] } },
      { evento: 'festa', sala: 'velho-quarto', props: [], festa: { sala: 'velho-quarto', pecas: [{ papel: 'roda', id: 'velho-objeto' }], pedidas: { palco: false, roda: 'mastro', bandeirinhas: 0, lanternas: 0, musicos: 0 } } },
    ],
    aguas: [{ id: 'agua', tipo: 'lago', pontos: sala.region.points, cor: '#2f6f8f', reto: true, parada: true, enchente: { sala: 'velho-sala', de: 0, ate: 100, segundos: 60 } }],
    plataformas: [{ id: 'elevador', x: 200, y: 200, largura: 50, altura: 50, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira', sala: 'velho-sala' }],
    vidaDaCena: { estranha: 'proibida', proibidas: ['velho-quarto'] },
    documentos: [{ id: 'papel', docId: 'doc', lugar: { tipo: 'objeto', propId: 'velho-objeto' }, depois: 'fica' }],
    desafios: [
      {
        id: 'galeria',
        nome: 'Galeria',
        lugar: { tipo: 'objeto', propId: 'velho-objeto' },
        portaLigada: 'velho-porta',
        quem: { nome: 'Guarda', tokenId: 'velho-guarda' },
        outrosLugares: [{ lugar: { tipo: 'objeto', propId: 'velho-marca' } }],
        minigame: galeria,
      },
    ],
  }
}
