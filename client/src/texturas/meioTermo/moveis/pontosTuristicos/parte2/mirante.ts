/** O MIRANTE (31/12/2026): a torre do relógio, com o mostrador deitado no alto e os ponteiros que marcam a hora, e a luneta. Tudo visto de cima. */
import type { AnimacaoDoMovel } from '../../../../../lib/mobilia/animadores'
import type { Rgb } from '../../../../ruido'
import type { Obra } from '../../apoioDaLoja'
import { noCone, emTelhas, VOLTA } from '../../basesNoCeu/apoio'
import { mais, type Cor } from '../../dirigiveis/apoio'
import { anel, barra, caixa, cadeia, elipse, poligono, uniao } from '../../formas'
import { juntos, naCupula, naMedida, noTubo, porRachadura, porSombraEmCima, usoDe, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, desbotada, estrela, MADEIRA_ESCURA, OURO, porFlamula, porMato, porTelhadinho, regular } from '../apoio'
import { BRANCO, emBlocos, manchado, TINTA_ESCURA } from './apoio'

// ---------- a torre do relógio ----------

const TORRE = naMedida(4, 4)
type JeitoDaTorre = 'pedra' | 'tijolo' | 'gasta'
const TIJOLO: Rgb = [0xa4, 0x62, 0x4c]
/** No desenho parado o relógio marca 10h10, que não esconde nada do mostrador. */
const EM_REPOUSO = { horas: 305, minutos: 60 } as const
const Z_DO_MOSTRADOR = 92
const R_DO_MOSTRADOR = 57
const rad = (graus: number): number => (graus * Math.PI) / 180

/** O ponteiro que aponta para cima no zero, e a sombra curta dele no mostrador. */
function porPonteiro(o: Obra, qual: keyof typeof EM_REPOUSO, cor: Cor, n: number): void {
  const [comprido, meia] = qual === 'horas' ? [35, 6] : [50, 4]
  const forma = poligono([[-meia * 0.6, 12], [meia * 0.6, 12], [meia, -comprido * 0.62], [0, -comprido], [-meia, -comprido * 0.62]])
  const q = o.em(0, 0, rad(EM_REPOUSO[qual]))
  porSombraEmCima(o.em(2.4, 3.2, rad(EM_REPOUSO[qual])), forma, Z_DO_MOSTRADOR, n, 6, 0.28)
  q.bloco(forma, Z_DO_MOSTRADOR + 2, Z_DO_MOSTRADOR + (qual === 'horas' ? 4 : 6), cor, n + 1, { camada: 6, bisel: 1.6, contorno: 0.44 })
}
const doPonteiro = (qual: keyof typeof EM_REPOUSO): AnimacaoDoMovel => ({ ...TORRE.gira(0, 0, qual === 'horas' ? 720 : 60), ponteiro: { qual, repouso: EM_REPOUSO[qual] } })

function porMostrador(o: Obra, cor: Cor, gasta: boolean, n: number): void {
  const R = R_DO_MOSTRADOR
  const ouro = gasta ? desbotada(OURO, 0.36) : OURO
  porSombraEmCima(o.em(8, 11), elipse(0, 0, R + 14, R + 14), 76, n, 4, 0.34)
  o.bloco(elipse(0, 0, R + 14, R + 14), 76, 88, cor, n + 1, { camada: 5, bisel: 4, contorno: 0.56, pincel: usoDe(gasta ? 'gasta' : 'nova', 7) })
  o.bloco(anel(0, 0, R + 9, R + 9, R, R), 88, 94, ouro, n + 2, { camada: 5, bisel: 3, contorno: 0.54, metal: 0.36, pincel: usoDe(gasta ? 'gasta' : 'nova', 9) })
  o.chapa(elipse(0, 0, R + 0.6, R + 0.6), 90, gasta ? [0xd2, 0xc8, 0xa8] : [0xf4, 0xec, 0xd8], n + 3, { camada: 5, contorno: 0.5, pincel: juntos(naCupula(0, 0, R * 1.5, R * 1.5, undefined, 0.16, 12), gasta ? manchado(0.12, 60, 31) : undefined) })
  o.chapa(anel(0, 0, 37, 37, 35, 35), 90.6, mais(ouro, MADEIRA_ESCURA, 0.2), n + 4, { camada: 5, contorno: 0.2 })
  o.chapa(estrela(0, 0, 32, 9, 8), 90.6, mais(ouro, CREME, 0.42), n + 5, { camada: 5, contorno: 0.24 })
  for (let h = 0; h < 12; h += 1) {
    if (gasta && (h === 4 || h === 7)) continue
    const grande = h % 3 === 0
    const q = o.em(0, 0, (h / 12) * VOLTA)
    q.chapa(grande ? poligono([[-4.4, -R + 4], [4.4, -R + 4], [2.6, -R + 19], [-2.6, -R + 19]]) : caixa(-1.9, -R + 5, 1.9, -R + 15, 0.8), 91, TINTA_ESCURA, n + 6 + h, { camada: 5, contorno: 0.1 })
  }
}

