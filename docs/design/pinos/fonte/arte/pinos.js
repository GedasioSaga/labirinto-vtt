// O PINO: nove formas, seis materiais e qualquer cor, no traço da casa (luz de cima à esquerda, contorno no escuro da própria cor).
// O pé do pino é sempre o ponto (0, 0): é ele que fica no lugar do mapa. O que está em pé cresce para cima; o que é deitado fica em volta.
// Tudo vira passos da pena de docs/design/vendedor, que saem no canvas (a página) ou em SVG (a folha de provas).
import { alfa, contorno, criarPena, elipse, linear, liso, mistura, pol, radial, ret, tom } from '../../../vendedor/fonte/arte/pena.js'
import { sorteio } from '../../../vendedor/fonte/conta/sorteio.js'
import { ICONES } from './icones.js'

export const FORMAS = {
  alfinete: { nome: 'Alfinete', emPe: true, meio: [0, -76], raio: 29, cabe: [-34, -112, 68, 122] },
  placa: { nome: 'Placa de madeira', emPe: true, meio: [0, -75], raio: 33, cabe: [-46, -112, 92, 122] },
  bandeira: { nome: 'Bandeira', emPe: true, meio: [27, -88], raio: 28, cabe: [-12, -122, 82, 132] },
  lacre: { nome: 'Lacre de cera', emPe: false, meio: [0, 0], raio: 32, cabe: [-42, -42, 84, 86] },
  cristal: { nome: 'Cristal', emPe: true, meio: [0, -56], raio: 28, cabe: [-38, -112, 76, 124] },
  papel: { nome: 'Papel pregado', emPe: false, meio: [0, 2], raio: 34, cabe: [-44, -50, 88, 96] },
  runa: { nome: 'Runa no chão', emPe: false, meio: [0, 0], raio: 36, cabe: [-50, -50, 100, 100] },
  moeda: { nome: 'Moeda', emPe: false, meio: [0, -4], raio: 30, cabe: [-40, -42, 80, 84] },
  brilho: { nome: 'Só o brilho', emPe: false, meio: [0, -6], raio: 28, cabe: [-46, -52, 92, 92] },
}
export const MATERIAIS = {
  esmalte: { nome: 'Esmalte', aro: null },
  latao: { nome: 'Latão', aro: '#d3a04c' },
  ferro: { nome: 'Ferro', aro: '#7d838a' },
  madeira: { nome: 'Madeira', aro: '#8d6340' },
  pedra: { nome: 'Pedra', aro: '#a19a8c' },
  vidro: { nome: 'Vidro', aro: '#dfe7e4' },
}
export const CORES = ['#d59a3a', '#c9774a', '#a94a40', '#8a4a63', '#7a5b93', '#4f6f9c', '#4d8a93', '#55805a', '#8c8f4a', '#8a6a4a', '#6b6f76', '#e2d3ae']

const CLARO = '#fff6e2'
/** Claro ou escuro por cima da cor, pelo que se lê melhor. */
export function tintaSobre(cor) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
  return 0.3 * r + 0.59 * g + 0.11 * b > 0.6 ? tom(mistura(cor, '#3a2a1e', 0.86), 0) : CLARO
}

/** O ícone numa caixa de lado `tam` com o meio em (x, y). `fundo` é a cor que aparece no vazado. */
export function pintarIcone(p, id, x, y, tam, tinta, fundo, op = 1) {
  const i = ICONES[id]
  if (!i) return
  const e = tam / 24
  p.grupo({ x: x - tam / 2, y: y - tam / 2, ex: e, op }, () => {
    for (const [d, esp] of i.t ?? []) p.traco(d, tinta, esp)
    for (const d of i.c ?? []) p.cheio(d, tinta)
    for (const d of i.v ?? []) p.cheio(d, fundo)
    for (const d of i.c2 ?? []) p.cheio(d, tinta)
  })
}
/** Entalhado: um fio de luz embaixo à direita e um de sombra em cima à esquerda deixam o ícone afundado na peça. */
function entalhar(p, id, x, y, tam, tinta, fundo) {
  const claro = tinta === CLARO
  pintarIcone(p, id, x + 1.1, y + 1.3, tam, claro ? tom(fundo, -0.2) : tom(fundo, 0.16), fundo, claro ? 0.75 : 0.7)
  pintarIcone(p, id, x, y, tam, tinta, fundo)
}

