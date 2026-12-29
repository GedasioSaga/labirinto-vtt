/**
 * OS LOTES DA CIDADE MODERNA: o que há dentro de cada um, no lugar dele. A frente é o lado +y; o meio do lote é (0, 0).
 * `L` junta quatro coisas: `corpos` (o que tem altura e faz sombra), `pisos` (o que é pintado no chão), `pecas` (carro,
 * banco, caçamba) e `arvores`. `s(k)` é a sorte do lote. Só conta: quem pinta é `pintorDeHoje.js`.
 */
import { ANDAR, coberturaDaLaje, varios } from './partesDoLote.js'

/** Reboco e manta de telhado: tons quentes e contidos, nunca branco puro. */
export const LAJES = [[198, 190, 174], [166, 163, 156], [181, 150, 124], [128, 130, 131], [206, 196, 170], [150, 160, 154], [188, 172, 152], [142, 134, 128]]
const CARROS = ['sedaCinza', 'hatchVinho', 'sedaAzul', 'sedaBranco', 'taxi', 'hatchMusgo']
const carro = (s, k) => CARROS[Math.floor(s(k) * CARROS.length)]
const altura = (andares) => Math.min(11, 0.4 + andares * ANDAR)

/** Torre do centro: a base ocupa o lote e a torre sobe recuada; é a diferença entre as duas que faz a altura se ler. */
export function torre(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'calcada')
  const base = 0.9 + s(1) * 0.9
  const [bw, bd] = [w - 1.6, d - 2.6]
  const topo = altura(andares)
  const feitio = Math.floor(s(2) * 4)
  L.corpo(0, -0.5, bw, bd, 0, base, 'laje', LAJES[(tom + 3) % LAJES.length], { habitado: true })
  L.piso(-w / 2 + 1.4, d / 2 - 0.9, 1.6, 0.9, 'canteiro')
  L.piso(w / 2 - 1.4, d / 2 - 0.9, 1.6, 0.9, 'canteiro')
  const [tw, td] = [bw - 2.6 - s(3) * 1.6, bd - 2.6 - s(4) * 1.4]
  const y = -0.5 - (bd - td) * 0.18
  if (feitio === 0) {
    L.corpo(0, y, tw, td, base, topo, 'laje', LAJES[tom], { habitado: true, brise: true })
    coberturaDaLaje(L, 0, y, tw, td, topo, s, 10)
  } else if (feitio === 1) {
    // Duas alturas: o degrau joga sombra na parte baixa.
    const baixo = base + (topo - base) * (0.5 + s(5) * 0.2)
    L.corpo(0, y, tw, td, base, baixo, 'laje', LAJES[(tom + 1) % LAJES.length], { habitado: true })
    L.corpo(-tw * 0.17, y - td * 0.1, tw * 0.62, td * 0.74, baixo, topo, 'laje', LAJES[tom], { habitado: true, brise: true })
    coberturaDaLaje(L, -tw * 0.17, y - td * 0.1, tw * 0.62, td * 0.74, topo, s, 10)
  } else if (feitio === 2) {
    // Miolo de vidro entre duas lâminas.
    L.corpo(0, y, tw * 0.5, td * 0.8, base, topo * 0.94, 'vidro', [118, 146, 154], { habitado: true })
    for (const lado of [-1, 1]) L.corpo(lado * tw * 0.34, y, tw * 0.3, td, base, topo, 'laje', LAJES[tom], { habitado: true })
    coberturaDaLaje(L, -tw * 0.34, y, tw * 0.3, td, topo, s, 30)
  } else {
    const r = Math.min(tw, td)
    L.corpo(0, y, r, r, base, topo, 'laje', LAJES[tom], { f: 1, habitado: true, brise: true })
    coberturaDaLaje(L, 0, y, r * 0.68, r * 0.68, topo, s, 10)
  }
  coberturaDaLaje(L, bw * 0.34, bd * 0.36 - 0.5, bw * 0.26, 1.7, base, s, 60, 1)
}

