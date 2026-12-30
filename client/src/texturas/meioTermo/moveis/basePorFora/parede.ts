/**
 * O QUE SE ENCOSTA NA PAREDE (30/12/2026, base de transmissão por fora): a trepadeira que cai do muro, os canos de cobre e a chapa de raio x
 * no painel de luz. A trepadeira e os canos esticam: as folhas e as braçadeiras se repetem no passo delas, nunca crescem.
 */
import { fbm, passoSuave, type Rgb } from '../../../ruido'
import type { Obra } from '../apoioDaLoja'
import { dentro, enferrujado, LATAO, porMostrador, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { barra, caixa, capsula, cadeia, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, noTubo, porRachadura, porRegistro, rebitarCaixa, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comFolga } from './apoio'

// ---------- a trepadeira ----------

type DaTrepadeira = 'cheia' | 'flores' | 'rala' | 'seca'
const PASSO_DO_RAMO = 15
const CAULE: Rgb = [0x76, 0x62, 0x4a]
const SECAS: readonly Rgb[] = [[0xa6, 0x8c, 0x5c], [0x8e, 0x74, 0x50], [0xb4, 0x9c, 0x6c]]

/** A folha em coração, com a nervura; `r` = o tamanho dela. */
function porFolha(o: Obra, x: number, y: number, r: number, ang: number, z: number, cor: Rgb, n: number): void {
  o.em(x, y, ang).bloco(uniao(uniao(elipseGirada(-r * 0.2, -r * 0.36, r * 0.74, r * 0.54, 0.42), elipseGirada(-r * 0.2, r * 0.36, r * 0.74, r * 0.54, -0.42)), poligono([[-r * 0.1, -r * 0.76], [r * 1.06, 0], [-r * 0.1, r * 0.76]])), z, z + 1.6, cor, n, {
    camada: 3, bisel: 1.6, contorno: 0.5,
    pincel: (px, py, s, _z, topo) => { if (topo) s[3] += 0.12 * dentro(Math.abs(py) - 0.5, 0.8) * (px < r * 0.8 ? 1 : 0) + (py < 0 ? 0.06 : -0.08) },
  })
}

/** A florzinha de cinco pétalas. */
function porFlor(o: Obra, x: number, y: number, r: number, z: number, cor: Cor, n: number): void {
  let petalas: Forma = elipse(x, y, r * 0.4, r * 0.4)
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * VOLTA + n
    petalas = uniao(petalas, elipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46, r * 0.46))
  }
  o.bloco(petalas, z, z + 1.8, mais(cor, [0xff, 0xf4, 0xf0], 0.3), n, { camada: 4, bisel: 1.4, contorno: 0.5 })
  o.chapa(elipse(x, y, r * 0.3, r * 0.3), z + 2.2, [0xe0, 0xbc, 0x5c], n + 1, { camada: 4, contorno: 0.36 })
}