/** A massa colorida de cada material. É a mesma conta em toda forma: por isso a troca de material se vê em qualquer uma. */
function massa(p, d, cor, material, [cx, cy], r, r0) {
  if (material === 'vidro') {
    p.cheio(d, linear(cx - r, cy - r, cx + r * 0.8, cy + r, [[0, alfa(tom(cor, 0.2), 0.86)], [0.5, alfa(cor, 0.72)], [1, alfa(tom(cor, -0.12), 0.9)]]))
    p.grupo({ corta: d }, () => {
      p.cheio(elipse(cx + r * 0.3, cy + r * 0.42, r * 0.62, r * 0.4, -30), alfa(tom(cor, 0.24), 0.75), { borrao: 4 })
      p.traco(d, tom(cor, 0.26), 3.4, { op: 0.55, dx: 1.4, dy: 1.6 })
    })
    p.traco(d, contorno(cor), 1.7)
    return
  }
  const corpo = { pedra: mistura(cor, '#968f82', 0.42), madeira: mistura(cor, '#8d6340', 0.24), ferro: mistura(cor, '#5e646b', 0.22) }[material] ?? cor
  p.volume(d, corpo, {
    forca: material === 'ferro' ? 0.75 : 1,
    dentro: () => {
      if (material === 'esmalte') {
        p.cheio(elipse(cx - r * 0.32, cy - r * 0.44, r * 0.5, r * 0.28, -32), alfa('#ffffff', 0.42), { borrao: 2.2 })
        p.cheio(elipse(cx - r * 0.42, cy - r * 0.52, r * 0.2, r * 0.1, -32), alfa('#ffffff', 0.85))
        p.cheio(elipse(cx + r * 0.36, cy + r * 0.56, r * 0.5, r * 0.22, -32), alfa(tom(corpo, 0.13), 0.5), { borrao: 3 })
      }
      if (material === 'madeira') for (let i = -4; i <= 4; i++) p.traco(liso([[cx - r * 1.3, cy + i * r * 0.26 + r0() * 2], [cx - r * 0.3, cy + i * r * 0.26 - 1.5 + r0() * 3], [cx + r * 0.5, cy + i * r * 0.26 + r0() * 2], [cx + r * 1.3, cy + i * r * 0.26 - 1]], false), tom(corpo, i % 2 ? -0.09 : 0.05), 1.1, { op: 0.6 })
      if (material === 'pedra') for (let i = 0; i < 26; i++) { const [a, q] = [r0() * 6.283, Math.sqrt(r0()) * r * 1.1]; p.cheio(elipse(cx + Math.cos(a) * q, cy + Math.sin(a) * q, 0.8 + r0() * 1.9, 0.7 + r0() * 1.2, r0() * 90), tom(corpo, r0() < 0.55 ? -0.1 : 0.09), { op: 0.55 }) }
      if (material === 'latao') for (let i = 0; i < 9; i++) p.traco(`M${cx - r * 1.2} ${cy - r + i * r * 0.24}L${cx + r * 1.2} ${cy - r * 1.3 + i * r * 0.24}`, tom(corpo, i % 2 ? 0.06 : -0.045), 1.3, { op: 0.4 })
      if (material === 'ferro') p.cheio(elipse(cx - r * 0.3, cy - r * 0.4, r * 0.7, r * 0.3, -32), alfa(tom(corpo, 0.16), 0.5), { borrao: 5 })
    },
  })
}
/** Aro de metal, madeira ou pedra em volta da peça. O esmalte não tem: o contorno dele já basta. */
function aro(p, d, material, esp = 5) {
  const cor = MATERIAIS[material]?.aro
  if (!cor) return
  p.traco(d, contorno(cor), esp + 2.6)
  p.traco(d, cor, esp)
  p.traco(d, tom(cor, 0.16), esp * 0.34, { op: 0.9, dx: -esp * 0.16, dy: -esp * 0.2 })
}
/** A foto do mestre entra na página (canvas); na folha de provas ela é um retalho de paisagem. */
const janela = (p, d, caixa) => p.passos.push({ t: 'foto', d, caixa })
const prego = (p, x, y, cor, r = 4.6) => { p.cheio(elipse(x + 1.8, y + 2.2, r, r), alfa('#2c1f1c', 0.4), { borrao: 1.2 }); p.volume(elipse(x, y, r, r), cor, { larg: 1.6, esp: 1.3 }); p.cheio(elipse(x - r * 0.3, y - r * 0.38, r * 0.34, r * 0.24, -30), alfa('#ffffff', 0.8)) }

