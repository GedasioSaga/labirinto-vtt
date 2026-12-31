/** O ZOOLÓGICO (31/12/2026): o território de cada bicho, com os bichos que andam devagar dentro dele, e o abrigo. Tudo visto de cima. */
import { fbm, misturar, type Rgb } from '../../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../../apoioDaLoja'
import { dentro, puxar } from '../../apoioDaTransmissao'
import { sorte, VOLTA } from '../../basesNoCeu/apoio'
import { mais, type Cor } from '../../dirigiveis/apoio'
import { barra, cadeia, caixa, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../../formas'
import { juntos, naCupula, naMedida, noTubo, porSombraEmCima, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, emPassosIguais, emTabuas, MADEIRA_ESCURA, MATO, porMato, porTelhadinho, voltaLisa } from '../apoio'
import { BRANCO, manchado, NOITE, PALHA, porAgua, porPedras, porSombraDaBeira, ROCHA, TINTA_ESCURA } from './apoio'

export type Bicho = 'leao' | 'elefante' | 'girafa' | 'pinguins' | 'tartaruga' | 'aves'

const JUBA: Rgb = [0x94, 0x60, 0x40]
const DOURADO: Rgb = [0xd2, 0xa6, 0x6a]
const CINZA_DO_ELEFANTE: Rgb = [0x94, 0x94, 0x98]
const MANCHA: Rgb = [0x96, 0x62, 0x40]
const PENA_ROSA: Rgb = [0xec, 0x9a, 0x98]
const CASCO: Rgb = [0x86, 0x74, 0x48]

/** O dorso: a luz do lado de cima e o pelo com manchas largas. */
const dorso = (rx: number, ry: number, n: number, mais_?: Pincel): Pincel => juntos(naCupula(0, 0, rx * 1.15, ry * 1.2, undefined, 0.34, 16), (x, y, s) => { s[3] += 0.06 * fbm(x / 500 + 0.5, y / 500 + 0.5, 30, 2, n) }, mais_)

function porOlhos(q: Obra, x: number, y: number, r: number, z: number, n: number): void {
  for (const l of [-1, 1]) q.chapa(elipse(x, l * y, r, r), z, [0x24, 0x1e, 0x1c], n + l, { camada: 5, contorno: 0.1 })
}
/** As quatro patas, com o passo trocado: uma de cada lado à frente. */
function porPatas(q: Obra, onde: readonly (readonly [number, number])[], rx: number, ry: number, cor: Cor, n: number): void {
  for (const [i, [x, y]] of onde.entries()) q.bloco(elipse(x + (i % 2 === 0 ? 3 : -3), y, rx, ry), 1, 6, cor, n + i, { camada: 4, bisel: ry * 0.5, contorno: 0.5 })
}

/** O leão andando, com a cabeça para a direita. A leoa vem sem juba. */
function porLeao(q: Obra, k: number, femea: boolean, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number): Forma => elipse(cx * k, cy * k, rx * k, ry * k)
  q.bloco(cadeia([[-30 * k, 0], [-44 * k, 5 * k], [-54 * k, 0]], 2.4 * k), 6, 9, mais(DOURADO, JUBA, 0.3), n, { camada: 4, bisel: 1.4, contorno: 0.46 })
  q.bloco(e(-56, -1, 4.6, 3.6), 6, 10, JUBA, n + 1, { camada: 4, bisel: 1.8, contorno: 0.46 })
  porPatas(q, [[20 * k, -14 * k], [20 * k, 14 * k], [-22 * k, 14 * k], [-22 * k, -14 * k]], 9 * k, 5.4 * k, mais(DOURADO, MADEIRA_ESCURA, 0.16), n + 2)
  q.bloco(uniao(e(-20, 0, 17, 13.4), e(4, 0, 24, 12.4)), 6, 20, DOURADO, n + 7, { camada: 4, bisel: 6 * k, contorno: 0.54, pincel: dorso(34 * k, 15 * k, n) })
  if (!femea) q.bloco({ b: [2 * k, -22 * k, 48 * k, 22 * k], d: (x, y) => { const a = Math.atan2(y, x - 26 * k); return Math.hypot(x - 26 * k, y) - k * (18 + 2.4 * Math.sin(a * 11)) } }, 16, 24, JUBA, n + 9, { camada: 5, bisel: 5 * k, contorno: 0.54, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.16 * Math.sin(Math.atan2(y, x - 26 * k) * 22) - 0.004 * (x + y) } })
  const cara = femea ? 28 : 31
  for (const l of [-1, 1]) q.bloco(e(cara - 7, l * 9, 4.4, 4), 22, 27, mais(DOURADO, JUBA, 0.34), n + 11 + l, { camada: 5, bisel: 1.8, contorno: 0.5 })
  q.bloco(uniao(e(cara, 0, 11, 10), e(cara + 10, 0, 6.6, 5.6)), 22, 29, misturar(DOURADO, CREME, 0.26), n + 14, { camada: 5, bisel: 3.6 * k, contorno: 0.52 })
  porOlhos(q, (cara + 5) * k, 4.2 * k, 1.5 * k, 29.4, n + 16)
  q.chapa(e(cara + 15.4, 0, 2.2, 2.8), 29.4, [0x3a, 0x28, 0x24], n + 18, { camada: 5, contorno: 0.2 })
}

