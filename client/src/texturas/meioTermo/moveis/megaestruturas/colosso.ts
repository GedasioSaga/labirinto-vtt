/**
 * O ROSTO E A MÃO DO CASTELO-GIGANTE (31/12/2026, `docs/planos/megaestruturas/LISTA.md`): o gigante está deitado, e o mapa o vê de frente. O rosto é
 * uma fachada: a coroa são torres deitadas de telhado em cone, a testa leva a rosácea, a boca é a grade de um portão. A mão é uma luva de ferro com
 * um pátio na palma, onde se anda. O resto do corpo são salas de verdade (`regras/megaestruturas/casteloGigante.ts`).
 *
 * Px de 56 por casa, o topo da cabeça para cima e a ponta dos dedos para baixo. O corpo e a faixa são as tintas do mestre.
 */
import type { Rgb } from '../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, LATAO, puxar } from '../apoioDaTransmissao'
import { comTempo, emLajes, faixaEmRoda, FERRO, porAmeias, porEntulho, porMato } from '../basePorFora/apoio'
import { noCone, sorte } from '../basesNoCeu/apoio'
import { mais, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { BRASA, BRASA_CLARA, FULIGEM, juntos, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'

const CLARO: Rgb = [0xff, 0xfb, 0xee]
const JANELA: Rgb = [0xf6, 0xb8, 0x62]
const VITRAL: readonly Rgb[] = [[0xc8, 0x6a, 0x58], [0xd8, 0xa8, 0x58], [0x6a, 0x8c, 0xa8], [0x8c, 0x6c, 0x9c]]

interface Tintas {
  readonly corpo: Cor
  readonly faixa: Cor
  /** 0 = nova, 1 = esquecida. */
  readonly gasto: number
}

/** A cantaria: fiadas atravessadas de pedra grande, desencontradas, cada uma num tom. */
const emCantaria = (fiada: number, pedra: number, n: number): Pincel => (x, y, s, z, topo) => {
  const v = topo ? y : z
  const f = Math.floor(v / fiada)
  const u = x / pedra + (((f % 2) + 2) % 2) * 0.5 + sorte(f * 7 + n) * 0.3
  const beira = Math.min(u - Math.floor(u), Math.ceil(u) - u) * pedra
  const alto = naRepeticao(v, fiada)
  s[3] -= 0.13 * dentro(beira - 0.6, 1.1) + 0.13 * dentro(Math.min(alto, fiada - alto) - 0.6, 1.1)
  s[3] += (sorte(Math.floor(u) * 13 + f * 57 + n) - 0.5) * 0.1
}
/** O lado virado para a luz e o outro, de uma quina que corre em pé. */
const naQuina = (claro: number, escuro: number): Pincel => (x, _y, s, _z, topo) => {
  if (!topo) return
  s[3] += x < 0 ? claro : -escuro
  s[3] += 0.16 * dentro(Math.abs(x) - 1.6, 1.6)
}
const pedra = (gasto: number, n: number): Pincel => juntos(emCantaria(30, 58, n), comTempo(0.12 + gasto * 0.7, n))
const espelhado = (pontos: readonly Ponto[], lado: number): Forma => poligono(pontos.map(([x, y]): Ponto => [x * lado, y]))

/** A torre deitada da coroa: o corpo com as janelinhas acesas e o telhado comprido, claro de um lado e escuro do outro. */
function torreDeitada(o: Obra, [x, y]: Ponto, ang: number, { corpo, faixa, gasto }: Tintas, [longa, telhado, meia]: readonly [number, number, number], n: number): void {
  const q = o.em(x, y, ang)
  const inteira = uniao(caixa(0, -meia, longa, meia), poligono([[longa, -meia - 5], [longa + telhado, 0], [longa, meia + 5]]))
  q.sombra(inteira, 26)
  q.bloco(caixa(0, -meia, longa, meia, 1.5), 0, 24, corpo, n, { camada: 1, bisel: 2.2, contorno: 0.54, pincel: juntos(emCantaria(meia * 1.02, 20, n), comTempo(0.2 + gasto * 0.6, n)) })
  for (let i = 0; i < 2; i += 1) q.chapa(caixa(longa * (0.32 + i * 0.34), -3.4, longa * (0.32 + i * 0.34) + 8, 3.4, 3), 24.3, gasto > 0.5 ? FULIGEM : JANELA, n + 2 + i, { camada: 1, contorno: 0.5 })
  q.bloco(caixa(longa - 6, -meia - 4, longa + 2, meia + 4, 1.5), 22, 29, mais(corpo, CLARO, 0.2), n + 5, { camada: 1, bisel: 1.6, contorno: 0.5 })
  q.bloco(poligono([[longa, -meia - 5], [longa + telhado, 0], [longa, meia + 5]]), 4, 28, faixa, n + 6, {
    camada: 1, bisel: 1.2, contorno: 0.56,
    pincel: juntos((u, v, s, _z, topo) => {
      if (!topo) return
      // Deitado para cima, o lado da esquerda da tela é o de `v` negativo em qualquer torre da coroa.
      s[3] += v < 0 ? 0.16 : -0.2
      s[3] -= 0.12 * dentro(naRepeticao(u, 13) - 1.1, 1)
    }, comTempo(gasto * 0.5, n + 6)),
  })
  q.bloco(elipse(longa + telhado - 1, 0, 3, 3), 26, 32, LATAO, n + 8, { camada: 1, bisel: 1, contorno: 0.44, metal: 0.4 })
}

/** A torre em pé vista de cima: a roda de ameias e o telhado em cone. */
function torrinha(o: Obra, x: number, y: number, r: number, z: number, { corpo, faixa, gasto }: Tintas, n: number, camada: number): void {
  const q = o.em(x, y)
  q.sombra(elipse(0, 0, r, r), z)
  q.bloco(elipse(0, 0, r, r), 0, z, corpo, n, { camada, bisel: 2, contorno: 0.54, pincel: comTempo(0.2 + gasto * 0.6, n) })
  porAmeias(q, { raio: r, fundo: r * 0.22, quantas: 12, z: [z, z + 7], camada, gasta: gasto * 0.6, ...(gasto > 0.5 ? { faltam: [2, 7, 8] } : {}) }, corpo, n + 1)
  q.bloco(elipse(0, 0, r * 0.72, r * 0.72), z, z + 26, faixa, n + 40, { camada: camada + 1, bisel: 1, contorno: 0.52, pincel: juntos(noCone(0, 0, 0.26, 12), comTempo(gasto * 0.5, n + 40)) })
  q.bloco(elipse(0, 0, 3.6, 3.6), z + 26, z + 32, LATAO, n + 41, { camada: camada + 1, bisel: 1.2, contorno: 0.46, metal: 0.4 })
}

// ---------- o rosto ----------

const CABECA: readonly Ponto[] = [[-164, -146], [164, -146], [212, -96], [222, 12], [178, 152], [112, 244], [54, 292], [-54, 292], [-112, 244], [-178, 152], [-222, 12], [-212, -96]]
const PELE: readonly Ponto[] = [[-148, -64], [148, -64], [158, 24], [130, 138], [86, 208], [44, 244], [-44, 244], [-86, 208], [-130, 138], [-158, 24]]
/** O pedaço do lado esquerdo de quem olha que foi embora. */
const PEDACO: Forma = poligono([[-320, -210], [-196, -180], [-150, -118], [-166, -66], [-118, -22], [-136, 28], [-104, 74], [-150, 118], [-146, 176], [-210, 214], [-320, 180]])
/** O meio de cada olho. */
export const OLHOS: readonly Ponto[] = [[-92, -4], [92, -4]]

function porCabeca(o: Obra, t: Tintas, partida: boolean): void {
  const { corpo, faixa, gasto } = t
  const falta = (f: Forma): Forma => (partida ? menos(f, PEDACO) : f)
  // A coroa: as torres abrem em leque, a do meio mais alta.
  const leque: readonly (readonly [x: number, graus: number, longa: number, telhado: number, meia: number])[] = [[-150, -20, 34, 52, 15], [-104, -13, 52, 66, 19], [-54, -6, 40, 56, 15], [54, 6, 40, 56, 15], [104, 13, 52, 66, 19], [150, 20, 34, 52, 15], [0, 0, 62, 88, 25]]
  for (const [i, [x, graus, longa, telhado, meia]] of leque.entries()) if (!partida || i > 1) torreDeitada(o, [x, -146], ((graus - 90) * Math.PI) / 180, t, [longa, telhado, meia], 300 + i * 12)

  const cabeca = falta(poligono(CABECA))
  o.sombra(cabeca, 56)
  o.bloco(cabeca, 0, 34, mais(corpo, FULIGEM, 0.14), 1, { camada: 2, bisel: 3.4, contorno: 0.6, frente: 0.86, pincel: pedra(gasto, 1) })
  // O elmo: a borda na cor da faixa, com os rebites e as janelinhas de quem mora na bochecha.
  o.chapa(falta(menos(poligono(CABECA.map(([x, y]): Ponto => [x * 0.955, y * 0.955 + 3])), poligono(CABECA.map(([x, y]): Ponto => [x * 0.905, y * 0.905 + 6])))), 34.3, faixa, 4, { camada: 2, contorno: 0.42, pincel: comTempo(gasto * 0.7, 4) })
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const [x, y] = [lado * (184 - Math.max(0, i - 2) * 17), 2 + i * 31]
      if (partida && lado < 0 && i < 6) continue
      o.chapa(caixa(x - 4, y - 7, x + 4, y + 7, 4), 34.6, gasto > 0.5 || sorte(i * 5 + lado) > 0.72 ? FULIGEM : JANELA, 10 + i + lado, { camada: 2, contorno: 0.5 })
    }
  }
  o.bloco(falta(poligono(PELE)), 34, 44, corpo, 20, { camada: 3, bisel: 2.6, contorno: 0.5, pincel: pedra(gasto, 20) })

  // As faces planas da pedra lavrada: a maçã do rosto clara, o encovado embaixo dela e a têmpora.
  for (const lado of [-1, 1]) {
    const daLuz = lado < 0
    o.chapa(falta(espelhado([[152, 20], [58, 50], [66, 88], [134, 118]], lado)), 44.2, CLARO, 30 + lado, { camada: 3, alfa: daLuz ? 0.2 : 0.1, contorno: 0, bisel: 0, suave: 2 })
    o.chapa(falta(espelhado([[132, 122], [66, 92], [96, 176], [112, 170]], lado)), 44.3, FULIGEM, 32 + lado, { camada: 3, alfa: daLuz ? 0.2 : 0.3, contorno: 0, bisel: 0, suave: 3 })
    // A órbita funda, com a brasa que dorme lá dentro.
    const orbita = espelhado([[152, -44], [46, -20], [36, 16], [74, 32], [138, 14]], lado)
    o.chapa(falta(orbita), 44.6, [0x22, 0x1e, 0x20], 40 + lado, { camada: 3, contorno: 0.6, bisel: 0.4 })
    if (!partida || lado > 0) {
      const [x, y] = OLHOS[lado < 0 ? 0 : 1]
      o.chapa(elipse(x, y + 3, 25, 13), 44.9, gasto > 0.5 ? [0x5a, 0x40, 0x38] : BRASA, 44 + lado, {
        camada: 3, contorno: 0.4, bisel: 0,
        pincel: (px, py, s) => {
          const d = Math.hypot((px - x) / 25, (py - y - 3) / 13)
          if (gasto <= 0.5) puxar(s, BRASA_CLARA, Math.max(0, 0.9 - d * 1.2))
          s[3] -= 0.3 * Math.max(0, d - 0.5)
        },
      })
    }
    // A sobrancelha é uma laje pesada, que desce para o meio.
    const laje = falta(espelhado([[176, -92], [10, -50], [8, -18], [46, -26], [168, -50]], lado))
    porSombraEmCima(o, falta(espelhado([[168, -52], [44, -28], [36, -8], [150, -26]], lado)), 45, 50 + lado, 3, 0.5)
    o.bloco(laje, 44, 66, mais(corpo, CLARO, daLuz ? 0.12 : 0.03), 54 + lado, { camada: 4, bisel: 3, contorno: 0.58, pincel: comTempo(0.14 + gasto * 0.6, 54) })
  }

  // O nariz em quina, com a sombra dele do lado de lá.
  porSombraEmCima(o, poligono([[16, -40], [66, 60], [74, 116], [26, 116]]), 44.6, 60, 3, 0.34)
  o.bloco(poligono([[-15, -52], [15, -52], [20, 34], [42, 88], [26, 108], [-26, 108], [-42, 88], [-20, 34]]), 44, 76, corpo, 62, { camada: 5, bisel: 2.4, contorno: 0.56, pincel: juntos(naQuina(0.1, 0.18), comTempo(0.1 + gasto * 0.5, 62)) })
  for (const lado of [-1, 1]) o.chapa(elipse(lado * 19, 101, 9, 5), 76.3, FULIGEM, 64 + lado, { camada: 5, contorno: 0.3, alfa: 0.8 })

  // A testa: a fita do elmo e a rosácea de vidro.
  o.bloco(falta(poligono([[-172, -138], [172, -138], [190, -106], [118, -92], [0, -78], [-118, -92], [-190, -106]])), 34, 52, mais(corpo, FULIGEM, 0.06), 70, { camada: 4, bisel: 2.6, contorno: 0.56, pincel: pedra(gasto, 70) })
  porRebites(o, falta(rebitesNaReta([-160, -128], [160, -128], 17, 2.6)), 52, LATAO, 72, 4)
  const q = o.em(0, -98)
  q.bloco(elipse(0, 0, 40, 40), 52, 58, mais(corpo, CLARO, 0.16), 74, { camada: 5, bisel: 2, contorno: 0.56 })
  q.chapa(elipse(0, 0, 33, 33), 58.3, FULIGEM, 75, {
    camada: 5, contorno: 0.5,
    pincel: (x, y, s) => {
      const [d, a] = [Math.hypot(x, y), Math.atan2(y, x) / (Math.PI * 2) + 0.5]
      const petala = Math.floor(a * 12)
      const vidro = VITRAL[(d < 11 ? 1 : d < 20 ? petala : petala * 3 + 1) % VITRAL.length]
      const lado = Math.min(a * 12 - petala, petala + 1 - a * 12) * ((d * Math.PI) / 6)
      const chumbo = Math.min(Math.abs(d - 11), Math.abs(d - 20), d > 11 ? lado : 9) - 1
      puxar(s, vidro, gasto > 0.5 ? 0.45 : 0.95)
      puxar(s, FULIGEM, 0.85 * dentro(chumbo, 1.2))
    },
  })
  porAmeiasDaTestada(o, t, falta)

  for (const lado of partida ? [1] : [-1, 1]) torrinha(o, lado * 214, -44, 34, 60, t, 90 + lado * 60, 6)
}