export function predio(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'calcada')
  const topo = altura(andares)
  const [bw, bd] = [w - 0.5, d - 2.2]
  if (w > 9 && s(1) < 0.5) {
    // Poço de luz no fundo: o prédio vira um U.
    const fundo = bd * 0.42
    L.corpo(0, -0.6 + fundo / 2, bw, bd - fundo, 0, topo, 'laje', LAJES[tom], { habitado: true })
    for (const lado of [-1, 1]) L.corpo(lado * bw * 0.34, -0.6 - (bd - fundo) / 2, bw * 0.32, fundo, 0, topo, 'laje', LAJES[tom], { habitado: true, colado: true })
    coberturaDaLaje(L, 0, -0.6 + fundo / 2, bw * 0.92, bd - fundo - 0.6, topo, s, 10)
  } else {
    L.corpo(0, -0.6, bw, bd, 0, topo, 'laje', LAJES[tom], { habitado: true })
    coberturaDaLaje(L, 0, -0.6, bw, bd, topo, s, 10)
  }
  if (s(7) < 0.6) L.corpo(0, bd / 2 - 0.2, bw * 0.8, 1, 0.45, 0.55, 'toldo', [[172, 86, 70], [84, 118, 110], [196, 158, 96]][Math.floor(s(8) * 3)])
}

/** Prédio de morar: recuado, com jardim, piscina, vagas e muro em volta. */
export function residencial(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'gramado')
  const topo = altura(andares)
  const lado = s(1) < 0.5 ? 1 : -1
  const cruz = w > 20
  const [tw, td] = cruz ? [w * 0.5, 6] : [Math.min(9.5, w - 6.5), 8.4]
  const x = -lado * (w / 2 - tw / 2 - 1.1)
  const y = -d / 2 + td / 2 + 1.2
  L.piso(x, (d / 2 + y) / 2, 1.8, d / 2 - y, 'laje')
  L.corpo(x, y, tw, td, 0, topo, 'laje', LAJES[tom], { habitado: true, brise: !cruz })
  if (cruz) L.corpo(x, y + 1.6, 5.4, td + 2.8, 0, topo + 0.3, 'laje', LAJES[(tom + 2) % LAJES.length], { habitado: true })
  coberturaDaLaje(L, x, y + (cruz ? 1.6 : 0), cruz ? 5 : tw, cruz ? td + 2.4 : td, cruz ? topo + 0.3 : topo, s, 10)
  // As vagas de um lado, com a rampa da garagem; do outro, a piscina com o deque.
  const vagas = Math.floor((d - 3) / 1.9)
  const gx = lado * (w / 2 - 2.6)
  L.piso(gx, 0.4, 4.2, d - 0.8, 'asfalto')
  for (let k = 0; k < vagas; k += 1) {
    const vy = -d / 2 + 1.6 + k * 1.9
    L.piso(gx + lado * 0.45, vy, 3.1, 1.75, 'vaga')
    if (s(20 + k) < 0.62) L.peca(carro(s, 40 + k), gx + lado * 0.45, vy, lado > 0 ? Math.PI : 0)
  }
  const py = d / 2 - 3.1
  const px = x + (cruz ? -tw * 0.18 : 0)
  if (tw > 6) {
    L.piso(px, py, 5.6, 3.6, 'deque')
    L.piso(px, py, 4.2, 2.1, 'piscina')
  }
  L.arvore(px - 3.6, py + 0.6, 1.05)
  L.arvore(-lado * (w / 2 - 0.9), y + td / 2 + 1.2, 0.95)
  if (w > 17) L.arvore(gx - lado * 3.1, -d / 2 + 1.2, 1.1)
  L.cerca([[-w / 2 + 0.15, d / 2 - 0.15], [-w / 2 + 0.15, -d / 2 + 0.15], [w / 2 - 0.15, -d / 2 + 0.15], [w / 2 - 0.15, d / 2 - 0.15]], 'muro')
}

/** Telhas de hoje: barro, terracota clara, grafite e a cinza de fibrocimento. */
export const TELHAS_DE_HOJE = [['telhas', '#a4694e'], ['telhas', '#8c5c49'], ['ardosia', '#6b7177'], ['telhas', '#b27d62'], ['ardosia', '#837f78'], ['telhas', '#7b5547'], ['ardosia', '#5d6469'], ['telhas', '#9a7b66']]

