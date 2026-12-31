/** A FEIRA NOTURNA (31/12/2026): a barraca com o toldo e a mercadoria no balcão, e o arco de lanternas. Só enfeite: a loja é outra peça. */
import type { Rgb } from '../../../../ruido'
import { naRepeticao, type Obra } from '../../apoioDaLoja'
import { dentro, puxar } from '../../apoioDaTransmissao'
import { sorte, VOLTA } from '../../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../../dirigiveis/apoio'
import { anel, barra, cadeia, caixa, elipse, poligono, uniao, type Forma, type Ponto } from '../../formas'
import { juntos, naCupula, naMedida, noTubo, porSombraEmCima, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, daFeira, emListras, emTabuas, estrela, LAMPADA, MADEIRA_ESCURA, OURO } from '../apoio'
import { BRANCO, manchado, PALHA, porClaro, TINTA_ESCURA } from './apoio'
import { porBola } from './aguas'

// ---------- a barraca ----------

const BARRACA = naMedida(3, 2)
type JeitoDaBarraca = 'comida' | 'tecidos' | 'brinquedos'

/** A panela fumegante, a travessa de pãezinhos ou a de espetos. */
function porComida(o: Obra, n: number): void {
  for (const [i, [x, r]] of ([[-54, 14], [-22, 12]] as const).entries()) {
    o.bloco(elipse(x, 34, r, r), 24, 34, [0x5c, 0x60, 0x66], n + i * 6, { camada: 3, bisel: 2.4, contorno: 0.56, metal: 0.24 })
    o.chapa(elipse(x, 34, r - 3, r - 3), 34.4, i === 0 ? [0xc0, 0x74, 0x50] : [0x8c, 0xa0, 0x58], n + 1 + i * 6, { camada: 3, contorno: 0.44, pincel: manchado(0.24, 12, n + i) })
    for (let k = 0; k < 4; k += 1) o.bloco(elipse(x + Math.cos(k * 1.7) * r * 0.42, 34 + Math.sin(k * 1.7) * r * 0.42, 2.8, 2.4), 34.6, 36.4, k % 2 === 0 ? CREME : [0x7c, 0x9a, 0x4c], n + 2 + i * 6 + k, { camada: 3, bisel: 1.2, contorno: 0.36 })
    for (const l of [-1, 1]) o.bloco(barra(x + l * r, 34, x + l * (r + 4), 34, 4), 30, 33, MADEIRA_ESCURA, n + 14 + i * 2 + l, { camada: 3, bisel: 1.2, contorno: 0.5 })
  }
  o.bloco(caixa(-4, 22, 30, 46, 3), 24, 27, PALHA, n + 20, { camada: 3, bisel: 1.6, contorno: 0.5, pincel: emTabuas(4, 3, true, 20) })
  for (let k = 0; k < 6; k += 1) o.bloco(elipse(3 + (k % 3) * 10, 28.4 + Math.floor(k / 3) * 11, 5.6, 5.2), 27, 33, mais(CREME, [0xd0, 0x98, 0x58], sorte(k) * 0.5), n + 21 + k, { camada: 3, bisel: 3, contorno: 0.46 })
  for (let k = 0; k < 4; k += 1) {
    const x = 40 + k * 10
    o.bloco(barra(x, 21, x, 48, 2), 25, 26, MADEIRA_ESCURA, n + 30 + k, { camada: 3, bisel: 0.7, contorno: 0.4 })
    for (const [j, y] of [26, 33, 40].entries()) o.bloco(elipse(x, y, 4, 3.4), 26, 30, j === 1 ? [0xd0, 0x5c, 0x44] : [0xa0, 0x62, 0x3c], n + 36 + k * 3 + j, { camada: 3, bisel: 1.8, contorno: 0.48 })
  }
}

