/** OS SEIS ESTILOS: o mesmo mundo, seis jeitos de pintar. Tudo o que muda entre eles está aqui; o pintor só obedece. */
import type { EstiloDoMundo, TemaDoReino } from '../../types/mapa/mundo'
import type { Jeito } from '../../regras/mundo/rotulos'
import type { EstiloDoPintor, VisualDoTema } from './tipos'

const TITULOS: Jeito['letra'] = { reino: 'titulo', capital: 'titulo', lugar: 'antiga', mar: 'antigaItalica', serra: 'antiga', regiao: 'antigaItalica', rio: 'antigaItalica' }
const ANTIGAS: Jeito['letra'] = { reino: 'antiga', capital: 'antiga', lugar: 'antiga', mar: 'antigaItalica', serra: 'antiga', regiao: 'antigaItalica', rio: 'antigaItalica', ruina: 'antigaItalica', misterio: 'antigaItalica', torre: 'antigaItalica', templo: 'antigaItalica' }

export const ESTILOS: Record<EstiloDoMundo, EstiloDoPintor> = {
  ilustrado: {
    nome: 'Ilustrado', dica: 'Serras, matas, castelos e penhascos desenhados um a um',
    base: 'clima', relevo: 'desenhado', matas: true, marcos: 'desenho', penhasco: 6.5, moldura: 'ouro', rosa: 'ouro', caixa: 'ouro', bonito: true,
    chao: ['', '#e6eef2', '#a3a98f', '#6f8a5a', '#7f9b4c', '#aab45e', '#c2ae5c', '#dfb873', '#5a8a45', '#6c8055', '#83759f', '#54484a'],
    mata: ['', '#7f9aa6', '#5f7a62', '#3f6248', '#44702f', '#5c8038', '#7f8c3a', '#8f9a4a', '#2a6432', '#4f6e44', '#8a5cb0', '#5a4a46'],
    mar: { fundo: '#0b1f30', meio: '#12374c', raso: '#2a7486', beira: '#7fd0d2', onda: '#5f93a3' }, rio: '#5fb0c6', rioBorda: '#1f4c55', estrada: '#ecd9a6', estradaBorda: '#4b3a22', fronteira: '#fff1c9', rota: '#a9d3dc',
    letra: TITULOS, maiusculas: { reino: true, capital: false, serra: false }, tamanho: { capital: 15.5, cidade: 12.5, porto: 12.5, fortaleza: 11, ruina: 11, misterio: 11, vila: 10.5 },
    tinta: { reino: ['#fff6dc', 'rgba(20,18,14,0.8)'], mar: ['#b9d6df', 'rgba(6,20,32,0.55)'], serra: ['#fbf3df', 'rgba(24,20,24,0.85)'], regiao: ['#fff4d2', 'rgba(26,30,18,0.8)'], rio: ['#d5f0f5', 'rgba(16,40,46,0.85)'], lugar: ['#fff8e6', 'rgba(20,18,16,0.88)'] }, placa: true, texto: '#e2c27c', papel: 'rgba(8,20,31,0.86)',
  },
  pergaminho: {
    nome: 'Pergaminho', dica: 'Papel velho, costa em linhas e serras sombreadas',
    base: 'papel', relevo: 'sombra', marcos: 'simbolo', linhasDaCosta: true, moldura: 'queimada', rosa: 'tinta', caixa: 'papel',
    chao: ['', '#a9a28c', '#978c72', '#877e61', '#847c59', '#938a62', '#a18d62', '#b09468', '#767453', '#7c775b', '#83735f', '#6e6151'],
    mar: { fundo: '#e6c394', meio: '#e6c394', raso: '#edd0a3', beira: '#f3ddb4', onda: '#b08a5c' }, rio: '#46616b', rioBorda: '#3a4a4c', estrada: '#5a3b22', estradaBorda: null, fronteira: '#f2e2b8', rota: '#8a5f38', costa: '#2a211a',
    letra: ANTIGAS, maiusculas: { reino: true, capital: true, serra: false }, tamanho: { capital: 13.5, cidade: 13.5, porto: 13.5, vila: 12, ruina: 12.5, misterio: 12.5, fortaleza: 12.5 },
    tinta: { reino: ['#f6ead0', 'rgba(48,40,28,0.72)'], mar: ['#6b4a2c', 'rgba(240,212,166,0.7)'], serra: ['#f3e6c8', 'rgba(50,42,30,0.75)'], regiao: ['#efe0bd', 'rgba(56,48,34,0.7)'], rio: ['#dfe6dc', 'rgba(48,52,46,0.75)'], lugar: ['#fbf1da', 'rgba(44,36,26,0.9)'] }, texto: '#2c2118', papel: '#ecc995',
  },
  tematico: {
    nome: 'Reinos temáticos', dica: 'Cada reino com a cor, o relevo e o ícone do seu tema',
    base: 'tema', relevo: 'desenhado', matas: true, marcos: 'desenho', penhasco: 5, moldura: 'ouro', rosa: 'ouro', caixa: 'ouro', icones: true, brilhoDeReino: true, bonito: true,
    chao: ['', '#dbe8f0', '#a3a98f', '#5e7a52', '#7c9446', '#a8b25c', '#c4ae5a', '#dcb573', '#437a3b', '#5f7a50', '#8a78aa', '#5a4a48'],
    mata: ['', '#7f9aa6', '#5f7a62', '#3f6248', '#4b742f', '#5c8038', '#7f8c3a', '#8f9a4a', '#2c6a34', '#4f6e44', '#8a5cb0', '#5a4a46'],
    mar: { fundo: '#061c2c', meio: '#0b3044', raso: '#155064', beira: '#4fa3ae', onda: '#3f7484' }, rio: '#6cb6cc', rioBorda: '#1f4c55', estrada: '#ecd9a6', estradaBorda: null, fronteira: null, rota: '#7fb4c0',
    letra: { ...TITULOS, capital: 'antiga' }, maiusculas: { reino: true }, tamanho: { capital: 12.5, cidade: 12, porto: 12, vila: 10.5 },
    tinta: { reino: ['#1d140c', 'rgba(255,248,226,0.55)'], mar: ['#8fb6c2', 'rgba(4,18,28,0.5)'], serra: ['#fbf3df', 'rgba(24,20,24,0.8)'], regiao: ['#fff4d2', 'rgba(26,30,18,0.8)'], rio: ['#e2f4f7', 'rgba(16,40,46,0.85)'], lugar: ['#fff8e6', 'rgba(20,18,16,0.88)'] }, texto: '#dcbf7e', papel: 'rgba(5,20,30,0.88)',
  },
  satelite: {
    nome: 'Satélite pintado', dica: 'O mundo visto do alto, com mar raso, gelo e deserto',
    base: 'clima', relevo: 'sombra', matas: 'mancha', marcos: 'ponto', moldura: 'fina', rosa: 'tinta', caixa: 'azul', natural: true,
    chao: ['', '#f3f7f8', '#b4b39a', '#7d8f62', '#7f9a50', '#a7ad68', '#bfae6e', '#e2c591', '#5c8a45', '#6d8258', '#7d7aa0', '#6a5f58'],
    mata: ['', '#c9d6da', '#8f9a78', '#40603f', '#46692f', '#7a8a45', '#8f9450', '#c9ac74', '#245a2c', '#4c6b43', '#6a4f92', '#4a413d'],
    mar: { fundo: '#2f86bd', meio: '#4a9fd0', raso: '#7cc3e2', beira: '#bfe6f0', onda: '#8fd0ea' }, rio: '#5fb3d6', rioBorda: null, estrada: '#8a5a34', estradaBorda: null, fronteira: '#5e1f1c', rota: '#f2f8ff', costa: '#2c5a60',
    letra: { reino: 'reta', capital: 'reta', lugar: 'reta', mar: 'reta', serra: 'reta', regiao: 'reta', rio: 'reta' }, maiusculas: { reino: true }, tamanho: { capital: 15, cidade: 13, porto: 13, vila: 11.5 },
    tinta: { reino: ['#16264f', 'rgba(255,255,255,0.92)'], mar: ['#ffffff', 'rgba(22,58,100,0.85)'], serra: ['#ffffff', 'rgba(42,34,28,0.9)'], regiao: ['#ffffff', 'rgba(30,44,24,0.88)'], rio: ['#e8f7ff', 'rgba(20,56,92,0.9)'], lugar: ['#ffffff', 'rgba(18,30,58,0.92)'] }, texto: '#16264f', papel: 'rgba(246,250,252,0.93)',
  },
  atlas: {
    nome: 'Atlas', dica: 'Cor pela altitude, grade, estradas e rotas com dias',
    base: 'altitude', relevo: 'suave', marcos: 'simbolo', grade: true, moldura: 'atlas', rosa: null, caixa: 'atlas', cotas: true,
    degraus: [[0, '#97c08c'], [45, '#a9ca97'], [85, '#bdd5a0'], [135, '#d2deac'], [210, '#e6e2b2'], [480, '#e6d199'], [1300, '#d8b67c'], [2100, '#c29766'], [3000, '#a9805c'], [3900, '#cbbfb4'], [4700, '#f4f1ec']],
    mar: { fundo: '#a5d6ea', meio: '#bfe3f0', raso: '#d5eef5', beira: '#e6f6f8', onda: '#a5d6ea' }, rio: '#3f86b0', rioBorda: null, estrada: '#8e3b34', estradaBorda: null, fronteira: '#7a5a86', rota: '#3d5f7c', costa: '#24414f',
    letra: { reino: 'atlas', capital: 'atlas', lugar: 'atlas', mar: 'atlasItalica', serra: 'atlasItalica', regiao: 'atlasItalica', rio: 'atlasItalica', ruina: 'atlasItalica', misterio: 'atlasItalica' }, maiusculas: { reino: true, mar: true, serra: true, capital: true }, tamanho: { capital: 11.5, cidade: 11, porto: 11, vila: 9.6, fortaleza: 10, ruina: 10, misterio: 10, mina: 9.5, torre: 9.5, templo: 9.5 },
    tinta: { reino: ['rgba(60,46,48,0.72)', 'rgba(255,255,250,0.6)'], mar: ['#1f3d57', 'rgba(214,238,245,0.7)'], serra: ['#33241c', 'rgba(250,244,226,0.75)'], regiao: ['#41402e', 'rgba(244,246,226,0.75)'], rio: ['#1f5f8c', 'rgba(240,246,232,0.85)'], lugar: ['#221c1a', 'rgba(252,250,240,0.88)'] }, texto: '#1d1a1a', papel: 'rgba(252,251,244,0.95)',
  },
  politico: {
    nome: 'Político', dica: 'Cada reino numa cor lisa, serras a bico de pena',
    base: 'reino', relevo: 'pena', marcos: 'simbolo', moldura: 'fina', rosa: 'tinta', caixa: 'papel', faixaDeReino: true,
    chao: ['', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc', '#ece3cc'],
    mar: { fundo: '#b7c4cc', meio: '#bfcbd2', raso: '#ccd6da', beira: '#dde4e4', onda: '#9aaab4' }, rio: '#33689a', rioBorda: null, estrada: '#7d4a3a', estradaBorda: null, fronteira: '#6b3f3a', rota: '#5a7488', costa: '#2b2623',
    letra: { ...TITULOS, capital: 'antiga', mar: 'antigaItalica' }, maiusculas: { reino: true, capital: true }, tamanho: { capital: 13, cidade: 12.5, porto: 12.5, vila: 11.5, fortaleza: 12, ruina: 12, misterio: 12 },
    tinta: { reino: ['#2c2030', 'rgba(255,252,240,0.55)'], mar: ['#33526b', 'rgba(220,228,230,0.7)'], serra: ['#3a2a3f', 'rgba(255,252,240,0.78)'], regiao: ['#3c4a2c', 'rgba(255,252,240,0.65)'], rio: ['#24517c', 'rgba(255,252,240,0.8)'], lugar: ['#5a1f1c', 'rgba(255,252,240,0.8)'] }, texto: '#2b2320', papel: 'rgba(243,236,218,0.95)',
  },
}

/** O que cada tema muda no reino, no estilo temático: chão do meio e da beira, pedra, planta, enfeite, contorno e tinta do nome. */
export const VISUAL_DO_TEMA: Record<TemaDoReino, VisualDoTema> = {
  neve: { chao: ['#eef6fa', '#a9c8de'], rocha: 'gelo', planta: 'pinheiro', cor: '#5f8398', mata: 0.42, extra: 'gelinho', corExtra: '#a9cbe2', pico: 1.25, borda: '#c5ecff', casa: 'neve' },
  mata: { chao: ['#a2b45c', '#4c6a2c'], rocha: 'verde', planta: 'copa', cor: '#3f6a2a', mata: 0.95, extra: 'capim', corExtra: '#3f5a24', pico: 0.5, borda: '#b9d86a', casa: 'mata' },
  agua: { chao: ['#58a9d2', '#185284'], rocha: 'fria', planta: 'copa', cor: '#3c8570', mata: 0.2, extra: 'onda', corExtra: '#3a86b8', pico: 0.45, borda: '#6fd2ff', casa: 'agua' },
  areia: { chao: ['#f3cd86', '#c08236'], rocha: 'areia', planta: 'cacto', cor: '#6e7f3a', mata: 0.05, extra: 'duna', corExtra: '#e2ae62', pico: 0.8, borda: '#ffd980', casa: 'areia' },
  fogo: { chao: ['#a8412a', '#3c1614'], rocha: 'cinza', planta: 'seca', cor: '#2a1614', mata: 0.16, extra: 'chama', corExtra: '#e2602a', pico: 1.25, borda: '#ff8648', casa: 'fogo', clara: true, brasa: true },
  tempestade: { chao: ['#7378ae', '#262a54'], rocha: 'fria', planta: 'pinheiro', cor: '#2c3558', mata: 0.2, extra: 'escura', corExtra: '#4a5080', pico: 0.9, borda: '#b9b2ff', casa: 'tempestade', clara: true, raio: true },
  pedra: { chao: ['#b8ae9e', '#5f5850'], rocha: 'rocha', planta: 'pinheiro', cor: '#4a5540', mata: 0.14, extra: 'pedra', corExtra: '#8d8477', pico: 1.5, borda: '#e9dcc4', casa: 'pedra' },
  ar: { chao: ['#efe7d6', '#b0a692'], rocha: 'areia', planta: 'flutuante', cor: '#8fa05c', mata: 0.13, extra: 'nuvem', corExtra: '#ffffff', pico: 0.5, borda: '#fff6dd', casa: 'ar' },
  magia: { chao: ['#b98ac8', '#4f2f6c'], rocha: 'fria', planta: 'copa', cor: '#75418f', mata: 0.55, extra: 'cristal', corExtra: '#c79be6', pico: 0.6, borda: '#eda8ff', casa: 'magia' },
  luz: { chao: ['#ecdc92', '#a98a3a'], rocha: 'verde', planta: 'copa', cor: '#8b9438', mata: 0.36, extra: 'capim', corExtra: '#8a7a34', pico: 0.5, borda: '#fff0ae', casa: 'luz' },
  flor: { chao: ['#ecbcbf', '#9f5566'], rocha: 'verde', planta: 'copa', cor: '#d06a86', mata: 0.6, extra: 'capim', corExtra: '#8f4a5c', pico: 0.5, borda: '#ffc0cf', casa: 'flor' },
  lama: { chao: ['#ab835a', '#4d3420'], rocha: 'areia', planta: 'seca', cor: '#3f2c1c', mata: 0.2, extra: 'junco', corExtra: '#6d6a38', pico: 0.7, borda: '#dea873', casa: 'lama' },
}