export function casa(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'gramado')
  const lado = s(1) < 0.5 ? 1 : -1
  const estreita = w < 8.8
  const recuo = 2.6 + s(2) * 1.2
  const [cw, cd] = [w - (estreita ? 0.8 : 2.2 + s(3)), 6 + s(4) * 1.4]
  const cy = d / 2 - recuo - cd / 2
  const cx = estreita ? 0 : -lado * ((w - cw) / 2 - 0.45)
  const z = 0.75 + andares * 0.38
  const gx = lado * (w / 2 - 1.7)
  L.piso(gx, d / 2 - recuo / 2 - 0.4, 2.5, recuo + 0.8, 'laje')
  L.piso(cx - lado * 0.6, d / 2 - recuo / 2, 0.9, recuo, 'laje')
  L.telhado(cx, cy, cw, cd, z, TELHAS_DE_HOJE[tom], s(5) < 0.42 ? 0 : s(5) < 0.8 ? 1 : 2, cd > cw)
  // A ala da garagem ou a varanda: dois telhados que se encontram tiram a cara de caixa.
  if (!estreita) L.telhado(gx - lado * 0.35, d / 2 - recuo - 1.2, 3.4, 4, z - 0.22, TELHAS_DE_HOJE[tom], 1, true)
  else if (s(6) < 0.5) L.telhado(-gx * 0.9, cy - cd / 2 - 0.7, 3, 2.4, z - 0.3, TELHAS_DE_HOJE[(tom + 2) % 8], 1, true)
  if (s(7) < 0.72) L.peca(carro(s, 8), gx, d / 2 - 1.55, Math.PI / 2 * (s(9) < 0.5 ? 1 : -1), 0.92)
  if (s(10) < 0.3) L.corpo(cx, cy, 1.5, 1, z, z + 0.16, 'solar', [64, 82, 104])
  // O quintal: piscina, horta, árvore grande ou só o gramado com um depósito.
  const fundo = cy - cd / 2 + d / 2
  const qy = -d / 2 + fundo / 2
  const que = s(11)
  if (que < 0.34 && w > 8.8 && fundo > 3.4) {
    L.piso(-lado * w * 0.16, qy, 5, Math.min(3.4, fundo - 0.5), 'deque')
    L.piso(-lado * w * 0.16, qy, 3.7, Math.min(2, fundo - 1.6), 'piscina', { redonda: s(12) < 0.35 })
  } else if (que < 0.52) L.piso(-lado * w * 0.14, qy, 3.4, Math.min(2.4, fundo - 0.8), 'horta')
  else L.arvore(-lado * w * 0.18, qy - 0.2, 1.05 + s(13) * 0.55)
  if (s(14) < 0.5) L.corpo(lado * (w / 2 - 1.3), -d / 2 + 1.2, 1.8, 1.5, 0, 0.5, 'zinco', [150, 146, 138])
  else L.arvore(lado * (w / 2 - 1.2), -d / 2 + 1.3, 0.85 + s(15) * 0.3)
  if (s(16) < 0.5) L.arvore(-lado * (w / 2 - 1), d / 2 - 1.1, 0.7 + s(17) * 0.25)
  const cerca = s(18) < 0.4 ? 'sebe' : s(18) < 0.75 ? 'madeira' : 'muro'
  L.cerca([[-w / 2 + 0.12, d / 2 - recuo], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [w / 2 - 0.12, d / 2 - recuo - 1]], cerca)
}

export function loja(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'calcada')
  const vaos = w > 12 ? 3 : 1
  for (let k = 0; k < vaos; k += 1) {
    const lw = (w - 0.4) / vaos
    const x = -w / 2 + 0.2 + lw * (k + 0.5)
    const z = 0.75 + (vaos > 1 ? s(k) * 0.4 : (andares - 1) * ANDAR) + s(30 + k) * 0.1
    const fundo = d - 3.2 - s(3 + k) * 1.4
    const y = -d / 2 + fundo / 2 + 0.6
    L.corpo(x, y, lw - 0.05, fundo, 0, z, 'laje', LAJES[(tom + k * 3) % LAJES.length], { habitado: true, colado: vaos > 1 })
    coberturaDaLaje(L, x, y, lw - 0.2, fundo, z, s, 10 + k * 20, 1)
    L.corpo(x, y + fundo / 2 + 0.55, lw - 0.8, 1.1, 0.42, 0.5, 'toldo', [[172, 86, 70], [84, 118, 110], [196, 158, 96], [104, 112, 142]][Math.floor(s(6 + k) * 4)])
  }
}