function porElefante(q: Obra, k: number, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number): Forma => elipse(cx * k, cy * k, rx * k, ry * k)
  const cor = CINZA_DO_ELEFANTE
  q.bloco(barra(-44 * k, 0, -56 * k, 4 * k, 3 * k), 8, 11, mais(cor, TINTA_ESCURA, 0.3), n, { camada: 4, bisel: 1.2, contorno: 0.46 })
  porPatas(q, [[18 * k, -20 * k], [18 * k, 20 * k], [-28 * k, 20 * k], [-28 * k, -20 * k]], 10 * k, 8 * k, mais(cor, TINTA_ESCURA, 0.24), n + 1)
  q.bloco(uniao(e(-20, 0, 27, 23), e(6, 0, 24, 20)), 8, 34, cor, n + 6, { camada: 4, bisel: 9 * k, contorno: 0.56, pincel: dorso(44 * k, 25 * k, n, (x, y, s, _z, topo) => { if (topo) s[3] -= 0.06 * dentro(3.8 * k - Math.abs(naRepeticao(x + 0.2 * y, 9 * k) - 4.5 * k), 1) }) })
  // As orelhas abertas, a tromba que balança para a frente e as presas.
  for (const l of [-1, 1]) q.bloco(elipseGirada(24 * k, l * 22 * k, 11 * k, 15 * k, l * -0.5), 26, 31, mais(cor, [0xb0, 0x92, 0x90], 0.24), n + 8 + l, { camada: 5, bisel: 3.4 * k, contorno: 0.54 })
  for (const l of [-1, 1]) q.bloco(cadeia([[44 * k, l * 7 * k], [55 * k, l * 9 * k], [62 * k, l * 5 * k]], 2.6 * k), 18, 22, CREME, n + 11 + l, { camada: 5, bisel: 1.4, contorno: 0.48 })
  q.bloco(cadeia([[42 * k, 0], [56 * k, -1 * k], [66 * k, 4 * k], [72 * k, 11 * k]], 5 * k), 20, 28, cor, n + 14, { camada: 5, bisel: 2.6 * k, contorno: 0.54, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= 0.14 * dentro(naRepeticao(x + y * 0.6, 5 * k) - 1, 1) } })
  q.bloco(e(33, 0, 17, 15), 28, 40, mais(cor, BRANCO, 0.07), n + 16, { camada: 5, bisel: 7 * k, contorno: 0.54, pincel: naCupula(33 * k, 0, 20 * k, 18 * k, undefined, 0.3, 16) })
  porOlhos(q, 42 * k, 9 * k, 1.7 * k, 40.4, n + 18)
}