function trepadeira(feitio: DaTrepadeira): VersaoDaMaquina {
  const seca = feitio === 'seca'
  const cheia = feitio === 'cheia' || feitio === 'flores'
  return naMedida(3, 1).versao((o, a, b, { m }) => {
    const verde = rgbDe(m.folhas)
    const tons: readonly Rgb[] = seca ? SECAS : [verde, mais(verde, [0xd8, 0xe0, 0x9c], 0.26), mais(verde, [0x2c, 0x3c, 0x2c], 0.24), mais(verde, [0xb8, 0xc8, 0x88], 0.12)]
    // O caule grosso rente à parede e um ramo a cada tanto, que cai mais ou menos comprido.
    const alto = -b + 7
    const base: Ponto[] = []
    for (let x = -a + 3, i = 0; x <= a - 3; x += PASSO_DO_RAMO, i += 1) base.push([x, alto + 2.4 * Math.sin(i * 1.7)])
    o.bloco(cadeia(base, 2.6), 10, 14, CAULE, 1, { camada: 2, bisel: 1.6, contorno: 0.5 })
    for (const [i, [x, y]] of base.entries()) {
      const s = sorte(i * 7 + 11)
      // Os vãos: na rala, um ramo em cada três some.
      if (feitio === 'rala' && s < 0.34) continue
      const cai = (cheia ? 0.45 : 0.3) * 2 * b + s * (cheia ? 0.42 : 0.5) * 2 * b
      const fim: Ponto = [x + (sorte(i * 5 + 2) - 0.5) * 16, Math.min(b - 6, y + cai)]
      const ramo: Ponto[] = [[x, y], [x + (fim[0] - x) * 0.3 + 3 * Math.sin(i), y + (fim[1] - y) * 0.5], fim]
      o.bloco(cadeia(ramo, 1.3), 6, 8, CAULE, 20 + i, { camada: 2, contorno: 0.44 })
      const folhas = Math.max(2, Math.round((cai / 7.4) * (feitio === 'rala' ? 0.7 : seca ? 0.6 : 1)))
      for (let j = 0; j < folhas; j += 1) {
        const t = (j + 0.3) / folhas
        const k = i * 41 + j * 7
        const px = Math.max(-a + 6, Math.min(a - 6, x + (fim[0] - x) * t + (sorte(k) - 0.5) * 15))
        const py = Math.min(b - 5, y + (fim[1] - y) * t + (sorte(k + 1) - 0.5) * 6)
        const r = (cheia ? 7.4 : 6.4) * (1.1 - 0.34 * t) * (0.86 + 0.3 * sorte(k + 2))
        porFolha(o, px, py, r, Math.PI / 2 + (sorte(k + 3) - 0.5) * 2, 9 + 7 * (1 - t) + sorte(k + 4) * 3, tons[Math.floor(sorte(k + 5) * tons.length)] ?? verde, 100 + (k % 880))
      }
      // A moita do alto, que esconde o caule.
      if (cheia) for (let j = 0; j < 3; j += 1) porFolha(o, Math.max(-a + 6, Math.min(a - 6, x + (sorte(i * 3 + j) - 0.5) * 17)), alto + (sorte(i * 9 + j) - 0.4) * 8, 7.6, sorte(i + j * 4) * VOLTA, 18 + j, tons[(i + j) % tons.length] ?? verde, 300 + i * 3 + j)
      if (feitio === 'flores' && s > 0.3) porFlor(o, Math.max(-a + 7, Math.min(a - 7, x + 4)), y + cai * (0.2 + 0.5 * sorte(i + 77)), 6.8, 22, m.flor, 400 + i)
    }
    o.sombra(uniao(cadeia(base, 8), caixa(-a + 6, alto, a - 6, alto + b * 0.7, 6)), 6, 0.2, true)
  })
}
export const trepadeiraDeParede: VersoesDaMaquina = { cheia: trepadeira('cheia'), comFlores: trepadeira('flores'), rala: trepadeira('rala'), seca: trepadeira('seca') }

// ---------- os canos de parede ----------

type DosCanos = 'retos' | 'curva' | 'registro' | 'vazando'
/** As três linhas de cano, da parede para fora: a altura no desenho e o raio. */
const LINHAS = [{ y: -12.5, r: 3.6 }, { y: -2, r: 5.4 }, { y: 11, r: 4.4 }] as const
const VAZA: Ponto = [16, -2]

