/**
 * O PORTO FECHADO: dois molhes de pedra que saem da margem e quase se encontram, a torre em cada ponta, a corrente que sobe
 * entre elas, as estátuas gigantes na boca, as docas em pente talhadas na terra e os armazéns compridos atrás delas.
 */
import { aguaEm, campoDoEstado, rumoDoMar } from '../agua.js'
import { comprimento, curto, curva, distanciaAoTrecho, sorte } from '../contas.js'
import { deFabrica, intocaveis, liga, medida, meioDasCasas, opcoes, quadrados, ruasPerto } from './controles.js'
import { estatua, pondoEm, torre } from './pecasDeGuerra.js'
import { daqui } from './solidos.js'

export const ESCOLHAS_DO_PORTO = [
  liga('corrente', 'Corrente levantada', 'Fecha a boca do porto; baixa, some na água', true, { aVista: true }),
  liga('estatuas', 'Estátuas gigantes', 'Uma de cada lado da boca', true, { aVista: true }),
  medida('docas', 'Docas em pente', [0, 10, 1], 5, { aVista: true }),
  opcoes('feitio', 'Molhes', [['arco', 'Em arco'], ['reto', 'Retos']], 'arco'),
  opcoes('estatua', 'Estátua de', [['pedra', 'Pedra'], ['marmore', 'Mármore'], ['bronze', 'Bronze']], 'pedra'),
  medida('largura', 'Largura', [44, 130, 2], 76, { dizer: quadrados }),
  medida('boca', 'Boca', [10, 34, 1], 17, { dizer: quadrados }),
  liga('talhadas', 'Docas talhadas na terra', 'A água entra entre elas', true),
  medida('armazens', 'Armazéns compridos', [0, 8, 1], 4),
  liga('barcos', 'Barcos parados', 'Encostados nas docas', true),
]
const DE_FABRICA = deFabrica(ESCOLHAS_DO_PORTO)
const [LARGURA_DO_MOLHE, COMPRIDA_A_DOCA] = [4.4, 15]
/** Quanto o cais de pedra avança na água onde não dá para cavar. */
const AVANCA_O_CAIS = 15
const NAVIOS = ['navio', 'navioDeDois', 'pesqueiro', 'veleiro', 'cargueiro']

export function assentar(estado, escolhas) {
  const e = { ...DE_FABRICA, ...escolhas }
  const campo = campoDoEstado(estado, false)
  if (!campo) return null
  // Se o tamanho pedido não cabe na costa dele, tenta um menor.
  for (const aperto of [1, 0.8, 0.62]) {
    const lugar = naCosta(estado, campo, e.largura * aperto, e.boca)
    if (lugar) return montar(estado, campo, e, lugar)
  }
  return null
}

function naCosta(estado, campo, W, boca) {
  const P = W * 0.62
  const [cx, cy] = meioDasCasas(estado)
  const { largura: L, altura: A } = estado
  let melhor = null
  for (let y = 6; y < A - 6; y += 4) for (let x = 6; x < L - 6; x += 4) {
    const d = aguaEm(campo, x, y)
    if (d < 0 || d > 3.6) continue
    const rumo = rumoDoMar(campo, x, y)
    if (!rumo) continue
    const g = Math.atan2(rumo[1], rumo[0])
    const em = daqui(x, y, g)
    const dentro = ([a, b], m = 6) => a > m && b > m && a < L - m && b < A - m
    if (![[P + 6, 0], [P * 0.8, W * 0.5], [P * 0.8, -W * 0.5]].every((v) => dentro(em(...v)))) continue
    // Água funda em toda a frente, e terra atrás para as docas.
    if (![[P * 0.5, 0], [P, 0], [P * 0.7, W * 0.42], [P * 0.7, -W * 0.42], [P + 7, boca], [P + 7, -boca]].every((v) => aguaEm(campo, ...em(...v)) > 3)) continue
    const terra = [[-10, 0], [-10, W * 0.25], [-10, -W * 0.25]].filter((v) => dentro(em(...v)) && aguaEm(campo, ...em(...v)) < 0).length
    if (terra < 2) continue
    const nota = comprimento(x - cx, y - cy) - terra * 6
    if (!melhor || nota < melhor.nota) melhor = { nota, x, y, g, W, P }
  }
  return melhor
}