/** As manchas em rede da girafa. */
const emManchas = (k: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const c = 9 * k
  const [i, j] = [Math.floor(x / c), Math.floor((y + (naRepeticao(Math.floor(x / c), 2) === 1 ? c / 2 : 0)) / c)]
  const [u, v] = [x - (i + 0.5) * c, y + (naRepeticao(i, 2) === 1 ? c / 2 : 0) - (j + 0.5) * c]
  puxar(s, MANCHA, 0.86 * dentro(Math.hypot(u, v) - c * (0.36 + 0.12 * sorte(i * 7 + j * 31)), 1.2))
}
function porGirafa(q: Obra, k: number, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number): Forma => elipse(cx * k, cy * k, rx * k, ry * k)
  const pelo: Rgb = [0xe4, 0xc0, 0x7e]
  q.bloco(cadeia([[-34 * k, 0], [-48 * k, -4 * k]], 1.8 * k), 10, 12, mais(pelo, MANCHA, 0.4), n, { camada: 4, bisel: 1, contorno: 0.44 })
  porPatas(q, [[2 * k, -12 * k], [2 * k, 12 * k], [-28 * k, 12 * k], [-28 * k, -12 * k]], 6 * k, 4.6 * k, mais(pelo, MANCHA, 0.3), n + 1)
  q.bloco(uniao(e(-22, 0, 15, 12.4), e(-4, 0, 17, 12)), 10, 30, pelo, n + 6, { camada: 4, bisel: 5 * k, contorno: 0.54, pincel: juntos(emManchas(k), dorso(26 * k, 14 * k, n)) })
  porSombraEmCima(q.em(5 * k, 9 * k), barra(8 * k, 0, 50 * k, 0, 9 * k), 6, n + 7, 4, 0.2)
  q.bloco(barra(6 * k, 0, 48 * k, 0, 9.4 * k), 30, 50, pelo, n + 8, { camada: 5, bisel: 1, contorno: 0.54, pincel: juntos(emManchas(k * 0.8), noTubo([[0, 0], [60 * k, 0]], 5 * k, undefined, 0.44, 18)) })
  q.bloco(barra(8 * k, 0, 46 * k, 0, 2 * k), 50, 52, MANCHA, n + 9, { camada: 5, bisel: 0.8, contorno: 0.3 })
  for (const l of [-1, 1]) q.bloco(elipseGirada(47 * k, l * 8.4 * k, 3 * k, 5.4 * k, l * 0.5), 50, 53, pelo, n + 11 + l, { camada: 5, bisel: 1.4, contorno: 0.48 })
  q.bloco(uniao(e(52, 0, 8.4, 6.4), e(62, 0, 6.6, 4.4)), 50, 57, mais(pelo, CREME, 0.24), n + 14, { camada: 5, bisel: 2.6 * k, contorno: 0.52 })
  for (const l of [-1, 1]) q.bloco(e(49, l * 3.4, 2, 2), 57, 61, MANCHA, n + 16 + l, { camada: 5, bisel: 1, contorno: 0.46 })
  porOlhos(q, 56 * k, 4.8 * k, 1.3 * k, 57.4, n + 19)
}

