/**
 * O DIRIGÍVEL DE GOMOS CAÍDO (30/12/2026): desceu de barriga da esquerda para a direita, abriu ao meio e as duas metades pararam desalinhadas. A
 * proa ficou enterrada no monte de terra que ela mesma empurrou; no meio a armação do balão está nua, e o pano escorreu para um lado. As medidas
 * são as de `./deGomos.ts`: cada metade é o desenho de lá, partido.
 */
import type { FormaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import type { Obra } from '../apoioDaLoja'
import type { ContextoDoMovel, MateriaisDoMovel } from '../contexto'
import { cadeia, dentroDe, elipse, menos, poligono, type Ponto } from '../formas'
import { juntos, naMedida, porRachadura, porSombraEmCima, type Desenho, type VersaoDaMaquina } from '../vapor/apoio'
import {
  beira, CLARO, doLombo, entreAros, ESCURO, lombo, mais, noLombo, panoUsado, PEDRA_CLARA, pintura, porArabesco, porAro, porEmblema, porFioDaImagem, porMedalhao, porMotor, tabuado, tintaUsada,
} from './apoio'
import {
  arrombado, dobrado, lomboPartido, macio, madeiraRachada, pedaco, porCacos, porCorda, porCostela, porDentada, porFuligem, porHeliceTorta, porMiolo, porMonte, porPano, porTabua, porTabuas, porTerra, porTorroes, porTrapo, porVara, queimadoNaBeira,
} from './destrocosApoio'

const DE_GOMOS = naMedida(14, 7)
const GONDOLA = lombo([[-389, 12], [-376, 34], [-330, 48], [-240, 58], [-60, 66], [140, 62], [236, 40], [270, 14]])
const CASCO = lombo([[-288, 7], [-262, 36], [-214, 66], [-140, 88], [-30, 97], [100, 96], [196, 84], [272, 60], [330, 30], [374, 3]])
const CONVES = lombo([[200, 72], [272, 50], [324, 24], [356, 4]])
const CAUDA = lombo([[-280, 8], [-240, 36], [-190, 58], [-134, 70]])
const [POPA, PROA] = [-134, 194]
const BALAO = lombo([[POPA, 70], [-90, 78], [0, 83], [90, 79], [150, 67], [PROA, 48]])

interface MotorCaido {
  readonly em: Ponto
  readonly ang: number
  readonly comprimento: number
  readonly meia: number
  readonly raio: number
}
/** Onde cada motor parou; o 1º é o que foi mais longe. */
const MOTORES: Readonly<Record<number, readonly MotorCaido[]>> = {
  2: [{ em: [-196, 150], ang: 0.42, comprimento: 172, meia: 36, raio: 54 }, { em: [66, -132], ang: 0.24, comprimento: 166, meia: 34, raio: 54 }],
  4: [{ em: [-236, 158], ang: 0.5, comprimento: 116, meia: 28, raio: 44 }, { em: [92, -132], ang: -0.24, comprimento: 116, meia: 28, raio: 44 }, { em: [-64, -152], ang: 0.16, comprimento: 116, meia: 28, raio: 44 }, { em: [196, 158], ang: 2.7, comprimento: 116, meia: 28, raio: 44 }],
  6: [
    { em: [-250, 160], ang: 0.5, comprimento: 86, meia: 23, raio: 37 }, { em: [122, -130], ang: -0.24, comprimento: 86, meia: 23, raio: 37 }, { em: [0, -150], ang: 0.14, comprimento: 86, meia: 23, raio: 37 },
    { em: [204, 160], ang: 2.7, comprimento: 86, meia: 23, raio: 37 }, { em: [-118, -166], ang: -0.4, comprimento: 86, meia: 23, raio: 37 }, { em: [-336, 128], ang: 1.1, comprimento: 86, meia: 23, raio: 37 },
  ],
}

/** As duas metades, cada uma no lugar e no giro em que parou. */
const naPopa = (o: Obra): Obra => pedaco(o, [-160, 0], [-170, -22], -0.13)
const naProa = (o: Obra): Obra => pedaco(o, [170, 0], [182, 38], 0.25)

function porChao(o: Obra, motores: readonly MotorCaido[]): void {
  porTerra(o, [[-452, 4], [-404, -26], [-330, -52], [-240, -70], [-120, -112], [20, -96], [150, -70], [290, -34], [392, 30], [408, 98], [340, 138], [210, 150], [80, 172], [-60, 168], [-190, 122], [-320, 62], [-404, 32]], -0.04, 1)
  // O rastro do motor que se soltou, do casco até onde ele parou.
  const [longe] = motores
  porTerra(o, [[-60, 96], [-130, 96], [longe.em[0] - 60, longe.em[1] - 44], [longe.em[0] - 120, longe.em[1] - 26], [longe.em[0] - 96, longe.em[1] + 6], [longe.em[0] + 10, longe.em[1] + 30], [-40, 132]], 2.9, 6)
  porFuligem(o, 10, 10, 150, 104, 8, 0.5)
  porFuligem(o, longe.em[0] - 50, longe.em[1] - 6, 74, 42, 9, 0.44)
  porTorroes(o, [[-404, 62, 7], [-352, 84, 5], [-300, -86, 6], [-236, 100, 5], [-20, 184, 6], [118, 184, 7], [262, 160, 6], [316, -52, 7], [240, -72, 5], [366, -14, 6], [404, 140, 5], [150, -92, 5], [-420, -34, 5]], 12)
}

/** A metade de trás: a gôndola, o casco azul até a quebra e a cauda ainda inteira. */
function porPopa(o: Obra, m: MateriaisDoMovel): void {
  const t = naPopa(o)
  const casco = pintura(m.casco)
  const gondola = lomboPartido(GONDOLA, -389, 0, 'ate', 6, 26, 31)
  t.sombra(gondola.forma, 12, 0.3)
  t.bloco(gondola.forma, 2, 9, m.gondola, 30, { camada: 2, bisel: 1.4, contorno: 0.54, frente: 0.8, pincel: juntos(noLombo(GONDOLA, undefined, 0.4, 8), tabuado(8, 3), madeiraRachada(gondola.corte, 9, 3)) })
  t.chapa(dentroDe(beira(doLombo(GONDOLA), 1.6, 4), poligono([[-400, -80], [-292, -80], [-300, 80], [-400, 80]])), 9.6, m.detalhes, 32, { camada: 2, bisel: 0.8, contorno: 0.42, metal: 0.3 })
  // A cabine da popa: o aro ficou, o vidro foi embora.
  t.bloco(elipse(-352, 0, 28, 33), 9, 13, m.detalhes, 34, { camada: 2, bisel: 1.4, contorno: 0.5, metal: 0.3 })
  t.chapa(elipse(-352, 0, 24, 29), 13.2, [0x4a, 0x46, 0x46], 35, { camada: 2, contorno: 0.6 })
  t.chapa(dentroDe(elipse(-352, 0, 24, 29), poligono([[-380, -34], [-352, -34], [-360, -16], [-344, -8], [-362, 2], [-356, 14], [-380, 16]])), 13.6, [0x9c, 0xb8, 0xc0], 36, { camada: 2, bisel: 0.8, contorno: 0.5, pincel: (x, y, s) => { s[3] += 0.16 * Math.sin((x + y) * 0.3) } })
  for (const [i, [a, b]] of ([[[-374, 0], [-346, 2]], [[-352, -28], [-352, -6]], [[-340, 26], [-348, 12]]] as const).entries()) t.chapa(cadeia([a, b], 1.3), 14, m.detalhes, 37 + i, { camada: 2, contorno: 0.4 })
  // O casco, com a boca aberta mostrando as cavernas.
  const inteiro = lomboPartido(CASCO, -288, -22, 'ate', 8, 34, 51)
  porSombraEmCima(t.em(7, 9), inteiro.forma, 10, 49, 3, 0.36)
  t.chapa(lomboPartido(CASCO, -286, -30, 'ate', 8, 34, 51).forma, 12, mais(casco, ESCURO, 0.4), 50, { camada: 3, contorno: 0.4 })
  t.chapa(inteiro.forma, 19, casco, 51, { camada: 3, bisel: 1.6, contorno: 0.54, pincel: juntos(noLombo(CASCO, undefined, 0.5, 26), tintaUsada('gasta', 50), queimadoNaBeira(inteiro.corte, 46, 1, 5)) })
  const friso = dentroDe(beira(doLombo(CASCO), 2.4, 3), poligono([[-300, -120], [-60, -120], [-96, 0], [-52, 120], [-300, 120]]))
  t.chapa(friso, 20, m.detalhes, 53, { camada: 3, bisel: 1, contorno: 0.46, metal: 0.3 })
  // A cauda, amassada, com o arabesco e um rombo.
  const cauda = menos(doLombo(CAUDA), poligono(macio([[-196, 18], [-176, 8], [-158, 22], [-150, 44], [-170, 52], [-190, 40]], 3)))
  t.chapa(doLombo(CAUDA), 20, [0x3e, 0x36, 0x34], 69, { camada: 4, contorno: 0.5 })
  porSombraEmCima(t.em(6, 8), doLombo(CAUDA), 20.4, 68, 4, 0.3)
  t.chapa(cauda, 28, casco, 70, { camada: 4, bisel: 1.4, contorno: 0.54, pincel: juntos(noLombo(CAUDA, undefined, 0.56, 34), dobrado([{ por: [[-236, -20], [-200, -6], [-168, -30]], r: 9, forca: 0.3 }, { por: [[-150, -50], [-164, -20], [-150, 6]], r: 11, forca: 0.34 }], 0.05, 7), tintaUsada('gasta', 71), queimadoNaBeira(cauda, 9, 0.7, 6)) })
  porArabesco(t, -230, 22, 66, 22, 28.6, m.detalhes, 73, 4)
}

/** A metade da frente: o convés, o que restou do balão com o medalhão, e a proa enterrada. */
function porProa(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const p = naProa(o)
  const casco = pintura(m.casco)
  for (const b of [1, -1] as const) {
    p.bloco(poligono(([[236, 66], [214, 98], [178, 118], ...(b === 1 ? [[186, 100]] as const : [[138, 128], [150, 112], [134, 110]] as const), [152, 98], [140, 92], [170, 82], [196, 60]] as const).map(([x, y]): Ponto => [x, b * y])), 3, 7, PEDRA_CLARA, 20 + b, {
      camada: 2, bisel: 1.6, contorno: 0.5, pincel: (x, y, s) => { s[3] += 0.1 * Math.sin((x * 0.5 + b * y) * 0.42) },
    })
  }
  const inteiro = lomboPartido(CASCO, 58, 374, 'de', 8, 34, 82)
  p.sombra(inteiro.forma, 14, 0.3)
  p.chapa(lomboPartido(CASCO, 66, 372, 'de', 8, 34, 82).forma, 6, mais(casco, ESCURO, 0.42), 79, { camada: 3, contorno: 0.4 })
  p.chapa(inteiro.forma, 16, casco, 80, { camada: 3, bisel: 1.6, contorno: 0.54, pincel: juntos(noLombo(CASCO, undefined, 0.48, 24), tintaUsada('gasta', 84), queimadoNaBeira(inteiro.corte, 46, 1, 8)) })
  p.chapa(dentroDe(beira(doLombo(CASCO), 2.4, 3), poligono([[104, -120], [380, -120], [380, 120], [120, 120], [140, 0]])), 17, m.detalhes, 83, { camada: 3, bisel: 1, contorno: 0.46, metal: 0.3 })
  // O convés arrombado: o buraco mostra o porão e as vigas.
  const furo = poligono(arrombado([224, -38, 318, 18], 7, 87))
  const conves = menos(doLombo(CONVES), furo)
  porMiolo(p, furo, 17.4, [[[256, -44], [256, 34]], [[288, -44], [288, 34]]], mais(m.gondola, ESCURO, 0.2), 86, 3)
  p.chapa(conves, 18, m.gondola, 90, { camada: 3, bisel: 1.6, contorno: 0.54, pincel: juntos(tabuado(7, 8), madeiraRachada({ b: furo.b, d: (x, y) => -furo.d(x, y) }, 3.4, 9)) })
  p.bloco(dentroDe(beira(doLombo(CONVES), 1.6, 1), menos(poligono([[196, -90], [400, -90], [400, 90], [196, 90]]), poligono([[250, 20], [320, 14], [316, 90], [256, 90]]))), 19, 21, m.detalhes, 91, { camada: 3, bisel: 0.9, contorno: 0.46, metal: 0.36 })
  porVara(p, [[262, 60], [286, 58], [304, 70], [324, 66]], 1.8, 20, m.detalhes, 92, 4)
  // O balão da proa: murchou por cima do casco, e o medalhão rachou.
  const passo = (PROA - POPA) / forma.gomos
  const pano = lomboPartido(BALAO, 78, PROA, 'de', 7, 26, 121, -3)
  porSombraEmCima(p.em(7, 9), pano.forma, 18, 119, 4, 0.38)
  p.chapa(pano.forma, 21, mais(m.balao, ESCURO, 0.4), 120, { camada: 4, contorno: 0.4 })
  p.chapa(pano.forma, 26, m.balao, 121, {
    camada: 4, bisel: 1.6, contorno: 0.54,
    pincel: juntos(
      noLombo(BALAO, undefined, 0.42, 12), entreAros(POPA, passo), panoUsado('gasta', 81),
      dobrado([
        { por: [[186, -28], [150, -18], [112, -44], [84, -36]], r: 13, forca: 0.42 }, { por: [[184, 22], [150, 34], [120, 22], [84, 44]], r: 14, forca: 0.46 }, { por: [[176, 2], [150, -2], [84, 8]], r: 10, forca: -0.3 },
        { por: [[160, 58], [130, 54], [96, 66]], r: 8, forca: 0.36 }, { por: [[160, -58], [120, -60], [90, -56]], r: 8, forca: 0.34 },
      ], 0.12, 11),
      queimadoNaBeira(pano.corte, 34, 1, 12),
    ),
  })
  for (let i = 1; i < forma.gomos; i += 1) {
    const x = POPA + passo * i
    if (x > 96 && x < PROA - 12 && Math.abs(x - 134) > 26) porAro(p, BALAO, x, 6, 26.6, m.detalhes, 124 + i, 4)
  }
  porAro(p, BALAO, PROA - 6, 11, 26.8, m.detalhes, 139, 4)
  p.chapa(elipse(PROA + 1, 0, 8, 24), 24, ESCURO, 140, { camada: 4, contorno: 0.5 })
  porMedalhao(p, forma.emblema, MEDALHAO.x, 0, MEDALHAO.r, 28, mais(casco, ESCURO, 0.12), m.detalhes, 142, 5)
  if (forma.emblema !== 'sem' && forma.emblema !== 'imagem') {
    porRachadura(p, [[112, -26], [126, -10], [120, 0], [138, 12], [142, 28]], 31, 150, { camada: 5, r: 1.3 })
    porRachadura(p, [[120, 0], [108, 8], [104, 18]], 31, 152, { camada: 5, r: 0.9 })
  }
}
const MEDALHAO = { x: 134, r: 28 } as const

/** O meio: a armação nua presa na popa e o pano que escorreu para baixo dela. */
function porMeio(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const t = naPopa(o)
  const latao = m.detalhes
  // O que restou do fundo do balão, escuro e rasgado, por dentro da armação.
  const fundo = lomboPartido(BALAO, POPA, 26, 'ate', 6, 30, 201, -4)
  porMiolo(t, fundo.forma, 21, [[[-134, -30], [-60, -34], [30, -26]], [[-134, 26], [-50, 30], [20, 34]]], mais(latao, ESCURO, 0.3), 200, 4)
  // O pano: sai da crista, dobra na beira do casco e se espalha no chão.
  const cor = m.balao
  porPano(o, macio([[-134, -8], [-96, 14], [-52, 6], [-6, 22], [44, 18], [76, 46], [84, 92], [112, 128], [88, 166], [42, 160], [10, 190], [-34, 172], [-72, 192], [-112, 168], [-124, 126], [-154, 108], [-160, 60], [-150, 22]]), 27, cor, 210, {
    camada: 5, alto: 8, amassado: 0.12,
    antes: panoUsado('gasta', 213),
    dobras: [
      { por: [[-134, 6], [-140, 60], [-118, 110], [-116, 164]], r: 13, forca: 0.44 }, { por: [[-104, 18], [-102, 70], [-84, 120], [-78, 184]], r: 14, forca: 0.5 }, { por: [[-64, 12], [-62, 70], [-46, 120], [-40, 168]], r: 13, forca: 0.46 },
      { por: [[-22, 20], [-14, 80], [-6, 130], [6, 184]], r: 14, forca: 0.5 }, { por: [[20, 24], [26, 74], [40, 112], [50, 156]], r: 13, forca: 0.44 }, { por: [[54, 32], [60, 80], [80, 116], [94, 160]], r: 12, forca: 0.46 },
      { por: [[-120, 80], [-60, 96], [0, 92], [70, 104]], r: 12, forca: 0.24 }, { por: [[-84, 40], [-84, 96], [-62, 150]], r: 7, forca: -0.34 }, { por: [[4, 40], [12, 100], [28, 150]], r: 7, forca: -0.34 },
    ],
    costuras: [[[-116, 6], [-122, 60], [-100, 116], [-98, 180]], [[-74, 8], [-80, 64], [-62, 124], [-56, 186]], [[-30, 14], [-34, 70], [-24, 124], [-14, 184]], [[14, 20], [8, 76], [20, 120], [30, 172]], [[60, 28], [44, 72], [62, 116], [72, 168]]],
    daCostura: latao,
    buracos: [[[-66, 58], [-52, 50], [-40, 66], [-30, 62], [-36, 88], [-48, 84], [-54, 102], [-66, 88], [-62, 74]], [[30, 118], [44, 112], [50, 126], [44, 142], [34, 136]]],
  })
  const passo = (PROA - POPA) / forma.gomos
  // As costelas que ainda estão de pé, uma por gomo, cada vez mais tombadas para o lado da quebra.
  for (let i = 0, x = POPA + 6; x < 40; i += 1, x = POPA + 6 + passo * i) {
    const perto = (x - POPA) / (40 - POPA)
    porCostela(t, x, BALAO.raio(x) - 1, 26, latao, 230 + i * 4, { tomba: 6 + 26 * perto, ate: perto > 0.7 ? 0.24 : perto > 0.45 ? 0.72 : 1, alto: 16 - 5 * perto, camada: 6 })
  }
  // As varas ao comprido, partidas e abertas em leque sobre o vão.
  porVara(t, [[-128, -2], [-70, 0], [-14, -4], [36, -22]], 3.2, 44, mais(m.gondola, ESCURO, 0.3), 270, 6)
  porVara(t, [[-126, -48], [-60, -56], [0, -54], [52, -74]], 2.2, 38, latao, 274, 6)
  porVara(t, [[-126, 46], [-70, 52], [-30, 44], [2, 60]], 2.2, 38, latao, 277, 6)
}

/** A vela grande: a verga em dois pedaços e o pano em farrapos, com o emblema rasgado. */
function porVelas(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const pano = mais(m.balao, [0xd8, 0xc0, 0x86], 0.3)
  const verga = mais(m.gondola, ESCURO, 0.1)
  const tinta = mais(m.casco, ESCURO, 0.2)
  const farrapo: readonly Ponto[] = [
    [-392, -176], [-330, -160], [-262, -122], [-232, -92], [-214, -58], [-226, -66], [-236, -40], [-246, -72], [-258, -60], [-262, -84], [-274, -44], [-288, -70], [-296, -92], [-306, -58], [-318, -84], [-330, -46], [-342, -92], [-352, -78], [-358, -112], [-368, -106], [-374, -142],
  ]
  porPano(o, farrapo, 31, pano, 300, {
    camada: 6, alto: 7, amassado: 0.1, bisel: 1.2,
    antes: panoUsado('gasta', 301),
    dobras: [{ por: [[-376, -164], [-356, -120], [-344, -84]], r: 11, forca: 0.36 }, { por: [[-330, -150], [-322, -104], [-326, -56]], r: 12, forca: 0.42 }, { por: [[-290, -132], [-284, -90], [-274, -50]], r: 11, forca: 0.4 }, { por: [[-250, -108], [-244, -76], [-236, -46]], r: 9, forca: 0.4 }],
    buracos: [[[-352, -138], [-340, -144], [-334, -128], [-344, -118], [-350, -124]]],
  })
  porEmblema(o, forma.emblema, -302, -110, 27, Math.PI / 2 - 0.3, 33, tinta, 312, 7, 0.8)
  if (forma.emblema === 'imagem') porFioDaImagem(o, { x: -302, y: -112, raio: 24, giro: 0 }, 33, tinta, 312, 7)
  porVara(o, [[-396, -180], [-330, -164], [-262, -126], [-238, -104]], 3, 35, verga, 316, 7)
  porVara(o, [[-222, -62], [-160, -46], [-104, -22]], 3, 45, verga, 320, 7)
  porTabua(o, -230, -84, 20, 5, 0.9, 46, verga, 324, 7)
  // A vela pequena, arrancada, ficou no chão do outro lado.
  porPano(o, [[-392, 92], [-346, 62], [-300, 74], [-286, 104], [-304, 98], [-300, 124], [-322, 108], [-330, 136], [-346, 112], [-362, 128], [-366, 104], [-386, 112]], 3, pano, 330, {
    camada: 2, alto: 3, dobras: [{ por: [[-384, 96], [-340, 82], [-300, 88]], r: 9, forca: 0.42 }, { por: [[-360, 118], [-336, 104], [-306, 110]], r: 7, forca: 0.36 }], antes: panoUsado('gasta', 331),
  })
  porVara(o, [[-398, 90], [-350, 58], [-304, 66]], 2.6, 5, verga, 340, 3)
}

function porMotores(o: Obra, motores: readonly MotorCaido[], m: MateriaisDoMovel): void {
  const [latao, daPa] = [m.detalhes, mais(m.casco, ESCURO, 0.42)]
  for (const [i, { em: [x, y], ang, comprimento, meia, raio }] of motores.entries()) {
    const n = 400 + i * 60
    const q = o.em(x, y, ang)
    q.sombra(elipse(-comprimento / 2, 0, comprimento / 2, meia), 14, 0.3)
    porMotor(q, 0, 0, comprimento, meia, [3, 17], { casco: mais(m.casco, ESCURO, 0.1), nariz: mais(m.balao, CLARO, 0.1), latao }, n, 'gasta', 4)
    // O rasgo na chapa, com as engrenagens de dentro à mostra.
    const rasgo: readonly Ponto[] = [[-comprimento * 0.74, -meia * 0.5], [-comprimento * 0.58, -meia * 0.7], [-comprimento * 0.46, -meia * 0.2], [-comprimento * 0.5, meia * 0.3], [-comprimento * 0.64, meia * 0.5], [-comprimento * 0.7, meia * 0.1]]
    const boca = poligono(rasgo)
    q.chapa({ b: [boca.b[0] - 6, boca.b[1] - 6, boca.b[2] + 6, boca.b[3] + 6], d: (px, py) => boca.d(px, py) - 5 }, 18.2, [0x5e, 0x4e, 0x46], n + 20, { camada: 5, alfa: 0.8, contorno: 0.2, suave: 3, bisel: 0 })
    q.chapa(boca, 18.6, [0x38, 0x32, 0x32], n + 21, { camada: 5, contorno: 0.62, bisel: 0 })
    porDentada(q, -comprimento * 0.62, -meia * 0.12, meia * 0.324, 19, latao, n + 22, 5)
    porDentada(q, -comprimento * 0.52, meia * 0.14, meia * 0.231, 19.4, mais(latao, ESCURO, 0.2), n + 24, 5)
    porHeliceTorta(q, 2, 0, raio, 18, daPa, latao, n + 30, i === 0
      ? [{ ang: 0.5, dobra: 0.7 }, { ang: 1.7, resta: 0.5 }, { ang: 3, dobra: -0.6 }, { ang: 4.2 }, { ang: 5.5, resta: 0.7 }]
      : [{ ang: 0.2 }, { ang: 1.4, dobra: 0.9 }, { ang: 2.8, resta: 0.4 }, { ang: 3.9, dobra: 0.5 }, { ang: 5.2, dobra: -0.8 }])
  }
}

function porEmVolta(o: Obra, forma: FormaDoDirigivel, m: MateriaisDoMovel): void {
  const [madeira, latao] = [m.gondola, m.detalhes]
  porMonte(o, [[352, 16], [374, 6], [402, 34], [418, 74], [412, 116], [384, 146], [346, 158], [330, 146], [358, 124], [372, 98], [370, 66]], 18, 500)
  porTabuas(o, [[60, -92, 46, 8, 0.5], [96, -112, 34, 7, -0.6], [16, -108, 40, 8, 1.3], [128, 150, 44, 8, -0.3], [170, 172, 30, 7, 0.8], [-206, 74, 34, 7, 0.2], [262, -70, 38, 8, -0.4], [232, 144, 26, 6, 1.9], [-60, -128, 28, 6, 2.5]], 2, madeira, 520)
  // O vão entre as metades: a quilha partida e as vigas que saltaram.
  porTabuas(o, [[34, -30, 74, 12, 0.3], [52, -4, 62, 10, 0.9], [24, -58, 56, 9, -0.2], [70, -46, 46, 9, 1.2]], 5, madeira, 540)
  for (const [i, [x, y, raio]] of ([[204, -76, 11], [226, -58, 6.4], [-236, 34, 7.65], [142, 178, 10], [282, -72, 5.95]] as const).entries()) {
    o.sombra(elipse(x, y, raio, raio), 3, 0.24)
    porDentada(o, x, y, raio, 1, i % 2 === 0 ? latao : mais(latao, ESCURO, 0.3), 560 + i * 4)
  }
  porCacos(o, [[-404, -46, 7], [-388, -62, 5], [-412, -20, 5], [-416, 6, 6], [-396, 28, 4], [-372, 52, 6], [-420, -66, 4]], 580)
  porTrapo(o, 176, -100, 22, 0.4, 2, m.balao, 590)
  porTrapo(o, -8, -152, 16, 1.2, 2, m.balao, 594)
  porTrapo(o, 312, 170, 18, 2.2, 2, m.balao, 597)
  // O cabo frouxo que ainda liga as duas metades.
  porCorda(o, [[-40, -88], [10, -100], [40, -70], [88, -78], [130, -58]], 24, 602, 6)
  // A escada de corda, desenrolada e jogada no chão.
  if (!forma.escada) return
  porCorda(o, [[-236, 60], [-262, 84], [-250, 112], [-272, 132]], 3, 610, 3, 1.2)
  porCorda(o, [[-222, 66], [-248, 90], [-236, 116], [-258, 140]], 3, 612, 3, 1.2)
  for (const [i, [x, y]] of ([[-240, 72], [-252, 88], [-244, 106], [-250, 122]] as const).entries()) o.bloco(cadeia([[x - 7, y - 4], [x + 8, y + 4]], 1.8), 3, 4.6, [0x9c, 0x7c, 0x54], 614 + i, { camada: 3, bisel: 0.8, contorno: 0.46 })
}

const caido = (forma: FormaDoDirigivel): Desenho => (o, _a, _b, { m }: ContextoDoMovel) => {
  const motores = MOTORES[forma.helices] ?? MOTORES[2]
  porChao(o, motores)
  porEmVolta(o, forma, m)
  porPopa(o, m)
  porProa(o, forma, m)
  porMeio(o, forma, m)
  porMotores(o, motores, m)
  porVelas(o, forma, m)
}

export const dirigivelDeGomosCaido = (forma: FormaDoDirigivel): VersaoDaMaquina => DE_GOMOS.versao(caido(forma), { vapor: { x: 20, y: -20, fumaca: 'escura' } })