/** Os rolos de tecido e as dobras. */
function porTecidos(o: Obra, pano: Cor, n: number): void {
  const cores: readonly Cor[] = [pano, daFeira(1), daFeira(2), daFeira(4), daFeira(3)]
  for (const [i, x] of [-62, -46, -30].entries()) {
    porSombraEmCima(o.em(x + 3, 38), caixa(-7, -15, 7, 15, 3), 24, n + i * 4, 3, 0.26)
    o.bloco(caixa(x - 7, 20, x + 7, 50, 4), 25, 36, cores[i], n + 1 + i * 4, { camada: 3, bisel: 1, contorno: 0.54, pincel: juntos(noTubo([[x, 20], [x, 50]], 7, undefined, 0.5, 18), (_x, y, s, _z, topo) => { if (topo && naRepeticao(y + i * 3, 10) < 2.4) puxar(s, i === 1 ? BRANCO : OURO, 0.7) }) })
  }
  for (const [i, [x, y]] of ([[-6, 32], [18, 38], [42, 31]] as const).entries()) {
    const q = o.em(x, y, (i - 1) * 0.1)
    for (let k = 0; k < 3; k += 1) q.bloco(caixa(-10, -9 + k, 10, 9 - k, 2), 24 + k * 4, 28 + k * 4, k === 1 ? CREME : cores[(i + 2 + k) % 5], n + 14 + i * 4 + k, { camada: 3, bisel: 1.8, contorno: 0.5, pincel: (px, _py, s, _z, topo) => { if (topo) s[3] -= 0.12 * dentro(Math.abs(px) - 0.6, 1) } })
  }
  // A peça que escorre do balcão.
  o.bloco(poligono([[54, 20], [70, 20], [74, 54], [52, 54]]), 26, 28, pano, n + 30, { camada: 3, bisel: 1.4, contorno: 0.54, pincel: (x, y, s, _z, topo) => { if (!topo) return; s[3] += 0.16 * Math.sin(x * 0.62); if (y > 47) puxar(s, OURO, 0.8) } })
}

function porBrinquedos(o: Obra, pano: Cor, n: number): void {
  porBola(o, -60, 35, 11, 24, n, 3, [pano, CREME])
  // As máscaras e os cata-ventos.
  for (const [i, x] of [-34, -10].entries()) {
    const cor = i === 0 ? CREME : daFeira(0)
    o.bloco(uniao(elipse(x, 33, 10, 11), i === 0 ? uniao(poligono([[x - 10, 27], [x - 8, 17], [x - 2, 24]]), poligono([[x + 10, 27], [x + 8, 17], [x + 2, 24]])) : elipse(x, 40, 7, 6)), 24, 30, cor, n + 4 + i * 5, { camada: 3, bisel: 3, contorno: 0.54, pincel: naCupula(x, 33, 12, 13, undefined, 0.26, 26) })
    for (const l of [-1, 1]) o.chapa(elipse(x + l * 4, 32, 2.2, 1.5), 30.4, TINTA_ESCURA, n + 5 + i * 5 + l, { camada: 3, contorno: 0.2 })
    o.chapa(caixa(x - 3, 38, x + 3, 40, 1), 30.4, i === 0 ? [0xb4, 0x4a, 0x42] : TINTA_ESCURA, n + 8 + i * 5, { camada: 3, contorno: 0.2 })
  }
  for (const [i, x] of [16, 40, 62].entries()) {
    const q = o.em(x, 33 + (i % 2) * 5, i * 0.5)
    for (let k = 0; k < 4; k += 1) q.em(0, 0, (k / 4) * VOLTA).bloco(poligono([[0, 0], [11, -2], [9, -9], [2, -8]]), 26, 29, k % 2 === 0 ? daFeira(i + 1) : BRANCO, n + 16 + i * 5 + k, { camada: 3, bisel: 1.4, contorno: 0.5 })
    q.bloco(elipse(0, 0, 2.6, 2.6), 29, 32, OURO, n + 20 + i * 5, { camada: 3, bisel: 1.2, contorno: 0.46, metal: 0.36 })
  }
}