export function mercado(L, s) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'asfalto')
  const fundo = 10
  const y = -d / 2 + fundo / 2 + 0.6
  L.corpo(0, y, w - 1.4, fundo, 0, 1.25, 'galpao', [178, 172, 160], { habitado: true })
  L.corpo(0, y + fundo / 2 + 0.7, w * 0.34, 1.9, 0.6, 1.4, 'laje', [172, 92, 74])
  for (let k = 0; k < 4; k += 1) L.corpo(-w / 2 + 4 + k * 6.4, y - 1.6, 2, 1.4, 1.25, 1.6, 'ar', [170, 170, 166])
  L.corpo(w * 0.28, y + 2.2, 5, 2.6, 1.25, 1.4, 'solar', [64, 82, 104])
  L.piso(0, -d / 2 + fundo + 2, w - 1.4, 1.6, 'laje')
  const filas = [d / 2 - 7.6, d / 2 - 2]
  filas.forEach((vy, f) => {
    for (let k = 0; k < Math.floor((w - 5) / 1.9); k += 1) {
      const x = -w / 2 + 3.4 + k * 1.9
      if (k % 6 === 5) {
        L.piso(x, vy, 1.5, 2.9, 'canteiro')
        L.arvore(x, vy, 0.85)
        continue
      }
      L.piso(x, vy, 1.75, 3.1, 'vaga', { deitada: true })
      if (s(20 + f * 20 + k) < 0.58) L.peca(carro(s, 60 + f * 20 + k), x, vy, f ? -Math.PI / 2 : Math.PI / 2)
    }
  })
}

export function posto(L, s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'asfalto')
  L.piso(0, -d / 2 + 0.9, w, 1.8, 'gramado')
  L.corpo(-w * 0.22, -d / 2 + 3.6, 7.4, 4.4, 0, 0.85, 'laje', LAJES[tom], { habitado: true })
  coberturaDaLaje(L, -w * 0.22, -d / 2 + 3.6, 7.2, 4.2, 0.85, s, 10, 1)
  L.piso(0, d / 2 - 4.4, 11, 6, 'concreto')
  L.corpo(0, d / 2 - 4.4, 10.4, 5.2, 1, 1.18, 'marquise', [[186, 84, 66], [82, 124, 112], [204, 158, 82]][Math.floor(s(2) * 3)], { habitado: true })
  if (s(3) < 0.8) L.peca(carro(s, 4), -2.6, d / 2 - 1.1, 0)
  L.peca(carro(s, 5), w / 2 - 2.6, -d / 2 + 3.4, Math.PI / 2)
  L.corpo(w / 2 - 1, d / 2 - 1.2, 1.3, 0.5, 0, 2.2, 'letreiro', [186, 84, 66])
}

export function galpao(L, s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'concreto')
  const fundo = d - 6.4
  const y = -d / 2 + fundo / 2 + 0.7
  const naves = w > 17 && s(1) < 0.6 ? 2 : 1
  for (let k = 0; k < naves; k += 1) L.corpo((k - (naves - 1) / 2) * ((w - 1.6) / naves), y, (w - 1.6) / naves, fundo, 0, 1.7, 'galpao', [[160, 162, 160], [142, 118, 102], [122, 138, 142], [176, 166, 146]][(tom + k) % 4], { habitado: true, colado: naves > 1 })
  for (let k = 0; k < 3; k += 1) L.corpo(-w * 0.32 + k * w * 0.3, y, 1, 1, 1.7, 2, 'ventoinha', [150, 150, 146], { f: 1 })
  L.peca('caminhao', -w * 0.22, d / 2 - 2.6, s(2) < 0.5 ? 0 : Math.PI)
  if (s(3) < 0.7) L.peca(s(4) < 0.5 ? 'conteinerAzul' : 'conteinerFerrugem', w * 0.27, d / 2 - 3.6, 0)
  if (s(5) < 0.6) L.peca('cacamba', w * 0.3, d / 2 - 1.3, 0)
  L.cerca([[-w / 2 + 0.12, d / 2 - 0.2], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [w / 2 - 0.12, d / 2 - 0.2]], 'tela')
}

