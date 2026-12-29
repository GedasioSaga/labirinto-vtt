/**
 * AS CENAS prontas e o mapa grande do teste de peso. Tudo sai dos mesmos gestos do mestre: o que está aqui, ele também faz.
 */
import { sorte } from './contas.js'
import {
  criarEstado, malhaDe, mudarMapa, passarPincel, pintar, porFicha, porLago, porMontanha, porPassagem, porPeca, porPenhasco, porRio,
} from './relevo.js'

export const CORES_DAS_FICHAS = ['#5fb0a8', '#d9a05b', '#c46d6d']

const PONTE_DO_OESTE = [[15, 44], [33, 44]]
const LAGO_DA_TRILHA = [[44.5, 49.2], [50.5, 50.4]]

/** Aplica os gestos em fila e reclama do que não coube: cena pronta não pode ter peça faltando. */
function encadear(estado, gestos) {
  let atual = estado
  gestos.forEach((g, k) => {
    const r = g(atual)
    if (r.estado === atual) throw new Error(`cena: o gesto ${k + 1} não coube (${r.avisos.join(' ')})`)
    atual = r.estado
  })
  return atual
}

/** Quem está no mapa: a ficha dela, uma no alto e uma embaixo. */
const comFichas = (estado, lugares) => lugares.reduce((e, [x, y], i) => porFicha(e, x, y, { cor: CORES_DAS_FICHAS[i], dela: i === 0 }), estado)

function penhascos() {
  const estrada = (...p) => (e) => pintar(e, p, { tamanho: 3, material: 'terra' })
  const estado = encadear(criarEstado(72, 54, 11), [
    (e) => porPenhasco(e, [[25, -1], [27, 7], [24, 16], [26, 26], [22, 36], [13, 43], [5, 45], [-1, 44]], { lado: -1, fundo: 30, altura: 6 }),
    (e) => porMontanha(e, { x: 44, y: 7, raio: 8.5, altura: 6, andares: 1, irregular: 0.55, trilha: false, semente: 5 }),
    (e) => porPenhasco(e, [[58, -1], [57, 8], [61, 16], [73, 19]], { lado: 1, fundo: 22, altura: 7 }),
    (e) => porPenhasco(e, [[73, 33], [64, 33], [55, 37], [48, 44], [44, 55]], { lado: 1, fundo: 26, altura: 5 }),
    (e) => porMontanha(e, { x: 67, y: 48, raio: 8, altura: 4, andares: 1, irregular: 0.4, trilha: false, semente: 9 }),
    (e) => porMontanha(e, { x: 8, y: 10, raio: 9, altura: 5, andares: 1, irregular: 0.5, trilha: true, semente: 21 }),
    estrada([32, -1], [32.5, 8], [35, 15], [41, 23], [40, 32], [34, 42], [30, 55]),
    estrada([41, 23], [50, 27], [61, 26], [73, 27]),
    estrada([40, 31], [36, 31], [31, 30]),
    (e) => porPassagem(e, [32, 30], [17, 29], { tipo: 'escada', largura: 2 }),
    estrada([39, 33], [43, 34], [46, 36]),
    (e) => porPassagem(e, [45, 35.5], [57, 41.5], { tipo: 'rampa', largura: 3 }),
    // Por cima da estrada: é aqui que se vê uma ficha passar embaixo da outra.
    (e) => porPassagem(e, [24, 12], [39, 9], { tipo: 'corda' }),
  ])
  return comFichas(estado, [[37.5, 31.5], [18.5, 25.5], [52.5, 26.5]])
}

function desfiladeiro() {
  const mesa = (x, y, raio, altura, semente, material = 'pedra', irregular = 0.5) => (e) => porMontanha(e, { x, y, raio, altura, andares: 1, irregular, trilha: false, semente, material })
  const estado = encadear(criarEstado(72, 54, 12), [
    (e) => passarPincel(e, [[16, -1], [40, -1]], { tamanho: 13, degrau: 4, desce: false }),
    mesa(12, 13, 13, 8, 31),
    mesa(40, 16, 11, 8, 32),
    mesa(18, 39, 13, 8, 33),
    mesa(47, 42, 12, 7, 34),
    mesa(67, 14, 10, 4, 35, 'grama'),
    mesa(68, 48, 9, 5, 36, 'grama'),
    (e) => porMontanha(e, { x: 6, y: 9, raio: 7, altura: 4, andares: 1, irregular: 0.4, trilha: true, semente: 37, material: 'pedra' }),
    (e) => porRio(e, [[27, -1], [27, 8], [26, 17], [29, 26], [33, 33], [32, 42], [35, 55]], { largura: 4 }),
    (e) => porRio(e, [[73, 31], [62, 30], [52, 27], [42, 29], [33, 33]], { largura: 4 }),
    (e) => porPassagem(e, [18, 15], [37, 16], { tipo: 'pedra' }),
    (e) => porPassagem(e, [39, 23], [23, 34], { tipo: 'corda' }),
    (e) => porPassagem(e, [24, 41], [45, 41], { tipo: 'pedra' }),
  ])
  return comFichas(estado, [[37.5, 19.5], [16.5, 36.5], [55.5, 34.5]])
}