function torre(jeito: JeitoDaTorre): VersaoDaMaquina {
  const gasta = jeito === 'gasta'
  const emOito = jeito === 'tijolo'
  const planta = (r: number) => (emOito ? regular(8, r * 1.07, Math.PI / 8) : caixa(-r, -r, r, r, 5))
  return TORRE.versao((o, _a, _b, { m }) => {
    const parede: Cor = emOito ? mais(m.estrutura, TIJOLO, 0.72) : m.estrutura
    const claro = mais(m.estrutura, CREME, gasta ? 0.16 : 0.4)
    const uso = usoDe(gasta ? 'gasta' : 'nova', 23)
    o.sombra(planta(100), 14)
    o.sombra(planta(86), 88, 0.26, true)
    o.bloco(planta(104), 0, 9, claro, 2, { camada: 1, bisel: 3, contorno: 0.54, pincel: juntos(emBlocos(38, 19, 3), uso) })
    // O degrau da porta, virado para baixo.
    o.bloco(caixa(-22, 92, 22, 111, 3), 0, 6, mais(claro, BRANCO, 0.12), 3, { camada: 1, bisel: 2.4, contorno: 0.54 })
    o.bloco(planta(92), 9, 52, parede, 4, { camada: 2, bisel: 3, contorno: 0.56, pincel: juntos(emOito ? emBlocos(17, 8, 11, 0.26) : emBlocos(30, 15, 5), uso) })
    o.bloco(planta(86), 52, 58, claro, 6, { camada: 3, bisel: 3.4, contorno: 0.56, pincel: uso })
    porSombraEmCima(o.em(4, 5), planta(80), 58, 8, 3, 0.26)
    const telha = gasta ? desbotada(m.pano, 0.36) : m.pano
    if (emOito) o.bloco(planta(79), 58, 76, telha, 9, { camada: 4, bisel: 2.6, contorno: 0.54, pincel: juntos(noCone(0, 0, 0.34, 8), emTelhas(0, 0, 9, 11, 5)) })
    else porTelhadinho(o, 79, 79, 58, 18, telha, mais(telha, MADEIRA_ESCURA, 0.14), 9, 4, 11)
    porMostrador(o, claro, gasta, 14)
    // Os pináculos dos cantos, com a bola dourada; na gasta falta um.
    const cantos = emOito ? [] : ([[-82, -82], [82, -82], [82, 82], [-82, 82]] as const)
    for (const [i, [x, y]] of cantos.entries()) {
      if (gasta && i === 1) { porMato(o, [[x - 2, y + 2]], 15, 60, 60, 5); continue }
      porSombraEmCima(o.em(x + 6, y + 8), caixa(-15, -15, 15, 15, 3), 58, 40 + i * 5, 4, 0.28)
      o.bloco(caixa(x - 16, y - 16, x + 16, y + 16, 3), 50, 74, claro, 41 + i * 5, { camada: 5, bisel: 5, contorno: 0.56, pincel: uso })
      o.bloco(elipse(x, y, 7.4, 7.4), 74, 84, gasta ? desbotada(OURO) : OURO, 42 + i * 5, { camada: 5, bisel: 4, contorno: 0.5, metal: 0.36 })
    }
    if (gasta) {
      porRachadura(o, [[14, -52], [22, -30], [16, -14], [30, 4]], 92, 70, { camada: 5, r: 1.2 })
      porMato(o, [[-96, 36], [70, 98], [-40, 99], [98, 10]], 14, 10, 74, 3)
    }
  }, {
    pecas: [
      { desenhar: (o) => porPonteiro(o, 'horas', TINTA_ESCURA, 100), animacao: doPonteiro('horas') },
      { desenhar: (o) => {
        porPonteiro(o, 'minutos', TINTA_ESCURA, 104)
        o.bloco(elipse(0, 0, 6.4, 6.4), Z_DO_MOSTRADOR + 6, Z_DO_MOSTRADOR + 10, OURO, 108, { camada: 6, bisel: 3, contorno: 0.5, metal: 0.4 })
      }, animacao: doPonteiro('minutos') },
      ...(gasta ? [] : [{ desenhar: (o: Obra, _a: number, _b: number, { m }: { readonly m: Readonly<Record<string, Cor>> }) => porFlamula(o, emOito ? 0 : 82, emOito ? -84 : -82, 44, 88, emOito ? m.pano : [0xb8, 0x4a, 0x42], 112, 7), animacao: TORRE.tremula(emOito ? 0 : 82, emOito ? -84 : -82, 3.4, 9), efeito: 'bandeira' as const }]),
    ],
  })
}
export const torreDoRelogio: VersoesDaMaquina = { pedra: torre('pedra'), tijolo: torre('tijolo'), gasta: torre('gasta') }