function canos(feitio: DosCanos): VersaoDaMaquina {
  const velho = feitio === 'vazando' ? enferrujado(0.5, 6) : undefined
  return naMedida(3, 0.7).versao((o, a, b, { m }) => {
    const { cano, friso } = m
    o.sombra(caixa(-a, -16, a, 16, 2), 6, 0.2, true)
    const curva = feitio === 'curva'
    for (const [i, { y, r }] of LINHAS.entries()) {
      // Com curva, as duas de fora dobram no fim e somem: uma para a parede, a outra para o chão.
      const fim = curva && i !== 1 ? (i === 0 ? a - 22 : a - 40) : a
      const pontos: Ponto[] = [[-a, y], [fim, y]]
      o.bloco(caixa(-a, y - r, fim, y + r), 4 + i * 2, 4 + i * 2 + r * 2, cano, 4 + i * 8, { camada: 2, bisel: 0.6, contorno: 0.52, pincel: juntos(noTubo(pontos, r, undefined, 0.6, 44), velho) })
      if (curva && i !== 1) {
        const desce: Ponto[] = [[fim - 2, y], [fim + r + 2, y], [fim + r + 4, i === 0 ? -b : b]]
        o.bloco(cadeia(desce, r), 4 + i * 2, 4 + i * 2 + r * 2, cano, 6 + i * 8, { camada: 2, bisel: 0.6, contorno: 0.52, pincel: noTubo(desce, r, undefined, 0.6, 44) })
        o.bloco(caixa(fim - 5, y - r - 2.4, fim, y + r + 2.4, 1), 5 + i * 2, 6 + i * 2 + r * 2, friso, 8 + i * 8, { camada: 3, bisel: 1.2, contorno: 0.54, metal: 0.34 })
      }
    }
    // As braçadeiras no passo delas, e a luva de emenda no cano do meio.
    const quantas = Math.max(2, Math.round((2 * a) / 58))
    for (let i = 0; i < quantas; i += 1) {
      const x = -a + ((i + 0.5) * 2 * a) / quantas
      if (feitio === 'registro' && Math.abs(x) < 24) continue
      const ate = curva && x > a - 46 ? 6 : 17.4
      o.bloco(caixa(x - 3.6, -17.4, x + 3.6, ate, 1.4), 15, 17.4, friso, 40 + i * 4, { camada: 3, bisel: 1.3, contorno: 0.54, metal: 0.34, pincel: velho })
      for (const [j, y] of [-7.4, ate - 3.4].entries()) o.bloco(elipse(x, y, 1.7, 1.7), 17.4, 19, FULIGEM, 41 + i * 4 + j, { camada: 3, contorno: 0.44 })
      const luva = x + a / quantas
      if (luva < a - 8) o.bloco(caixa(luva - 5, -2 - 7.4, luva + 5, -2 + 7.4, 1.4), 7, 18, friso, 90 + i, { camada: 3, bisel: 1.4, contorno: 0.54, metal: 0.34, pincel: juntos(noTubo([[-a, -2], [a, -2]], 7.4, undefined, 0.5, 44), velho) })
    }
    if (feitio === 'registro') {
      porRegistro(o, -6, -1, 13, 24, 120, { camada: 5 })
      porMostrador(o, 20, -3, 9.4, 22, 126, { camada: 5, rumo: -0.7 })
    }
    if (feitio === 'vazando') {
      porRachadura(o, [[6, -4], [12, 0], [18, -5], [26, -1]], 17, 120, { camada: 4 })
      o.chapa(uniao(elipse(VAZA[0], 15, 15, 4), elipse(VAZA[0] + 12, 16, 9, 3)), 0.6, [0x86, 0xa4, 0xb0], 124, { camada: 1, alfa: 0.5, contorno: 0.2, suave: 2 })
    }
  }, feitio === 'vazando' ? { vapor: { x: VAZA[0], y: VAZA[1] } } : {})
}
export const canosDeParede: VersoesDaMaquina = { retos: canos('retos'), comCurva: canos('curva'), comRegistro: canos('registro'), vazando: canos('vazando') }

// ---------- a radiografia ----------

const FILME: Rgb = [0x3c, 0x4c, 0x58]
const OSSO: Rgb = [0xd2, 0xdc, 0xdc]
/** Sem a luz de trás o osso é só um cinza: a chapa quase não se lê. */
const OSSO_NO_ESCURO: Rgb = [0x6c, 0x78, 0x7e]

