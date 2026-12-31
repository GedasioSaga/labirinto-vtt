/** A BAÍA DENTRO DA MURALHA: uma bacia de cais escavada na cidade, o canal por baixo do muro e a porta de água que abre. */
import { aguaEm, campoDoEstado } from '../agua.js'
import { comprimento, curto, dentroDoContorno, distanciaAoTrecho, pontoMaisPerto, sorte } from '../contas.js'
import { deFabrica, faixa, intocaveis, liga, medida, opcoes, quadrados, ruasPerto } from './controles.js'
import { anelDaCidade, aoRedor } from './muros.js'
import { pondoEm, torre } from './pecasDeGuerra.js'

export const ESCOLHAS_DA_BACIA = [
  liga('aberta', 'Porta de água aberta', 'As duas folhas encostam no canal', true, { aVista: true }),
  medida('raio', 'Tamanho', [12, 34, 1], 20, { aVista: true, dizer: (v) => quadrados(v * 2) }),
  opcoes('feitio', 'Formato', [['redonda', 'Redonda'], ['oitavada', 'Oito lados'], ['solta', 'Irregular']], 'redonda'),
  liga('ilha', 'Forte no meio', 'Uma ilha redonda com torre', true, { aVista: true }),
  faixa('onde', 'Onde na muralha', ['De um lado', 'Do outro'], 0.5),
  liga('barcos', 'Barcos parados', 'Em volta da bacia', true),
]
const DE_FABRICA = deFabrica(ESCOLHAS_DA_BACIA)
const MEIO_CANAL = 3.8
/** Até onde o canal vai buscar a água de fora. */
const LONGE_DA_AGUA = 70

export function assentar(estado, escolhas) {
  const e = { ...DE_FABRICA, ...escolhas }
  const anel = anelDaCidade(estado)
  const campo = campoDoEstado(estado, false)
  if (!anel || !campo) return null
  const volta = aoRedor(anel.p, estado.largura, estado.altura)
  const proibido = intocaveis(estado)
  for (const aperto of [1, 0.8, 0.62]) {
    const R = e.raio * aperto
    const bons = []
    for (let s = 0; s < volta.total; s += 3) {
      const [x, y] = volta.em(s)
      const [nx, ny] = volta.rumo(s, 8)
      let longe = 2
      while (longe < LONGE_DA_AGUA && aguaEm(campo, x + nx * longe, y + ny * longe) < 2) longe += 1
      if (longe >= LONGE_DA_AGUA) continue
      const c = [x - nx * (R + 7), y - ny * (R + 7)]
      if (!dentroDoContorno(anel.p, ...c) || pontoMaisPerto(volta.linha, ...c).d < R + 3) continue
      if (proibido.some(([a, b, r]) => comprimento(a - c[0], b - c[1]) < r + R + 2)) continue
      if (estado.ruas.some((r) => r.feitio === 'cais' && r.p.some((_, i) => i && distanciaAoTrecho(x + nx * longe, y + ny * longe, ...r.p[i - 1], ...r.p[i]) < MEIO_CANAL + 9))) continue
      const nota = longe * 1.4 + ruasPerto(estado, ...c, R) * 16 + ruasPerto(estado, x, y, 7) * 40 + (aguaEm(campo, ...c) > -R ? 30 : 0)
      bons.push({ nota, s, x, y, nx, ny, longe, c })
    }
    if (!bons.length) continue
    const melhor = Math.min(...bons.map((b) => b.nota))
    // A régua escolhe entre os lugares bons, na ordem de quem dá a volta na muralha.
    const servem = bons.filter((b) => b.nota < melhor + 45)
    const l = escolhas.onde === undefined ? servem.find((b) => b.nota === melhor) : servem[Math.round(e.onde * (servem.length - 1))]
    return montar(e, R, l)
  }
  return null
}

function montar(e, R, { x, y, nx, ny, longe, c }) {
  const n = e.feitio === 'oitavada' ? 8 : 36
  const g = Math.atan2(ny, nx)
  const p = Array.from({ length: n }, (_, k) => {
    const a = g + ((k + (n === 8 ? 0.5 : 0)) / n) * Math.PI * 2
    const r = R * (e.feitio === 'solta' ? 0.88 + 0.13 * Math.sin(a * 2 + x) + 0.08 * Math.sin(a * 5 + y) : 1)
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r].map(curto)
  })
  const canal = [[c[0] + nx * R * 0.7, c[1] + ny * R * 0.7], [x + nx * (longe + 3), y + ny * (longe + 3)]].map((v) => v.map(curto))
  const ilha = Array.from({ length: 20 }, (_, k) => [c[0] + Math.cos((k / 20) * Math.PI * 2) * R * 0.33, c[1] + Math.sin((k / 20) * Math.PI * 2) * R * 0.33].map(curto))
  return {
    posta: { x: curto(c[0]), y: curto(c[1]), g: curto(g), r: curto(R), porta: [curto(x), curto(y)] },
    formas: [{ faz: 'agua', p, beira: 'cais' }, { faz: 'agua', p: canal, raio: MEIO_CANAL, beira: 'cais' }, ...(e.ilha ? [{ faz: 'terra', p: ilha, beira: 'cais' }] : [])],
    // A ilhota nasce seca: sem isto a casa que já estava ali ficava embaixo da torre.
    chao: [p],
    linhas: [[[[x, y], [x + nx, y + ny]], MEIO_CANAL + 4]],
  }
}