/** Os merlões da coroa, entre as torres e a testa. */
function porAmeiasDaTestada(o: Obra, { corpo, gasto }: Tintas, falta: (f: Forma) => Forma): void {
  for (let i = 0; i < 11; i += 1) {
    if (gasto > 0.5 && (i === 3 || i === 8)) continue
    const x = -150 + i * 30
    o.bloco(falta(caixa(x - 9, -154, x + 9, -138, 2)), 34, 62, mais(corpo, CLARO, 0.2), 78 + i, { camada: 4, bisel: 1.8, contorno: 0.54, pincel: comTempo(gasto * 0.6, 78 + i) })
  }
}

/** A boca é a grade de um portão, e o queixo desce com ela: é o que se mexe quando ele respira. */
function porBoca(o: Obra, { corpo, faixa, gasto }: Tintas): void {
  o.bloco(poligono([[-94, 128], [94, 128], [84, 202], [-84, 202]]), 44, 52, mais(corpo, FULIGEM, 0.1), 200, { camada: 5, bisel: 2.4, contorno: 0.56, pincel: comTempo(0.1 + gasto * 0.5, 200) })
  o.chapa(poligono([[-82, 138], [82, 138], [74, 194], [-74, 194]]), 52.3, [0x1c, 0x19, 0x1b], 201, { camada: 5, contorno: 0.6 })
}
function porMandibula(o: Obra, { corpo, faixa, gasto }: Tintas): void {
  for (let i = 0; i < 7; i += 1) {
    const x = -63 + i * 21
    o.bloco(poligono([[x - 4, 134], [x + 4, 134], [x + 4, 178], [x, 190], [x - 4, 178]]), 54, 60, FERRO, 210 + i, { camada: 6, bisel: 1.4, contorno: 0.52, metal: 0.24, pincel: comTempo(gasto * 0.7, 210 + i) })
  }
  for (const y of [146, 166]) o.bloco(caixa(-78, y - 3, 78, y + 3, 1), 58, 63, FERRO, 218 + y, { camada: 6, bisel: 1.2, contorno: 0.5, metal: 0.24 })
  o.bloco(poligono([[-78, 202], [78, 202], [60, 246], [28, 276], [-28, 276], [-60, 246]]), 44, 66, mais(corpo, CLARO, 0.05), 222, { camada: 6, bisel: 3, contorno: 0.58, pincel: juntos(naQuina(0.05, 0.09), comTempo(0.12 + gasto * 0.6, 222)) })
  o.chapa(poligono([[-64, 210], [64, 210], [58, 224], [-58, 224]]), 66.3, faixa, 224, { camada: 6, contorno: 0.42, pincel: comTempo(gasto * 0.7, 224) })
}