function porPinguim(q: Obra, k: number, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number): Forma => elipse(cx * k, cy * k, rx * k, ry * k)
  for (const l of [-1, 1]) q.bloco(e(9, l * 5, 6, 3.4), 0.6, 2, [0xe0, 0x96, 0x48], n + l, { camada: 4, bisel: 1, contorno: 0.44 })
  q.bloco(e(3, 0, 12, 11), 3, 12, [0xf0, 0xec, 0xe0], n + 2, { camada: 4, bisel: 3 * k, contorno: 0.5 })
  for (const l of [-1, 1]) q.bloco(elipseGirada(-3 * k, l * 12.4 * k, 9 * k, 3.4 * k, l * 0.3), 8, 12, [0x44, 0x4c, 0x60], n + 4 + l, { camada: 4, bisel: 1.6, contorno: 0.48 })
  q.bloco(e(-3, 0, 12.4, 11.6), 8, 20, [0x54, 0x5e, 0x74], n + 6, { camada: 4, bisel: 4 * k, contorno: 0.54, pincel: naCupula(-3 * k, 0, 13 * k, 12 * k, undefined, 0.4, 34) })
  q.bloco(poligono([[11 * k, -2.6 * k], [19 * k, 0], [11 * k, 2.6 * k]]), 22, 24, [0xe8, 0xa4, 0x4c], n + 7, { camada: 5, bisel: 0.9, contorno: 0.44 })
  q.bloco(e(5, 0, 8, 7.6), 20, 28, [0x3c, 0x44, 0x56], n + 8, { camada: 5, bisel: 3 * k, contorno: 0.52, pincel: naCupula(5 * k, 0, 9 * k, 8 * k, undefined, 0.36, 30) })
  for (const l of [-1, 1]) q.chapa(e(8, l * 4.6, 2.6, 1.8), 28.4, [0xf4, 0xd8, 0x84], n + 10 + l, { camada: 5, contorno: 0.2 })
}

function porTartaruga(q: Obra, k: number, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number): Forma => elipse(cx * k, cy * k, rx * k, ry * k)
  const pele: Rgb = [0x8e, 0x90, 0x68]
  q.bloco(barra(-28 * k, 0, -37 * k, 0, 4 * k), 2, 5, pele, n, { camada: 4, bisel: 1.2, contorno: 0.46 })
  for (const [i, [x, y, a]] of ([[17, -21, -0.7], [17, 21, 0.7], [-20, 21, 2.5], [-20, -21, -2.5]] as const).entries()) q.bloco(elipseGirada(x * k, y * k, 11 * k, 6.4 * k, a), 1, 7, mais(pele, TINTA_ESCURA, 0.1), n + 1 + i, { camada: 4, bisel: 2.6, contorno: 0.52 })
  q.bloco(uniao(barra(24 * k, 0, 36 * k, 0, 9 * k), e(39, 0, 8.4, 7)), 8, 15, pele, n + 6, { camada: 4, bisel: 3 * k, contorno: 0.52 })
  porOlhos(q, 42 * k, 4.6 * k, 1.5 * k, 15.4, n + 8)
  q.bloco(e(0, 0, 31, 26), 6, 12, mais(CASCO, TINTA_ESCURA, 0.24), n + 10, { camada: 4, bisel: 3 * k, contorno: 0.56 })
  q.bloco(e(-0.5, -0.5, 27, 22), 12, 30, CASCO, n + 11, {
    camada: 5, bisel: 5 * k, contorno: 0.5,
    pincel: juntos((x, y, s, _z, topo) => {
      if (!topo) return
      // As placas: a do meio, e a volta de oito em torno dela.
      const [u, v] = [x / k, y / k]
      const [d, a] = [Math.hypot(u / 1.2, v), (Math.atan2(v, u / 1.2) / VOLTA) * 8]
      const junta = d < 10 ? 10 - d : Math.min(d - 10, Math.abs(a - Math.floor(a) - 0.5) < 0.5 ? Math.min(a - Math.floor(a), Math.ceil(a) - a) * d * 0.78 : 9)
      puxar(s, [0xc8, 0xae, 0x6c], 0.6 * dentro(4.4 - junta, 2.4) * (d < 10 ? 1 : 0.7))
      s[3] -= 0.3 * dentro(junta - 0.7, 0.9)
    }, naCupula(0, 0, 30 * k, 25 * k, undefined, 0.42, 26)),
  })
}