function montar(estado, campo, e, { x, y, g, W, P }) {
  const em = daqui(x, y, g)
  /** Onde a terra acaba, a `v` do meio: anda da água para trás. */
  const margem = (v) => {
    for (let u = P * 0.45; u > -34; u -= 0.5) if (aguaEm(campo, ...em(u, v)) <= 0) return u
    return null
  }
  const bracos = [-1, 1].map((lado) => {
    const u0 = margem((lado * W) / 2) ?? 0
    const pontos = e.feitio === 'arco'
      ? [[u0 - 4, 0.5 * W], [u0 + (P - u0) * 0.42, 0.53 * W], [P * 0.86, 0.42 * W], [P, e.boca / 2 + 2.4]]
      : [[u0 - 4, 0.5 * W], [P * 0.86, 0.5 * W], [P, e.boca / 2 + 2.4]]
    const p = pontos.map(([u, v]) => em(u, v * lado))
    return (e.feitio === 'arco' ? curva(p, 5) : p).map((v) => v.map(curto))
  })
  // As docas: um dente de água para dentro da terra e, entre dois dentes, o cais que avança.
  const n = e.docas
  const cada = n ? Math.min(11, (W - 14) / n) : 0
  const proibido = intocaveis(estado)
  const [docas, dentes, formas, chao] = [[], [], [], []]
  const cantos = (u0, u1, v0, v1) => [em(u0, v0), em(u1, v0), em(u1, v1), em(u0, v1)].map((v) => v.map(curto))
  const livre = (u0, u1, v, r) => [u0, (u0 + u1) / 2, u1].every((u) => {
    const q = em(u, v)
    return !ruasPerto(estado, ...q, r) && !proibido.some(([a, b, raio]) => comprimento(q[0] - a, q[1] - b) < raio + r) && !estado.muralhas.some((m) => m.p.some((b, i) => (i || m.fechada) && distanciaAoTrecho(...q, ...m.p[(i + m.p.length - 1) % m.p.length], ...b) < r + 2))
  })
  for (let k = 0; k < n; k += 1) {
    const v = (k - (n - 1) / 2) * cada
    const u = margem(v)
    // Onde já há um píer dele, a doca nova não entra.
    if (u === null || estado.ruas.some((r) => r.feitio && r.feitio !== 'cais' && r.p.some((_, i) => i && [2, 8, 14].some((du) => distanciaAoTrecho(...em(u + du, v), ...r.p[i - 1], ...r.p[i]) < cada * 0.42)))) continue
    const talha = e.talhadas && livre(u - 13, u, v + cada / 2, cada * 0.3) ? 13 : 0
    if (talha && k < n - 1) {
      formas.push({ faz: 'agua', p: cantos(u - talha, u + 3, v + cada / 2 - cada * 0.27, v + cada / 2 + cada * 0.27), beira: 'cais' })
      chao.push(cantos(u - talha - 1, u + 1, v, v + cada))
      // O dedo de terra que sobra entre dois dentes é cais de laje.
      dentes.push([...em(u - talha / 2 - 1, v), talha + 1.6, cada * 0.44, 0].map(curto))
    }
    // Com rua na beira não há o que cavar: em vez de um dente de água, é o cais de pedra que avança.
    const avanca = e.talhadas && !talha && k < n - 1 && !estado.ruas.some((r) => r.feitio && r.feitio !== 'cais' && r.p.some((_, i) => i && [3, 10, 17].some((du) => distanciaAoTrecho(...em(u + du, v + cada / 2), ...r.p[i - 1], ...r.p[i]) < cada * 0.36 + 2)))
    if (avanca) {
      dentes.push([...em(u + AVANCA_O_CAIS / 2 - 1, v + cada / 2), AVANCA_O_CAIS, cada * 0.42, 1].map(curto))
    }
    docas.push([...em(u + COMPRIDA_A_DOCA / 2 - 1 - talha * 0.2, v), COMPRIDA_A_DOCA + talha * 0.4].map(curto))
  }
  const armazens = []
  for (let k = 0; k < e.armazens; k += 1) {
    const v = (k - (e.armazens - 1) / 2) * 18
    const u0 = margem(v)
    if (u0 === null) continue
    // Encosta o mais perto que as ruas e a muralha deixarem.
    const lugar = [16, 12, 9].flatMap((longo) => [0, 1].flatMap((deQuina) => Array.from({ length: 13 }, (_, i) => [longo, deQuina, u0 - 7 - i * 3]))).find(([longo, deQuina, u]) => {
      const meio = longo / 2 - 3
      const cabe = deQuina ? livre(u - meio, u + meio, v, 3.7) : livre(u, u, v - meio, 3.7) && livre(u, u, v, 3.7) && livre(u, u, v + meio, 3.7)
      return cabe && aguaEm(campo, ...em(u, v)) < -4 && !armazens.some((o) => comprimento(o[0] - em(u, v)[0], o[1] - em(u, v)[1]) < (o[2] + longo) / 2 + 1)
    })
    if (!lugar) continue
    const [longo, deQuina, u] = lugar
    armazens.push([...em(u, v).map(curto), longo, deQuina])
    const [du, dv] = deQuina ? [longo / 2 + 0.8, 4] : [4, longo / 2 + 0.8]
    chao.push(cantos(u - du, u + du, v - dv, v + dv))
  }
  const [px, py] = em(P * 0.5, 0)
  // O quebra-mar de antes ficaria em cima dos molhes: enquanto o porto existe, ele sai.
  const tiraRuas = estado.ruas.filter((r) => r.feitio === 'quebramar' && r.p.some((q) => comprimento(q[0] - px, q[1] - py) < W * 0.62 + 14)).map((r) => r.id)
  const pontas = bracos.map((b) => b.at(-1))
  return { posta: { x: curto(px), y: curto(py), g: curto(g), r: curto(W * 0.62), bracos, pontas, docas, dentes, cada: curto(cada), armazens }, formas, chao, tiraRuas }
}