function barracaDe(jeito: JeitoDaBarraca): VersaoDaMaquina {
  return BARRACA.versao((o, _a, _b, { m }) => {
    o.sombra(caixa(-78, -48, 78, 8, 3), 54, 0.24, true)
    o.sombra(caixa(-76, 14, 76, 50, 3), 24)
    porClaro(o, 0, 34, 74, 0.4, LAMPADA, 1, 1, 0.22)
    o.bloco(caixa(-76, 12, 76, 51, 3), 0, 24, m.estrutura, 2, { camada: 2, bisel: 2.6, contorno: 0.56, pincel: emTabuas(10, 3) })
    if (jeito === 'comida') porComida(o, 10)
    else if (jeito === 'tecidos') porTecidos(o, m.pano, 10)
    else porBrinquedos(o, m.pano, 10)
    // O toldo em duas águas, com a beira em ondas por cima do balcão.
    const beirada = 14
    const toldo: Forma = { b: [-82, -54, 82, beirada + 7], d: (x, y) => Math.max(Math.abs(x) - 81, -53 - y, y - beirada - 6 * Math.abs(Math.sin(((x + 81) / 162) * Math.PI * 9))) }
    porSombraEmCima(o.em(3, 9), toldo, 24, 80, 3, 0.34)
    o.bloco(toldo, 50, 56, m.pano, 82, {
      camada: 5, bisel: 2.6, contorno: 0.56,
      pincel: juntos(emListras(18, jeito === 'tecidos' ? rgbDe(mais(m.pano, OURO, 0.62)) : CREME, false, -81), (x, y, s, _z, topo) => {
        if (!topo) return
        s[3] += (y < -22 ? 0.15 : -0.1) - 0.2 * dentro(Math.abs(y + 22) - 1, 1.4) + 0.05 * Math.sin(x * 0.35) - 0.14 * dentro(Math.abs(y - beirada + 3) - 0.8, 1)
      }),
    })
    for (const [i, x] of [-72, 72].entries()) {
      // As duas lanternas de papel penduradas nas pontas do toldo.
      porClaro(o, x, 17, 24, 56.6, LAMPADA, 90 + i * 6, 6, 0.44)
      o.bloco(elipse(x, 17, 10, 11), 44, 58, i === 0 ? [0xe2, 0x90, 0x64] : [0xf0, 0xb8, 0x60], 91 + i * 6, { camada: 6, bisel: 4, contorno: 0.52, pincel: juntos((_px, py, s, _z, topo) => { if (topo) s[3] -= 0.12 * dentro(1.9 - Math.abs(naRepeticao(py, 5) - 2.5), 0.8) }, naCupula(x, 17, 12, 13, undefined, 0.24, 60)) })
      o.bloco(elipse(x, 8, 4.4, 3), 58, 60, MADEIRA_ESCURA, 92 + i * 6, { camada: 6, bisel: 1.2, contorno: 0.48 })
    }
  })
}
export const barracaDaFeira: VersoesDaMaquina = { comida: barracaDe('comida'), tecidos: barracaDe('tecidos'), brinquedos: barracaDe('brinquedos') }

// ---------- o arco de lanternas ----------

const ARCO = naMedida(6, 1)
type JeitoDoArco = 'redondas' | 'compridas' | 'estrelas'
const LANTERNAS = 7
/** Onde pende cada lanterna: a corda faz barriga entre os dois postes. */
const naCorda = (t: number): Ponto => [-150 + 300 * t, -9 + 13 * Math.sin(t * Math.PI)]
const DE_PAPEL: readonly Rgb[] = [[0xda, 0x72, 0x5c], [0xf0, 0xc0, 0x64], [0xe2, 0x96, 0x66]]