// ---------- a luneta, com a lente para baixo ----------

const LUNETA = naMedida(1, 1)
type JeitoDaLuneta = 'latao' | 'deMoeda' | 'coberta'

function luneta(jeito: JeitoDaLuneta): VersaoDaMaquina {
  return LUNETA.versao((o, _a, _b, { m }) => {
    const metal: Cor = jeito === 'deMoeda' ? mais(m.estrutura, [0x5e, 0x74, 0x84], 0.74) : m.estrutura
    o.sombra(uniao(elipse(0, 0, 15, 15), barra(0, -20, 0, 24, 14)), 22, 0.3)
    // O tripé de madeira, ou o pé de ferro da de moeda.
    if (jeito === 'latao') for (const [i, a] of [0.4, 2.5, 4.6].entries()) o.em(0, 0, a).bloco(barra(4, 0, 25, 0, 5), 0, 8, MADEIRA_ESCURA, 2 + i, { camada: 1, bisel: 1.8, contorno: 0.54 })
    else {
      o.bloco(elipse(0, 0, 18, 18), 0, 5, mais(metal, MADEIRA_ESCURA, 0.3), 2, { camada: 1, bisel: 2.6, contorno: 0.56 })
      o.bloco(elipse(0, 0, 9, 9), 5, 16, mais(metal, MADEIRA_ESCURA, 0.14), 3, { camada: 1, bisel: 3, contorno: 0.54 })
    }
    if (jeito === 'coberta') {
      const capa = uniao(uniao(elipse(0, 14, 14, 13), elipse(0, -12, 9, 12)), barra(0, -14, 0, 16, 22))
      o.bloco(capa, 14, 26, m.pano, 10, { camada: 3, bisel: 6, contorno: 0.56, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.14 * Math.sin(y * 0.5 + Math.abs(x) * 0.34) - 0.03 * Math.abs(x) + 0.12 } })
      o.bloco(cadeia([[-12, 2], [0, 5], [12, 2]], 1.6), 26, 28, CREME, 12, { camada: 3, bisel: 1, contorno: 0.46 })
      return
    }
    const tubos = jeito === 'deMoeda' ? [-7.4, 7.4] : [0]
    const r = jeito === 'deMoeda' ? 6.6 : 8.4
    if (jeito === 'deMoeda') o.bloco(caixa(-15, -16, 15, 12, 6), 16, 24, metal, 8, { camada: 2, bisel: 4, contorno: 0.56 })
    for (const [i, x] of tubos.entries()) {
      o.bloco(poligono([[x - r * 0.6, -24], [x + r * 0.6, -24], [x + r, 25], [x - r, 25]]), 18, 30, metal, 10 + i * 6, { camada: 3, bisel: 1, contorno: 0.56, metal: 0.3, pincel: noTubo([[x, -26], [x, 26]], r, undefined, 0.6, 46) })
      for (const [j, y] of [-15, 4, 20].entries()) o.bloco(caixa(x - r - 1.4, y - 2, x + r + 1.4, y + 2, 1), 30, 32, jeito === 'deMoeda' ? CREME : mais(metal, MADEIRA_ESCURA, 0.34), 11 + i * 6 + j, { camada: 3, bisel: 1, contorno: 0.5, metal: 0.3 })
      o.bloco(elipse(x, 25, r + 0.6, 3), 28, 32, [0x9c, 0xc4, 0xd4], 15 + i * 6, { camada: 3, bisel: 1.4, contorno: 0.54 })
    }
    if (jeito !== 'deMoeda') { o.bloco(elipse(11, -4, 4.4, 4.4), 22, 28, OURO, 30, { camada: 3, bisel: 2, contorno: 0.5, metal: 0.36 }); return }
    // A faixa pintada com a fenda da moeda.
    o.bloco(caixa(-9, -9, 9, -1, 2), 30, 33, m.pano, 30, { camada: 4, bisel: 1.6, contorno: 0.5 })
    o.chapa(caixa(-4, -5.8, 4, -4.2), 33.4, TINTA_ESCURA, 31, { camada: 4, contorno: 0.2 })
  })
}
export const lunetaDeMirante: VersoesDaMaquina = { latao: luneta('latao'), deMoeda: luneta('deMoeda'), coberta: luneta('coberta') }