/** Os barcos que esperam nas docas, com as peças de sempre do porto. */
export function enfeites({ posta, ...escolhas }, viradaPara) {
  const e = { ...DE_FABRICA, ...escolhas }
  if (!e.barcos) return []
  return posta.docas.slice(1).flatMap(([x, y, a], k) => {
    const h = sorte(131, Math.round(x), Math.round(y))
    if (h < 0.18) return []
    const nome = NAVIOS[Math.floor(h * 997) % (posta.cada > 8.5 ? 5 : 4) + (posta.cada > 8.5 ? 0 : 1)] || 'veleiro'
    const [qx, qy] = posta.docas[k]
    const [mx, my] = [(x + qx) / 2, (y + qy) / 2]
    const v = viradaPara(nome, posta.g)
    const u = (h - 0.5) * a * 0.3 + 2
    return [{ tipo: 'objeto', peca: v.peca, x: curto(mx + Math.cos(posta.g) * u), y: curto(my + Math.sin(posta.g) * u), giro: v.giro, tam: 1 }]
  })
}

export function pecas({ posta, ...escolhas }) {
  const e = { ...DE_FABRICA, ...escolhas }
  const o = []
  const { x, y, g } = posta
  // O molhe: a pedra solta no pé, o muro largo, o passeio e o parapeito do lado do mar aberto.
  for (const p of posta.bracos) {
    const [a, b] = [p[0], p.at(-1)]
    const meio = p[Math.floor(p.length / 2)]
    const [q, r] = [p[Math.floor(p.length / 2) - 1] || a, meio]
    // O lado de fora é o que fica mais longe do meio do porto.
    const n = [-(r[1] - q[1]), r[0] - q[0]]
    const lado = (meio[0] - x) * n[0] + (meio[1] - y) * n[1] > 0 ? 1 : -1
    o.push({ f: 'faixa', p, a: LARGURA_DO_MOLHE + 3.4, z0: 0, z1: 0.3, m: 'rocha', borda: 2 })
    o.push({ f: 'faixa', p, a: LARGURA_DO_MOLHE, z0: 0, z1: 2.6, m: 'pedra', fiada: 0.8, borda: 0.8 })
    o.push({ f: 'faixa', p, a: LARGURA_DO_MOLHE - 1.2, z0: 0, z1: 0, m: 'laje', c: [166, 158, 142], semSombra: true })
    o.push({ f: 'faixa', p, de: lado > 0 ? LARGURA_DO_MOLHE / 2 - 0.7 : -LARGURA_DO_MOLHE / 2, ate: lado > 0 ? LARGURA_DO_MOLHE / 2 : -LARGURA_DO_MOLHE / 2 + 0.7, z0: 0, z1: 0.9, m: 'pedra', fiada: 0.7 })
    const por = pondoEm(o, ...a, g)
    torre(por, 0, 0, 2.7, { alta: 6 })
    const daPonta = pondoEm(o, ...b, g)
    daPonta('roda', 0, 0, { a: 5.6, z0: 0, z1: 0.4, m: 'rocha' })
    torre(daPonta, 0, 0, 3.8, { alta: 11, chapeu: 'ardosia' })
  }
  aCorrente(o, posta.pontas, e.corrente)
  if (e.estatuas) for (const [k, [px, py]] of posta.pontas.entries()) {
    const lado = k ? 1 : -1
    const [qx, qy] = daqui(px, py, g)(7.6, lado * 4.2)
    const por = pondoEm(o, qx, qy, g - lado * 0.16)
    por('roda', 0, 0, { a: 6, z0: 0, z1: 0.4, m: 'rocha' })
    estatua(k ? por : espelhada(por), e.estatua)
  }
  for (const [px, py, a] of posta.docas) {
    const por = pondoEm(o, px, py, g)
    por('caixa', 0, 0, { a, b: 2.7, z0: 0, z1: 0.9, m: 'pedra', fiada: 0.7 })
    por('caixa', 0, 0, { a: a - 0.5, b: 2, z0: 0, z1: 0, m: 'tabua', atraves: true, semSombra: true })
    for (let k = 0; k < 4; k += 1) for (const lado of [-1, 1]) por('roda', a * (0.44 - k * 0.24), lado * 1.2, { a: 0.2, z0: 0, z1: 0.5, m: 'madeira' })
    const h = sorte(133, Math.round(px), Math.round(py))
    for (let k = 0; k < 3; k += 1) por('caixa', a * (0.3 - k * 0.22) + h, (sorte(134, k, Math.round(px)) - 0.5) * 0.9, { g: h * 5 + k, a: 0.8, b: 0.7, z0: 0, z1: 0.6, m: k % 2 ? 'tabua' : 'madeira' })
  }
  for (const [px, py, a, b, naAgua] of posta.dentes) {
    const por = pondoEm(o, px, py, g)
    if (naAgua) {
      por('caixa', 0, 0, { a: a + 0.7, b: b + 0.7, z0: 0, z1: 0.3, m: 'pedraEscura' })
      por('caixa', 0, 0, { a, b, z0: 0, z1: 0.6, m: 'pedra', fiada: 0.8 })
      por('caixa', 0, 0, { a: a - 1.1, b: b - 1.1, z0: 0, z1: 0, m: 'laje', c: [150, 142, 126], semSombra: true })
    } else por('caixa', 0, 0, { a, b, z0: 0, z1: 0, m: 'laje', c: [150, 142, 126], chao: true, semSombra: true })
    // Um guindaste na ponta e a carga da semana pelo meio.
    por('roda', a * 0.36, 0, { a: 0.9, z0: 0, z1: 1.1, m: 'madeira' })
    por('caixa', a * 0.36 + 1.6, 1.1, { g: 0.6, a: 4.4, b: 0.36, z0: 0, z1: 3.4, m: 'madeira' })
    for (let k = 0; k < 7; k += 1) {
      const h = sorte(138, k, Math.round(px))
      por(k % 3 ? 'caixa' : 'roda', a * (0.22 - k * 0.1), (h - 0.5) * b * 0.6, { g: h * 4, a: k % 3 ? 0.95 : 0.5, b: 0.8, z0: 0, z1: 0.8, m: k % 2 ? 'tabua' : 'madeira' })
    }
  }
  for (const [px, py, longo, deQuina] of posta.armazens) {
    const por = pondoEm(o, px, py, g + (deQuina ? 0 : Math.PI / 2))
    const h = sorte(135, Math.round(px), Math.round(py))
    por('caixa', 0, 0, { a: longo - 0.4, b: 6, z0: 0, z1: 3.2, m: 'pedra' })
    por('caixa', 0, 0, { a: longo + 0.2, b: 6.6, z0: 0, z1: 0.8, m: h < 0.4 ? 'ardosia' : 'telha', aguas: 2 })
    for (const u of longo > 13 ? [-5, 0, 5] : [-longo / 4, longo / 4]) por('caixa', u, 0, { a: 1.5, b: 1.1, z0: 0, z1: 0.8, m: 'telha', aguas: 2, c: [128, 74, 58] })
    for (let k = 0; k < longo / 2.7; k += 1) por('caixa', 1 - longo / 2 + k * 2.7, -4.2 - sorte(136, k) * 0.7, { g: sorte(137, k) * 2, a: 0.95, b: 0.85, z0: 0, z1: 0.7, m: 'tabua' })
  }
  return o
}
/** A estátua do outro lado segura a espada na mão de dentro. */
const espelhada = (por) => (f, u, v, resto) => por(f, u, -v, { ...resto, ...(resto.g ? { g: -resto.g } : null) })