function porFlamingo(q: Obra, k: number, n: number): void {
  const e = (cx: number, cy: number, rx: number, ry: number): Forma => elipse(cx * k, cy * k, rx * k, ry * k)
  for (const l of [-1, 1]) q.bloco(barra(-2 * k, l * 3 * k, 5 * k, l * 5 * k, 2 * k), 0.6, 2, [0xc0, 0x70, 0x68], n + l, { camada: 4, bisel: 0.8, contorno: 0.4 })
  q.bloco(poligono([[-10 * k, -5 * k], [-25 * k, 0], [-10 * k, 5 * k]]), 12, 15, mais(PENA_ROSA, JUBA, 0.2), n + 2, { camada: 4, bisel: 1.4, contorno: 0.48 })
  q.bloco(e(-1, 0, 14, 9.6), 12, 24, PENA_ROSA, n + 3, { camada: 4, bisel: 4 * k, contorno: 0.52, pincel: juntos(naCupula(-1 * k, 0, 16 * k, 11 * k, undefined, 0.36, 26), (x, y, s, _z, topo) => { if (topo) s[3] -= 0.12 * dentro(Math.abs(Math.abs(y) - 3 * k - x * 0.12) - 0.6, 1) }) })
  q.bloco(cadeia([[10 * k, 0], [17 * k, 4 * k], [23 * k, 1 * k], [25 * k, -5 * k]], 2.6 * k), 26, 31, mais(PENA_ROSA, CREME, 0.16), n + 5, { camada: 5, bisel: 1.6, contorno: 0.5 })
  q.bloco(poligono([[28 * k, -9 * k], [36 * k, -6 * k], [28 * k, -4 * k]]), 31, 33, TINTA_ESCURA, n + 6, { camada: 5, bisel: 0.8, contorno: 0.4 })
  q.bloco(e(26, -6.6, 4.6, 4), 31, 36, PENA_ROSA, n + 7, { camada: 5, bisel: 2 * k, contorno: 0.5 })
}

// ---------- o território ----------

const TERRITORIO = naMedida(4, 3)
/** A volta torta em que o bicho passeia, `r` px em volta do meio dela. */
const passeio = (cx: number, cy: number, rx: number, ry: number, n: number): Ponto[] =>
  emPassosIguais(voltaLisa(Array.from({ length: 7 }, (_, i): Ponto => { const a = (i / 7) * VOLTA; const k = 0.78 + sorte(n + i) * 0.34; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k] }), 10), 56)

