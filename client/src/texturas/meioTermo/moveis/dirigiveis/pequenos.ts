/**
 * OS QUE LEVAM POUCA GENTE (30/12/2026): o dirigível pequeno (2 a 4 pessoas, 7 x 3,5 casas), o balão de cesto (5 x 5) e o planador a vapor de
 * um lugar (4 x 5). A frente é a direita.
 *
 * O balão do pequeno é riscado ao comprido, em gomos de duas cores; o do balão de cesto, em gaiola, com a coroa no alto e o cesto de vime
 * aparecendo do lado de trás. O planador é uma asa de pano com varas de latão, e o banco fica à mostra.
 */
import type { FormaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import { discosDaImagem } from '../../../../lib/mobilia/pintura'
import { naRepeticao, tinta, type Pincel } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import { cadeia, caixa, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, porCanoFino, porRebites, rebitesEmRoda, type Desenho, type Estado, type PecaDaVersao, type VersaoDaMaquina } from '../vapor/apoio'
import {
  beira, comCava, doLombo, ESCURO, flamula, lombo, mais, panoUsado, pintura, porAro, porBraco, porCabo, porChamuscado, porCorpo, porEmblema, porEscadaEnrolada, porFioDaImagem, porFundoDaBandeira, porHelice, porMedalhao, porMotor, porRemendos, porRombo, rgbDe,
  tabuado, tintaUsada,
} from './apoio'

// ---------- o pequeno ----------

const PEQUENO = naMedida(7, 3.5)
const CHARUTO = lombo([[-158, 8], [-138, 30], [-84, 50], [-6, 56], [74, 50], [130, 32], [156, 6]])
const BARCA = lombo([[-120, 14], [-96, 24], [0, 28], [120, 24], [170, 16], [190, 4]])

/** Os gomos ao comprido, em duas cores: o ângulo em volta do corpo diz em qual o ponto está. */
const aoComprido = (raio: (x: number) => number, gomos: number, outra: readonly [number, number, number]): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const q = Math.max(-1, Math.min(1, y / Math.max(3, raio(x))))
  const v = (Math.asin(q) / Math.PI + 0.5) * gomos
  if (Math.floor(v) % 2 === 1) tinta(s, outra)
  const naCostura = Math.min(naRepeticao(v, 1), 1 - naRepeticao(v, 1)) * ((Math.PI * raio(x)) / gomos) * Math.sqrt(1 - q * q)
  s[3] -= 0.22 * dentro(naCostura - 0.5, 1)
}

function doPequeno(estado: Estado, forma: FormaDoDirigivel): { parada: Desenho; motores: readonly { x: number; y: number; r: number }[] } {
  const motores = forma.helices === 1 ? [{ x: -172, y: 0, r: 23 }] : [{ x: 26, y: -72, r: 25 }, { x: 26, y: 72, r: 25 }]
  return {
    motores,
    parada: (o, _a, _b, { m }) => {
      const casco = pintura(m.casco)
      o.sombra(doLombo(BARCA), 12, 0.26)
      o.sombra(doLombo(CHARUTO), 34, 0.16, true)
      o.bloco(doLombo(BARCA), 3, 13, m.gondola, 10, { camada: 1, bisel: 1.4, contorno: 0.5, pincel: tabuado(7, 2) })
      o.bloco(beira(doLombo(BARCA), 1.4, 1), 13, 15, m.detalhes, 12, { camada: 2, bisel: 0.8, contorno: 0.44, metal: 0.3 })
      if (forma.escada) porEscadaEnrolada(o, 176, 0, Math.PI / 2, 13, 14, 2)
      if (forma.helices !== 1) for (const { x, y } of motores) {
        porBraco(o, [x - 22, Math.sign(y) * 30], [x - 22, y], 18, m.detalhes, 20 + y, 2.6, 2)
        porMotor(o, x, y, 62, 14, [16, 26], { casco, nariz: mais(m.balao, [0xff, 0xff, 0xff], 0.1), latao: m.detalhes }, 24 + y, estado, 4)
      }
      // As quatro lemes da popa: dois deitados, que aparecem inteiros, e o de pé, um risco no dorso.
      for (const b of [1, -1]) o.bloco(poligono(comCava([[-84, b * 40, 0], [-128, b * 84, b * -5], [-166, b * 78, 0], [-142, b * 20, 0]])), 28, 31, casco, 40 + b, { camada: 3, bisel: 1.2, contorno: 0.48, pincel: juntos((_x, y, s) => { s[3] -= 0.14 * dentro(Math.abs(naRepeticao(y, 14) - 7) - 0.5, 0.9) }, tintaUsada(estado, 41)) })
      porCorpo(o, CHARUTO, [22, 52], m.balao, 50, { camada: 5, forca: 0.6, reflexo: 24, pincel: juntos(aoComprido((x) => CHARUTO.raio(x), forma.gomos * 2 - 1, casco), panoUsado(estado, 51)) })
      for (const [i, x] of [-112, -40, 104].entries()) porAro(o, CHARUTO, x, 5, 52, m.detalhes, 54 + i, 5)
      porAro(o, CHARUTO, 148, 14, 52, m.detalhes, 58, 5)
      o.bloco(cadeia([[-154, 0], [-96, 0]], 2), 53, 60, casco, 60, { camada: 5, bisel: 1, contorno: 0.5 })
      porMedalhao(o, forma.emblema, 62, 0, 19, 53, casco, m.detalhes, 64)
      porFundoDaBandeira(o, forma.emblema, discosDaImagem('dirigivelPequeno')[1], 65, m.casco)
      if (estado === 'gasta') porRemendos(o, [[-76, 20, 13, 9, 0.18], [6, -20, 12, 9, -0.2], [84, 24, 10, 7, 0.24]], 52.6, 70)
      if (estado !== 'quebrada') return
      porRombo(o, [[-26, 12], [-10, 8], [4, 18], [-4, 32], [-14, 26], [-26, 30]], 53, 70, m.detalhes)
      porChamuscado(o, -70, -28, 30, 18, 53, 74)
    },
  }
}

