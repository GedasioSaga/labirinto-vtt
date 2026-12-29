/**
 * OS LOTES DA CIDADE SCI-FI. Bairro alto: cerâmica clara, vidro e jardim em cúpula. Bairro baixo: contêiner torto, toldo e
 * néon. A mesma caderneta da cidade moderna (ver `partesDoLote.js`). De dia o néon é só uma cor contida: o brilho mora na
 * camada de luz (`luz`: a cor que a peça acende).
 */
import { ANDAR, varios } from './partesDoLote.js'

export const CERAMICAS = [[208, 210, 206], [188, 196, 200], [214, 206, 192], [170, 182, 190], [198, 200, 190], [182, 186, 196], [206, 198, 200], [160, 172, 180]]
export const LATAS = [[150, 98, 72], [172, 136, 82], [86, 118, 116], [116, 92, 106], [126, 130, 128], [140, 112, 88], [96, 112, 132], [160, 118, 92]]
export const NEONS = [[92, 226, 226], [240, 96, 178], [255, 178, 84], [128, 236, 150], [150, 138, 250]]
const VIDRO = [108, 158, 164]
const altura = (andares) => Math.min(11, 0.5 + andares * ANDAR)
const neon = (s, k) => NEONS[Math.floor(s(k) * NEONS.length)]

/** Torre de anéis: cada anel recua um pouco, e o topo é um jardim ou uma cúpula. */
export function torreRedonda(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  const r = Math.min(w, d) - 2.4
  const topo = altura(andares)
  const luz = neon(s, 1)
  L.corpo(0, 0, r, r, 0, 0.9, 'ceramica', CERAMICAS[(tom + 1) % 8], { f: 1, habitado: true, luz })
  L.corpo(0, 0, r * 0.78, r * 0.78, 0.9, topo * 0.72, 'ceramica', CERAMICAS[tom], { f: 1, habitado: true })
  L.corpo(0, 0, r * 0.56, r * 0.56, topo * 0.72, topo, 'ceramica', CERAMICAS[tom], { f: 1, habitado: true, luz })
  if (s(2) < 0.55) L.corpo(0, 0, r * 0.36, r * 0.36, topo, topo + 0.7, 'cupula', VIDRO, { f: 1, habitado: true })
  else L.corpo(0, 0, r * 0.3, r * 0.3, topo, topo + 0.2, 'jardim', [104, 150, 104], { f: 1 })
}

export function torreHexagonal(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  const r = Math.min(w, d) - 2
  const topo = altura(andares)
  const luz = neon(s, 1)
  L.corpo(0, 0, r, r, 0, 1.3, 'ceramica', CERAMICAS[(tom + 2) % 8], { f: 2, habitado: true })
  L.corpo(0, 0, r * 0.74, r * 0.74, 1.3, topo, 'ceramica', CERAMICAS[tom], { f: 2, habitado: true, luz, brise: true })
  L.corpo(0, 0, r * 0.4, r * 0.4, topo, topo + 0.3, s(2) < 0.5 ? 'vidro' : 'pouso', s(2) < 0.5 ? VIDRO : [120, 130, 138], { f: 2, habitado: true, luz })
  varios(3, (k) => {
    const a = (k / 3) * Math.PI * 2 + 0.52
    L.corpo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, 1.3, 1.3, 1.3, topo * 0.8, 'tanque', CERAMICAS[(tom + 3) % 8], { f: 1 })
  })
}

/** Duas lâminas de alturas diferentes com o vidro no meio. */
export function lamina(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  L.piso(0, d / 2 - 1.6, w - 3, 1.6, 'espelho')
  const topo = altura(andares)
  const luz = neon(s, 1)
  const giro = (s(3) - 0.5) * 0.24
  L.corpo(0, -0.6, w * 0.34, d - 5, 0, topo * 0.6, 'vidro', VIDRO, { habitado: true })
  L.corpo(-w * 0.24, -0.6, w * 0.24, d - 3.4, 0, topo, 'ceramica', CERAMICAS[tom], { habitado: true, giro, luz, comprida: true })
  L.corpo(w * 0.24, -1.2, w * 0.22, d - 5.4, 0, topo * 0.8, 'ceramica', CERAMICAS[(tom + 1) % 8], { habitado: true, giro: -giro, luz, comprida: true })
}