interface QuemAnda {
  readonly volta: readonly Ponto[]
  readonly segundos: number
  readonly parte: number
  readonly desenhar: (q: Obra, n: number) => void
}
/** Quem mora em cada território: poucos e grandes, cada um no seu passo. */
const MORADORES: Readonly<Record<Bicho, readonly QuemAnda[]>> = {
  leao: [
    { volta: passeio(26, 18, 46, 36, 1), segundos: 26, parte: 0.12, desenhar: (q, n) => porLeao(q, 0.92, false, n) },
    { volta: passeio(-52, -26, 22, 24, 9), segundos: 21, parte: 0.62, desenhar: (q, n) => porLeao(q, 0.8, true, n) },
  ],
  elefante: [
    { volta: passeio(26, -8, 34, 30, 17), segundos: 34, parte: 0.02, desenhar: (q, n) => porElefante(q, 1, n) },
    { volta: passeio(-66, 36, 16, 20, 25), segundos: 22, parte: 0.1, desenhar: (q, n) => porElefante(q, 0.56, n) },
  ],
  girafa: [
    { volta: passeio(-14, 20, 44, 34, 33), segundos: 30, parte: 0.95, desenhar: (q, n) => porGirafa(q, 1, n) },
    { volta: passeio(22, -34, 34, 16, 41), segundos: 24, parte: 0.5, desenhar: (q, n) => porGirafa(q, 0.74, n) },
  ],
  pinguins: ([[-76, 42, 12, 14, 0.1], [-32, 54, 14, 10, 0.5], [-66, -14, 18, 20, 0.8], [-16, 12, 8, 16, 0.3], [34, 62, 30, 6, 0.02]] as const).map(([x, y, rx, ry, parte], i) => ({ volta: passeio(x, y, rx, ry, 49 + i * 8), segundos: 13 + i * 2.6, parte, desenhar: (q: Obra, n: number) => porPinguim(q, 1.06 - (i % 3) * 0.14, n) })),
  tartaruga: [
    { volta: passeio(30, 8, 40, 36, 97), segundos: 70, parte: 0.4, desenhar: (q, n) => porTartaruga(q, 1.02, n) },
    { volta: passeio(-60, 28, 20, 22, 105), segundos: 58, parte: 0.86, desenhar: (q, n) => porTartaruga(q, 0.7, n) },
  ],
  aves: ([[-40, -30, 42, 18, 0.2], [8, 34, 54, 20, 0.6], [56, -10, 22, 36, 0.9], [-58, 40, 24, 16, 0.4], [20, -48, 40, 12, 0.7]] as const).map(([x, y, rx, ry, parte], i) => ({ volta: passeio(x, y, rx, ry, 113 + i * 8), segundos: 17 + i * 3.1, parte, desenhar: (q: Obra, n: number) => porFlamingo(q, 1.1 - (i % 3) * 0.12, n) })),
}
/** O chão pisado de cada um, e se tem água, neve ou tronco. */
const DO_CHAO: Readonly<Record<Bicho, readonly [Rgb, number]>> = {
  leao: [[0xc8, 0xac, 0x74], 0.5], elefante: [[0xa8, 0x8a, 0x64], 0.54], girafa: [[0xb4, 0xa4, 0x66], 0.44], pinguins: [[0xe2, 0xec, 0xf0], 0.9], tartaruga: [[0xb8, 0xa8, 0x72], 0.4], aves: [[0xa8, 0xb0, 0x70], 0.44],
}