function acampamento() {
  let estado = encadear(criarEstado(94, 74, 13), [
    (e) => mudarMapa(e, { chao: 'pedra' }),
    (e) => porMontanha(e, { x: 54, y: 39, raio: 30, altura: 20, andares: 3, irregular: 0.4, trilha: true, semente: 14, material: 'pedra' }),
    (e) => porMontanha(e, { x: 13, y: 47, raio: 12, altura: 9, andares: 2, irregular: 0.4, trilha: true, semente: 45, material: 'pedra' }),
    (e) => porPassagem(e, PONTE_DO_OESTE[0], PONTE_DO_OESTE[1], { tipo: 'corda' }),
    (e) => porLago(e, LAGO_DA_TRILHA, { tamanho: 5 }),
    (e) => porMontanha(e, { x: 11, y: 11, raio: 9, altura: 7, andares: 1, irregular: 0.6, trilha: false, semente: 46, material: 'pedra' }),
  ])
  const [cx, cy] = meioDoTopo(malhaDe(estado))
  const pecas = [['fogueira', 0, 0, 0], ['banco', -2, 0.5, 90], ['banco', 1.9, 1, 0], ['tenda0', -5.4, 0.2, 0], ['tenda1', -3.6, -4, 0], ['tenda2', 0.4, -5.2, 0], ['tenda0', 4.4, -3.6, 0], ['tenda1', 5.6, 0.6, 0], ['barril', 2.6, -4.6, 0], ['barril', -5.6, 2.6, 0], ['mastro', -4.6, 4.6, 0], ['mastro', 5, 4, 0]]
  for (const [peca, x, y, giro] of pecas) estado = porPeca(estado, peca, cx + x, cy + y, giro)
  return comFichas(estado, [[cx - 1.5, cy + 2.5], [cx + 3.5, cy + 2.5], [cx, 70.5]])
}

/** O meio do andar mais alto do mapa. */
function meioDoTopo(M) {
  const topo = Math.max(...M.H)
  let [n, x, y] = [0, 0, 0]
  M.H.forEach((h, q) => {
    if (h !== topo || M.face[q]) return
    n += 1
    x += q % M.L
    y += Math.floor(q / M.L)
  })
  return [x / n / 2, y / n / 2]
}

/** `vista` é o jeito de ver em que a cena abre; hora, névoa e neve vão no estado. */
export const CENAS = [
  { id: 'penhascos', nome: 'Penhascos com estrada', vista: 'pintado', fazer: penhascos },
  { id: 'desfiladeiro', nome: 'Desfiladeiro com rio', vista: 'andares', fazer: () => mudarMapa(desfiladeiro(), { nevoa: 0.2 }).estado },
  { id: 'acampamento', nome: 'Acampamento no topo', vista: 'inclinada', fazer: () => mudarMapa(acampamento(), { hora: 'noite', nevoa: 0.85 }).estado },
]
export const cena = (id) => CENAS.find((c) => c.id === id).fazer()

/** O mapa em branco já com as três fichas, embaixo, fora do lugar onde ele vai puxar a primeira montanha. */
export const mapaVazio = (semente) => comFichas(criarEstado(72, 54, semente), [[36.5, 47.5], [33.5, 47.5], [39.5, 47.5]])

/** 160 x 120 cheio de montanha: é o teste de peso. */
export function mapaGrande(semente = 1) {
  let e = criarEstado(160, 120, 900 + semente)
  for (let j = 0; j < 3; j += 1) {
    for (let i = 0; i < 4; i += 1) {
      const s = (k) => sorte(semente, i, j, k)
      e = porMontanha(e, { x: 20 + i * 40 + (s(1) - 0.5) * 12, y: 20 + j * 40 + (s(2) - 0.5) * 12, raio: 11 + s(3) * 9, altura: 5 + Math.floor(s(4) * 13), andares: 2 + Math.floor(s(5) * 4), irregular: 0.3 + s(6) * 0.4, material: ['grama', 'pedra', 'terra', 'areia', 'vulcanica'][Math.floor(s(7) * 5)], semente: Math.floor(s(8) * 1e6) }).estado
    }
  }
  e = porRio(e, [[40, -1], [42, 30], [38, 62], [44, 90], [40, 121]], { largura: 4 }).estado
  e = porRio(e, [[161, 60], [120, 58], [80, 62], [42, 60]], { largura: 4 }).estado
  e = mudarMapa(e, { neveAcimaDe: 14 }).estado
  return comFichas(e, [[80.5, 40.5], [20.5, 20.5], [60.5, 80.5]])
}