export function torresGemeas(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  const topo = altura(andares)
  const r = Math.min(7.6, w * 0.38)
  const luz = neon(s, 1)
  L.corpo(0, -0.4, w * 0.5, 2, topo * 0.45, topo * 0.52, 'vidro', VIDRO, { habitado: true, luz })
  for (const lado of [-1, 1]) {
    const z = topo * (lado < 0 ? 1 : 0.82)
    L.corpo(lado * w * 0.27, lado * 1 - 0.4, r, r, 0, z, 'ceramica', CERAMICAS[(tom + (lado > 0 ? 1 : 0)) % 8], { f: 1, habitado: true, luz })
    L.corpo(lado * w * 0.27, lado * 1 - 0.4, r * 0.5, r * 0.5, z, z + 0.6, lado < 0 ? 'cupula' : 'jardim', lado < 0 ? VIDRO : [104, 150, 104], { f: 1, habitado: lado < 0 })
  }
  L.piso(0, d / 2 - 1.8, 4.4, 2, 'espelho')
}

/** Jardim em cúpula: a mata aparece por baixo do vidro. */
export function cupula(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  const r = Math.min(w, d) - 1.6
  L.corpo(0, 0, r, r, 0, 0.4, 'ceramica', CERAMICAS[tom], { f: 1, luz: [150, 236, 180] })
  L.corpo(0, 0, r * 0.88, r * 0.88, 0.4, 2.4, 'cupula', [122, 176, 158], { f: 1, mata: true, habitado: true })
  if (w > 14) for (const lado of [-1, 1]) L.corpo(lado * (w / 2 - 1.5), d / 2 - 1.5, 2, 2, 0, 0.8, 'cupula', VIDRO, { f: 1, habitado: true })
  L.arvore(-w / 2 + 1.1, -d / 2 + 1.1, 0.8)
  L.arvore(w / 2 - 1.1, -d / 2 + 1.1, 0.7)
}

/** Casa em módulos: blocos claros encaixados, painel solar e um jardinzinho. */
export function modulos(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'gramado')
  const z = 0.6 + andares * ANDAR
  L.corpo(-w * 0.12, -d * 0.12, w * 0.6, d * 0.5, 0, z, 'ceramica', CERAMICAS[tom], { habitado: true, macia: true })
  L.corpo(w * 0.16, d * 0.12, w * 0.46, d * 0.4, 0, z + 0.4, 'ceramica', CERAMICAS[(tom + 2) % 8], { habitado: true, macia: true, luz: neon(s, 1) })
  L.corpo(-w * 0.16, -d * 0.12, w * 0.34, d * 0.26, z, z + 0.14, 'solar', [62, 84, 112])
  L.piso(-w * 0.26, d * 0.3, w * 0.34, 1.4, 'placa')
  L.arvore(-w / 2 + 1.1, d / 2 - 1.1, 0.75 + s(3) * 0.3)
  if (s(4) < 0.6) L.arvore(w / 2 - 1, -d / 2 + 1, 0.8 + s(5) * 0.3)
}