const MEDIDA_DO_ROSTO: Ponto = [11, 11]
/** Quanto o queixo desce de cada respiração, em px do desenho. */
const FOLEGO = 5
const VOLTA_DO_FOLEGO_S = 6

const rosto = (feitio: 'inteiro' | 'gasto' | 'partido'): VersaoDaMaquina => {
  const r = naMedida(...MEDIDA_DO_ROSTO)
  const gasto = feitio === 'inteiro' ? 0 : feitio === 'gasto' ? 0.8 : 1
  const partida = feitio === 'partido'
  return r.versao((o, _a, _b, { m }) => {
    const t: Tintas = { corpo: m.corpo, faixa: m.faixa, gasto }
    porCabeca(o, t, partida)
    porBoca(o, t)
    // Quebrado, ele não respira mais: a mandíbula é parte da pedra.
    if (gasto > 0) {
      porMandibula(o, t)
      porRachadura(o, [[60, -140], [74, -96], [62, -60], [84, -30], [78, 20], [104, 62]], 67, 230, { camada: 7 })
      porRachadura(o, [[-30, 112], [-52, 150], [-40, 204], [-58, 238]], 67, 236, { camada: 7 })
      porMato(o, [[128, -84], [-60, 206], [150, 130], [30, 232], [-20, -72]], 67, 240, 7)
    }
    if (partida) porEntulho(o, [[-236, -60], [-204, -6], [-250, 40], [-196, 84], [-224, 140], [-262, -120], [-190, -120], [-176, 40]], t.corpo, 0, 250, 2)
  }, gasto > 0 ? {} : {
    pecas: [{ desenhar: (o, _a, _b, { m }) => porMandibula(o, { corpo: m.corpo, faixa: m.faixa, gasto }), animacao: r.anda(0, FOLEGO, VOLTA_DO_FOLEGO_S) }],
    vapor: { x: 0, y: 170 },
  })
}
export const rostoDoColosso: VersoesDaMaquina = { inteiro: rosto('inteiro'), gasto: rosto('gasto'), partido: rosto('partido') }

