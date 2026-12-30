/**
 * O DIRIGÍVEL DE GOMOS (30/12/2026): balão de gomos claros com os aros de latão, casco azul de arabescos com a proa pontuda, o convés e o
 * corrimão, dois motores de lado com a hélice grande, a de muitas pás na popa, as velas e, por baixo, a gôndola de madeira escura.
 *
 * 14 x 7 casas. De cima os dois corpos se separam nas pontas: na popa a gôndola passa do casco e mostra a cabine de vidro; na proa saem os
 * dois gurupés e as asas entalhadas. O número de hélices muda quantos motores há de cada lado, e o de gomos, quantos aros.
 */
import type { FormaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import { discosDaImagem } from '../../../../lib/mobilia/pintura'
import type { MateriaisDoMovel } from '../contexto'
import { cadeia, elipse, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, porVigia, type Desenho, type Estado, type PecaDaVersao, type VersaoDaMaquina } from '../vapor/apoio'
import {
  beira, CLARO, doLombo, entreAros, ESCURO, flamula, lombo, mais, noLombo, panoUsado, PEDRA_CLARA, pintura, porArabesco, porAro, porBraco, porCabo, porChamuscado, porCorpo, porEscadaEnrolada, porHelice,
  porFioDaImagem, porFundoDaBandeira, porMedalhao, porMotor, porRemendos, porRombo, porVela, tabuado, tintaUsada, VIDRO_DA_CABINE,
} from './apoio'

const DE_GOMOS = naMedida(14, 7)
const GONDOLA = lombo([[-389, 12], [-376, 34], [-330, 48], [-240, 58], [-60, 66], [140, 62], [236, 40], [270, 14]])
const CASCO = lombo([[-288, 7], [-262, 36], [-214, 66], [-140, 88], [-30, 97], [100, 96], [196, 84], [272, 60], [330, 30], [374, 3]])
const CONVES = lombo([[200, 72], [272, 50], [324, 24], [356, 4]])
const CAUDA = lombo([[-280, 8], [-240, 36], [-190, 58], [-134, 70]])
const [POPA, PROA] = [-134, 194]
const BALAO = lombo([[POPA, 70], [-90, 78], [0, 83], [90, 79], [150, 67], [PROA, 48]])

interface MotorDeLado {
  readonly x: number
  readonly comprimento: number
  readonly meia: number
  readonly raio: number
}
/** Os motores de um bordo, da proa para a popa. */
const MOTORES: Readonly<Record<number, readonly MotorDeLado[]>> = {
  2: [{ x: 66, comprimento: 200, meia: 37, raio: 56 }],
  4: [{ x: 124, comprimento: 118, meia: 28, raio: 46 }, { x: -36, comprimento: 118, meia: 28, raio: 46 }],
  6: [{ x: 156, comprimento: 86, meia: 23, raio: 38 }, { x: 50, comprimento: 86, meia: 23, raio: 38 }, { x: -56, comprimento: 86, meia: 23, raio: 38 }],
}
const motoresDe = (helices: number): readonly MotorDeLado[] => MOTORES[helices] ?? MOTORES[2]
const NO_BORDO = 137
const HELICE_DA_POPA = { x: -296, raio: 47 } as const

const doCasco = (m: MateriaisDoMovel) => pintura(m.casco)
const daPa = (m: MateriaisDoMovel) => mais(m.casco, ESCURO, 0.42)

function porGondola(...[o, , , { m }]: Parameters<Desenho>): void {
  // As asas entalhadas e os gurupés saem de baixo da proa.
  for (const b of [1, -1] as const) {
    o.bloco(poligono(([[236, 66], [214, 98], [178, 118], [138, 128], [150, 112], [134, 110], [152, 98], [140, 92], [170, 82], [196, 60]] as const).map(([x, y]): Ponto => [x, b * y])), 8, 12, PEDRA_CLARA, 20 + b, {
      camada: 1, bisel: 1.6, contorno: 0.48,
      pincel: (x, y, s) => { s[3] += 0.1 * Math.sin((x * 0.5 + b * y) * 0.42) },
    })
    o.bloco(cadeia([[232, b * 60], [390, b * 26]], 2.6), 8, 11, m.gondola, 24 + b, { camada: 1, contorno: 0.48 })
    porCabo(o, [372, b * 30], [300, b * 40], 12, 26 + b, 2)
  }
  o.bloco(doLombo(GONDOLA), 4, 15, m.gondola, 30, { camada: 1, bisel: 1.4, contorno: 0.5, frente: 0.8, pincel: juntos(noLombo(GONDOLA, undefined, 0.4, 8), tabuado(8, 3)) })
  o.chapa(beira(doLombo(GONDOLA), 1.6, 4), 16, m.detalhes, 32, { camada: 2, bisel: 0.8, contorno: 0.42, metal: 0.3 })
  // A cabine de vidro da popa.
  o.bloco(elipse(-352, 0, 28, 33), 15, 19, m.detalhes, 34, { camada: 2, bisel: 1.4, contorno: 0.5, metal: 0.3 })
  o.chapa(elipse(-352, 0, 24, 29), 19.4, VIDRO_DA_CABINE, 35, { camada: 2, contorno: 0.44, pincel: naCupula(-352, 0, 24, 29, undefined, 0.42, 52) })
  o.chapa(uniao(uniao(cadeia([[-374, 0], [-330, 0]], 1.2), cadeia([[-352, -28], [-352, 28]], 1.2)), uniao(cadeia([[-372, -14], [-332, -14]], 1), cadeia([[-372, 14], [-332, 14]], 1))), 20, m.detalhes, 36, { camada: 2, contorno: 0.34 })
  for (const b of [1, -1]) for (const x of [-312, -272]) porVigia(o, x, b * 44, 6, 15, 38 + b + x, { camada: 2, vidro: [0xc8, 0xa8, 0x70] })
}

function porCasco(estado: Estado, ...[o, , , { m }]: Parameters<Desenho>): void {
  const casco = doCasco(m)
  porCorpo(o, CASCO, [24, 40], casco, 50, { camada: 3, forca: 0.44, reflexo: 24, pincel: tintaUsada(estado, 50) })
  o.chapa(beira(doLombo(CASCO), 2.2, 3), 41, m.detalhes, 53, { camada: 4, bisel: 1, contorno: 0.44, metal: 0.3 })
  // O convés da proa, com o corrimão e a bigota na ponta.
  o.chapa(doLombo(CONVES), 41.4, m.gondola, 55, { camada: 4, bisel: 0.8, contorno: 0.46, pincel: tabuado(7, 8) })
  o.bloco(beira(doLombo(CONVES), 1.5, 1), 44, 46, m.detalhes, 56, { camada: 4, bisel: 0.9, contorno: 0.46, metal: 0.36 })
}

function porBalao(estado: Estado, forma: FormaDoDirigivel, ...[o, , , { m }]: Parameters<Desenho>): void {
  const casco = doCasco(m)
  porCorpo(o, CAUDA, [41, 62], casco, 70, { camada: 5, forca: 0.54, reflexo: 34, pincel: tintaUsada(estado, 71) })
  porArabesco(o, -226, 26, 76, 26, 63, m.detalhes, 73, 5)
  o.chapa(cadeia([[-250, 0], [-140, 0]], 1.4), 63, m.detalhes, 75, { camada: 5, contorno: 0.36, metal: 0.3 })
  const passo = (PROA - POPA) / forma.gomos
  porCorpo(o, BALAO, [41, 68], m.balao, 80, { camada: 5, forca: 0.6, reflexo: 22, pincel: juntos(entreAros(POPA, passo), panoUsado(estado, 81)) })
  for (let i = 1; i < forma.gomos; i += 1) porAro(o, BALAO, POPA + passo * i, 7, 68.4, m.detalhes, 84 + i, 5)
  porAro(o, BALAO, POPA + 3, 11, 68.6, m.detalhes, 98, 5)
  // A boca da frente: o arco grosso com o vidro escuro.
  porAro(o, BALAO, PROA - 6, 12, 68.6, m.detalhes, 99, 5)
  o.chapa(elipse(PROA + 1, 0, 8, 24), 60, ESCURO, 100, { camada: 5, contorno: 0.5 })
  o.bloco(beira(elipse(PROA + 1, 0, 9, 27), 2), 60, 63, m.detalhes, 101, { camada: 5, bisel: 1, contorno: 0.46, metal: 0.34 })
  // A espinha no alto, com as roldanas que seguram a vela.
  o.bloco(cadeia([[POPA + 6, 0], [PROA - 18, 0]], 3.4), 69, 73, mais(m.gondola, ESCURO, 0.3), 104, { camada: 5, bisel: 1.2, contorno: 0.5 })
  for (const [i, [x, y]] of ([[-60, 0], [-84, -12], [-84, 12], [-40, 0]] as const).entries()) o.bloco(elipse(x, y, 6.4, 6.4), 73, 77, m.detalhes, 108 + i, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.4, pincel: naCupula(x, y, 6.4, 6.4) })
}