/** Pilha de contêineres: cada um torto de um jeito, um toldo, a antena e o letreiro que fica aceso. */
export function pilha(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'terra')
  const fileiras = Math.max(2, Math.floor((d - 1.6) / 2.5))
  const comprido = Math.min(6, w - 1.4)
  for (let k = 0; k < fileiras; k += 1) {
    const y = -d / 2 + 1.6 + k * 2.5
    const x = (s(10 + k) - 0.5) * (w - comprido - 0.7)
    if (s(50 + k) < 0.16 && k) continue
    L.corpo(x, y, comprido, 2.25, 0, 0.85, 'conteiner', LATAS[(tom + k * 3) % 8], { giro: (s(20 + k) - 0.5) * 0.12, habitado: true })
    if (s(30 + k) < 0.62) L.corpo(x + (s(40 + k) - 0.5) * 1.6, y + 0.1, comprido * (s(60 + k) < 0.5 ? 1 : 0.55), 2.2, 0.85, 1.7, 'conteiner', LATAS[(tom + k * 5 + 1) % 8], { giro: (s(41 + k) - 0.5) * 0.34, habitado: true })
  }
  if (andares > 2) L.corpo((s(70) - 0.5) * 2, -d * 0.1, comprido * 0.6, 2.2, 1.7, 2.55, 'conteiner', LATAS[(tom + 4) % 8], { giro: 0.5 - s(71), habitado: true })
  L.corpo((s(72) - 0.5) * w * 0.3, d / 2 - 1.3, 3.2, 1.7, 0.5, 0.58, 'lona', [[168, 92, 78], [92, 124, 116], [188, 152, 92]][Math.floor(s(73) * 3)], { giro: (s(74) - 0.5) * 0.2 })
  L.corpo(-w / 2 + 0.7, d / 2 - 1.5, 0.35, 2.3, 0.4, 1.5, 'neon', neon(s, 75), { luz: neon(s, 75) })
  L.corpo((s(76) - 0.5) * w * 0.5, -d / 2 + 1.7, 0.9, 0.9, 1.7, 2.1, 'ventoinha', [138, 134, 126], { f: 1 })
}

/** Barraco: telhados de chapa remendada que se cobrem. */
export function barraco(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'terra')
  varios(4, (k) => {
    const [cw, cd] = [w * (0.4 + s(k) * 0.2), d * (0.34 + s(k + 4) * 0.2)]
    const x = (k % 2 ? 1 : -1) * (w / 2 - cw / 2 - 0.35)
    const y = (k < 2 ? -1 : 1) * (d / 2 - cd / 2 - 0.35)
    L.corpo(x, y, cw, cd, 0, 0.6 + s(k + 8) * 0.5 + (andares - 1) * 0.2, 'chapa', LATAS[(tom + k * 3) % 8], { giro: (s(k + 12) - 0.5) * 0.09, habitado: true })
  })
  if (s(20) < 0.7) L.corpo(0, 0, 1, 1, 1, 1.5, 'tanque', [128, 116, 98], { f: 1 })
  if (s(21) < 0.6) L.corpo((s(22) - 0.5) * w * 0.5, d / 2 - 0.4, 2, 0.3, 0.4, 1, 'neon', neon(s, 23), { luz: neon(s, 23) })
}

/** A feira do bairro baixo: toldos de lado a lado e letreiros. */
export function feira(L, s, andares) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'grade')
  const colunas = Math.floor((w - 1) / 3)
  for (let i = 0; i < colunas; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const k = i * 3 + j
      if (s(k) < 0.14) continue
      const cor = [[176, 98, 80], [94, 128, 120], [196, 160, 96], [124, 104, 138]][Math.floor(s(k + 30) * 4)]
      L.corpo(-w / 2 + 2 + i * 3, -d / 2 + 2.2 + j * ((d - 4.4) / 2), 2.6, 2.4, 0.4 + s(k + 60) * 0.3, 0.8 + s(k + 60) * 0.3, 'lona', cor, { giro: (s(k + 90) - 0.5) * 0.16, luz: neon(s, k + 120) })
    }
  }
  L.corpo(w / 2 - 0.6, 0, 0.35, d * 0.5, 0.4, 2, 'neon', neon(s, 150), { luz: neon(s, 150) })
}

/** Usina: o núcleo aceso no meio, o anel, os dutos em raio e as torres de resfriar. */
export function usina(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'chapa')
  const luz = [120, 226, 255]
  L.corpo(0, 0, 18, 18, 0, 1.2, 'ceramica', [150, 160, 168], { f: 1, luz })
  varios(6, (k) => {
    const a = (k / 6) * Math.PI * 2 + 0.26
    L.corpo(Math.cos(a) * 7.4, Math.sin(a) * 7.4, 5.2, 1.3, 1.2, 2, 'duto', [120, 132, 142], { giro: a, luz })
  })
  L.corpo(0, 0, 9.4, 9.4, 1.2, 2.6, 'ceramica', [186, 192, 194], { f: 1 })
  L.corpo(0, 0, 5.8, 5.8, 2.6, 3, 'nucleo', [150, 214, 226], { f: 1, luz })
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [x, y] = [a * (w / 2 - 3.1), b * (d / 2 - 3.1)]
    L.corpo(x, y, 5, 5, 0, 3.6, 'resfria', [176, 180, 178], { f: 1, fumaca: true })
  }
  L.corpo(-w / 2 + 3, 0, 3.6, 6, 0, 1.3, 'ceramica', CERAMICAS[tom], { habitado: true })
  L.corpo(w / 2 - 3, 0, 3.6, 6, 0, 1.3, 'ceramica', CERAMICAS[tom], { habitado: true })
}