// ---------- a mão ----------

/** Um pedaço de dedo: a chapa de ferro dobrada, com a dobradiça na ponta de cima. `x` corre ao comprido. */
function falange(q: Obra, x0: number, x1: number, meia: number, z: number, { faixa, gasto }: Tintas, n: number, camada: number, ponta: boolean): void {
  const forma = ponta ? uniao(caixa(x0, -meia, x1 - meia * 0.7, meia, 5), elipse(x1 - meia * 0.9, 0, meia * 0.9, meia)) : caixa(x0, -meia, x1, meia, 6)
  q.sombra(forma, z)
  q.bloco(forma, 0, z, mais(FERRO, CLARO, 0.12), n, {
    camada, bisel: 4, contorno: 0.58, metal: 0.18,
    pincel: juntos((_x, y, s, _z, topo) => { if (topo) s[3] += 0.12 - 0.3 * ((y + meia) / (2 * meia)) ** 2 }, comTempo(0.1 + gasto * 0.7, n)),
  })
  q.bloco(caixa(x0 + 3, -meia - 3, x0 + 14, meia + 3, 3), z - 6, z + 5, faixa, n + 1, { camada, bisel: 2, contorno: 0.54, metal: 0.14, pincel: comTempo(gasto * 0.7, n + 1) })
  porRebites(q, rebitesNaReta([x0 + 8.5, -meia * 0.6], [x0 + 8.5, meia * 0.6], 3, 2), z + 5, LATAO, n + 2, camada)
}