export function dirigivelPequeno(estado: Estado, forma: FormaDoDirigivel): VersaoDaMaquina {
  const { parada, motores } = doPequeno(estado, forma)
  const daPopa = forma.helices === 1
  return PEQUENO.versao(parada, {
    pecas: [flamula(PEQUENO, 150, 0, 34, 66, forma.emblema), ...motores.map(({ x, y, r }, i): PecaDaVersao => ({
      desenhar: (o, _a, _b, { m }) => porHelice(o, x, y, r, 30, mais(m.casco, ESCURO, 0.4), 90 + i * 20, { pas: daPopa ? 6 : 4, cubo: m.detalhes, ...(estado === 'quebrada' && i === 0 ? { faltam: [2] } : {}) }),
      animacao: PEQUENO.gira(x, y, 1.1),
      sentido: i === 0 ? -1 : 1,
    }))],
    vapor: estado === 'quebrada' ? { x: -70, y: -28, fumaca: true } : { x: daPopa ? -128 : -36, y: daPopa ? 0 : 72 },
  })
}

// ---------- o balão de cesto ----------

const DE_CESTO = naMedida(5, 5)
const [CX, R] = [12, 122]

/** Os gomos em volta do alto, cheios no meio e fundos na costura. */
const emRoda = (gomos: number, outra: readonly [number, number, number]): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const v = ((Math.atan2(y, x - CX) + Math.PI) / (2 * Math.PI)) * gomos
  const t = naRepeticao(v, 1)
  const d = Math.hypot(x - CX, y)
  if (Math.floor(v) % 2 === 1) tinta(s, outra)
  const naCostura = Math.min(t, 1 - t) * ((2 * Math.PI * d) / gomos)
  s[3] += 0.09 * Math.sin(t * Math.PI) * Math.min(1, d / 60) - 0.05
  s[3] -= 0.26 * dentro(naCostura - 0.6, 1.1)
  s[3] -= 0.07 * dentro(Math.abs(naRepeticao(d, 30) - 15) - 0.5, 1)
}