/** Pátio de pouso com uma nave em cima, as mangueiras e os caixotes da carga. */
export function pouso(L, s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'chapa')
  const r = Math.min(w, d) - 2
  L.corpo(0, 0, r, r, 0, 0.3, 'pouso', [132, 142, 150], { f: 1, luz: [255, 190, 96] })
  if (s(1) < 0.85) L.peca(['naveCargueira', 'naveRapida', 'naveLarga'][Math.floor(s(2) * 3)], 0, 0, Math.PI / 2 + (s(3) - 0.5) * 0.9, 1, 1.2)
  L.corpo(-w / 2 + 1.6, d / 2 - 1.7, 1.8, 1.8, 0, 1, 'tanque', [186, 160, 108], { f: 1 })
  L.corpo(-w / 2 + 1.6, d / 2 - 3.9, 1.8, 1.8, 0, 1, 'tanque', [186, 160, 108], { f: 1 })
  varios(4, (k) => L.corpo(w / 2 - 1.4 - (k % 2) * 1.5, -d / 2 + 1.4 + Math.floor(k / 2) * 1.5, 1.3, 1.3, 0, 0.5, 'conteiner', LATAS[(k * 3 + tom) % 8]))
}

export function hangar(L, _s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'chapa')
  L.corpo(0, -1.4, w - 2, d - 5, 0, 2.2, 'arco', CERAMICAS[(tom + 3) % 8], { habitado: true, luz: [255, 190, 96] })
  L.piso(0, d / 2 - 1.8, w * 0.6, 2.8, 'faixado')
  L.corpo(w / 2 - 1.7, d / 2 - 1.7, 1.9, 1.9, 0, 0.6, 'conteiner', LATAS[tom], { giro: 0.2 })
}

export function controle(L, _s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  L.corpo(0, 0, w - 3, d - 3, 0, 1, 'ceramica', CERAMICAS[tom], { f: 2, habitado: true })
  L.corpo(0, 0, 3, 3, 1, 5, 'ceramica', CERAMICAS[(tom + 1) % 8], { f: 1 })
  L.corpo(0, 0, 6.2, 6.2, 5, 6, 'vidro', VIDRO, { f: 1, habitado: true, luz: [92, 226, 226] })
  L.corpo(0, 0, 3.6, 3.6, 6, 6.4, 'ceramica', [204, 206, 202], { f: 1, luz: [255, 110, 90] })
}

/** Praça de hologramas: espelho-d'água, bancos em roda e três imagens de luz no ar. */
export function hologramas(L, s) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'placa')
  L.piso(0, 0, 13, 13, 'canalRedondo', { redonda: true })
  L.piso(0, 0, 9, 9, 'espelho', { redonda: true })
  L.corpo(0, 0, 6.6, 6.6, 1, 1.4, 'holo', NEONS[0], { f: 1, luz: NEONS[0], figura: Math.floor(s(1) * 3) })
  for (const lado of [-1, 1]) {
    L.corpo(lado * (w / 2 - 3), -d / 2 + 3, 3.8, 3.8, 0.8, 1.2, 'holo', NEONS[lado < 0 ? 1 : 2], { f: 1, luz: NEONS[lado < 0 ? 1 : 2], figura: Math.floor(s(4 + lado) * 3) })
    L.arvore(lado * (w / 2 - 1.8), d / 2 - 1.8, 1.1)
    L.arvore(lado * (w / 2 - 4.4), d / 2 - 1.6, 0.9)
  }
}