const DESENHOS = {
  alfinete(p, { cor, material, icone, foto }, r0) {
    const agulha = 'M-2.700 -52L2.700 -52L0.700 -1C0.300 1 -0.300 1 -0.700 -1Z'
    p.cheio(agulha, linear(-3, 0, 3, 0, [[0, '#f2efe6'], [0.45, '#b9bdbd'], [1, '#6d7479']])).traco(agulha, '#4b5157', 1)
    const bola = elipse(0, -76, 27)
    massa(p, bola, cor, material, [0, -76], 27, r0)
    aro(p, elipse(0, -76, 26), material, 5)
    if (foto) { const d = elipse(0, -76, 22); janela(p, d, [-22, -98, 44, 44]); p.traco(d, tom(cor, -0.16), 1.600); return }
    entalhar(p, icone, 0, -76, 33, tintaSobre(cor), cor)
  },
  placa(p, { cor, material, icone, foto }, r0) {
    const poste = ret(-4.500, -62, 9, 62, 2)
    p.volume(poste, '#7d5838', { larg: 2.200 })
    p.traco('M-1 -46L-1.500 -8', tom('#7d5838', -0.1), 1.200, { op: 0.6 })
    const w = 41
    const tabua = liso([[-w, -104], [-14, -106], [16, -104.500], [w, -105.500], [w + 1.500, -76], [w - 0.500, -47], [12, -45.500], [-15, -47], [-w, -46], [-w - 1.500, -75]], true, 0.35)
    const daMadeira = material === 'madeira' || material === 'esmalte' ? '#a47748' : MATERIAIS[material].aro
    p.volume(tabua, daMadeira, { dentro: () => { for (let i = 0; i < 7; i++) p.traco(liso([[-w, -100 + i * 8.6], [-10, -101.500 + i * 8.600 + r0() * 3], [14, -99 + i * 8.600], [w, -100.500 + i * 8.600]], false), tom(daMadeira, i % 2 ? -0.08 : 0.05), 1.100, { op: material === 'madeira' || material === 'esmalte' ? 0.7 : 0.25 }) } })
    const miolo = ret(-w + 7, -98, (w - 7) * 2, 45, 5)
    if (foto) { janela(p, miolo, [-w + 7, -98, (w - 7) * 2, 45]); p.traco(miolo, tom(daMadeira, -0.16), 1.800) }
    else {
      massa(p, miolo, cor, material === 'madeira' ? 'madeira' : material === 'pedra' ? 'pedra' : 'latao', [0, -75.500], 34, r0)
      entalhar(p, icone, 0, -75.500, 36, tintaSobre(cor), cor)
    }
    for (const [x, y] of [[-w + 4, -101.500], [w - 4, -101.500], [-w + 4, -49.500], [w - 4, -49.500]]) { p.cheio(elipse(x, y, 1.900), '#4a4642'); p.cheio(elipse(x - 0.500, y - 0.600, 0.800), '#cfc8ba') }
  },
  bandeira(p, { cor, material, icone, foto }, r0) {
    const haste = MATERIAIS[material].aro ?? '#8d6340'
    p.volume(ret(-2.600, -112, 5.200, 112, 1.800), haste, { larg: 1.600, esp: 1.400 })
    p.volume(elipse(0, -115, 4.800), haste === '#8d6340' ? '#d3a04c' : tom(haste, 0.05), { larg: 1.600, esp: 1.400 })
    const pano = liso([[2, -109], [20, -113], [40, -106.500], [66, -110], [56.500, -88], [66, -66.500], [41, -65], [20, -70], [2, -66.500]], true, 0.55)
    p.volume(pano, cor, { dentro: () => {
      p.cheio(liso([[22, -116], [31, -110], [30, -66], [21, -66]], true), alfa(tom(cor, 0.13), 0.6), { borrao: 3 })
      p.cheio(liso([[44, -112], [53, -108], [51, -62], [42, -62]], true), alfa(tom(cor, -0.14), 0.6), { borrao: 3.500 })
      for (let i = 0; i < 3; i++) p.traco(`M3 ${-104 + i * 34 + r0()}L62 ${-105 + i * 35}`, tom(cor, 0.14), 1.200, { op: 0.35, trace: [4, 4] })
    } })
    if (foto) { const d = elipse(27, -88, 17); janela(p, d, [10, -105, 34, 34]); p.traco(d, tom(cor, -0.17), 1.600); return }
    entalhar(p, icone, 27, -88, 30, tintaSobre(cor), cor)
  },
  lacre(p, { cor, material, icone, foto }, r0) {
    const beira = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * 6.283; const q = 31.500 + r0() * 6.500 - 1.500; return [Math.cos(a) * q, Math.sin(a) * q] })
    p.cheio(liso(beira.map(([x, y]) => [x + 3.500, y + 4.500])), alfa('#2c1f1c', 0.42), { borrao: 3 })
    massa(p, liso(beira), cor, material, [0, 0], 33, r0)
    p.traco(elipse(0, 0, 23.500), tom(cor, -0.14), 3.400, { op: 0.7, dx: -0.800, dy: -0.900 }).traco(elipse(0, 0, 23.500), tom(cor, 0.16), 1.600, { op: 0.75, dx: 1, dy: 1.200 })
    if (foto) { const d = elipse(0, 0, 21.500); janela(p, d, [-21.500, -21.500, 43, 43]); return }
    entalhar(p, icone, 0, 0, 34, tintaSobre(cor), cor)
  },
  cristal(p, { cor, icone, foto }) {
    p.cheio(elipse(0, -2, 26, 9), alfa(tom(cor, 0.2), 0.55), { borrao: 6 })
    for (const [x, h, w, g] of [[-15, 26, 9, -15], [15, 21, 8, 17]]) p.grupo({ x, y: -1, giro: g }, () => { const d = pol([[0, -h - 6], [w, -h * 0.6], [w * 0.7, 0], [-w * 0.7, 0], [-w, -h * 0.55]]); p.volume(d, tom(cor, -0.03), { larg: 1.800, esp: 1.400 }) })
    const [alto, ombro] = [-108, -82]
    const corpo = pol([[-3, alto], [15, -97], [25, ombro], [22, -30], [8, -6], [-8, -6], [-22, -30], [-25, ombro + 3], [-14, -98]])
    p.cheio(corpo, linear(-24, -100, 22, -10, [[0, tom(cor, 0.17)], [0.45, cor], [1, tom(cor, -0.12)]]))
    p.cheio(pol([[-3, alto], [15, -97], [9, -76], [-9, -78]]), alfa(tom(cor, 0.24), 0.85)).cheio(pol([[-25, ombro + 3], [-14, -98], [-9, -78], [-11, -30], [-22, -30]]), alfa(tom(cor, 0.13), 0.7)).cheio(pol([[15, -97], [25, ombro], [22, -30], [11, -30], [9, -76]]), alfa(tom(cor, -0.12), 0.7)).cheio(pol([[-22, -30], [22, -30], [8, -6], [-8, -6]]), alfa(tom(cor, -0.16), 0.75))
    p.traco('M-9 -78L-11 -30M9 -76L11 -30M-9 -78L9 -76', tom(cor, 0.24), 1.200, { op: 0.7 })
    p.traco(corpo, contorno(cor), 1.800)
    if (foto) { const d = elipse(0, -54, 19); janela(p, d, [-19, -73, 38, 38]); p.traco(d, tom(cor, 0.2), 1.600) }
    else { pintarIcone(p, icone, 0, -54, 33, alfa(tom(cor, -0.24), 0.9), cor, 0.6); pintarIcone(p, icone, -0.700, -55, 32, CLARO, tom(cor, -0.04)) }
    p.traco('M-17 -88L-18.500 -62', '#ffffff', 2.200, { op: 0.75 })
  },
  papel(p, { cor, material, icone, foto }, r0) {
    p.grupo({ giro: -4 }, () => {
      const folha = foto ? ret(-34, -40, 68, 80, 1.500) : liso([[-32, -39], [-8, -40.500], [16, -39], [33, -40], [34, -12], [32.500, 14], [33, 30], [22, 40], [-6, 39], [-33, 40], [-32, 12], [-34, -14]], true, 0.4)
      p.cheio(folha, alfa('#2c1f1c', 0.46), { borrao: 3.500 }).grupo({ x: -3, y: -4 }, () => {
        const papel = '#efe2c2'
        p.volume(folha, papel, { larg: 2.200, dentro: () => { for (let i = 0; i < 9; i++) p.cheio(elipse(-30 + r0() * 60, -36 + r0() * 74, 3 + r0() * 8, 2 + r0() * 6, r0() * 90), alfa('#cbb283', 0.28), { borrao: 3 }) } })
        if (foto) { const d = ret(-29, -33, 58, 56, 1); janela(p, d, [-29, -33, 58, 56]); p.traco(d, '#b59c6e', 1.200) }
        else {
          p.cheio(pol([[21, 40], [33, 29], [22, 28.500]]), tom(papel, -0.1)).traco('M21 40L22 28.500L33 29', '#a78f63', 1.100)
          pintarIcone(p, icone, 0, 1, 40, mistura(cor, '#3b2a1e', 0.42), papel)
          for (const [y, w] of [[30, 24], [35, 13]]) p.traco(`M-24 ${y}L${-24 + w} ${y}`, '#a78f63', 1.500, { op: 0.8 })
        }
        prego(p, 0, -33.500, material === 'esmalte' || material === 'vidro' ? cor : MATERIAIS[material].aro, 5.600)
      })
    })
  },
  runa(p, { cor, material, icone, foto }, r0) {
    const pedra = mistura({ madeira: '#8d6340', latao: '#b08a4c', ferro: '#5e646b' }[material] ?? '#8b867c', cor, 0.12)
    const beira = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283; const q = 42 + r0() * 4; return [Math.cos(a) * q, Math.sin(a) * q] })
    p.cheio(liso(beira), alfa(cor, 0.5), { borrao: 7 }).cheio(liso(beira.map(([x, y]) => [x + 1.500, y + 2.500])), alfa('#1c1614', 0.5), { borrao: 2 })
    p.volume(liso(beira), pedra, { forca: 0.7, larg: 3, dentro: () => { for (let i = 0; i < 40; i++) p.cheio(elipse(-44 + r0() * 88, -44 + r0() * 88, 0.8 + r0() * 2.200, 0.700 + r0() * 1.400), tom(pedra, r0() < 0.5 ? -0.09 : 0.07), { op: 0.5 }) } })
    const luz = tom(cor, 0.2)
    const sulco = (d, esp) => { p.traco(d, tom(pedra, -0.22), esp + 2.400, { dx: -0.600, dy: -0.800 }); p.traco(d, cor, esp + 1.500, { op: 0.75, borrao: 2.500 }); p.traco(d, luz, esp) }
    sulco(elipse(0, 0, 34.500), 1.800)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.13; const [c, s] = [Math.cos(a), Math.sin(a)]; sulco(`M${c * 37} ${s * 37}L${c * 40.500} ${s * 40.500}`, i % 3 ? 1.200 : 2.200) }
    if (foto) { const d = elipse(0, 0, 29); janela(p, d, [-29, -29, 58, 58]); p.traco(d, luz, 1.500); return }
    pintarIcone(p, icone, -0.800, -1, 39, tom(pedra, -0.26), pedra); pintarIcone(p, icone, 0, 0, 38, luz, mistura(pedra, cor, 0.2))
  },
  moeda(p, { cor, material, icone, foto }, r0) {
    const metal = { esmalte: cor, latao: mistura(cor, '#d3a04c', 0.5), ferro: mistura(cor, '#8b9197', 0.6), madeira: mistura(cor, '#9a6f45', 0.6), pedra: mistura(cor, '#a19a8c', 0.6), vidro: cor }[material]
    p.cheio(elipse(5, 7, 31, 30), alfa('#2c1f1c', 0.46), { borrao: 3 })
    p.volume(elipse(0, 1.500, 31, 31), tom(metal, -0.13), { larg: 2, esp: 1.700 })
    const face = elipse(0, -4, 31, 31)
    massa(p, face, metal, material === 'esmalte' ? 'latao' : material, [0, -4], 31, r0)
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; const [c, s] = [Math.cos(a), Math.sin(a)]; p.traco(`M${c * 27.500} ${-4 + s * 27.500}L${c * 30} ${-4 + s * 30}`, tom(metal, -0.13), 1.200, { op: 0.7 }) }
    p.traco(elipse(0, -4, 25), tom(metal, -0.14), 2.200, { op: 0.8 }).traco(elipse(0.800, -3, 25), tom(metal, 0.16), 1.200, { op: 0.9 })
    if (foto) { const d = elipse(0, -4, 23.500); janela(p, d, [-23.500, -27.500, 47, 47]); return }
    entalhar(p, icone, 0, -4, 33, tintaSobre(metal), metal)
    p.cheio(elipse(-13, -21, 9, 3.500, -36), alfa('#ffffff', 0.5), { borrao: 1.500 })
  },
  brilho(p, { cor }) {
    p.cheio(elipse(0, 0, 34, 24), radial(0, 0, 34, [[0, alfa(tom(cor, 0.2), 0.75)], [0.5, alfa(cor, 0.35)], [1, alfa(cor, 0)]]))
    const estrela = (x, y, g) => pol([[x, y - g], [x + g * 0.16, y - g * 0.16], [x + g * 0.72, y], [x + g * 0.16, y + g * 0.16], [x, y + g], [x - g * 0.16, y + g * 0.16], [x - g * 0.72, y], [x - g * 0.16, y - g * 0.16]])
    for (const [x, y, g, op] of [[0, -8, 30, 1], [21, -25, 11, 0.9], [-20, 10, 9, 0.8]]) {
      p.cheio(estrela(x, y, g * 1.15), alfa(cor, 0.8), { op, borrao: 3 }).cheio(estrela(x, y, g), linear(x, y - g, x, y + g, [[0, '#fffdf4'], [0.5, '#fff6d8'], [1, tom(cor, 0.24)]]), { op }).traco(estrela(x, y, g), tom(cor, -0.06), 1, { op: 0.55 * op })
    }
  },
}