export const balaoDeCesto = (estado: Estado, forma: FormaDoDirigivel): VersaoDaMaquina => DE_CESTO.versao((o, _a, _b, { m }) => {
  const outra = pintura(m.casco)
  // O cesto de vime fica por baixo e aparece atrás, com os sacos de areia pendurados na borda.
  o.sombra(caixa(-136, -24, -90, 24, 6), 14, 0.26)
  o.bloco(caixa(-137, -25, -86, 25, 7), 2, 18, m.gondola, 4, {
    camada: 1, bisel: 1.6, contorno: 0.5,
    pincel: (x, y, s) => { s[3] += 0.13 * Math.sign(Math.sin(x * 0.9) * Math.sin(y * 0.9)) * Math.min(1, Math.abs(Math.sin(x * 0.9) * Math.sin(y * 0.9)) * 3) },
  })
  o.bloco(beira(caixa(-137, -25, -86, 25, 7), 2.4, 2), 18, 21, mais(m.gondola, ESCURO, 0.2), 6, { camada: 2, bisel: 1.2, contorno: 0.48 })
  for (const [i, [x, y]] of ([[-126, 31], [-108, 31], [-126, -31], [-108, -31]] as const).entries()) o.bloco(elipse(x, y, 6, 7), 4, 12, [0xa8, 0x94, 0x70], 8 + i, { camada: 1, bisel: 2, contorno: 0.48 })
  for (const y of [-22, 22]) for (const [i, para] of [-2.6, 2.6].entries()) porCabo(o, [-132, y], [-84, y * para], 22, 14 + y + i, 2, 0.9)
  if (forma.escada) porEscadaEnrolada(o, -112, 0, Math.PI / 2, 21, 18, 3)
  for (const [i, t] of [0.72, 0.84, 0.93, 0.98].entries()) o.chapa(elipse(CX, 0, R * t, R * t), 26 + i * 7, mais(m.balao, ESCURO, 0.36 - i * 0.06), 20 + i, { camada: 4, contorno: 0.24, bisel: 0 })
  o.chapa(elipse(CX, 0, R, R), 56, m.balao, 26, { camada: 4, bisel: 1, contorno: 0.48, pincel: juntos(emRoda(forma.gomos, outra), naCupula(CX, 0, R, R, undefined, 0.4, 30), panoUsado(estado, 27)) })
  // A faixa e a coroa do alto, com a tampa por onde o ar sai.
  const q = o.em(CX, 0)
  q.chapa(beira(elipse(0, 0, R * 0.62, R * 0.62), 3.4), 57, m.detalhes, 30, { camada: 5, bisel: 0.8, contorno: 0.4, metal: 0.26 })
  if (forma.emblema === 'sem') {
    q.bloco(elipse(0, 0, 13, 13), 58, 60, outra, 32, { camada: 5, bisel: 1.4, contorno: 0.48, pincel: naCupula(0, 0, 13, 13) })
    porRebites(q, rebitesEmRoda(0, 0, 10, 10, 1), 60, m.detalhes, 33, 5)
  } else porMedalhao(o, forma.emblema, CX, 0, 30, 58, outra, m.detalhes, 34)
  porFundoDaBandeira(o, forma.emblema, discosDaImagem('balaoDeCesto')[1], 65, m.casco)
  if (estado !== 'nova') porRemendos(o, [[-40, -58, 17, 13, 0.5], ...(estado === 'gasta' ? [[52, 62, 15, 12, -0.4], [74, -50, 13, 11, 0.2]] as const : [])], 58, 44)
  if (estado !== 'quebrada') return
  porRombo(o, [[58, 40], [76, 34], [90, 52], [80, 70], [70, 60], [58, 66]], 58, 40, m.gondola)
}, { pecas: [flamula(DE_CESTO, 128, 0, 36, 66, forma.emblema)] })

// ---------- o planador a vapor ----------

const PLANADOR = naMedida(4, 5)
const FUSO = lombo([[-88, 4], [-60, 9], [-20, 15], [30, 16], [66, 11], [84, 6]])