export function fabrica(L, s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'concreto')
  const lado = s(1) < 0.5 ? 1 : -1
  L.corpo(-lado * 5.2, -2.6, 18.4, 14.6, 0, 1.9, 'serrote', [[168, 142, 122], [150, 152, 150], [128, 134, 134]][tom % 3], { habitado: true })
  L.corpo(-lado * 9, 7.2, 10.6, 4.6, 0, 1.1, 'laje', LAJES[tom], { habitado: true })
  coberturaDaLaje(L, -lado * 9, 7.2, 10, 4.4, 1.1, s, 10, 1)
  for (let k = 0; k < 2; k += 1) L.corpo(lado * (6 + k * 3.4), -d / 2 + 2.4, 1.7, 1.7, 0, 6.4 - k * 0.8, 'chamine', [168, 112, 92], { f: 1, fumaca: true })
  for (let k = 0; k < 3; k += 1) {
    const r = 4 - (k === 2 ? 0.8 : 0)
    L.corpo(lado * (7.2 + (k % 2) * 4.3), -2.6 + Math.floor(k / 2) * 4.6 + (k === 2 ? 0 : 0.4), r, r, 0, 1.6 + s(4 + k) * 0.8, 'tanque', [[186, 184, 176], [154, 126, 104], [130, 146, 148]][k], { f: 1 })
  }
  L.corpo(lado * 5, -0.4, 0.4, 13, 0.5, 0.7, 'cano', [164, 128, 86])
  L.corpo(lado * 9, -5.9, 8, 0.4, 0.6, 0.8, 'cano', [164, 128, 86])
  L.peca('caminhao', lado * 5.5, d / 2 - 2.2, 0)
  L.peca('conteinerFerrugem', lado * 11.5, d / 2 - 2.6, Math.PI / 2)
  L.peca('conteinerAzul', lado * 13.2, d / 2 - 2.7, Math.PI / 2)
  L.cerca([[-w / 2 + 0.12, d / 2 - 0.2], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [w / 2 - 0.12, d / 2 - 0.2]], 'muro')
}

export function tanques(L, s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'concreto')
  varios(4, (k) => {
    const [x, y] = [(k % 2 ? 1 : -1) * w * 0.23, (k < 2 ? -1 : 1) * d * 0.22]
    L.piso(x, y, 7.4, 6.8, 'laje')
    const r = 5.4 - s(k) * 1.2
    L.corpo(x, y, r, r, 0, 2 + s(4 + k) * 1.2, 'tanque', [[192, 188, 178], [162, 132, 108], [140, 152, 150], [176, 164, 140]][(k + tom) % 4], { f: 1 })
  })
  L.corpo(0, 0, 0.35, d - 2, 0.4, 0.6, 'cano', [176, 134, 84])
  L.corpo(0, -d * 0.22, w * 0.4, 0.35, 0.4, 0.6, 'cano', [176, 134, 84])
  L.cerca([[-w / 2 + 0.12, d / 2 - 0.2], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [w / 2 - 0.12, d / 2 - 0.2]], 'tela')
}

export function escola(L, s, _andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'gramado')
  const lado = s(1) < 0.5 ? 1 : -1
  L.piso(-lado * 7.4, 1, 13.4, d - 3, 'calcada')
  L.corpo(-lado * 7.4, -d / 2 + 4, 13.6, 5.6, 0, 1.5, 'laje', LAJES[(tom + 4) % 8], { habitado: true })
  L.corpo(-lado * 12.4, 1.6, 4.4, 11, 0, 1.5, 'laje', LAJES[(tom + 4) % 8], { habitado: true, colado: true })
  L.corpo(-lado * 2.8, 0.4, 4.2, 8.4, 0, 1.2, 'laje', LAJES[(tom + 6) % 8], { habitado: true, colado: true })
  coberturaDaLaje(L, -lado * 7.4, -d / 2 + 4, 13, 5.4, 1.5, s, 10, 2)
  L.piso(lado * 7.2, -3.6, 12, 14.4, 'quadra')
  L.piso(lado * 4.4, d / 2 - 4.2, 5.6, 5, 'parquinho')
  L.peca('escorregador', lado * 3.4, d / 2 - 4.4, 0)
  L.peca('balanco', lado * 5.6, d / 2 - 3.4, 0)
  L.arvore(lado * 9.6, d / 2 - 3.6, 1.5)
  L.arvore(lado * 13, d / 2 - 2.6, 1.2)
  L.arvore(-lado * 7.6, 1.6, 1.3)
  L.peca('onibus', -lado * 7.5, d / 2 - 1.5, 0)
  L.cerca([[-w / 2 + 0.12, d / 2 - 0.2], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [w / 2 - 0.12, d / 2 - 0.2]], 'tela')
}