/** Os elos: deitados e de pé, um sim, um não. Baixa, ela aparece só como sombra debaixo da água. */
function aCorrente(o, [a, b], levantada) {
  const l = comprimento(b[0] - a[0], b[1] - a[1])
  const g = Math.atan2(b[1] - a[1], b[0] - a[0])
  const n = Math.max(4, Math.round(l / 0.95))
  for (let k = 1; k < n; k += 1) {
    const t = k / n
    // Pesada, ela faz barriga para o lado de dentro.
    const cai = Math.sin(t * Math.PI) * (levantada ? 0.5 : 1.8)
    const [x, y] = [a[0] + (b[0] - a[0]) * t - Math.sin(g) * cai, a[1] + (b[1] - a[1]) * t + Math.cos(g) * cai]
    const base = { x: curto(x), y: curto(y), g: curto(g), m: 'ferro', z0: 0, passa: true }
    if (!levantada) o.push({ ...base, f: 'caixa', a: 1.2, b: 0.5, z1: 0, opaco: 0.3, semSombra: true })
    else if (k % 2) {
      o.push({ ...base, f: 'caixa', a: 1.3, b: 0.86, z1: curto(1.6 + Math.abs(t - 0.5) * 5), c: [98, 98, 104] })
      o.push({ ...base, f: 'caixa', a: 0.66, b: 0.3, z1: 0, c: [52, 74, 74], semSombra: true })
    } else o.push({ ...base, f: 'caixa', a: 1.3, b: 0.34, z1: curto(1.6 + Math.abs(t - 0.5) * 5), c: [120, 120, 126] })
  }
}
