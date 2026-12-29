/**
 * AS CORES das seis rochas. Contidas (pastel, nunca neon) e sem preto puro: o escuro de cada uma é o tom fundo da
 * própria pedra. O ladrilho é o do programa; dele entra só a variação de luz.
 */
export const COR_QUENTE = [1.25, 0.82, 0.42]
export const COR_FRIA = [0.5, 0.86, 1.22]

const AGUA = { agua: [34, 74, 84], raso: [0.62, 0.8, 0.84] }

export const ROCHAS = {
  cinza: {
    nome: 'Cinza', topo: [62, 66, 80], face: [136, 137, 143], funda: [30, 31, 40], chao: [104, 92, 82], chao2: [86, 79, 75], laje: [130, 126, 122], pedra: [150, 152, 157], breu: [5, 5, 8],
    ladrilho: 'caverna-lisa', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.5, ...AGUA,
  },
  parda: {
    nome: 'Parda', topo: [76, 63, 54], face: [156, 131, 107], funda: [40, 30, 26], chao: [124, 104, 82], chao2: [102, 86, 70], laje: [156, 136, 111], pedra: [166, 146, 122], breu: [7, 5, 4],
    ladrilho: 'caverna-de-lascas-cinza', ladrilhoDaLaje: 'caverna-lisa', contraste: 1.1, agua: [44, 74, 72], raso: [0.62, 0.76, 0.7],
  },
  vulcanica: {
    nome: 'Vulcânica', topo: [50, 43, 49], face: [108, 95, 101], funda: [23, 17, 21], chao: [92, 74, 71], chao2: [74, 61, 62], laje: [116, 98, 99], pedra: [112, 98, 100], breu: [7, 4, 5],
    ladrilho: 'pedra-vulcanica', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.5, agua: [48, 66, 74], raso: [0.64, 0.74, 0.76],
  },
  gelo: {
    nome: 'Gelo', topo: [104, 128, 152], face: [186, 206, 220], funda: [50, 76, 106], chao: [146, 166, 182], chao2: [122, 146, 168], laje: [184, 202, 212], pedra: [194, 211, 222], breu: [6, 12, 22],
    ladrilho: 'gelo', ladrilhoDaLaje: 'gelo', contraste: 1.0, agua: [38, 88, 116], raso: [0.6, 0.82, 0.92],
  },
  arenito: {
    nome: 'Arenito', topo: [128, 94, 66], face: [204, 162, 116], funda: [76, 49, 36], chao: [170, 139, 103], chao2: [146, 117, 87], laje: [200, 168, 127], pedra: [204, 170, 128], breu: [12, 7, 5],
    ladrilho: 'caverna-lisa', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.2, agua: [52, 96, 96], raso: [0.62, 0.78, 0.74],
  },
  cristal: {
    nome: 'Cristal', topo: [58, 55, 84], face: [122, 118, 158], funda: [28, 25, 48], chao: [92, 87, 112], chao2: [76, 73, 98], laje: [122, 118, 146], pedra: [136, 134, 172], breu: [5, 4, 11],
    ladrilho: 'caverna-lisa', ladrilhoDaLaje: 'pedra-vulcanica', contraste: 1.4, agua: [44, 70, 112], raso: [0.64, 0.76, 0.96], cacos: [150, 206, 232],
  },
}