export function hospital(L, s, andares) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'calcada')
  const z = altura(andares)
  L.corpo(0, -d / 2 + 6.2, w - 3, 7.4, 0, z, 'laje', [208, 202, 188], { habitado: true })
  L.corpo(0, -1.2, 9.4, 13, 0, z + 0.5, 'heliponto', [178, 176, 170], { habitado: true })
  L.corpo(-w * 0.31, 0.8, 6.4, 5.8, 0, z * 0.55, 'laje', [198, 192, 178], { habitado: true, colado: true })
  L.corpo(w * 0.31, 0.8, 6.4, 5.8, 0, z * 0.55, 'laje', [198, 192, 178], { habitado: true, colado: true })
  coberturaDaLaje(L, -w * 0.3, -d / 2 + 6.2, 7, 7, z, s, 10, 2)
  coberturaDaLaje(L, w * 0.3, -d / 2 + 6.2, 7, 7, z, s, 30, 1)
  L.piso(0, d / 2 - 3, w - 1, 5.2, 'asfalto')
  L.corpo(0, d / 2 - 4.6, 7.2, 2.2, 0.8, 0.95, 'marquise', [186, 74, 66], { cruz: true })
  L.peca('ambulancia', -1.7, d / 2 - 1.9, 0)
  L.peca('ambulancia', w * 0.26, d / 2 - 3.6, Math.PI)
  for (let k = 0; k < 4; k += 1) {
    L.piso(-w / 2 + 2.6 + k * 1.9, d / 2 - 2.6, 1.75, 3.1, 'vaga', { deitada: true })
    if (s(50 + k) < 0.7) L.peca(carro(s, 60 + k), -w / 2 + 2.6 + k * 1.9, d / 2 - 2.6, Math.PI / 2)
  }
}

export function delegacia(L, s, andares, tom) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'calcada')
  const z = altura(andares)
  L.corpo(-2.4, -2.4, 11.6, 9.4, 0, z, 'laje', LAJES[(tom + 1) % 8], { habitado: true })
  coberturaDaLaje(L, -2.4, -3.4, 11, 6.6, z, s, 10, 1)
  L.peca('antena', 1.4, 0.6, 0, 1, z + 0.1)
  L.piso(6.4, 0, 5, d - 0.6, 'asfalto')
  for (let k = 0; k < 4; k += 1) {
    L.piso(6.8, -d / 2 + 2 + k * 2, 3.2, 1.85, 'vaga')
    if (k !== 2) L.peca('viatura', 6.8, -d / 2 + 2 + k * 2, Math.PI)
  }
  L.piso(-2.4, d / 2 - 1.7, 11.6, 2.2, 'gramado')
  L.peca('viatura', 1, d / 2 - 0.95, 0)
  L.arvore(-6.6, d / 2 - 1.7, 0.95)
}

export function praca(L, s) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'portuguesa')
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    L.piso(a * (w / 4 + 0.7), b * (d / 4 + 0.6), w / 2 - 3, d / 2 - 2.8, 'gramado', { redonda: true })
    L.arvore(a * (w / 2 - 2.6), b * (d / 2 - 2.4), 1.3 + s(a + b * 2 + 4) * 0.4)
    L.arvore(a * (w / 4 + 0.4), b * (d / 2 - 2.2), 1 + s(a * 3 + b + 9) * 0.3)
    L.peca('banco', a * 2.8, b * 2.6, b < 0 ? 0 : Math.PI)
  }
  L.piso(0, 0, 6.4, 6.4, 'portuguesa', { redonda: true })
  L.peca('chafariz', 0, 0, 0, 1)
}

export function estacionamento(L, s) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'asfalto')
  for (const lado of [-1, 1]) {
    for (let k = 0; k < Math.floor((w - 1) / 1.9); k += 1) {
      const x = -w / 2 + 1.4 + k * 1.9
      L.piso(x, lado * (d / 2 - 2), 1.75, 3.1, 'vaga', { deitada: true })
      if (s(20 + k + lado * 10) < 0.7) L.peca(carro(s, 50 + k + lado * 9), x, lado * (d / 2 - 2), (lado * Math.PI) / 2)
    }
  }
}

/** Obra: a laje crua com os ferros, o guindaste por cima, a betoneira e a caçamba. */
export function obra(L, s, andares) {
  const { w, d } = L
  L.piso(0, 0, w, d, 'terra')
  const z = altura(Math.max(3, Math.round(andares * 0.6)))
  L.corpo(0.8, -1.2, w - 4.4, d - 6.4, 0, z, 'crua', [172, 166, 154])
  L.peca('guindaste', -1.4, -1.6, s(1) * 1.4 - 0.7, 1, z + 3)
  L.peca('betoneira', -w / 2 + 2.6, d / 2 - 1.9, 0)
  L.peca('cacamba', w / 2 - 2.4, d / 2 - 1.7, 0)
  L.cerca([[-w / 2 + 0.12, d / 2 - 0.2], [-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [w / 2 - 0.12, d / 2 - 0.2], [1, d / 2 - 0.2]], 'madeira')
}