/** Os quatro dedos: onde nasce, para onde aponta, a largura e o comprimento de cada falange. */
const DEDOS: readonly { readonly em: Ponto; readonly graus: number; readonly meia: number; readonly partes: readonly number[] }[] = [
  { em: [-106, 22], graus: 97, meia: 27, partes: [66, 54, 48] },
  { em: [-36, 28], graus: 92, meia: 29, partes: [76, 64, 56] },
  { em: [36, 28], graus: 88, meia: 29, partes: [80, 68, 58] },
  { em: [104, 20], graus: 83, meia: 27, partes: [72, 60, 50] },
]

function porPalma(o: Obra, { corpo, faixa, gasto }: Tintas): void {
  const palma = poligono([[-108, -200], [108, -200], [138, -140], [140, 26], [-140, 26], [-138, -140]])
  o.sombra(palma, 14)
  o.bloco(palma, 0, 8, corpo, 1, { camada: 1, bisel: 3, contorno: 0.56, pincel: pedra(gasto, 1) })
  o.em(0, -84).chapa(elipse(0, 0, 96, 96), 8.3, mais(corpo, CLARO, 0.14), 3, { camada: 1, contorno: 0.46, pincel: juntos(emLajes(96, 24, 40, 3), faixaEmRoda(84, 92, faixa, gasto), comTempo(0.1 + gasto * 0.7, 3)) })
  // O punho da luva: a boca do antebraço, aberta no meio para quem chega andando.
  for (const lado of [-1, 1]) {
    const lateral = espelhado([[42, -250], [112, -250], [112, -196], [42, -196]], lado)
    o.sombra(lateral, 26)
    o.bloco(lateral, 0, 26, mais(FERRO, CLARO, 0.06), 6 + lado, { camada: 1, bisel: 3.4, contorno: 0.58, metal: 0.18, pincel: comTempo(0.1 + gasto * 0.7, 6) })
    o.bloco(espelhado([[42, -222], [115, -222], [115, -208], [42, -208]], lado), 24, 31, faixa, 8 + lado, { camada: 1, bisel: 1.8, contorno: 0.54, metal: 0.14, pincel: comTempo(gasto * 0.7, 8) })
    // A palma é rasa: a beira levantada faz dela um pátio.
    o.bloco(espelhado([[140, -140], [140, 14], [128, 14], [126, -138], [102, -190], [114, -194]], lado), 0, 20, mais(corpo, CLARO, 0.08), 12 + lado, { camada: 1, bisel: 2.6, contorno: 0.54, pincel: comTempo(0.2 + gasto * 0.6, 12) })
  }
  o.chapa(caixa(-42, -252, 42, -176), 8.5, mais(corpo, FULIGEM, 0.08), 16, { camada: 1, contorno: 0.4, pincel: emCantaria(19, 34, 16) })
}

