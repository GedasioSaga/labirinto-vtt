/**
 * O DE CARGA E O DE GUERRA CAÍDOS (30/12/2026), cada um com a sua queda. O de CARGA bateu de popa: o convés partiu atrás do porão, a carga
 * derramou pelo vão, um balão murchou por cima do casco e o outro se soltou e rolou para o lado. O de GUERRA explodiu por dentro no ar: caiu
 * tombado, com a couraça aberta em pétalas, a torre longe e os canhões espalhados. As medidas são as de `./grandes.ts`.
 */
import type { FormaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import type { ContextoDoMovel, MateriaisDoMovel } from '../contexto'
import { anel, barra, cadeia, caixa, dentroDe, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, rebitesNaReta, type Desenho, type VersaoDaMaquina } from '../vapor/apoio'
import { beira, comCava, doLombo, entreAros, ESCURO, lombo, mais, noLombo, panoUsado, pintura, porAro, porEscadaEnrolada, porMedalhao, porMotor, tabuado, tintaUsada, type Cor } from './apoio'
import {
  arrombado, dobrado, FERRO, lomboPartido, macio, madeiraRachada, pedaco, porAroCaido, porBarril, porCacos, porCaixa, porCorda, porCostela, porDentada, porFuligem, porHeliceTorta, porMiolo, porMonte, porPano, porPetalas, porTabua, porTabuas, porTerra, porTorroes, porTrapo, porVara,
  queimadoNaBeira, solto, type Dobra,
} from './destrocosApoio'

const GRANDE = naMedida(14, 7)

/** Onde a hélice parou, o giro do braço dela e o raio. */
interface HeliceCaida { readonly em: Ponto; readonly ang: number; readonly r: number }

const rachaMedalhao = (o: Obra, forma: FormaDoDirigivel, x: number, y: number, z: number, n: number): void => {
  if (forma.emblema === 'sem' || forma.emblema === 'imagem') return
  porRachadura(o, [[x - 26, y - 8], [x - 8, y - 2], [x + 2, y + 10], [x + 24, y + 14]], z, n, { camada: 6, r: 1.3 })
  porRachadura(o, [[x - 8, y - 2], [x - 2, y - 16]], z, n + 2, { camada: 6, r: 0.9 })
}

// ---------- o de carga ----------

const DECK = lombo([[-372, 60], [-352, 84], [-200, 96], [160, 96], [280, 78], [350, 36], [380, 6]])
const DOBRADO = lombo([[-318, 16], [-292, 40], [-210, 60], [-60, 66], [120, 64], [240, 48], [306, 22], [320, 8]])

const DA_CARGA: Readonly<Record<number, readonly HeliceCaida[]>> = {
  2: [{ em: [-392, -118], ang: 0.5, r: 42 }, { em: [-338, 156], ang: -0.7, r: 42 }],
  4: [{ em: [-392, -118], ang: 0.5, r: 40 }, { em: [-338, 156], ang: -0.7, r: 40 }, { em: [346, -140], ang: 2.5, r: 40 }, { em: [404, 72], ang: 3.5, r: 38 }],
  6: [{ em: [-392, -118], ang: 0.5, r: 40 }, { em: [-338, 156], ang: -0.7, r: 40 }, { em: [346, -140], ang: 2.5, r: 40 }, { em: [404, 72], ang: 3.5, r: 38 }, { em: [-176, -178], ang: 1.1, r: 32 }, { em: [-210, 186], ang: -0.2, r: 32 }],
}

const naPopaDaCarga = (o: Obra): Obra => pedaco(o, [-230, 0], [-244, 6], 0.24)
const naProaDaCarga = (o: Obra): Obra => pedaco(o, [180, 0], [184, -6], -0.09)
/** O balão que se soltou e rolou. */
const noBalaoSolto = (o: Obra): Obra => pedaco(o, [100, 0], [146, 128], -0.13)

function porConves(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const [t, p] = [naPopaDaCarga(o), naProaDaCarga(o)]
  const popa = lomboPartido(DECK, -372, -112, 'ate', 9, 44, 14)
  const proa = lomboPartido(DECK, -34, 380, 'de', 9, 40, 23)
  const bocaDaPopa = arrombado([-216, 10, -130, 74], 9, 18)
  const bocaDaProa = arrombado([26, -44, 154, 40], 9, 27)
  for (const [q, { forma: casco, corte }, boca, n] of [[t, popa, bocaDaPopa, 10], [p, proa, bocaDaProa, 20]] as const) {
    q.sombra(casco, 12, 0.3)
    q.chapa(casco, 2, mais(m.gondola, ESCURO, 0.46), n, { camada: 2, contorno: 0.5 })
    const buraco = poligono(boca)
    const [x0, , x1] = buraco.b
    porMiolo(q, buraco, 3, [0.24, 0.52, 0.8].map((k) => [[x0 + (x1 - x0) * k, -80], [x0 + (x1 - x0) * k, 80]]), mais(m.gondola, ESCURO, 0.24), n + 1, 2)
    q.bloco(menos(casco, buraco), 4, 11, m.gondola, n + 5, { camada: 2, bisel: 1.6, contorno: 0.54, pincel: juntos(tabuado(9, 4), madeiraRachada(corte, 9, n), madeiraRachada({ b: buraco.b, d: (x, y) => -buraco.d(x, y) }, 3.4, n)) })
  }
  t.bloco(dentroDe(beira(doLombo(DECK), 1.8, 2), poligono([[-390, -120], [-150, -120], [-150, -40], [-300, 0], [-300, 110], [-390, 110]])), 11, 14, m.detalhes, 30, { camada: 2, bisel: 0.9, contorno: 0.46, metal: 0.3 })
  p.bloco(dentroDe(beira(doLombo(DECK), 1.8, 2), poligono([[70, -120], [400, -120], [400, 60], [330, 60], [320, 0], [70, 0]])), 11, 14, m.detalhes, 31, { camada: 2, bisel: 0.9, contorno: 0.46, metal: 0.3 })
  porVara(p, [[318, 58], [292, 78], [262, 74], [240, 92]], 2, 13, m.detalhes, 33, 3)
  // A casa do leme: o teto afundou e o vidro estourou.
  const teto = caixa(268, -24, 316, 24, 10)
  const furo = poligono([[276, -4], [288, -14], [300, -8], [304, 6], [292, 16], [278, 12]])
  p.sombra(teto, 18, 0.2)
  p.chapa(teto, 14, [0x40, 0x38, 0x36], 36, { camada: 3, contorno: 0.5 })
  p.bloco(menos(teto, furo), 14, 22, pintura(m.casco), 37, { camada: 3, bisel: 1.8, contorno: 0.54, pincel: juntos(tintaUsada('gasta', 49), dobrado([{ por: [[270, -20], [286, -10], [312, -18]], r: 7, forca: 0.4 }, { por: [[272, 20], [288, 14], [314, 18]], r: 6, forca: 0.36 }], 0.1, 3)) })
  p.chapa(poligono([[298, -18], [312, -16], [312, 2], [306, -4], [304, 8], [300, -6]]), 22.4, [0x9c, 0xb8, 0xc0], 39, { camada: 3, contorno: 0.5 })
  if (forma.escada) porEscadaEnrolada(p, 344, 2, Math.PI / 2 + 0.3, 12, 54, 2)
}

/** O guindaste tombado: o pé arrancado e a lança de treliça partida, com o gancho no chão. */
function porGuindaste(o: Obra, m: MateriaisDoMovel): void {
  const latao = m.detalhes
  o.bloco(elipse(-318, -28, 17, 17), 12, 18, mais(latao, ESCURO, 0.3), 60, { camada: 3, bisel: 1.8, contorno: 0.52, metal: 0.3 })
  o.chapa(elipse(-318, -28, 10, 10), 18.4, [0x3c, 0x36, 0x34], 61, { camada: 3, contorno: 0.6 })
  for (const [q, l, n] of [[o.em(-300, -20, 2.2), 74, 62], [o.em(-344, 52, 2.84), 78, 80]] as const) {
    porSombraEmCima(q.em(-3, -7), caixa(0, -9, l, 9), 14, n, 4, 0.3)
    for (const d of [-7, 7]) q.bloco(cadeia([[0, d], [l, d * 0.6]], 2), 17, 20, latao, n + 1 + d, { camada: 4, bisel: 1, contorno: 0.52, metal: 0.3 })
    for (let i = 0; i < 5; i += 1) q.chapa(cadeia([[(l * i) / 5, -6], [(l * (i + 1)) / 5, 6]], 1.1), 20.4, latao, n + 12 + i, { camada: 4, contorno: 0.44 })
  }
  porCorda(o, [[-416, 70], [-430, 92], [-410, 106], [-424, 124]], 1, 98, 2, 1.1)
  o.bloco(cadeia([[-424, 124], [-420, 132], [-428, 137], [-434, 130]], 2), 1, 4, FERRO, 100, { camada: 2, bisel: 1, contorno: 0.54 })
}

/** O balão de cima, que esvaziou: o pano em dobras largas por cima do convés e do chão, com a ponta pintada e o medalhão no meio. */
function porBalaoMurcho(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const casco = pintura(m.casco)
  const naPonta = (x: number): boolean => x > 246 || x < -232
  const dobras: Dobra[] = [
    { por: [[-250, -120], [-120, -88], [20, -96], [150, -74]], r: 17, forca: 0.58 }, { por: [[-240, -152], [-110, -148], [30, -160], [170, -136], [260, -120]], r: 15, forca: 0.62 }, { por: [[-200, -96], [-90, -58], [0, -56]], r: 13, forca: 0.5 },
    { por: [[290, -104], [200, -102], [90, -122], [-10, -124]], r: 13, forca: 0.6 }, { por: [[270, -84], [190, -66], [120, -40]], r: 13, forca: 0.58 }, { por: [[-60, -190], [0, -178], [90, -186]], r: 10, forca: 0.5 },
    { por: [[-180, -124], [-60, -112], [60, -108]], r: 8, forca: -0.44 }, { por: [[240, -132], [140, -106], [60, -76]], r: 8, forca: -0.42 }, { por: [[-150, -178], [-120, -120], [-130, -60]], r: 12, forca: 0.22 },
  ]
  porPano(o, [...solto([[-286, -116], [-262, -146], [-206, -152], [-170, -178], [-100, -174], [-52, -200], [20, -188], [70, -204], [130, -182], [196, -186], [238, -158], [292, -144], [318, -112], [286, -88], [240, -80], [206, -48], [150, -54], [112, -22]]), [92, -34], [84, -14], [66, -36], [48, -20], [36, -44], [14, -24], [2, -48], [-22, -26], [-44, -50], [-76, -34], [-96, -58], [-136, -44], [-176, -74], [-232, -80]], 15, m.balao, 110, {
    camada: 5, alto: 9, amassado: 0.12, dobras,
    antes: juntos(panoUsado('gasta', 111), (x, y, s) => { if (naPonta(x + 0.2 * y)) { s[0] = casco[0]; s[1] = casco[1]; s[2] = casco[2] } }),
    costuras: Array.from({ length: forma.gomos - 1 }, (_, i): Ponto[] => { const x = -232 + (478 * (i + 0.5)) / (forma.gomos - 1); return [[x + 16, -210], [x - 8, -160], [x + 12, -112], [x - 12, -66], [x + 6, -10]] }),
    daCostura: m.detalhes,
    buracos: [[[-86, -140], [-60, -150], [-44, -128], [-18, -132], [-26, -108], [-46, -100], [-62, -112], [-82, -104], [-76, -122]], [[158, -98], [178, -108], [192, -92], [180, -78], [164, -82]]],
  })
  // As costelas que furaram o pano por baixo.
  for (const [i, [x, y, r, g]] of ([[-52, -118, 34, 0.2], [174, -92, 24, -0.3]] as const).entries()) porCostela(o.em(x, y, g), 0, r, 18, m.detalhes, 150 + i * 4, { tomba: 13, de: -0.8, ate: 0.7, alto: 8, camada: 6 })
  const q = o.em(74, -128, -0.4)
  porMedalhao(q, forma.emblema, 0, 0, 28, 18, mais(casco, ESCURO, 0.1), m.detalhes, 160)
  rachaMedalhao(q, forma, 0, 0, 21, 170)
}

/** O balão de baixo, que se soltou: a metade da frente inteira, a de trás desfeita em aros e costelas. */
function porBalaoRolado(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const q = noBalaoSolto(o)
  const casco = pintura(m.casco)
  const passo = 610 / forma.gomos
  const pano = lomboPartido(DOBRADO, 22, 320, 'de', 6, 34, 181)
  q.sombra(pano.forma, 22, 0.28)
  porMiolo(q, lomboPartido(DOBRADO, -92, 46, 'de', 6, 24, 185, -4).forma, 8, [[[-92, -30], [40, -34]], [[-92, 26], [40, 30]]], mais(m.detalhes, ESCURO, 0.3), 182, 4)
  q.chapa(pano.forma, 10, mais(m.balao, ESCURO, 0.42), 190, { camada: 5, contorno: 0.4 })
  q.chapa(pano.forma, 24, m.balao, 191, {
    camada: 5, bisel: 1.6, contorno: 0.54,
    pincel: juntos(
      noLombo(DOBRADO, undefined, 0.5, 18), entreAros(-306, passo), (x, _y, s) => { if (x > 262) { s[0] = casco[0]; s[1] = casco[1]; s[2] = casco[2] } }, panoUsado('gasta', 192),
      dobrado([{ por: [[250, -10], [180, -20], [96, -8], [44, -26]], r: 12, forca: 0.44 }, { por: [[250, 20], [170, 24], [100, 40], [44, 30]], r: 13, forca: 0.42 }, { por: [[210, 4], [130, 8], [40, 4]], r: 8, forca: -0.3 }, { por: [[290, -14], [270, 4], [290, 16]], r: 8, forca: 0.4 }], 0.1, 5),
      queimadoNaBeira(pano.corte, 36, 1, 6),
    ),
  })
  for (let i = 1; i < forma.gomos; i += 1) if (-306 + passo * i > 64 && -306 + passo * i < 256) porAro(q, DOBRADO, -306 + passo * i, 5, 24.6, m.detalhes, 200 + i, 5)
  porAro(q, DOBRADO, 262, 8, 24.8, m.detalhes, 214, 5)
  porMedalhao(q, forma.emblema, 138, 0, 28, 26, casco, m.detalhes, 216)
  for (const [i, x] of [-82, -40, 2].entries()) porCostela(q, x, DOBRADO.raio(x) - 2, 13, m.detalhes, 226 + i * 4, { tomba: -12 + i * 10, de: i === 0 ? -0.5 : -1, alto: 14, camada: 6 })
  porVara(q, [[-104, -8], [-40, 4], [40, -4]], 2.4, 29, m.detalhes, 240, 6)
  porAroCaido(o, -196, 150, [50, 40], 0.3, 2, m.detalhes, 246, 0.12)
  porAroCaido(o, -108, 166, [44, 34], -0.4, 3, m.detalhes, 250, 0.3)
}

function daCargaCaido(forma: FormaDoDirigivel): Desenho {
  const helices = DA_CARGA[forma.helices] ?? DA_CARGA[4]
  return (o, _a, _b, { m }: ContextoDoMovel) => {
    porTerra(o, [[-460, -40], [-392, -66], [-290, -98], [-140, -110], [40, -96], [220, -84], [350, -60], [396, -20], [410, 40], [388, 120], [300, 176], [150, 196], [0, 184], [-130, 196], [-250, 160], [-330, 104], [-410, 50]], 0.1, 1)
    porFuligem(o, -76, 40, 130, 96, 4, 0.5)
    porTorroes(o, [[-428, 20, 6], [-396, 84, 5], [-300, 170, 7], [-60, 206, 6], [90, 208, 5], [312, 188, 6], [406, 128, 5], [392, -60, 6], [270, -70, 5], [-330, -124, 6], [-440, -76, 5]], 5)
    porMonte(o, [[372, -66], [398, -58], [416, -24], [408, 14], [384, 30], [366, 24], [382, -4], [380, -32]], 9, 300)
    porConves(o, forma, m)
    // As vigas de latão que prendiam os balões, soltas e tortas.
    porVara(o, [[-262, -88], [-250, -20], [-262, 40], [-246, 92]], 3.4, 14, m.detalhes, 50, 4)
    porVara(o, [[-4, -60], [-20, 0], [6, 52], [-14, 104]], 3.4, 14, m.detalhes, 53, 4)
    porVara(o, [[210, -60], [222, 10], [206, 58]], 3.4, 14, m.detalhes, 56, 4)
    porGuindaste(o, m)
    porBalaoRolado(o, forma, m)
    porBalaoMurcho(o, forma, m)
    // A carga, que derramou pelo vão.
    porTabuas(o, [[-100, -10, 70, 11, 0.4], [-74, 22, 58, 10, 1.1], [-120, 34, 52, 9, -0.3], [-60, -30, 48, 10, 1.9], [-262, 122, 40, 8, 0.7], [20, 200, 38, 8, 0.2], [232, -14, 34, 8, 0.8], [336, 156, 36, 8, -0.7]], 12, m.gondola, 310, 4)
    for (const [i, [x, y, r, g, aberto]] of ([[-98, 62, 15, 0.3, true], [-66, 46, 12, -0.4, false], [-134, 86, 13, 0.8, false], [-44, 78, 11, 1.1, false], [-168, 110, 14, -0.2, true], [-86, 104, 12, 0.6, false], [-126, 128, 10, 0.2, false], [-204, 146, 12, 1, false], [-62, 134, 13, -0.6, false], [-150, 176, 11, 0.5, true], [-36, 172, 10, 0.1, false], [-250, 184, 11, 0.9, false], [58, 14, 12, 0.2, false], [96, -4, 13, -0.3, false], [118, 22, 10, 0.5, false]] as const).entries()) porCaixa(o, x, y, r, g, y > 110 ? 1 : 12, 330 + i * 4, aberto, 5)
    for (const [i, [x, y, c, g]] of ([[-218, 116, 26, 0.5], [-20, 122, 26, -0.7], [-180, 192, 24, 1.3], [178, 12, 24, 0.2]] as const).entries()) porBarril(o, x, y, c, g, 1 + (i === 3 ? 11 : 0), 400 + i, 5)
    for (const [i, { em: [x, y], ang, r }] of helices.entries()) {
      porVara(o, [[x + Math.cos(ang) * 6, y + Math.sin(ang) * 6], [x + Math.cos(ang) * r * 1.1, y + Math.sin(ang) * r], [x + Math.cos(ang + 0.3) * r * 2, y + Math.sin(ang + 0.3) * r * 2]], 4, 5, m.detalhes, 420 + i * 3, 4)
      porHeliceTorta(o, x, y, r, 8, mais(m.casco, ESCURO, 0.42), m.detalhes, 440 + i * 50, i % 2 === 0 ? [{ ang: 0.4, dobra: 0.8 }, { ang: 2, resta: 0.5 }, { ang: 3.4 }, { ang: 5, dobra: -0.7 }] : [{ ang: 0.9 }, { ang: 2.4, dobra: -0.9 }, { ang: 4.1, resta: 0.6 }, { ang: 5.4, dobra: 0.4 }], 5)
    }
    porCacos(o, [[322, -52, 6], [338, -40, 4], [330, -68, 5], [352, -58, 4]], 640)
    porTrapo(o, -330, -168, 20, 0.5, 2, m.balao, 646)
    porTrapo(o, 300, 194, 17, 2, 2, m.balao, 649)
    porDentada(o, 262, 196, 10, 1, m.detalhes, 652)
    porDentada(o, -300, 126, 9.9, 1, mais(m.detalhes, ESCURO, 0.3), 655)
  }
}

export const dirigivelDeCargaCaido = (forma: FormaDoDirigivel): VersaoDaMaquina => GRANDE.versao(daCargaCaido(forma), { vapor: { x: -76, y: 0, fumaca: 'escura' } })

// ---------- o de guerra ----------

const COURACA = lombo([[-330, 26], [-300, 58], [-210, 86], [-40, 98], [120, 94], [230, 70], [296, 40], [322, 22]])
const BARCO = lombo([[-384, 26], [-366, 54], [-240, 74], [160, 78], [290, 56], [350, 24], [366, 10]])

const DA_GUERRA: Readonly<Record<number, readonly HeliceCaida[]>> = {
  2: [{ em: [-330, -150], ang: 0.4, r: 46 }, { em: [-286, 168], ang: -0.5, r: 46 }],
  4: [{ em: [-330, -150], ang: 0.4, r: 46 }, { em: [-286, 168], ang: -0.5, r: 46 }, { em: [264, -152], ang: 0.2, r: 44 }, { em: [330, 146], ang: -0.9, r: 44 }],
  6: [{ em: [-330, -150], ang: 0.4, r: 42 }, { em: [-286, 168], ang: -0.5, r: 42 }, { em: [264, -152], ang: 0.2, r: 42 }, { em: [330, 146], ang: -0.9, r: 42 }, { em: [-196, -168], ang: 0.1, r: 36 }, { em: [-404, 96], ang: -0.9, r: 36 }],
}

/** O casco inteiro, tombado para o bordo de baixo: o barco aparece em cima, e a couraça escorregou. */
const noCasco = (o: Obra): Obra => pedaco(o, [0, 0], [-4, -14], 0.075)
const ESCORREGOU = 20

/** O canhão solto: o cano inteiro, com a boca, as cintas de latão e os munhões. */
function porCanhaoSolto(o: Obra, x: number, y: number, ang: number, z: number, latao: Cor, n: number, camada = 4): void {
  const q = o.em(x, y, ang)
  const cano = uniao(barra(-26, 0, 30, 0, 13), barra(-34, 0, -8, 0, 17))
  o.em(x, y, ang).sombra(cano, 7, 0.3)
  q.bloco(cadeia([[-10, -12], [-10, 12]], 2.6), z + 2, z + 5, FERRO, n, { camada, bisel: 1, contorno: 0.54 })
  q.bloco(cano, z, z + 8, FERRO, n + 1, { camada, bisel: 3.4, contorno: 0.56, metal: 0.36 })
  q.bloco(barra(24, 0, 34, 0, 17), z, z + 8.6, FERRO, n + 2, { camada, bisel: 2.6, contorno: 0.54, metal: 0.36 })
  q.bloco(elipse(-37, 0, 4, 4), z + 2, z + 6, FERRO, n + 3, { camada, bisel: 1.6, contorno: 0.54 })
  for (const [i, u] of [-20, 6].entries()) q.bloco(barra(u, 0, u + 4, 0, i === 0 ? 18 : 14), z, z + 9, latao, n + 4 + i, { camada, bisel: 1, contorno: 0.48, metal: 0.4 })
  q.chapa(barra(32, 0, 34.4, 0, 9), z + 9, ESCURO, n + 6, { camada, contorno: 0.5 })
}

/** A chapa rebitada que saiu voando. */
function porChapaSolta(o: Obra, x: number, y: number, [a, b]: Ponto, ang: number, cor: Cor, rebite: Cor, n: number): void {
  const q = o.em(x, y, ang)
  const forma = poligono([[-a, -b], [a * 0.4, -b * 1.1], [a, -b * 0.7], [a * 0.9, b * 0.3], [a * 0.5, b], [-a * 0.8, b * 0.9]])
  q.sombra(forma, 4, 0.28)
  q.bloco(forma, 1, 3.4, cor, n, { camada: 2, bisel: 2.2, contorno: 0.54, metal: 0.2, pincel: juntos(dobrado([{ por: [[-a, 0], [0, b * 0.2], [a, -b * 0.2]], r: b * 0.6, forca: 0.4 }], 0.06, n), tintaUsada('gasta', n), queimadoNaBeira(forma, 5, 0.5, n)) })
  porRebites(q, rebitesNaReta([-a * 0.84, -b * 0.76], [-a * 0.7, b * 0.68], 4, 1.2), 3.6, rebite, n + 1, 2)
}

function porCascoDeGuerra(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const q = noCasco(o)
  const chapa = mais(m.casco, [0x5c, 0x5e, 0x64], 0.42)
  // O barco: tábuas arrebentadas no bordo de cima e a proa partida.
  const barco = lomboPartido(BARCO, -384, 316, 'ate', 6, 26, 11)
  const boca = arrombado([-250, -76, -190, -40], 8, 12)
  const outra = arrombado([150, -78, 226, -34], 8, 13)
  q.sombra(barco.forma, 14, 0.32)
  q.chapa(barco.forma, 2, [0x40, 0x36, 0x32], 10, { camada: 2, contorno: 0.5 })
  q.bloco(menos(menos(barco.forma, poligono(boca)), poligono(outra)), 3, 12, m.gondola, 12, { camada: 2, bisel: 1.6, contorno: 0.54, pincel: juntos(tabuado(9, 6), madeiraRachada(barco.corte, 9, 1)) })
  q.bloco(dentroDe(beira(doLombo(BARCO), 2.6, 2), uniao(poligono([[-400, -90], [-262, -90], [-262, 0], [-340, 90], [-400, 90]]), poligono([[-176, -100], [138, -100], [138, -30], [-176, -30]]))), 12, 15, chapa, 14, { camada: 2, bisel: 1, contorno: 0.5, metal: 0.24 })
  // O esporão entortou e saiu do lugar.
  o.em(342, 44, 0.62).bloco(poligono([[-14, -20], [22, -12], [48, 10], [16, 6], [-14, 16]]), 3, 12, FERRO, 18, { camada: 2, bisel: 4, contorno: 0.56, metal: 0.36 })
  // Os canhões de cima ficaram virados para o céu: a casamata e a boca redonda.
  for (const [i, x] of ([-176, -40, 28, 96] as const).entries()) {
    const c = q.em(x, -86, -0.1 + i * 0.12)
    c.bloco(caixa(-15, -14, 15, 14, 6), 8, 18, chapa, 20 + i * 6, { camada: 3, bisel: 1.8, contorno: 0.54, metal: 0.16, pincel: tintaUsada('gasta', 20 + i) })
    porRebites(c, rebitesNaReta([-10, 10], [10, 10], 4, 1.1), 18, m.detalhes, 21 + i * 6, 3)
    porSombraEmCima(c.em(3, 1), elipse(0, -7, 9, 11), 18, 22 + i * 6, 3, 0.36)
    c.bloco(elipse(0, -8, 8.4, 9.4), 18, 24, FERRO, 23 + i * 6, { camada: 3, bisel: 2.4, contorno: 0.56, metal: 0.36 })
    c.chapa(elipse(-0.4, -10, 4.4, 4.8), 24.4, [0x26, 0x24, 0x28], 24 + i * 6, { camada: 3, contorno: 0.6 })
  }
  const g = q.em(0, ESCORREGOU)
  // As aletas: uma no lugar, dobrada; a outra ficou para trás.
  g.bloco(poligono(comCava([[-250, -70, 0], [-296, -108, 6], [-352, -112, 0], [-316, -34, 0]])), 26, 29, mais(m.casco, ESCURO, 0.1), 60, { camada: 5, bisel: 1.8, contorno: 0.54, pincel: juntos(tintaUsada('gasta', 61), dobrado([{ por: [[-262, -84], [-300, -90], [-338, -76]], r: 11, forca: 0.44 }], 0.06, 2)) })
  o.em(-404, 34, 0.7).bloco(poligono(comCava([[34, 20, 0], [-8, -14, 4], [-46, -8, 0], [-20, 26, 0]])), 1, 3, m.casco, 64, { camada: 2, bisel: 1.8, contorno: 0.54, pincel: juntos(tintaUsada('gasta', 65), dobrado([{ por: [[24, 14], [-6, 2], [-36, -2]], r: 10, forca: 0.4 }], 0.06, 4)) })
  porCouraca(g, forma, m, chapa)
}

/** O rombo da explosão, no lombo. */
const ROMBO: readonly Ponto[] = [[-150, -34], [-118, -62], [-66, -58], [-26, -70], [14, -46], [24, -8], [0, 30], [-44, 42], [-92, 34], [-136, 20], [-160, -8]]

function porCouraca(g: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel, chapa: Cor): void {
  const passo = 616 / forma.gomos
  const casco = pintura(m.casco, 0.05)
  const inteira = lomboPartido(COURACA, -330, 282, 'ate', 6, 26, 71)
  const rombo = poligono(ROMBO)
  const furada = menos(inteira.forma, rombo)
  const daBeira = queimadoNaBeira({ b: rombo.b, d: (x, y) => -rombo.d(x, y) }, 30, 0.9, 7)
  const daProa = queimadoNaBeira(inteira.corte, 30, 0.8, 9)
  porSombraEmCima(g.em(7, 9), inteira.forma, 13, 70, 3, 0.36)
  g.chapa(inteira.forma, 14, mais(m.casco, ESCURO, 0.5), 71, { camada: 3, contorno: 0.4 })
  porMiolo(g, rombo, 16, [[[-160, -20], [30, -26]], [[-160, 12], [30, 10]]], mais(m.detalhes, ESCURO, 0.36), 72, 4)
  // Por dentro, as costelas partidas e a sala das máquinas à mostra.
  for (const [i, [x, y, raio]] of ([[-104, -6, 14.3], [-72, 14, 9.9], [-34, -30, 13.2]] as const).entries()) porDentada(g, x, y, raio, 18 + i, i === 1 ? mais(m.detalhes, ESCURO, 0.3) : m.detalhes, 76 + i * 4, 4)
  g.chapa(furada, 24, m.balao, 90, { camada: 4, bisel: 1.6, contorno: 0.54, pincel: juntos(noLombo(COURACA, undefined, 0.52, 18), entreAros(-312, passo), panoUsado('gasta', 91), dobrado([{ por: [[60, 40], [40, 62], [60, 84]], r: 10, forca: 0.4 }, { por: [[-160, 34], [-176, 56], [-160, 80]], r: 11, forca: 0.4 }], 0.08, 3), daBeira, daProa) })
  for (let i = 0; i < forma.gomos; i += 2) {
    const [de, ate] = [Math.max(COURACA.de, -312 + passo * i), Math.min(278, -312 + passo * (i + 1))]
    if (ate - de < 12) continue
    const faixa = dentroDe(furada, caixa(de, -120, ate, 120))
    g.chapa(faixa, 26, casco, 100 + i, {
      camada: 5, bisel: 1.8, contorno: 0.52, metal: 0.2,
      pincel: juntos(noLombo(COURACA, undefined, 0.52, 26), (x, y, s) => { s[3] -= 0.2 * dentro(Math.abs(naRepeticao(y + 24, 48) - 24) - 0.6, 0.9) * (x > de + 5 && x < ate - 5 ? 1 : 0) }, tintaUsada('gasta', 11), dobrado([{ por: [[de + 8, 50], [(de + ate) / 2, 62], [ate - 8, 48]], r: 12, forca: 0.22 }, { por: [[de + 8, -56], [(de + ate) / 2, -48], [ate - 8, -60]], r: 11, forca: 0.24 }], 0.05, i), daBeira, daProa),
    })
    for (const x of [de + 6, ate - 6]) { const alto = COURACA.raio(x) * 0.84; const rebites = rebitesNaReta([x, -alto], [x, alto], Math.max(3, Math.round(alto / 7)), 1.3); porRebites(g, { b: rebites.b, d: (px, py) => Math.max(rebites.d(px, py), furada.d(px, py) + 3) }, 26.2, chapa, 130 + i + (x > (de + ate) / 2 ? 1 : 0), 5) }
  }
  for (let i = 1; i < forma.gomos; i += 1) {
    const x = -312 + passo * i
    if (x < 270) g.chapa(dentroDe(caixa(x - 2.6, -110, x + 2.6, 110), { b: furada.b, d: (px, py) => furada.d(px, py) - 1.4 }), 26.6, m.detalhes, 150 + i, { camada: 5, bisel: 1, contorno: 0.48, metal: 0.3, pincel: noLombo(COURACA, undefined, 0.5, 40) })
  }
  // O avesso da chapa é ferro cru: é ele que as pétalas mostram.
  porPetalas(g, ROMBO, 30, 28, mais(m.casco, [0x7c, 0x78, 0x7a], 0.66), 170)
  for (const [i, x] of [-112, -62, -14].entries()) porCostela(g, x, 58 - i * 3, 20, m.detalhes, 210 + i * 4, { tomba: 8 + i * 5, de: i === 1 ? -0.2 : -0.9, ate: i === 2 ? 0.1 : 0.62, alto: 12, camada: 6 })
  // A base de onde a torre foi arrancada, e o medalhão.
  g.bloco(elipse(62, 6, 26, 26), 27, 30, chapa, 230, { camada: 6, bisel: 2, contorno: 0.54, metal: 0.24 })
  g.chapa(poligono(macio([[44, 0], [56, -14], [76, -10], [82, 8], [70, 22], [50, 20]], 3)), 30.4, [0x34, 0x30, 0x32], 231, { camada: 6, contorno: 0.62 })
  porDentada(g, 64, 6, 11, 31, mais(m.detalhes, ESCURO, 0.24), 233, 6)
  porMedalhao(g, forma.emblema, 166, 0, 29, 28, m.balao, m.detalhes, 240)
  rachaMedalhao(g, forma, 166, 0, 31, 250)
}

/** A torre, de cabeça para baixo, com um cano torto. */
function porTorreCaida(o: Obra, x: number, y: number, ang: number, m: MateriaisDoMovel): void {
  const q = o.em(x, y, ang)
  const casco = pintura(m.casco, 0.05)
  q.sombra(uniao(elipse(0, 0, 30, 28), barra(0, 0, 66, 0, 24)), 12, 0.32)
  q.bloco(barra(14, -8, 66, -12, 8), 3, 11, FERRO, 270, { camada: 4, bisel: 2.6, contorno: 0.56, metal: 0.36 })
  q.bloco(cadeia([[14, 8], [40, 9], [56, 18], [62, 30]], 4), 3, 11, FERRO, 271, { camada: 4, bisel: 2.6, contorno: 0.56, metal: 0.36 })
  q.bloco(elipse(0, 0, 30, 28), 2, 14, casco, 272, { camada: 4, bisel: 2.8, contorno: 0.56, metal: 0.2, pincel: tintaUsada('gasta', 273) })
  q.chapa(anel(0, 0, 24, 22, 18, 16), 14.4, FERRO, 274, { camada: 4, bisel: 1.2, contorno: 0.52, metal: 0.3 })
  q.chapa(elipse(0, 0, 18, 16), 14.4, [0x34, 0x30, 0x32], 275, { camada: 4, contorno: 0.6, pincel: naCupula(0, 0, -18, -16, undefined, 0.3, 0) })
  porDentada(q, 2, 1, 11, 15, m.detalhes, 276, 4)
  porRebites(q, rebitesEmRoda(0, 0, 26.6, 16, 1.2), 14.2, m.detalhes, 280, 4)
}

function daGuerraCaido(forma: FormaDoDirigivel): Desenho {
  const helices = DA_GUERRA[forma.helices] ?? DA_GUERRA[4]
  return (o, _a, _b, { m }: ContextoDoMovel) => {
    porTerra(o, [[-466, -36], [-396, -70], [-300, -112], [-140, -120], [40, -118], [190, -96], [300, -60], [380, -20], [418, 40], [396, 104], [310, 138], [170, 164], [0, 172], [-160, 150], [-290, 112], [-400, 56]], 0.06, 1)
    porFuligem(o, -70, -6, 230, 168, 4, 0.5)
    porFuligem(o, -60, 0, 170, 124, 5, 0.5)
    porTorroes(o, [[-440, 40, 6], [-380, 100, 5], [-210, 164, 7], [40, 192, 6], [210, 182, 5], [398, 124, 7], [352, -58, 6], [160, -132, 6], [-40, -146, 5], [-240, -140, 6], [-430, -78, 5]], 5)
    porCascoDeGuerra(o, forma, m)
    porMonte(o, [[322, 0], [350, -10], [386, 10], [410, 46], [404, 92], [370, 116], [336, 112], [350, 84], [340, 50]], 8, 300)
    // Os canhões de baixo saltaram; um rolou para longe.
    for (const [i, [x, y, a]] of ([[-206, 128, 1.2], [-122, 146, 2.5], [-40, 158, 0.3], [98, 146, -0.5], [186, 122, 1.8], [-10, -156, -0.4], [252, 172, 0.2]] as const).entries()) porCanhaoSolto(o, x, y, a, 1, m.detalhes, 310 + i * 9)
    porTorreCaida(o, 24, 172, 0.5, m)
    // As balas, espalhadas do paiol.
    for (const [i, [x, y]] of ([[-80, 128], [-70, 138], [-92, 140], [-66, 126], [-160, 172], [-172, 164], [62, 128], [76, 180], [142, 166], [152, 174], [-146, 128], [-240, 176]] as const).entries()) {
      o.sombra(elipse(x, y, 5, 5), 4, 0.3)
      o.bloco(elipse(x, y, 5, 5), 1, 6, FERRO, 380 + i, { camada: 3, bisel: 0.6, contorno: 0.56, pincel: naCupula(x, y, 5, 5, undefined, 0.5, 34) })
    }
    const chapa = mais(m.casco, [0x5c, 0x5e, 0x64], 0.42)
    for (const [i, [x, y, a, b, g]] of ([[-112, -142, 24, 15, 0.4], [92, -146, 20, 14, -0.5], [-262, 138, 18, 13, 1.2], [156, -118, 15, 11, 0.9], [-330, 106, 16, 11, -0.4], [300, 188, 17, 12, 0.5]] as const).entries()) porChapaSolta(o, x, y, [a, b], g, i % 2 === 0 ? pintura(m.casco) : chapa, m.detalhes, 400 + i * 3)
    for (const [i, { em: [x, y], ang, r }] of helices.entries()) {
      const q = o.em(x, y, ang)
      q.sombra(barra(-r * 1.4, 0, 0, 0, r * 0.7), 10, 0.3)
      porMotor(q, 0, 0, r * 1.5, r * 0.36, [2, 12], { casco: chapa, nariz: m.detalhes, latao: m.detalhes }, 430 + i * 60, 'gasta', 4)
      porHeliceTorta(q, 0, 0, r, 13, FERRO, m.detalhes, 446 + i * 60, i % 2 === 0 ? [{ ang: 0.5, dobra: -0.8 }, { ang: 2.1 }, { ang: 3.6, resta: 0.5 }, { ang: 5.1, dobra: 0.7 }] : [{ ang: 0.9, resta: 0.6 }, { ang: 2.5, dobra: 0.8 }, { ang: 4 }, { ang: 5.6, dobra: -0.5 }], 5)
    }
    porTabuas(o, [[-60, -132, 44, 9, 0.3], [30, -138, 36, 8, -0.4], [206, -110, 40, 8, 0.7], [-176, -128, 34, 8, 1.4], [312, -44, 36, 8, 0.5], [-300, 100, 38, 8, -0.2], [338, -34, 28, 7, 1.6]], 2, m.gondola, 700)
    porTabua(o, 330, 20, 62, 10, 0.4, 8, m.gondola, 720, 3)
    porTrapo(o, -196, -168, 18, 0.7, 2, m.balao, 726)
    porTrapo(o, 210, 196, 19, 1.8, 2, m.balao, 729)
    if (forma.escada) porEscadaEnrolada(o, -360, 74, 0.5, 2, 734, 2)
  }
}

export const dirigivelDeGuerraCaido = (forma: FormaDoDirigivel): VersaoDaMaquina => GRANDE.versao(daGuerraCaido(forma), { vapor: { x: -66, y: 2, fumaca: 'escura' } })