export function planadorAVapor(estado: Estado, forma: FormaDoDirigivel): VersaoDaMaquina {
  const helices = forma.helices === 1 ? [{ x: 88, y: 0, r: 22 }] : [{ x: 52, y: -66, r: 25 }, { x: 52, y: 66, r: 25 }]
  return PLANADOR.versao((o, _a, _b, { m }) => {
    const [pano, casco] = [m.balao, pintura(m.casco)]
    for (const b of [1, -1] as const) {
      const n = 10 + b * 4
      const cantos: Ponto[] = comCava([[40, b * 8, 0], [22, b * 136, b * -9], [-6, b * 132, b * 6], [-34, b * 92, b * 8], [-46, b * 48, b * 8], [-40, b * 8, 0]])
      const asa = estado === 'quebrada' && b === -1 ? menos(poligono(cantos), poligono([[-50, -96], [-14, -84], [-20, -66], [-52, -60]])) : poligono(cantos)
      o.sombra(asa, 14, 0.2, true)
      // As duas pontas da asa na cor do casco, e as nervuras saindo do ombro.
      o.chapa(asa, 14, pano, n, { camada: 2, bisel: 1, contorno: 0.48, pincel: juntos((x, y, s) => {
        if (Math.abs(y) > 104) tinta(s, casco)
        const naNervura = Math.min(...[[-6, 132], [-34, 92], [-46, 48]].map(([px, py]) => { const [dx, dy] = [px - 36, py - 14]; return Math.abs((x - 36) * dy - (Math.abs(y) - 14) * dx) / Math.hypot(dx, dy) }))
        s[3] += 0.1 * Math.min(1, naNervura / 12) - 0.06
      }, panoUsado(estado, n)) })
      const varas = [[22, 136], [-6, 132], [-34, 92], [-46, 48]] as const
      varas.forEach(([x, y], i) => o.bloco(cadeia([[36, b * 12], [x, b * y]], i === 0 ? 2.4 : 1.5), 14.4, 16.4, m.detalhes, n + 2 + i, { camada: 2, bisel: 0.8, contorno: 0.46, metal: 0.3 }))
      o.bloco(poligono(comCava([[-54, b * 6, 0], [-76, b * 40, 0], [-98, b * 38, b * 4], [-86, b * 4, 0]])), 14, 16, casco, n + 8, { camada: 2, bisel: 1, contorno: 0.48 })
      if (estado === 'gasta') porRemendos(o, [b === 1 ? [-18, 104, 10, 7, 0.3] : [-4, -42, 10, 8, -0.2]], 14.2, n + 12, 2)
      const tintaDaAsa = mais(m.casco, ESCURO, 0.2)
      porEmblema(o, forma.emblema, 2, b * 74, 17, Math.PI / 2, 15, tintaDaAsa, n + 9, 3, 0.86)
      if (forma.emblema === 'imagem') porFioDaImagem(o, discosDaImagem('planadorAVapor')[b === 1 ? 0 : 1], 15, tintaDaAsa, n + 9, 3)
    }
    if (forma.helices !== 1) for (const { x, y } of helices) porMotor(o, x, y, 48, 10, [14, 22], { casco, nariz: rgbDe(m.detalhes), latao: m.detalhes }, 60 + y, estado, 3)
    o.sombra(doLombo(FUSO), 12, 0.24)
    porCorpo(o, FUSO, [8, 22], casco, 30, { camada: 4, forca: 0.54, pincel: tintaUsada(estado, 31) })
    // A caldeira atrás do banco, com o cano da chaminé; o banco de couro e o guidão na frente.
    o.bloco(elipse(-26, 0, 13, 13), 22, 32, m.detalhes, 34, { camada: 5, bisel: 1.6, contorno: 0.5, metal: 0.3, pincel: naCupula(-26, 0, 13, 13) })
    porRebites(o.em(-26, 0), rebitesEmRoda(0, 0, 10, 12, 1), 32, m.detalhes, 36, 5)
    porCanoFino(o, [[-26, 0], [-54, 0]], 3, 30, m.detalhes, 38, { camada: 5 })
    o.chapa(caixa(-6, -9, 24, 9, 7), 22.4, ESCURO, 42, { camada: 5, contorno: 0.5 })
    o.bloco(caixa(-4, -7, 12, 7, 5), 22, 25, m.gondola, 43, { camada: 5, bisel: 2, contorno: 0.48 })
    o.bloco(uniao(cadeia([[24, -9], [24, 9]], 1.7), cadeia([[24, 0], [34, 0]], 1.5)), 26, 28, m.detalhes, 45, { camada: 6, contorno: 0.46, metal: 0.3 })
    if (estado === 'quebrada') porChamuscado(o, -30, 0, 22, 16, 33, 50)
  }, {
    pecas: helices.map(({ x, y, r }, i) => ({
      desenhar: (o, _a, _b, { m }) => porHelice(o, x, y, r, 24, mais(m.gondola, ESCURO, 0.12), 80 + i * 20, { pas: 3, cubo: m.detalhes, ...(estado === 'quebrada' && i === 0 ? { faltam: [1] } : {}) }),
      animacao: PLANADOR.gira(x, y, 0.8),
      sentido: i === 0 ? 1 : -1,
    })),
    vapor: { x: -54, y: 0, ...(estado === 'quebrada' ? { fumaca: true as const } : {}) },
  })
}
