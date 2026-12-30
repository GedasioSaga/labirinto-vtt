/**
 * OS PEQUENOS CAÍDOS (30/12/2026). O DIRIGÍVEL PEQUENO entrou de bico: a frente amassou em sanfona, o balão rasgou no lombo e a barca se soltou. O
 * BALÃO DE CESTO desceu devagar e murchou: o pano virou uma flor de dobras no chão, com o cesto deitado e as cordas frouxas. O PLANADOR rodou: uma
 * asa quebrou e ficou para trás, a outra só tem as varas. As medidas são as de `./pequenos.ts`.
 */
import type { FormaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import { naRepeticao, tinta, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import type { ContextoDoMovel, MateriaisDoMovel } from '../contexto'
import { cadeia, caixa, dentroDe, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, porCanoFino, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, type Desenho, type VersaoDaMaquina } from '../vapor/apoio'
import { beira, comCava, doLombo, ESCURO, lombo, mais, noLombo, panoUsado, pintura, porAro, porBraco, porEmblema, porEscadaEnrolada, porFioDaImagem, porMedalhao, porMotor, rgbDe, tabuado, tintaUsada, type Cor } from './apoio'
import {
  dobrado, lascado, lomboPartido, macio, madeiraRachada, pedaco, porCacos, porCorda, porCostela, porDentada, porFuligem, porHeliceTorta, porMiolo, porMonte, porPano, porTabua, porTabuas, porTerra, porTorroes, porTrapo, porVara, queimadoNaBeira, type Dobra,
} from './destrocosApoio'

// ---------- o pequeno ----------

const PEQUENO = naMedida(7, 3.5)
const CHARUTO = lombo([[-158, 8], [-138, 30], [-84, 50], [-6, 56], [74, 50], [104, 42], [116, 47], [128, 34], [138, 38], [150, 20]])
const BARCA = lombo([[-120, 14], [-96, 24], [0, 28], [120, 24], [170, 16], [190, 4]])
/** O balão, de bico no chão. */
const noCharuto = (o: Obra): Obra => pedaco(o, [0, 0], [6, -16], 0.2)
const RASGO_NO_LOMBO: readonly Ponto[] = [[-92, -8], [-70, -22], [-46, -14], [-24, -30], [2, -20], [26, -26], [44, -8], [30, 6], [10, 4], [-10, 18], [-34, 8], [-58, 14], [-76, 2]]

/** As listras ao comprido, em duas cores, como no balão inteiro. */
const listrado = (gomos: number, outra: readonly [number, number, number]): Pincel => (x, y, s) => {
  const q = Math.max(-1, Math.min(1, (y + 3 * Math.sin(x * 0.05)) / Math.max(3, CHARUTO.raio(x))))
  const v = (Math.asin(q) / Math.PI + 0.5) * gomos
  if (Math.floor(v) % 2 === 1) tinta(s, outra)
  s[3] -= 0.22 * dentro(Math.min(naRepeticao(v, 1), 1 - naRepeticao(v, 1)) * ((Math.PI * CHARUTO.raio(x)) / gomos) * Math.sqrt(1 - q * q) - 0.5, 1)
}

function doPequenoCaido(forma: FormaDoDirigivel): Desenho {
  return (o, _a, _b, { m }: ContextoDoMovel) => {
    const [casco, latao] = [pintura(m.casco), m.detalhes]
    porTerra(o, [[-222, -34], [-170, -58], [-80, -66], [20, -58], [110, -30], [184, 6], [196, 44], [160, 78], [70, 90], [-40, 84], [-130, 56], [-196, 10]], 0.18, 1)
    porFuligem(o, -10, 0, 96, 60, 3, 0.5)
    porTorroes(o, [[-204, 24, 4], [-150, -74, 4], [-60, -84, 3.6], [60, -70, 4], [150, -26, 4], [206, 78, 4], [96, 98, 4], [-110, 80, 3.6]], 4)
    // A barca, que se soltou e ficou atravessada embaixo, partida na proa.
    const b = pedaco(o, [30, 0], [-28, 62], -0.16)
    const barca = lomboPartido(BARCA, -120, 128, 'ate', 4, 16, 12)
    b.sombra(barca.forma, 10, 0.3)
    b.bloco(barca.forma, 2, 11, m.gondola, 10, { camada: 2, bisel: 1.6, contorno: 0.54, pincel: juntos(tabuado(7, 2), madeiraRachada(barca.corte, 7, 1)) })
    b.chapa(caixa(-70, -13, 66, 13, 8), 11.2, mais(m.gondola, ESCURO, 0.44), 13, { camada: 2, contorno: 0.6, bisel: 0, pincel: (_x, y, s) => { s[3] -= 0.16 * dentro(y + 4, 12) } })
    for (const [i, x] of [-44, 0, 40].entries()) b.bloco(caixa(x - 4, -13, x + 4, 13, 1), 11.4, 13.4, m.gondola, 14 + i, { camada: 2, bisel: 1, contorno: 0.5 })
    b.bloco(dentroDe(beira(doLombo(BARCA), 1.5, 1), poligono([[-130, -40], [70, -40], [104, 0], [40, 40], [-130, 40]])), 11, 13, latao, 18, { camada: 2, bisel: 0.8, contorno: 0.46, metal: 0.3 })
    // O balão rasgado no lombo e a frente em sanfona.
    const q = noCharuto(o)
    const rasgo = poligono(RASGO_NO_LOMBO)
    const daBeira = queimadoNaBeira({ b: rasgo.b, d: (x, y) => -rasgo.d(x, y) }, 15, 1, 3)
    for (const lado of [1, -1] as const) q.bloco(poligono(comCava([[-84, lado * 40, 0], [-124, lado * 80, lado * -5], lado === 1 ? [-142, 66, 3] : [-166, -78, 0], [-142, lado * 20, 0]])), 16, 19, casco, 30 + lado, { camada: 3, bisel: 1.4, contorno: 0.52, pincel: juntos(tintaUsada('gasta', 31), dobrado([{ por: [[-96, lado * 46], [-120, lado * 58], [-146, lado * 44]], r: 8, forca: 0.44 }], 0.08, lado)) })
    porSombraEmCima(q.em(5, 7), doLombo(CHARUTO), 8, 39, 4, 0.36)
    q.sombra(doLombo(CHARUTO), 16, 0.26)
    q.chapa(doLombo(CHARUTO), 10, mais(m.balao, ESCURO, 0.44), 40, { camada: 4, contorno: 0.44 })
    porMiolo(q, rasgo, 12, [[[-94, -4], [46, -6]]], mais(latao, ESCURO, 0.3), 41, 4)
    const sanfona: Dobra[] = [92, 110, 123, 134].map((x, i) => ({ por: [[x - 6, -52], [x + (i % 2) * 5, 0], [x - 4, 52]], r: 5.4, forca: 0.62 }))
    q.chapa(menos(doLombo(CHARUTO), rasgo), 22, m.balao, 46, {
      camada: 5, bisel: 1.4, contorno: 0.54,
      pincel: juntos(noLombo(CHARUTO, undefined, 0.52, 20), listrado(forma.gomos * 2 - 1, casco), panoUsado('gasta', 51), dobrado([...sanfona, { por: [[-130, 12], [-90, 26], [-40, 40]], r: 9, forca: 0.36 }, { por: [[60, 20], [20, 30], [-20, 44]], r: 8, forca: 0.34 }, { por: [[-120, -24], [-70, -40], [-10, -46]], r: 8, forca: 0.3 }], 0.09, 5), daBeira),
    })
    for (const [i, x] of [-112, 78].entries()) porAro(q, CHARUTO, x, 5, 22.4, latao, 54 + i, 5)
    // O pano aberto dos dois lados do rasgo, e as costelas por dentro.
    for (const [i, x] of [-66, -36, -6, 24].entries()) porCostela(q, x, 27 - Math.abs(i - 1.5) * 4, 15, latao, 60 + i * 4, { tomba: 4 + i * 3, ate: i === 3 ? 0.1 : 0.7, de: i === 0 ? -0.5 : -0.95, alto: 10, camada: 6, grosso: 2.1 })
    porVara(q, [[-86, -4], [-40, -2], [8, -8], [34, -20]], 1.8, 27, latao, 80, 6)
    q.bloco(cadeia([[-154, 0], [-112, 2]], 2.2), 23, 28, casco, 84, { camada: 5, bisel: 1, contorno: 0.54 })
    porMedalhao(q, forma.emblema, 62, 14, 18, 23, casco, latao, 86)
    if (forma.emblema !== 'sem' && forma.emblema !== 'imagem') porRachadura(q, [[46, 6], [58, 12], [62, 24], [74, 28]], 26, 92, { camada: 6, r: 1 })
    porMonte(o, [[136, 0], [158, -8], [186, 10], [196, 38], [182, 62], [158, 68], [166, 46], [158, 24]], 12, 96)
    // Os motores: um caiu longe; o outro ficou pendurado pelo braço.
    const daPa = mais(m.casco, ESCURO, 0.4)
    const motores = forma.helices === 1 ? [{ x: -186, y: -44, ang: 2.7 }] : [{ x: 74, y: -78, ang: 0.4 }, { x: -168, y: 66, ang: -0.5 }]
    for (const [i, { x, y, ang }] of motores.entries()) {
      const g = o.em(x, y, ang)
      if (i === 0 && forma.helices !== 1) porBraco(o, [30, -56], [52, -80], 9, latao, 100, 2.6, 3)
      g.sombra(elipse(-31, 0, 31, 14), 9, 0.3)
      porMotor(g, 0, 0, 62, 14, [2, 11], { casco, nariz: mais(m.balao, [0xff, 0xff, 0xff], 0.1), latao }, 104 + i * 40, 'gasta', 4)
      porHeliceTorta(g, 0, 0, 24, 12, daPa, latao, 112 + i * 40, i === 0 ? [{ ang: 0.5, dobra: 0.8 }, { ang: 2, resta: 0.5 }, { ang: 3.5, dobra: -0.6 }, { ang: 5 }] : [{ ang: 0.2 }, { ang: 1.7, dobra: -0.9 }, { ang: 3.3, resta: 0.4 }, { ang: 4.9, dobra: 0.6 }], 5)
    }
    porTabuas(o, [[96, 70, 30, 6, 0.4], [116, 84, 24, 5, -0.5], [74, 88, 22, 5, 1.2], [-60, -80, 22, 5, 0.3], [128, -46, 22, 5, 0.8]], 1, m.gondola, 190)
    porDentada(o, 8, -80, 7, 1, latao, 200)
    porDentada(o, -122, 84, 6, 1, mais(latao, ESCURO, 0.3), 204)
    porTrapo(o, -96, -78, 12, 0.6, 1.4, m.balao, 208)
    porTrapo(o, 170, 88, 11, 2, 1.4, casco, 211)
    porCorda(o, [[-60, 40], [-84, 58], [-76, 78], [-98, 88]], 3, 214, 3, 1.1)
    if (forma.escada) porEscadaEnrolada(o, 34, 88, 0.3, 1, 218, 2)
  }
}

export const dirigivelPequenoCaido = (forma: FormaDoDirigivel): VersaoDaMaquina => PEQUENO.versao(doPequenoCaido(forma), { vapor: { x: -14, y: -20, fumaca: 'escura' } })

// ---------- o balão de cesto ----------

const DE_CESTO = naMedida(5, 5)
/** O alto do balão, para onde as costuras correm: o pano caiu para a frente e para baixo. */
const COROA: Ponto = [52, 10]

/** A beira do pano no chão: um lóbulo por gomo, cada um murcho do seu jeito. */
function pontaDoGomo(i: number, gomos: number): { fora: Ponto; vinco: Ponto } {
  const a = (k: number): number => ((i + k) * 2 * Math.PI) / gomos + 0.35
  const raio = (ang: number): number => 88 + 24 * Math.cos(ang - 2.6) + 9 * Math.sin(ang * 3 + 1)
  const em = (ang: number, r: number): Ponto => [COROA[0] - 34 + Math.cos(ang) * r * 1.12, COROA[1] + Math.sin(ang) * r]
  return { fora: em(a(0.5), raio(a(0.5)) * (i % 3 === 0 ? 1.1 : 1)), vinco: em(a(0), raio(a(0)) * 0.86) }
}

export const balaoDeCestoCaido = (forma: FormaDoDirigivel): VersaoDaMaquina => DE_CESTO.versao((o, _a, _b, { m }) => {
  const outra = pintura(m.casco)
  const { gomos } = forma
  porTerra(o, [[-160, -52], [-124, -76], [-60, -70], [-10, -40], [0, 30], [-30, 76], [-90, 84], [-140, 60], [-166, 10]], 0.3, 1)
  porFuligem(o, -70, 0, 84, 74, 3, 0.4)
  porTorroes(o, [[-164, 40, 4], [-134, -88, 4], [-150, 78, 3.4], [-60, 104, 4], [-20, -112, 3.6]], 4)
  // O pano: uma flor de dobras, um gomo de cada cor, com a coroa caída no meio.
  const pontas = Array.from({ length: gomos }, (_, i) => pontaDoGomo(i, gomos))
  const dobras: Dobra[] = pontas.flatMap(({ fora, vinco }, i): Dobra[] => {
    const para = (p: Ponto, t: number, torto: number): Ponto => [COROA[0] + (p[0] - COROA[0]) * t - (p[1] - COROA[1]) * torto, COROA[1] + (p[1] - COROA[1]) * t + (p[0] - COROA[0]) * torto]
    const torto = 0.05 * Math.sin(i * 2.3)
    return [{ por: [para(fora, 0.16, 0), para(fora, 0.55, torto), para(fora, 1.02, 0)], r: 10, forca: 0.56 }, { por: [para(vinco, 0.14, 0), para(vinco, 0.6, torto), para(vinco, 1.04, 0)], r: 5.4, forca: -0.5 }]
  })
  const daCor: Pincel = (x, y, s) => {
    const a = Math.atan2(y - COROA[1], (x - COROA[0] + 34 * Math.min(1, Math.hypot(x - COROA[0], y - COROA[1]) / 90)) / 1.12)
    const v = (((a - 0.35 + 0.06 * Math.sin(Math.hypot(x - COROA[0], y - COROA[1]) * 0.09)) / (2 * Math.PI)) * gomos + gomos * 2) % gomos
    if (Math.floor(v) % 2 === 1) tinta(s, outra)
    s[3] -= 0.24 * dentro(Math.min(naRepeticao(v, 1), 1 - naRepeticao(v, 1)) * ((2 * Math.PI * Math.hypot(x - COROA[0], y - COROA[1])) / gomos) - 0.7, 1.2)
  }
  const rasgo: readonly Ponto[] = [[74, 30], [86, 40], [84, 54], [100, 62], [98, 78], [116, 92], [112, 116], [96, 118], [88, 100], [76, 90], [80, 74], [66, 62], [72, 48]]
  porPano(o, macio(pontas.flatMap(({ vinco, fora }) => [vinco, fora]), 5), 3, m.balao, 10, { camada: 4, alto: 6, bisel: 2.2, amassado: 0.12, dobras, antes: juntos(daCor, panoUsado('gasta', 27)), buracos: [rasgo] })
  // A faixa de latão, que se partiu, e a coroa.
  for (const [i, [de, ate]] of ([[0.2, 1.9], [2.3, 3.7], [4.2, 5.6]] as const).entries()) {
    const arco = Array.from({ length: 9 }, (_, k): Ponto => { const a = de + ((ate - de) * k) / 8; const r = 58 + 5 * Math.sin(a * 5 + i); return [COROA[0] - 14 + Math.cos(a) * r * 1.1, COROA[1] + Math.sin(a) * r] })
    porVara(o, arco, 2.8, 6, m.detalhes, 60 + i * 3, 4)
  }
  const naCoroa = o.em(COROA[0], COROA[1], 0.5)
  if (forma.emblema === 'sem') {
    naCoroa.bloco(elipse(0, 0, 13, 12), 7, 10, outra, 72, { camada: 5, bisel: 1.6, contorno: 0.52, pincel: naCupula(0, 0, 13, 12) })
    porRebites(naCoroa, rebitesEmRoda(0, 0, 9.4, 10, 1), 10, m.detalhes, 73, 5)
  } else porMedalhao(naCoroa, forma.emblema, 0, 0, 27, 7, outra, m.detalhes, 74, 5)
  if (forma.emblema !== 'sem' && forma.emblema !== 'imagem') porRachadura(naCoroa, [[-20, -16], [-6, -6], [2, 6], [-2, 22]], 10.4, 80, { camada: 6, r: 1.1 })
  porCestoDeitado(o, m)
  // As cordas frouxas, do cesto até a beira do pano.
  for (const [i, pontos] of ([[[-86, -30], [-64, -46], [-50, -34], [-34, -50]], [[-86, -12], [-66, -18], [-54, -2], [-38, -10]], [[-86, 12], [-68, 26], [-56, 18], [-40, 34]], [[-88, 26], [-72, 52], [-52, 54], [-30, 72]]] as const).entries()) porCorda(o, pontos, 12, 90 + i * 3, 6, 1.3)
  if (forma.escada) porEscadaEnrolada(o, -112, 66, 0.5, 2, 104, 2)
  porTabuas(o, [[-150, -58, 26, 5, 0.5], [-26, 100, 24, 5, -0.4], [-142, 92, 20, 5, 0.9]], 1, m.gondola, 110)
  porTrapo(o, 112, -116, 13, 0.8, 1.4, outra, 118)
  porTrapo(o, -56, -116, 11, 2.1, 1.4, m.balao, 121)
}, { vapor: { x: -74, y: -2, fumaca: 'escura' } })

/** O cesto de vime deitado: o trançado do lado, a boca aberta para o pano, e o que caiu de dentro dele. */
function porCestoDeitado(o: Obra, m: MateriaisDoMovel): void {
  const q = o.em(-112, -4, -0.14)
  const vime: Pincel = (x, y, s) => { const t = Math.sin(x * 0.72) * Math.sin(y * 0.9); s[3] += 0.15 * Math.sign(t) * Math.min(1, Math.abs(t) * 3) - 0.004 * y }
  const lado = poligono([[-30, -25], [20, -30], [24, 28], [-28, 24], ...lascado([-28, 24], [-30, -25], 5, 7, 3).slice(1, -1)])
  q.sombra(lado, 20, 0.32)
  q.bloco(lado, 2, 18, m.gondola, 40, { camada: 5, bisel: 2, contorno: 0.56, pincel: vime })
  for (const [i, x] of [-20, 2].entries()) q.chapa(barraDoCesto(x), 18.4, mais(m.gondola, ESCURO, 0.3), 42 + i, { camada: 5, bisel: 1, contorno: 0.5 })
  q.bloco(elipse(22, -1, 9, 29), 14, 20, mais(m.gondola, ESCURO, 0.2), 44, { camada: 5, bisel: 1.6, contorno: 0.54 })
  q.chapa(elipse(23.4, -1, 5.6, 24.6), 20.4, [0x3a, 0x30, 0x2c], 45, { camada: 5, contorno: 0.6, pincel: (_x, y, s) => { s[3] += 0.004 * y } })
  // O queimador, que rolou para fora, e os sacos de areia, um deles aberto.
  const f = o.em(-60, 4, 0.7)
  f.sombra(elipse(0, 0, 12, 9), 8, 0.3)
  f.bloco(caixa(-12, -8, 8, 8, 3), 2, 12, m.detalhes, 48, { camada: 6, bisel: 2, contorno: 0.54, metal: 0.34 })
  f.bloco(elipse(12, 0, 5, 9), 3, 12, m.detalhes, 49, { camada: 6, bisel: 1.6, contorno: 0.54, metal: 0.34 })
  f.chapa(elipse(13, 0, 3, 6.4), 12.4, [0x34, 0x2c, 0x2a], 50, { camada: 6, contorno: 0.6 })
  for (const [i, [x, y, a]] of ([[-134, 40, 0.3], [-150, -34, 1.2], [-98, 48, -0.4], [-118, -50, 0.8]] as const).entries()) {
    const g = o.em(x, y, a)
    if (i === 2) g.chapa(poligono(macio([[4, -5], [20, -9], [30, 0], [24, 10], [8, 7]])), 1, [0xd2, 0xbc, 0x8a], 52, { camada: 2, bisel: 1.4, contorno: 0.36, suave: 1.2 })
    g.sombra(elipse(0, 0, 10, 7), 5, 0.28)
    g.bloco(poligono(macio([[-10, -5], [0, -7.4], [9, -5], [11, 0], [9, 5], [0, 7.4], [-10, 5], [-8, 0]], 4)), 1, 7, [0xae, 0x98, 0x72], 54 + i, { camada: 3, bisel: 2.6, contorno: 0.52, pincel: (_px, py, s) => { s[3] -= 0.012 * py } })
    g.bloco(cadeia([[-8, -4], [-8, 4]], 1.4), 6, 8, [0x7c, 0x62, 0x44], 60 + i, { camada: 3, contorno: 0.46 })
  }
}
const barraDoCesto = (x: number) => cadeia([[x, -26], [x + 1, 25]], 2)

// ---------- o planador a vapor ----------

const PLANADOR = naMedida(4, 5)
const FUSO = lombo([[-88, 4], [-60, 9], [-20, 15], [30, 16], [66, 11], [84, 6]])

/** Uma asa em pé de desenho, para o bordo de baixo: as varas saem do ombro e o pano vai em farrapos entre elas. */
const VARAS = [[22, 136], [-6, 132], [-34, 92], [-46, 48]] as const

function porAsaPartida(q: Obra, m: MateriaisDoMovel, pano: readonly Ponto[], varas: readonly (readonly Ponto[])[], n: number, z: number): void {
  const casco = pintura(m.casco)
  const forma = poligono(pano)
  q.sombra(forma, 6, 0.26)
  q.chapa(forma, z, mais(m.balao, ESCURO, 0.4), n, { camada: 2, contorno: 0.44 })
  q.chapa(forma, z + 1.4, m.balao, n + 1, {
    camada: 2, bisel: 1.2, contorno: 0.52,
    pincel: juntos((x, y, s) => { if (y > 104) tinta(s, casco); const naVara = Math.min(...VARAS.map(([px, py]) => { const [dx, dy] = [px - 36, py - 14]; return Math.abs((x - 36) * dy - (y - 14) * dx) / Math.hypot(dx, dy) })); s[3] += 0.12 * Math.min(1, naVara / 12) - 0.07 }, panoUsado('gasta', n), dobrado([{ por: [[24, 30], [8, 60], [-10, 96]], r: 9, forca: 0.4 }, { por: [[-4, 34], [-22, 52], [-34, 76]], r: 7, forca: 0.36 }], 0.12, n), queimadoNaBeira(forma, 5, 0.6, n)),
  })
  for (const [i, vara] of varas.entries()) porVara(q, vara, i === 0 ? 2.5 : 1.7, z + 2.4, m.detalhes, n + 3 + i * 3, 3)
}

export function planadorAVaporCaido(forma: FormaDoDirigivel): VersaoDaMaquina {
  return PLANADOR.versao((o, _a, _b, { m }) => {
    const [casco, latao] = [pintura(m.casco), m.detalhes]
    porTerra(o, [[-150, -34], [-104, -52], [-40, -40], [40, -34], [104, -18], [120, 14], [92, 38], [30, 36], [-50, 40], [-112, 26]], 0.16, 1)
    porFuligem(o, -30, 2, 52, 40, 3, 0.5)
    porTorroes(o, [[-138, 10, 3.6], [-90, -62, 3.4], [66, -46, 3.6], [122, 40, 4], [20, 52, 3.4], [-60, 58, 3.4]], 4)
    const tintaDaAsa = mais(m.casco, ESCURO, 0.2)
    // A asa de cima ficou presa: a ponta sumiu, e entre as varas só há farrapos.
    const presa = o.em(-6, 4, 0.14)
    const espelho = (p: Ponto): Ponto => [p[0], -p[1]]
    const farrapos: readonly Ponto[] = [[40, 8], [36, 40], [31, 84], [20, 78], [16, 96], [6, 74], [2, 88], [-8, 62], [-14, 78], [-24, 58], [-34, 70], [-38, 44], [-46, 48], [-40, 8]]
    porAsaDeCima(presa, m, farrapos.map(espelho), 10)
    // A de baixo quebrou na raiz e rodou para trás.
    const solta = o.em(-34, 26, 0.5)
    porAsaPartida(solta, m, [...comCava([[36, 22, 0], [22, 136, -9], [-6, 132, 6], [-34, 92, 8]]).slice(0, -8), [-34, 92], [-26, 84], [-38, 70], [-24, 66], [-40, 50], [-20, 46], [-28, 30], [-6, 34], [4, 18], [14, 30]], [[[34, 14], [30, 76], [22, 136]], [[32, 20], [12, 80], [-6, 132]], [[24, 24], [-8, 60], [-34, 92]]], 40, 2)
    porEmblema(solta, forma.emblema, 4, 78, 17, Math.PI / 2, 5, tintaDaAsa, 60, 3, 0.8)
    if (forma.emblema === 'imagem') porFioDaImagem(solta, { x: 4, y: 78, raio: 18, giro: 0 }, 5, tintaDaAsa, 60, 3)
    // A fuselagem partida atrás do banco, com o bico enterrado.
    const q = o.em(10, 0, 0.16)
    const frente = lomboPartido(FUSO, -14, 84, 'de', 4, 10, 71)
    const cauda = pedaco(o, [-60, 0], [-66, -22], -0.42)
    const atras = lomboPartido(FUSO, -88, -40, 'ate', 4, 9, 75)
    cauda.sombra(atras.forma, 7, 0.28)
    for (const b of [1, -1] as const) cauda.bloco(poligono(comCava(b === 1 ? [[-54, 6, 0], [-76, 40, 0], [-98, 38, 4], [-86, 4, 0]] : [[-54, -6, 0], [-66, -24, 0], [-78, -20, 3], [-86, -26, 0], [-86, -4, 0]])), 2, 4, casco, 78 + b, { camada: 3, bisel: 1.2, contorno: 0.52, pincel: tintaUsada('gasta', 79) })
    cauda.chapa(atras.forma, 10, casco, 82, { camada: 4, bisel: 1.4, contorno: 0.54, pincel: juntos(noLombo(FUSO, undefined, 0.5, 20), tintaUsada('gasta', 83), queimadoNaBeira(atras.corte, 14, 0.9, 1)) })
    q.sombra(frente.forma, 10, 0.3)
    q.chapa(frente.forma, 6, mais(casco, ESCURO, 0.46), 86, { camada: 4, contorno: 0.44 })
    q.chapa(frente.forma, 14, casco, 87, { camada: 4, bisel: 1.6, contorno: 0.54, pincel: juntos(noLombo(FUSO, undefined, 0.52, 24), tintaUsada('gasta', 88), dobrado([{ por: [[60, -12], [66, 0], [60, 12]], r: 4, forca: 0.5 }], 0.05, 2), queimadoNaBeira(frente.corte, 18, 1, 2)) })
    q.chapa(caixa(-2, -9, 26, 9, 7), 14.4, ESCURO, 90, { camada: 5, contorno: 0.56 })
    q.bloco(caixa(2, -7, 15, 6, 5), 14.4, 17, m.gondola, 91, { camada: 5, bisel: 2, contorno: 0.52 })
    porVara(q, [[27, -11], [28, 2], [36, 10]], 1.7, 18, latao, 92, 6)
    // A caldeira estourou: a cúpula aberta em pétalas curtas, e o cano solto.
    porCaldeira(o, latao)
    const daPa = mais(m.gondola, ESCURO, 0.12)
    if (forma.helices === 1) porHeliceTorta(q, 88, 0, 23, 12, daPa, latao, 120, [{ ang: 0.6, resta: 0.4 }, { ang: 2.5, dobra: 0.9 }, { ang: 4.5, dobra: -0.7 }], 6)
    else for (const [i, [x, y, a]] of ([[86, -64, 0.6], [-104, 86, 2.4]] as const).entries()) {
      const g = o.em(x, y, a)
      g.sombra(elipse(-24, 0, 24, 10), 7, 0.28)
      porMotor(g, 0, 0, 48, 10, [2, 9], { casco, nariz: rgbDe(latao), latao }, 120 + i * 40, 'gasta', 4)
      porHeliceTorta(g, 0, 0, 25, 10, daPa, latao, 130 + i * 40, i === 0 ? [{ ang: 0.6, resta: 0.4 }, { ang: 2.5, dobra: 0.9 }, { ang: 4.5 }] : [{ ang: 0.2, dobra: 0.8 }, { ang: 2.2, dobra: -0.7 }, { ang: 4.4, resta: 0.5 }], 5)
    }
    porMonte(o, [[92, -8], [108, -14], [126, 4], [126, 28], [108, 40], [94, 36], [106, 20], [102, 4]], 11, 210)
    porVara(o, [[66, -108], [48, -120], [30, -116]], 1.7, 1.4, latao, 230, 2)
    porTabua(o, -70, -96, 26, 5, 0.7, 1, m.gondola, 234)
    porTabuas(o, [[52, 60, 24, 5, -0.4], [-118, -56, 20, 5, 1.1], [36, 92, 20, 4, 0.5]], 1, m.gondola, 238)
    porTrapo(o, 14, -124, 13, 0.4, 1.4, casco, 246)
    porTrapo(o, 76, 104, 11, 1.4, 1.4, m.balao, 249)
    porDentada(o, 58, -80, 6.4, 1, latao, 252)
    porDentada(o, -96, 50, 5.4, 1, mais(latao, ESCURO, 0.3), 255)
    porCacos(o, [[70, 48, 4], [82, 56, 3], [64, 62, 3]], 258)
  }, { vapor: { x: -26, y: -2, fumaca: 'escura' } })
}

function porAsaDeCima(q: Obra, m: MateriaisDoMovel, farrapos: readonly Ponto[], n: number): void {
  const forma = poligono(farrapos)
  q.sombra(forma, 6, 0.26)
  q.chapa(forma, 4, m.balao, n, { camada: 2, bisel: 1.2, contorno: 0.52, pincel: juntos(panoUsado('gasta', n), dobrado([{ por: [[30, -16], [22, -50], [16, -90]], r: 8, forca: 0.44 }, { por: [[4, -16], [-2, -48], [-10, -72]], r: 8, forca: 0.44 }, { por: [[-24, -14], [-28, -40], [-34, -62]], r: 7, forca: 0.4 }], 0.12, n), queimadoNaBeira(forma, 7, 0.8, n)) })
  for (const [i, vara] of ([[[36, -12], [32, -70], [24, -128]], [[36, -12], [18, -66], [2, -112], [8, -126]], [[34, -12], [2, -50], [-30, -86]], [[32, -10], [-6, -30], [-44, -46]]] as const).entries()) porVara(q, vara, i === 0 ? 2.5 : 1.7, 6.4, m.detalhes, n + 3 + i * 3, 3)
}

function porCaldeira(o: Obra, latao: Cor): void {
  const q = o.em(-28, 0, 0.3)
  q.sombra(elipse(0, 0, 15, 14), 10, 0.3)
  q.bloco(elipse(0, 0, 14, 13), 6, 16, latao, 100, { camada: 5, bisel: 1.8, contorno: 0.54, metal: 0.3, pincel: naCupula(0, 0, 14, 13) })
  const rombo = macio([[-7, -4], [0, -9], [8, -5], [6, 3], [9, 8], [0, 7], [-6, 6]], 3)
  q.chapa(poligono(rombo), 16.4, [0x32, 0x2a, 0x2a], 101, { camada: 5, contorno: 0.62, bisel: 0 })
  for (const [i, a] of [0.3, 1.5, 2.8, 4.1, 5.3].entries()) q.em(0, 0, a).chapa(uniao(poligono([[7, -4], [17, -2.4], [15, 3], [8, 4]]), poligono([[7, -4], [12, -5], [12, 5], [8, 4]])), 17 + i * 0.1, mais(latao, a > 2 && a < 4.6 ? [0xff, 0xff, 0xff] : ESCURO, 0.2), 102 + i, { camada: 5, bisel: 1, contorno: 0.54, metal: 0.3 })
  porCanoFino(o, [[-46, 16], [-62, 30], [-84, 28]], 3, 2, latao, 110, { camada: 4 })
}