function porLanterna(o: Obra, x: number, y: number, jeito: JeitoDoArco, i: number, pano: Cor, n: number): void {
  const cor = i % 3 === 0 ? mais(pano, LAMPADA, 0.24) : DE_PAPEL[i % 3]
  porClaro(o, x, y, 21, 50, LAMPADA, n, 4, 0.42)
  if (jeito === 'estrelas') {
    o.bloco(estrela(x, y, 14, 7, 5, -Math.PI / 2 + (sorte(i) - 0.5) * 0.5), 50, 58, i % 2 === 0 ? LAMPADA : cor, n + 1, { camada: 5, bisel: 4, contorno: 0.52, pincel: naCupula(x, y, 14, 14, undefined, 0.2, 40) })
    o.chapa(elipse(x, y, 4, 4), 58.4, BRANCO, n + 2, { camada: 5, alfa: 0.7, contorno: 0, suave: 2 })
    return
  }
  const [rx, ry] = jeito === 'redondas' ? [11, 10.6] : [7.4, 12.6]
  o.bloco(jeito === 'redondas' ? elipse(x, y, rx, ry) : caixa(x - rx, y - ry, x + rx, y + ry, 5), 48, 60, cor, n + 1, {
    camada: 5, bisel: 3.6, contorno: 0.52,
    pincel: juntos((px, py, s, _z, topo) => { if (topo) { s[3] -= 0.14 * dentro(1.7 - Math.abs(naRepeticao(py - y, 4.6) - 2.3), 0.8); puxar(s, LAMPADA, 0.6 * Math.max(0, 1 - Math.hypot((px - x) / rx, (py - y) / ry) * 1.2)) } }, naCupula(x, y, rx + 2, ry + 2, undefined, 0.22, 40)),
  })
  for (const l of [-1, 1]) o.bloco(caixa(x - 4.4, y + l * (ry - 0.6) - 1.8, x + 4.4, y + l * (ry - 0.6) + 1.8, 1), 58, 62, TINTA_ESCURA, n + 3 + l, { camada: 5, bisel: 1, contorno: 0.44 })
}

function arco(jeito: JeitoDoArco): VersaoDaMaquina {
  return ARCO.versao((o, _a, _b, { m }) => {
    for (const [i, x] of [-156, 156].entries()) {
      o.sombra(elipse(x, -9, 9, 9), 60, 0.3)
      o.bloco(elipse(x, -9, 11, 11), 0, 5, mais(m.estrutura, CREME, 0.2), 2 + i * 4, { camada: 1, bisel: 2.6, contorno: 0.56 })
      o.bloco(elipse(x, -9, 6.6, 6.6), 5, 64, m.estrutura, 3 + i * 4, { camada: 4, bisel: 2.6, contorno: 0.56 })
      o.bloco(anel(x, -9, 8.4, 8.4, 5, 5), 56, 60, m.pano, 4 + i * 4, { camada: 4, bisel: 1.6, contorno: 0.5 })
    }
    o.chapa(cadeia(Array.from({ length: 13 }, (_, i): Ponto => { const [x, y] = naCorda(i / 12); return [x + 9, y + 14] }), 1.4), 0.4, TINTA_ESCURA, 12, { camada: 1, alfa: 0.24, contorno: 0, suave: 2 })
    o.bloco(cadeia(Array.from({ length: 13 }, (_, i) => naCorda(i / 12)), 1.5), 60, 62, MADEIRA_ESCURA, 13, { camada: 4, bisel: 0.8, contorno: 0.44 })
  }, {
    // Em três levas, cada uma no seu balanço: juntas, pareceriam uma tábua.
    pecas: [0, 1, 2].map((leva) => ({
      desenhar: (o: Obra, _a: number, _b: number, { m }: { readonly m: Readonly<Record<string, Cor>> }) => {
        for (let i = leva; i < LANTERNAS; i += 3) { const [x, y] = naCorda((i + 0.5) / LANTERNAS); porLanterna(o, x, y, jeito, i, m.pano, 20 + i * 8) }
      },
      animacao: ARCO.anda(leva === 1 ? -4 : 4, 2.4, 3.2 + leva * 0.7, leva * 0.3),
    })),
  })
}
export const arcoDeLanternas: VersoesDaMaquina = { redondas: arco('redondas'), compridas: arco('compridas'), estrelas: arco('estrelas') }
