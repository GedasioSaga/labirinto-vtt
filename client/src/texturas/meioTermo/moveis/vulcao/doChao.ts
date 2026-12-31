/**
 * O QUE O VULCÃO DEIXA NO CHÃO (30/12/2026): o gêiser, a poça de lava, a bomba que caiu, a coluna de basalto e a língua de lava fria em
 * corda. Medidas e referências em `docs/planos/vulcoes/LISTA.md`.
 */
import { hash, limitar01, misturar, passoSuave, type Rgb } from '../../../ruido'
import { LUZ_X, LUZ_Y } from '../../../../carimbos/pintados/_folha'
import type { Obra, Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { contornoDaPedra, porPedra, porPedrinhas, porRocha, roida } from '../apoioDoSubsolo'
import { barra, cadeia, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { naTela } from '../pilhaDeFatias'
import { quartosDoGiro } from '../pipaDeitada'
import { naMedida, type Desenho, type VersoesDaMaquina } from '../vapor/apoio'
import { acesaEm, brasaNaRocha, CINZA, CINZA_CLARA, JUNTA_FRIA, LAVA_VIVA, pedraDoVulcao, pintarFogo, porCinza, porPoca } from './apoio'

// ---------- o gêiser ----------

const GEISER = naMedida(2, 2)
const SILICA: Rgb = [0xd2, 0xc6, 0xb4]
const ENXOFRE: Rgb = [0xd8, 0xb8, 0x48]
const ENXOFRE_CLARO: Rgb = [0xee, 0xda, 0x86]
const AGUA_QUENTE: Rgb = [0x5e, 0x9c, 0x9e]
/** O meio da boca, um pouco para trás do meio do cone. */
const BOCA: Ponto = [0, -3]

const geiser = (como: 'vapor' | 'enxofre' | 'parado'): Desenho => (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = pedraDoVulcao(c.m.pedra, 0.12)
  const doEnxofre = como === 'enxofre'
  porRocha(o, q, {
    forma: contornoDaPedra(0, 2, 51, 47, 3, 13, 3), alto: 25, saia: 38, escada, semente: 7, miudo: 1.8, forca: 0.8,
    // A crosta que a água deixa ao escorrer: terraços claros em volta da boca, que somem para a beira do cone.
    porCima: (x, y, s, _sobe, luz) => {
      const longe = Math.hypot(x - BOCA[0], (y - BOCA[1]) * 1.08) + ruido(x * 0.07, y * 0.07) * 13 + ruido(x * 0.2 + 5, y * 0.2) * 5
      const degrau = ((longe % 7) + 7) % 7
      const claro = passoSuave(40, 15, longe)
      puxar(s, misturar(SILICA, [0x8e, 0x7e, 0x70], limitar01(0.42 - luz)), claro * 0.78)
      s[3] -= claro * 0.26 * dentro(degrau - 1.1, 0.9)
      if (doEnxofre) puxar(s, misturar(ENXOFRE, ENXOFRE_CLARO, limitar01(0.4 + luz * 0.6)), passoSuave(30, 17, longe + ruido(x * 0.16 + 9, y * 0.16) * 16) * 0.95)
    },
  })
  // A boca torta, com o bico por onde a água transborda e desce o cone: redonda, ela lia um olho.
  const boca = roida([elipse(BOCA[0], BOCA[1], 12, 9.6), elipse(BOCA[0] + 9, BOCA[1] + 6, 6.4, 5), elipse(BOCA[0] - 8, BOCA[1] - 5, 5.4, 4.6)].reduce(uniao), 1.8, 5)
  const rego = cadeia([[12, 5], [19, 12], [22, 22], [30, 31], [32, 42]], 2.6)
  o.chapa(roida(rego, 1.4, 8), 21.6, AGUA_QUENTE, 3, {
    camada: 2, contorno: 0, bisel: 0,
    pincel: (x, y, s) => { s[5] = passoSuave(1.4, -1, rego.d(x, y)) * passoSuave(46, 24, Math.hypot(x, y)) * 0.86; puxar(s, SILICA, limitar01(0.42 + ruido(x * 0.3, y * 0.3))) },
  })
  o.chapa(boca, 22.4, JUNTA_FRIA, 4, {
    camada: 3, contorno: 0.6, bisel: 0,
    pincel: (x, y, s) => {
      const fundo = -boca.d(x, y)
      // A garganta: a parede clareia de um lado e a água aparece no fundo.
      const [nx, ny] = naTela(x - BOCA[0], y - BOCA[1], q)
      puxar(s, escada[1], passoSuave(6.5, 0, fundo) * limitar01(0.5 - (nx * LUZ_X + ny * LUZ_Y) * 0.05))
      puxar(s, como === 'parado' ? AGUA_QUENTE : misturar(AGUA_QUENTE, SILICA, 0.5), passoSuave(1.8, 4.4, fundo) * (como === 'parado' ? 0.8 : 0.5))
      s[3] = ruido(x * 0.4, y * 0.4) * 0.12 - 0.3 * passoSuave(3, 0, fundo)
    },
  })
  // A boca pequena, ao lado: só um furo escuro.
  o.chapa(roida(elipse(-25, 14, 5, 4), 1, 6), 15, JUNTA_FRIA, 6, { camada: 3, contorno: 0.5, bisel: 0 })
  // Os grãos soltos em volta: a sílica quebrada, ou o enxofre em pedrinhas.
  porPedrinhas(o, q, [[-44, 28, 5], [40, 33, 4.4], [47, -20, 3.8], [-38, -34, 4.2], [14, 45, 3.6]], doEnxofre ? [ENXOFRE, ENXOFRE, ENXOFRE, ENXOFRE_CLARO, ENXOFRE_CLARO] : escada, 40)
}
export const geiserDeVapor: VersoesDaMaquina = {
  vapor: GEISER.versao(geiser('vapor'), { vapor: { x: BOCA[0], y: BOCA[1] } }),
  enxofre: GEISER.versao(geiser('enxofre'), { vapor: { x: BOCA[0], y: BOCA[1] } }),
  parado: GEISER.versao(geiser('parado')),
}

// ---------- a poça de lava ----------

const POCA = naMedida(2.4, 1.8)

const poca = (como: 'viva' | 'crosta' | 'fria'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const [rx, ry] = [a - 7, b - 6]
  const [fora, lava] = [contornoDaPedra(0, 0, rx, ry, 6, 13, 3), contornoDaPedra(0, 0, rx * 0.83, ry * 0.8, 6, 13, 2.4)]
  const base = como === 'viva' ? 0.62 : como === 'crosta' ? 0.2 : 0
  porPoca(o, q, fora, lava, pedraDoVulcao(c.m.pedra), {
    passo: como === 'viva' ? 15 : 20, n: 3, acesa: como !== 'fria' && acesaEm(c),
    // Mais quente num canto que no meio: a poça não é um olho.
    calor: (x, y) => base + 0.4 * passoSuave(rx * 0.9, 0, Math.hypot(x + rx * 0.24, (y - ry * 0.14) * 1.4)) * (como === 'fria' ? 0.4 : 1),
  })
  porPedrinhas(o, q, [[-rx * 0.86, ry * 0.8, 4.4], [rx * 0.9, ry * 0.74, 5], [rx * 0.8, -ry * 0.86, 3.6]], pedraDoVulcao(c.m.pedra), 50)
}
export const pocaDeLava: VersoesDaMaquina = { viva: POCA.versao(poca('viva')), crosta: POCA.versao(poca('crosta')), fria: POCA.versao(poca('fria')) }

// ---------- a bomba vulcânica ----------

const BOMBA = naMedida(1.6, 1.6)

/** A cova que ela abriu: a terra jogada para fora em raios, e o fundo queimado. */
function porCova(o: Obra, acesa: boolean): void {
  const jogada = roida(elipse(0, 0, 40, 39), 5, 8)
  o.chapa(jogada, 0.4, CINZA, 2, {
    camada: 1, contorno: 0, bisel: 0,
    pincel: (x, y, s) => {
      const d = Math.hypot(x, y)
      const raio = ruido(Math.atan2(y, x) * 3.4 + 7, d * 0.02) * 1.5 + ruido(x * 0.2, y * 0.2) * 0.6
      s[5] = passoSuave(43, 29, d - raio * 15) * 0.95
      puxar(s, CINZA_CLARA, limitar01(0.3 + raio * 0.7))
      s[3] += raio * 0.24 - 0.3 * passoSuave(30, 24, d)
    },
  })
  const cova = roida(elipse(1, 1, 28, 27), 2.4, 9)
  o.chapa(cova, 0.8, JUNTA_FRIA, 3, {
    camada: 1, contorno: 0.42, bisel: 0,
    pincel: (x, y, s) => {
      const fundo = -cova.d(x, y)
      puxar(s, misturar([0x5a, 0x4f, 0x4c], [0x3c, 0x34, 0x34], limitar01(fundo / 13)), 0.94)
      // A parede da cova: escura do lado da luz, clara do outro.
      s[3] -= 0.022 * (x * LUZ_X + y * LUZ_Y) * passoSuave(9, 0, fundo)
      if (acesa) puxar(s, LAVA_VIVA, 0.42 * passoSuave(28, 14, Math.hypot(x, y)))
      s[3] += ruido(x * 0.24, y * 0.24) * 0.3
    },
  })
}

const bomba = (como: 'emBrasa' | 'fria' | 'partida'): Desenho => (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = pedraDoVulcao(c.m.pedra, 0.16)
  const acesa = como !== 'fria' && acesaEm(c)
  porCova(o, acesa)
  const comBrasa = brasaNaRocha(4, como === 'fria' ? 0 : 0.62, acesa)
  if (como !== 'partida') {
    porRocha(o, q, { forma: contornoDaPedra(0, 0, 21.5, 19.5, 11, 9, 2), alto: 27, saia: 16, escada, semente: 4, miudo: 2.4, camada: 2, ...(como === 'fria' ? {} : { porCima: comBrasa }) })
  } else {
    // As duas metades, afastadas, com a face da quebra acesa por dentro.
    const partes: readonly (readonly [Forma, number])[] = [
      [poligono([[-24, -6], [-13, -19], [1, -18], [-3, -5], [-6, 8], [-10, 17], [-21, 11]]), 21],
      [poligono([[7, -15], [17, -12], [23, 1], [16, 15], [3, 18], [1, 7], [6, -3]]), 17],
    ]
    for (const [i, [forma, alto]] of partes.entries()) {
      porRocha(o, q, {
        forma: roida(forma, 1.6, 12 + i), alto, saia: 8, escada, semente: 5 + i, miudo: 2.8, camada: 2,
        porCima: (x, y, s, sobe, luz) => {
          comBrasa(x, y, s, sobe, luz)
          const daQuebra = Math.abs(x + 1 + y * 0.32) + ruido(x * 0.3, y * 0.3) * 4
          pintarFogo(s, passoSuave(9, 1, daQuebra), 0.7, acesa)
        },
      })
    }
  }
  porPedrinhas(o, q, [[-33, 18, 4.2], [30, 24, 4.8], [34, -16, 3.4], [-26, -28, 3.8], [6, 37, 3]], escada, 44)
}
export const bombaVulcanica: VersoesDaMaquina = { emBrasa: BOMBA.versao(bomba('emBrasa')), fria: BOMBA.versao(bomba('fria')), partida: BOMBA.versao(bomba('partida')) }

// ---------- a coluna de basalto ----------

const COLUNA = naMedida(2, 1.6)
const RAIO_DO_PRISMA = 13.4

const seisLados = (x: number, y: number, r: number, n: number): Forma =>
  poligono(Array.from({ length: 6 }, (_, i): Ponto => {
    const ang = (i * Math.PI) / 3 + Math.PI / 6 + (hash(i, n, 6500) - 0.5) * 0.16
    const raio = r * (0.94 + hash(n, i, 6501) * 0.12)
    return [x + Math.cos(ang) * raio, y + Math.sin(ang) * raio]
  }))

/** O tampo de um prisma: raso no meio, com a beira gasta e uma fenda curta. */
const noTampo = (cx: number, cy: number, q: number, n: number, z: number, vizinhos: readonly (readonly [Forma, number])[]): Pincel => (x, y, s, _z, topo) => {
  const [nx, ny] = naTela(x - cx, y - cy, q)
  if (!topo) {
    // Em pé, cada face do prisma pega a luz de um jeito: a da esquerda clara, a do meio média, a da direita na sombra.
    s[3] += nx < -RAIO_DO_PRISMA * 0.44 ? 0.34 : nx > RAIO_DO_PRISMA * 0.44 ? -0.06 : 0.17
    s[3] += ruido(nx * 0.5 + n, 3) * 0.14
    return
  }
  // De cima, a altura se lê no claro do tampo e na sombra que o vizinho mais alto joga nele.
  s[3] += (z / ALTO_DO_PRISMA - 0.55) * 0.42
  const [lx, ly] = naTela(LUZ_X, LUZ_Y, -q)
  let sombra = 0
  for (const [forma, alto] of vizinhos) {
    const vai = (alto - z) * 0.4
    if (vai > 1) sombra = Math.max(sombra, passoSuave(1.6, -1.6, Math.min(forma.d(x + lx * vai, y + ly * vai), forma.d(x + lx * vai * 0.5, y + ly * vai * 0.5))))
  }
  s[3] -= sombra * 0.34
  s[3] += -(nx * LUZ_X + ny * LUZ_Y) * 0.011 + ruido(x * 0.22 + n, y * 0.22) * 0.34 + (hash(n, 3, 6502) - 0.5) * 0.18
  if (Math.abs(ruido(x * 0.1 + n * 3, y * 0.1)) < 0.022) s[3] -= 0.22
}

/** O prisma mais alto, em px. */
const ALTO_DO_PRISMA = 52

/** Os lugares dos prismas em colmeia, do fundo para a frente, e quanto cada um sobe (0 a 1). */
const FEIXE: readonly (readonly [number, number, number])[] = [
  [-23, -24, 0.7], [0, -26, 0.95], [23, -23, 0.62], [-35, -4, 0.42], [-12, -5, 1], [12, -4, 0.86], [35, -3, 0.5], [-23, 16, 0.56], [0, 16, 0.72], [23, 17, 0.34], [-40, 20, 0.16], [42, 21, 0.12],
]

function porPrismas(o: Obra, q: number, pedra: MaterialDaPeca, alto: (i: number, sobe: number) => number, brasa: number | null, acesa: boolean): void {
  const pe = FEIXE.map(([x, y]) => elipse(x, y, RAIO_DO_PRISMA + 1.5, RAIO_DO_PRISMA)).reduce(uniao)
  if (brasa !== null) {
    o.chapa(pe, 1, JUNTA_FRIA, 2, { camada: 1, contorno: 0.4, bisel: 0, pincel: (x, y, s) => pintarFogo(s, (0.75 + ruido(x * 0.2, y * 0.2) * 0.6) * passoSuave(-1.5, -6, pe.d(x, y)), 0.7, acesa) })
  }
  const doPrisma = FEIXE.map(([x, y, sobe], i) => [seisLados(x, y, RAIO_DO_PRISMA - (brasa === null ? 0.4 : 1.5), i), alto(i, sobe)] as const)
  const cor: MaterialDaPeca = { ...pedra, rgb: misturar(pedra.rgb, [0x4e, 0x47, 0x4c], 0.45) }
  for (const [i, [x, y]] of FEIXE.entries()) {
    const [forma, z] = doPrisma[i]
    o.sombra(forma, z * 0.7, 0.2)
    const perto = doPrisma.filter((_, j) => j !== i && Math.hypot(FEIXE[j][0] - x, FEIXE[j][1] - y) < RAIO_DO_PRISMA * 2.4)
    const tampo = noTampo(x, y, q, i, z, perto)
    o.bloco(forma, 0, z, cor, 10 + i, {
      camada: 2, bisel: 1.5, contorno: 0.46, frente: 0.72,
      pincel: (px, py, s, pz, topo) => {
        tampo(px, py, s, pz, topo)
        if (brasa === null || topo) return
        // O calor da junta sobe pelo pé do prisma.
        const k = passoSuave(16, 0, pz + ruido(px * 0.2, py * 0.2) * 9) * brasa
        if (acesa) puxar(s, LAVA_VIVA, k * 0.8)
        s[4] = acesa ? k * 0.6 : 0
      },
    })
  }
}

/** Os prismas tombados: barras de seis lados deitadas, cada face com a luz dela, com o corte na ponta. */
function porTombados(o: Obra, pedra: MaterialDaPeca): void {
  const cor: MaterialDaPeca = { ...pedra, rgb: misturar(pedra.rgb, [0x4e, 0x47, 0x4c], 0.45) }
  const caidos: readonly (readonly [Ponto, Ponto, number])[] = [
    [[-44, -30], [22, -22], 0], [[34, -36], [46, 14], 0], [[-50, 2], [8, -4], 0], [[-44, 30], [20, 16], 0], [[8, 34], [48, 28], 0], [[-30, -14], [26, 20], 13],
  ]
  for (const [i, [[ax, ay], [bx, by], z]] of caidos.entries()) {
    const ang = Math.atan2(by - ay, bx - ax)
    const [co, si, longo] = [Math.cos(ang), Math.sin(ang), Math.hypot(bx - ax, by - ay)]
    const forma = barra(ax, ay, bx, by, 21)
    o.sombra(forma, 9 + z, 0.24)
    o.bloco(forma, z, z + 14, cor, 30 + i, {
      camada: z === 0 ? 1 : 3, bisel: 1.6, contorno: 0.5, frente: 0.74,
      pincel: (x, y, s, _z, topo) => {
        if (!topo) return
        const [u, v] = [(x - ax) * co + (y - ay) * si, (y - ay) * co - (x - ax) * si]
        s[3] += v < -4.4 ? 0.12 : v < 4.4 ? 0.02 : -0.24
        if (Math.abs(Math.abs(v) - 4.4) < 0.7) s[3] -= 0.16
        // Uma junta de través só, onde a coluna quebrou, e a ponta com o corte claro.
        if (Math.abs(u - longo * (0.36 + hash(i, 5, 6503) * 0.3) + ruido(v * 0.3, i) * 6) < 0.8) s[3] -= 0.26
        if (u > longo - 5) { puxar(s, [0x96, 0x8c, 0x8e], 0.6); s[3] += 0.05 - Math.abs(v) * 0.012 }
        s[3] += ruido(x * 0.26 + i, y * 0.26) * 0.26
      },
    })
  }
}

const coluna = (como: 'emPe' | 'emDegraus' | 'comBrasa' | 'tombada'): Desenho => (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = pedraDoVulcao(c.m.pedra)
  if (como === 'tombada') porTombados(o, c.m.pedra)
  else porPrismas(o, q, c.m.pedra, (i, sobe) => (como === 'emDegraus' ? 4 + ((i * 5) % 7) * 4 : 6 + sobe * 46), como === 'comBrasa' ? 1 : null, acesaEm(c))
  porPedrinhas(o, q, [[-50, 34, 4], [48, 36, 3.6], [50, -34, 3.2], [-6, 38, 3.4]], escada, 70)
}
export const colunaDeBasalto: VersoesDaMaquina = {
  emPe: COLUNA.versao(coluna('emPe')), emDegraus: COLUNA.versao(coluna('emDegraus')), comBrasa: COLUNA.versao(coluna('comBrasa')), tombada: COLUNA.versao(coluna('tombada')),
}

// ---------- a pedra em corda ----------

const CORDA = naMedida(3, 2)
/** A distância de um cordão ao outro, em px. */
const ENTRE_CORDOES = 9.5

/** A altura do cordão no ponto: arcos que abrem para a frente, cada língua com o começo dela. */
function cordao(x: number, y: number): number {
  const linguas = [[-104, -18, 0], [-70, 34, 5], [-36, -40, 9]] as const
  let longe = Infinity
  for (const [cx, cy, n] of linguas) longe = Math.min(longe, Math.hypot(x - cx, (y - cy) * 1.25) - (n === 0 ? 0 : 14) + ruido(x * 0.03 + n, y * 0.045) * 26)
  const t = (((longe + ruido(x * 0.1, y * 0.1) * 5) % ENTRE_CORDOES) + ENTRE_CORDOES) % ENTRE_CORDOES
  return Math.sin((t / ENTRE_CORDOES) * Math.PI)
}

const corda = (como: 'fria' | 'comBrasa' | 'partida'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = pedraDoVulcao(c.m.pedra, 0.5)
  const acesa = como === 'comBrasa' && acesaEm(c)
  const [kx, ky] = [a / 84, b / 56]
  const lingua = [contornoDaPedra(-26 * kx, -4 * ky, 52 * kx, 40 * ky, 4, 12, 3), contornoDaPedra(26 * kx, 12 * ky, 46 * kx, 32 * ky, 9, 11, 3), contornoDaPedra(30 * kx, -24 * ky, 38 * kx, 22 * ky, 12, 10, 3)].reduce(uniao)
  const rachas: readonly (readonly Ponto[])[] = [
    [[-20, -56], [-12, -22], [-22, 6], [-10, 34], [-14, 58]], [[34, -52], [28, -20], [40, 4], [30, 30], [38, 56]], [[-12, -4], [10, -8], [34, 2]],
  ].map((r) => r.map(([x, y]): Ponto => [x * kx, y * ky]))
  const quebra = rachas.map((r) => cadeia(r, 0)).reduce(uniao)
  o.sombra(lingua, 6, 0.26)
  o.bloco(lingua, 0, 6, escada[2], 3, {
    camada: 1, bisel: 2.6, contorno: 0.42, frente: 0.7,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const h = cordao(x, y)
      const [dx, dy] = naTela(cordao(x + 0.9, y) - h, cordao(x, y + 0.9) - h, q)
      const luz = limitar01(0.42 + (dx * LUZ_X + dy * LUZ_Y) * -1.15 + (h - 0.5) * 0.24 + ruido(x * 0.4, y * 0.4) * 0.22)
      puxar(s, luz < 0.5 ? misturar(escada[0], escada[2], luz * 2) : misturar(escada[2], escada[4], luz * 2 - 1), 1)
      s[3] = 0
      if (acesa) {
        // O fogo aparece no vale entre dois cordões, só para a ponta da língua, onde ela ainda anda.
        const ponta = passoSuave(-20, 62, x / kx) * passoSuave(0.34, -0.1, ruido(x * 0.05 + 3, y * 0.05))
        pintarFogo(s, (1 - h / 0.42) * ponta, 0.7, true)
        pintarFogo(s, passoSuave(7, 1.4, -lingua.d(x, y)) * passoSuave(30, 60, x / kx) * 0.8, 0.5, true)
      }
      if (como === 'partida') {
        const d = quebra.d(x, y) + ruido(x * 0.24, y * 0.24) * 4
        puxar(s, JUNTA_FRIA, passoSuave(3.6, 1.6, d) * 0.92)
        s[3] += 0.2 * dentro(Math.abs(d - 4.6) - 0.6, 0.9)
      }
    },
  })
  if (como === 'partida') for (const [i, [x, y, r]] of ([[-6, 22, 7], [22, -10, 6], [44, 26, 8]] as const).entries()) porPedra(o, q, x * kx, y * ky, r, escada, 80 + i, { camada: 2, z0: 4 })
  porCinza(o, q, elipse(-58 * kx, 34 * ky, 20 * kx, 9 * ky), 21, { z: 0.4, alfa: 0.6 })
}
export const pedraEmCorda: VersoesDaMaquina = { fria: CORDA.versao(corda('fria')), comBrasa: CORDA.versao(corda('comBrasa')), partida: CORDA.versao(corda('partida')) }