const parada = (estado: Estado, forma: FormaDoDirigivel): Desenho => (o, a, b, c) => {
  const { m } = c
  const latao = m.detalhes
  o.sombra(doLombo(GONDOLA), 14, 0.26)
  o.sombra(doLombo(CASCO), 40, 0.16, true)
  porGondola(o, a, b, c)
  if (forma.escada) porEscadaEnrolada(o, -232, 66, 0, 16, 44, 2)
  // Os motores ficam mais baixos que o casco, presos por duas vigas.
  for (const [i, motor] of motoresDe(forma.helices).entries()) for (const lado of [-1, 1] as const) {
    const n = 200 + i * 40 + (lado === 1 ? 20 : 0)
    o.sombra(elipse(motor.x - motor.comprimento / 2, lado * NO_BORDO, motor.comprimento / 2, motor.meia), 24, 0.14, true)
    for (const t of [0.46, 0.8]) porBraco(o, [motor.x - motor.comprimento * t, lado * 82], [motor.x - motor.comprimento * t, lado * (NO_BORDO - motor.meia * 0.6)], 24, latao, n, 4, 2)
    porMotor(o, motor.x, lado * NO_BORDO, motor.comprimento, motor.meia, [20, 36], { casco: doCasco(m), nariz: mais(m.balao, CLARO, 0.2), latao }, n + 1, estado, 4)
  }
  porCasco(estado, o, a, b, c)
  porBalao(estado, forma, o, a, b, c)
  // As duas velas: a grande no alto e a pequena no outro bordo, mais baixa.
  const daVela = { pano: mais(m.balao, [0xd8, 0xc0, 0x86], 0.3), verga: mais(m.gondola, ESCURO, 0.1), tinta: mais(m.casco, ESCURO, 0.2), emblema: forma.emblema, estado } as const
  porVela(o, [[-150, 62, 0], [-330, 172, -10], [-298, 66, -9]], 58, { ...daVela, brasao: [-268, 100, 20, Math.PI / 2 + 0.5] }, 130, 6)
  porVela(o, [[-92, -8, 0], [-386, -184, -14], [-344, -58, -10], [-214, -30, -8]], 84, {
    ...daVela, brasao: [-292, -98, 34, Math.PI / 2 - 0.5], ...(estado === 'quebrada' ? { rasgo: [[-252, -70], [-226, -88], [-214, -62], [-232, -50], [-226, -40], [-246, -46]] } : {}),
  }, 140, 6)
  const [, naVelaBaixa, naVelaAlta, naBandeira] = discosDaImagem('dirigivelDeGomos')
  if (forma.emblema === 'imagem') for (const [vela, z] of [[naVelaBaixa, 58], [naVelaAlta, 84]] as const) porFioDaImagem(o, vela, z + 0.6, daVela.tinta, 146 + z, 7)
  porFundoDaBandeira(o, forma.emblema, naBandeira, 61, m.casco)
  porCabo(o, [-60, 0], [-344, -58], 86, 150, 6)
  porMedalhao(o, forma.emblema, MEDALHAO.x, 0, MEDALHAO.r, 71, doCasco(m), latao, 160)
  if (estado === 'gasta') porRemendos(o, [[-14, 44, 21, 15, 0.16], [44, -46, 18, 14, -0.24], [152, 34, 14, 12, 0.3], [-100, 40, 13, 14, -0.12]], 69, 170)
  if (estado === 'quebrada') {
    porRombo(o, [[8, 24], [22, 18], [40, 26], [36, 44], [24, 40], [14, 50], [4, 40]], 70, 170, latao)
    porChamuscado(o, motoresDe(forma.helices)[0].x - 70, -NO_BORDO, 54, 30, 38, 174)
    porHelice(o, motoresDe(forma.helices)[0].x, -NO_BORDO, motoresDe(forma.helices)[0].raio, 40, daPa(m), 176, { cubo: latao, faltam: [1, 3], parada: true })
  }
}
const MEDALHAO = { x: 104, r: 30 } as const