/** O polegar, do lado `lado`: sai do pé da palma e abre para fora. */
function porPolegar(o: Obra, lado: number, t: Tintas, n: number, partes: readonly number[]): void {
  const q = o.em(lado * 128, -104, lado > 0 ? 0.62 : Math.PI - 0.62)
  let x = -8
  for (const [i, longa] of partes.entries()) {
    falange(q, x, x + longa - 3, 29 - i * 2, 34 - i * 2, t, n + i * 10, 3, i === partes.length - 1)
    x += longa
  }
}

const mao = (feitio: 'aberta' | 'abertaEsquerda' | 'fechada' | 'partida'): VersaoDaMaquina => naMedida(10, 9).versao((o, _a, _b, { m }) => {
  const partida = feitio === 'partida'
  const t: Tintas = { corpo: m.corpo, faixa: m.faixa, gasto: partida ? 1 : 0 }
  porPalma(o, t)
  if (feitio === 'fechada') {
    // O punho: a primeira falange em pé, a segunda dobrada por cima da palma, e o polegar por fora de todas.
    for (const [i, { em: [x], meia }] of DEDOS.entries()) {
      const q = o.em(x, 92 - Math.abs(i - 1.4) * 9, -Math.PI / 2)
      falange(q, -26, 34, meia + 3, 52, t, 40 + i * 20, 3, false)
      falange(q, 38, 128, meia + 1, 60, t, 50 + i * 20, 4, true)
    }
    const q = o.em(150, -92, 2.42)
    falange(q, -20, 58, 29, 62, t, 130, 5, false)
    falange(q, 62, 146, 27, 72, t, 140, 5, true)
    return
  }
  for (const [i, { em: [x, y], graus, meia, partes }] of DEDOS.entries()) {
    const q = o.em(x, y, (graus * Math.PI) / 180)
    const inteiras = partida && (i === 1 || i === 2) ? 1 : partes.length
    let de = 0
    for (let j = 0; j < inteiras; j += 1) {
      falange(q, de, de + partes[j] - 4, meia - j * 1.5, 34 - j * 3, t, 40 + i * 30 + j * 10, 2, j === partes.length - 1)
      de += partes[j]
    }
    if (inteiras === 1) q.bloco(anel(de - 2, 0, meia * 0.7, meia * 0.72, meia * 0.34, meia * 0.36), 0, 30, [0x4c, 0x44, 0x42], 48 + i * 30, { camada: 2, contorno: 0.5 })
  }
  porPolegar(o, feitio === 'abertaEsquerda' ? -1 : 1, t, 170, partida ? [58] : [58, 52, 46])
  if (!partida) return
  porEntulho(o, [[-46, 128], [-20, 168], [30, 140], [58, 190], [-60, 212], [14, 214]], t.corpo, 0, 200, 1)
  o.em(-24, 206, 2.2).bloco(caixa(-26, -22, 26, 22, 8), 0, 26, mais(FERRO, FULIGEM, 0.1), 208, { camada: 1, bisel: 4, contorno: 0.56, metal: 0.14, pincel: comTempo(0.9, 208) })
  porRachadura(o, [[-120, -120], [-70, -96], [-44, -60], [6, -48], [40, -8], [96, 12]], 9, 212, { camada: 1 })
  o.chapa(uniao(barra(-150, -40, -96, -56, 6), elipse(-96, -56, 7, 5)), 9.4, FULIGEM, 216, { camada: 1, alfa: 0.5, contorno: 0 })
  porMato(o, [[-90, -10], [70, -150], [20, -70], [110, -60]], 9, 218, 1)
})
export const maoDoColosso: VersoesDaMaquina = { aberta: mao('aberta'), abertaEsquerda: mao('abertaEsquerda'), fechada: mao('fechada'), partida: mao('partida') }