/** As formas de cada chapa, em px, com o quanto cada osso clareia o filme. */
type Osso = readonly [forma: Forma, claro: number]
const costelas = (lado: 1 | -1): Osso[] => Array.from({ length: 5 }, (_nada, i): Osso => [cadeia([[lado * 1.6, -9.5 + i * 4], [lado * 6, -11 + i * 4], [lado * 9.6 - lado * Math.abs(i - 2) * 0.5, -7.4 + i * 4], [lado * 8.4, -4.8 + i * 4]], 0.72), 0.72])
const OSSOS: Readonly<Record<'torax' | 'mao' | 'cranio', readonly Osso[]>> = {
  torax: [[capsula(0, -13, 0, 13, 1.7), 0.8], ...costelas(1), ...costelas(-1), [cadeia([[-11, -12.6], [-4, -11], [0, -12], [4, -11], [11, -12.6]], 0.8), 0.76], [elipse(2.6, 3, 3.6, 4.4), 0.24]],
  mao: [
    ...([[-7, -2, -9.5, -9], [-3.2, -3.4, -4.4, -13], [0.8, -3.6, 0.8, -14], [4.6, -3, 6, -12.4]] as const).flatMap(([x0, y0, x1, y1]): Osso[] => [0, 1, 2].map((i): Osso => [capsula(x0 + (x1 - x0) * (i / 3 + 0.05), y0 + (y1 - y0) * (i / 3 + 0.05), x0 + (x1 - x0) * (i / 3 + 0.25), y0 + (y1 - y0) * (i / 3 + 0.25), 1.1), 0.82])),
    [cadeia([[6.4, 6], [10, 1.6], [11.4, -3]], 1.2), 0.8],
    ...([[-5, 5, -7, -1.4], [-2, 5, -3, -2.6], [1, 5, 0.8, -2.8], [4, 5, 4.4, -2.2]] as const).map(([x0, y0, x1, y1]): Osso => [capsula(x0, y0, x1, y1, 1.05), 0.76]),
    [elipse(-3, 7.6, 2.6, 2), 0.7], [elipse(2.4, 7.8, 2.8, 2), 0.7], [capsula(-2.6, 10.8, -3, 15, 1.7), 0.74], [capsula(2.6, 10.8, 3, 15, 1.9), 0.74],
  ],
  cranio: [[uniao(elipse(0, -3.6, 9.4, 9.6), caixa(-5.6, 3, 5.6, 11.4, 3)), 0.56], [elipse(-3.8, -2, 2.5, 2.7), -0.7], [elipse(3.8, -2, 2.5, 2.7), -0.7], [poligono([[0, 1.4], [1.7, 5], [-1.7, 5]]), -0.6], [capsula(-3.8, 8, 3.8, 8, 0.6), -0.5], [capsula(0, 12, 0, 15, 1.8), 0.6]],
}

function chapaDeRaioX(qual: keyof typeof OSSOS): VersaoDaMaquina {
  return naMedida(1, 0.8).versao((o, _a, _b, { m, apagada }) => {
    const ligado = apagada !== true
    const { moldura } = m
    o.sombra(caixa(-26, -20.6, 26, 20.6, 2), 5)
    if (ligado) o.chapa(comFolga(caixa(-28, -22, 28, 22, 6), 9), 0.4, [0xcc, 0xe0, 0xe6], 1, { camada: 1, alfa: 0.34, contorno: 0, bisel: 0, suave: 5, pincel: (_x, _y, s) => { s[4] = 0.7 } })
    o.bloco(caixa(-26, -20.6, 26, 20.6, 2), 0, 6, moldura, 2, { camada: 2, bisel: 1.6, contorno: 0.54, metal: 0.24 })
    o.chapa(caixa(-22.6, -17.4, 22.6, 17.4, 1), 6.2, ligado ? [0xd8, 0xea, 0xee] : [0x92, 0x9c, 0xa0], 4, { camada: 2, contorno: 0.44, pincel: (_x, _y, s) => { s[4] = ligado ? 0.8 : 0 } })
    // O filme, preso em cima por dois grampos, um tanto torto.
    const q = o.em(0, 0.4, 0.03)
    const ossos = OSSOS[qual]
    q.chapa(caixa(-15, -16.4, 15, 16.4, 0.8), 6.8, FILME, 6, {
      camada: 3, contorno: 0.5, bisel: 0.3,
      pincel: (x, y, s) => {
        s[4] = ligado ? 0.55 : 0
        puxar(s, [0x74, 0x88, 0x94], (ligado ? 0.36 : 0.1) * passoSuave(18, 4, Math.hypot(x, y * 0.9)) + 0.16 * fbm(x / 900 + 0.5, y / 900 + 0.5, 50, 2, 6501))
        for (const [forma, claro] of ossos) puxar(s, claro > 0 ? (ligado ? OSSO : OSSO_NO_ESCURO) : FILME, Math.abs(claro) * dentro(forma.d(x, y), 0.9))
      },
    })
    for (const [i, x] of [-8, 8].entries()) q.bloco(caixa(x - 2.4, -19, x + 2.4, -14.6, 0.8), 7, 9, LATAO, 8 + i, { camada: 4, bisel: 0.9, contorno: 0.5, metal: 0.36 })
    rebitarCaixa(o, [-24.3, -19, 24.3, 19], 6, 48, FULIGEM, 12, 2)
    o.bloco(barra(19.6, 20.6, 19.6, 24, 3), 2, 4, FULIGEM, 14, { camada: 1, contorno: 0.44 })
  })
}
export const radiografia: VersoesDaMaquina = { torax: chapaDeRaioX('torax'), mao: chapaDeRaioX('mao'), cranio: chapaDeRaioX('cranio') }