/** As hélices que giram: as dos motores e a da popa. No avariado, a 1ª quebrou e fica parada. */
function helices(estado: Estado, forma: FormaDoDirigivel): PecaDaVersao[] {
  const deLado = motoresDe(forma.helices).flatMap((motor, i) => ([-1, 1] as const).map((lado) => ({ ...motor, y: lado * NO_BORDO, lado, i })))
  const inteiras = estado === 'quebrada' ? deLado.slice(1) : deLado
  return [
    flamula(DE_GOMOS, 356, 0, 62, 62, forma.emblema),
    { desenhar: ((o, _a, _b, { m }) => porHelice(o, HELICE_DA_POPA.x, 0, HELICE_DA_POPA.raio, 46, daPa(m), 180, { pas: 8, cubo: m.detalhes })) as Desenho, animacao: DE_GOMOS.gira(HELICE_DA_POPA.x, 0, 1.6) },
    ...inteiras.map(({ x, y, raio, lado, i }) => ({
      desenhar: ((o, _a, _b, { m }) => porHelice(o, x, y, raio, 40, daPa(m), 220 + i * 30 + lado, { cubo: m.detalhes })) as Desenho,
      animacao: DE_GOMOS.gira(x, y, estado === 'quebrada' ? 2 : 1.2),
      sentido: lado,
    })),
  ]
}

export const dirigivelDeGomos = (estado: Estado, forma: FormaDoDirigivel): VersaoDaMaquina => DE_GOMOS.versao(parada(estado, forma), {
  pecas: helices(estado, forma),
  vapor: estado === 'quebrada' ? { x: motoresDe(forma.helices)[0].x - 90, y: -NO_BORDO, fumaca: true } : { x: motoresDe(forma.helices)[0].x - motoresDe(forma.helices)[0].comprimento + 4, y: NO_BORDO },
})