function porLugarDoBicho(o: Obra, bicho: Bicho, madeira: Cor): void {
  const [chao, alfa] = DO_CHAO[bicho]
  const mancha: Forma = { b: [-112, -84, 112, 84], d: (x, y) => { const a = Math.atan2(y * 1.33, x); return (Math.hypot(x / 1.33, y) - (76 + 5 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 5 + 2))) * 0.95 } }
  o.chapa(mancha, 0.2, chao, 2, { camada: 1, alfa, contorno: 0, bisel: 0, suave: 9, pincel: juntos(manchado(0.2, 60, 11), manchado(0.1, 18, 12)) })
  if (bicho === 'pinguins' || bicho === 'aves') {
    const lago: Forma = bicho === 'pinguins' ? { b: [4, -78, 106, 40], d: (x, y) => elipseGirada(56, -20, 50, 46, 0.3).d(x, y) + 3 * Math.sin(Math.atan2(y + 20, x - 56) * 4) } : { b: [-60, -34, 60, 40], d: (x, y) => elipseGirada(-4, 2, 56, 30, -0.2).d(x, y) + 3 * Math.sin(Math.atan2(y, x) * 3) }
    o.bloco({ b: [lago.b[0] - 6, lago.b[1] - 6, lago.b[2] + 6, lago.b[3] + 6], d: (x, y) => lago.d(x, y) - 5 }, 0, 2.4, bicho === 'pinguins' ? [0xf2, 0xf8, 0xfa] : [0xa2, 0x94, 0x68], 4, { camada: 1, bisel: 2.6, contorno: 0.3 })
    porAgua(o, lago, 2.6, 6, 1, { alfa: 1, rasa: 16 })
    porSombraDaBeira(o, lago, 2.8, 8, 1, 5, 0.26)
  }
  if (bicho === 'pinguins') for (const [i, [x, y, r]] of ([[92, 44, 17], [-94, -52, 20], [-66, -62, 13]] as const).entries()) o.em(x, y, i).bloco(poligono([[-r, -r * 0.4], [-r * 0.2, -r * 0.9], [r * 0.9, -r * 0.5], [r, r * 0.4], [0, r * 0.8], [-r * 0.8, r * 0.6]]), 0, 15, [0xd2, 0xe6, 0xee], 12 + i, { camada: 2, bisel: 5, contorno: 0.44, pincel: naCupula(0, 0, r * 1.3, r * 1.3, undefined, 0.34, 40) })
  if (bicho === 'leao' || bicho === 'tartaruga') porPedras(o, [[-88, 46, 0.2], [-70, 58, 1], [94, -46, 0.6]], bicho === 'leao' ? 14 : 11, 12, ROCHA, 20, 2)
  if (bicho === 'aves') porMato(o, [[-74, -22], [58, 34], [-30, 40], [70, -60]], 15, 2, 24, 2)
  if (bicho === 'girafa' || bicho === 'elefante' || bicho === 'leao') {
    // O tronco caído ou o cocho de feno.
    const q = bicho === 'girafa' ? o.em(80, -58, 0.2) : bicho === 'elefante' ? o.em(70, -60, 0.1) : o.em(-72, 62, -0.3)
    q.sombra(caixa(-28, -11, 28, 11, 4), 10, 0.24)
    if (bicho === 'leao') q.bloco(barra(-30, 0, 30, 4, 13), 0, 12, madeira, 30, { camada: 2, bisel: 2, contorno: 0.54, pincel: juntos(noTubo([[-34, 0], [34, 4]], 7, undefined, 0.5, 14), emTabuas(5, 3)) })
    else {
      q.bloco(caixa(-28, -12, 28, 12, 3), 0, 12, madeira, 30, { camada: 2, bisel: 2.4, contorno: 0.56 })
      q.bloco(caixa(-24, -8, 24, 8, 3), 12, 17, bicho === 'girafa' ? MATO : PALHA, 32, { camada: 2, bisel: 3.4, contorno: 0.44, pincel: manchado(0.36, 9, 33) })
    }
  }
}

function territorio(bicho: Bicho): VersaoDaMaquina {
  const lugar = (o: Obra, { volta, parte }: QuemAnda): Obra => {
    const k = Math.floor(parte * volta.length) % volta.length
    const [antes, a, depois] = [volta[(k + volta.length - 1) % volta.length], volta[k], volta[(k + 1) % volta.length]]
    return o.em(a[0], a[1], Math.atan2(depois[1] - antes[1], depois[0] - antes[0]))
  }
  return TERRITORIO.versao((o, _a, _b, { m }) => porLugarDoBicho(o, bicho, m.estrutura), {
    pecas: MORADORES[bicho].map((quem, i) => ({
      desenhar: (o: Obra) => quem.desenhar(lugar(o, quem), 100 + i * 40),
      animacao: TERRITORIO.percorre(quem.volta, quem.segundos, (Math.floor(quem.parte * quem.volta.length) % quem.volta.length) / quem.volta.length, true),
    })),
  })
}
export const bichoDoZoologico: VersoesDaMaquina = { leao: territorio('leao'), elefante: territorio('elefante'), girafa: territorio('girafa'), pinguins: territorio('pinguins'), tartaruga: territorio('tartaruga'), aves: territorio('aves') }

// ---------- o abrigo, com a boca para baixo ----------

const ABRIGO = naMedida(3, 2)
type JeitoDoAbrigo = 'toca' | 'casinha' | 'gelo'