/** Os passos do pino. `aparencia`: forma, cor, material, icone e foto (se a cabeça mostra uma imagem). */
export function pintarPino(aparencia) {
  const p = criarPena()
  const forma = DESENHOS[aparencia.forma] ? aparencia.forma : 'alfinete'
  DESENHOS[forma](p, { ...aparencia, material: MATERIAIS[aparencia.material] ? aparencia.material : 'esmalte', icone: ICONES[aparencia.icone] ? aparencia.icone : 'exclamacao' }, sorteio(aparencia.forma.length * 977 + 13))
  return p.passos
}
/** A silhueta de quem está em pé, para a sombra deitada no chão. Quem é deitado já leva a sombra no desenho. */
export const SILHUETA = {
  alfinete: `M-2 -52L2 -52L0.600 0L-0.600 0Z${elipse(0, -76, 27)}`,
  placa: `${ret(-4.500, -48, 9, 48, 1)}${ret(-42, -106, 84, 60, 3)}`,
  bandeira: `${ret(-2.600, -114, 5.200, 114, 1)}M2 -109L66 -110L56 -88L66 -66L2 -66Z`,
  cristal: 'M-3 -108L15 -97L25 -82L22 -30L8 -6L-8 -6L-22 -30L-25 -79L-14 -98Z',
}