export function enfeites({ posta, ...escolhas }, viradaPara) {
  const e = { ...DE_FABRICA, ...escolhas }
  if (!e.barcos) return []
  const n = Math.round(posta.r / 3.4)
  return Array.from({ length: n }, (_, k) => {
    const h = sorte(141, k, Math.round(posta.x))
    const a = posta.g + 0.7 + ((k + 0.5) / n) * (Math.PI * 2 - 1.4)
    const nome = ['pesqueiro', 'veleiro', 'cargueiro', 'navioDeDois'][Math.floor(h * (posta.r > 17 ? 4 : 3))]
    const v = viradaPara(nome, a)
    const r = posta.r - (nome === 'navioDeDois' ? 6.4 : 4.4)
    return { tipo: 'objeto', peca: v.peca, x: curto(posta.x + Math.cos(a) * r), y: curto(posta.y + Math.sin(a) * r), giro: v.giro, tam: 1 }
  }).filter((_, k) => sorte(142, k) > 0.25)
}

export function pecas({ posta, ...escolhas }) {
  const e = { ...DE_FABRICA, ...escolhas }
  const o = []
  const por = pondoEm(o, ...posta.porta, posta.g)
  // As folhas da porta: de madeira e ferro, de través no canal ou abertas junto das paredes dele.
  for (const lado of [-1, 1]) {
    const [u, v, g] = e.aberta ? [4.4, lado * (MEIO_CANAL - 0.35), 0] : [2.7, lado * MEIO_CANAL * 0.5, Math.PI / 2]
    por('caixa', u, v, { g, a: MEIO_CANAL * (e.aberta ? 0.96 : 1), b: 0.6, z0: 0, z1: 3.4, m: 'madeira', c: [112, 80, 52], fiada: 0.3 })
    for (const t of [-0.3, 0, 0.3]) por('caixa', e.aberta ? u + t * MEIO_CANAL : u, e.aberta ? v : v + t * MEIO_CANAL, { g, a: 0.2, b: 0.72, z0: 0, z1: 0, m: 'ferro' })
  }
  // O arco por cima do canal, da largura do muro, entre as duas torres.
  por('caixa', 0, 0, { a: 3.4, b: MEIO_CANAL * 2 + 3, z0: 0, z1: 6, m: 'pedra', fiada: 0.8 })
  por('caixa', 0, 0, { a: 2.2, b: MEIO_CANAL * 2 + 3, z0: 0, z1: 0, m: 'laje', c: [150, 144, 130], semSombra: true })
  for (let k = -3; k <= 3; k += 1) for (const u of [-1.45, 1.45]) por('caixa', u, k * 1.25, { a: 0.5, b: 0.7, z0: 0, z1: 0.8, m: 'laje', liso: true })
  // O guincho da porta, no meio do passeio.
  por('cano', 0, -1.6, { g: Math.PI / 2, a: 3.2, b: 0.34, z0: 0, z1: 0.8, m: 'madeira' })
  for (const v of [-1.7, 1.7]) por('caixa', 0, v, { a: 1.3, b: 0.2, z0: 0, z1: 0.9, m: 'ferro' })
  for (const lado of [-1, 1]) torre(por, 0.4, lado * (MEIO_CANAL + 2.3), 2.9, { alta: 10, chapeu: 'ardosia' })
  if (e.ilha) {
    const doForte = pondoEm(o, posta.x, posta.y, posta.g)
    const r = posta.r * 0.33
    doForte('roda', 0, 0, { a: r - 0.8, furo: r - 1.9, z0: 0, z1: 2.4, m: 'pedra' })
    for (let k = 0; k < 8; k += 1) doForte('caixa', Math.cos(k * 0.785) * (r - 1.2), Math.sin(k * 0.785) * (r - 1.2), { g: k * 0.785, a: 0.5, b: 0.9, z0: 0, z1: 0.8, m: 'laje', liso: true })
    torre(doForte, 0, 0, Math.max(2.2, r * 0.48), { alta: 11, chapeu: 'telha' })
  }
  return o
}