function abrigo(jeito: JeitoDoAbrigo): VersaoDaMaquina {
  return ABRIGO.versao((o, _a, _b, { m }) => {
    if (jeito === 'casinha') {
      o.sombra(caixa(-74, -46, 74, 38, 3), 40)
      o.bloco(caixa(-70, -44, 70, 40, 3), 0, 30, m.estrutura, 2, { camada: 1, bisel: 2.4, contorno: 0.56 })
      o.chapa(caixa(-24, 34, 24, 47, 3), 1, PALHA, 4, { camada: 1, alfa: 0.9, contorno: 0.3, pincel: manchado(0.36, 9, 5) })
      o.chapa(caixa(-22, 28, 22, 41, 2), 31, NOITE, 5, { camada: 2, contorno: 0.5 })
      porTelhadinho(o.em(0, -6), 78, 42, 34, 16, m.pano, mais(m.pano, MADEIRA_ESCURA, 0.2), 6, 4, 9)
      o.bloco(barra(-36, -6, 36, -6, 6), 50, 55, mais(m.estrutura, CREME, 0.2), 8, { camada: 4, bisel: 2.4, contorno: 0.52 })
      return
    }
    const gelo = jeito === 'gelo'
    const cor: Cor = gelo ? [0xc8, 0xe0, 0xea] : ROCHA
    const monte: Forma = { b: [-84, -56, 84, 52], d: (x, y) => { const a = Math.atan2(y * 1.5, x); return (Math.hypot(x / 1.5, y + 2) - (47 + 4 * Math.sin(a * 4 + 1) + 2.4 * Math.sin(a * 7))) * 0.9 } }
    const boca = uniao(elipse(4, 32, 21, 17), caixa(-17, 32, 25, 47, 5))
    o.sombra(monte, 34)
    o.bloco(menos(monte, boca), 0, 24, cor, 2, { camada: 2, bisel: 10, contorno: 0.56, pincel: manchado(0.16, 34, 5) })
    o.chapa(boca, 1, gelo ? [0x3c, 0x5c, 0x74] : NOITE, 3, { camada: 1, contorno: 0.3, pincel: (_x, y, s) => { s[3] += 0.005 * (y - 20) } })
    // As lajes de cima, uma sobre a outra, mais altas para o fundo.
    for (const [i, [x, y, rx, ry, a]] of ([[-40, -4, 32, 26, 0.3], [38, -12, 34, 24, -0.4], [0, -24, 44, 22, 0.1], [2, 4, 30, 14, 0]] as const).entries()) {
      porSombraEmCima(o.em(x + 5, y + 7, a), elipse(0, 0, rx, ry), 24 + i * 4, 10 + i * 3, 3, 0.26)
      o.em(x, y, a).bloco({ b: [-rx - 6, -ry - 6, rx + 6, ry + 6], d: (px, py) => { const t = Math.atan2(py / ry, px / rx); return (Math.hypot(px / rx, py / ry) - 0.94 - 0.07 * Math.sin(t * 5 + i * 2)) * Math.min(rx, ry) } }, 22 + i * 4, 32 + i * 5, mais(cor, gelo ? BRANCO : [0xc8, 0xbe, 0xa8], 0.12 + i * 0.1), 11 + i * 3, { camada: 3, bisel: 6, contorno: 0.5, pincel: juntos(manchado(0.14, 30, 20 + i), gelo ? naCupula(0, 0, rx * 1.2, ry * 1.2, undefined, 0.24, 44) : undefined) })
    }
    if (gelo) for (const [i, [x, y]] of ([[-60, 32], [58, 34], [70, 6]] as const).entries()) o.bloco(elipse(x, y, 13 - i * 2, 10 - i), 0, 8, BRANCO, 40 + i, { camada: 3, bisel: 5, contorno: 0.3 })
    else porMato(o, [[-62, 30], [62, 24], [30, -44]], 15, 22, 40, 4)
  })
}
export const abrigoDoBicho: VersoesDaMaquina = { toca: abrigo('toca'), casinha: abrigo('casinha'), gelo: abrigo('gelo') }
