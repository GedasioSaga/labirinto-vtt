/**
 * CANHÃO DE JATO (14/12/2026, as peças de torre militar em ruína). A base que cospe o composto: um bico comprido de cobre
 * em funil, com três aletas e a boca para a direita, de onde pende um pingo roxo; atrás dele, o tanque de ferro deitado,
 * de 1,2 x 1 casa, com os tampos abaulados, a cinta rebitada no meio, o visor redondo de vidro no flanco e o manômetro de
 * latão no alto. O tanque assenta em duas selas de ferro sobre um carrinho de duas rodas de chapa vazada, e o bico
 * descansa numa forquilha. Da traseira sai a mangueira canelada, que faz um S no chão e acaba no engate de latão, na beira
 * da pegada: é por ali que a peça se liga a um cano.
 *
 * VERSÕES: `cheio` (a primeira, aqui): o visor mostra o composto roxo fosco com o menisco claro, o ponteiro do manômetro
 * está no alto, o pingo está fresco e há uma poça pequena embaixo da boca; e `vazio` (`versoes/canhaoDeJatoVersoes.ts`):
 * o visor escuro e riscado, o ponteiro no zero, a borra seca na boca e a mancha seca no chão. As duas saem de
 * `canhaoDeJatoNo`. MATERIAIS: `corpo` (o cobre do bico, das aletas e do flange) e `tanque` (o ferro do tanque); as rodas,
 * as selas e a forquilha são sempre de ferro; o manômetro e o engate, de latão; a mangueira, de lona emborrachada.
 *
 * ESCALA: o desenho é feito em 168 x 84 (3 x 1,5 casas) e acompanha o lado mais apertado, centrado; o comprimento que
 * sobra vai para o BICO, e o tanque guarda a forma.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): na 3/4 o tanque sobe uma casa,
 * as rodas de través aparecem redondas e, virado para quem olha, o bico mostra a boca e as aletas inteiras. A peça lê
 * `c.giro` e `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { cadeia, caixa, capsula, elipse, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import { aparece, bola, ladosDaTela, lugar, naPlanta, noEspaco, novoEixo, NO_TORNO, olharOTronco, porAFrente, porOFuro, porOParafuso, porOsRebites, porOTampo, porOTorneado, projetada, rumo, secao, sombraDoEixo, tonsDoMetal, tronco, type DeAte, type Eixo, type Gomo, type Metal, type Mossa, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, uniaoDe, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

type Peca = Parameters<Pintura>[3]
export type EstadoDoJato = 'cheio' | 'vazio'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 168
const ALTURA = 84
const GRAUS = Math.PI / 180

/** O tanque: onde fica o tampo de trás, a altura do eixo e o raio (1,2 x 1 casa). */
const TANQUE = { tras: -74.5, z: 33, raio: 28 } as const
/** O perfil do tanque, da ponta de trás para a da frente: os tampos abaulados, as três cintas e o costado. */
const GOMOS_DO_TANQUE: readonly Gomo[] = [
  { de: 0, ate: 2.2, r0: 14, r1: 20.5 },
  { de: 2.2, ate: 4.6, r0: 20.5, r1: 24.8 },
  { de: 4.6, ate: 7.4, r0: 24.8, r1: 27.3 },
  { de: 7.4, ate: 9.6, r0: 27.3, r1: 28 },
  { de: 9.4, ate: 11.6, r0: 28.6, r1: 28.6, anel: true },
  { de: 11.4, ate: 33.8, r0: 28, r1: 28, costura: 0.62 },
  { de: 33.6, ate: 36.8, r0: 28.7, r1: 28.7, anel: true },
  { de: 36.6, ate: 55.8, r0: 28, r1: 28, costura: -0.4 },
  { de: 55.6, ate: 57.6, r0: 28.6, r1: 28.6, anel: true },
  { de: 57.4, ate: 59.8, r0: 28, r1: 27.3 },
  { de: 59.8, ate: 62.6, r0: 27.3, r1: 24.8 },
  { de: 62.6, ate: 65, r0: 24.8, r1: 20.5 },
  { de: 65, ate: 67.2, r0: 20.5, r1: 14 },
]
const COMPRIMENTO_DO_TANQUE = 67.2
const MOSSAS_DO_TANQUE: readonly Mossa[] = [[20, 0.55, 4.2], [47, -0.25, 3.4]]
/** Os rebites grandes da cinta do meio: os ângulos, a contar do alto. */
const REBITES_DA_CINTA: readonly number[] = [-1.75, -1.2, -0.62, -0.05, 0.5, 1.08, 1.66]

/** O bico: de onde sai (no tampo da frente), quanto sobe e o perfil (flange, gola, funil, tubo e a ponta). */
const BICO = { de: -8.6, sobe: 0.05, alma: 2.7 } as const
const DEITA = Math.sqrt(1 - BICO.sobe * BICO.sobe)
const GOMOS_DO_BICO: readonly Gomo[] = [
  { de: 0, ate: 2.6, r0: 13.2, r1: 13.2, anel: true },
  { de: 2.4, ate: 6.5, r0: 11.2, r1: 10.8 },
  { de: 6.3, ate: 42, r0: 10.8, r1: 5 },
  { de: 41.8, ate: 83, r0: 5, r1: 4.3 },
  { de: 82.8, ate: 89.4, r0: 5.2, r1: 5.6, anel: true },
]
const COMPRIMENTO_DO_BICO = 89.4
/** O funil afina daqui até ali; o tubo fino estica quando a pegada sobra. */
const ESTICA: DeAte = [42, 83]
/** As três aletas: onde ficam no bico e quanto saem do funil. */
const ALETAS: readonly number[] = [13, 22, 31]
const SAI_A_ALETA = 4.8

/** O visor: onde fica no costado, o ângulo a contar do alto (para o sul) e os raios do aro e do vidro. */
const VISOR = { ao: -51, volta: 40 * GRAUS, aro: 8.6, vidro: 6.3, nivel: 2.2 } as const
/** O manômetro: onde fica, de través, a haste, e para onde a cara dele olha (para trás e para cima). */
const MANOMETRO = { ao: -24, a: -5, haste: 4.2, raio: 6, cara: 5.1 } as const

/** As rodas: onde ficam, o raio, a face de dentro e a largura da banda. */
const RODA = { ao: -41, raio: 15, dentro: 30.6, largura: 5.6, cubo: 3.4, ponta: 39.6 } as const
/** Os cinco furos redondos da alma da roda: o raio de cada um e onde ficam (de través, para cima, na face). */
const FURO_DA_RODA = 2.3
const FUROS_DA_RODA: readonly (readonly [number, number])[] = [0, 1, 2, 3, 4].map((i) => {
  const volta = 0.5 + (i * 2 * Math.PI) / 5
  return [7.5 * Math.sin(volta), 7.5 * Math.cos(volta)] as const
})
/** As longarinas e as selas: o lado de dentro e de fora, as alturas; as selas, onde ficam. */
const LONGARINA = { dentro: 23.6, fora: 27.6, baixo: 11, alto: 17, de: -66, ate: -16 } as const
const SELAS: readonly number[] = [-63, -19]
/** A forquilha que segura o bico: onde e a sapata. */
const FORQUILHA = { ao: 18, meia: 7 } as const

/** A mangueira: o raio, o passo da canelura e o caminho (ao, a, z), da saída no tampo de trás até o engate na beira. */
const MANGUEIRA = { raio: 3.2, passo: 2.3 } as const
const CAMINHO_DA_MANGUEIRA: readonly Vetor[] = [
  [-73.6, 7, 17],
  [-77.6, 10, 10],
  [-80.4, 15, 4],
  [-80.2, 22.5, 3.2],
  [-74.5, 29, 3.2],
  [-71.5, 34.2, 3.2],
  [-75.5, 38.4, 3.2],
  [-82, 39.4, 3.2],
]

// ---------- as cores ----------

/** O composto: roxo fosco, o fundo dele e o claro do menisco. */
const ROXO: Rgb = [0x6b, 0x3f, 0x8a]
const ROXO_SECO: Rgb = [0x4a, 0x33, 0x55]
/** O mostrador do manômetro, encardido, e o ponteiro. */
const MOSTRADOR: Rgb = [0xa8, 0x9c, 0x86]
/** A lona emborrachada da mangueira. */
const LONA: Rgb = [0x4e, 0x48, 0x50]

interface Tintas {
  readonly tanque: Metal
  readonly bico: Metal
  readonly ferro: EscalaDeTons
  readonly latao: EscalaDeTons
  readonly roxo: EscalaDeTons
  readonly lona: EscalaDeTons
  readonly mostrador: EscalaDeTons
}

// ---------- as pinturas ----------

/** O ferro batido, com a ferrugem que escorre para baixo (`desce` cresce para baixo). */
function ferroGasto(tons: EscalaDeTons, ao: number, desce: number, tom: number, ferrugem: number, s: Float32Array, p: Peca): void {
  tingir(s, tons, tom + batida(ao * 1.5, desce * 1.5, p))
  sujar(s, FERRUGEM, ferrugem * escorrido(ao * 1.4, desce * 2, 0.4, p))
}

/**
 * Parafusos na face de um flange, a `em` px no eixo: as cabeças olham para a frente dele (`porOsRebites` é para o
 * costado, com as cabeças para fora da volta). Só os do lado de quem vê.
 */
function parafusosNaFace(q: Praca, e: Eixo, em: number, raio: number, angulos: readonly number[], tamanho: number, tons: EscalaDeTons, semente: number): void {
  if (e.D[0] < 0.08) return
  angulos.forEach((volta, i) => {
    const onde = noEspaco(e, em, Math.sin(volta) * raio, Math.cos(volta) * raio)
    const cabeca = secao(novoEixo(q.olhar, onde, e.F), 0.3, tamanho)
    if (cabeca === null) return
    const tom = 0.3 + 0.12 * Math.cos(volta + 0.8)
    por(q, cabeca, (_X, _Y, s) => tingir(s, tons, tom), { bisel: tamanho * 0.9, contorno: 0.26, semente: semente + i, projeta: projetada(0.9, 0.34, 0.6) })
  })
}

// ---------- o carrinho ----------

/** Uma roda de chapa de ferro com cinco furos na alma, como as das vagonetas da fundição. */
function porARoda(q: Praca, lado: 1 | -1, t: Tintas, semente: number): void {
  const { raio, dentro, largura, cubo, ponta } = RODA
  const e = novoEixo(q.olhar, lugar(q, RODA.ao, lado * dentro, raio), rumo(q, 0, lado, 0))
  porOTorneado(q, e, [{ de: 0, ate: largura, r0: raio, r1: raio }, { de: 1.6, ate: largura - 1.6, r0: raio - 1, r1: raio - 1, tom: -0.06 }], { tons: t.ferro, brilho: 0.78, ferrugem: 0.3 }, semente, { altura: 4, forca: 0.3 })
  if (e.D[0] > 0.5) {
    const ver = olharOTronco(e, largura - 1, largura, raio, raio)
    const face = secao(e, largura, raio)
    if (face !== null)
      por(q, face, (X, Y, s, p) => {
        ver(X, Y)
        const { l, u } = NO_TORNO
        const r = modulo(l, u)
        const paraALuz = (l * e.luz[1] + u * e.luz[2]) / Math.max(r, 0.6)
        let tom = 0.2
        if (r > raio - 2.6) tom += 0.14 + 0.13 * paraALuz
        else if (r > raio - 3.6) tom -= 0.1
        else if (r > cubo + 1.2) {
          // Cinco furos redondos na alma: o escuro do vão, com a parede de lá acesa (a que olha para a luz).
          let perto = Infinity
          let dl = 0
          let du = 0
          for (const [cl, cu] of FUROS_DA_RODA) {
            const d = modulo(l - cl, u - cu)
            if (d < perto) [perto, dl, du] = [d, l - cl, u - cu]
          }
          const noFuro = passoSuave(FURO_DA_RODA + 0.3, FURO_DA_RODA - 0.4, perto)
          const parede = passoSuave(FURO_DA_RODA - 1.3, FURO_DA_RODA - 0.2, perto) * noFuro
          const olhaALuz = Math.max(0, -(dl * e.luz[1] + du * e.luz[2]) / Math.max(perto, 0.5))
          tom += 0.04 * paraALuz - 0.3 * noFuro + 0.16 * parede * olhaALuz
        }
        ferroGasto(t.ferro, l, -u, tom, 0.4, s, p)
      }, { bisel: 0.8, contorno: 0.32, semente: semente + 4 })
  }
  porOTorneado(q, e, [{ de: largura - 0.5, ate: ponta - dentro, r0: cubo, r1: cubo * 0.86 }], { tons: t.ferro, brilho: 0.82, ferrugem: 0.3 }, semente + 6, { altura: 1.4, forca: 0.3 })
}

/** O toco de eixo que sai da longarina até a roda. */
function porOToco(q: Praca, lado: 1 | -1, t: Tintas, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, RODA.ao, lado * LONGARINA.fora, RODA.raio), rumo(q, 0, lado, 0))
  porOTorneado(q, e, [{ de: -0.5, ate: RODA.dentro - LONGARINA.fora + 0.5, r0: 2.3, r1: 2.3 }], { tons: t.ferro, brilho: 0.7, ferrugem: 0.3 }, semente, { altura: 3, forca: 0.3 })
}

/** Uma caixa de ferro: a frente (na 3/4) e o tampo. */
function caixaDeFerro(q: Praca, t: Tintas, ao: DeAte, a: DeAte, z: DeAte, semente: number, tomDoTampo = 0.32): void {
  porAFrente(q, ao, a, z, (x, y, h, s, p) => ferroGasto(t.ferro, x + y, z[1] - h, 0.2, 0.5, s, p), { contorno: 0.3, semente })
  porOTampo(q, ao, a, z[1], (x, y, _h, s, p) => ferroGasto(t.ferro, y, x, tomDoTampo, 0.3, s, p), { bisel: 0.6, contorno: 0.3, semente: semente + 1, projeta: projetada(1.6, 0.34, 0.8) }, 0.5)
}

/** As longarinas dos dois lados e as duas selas em que o tanque assenta. */
function porOCarrinho(q: Praca, t: Tintas, semente: number): void {
  for (const lado of [-1, 1] as const) caixaDeFerro(q, t, [LONGARINA.de, LONGARINA.ate], lado > 0 ? [LONGARINA.dentro, LONGARINA.fora] : [-LONGARINA.fora, -LONGARINA.dentro], [LONGARINA.baixo, LONGARINA.alto], semente + (lado + 1) * 5)
  SELAS.forEach((ao, i) => {
    caixaDeFerro(q, t, [ao - 3.2, ao + 3.2], [-LONGARINA.fora, LONGARINA.fora], [0, 13], semente + 20 + i * 5, 0.28)
    for (const lado of [-1, 1]) porOParafuso(q, [ao, lado * 25.6, 13], [0, 0, 1], 1.2, t.ferro, semente + 30 + i * 3 + lado)
  })
}

/** A forquilha: a sapata aparafusada no chão, o pé e o berço em que o bico descansa. */
function porAForquilha(q: Praca, t: Tintas, z: number, semente: number): void {
  const { ao, meia } = FORQUILHA
  caixaDeFerro(q, t, [ao - 4.5, ao + 4.5], [-meia, meia], [0, 1.6], semente, 0.3)
  for (const [dx, a] of [[-2.8, -4.6], [2.8, 4.6]] as const) porOParafuso(q, [ao + dx, a, 1.6], [0, 0, 1], 0.9, t.ferro, semente + (dx > 0 ? 4 : 3))
  const pe = novoEixo(q.olhar, lugar(q, ao, 0, 1.4), [0, 0, 1])
  porOTorneado(q, pe, [{ de: 0, ate: z - 2.8, r0: 1.9, r1: 1.6 }], { tons: t.ferro, brilho: 0.78, ferrugem: 0.4 }, semente + 6, { altura: 3, forca: 0.32 })
  caixaDeFerro(q, t, [ao - 2, ao + 2], [-5.2, 5.2], [z - 2.6, z - 0.2], semente + 8, 0.3)
}

// ---------- o tanque ----------

function eixoDoTanque(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, TANQUE.tras, 0, TANQUE.z), rumo(q, 1, 0, 0))
}

function porOTanque(q: Praca, t: Tintas, semente: number): void {
  const e = eixoDoTanque(q, q.olhar)
  porOTorneado(q, e, GOMOS_DO_TANQUE, t.tanque, semente, { altura: 6, forca: 0.32 })
  porOsRebites(q, e, 35.2, 28.7, REBITES_DA_CINTA, 1.25, t.tanque.tons, semente + 40)
  // O bujão do tampo de trás, com cinco parafusos no flange: só aparece se o tampo não estiver de costas.
  const tras = novoEixo(q.olhar, lugar(q, TANQUE.tras, 0, TANQUE.z), rumo(q, -1, 0, 0))
  if (tras.D[0] < -0.2) return
  porOTorneado(q, tras, [{ de: -0.4, ate: 1.6, r0: 7.6, r1: 7.4, anel: true }, { de: 1.4, ate: 3.4, r0: 4.2, r1: 3.8 }], t.tanque, semente + 60, { altura: 2, forca: 0.32 })
  parafusosNaFace(q, tras, 1.6, 5.9, [0.4, 1.66, 2.92, 4.17, 5.43], 0.72, t.tanque.tons, semente + 70)
}

/** O visor redondo: o aro de latão com seis parafusos e o vidro, cheio do composto ou vazio e riscado. */
function porOVisor(q: Praca, t: Tintas, estado: EstadoDoJato, semente: number): void {
  const [sa, ca] = [Math.sin(VISOR.volta), Math.cos(VISOR.volta)]
  const centro = lugar(q, VISOR.ao, TANQUE.raio * sa, TANQUE.z + TANQUE.raio * ca)
  const e = novoEixo(q.olhar, centro, rumo(q, 0, sa, ca))
  if (e.D[0] < 0.08) return
  porOTorneado(q, e, [{ de: -0.6, ate: 1.8, r0: VISOR.aro, r1: VISOR.aro - 0.4, anel: true }], { tons: t.latao, brilho: 0.86, ferrugem: 0.1 }, semente, { altura: 1.6, forca: 0.34 })
  parafusosNaFace(q, e, 1.8, VISOR.aro - 1.15, [0.35, 1.4, 2.45, 3.5, 4.55, 5.6], 0.66, t.latao, semente + 10)
  const vidro = secao(e, 1.9, VISOR.vidro)
  if (vidro === null) return
  const ver = olharOTronco(e, 1.4, 1.9, VISOR.vidro, VISOR.vidro)
  const cheio = estado === 'cheio'
  por(q, vidro, (X, Y, s, p) => {
    ver(X, Y)
    const { l, u } = NO_TORNO
    const r = modulo(l, u)
    const daBeira = VISOR.vidro - r
    // O menisco sobe um nada encostado no vidro.
    const nivel = VISOR.nivel + 0.7 * (l / VISOR.vidro) ** 4
    const brilho = passoSuave(1.6, 0.4, Math.abs(l * 0.72 + u * 0.7 - 3.1)) * passoSuave(0, 1.2, daBeira)
    if (cheio && u < nivel) {
      // O composto: fosco, mais fundo embaixo, com nuvens lentas em suspensão.
      const nuvem = ruido(l * 0.36 + p.su, u * 0.5 + p.sv)
      let tom = 0.21 + 0.04 * u / VISOR.vidro + 0.05 * nuvem - 0.1 * passoSuave(1.6, 0, daBeira)
      tom += 0.3 * passoSuave(0.9, 0.15, nivel - u)
      tingir(s, t.roxo, tom)
      return
    }
    // O vidro sem nada atrás: o escuro do tanque, o reflexo do céu e, no vazio, os riscos e a borra seca no pé.
    let tom = 0.08 + 0.05 * passoSuave(1.5, 0, daBeira) + 0.16 * brilho
    if (!cheio) {
      for (const [seno, cosseno, desvio] of RISCOS_DO_VIDRO) tom += 0.12 * passoSuave(0.34, 0.08, Math.abs(l * seno - u * cosseno - desvio))
      tingir(s, t.lona, tom)
      sujar(s, ROXO_SECO, 0.55 * passoSuave(-2.6, -4.6, u + ruido(l * 0.8 + p.su, 1.3) * 0.9))
      return
    }
    tingir(s, t.lona, tom)
  }, { contorno: 0.36, semente: semente + 20 })
}

/** Os riscos do vidro vazio: o rumo de cada um (seno, cosseno) e a distância do centro. */
const RISCOS_DO_VIDRO: readonly (readonly [number, number, number])[] = [
  [Math.sin(0.5), Math.cos(0.5), 1.6],
  [Math.sin(2.3), Math.cos(2.3), -0.8],
  [Math.sin(1.1), Math.cos(1.1), -3.1],
  [Math.sin(2.8), Math.cos(2.8), 3.4],
]

/** O manômetro de latão: a haste, a caixa e o mostrador, com o ponteiro no alto (cheio) ou no zero (vazio). */
function porOManometro(q: Praca, t: Tintas, estado: EstadoDoJato, semente: number): void {
  const topo = TANQUE.z + Math.sqrt(TANQUE.raio * TANQUE.raio - MANOMETRO.a * MANOMETRO.a)
  const latao: Metal = { tons: t.latao, brilho: 0.9, ferrugem: 0.05 }
  const haste = novoEixo(q.olhar, lugar(q, MANOMETRO.ao, MANOMETRO.a, topo - 1), [0, 0, 1])
  porOTorneado(q, haste, [{ de: 0, ate: 1.6, r0: 2.6, r1: 2.4, anel: true }, { de: 1.4, ate: MANOMETRO.haste + 1, r0: 1.25, r1: 1.25 }], latao, semente, { altura: 2, forca: 0.32 })
  const centro = lugar(q, MANOMETRO.ao - 1.2, MANOMETRO.a, topo + MANOMETRO.haste + 1)
  const e = novoEixo(q.olhar, centro, rumo(q, -0.34, 0, 0.94))
  porOTorneado(q, e, [{ de: -1.8, ate: 1.2, r0: MANOMETRO.raio, r1: MANOMETRO.raio, anel: true }], latao, semente + 3, { altura: 3, forca: 0.34 })
  const cara = secao(e, 1.3, MANOMETRO.cara)
  if (cara === null) return
  const ver = olharOTronco(e, 1, 1.3, MANOMETRO.cara, MANOMETRO.cara)
  const ponteiro = (estado === 'cheio' ? 38 : -128) * GRAUS
  const [pl, pu] = [Math.sin(ponteiro), Math.cos(ponteiro)]
  por(q, cara, (X, Y, s, p) => {
    ver(X, Y)
    const { l, u } = NO_TORNO
    const r = modulo(l, u)
    let tom = 0.3 - 0.1 * passoSuave(3.6, MANOMETRO.cara, r) + batida(l * 2.4, u * 2.4, p) * 0.4
    // A escala: sete traços na volta de baixo para cima, e a faixa vinho no fim dela.
    if (r > 3.3 && r < 4.4) {
      const volta = Math.atan2(l, u)
      if (Math.abs(volta) < 2.4) {
        const traco = Math.abs(((volta + 2.4) / 0.8) % 1 - 0.5)
        tom -= 0.2 * passoSuave(0.16, 0.06, 0.5 - traco)
      }
    }
    // O ponteiro e o pino do meio.
    const ao = l * pl + u * pu
    const deTraves = Math.abs(l * pu - u * pl)
    if (ao > -0.8 && ao < 4.1) tom -= 0.34 * passoSuave(0.42, 0.18, deTraves)
    tom -= 0.3 * passoSuave(0.9, 0.5, r)
    tingir(s, t.mostrador, tom)
  }, { contorno: 0.3, semente: semente + 6 })
}

// ---------- o bico ----------

function eixoDoBico(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, BICO.de, 0, TANQUE.z), rumo(q, DEITA, 0, BICO.sobe))
}

/** O bico com a sobra de comprimento da pegada, que entra no tubo fino. */
function gomosDoBico(sobra: number): Gomo[] {
  const anda = (s: number): number => s + sobra * Math.min(1, Math.max(0, (s - ESTICA[0]) / (ESTICA[1] - ESTICA[0])))
  const aletas = ALETAS.map((em): Gomo => {
    const r = 10.8 - ((em - 6.3) * (10.8 - 5)) / (42 - 6.3) + SAI_A_ALETA
    return { de: em - 0.85, ate: em + 0.85, r0: r, r1: r - 0.3, anel: true }
  })
  return [...GOMOS_DO_BICO.map((g) => ({ ...g, de: anda(g.de), ate: anda(g.ate) })), ...aletas]
}

/** O raio do bico em `s` (com a sobra). */
function raioDoBico(s: number, sobra: number): number {
  const fim = COMPRIMENTO_DO_BICO + sobra
  if (s > fim - 6.6) return 5.6
  if (s > 42) return 5 - ((s - 42) * 0.7) / (fim - 6.6 - 42)
  return 10.8 - ((s - 6.3) * 5.8) / 35.7
}

function porOBico(q: Praca, t: Tintas, estado: EstadoDoJato, sobra: number, semente: number): void {
  const e = eixoDoBico(q, q.olhar)
  const fim = COMPRIMENTO_DO_BICO + sobra
  porOTorneado(q, e, gomosDoBico(sobra), t.bico, semente, { altura: 5, forca: 0.34 })
  // Os parafusos do flange, os que se veem.
  parafusosNaFace(q, e, 2.6, 12.2, [-2.1, -1.05, 0, 1.05, 2.1, 3.14], 0.85, t.bico.tons, semente + 20)
  porAcrosta(q, e, fim, estado, semente + 30)
  porOFuro(q, e, fim, BICO.alma, t.bico.tons, semente + 40)
}

/** A borra do composto na ponta do bico: cheia na beira da boca e escorrida para baixo pelo lado de fora. */
function porAcrosta(q: Praca, e: Eixo, fim: number, estado: EstadoDoJato, semente: number): void {
  const de = fim - 14
  const forma = uniaoDe([tronco(e, de, fim - 6.4, 5, 4.4), tronco(e, fim - 6.6, fim, 5.2, 5.6)])
  const ver = olharOTronco(e, de, fim, 5.6, 5.6)
  const cheio = estado === 'cheio'
  por(q, { b: forma.b, d: (x, y) => forma.d(x, y) + 0.3 }, (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u, face } = NO_TORNO
    const emVolta = Math.atan2(l, -u) * 5.2
    const desce = -u
    const lingua = ruido(emVolta * 0.2 + p.su, 4.1)
    // Em cima a borra é só um fio na beira; embaixo ela escorre em línguas pelo lado de fora.
    const vai = 1.4 + 10 * passoSuave(-1.5, 4, desce) * (0.45 + 0.8 * lingua)
    const tom = 0.3 + 0.12 * ((l * e.luz[1] + u * e.luz[2]) / 5.6) + ruido(ao * 0.4, emVolta * 0.4 + p.sv) * 0.06
    const cor = cheio ? ROXO : ROXO_SECO
    for (let i = 0; i < 3; i += 1) s[i] = cor[i] * (0.62 + tom)
    // Na face do lábio, só a beira de baixo, de onde o pingo cai: o resto do aro fica no metal, claro em volta do furo.
    s[5] = face === 1 ? (cheio ? 0.62 : 0.46) * passoSuave(-2.4, -4.4, u + lingua * 0.8) : (cheio ? 0.78 : 0.62) * passoSuave(vai, vai * 0.35, fim - ao) * (0.5 + 0.5 * passoSuave(-3, 2, desce))
  }, { contorno: 0, semente })
}

/** O pingo pendurado na beira da boca: o pescoço e a gota, com o reflexo pequeno em cima. */
function porOPingo(q: Praca, t: Tintas, sobra: number, semente: number): void {
  const e = eixoDoBico(q, q.olhar)
  const fim = COMPRIMENTO_DO_BICO + sobra
  const preso = noEspaco(e, fim - 0.2, 0.4, -5.2)
  const gota: Vetor = [preso[0] + e.F[0] * 0.8, preso[1] + e.F[1] * 0.8, preso[2] - 3.1]
  const [x0, y0] = aparece(q.olhar, preso)
  const [x1, y1] = aparece(q.olhar, gota)
  const forma = uniaoDe([capsula(x0, y0, x1, y1, 0.85), bola(q.olhar, gota, 1.75)])
  por(q, forma, (X, Y, s) => {
    const dx = X - x1 + 0.6
    const dy = (Y - y1 + 0.7) / (q.olhar === 1 ? 1.4 : 1)
    tingir(s, t.roxo, 0.2 + 0.42 * passoSuave(0.9, 0.15, modulo(dx, dy)) - 0.1 * passoSuave(0, 1.6, X - x1 + Y - y1))
  }, { bisel: 0.9, contorno: 0.34, semente, projeta: projetada(2, 0.34, 0.8) })
}

/** A poça no chão embaixo da boca: fresca e funda no cheio, seca e rachada no vazio. */
function porAPoca(q: Praca, t: Tintas, estado: EstadoDoJato, sobra: number, semente: number): void {
  const e = eixoDoBico(q, 0)
  const [x, y] = aparece(0, noEspaco(e, COMPRIMENTO_DO_BICO + sobra + 0.6, 0.6, 0))
  const bolha = uniaoDe([elipse(x - 0.4, y + 0.6, 4.6, 3.6), elipse(x - 3.4, y - 1.6, 2.2, 1.9), elipse(x + 3.2, y + 2.6, 1.8, 1.5)])
  const forma: Forma = { b: bolha.b, d: (X, Y) => bolha.d(X, Y) + ruido(X * 0.7, Y * 0.7) * 0.7 }
  const cheio = estado === 'cheio'
  por(q, forma, (X, Y, s, p) => {
    const dentro = -forma.d(X, Y)
    if (cheio) {
      tingir(s, t.roxo, 0.13 + 0.1 * passoSuave(0.2, 1.4, dentro) * passoSuave(0.4, -0.4, ruido(X * 0.5 + p.su, Y * 0.9)))
      s[5] = 0.86
      return
    }
    tingir(s, t.roxo, 0.12 + 0.14 * passoSuave(0.8, 0, dentro) - 0.1 * passoSuave(0.1, 0, Math.abs(ruido(X * 0.9 + p.su, Y * 0.9 + p.sv))))
    s[5] = 0.66
  }, { contorno: 0, semente })
}

// ---------- a mangueira ----------

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
}

/** A curva macia que passa pelos pontos. */
function curva(pontos: readonly Vetor[], passos = 6): Vetor[] {
  const ultimo = pontos.length - 1
  const saida: Vetor[] = []
  for (let i = 0; i < ultimo; i += 1) {
    const [p0, p1, p2, p3] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(ultimo, i + 2)]]
    const em = (j: 0 | 1 | 2, t: number): number => catmull(p0[j], p1[j], p2[j], p3[j], t)
    for (let j = 0; j < passos; j += 1) saida.push([em(0, j / passos), em(1, j / passos), em(2, j / passos)])
  }
  saida.push(pontos[ultimo])
  return saida
}

/**
 * A mangueira canelada: sai do tampo de trás pelo bocal de ferro, desce ao chão e faz o S até o engate de latão. As
 * caneluras andam com ela nas curvas, acesas na crista do lado da luz e fundas no vão.
 */
function porAMangueira(q: Praca, t: Tintas, beira: number, semente: number): void {
  const caminho = curva([...CAMINHO_DA_MANGUEIRA.slice(0, -1), [beira + 2, CAMINHO_DA_MANGUEIRA[CAMINHO_DA_MANGUEIRA.length - 1][1], MANGUEIRA.raio]])
  const naVista = caminho.map(([ao, a, z]) => aparece(q.olhar, lugar(q, ao, a, z)))
  const n = naVista.length
  const ate = [0]
  for (let i = 1; i < n; i += 1) ate.push(ate[i - 1] + modulo(naVista[i][0] - naVista[i - 1][0], naVista[i][1] - naVista[i - 1][1]))
  const X0 = Float64Array.from(naVista, (p) => p[0])
  const Y0 = Float64Array.from(naVista, (p) => p[1])
  // O bocal no tampo de trás.
  const bocal = novoEixo(q.olhar, lugar(q, TANQUE.tras + 1.4, CAMINHO_DA_MANGUEIRA[0][1], CAMINHO_DA_MANGUEIRA[0][2] + 0.6), rumo(q, -1, 0.3, -0.6))
  porOTorneado(q, bocal, [{ de: -1, ate: 2.4, r0: 4.6, r1: 4.6, anel: true }], { tons: t.ferro, brilho: 0.8, ferrugem: 0.4 }, semente, { altura: 2, forca: 0.32 })
  const r = MANGUEIRA.raio
  // A luz da mangueira na tela: a beira de cima à esquerda acende.
  const [lx, ly] = [-0.62, -0.62]
  por(q, cadeia(naVista, r), (x, y, s, p) => {
    let menor = Infinity
    let aoLongo = 0
    let deTraves = 0
    let rumoX = 1
    let rumoY = 0
    for (let i = 1; i < n; i += 1) {
      const dx = X0[i] - X0[i - 1]
      const dy = Y0[i] - Y0[i - 1]
      const l2 = dx * dx + dy * dy || 1e-9
      const px = x - X0[i - 1]
      const py = y - Y0[i - 1]
      let h = (px * dx + py * dy) / l2
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const [qx, qy] = [px - dx * h, py - dy * h]
      const d2 = qx * qx + qy * qy
      if (d2 >= menor) continue
      menor = d2
      aoLongo = ate[i - 1] + h * (ate[i] - ate[i - 1])
      const l = Math.sqrt(l2)
      deTraves = (qy * dx - qx * dy) / l
      rumoX = dx / l
      rumoY = dy / l
    }
    const q2 = Math.max(-1, Math.min(1, deTraves / r))
    // O lado da luz é o da normal que olha para cima à esquerda.
    const normalX = -rumoY
    const normalY = rumoX
    const paraALuz = (normalX * lx + normalY * ly) * q2
    const roda = Math.sqrt(1 - q2 * q2)
    const crista = Math.sin((aoLongo / MANGUEIRA.passo) * Math.PI * 2 + q2 * 0.6)
    const gasta = 0.7 + 0.3 * ruido(aoLongo * 0.08 + p.su, 1.7)
    let tom = 0.16 + 0.2 * roda + 0.14 * paraALuz + 0.13 * crista * roda * gasta
    tom += pincelada(aoLongo * 1.1, deTraves * 2, p) * 0.4
    tingir(s, t.lona, tom)
    sujar(s, ESCURO_DA_FORJA, 0.3 * passoSuave(-0.1, 0.5, ruido(aoLongo * 0.05 + p.sv, 3.3)))
  }, { bisel: r * 0.6, contorno: 0.32, semente: semente + 3, projeta: projetada(2.6, 0.36, 1) })
  // O engate de latão na ponta, deitado no chão e virado para a beira.
  const [ao1, a1] = [beira + 2, CAMINHO_DA_MANGUEIRA[CAMINHO_DA_MANGUEIRA.length - 1][1]]
  const engate = novoEixo(q.olhar, lugar(q, ao1 + 3.4, a1, MANGUEIRA.raio), rumo(q, -1, 0, 0))
  porOTorneado(q, engate, [{ de: 0, ate: 2.6, r0: 4, r1: 4, anel: true }, { de: 2.4, ate: 5.2, r0: 3.6, r1: 3.4 }], { tons: t.latao, brilho: 0.9, ferrugem: 0.05 }, semente + 8, { altura: 1.2, forca: 0.32 })
}

// ---------- a peça ----------

/** O conjunto, na ordem em que cada vista o empilha. */
function porOConjunto(q: Praca, t: Tintas, estado: EstadoDoJato, sobra: number, beira: number): void {
  const { deTraves, sul } = ladosDaTela(q)
  const norte: 1 | -1 = sul === 1 ? -1 : 1
  const zDaForquilha = TANQUE.z + (FORQUILHA.ao - BICO.de) * BICO.sobe - raioDoBico((FORQUILHA.ao - BICO.de) / DEITA, sobra)
  const roda = (lado: 1 | -1): void => {
    porOToco(q, lado, t, 72000 + (lado + 1) * 10)
    porARoda(q, lado, t, 72020 + (lado + 1) * 10)
  }
  const cima = (): void => {
    porOTanque(q, t, 72100)
    porOManometro(q, t, estado, 72200)
    porOVisor(q, t, estado, 72300)
  }
  const frente = (): void => {
    porAForquilha(q, t, zDaForquilha, 72400)
    porOBico(q, t, estado, sobra, 72500)
    if (estado === 'cheio') porOPingo(q, t, sobra, 72600)
  }
  porAPoca(q, t, estado, sobra, 72650)
  if (q.olhar === 1 && deTraves) {
    // A mangueira fica do lado sul do tanque: na meia-volta, ela passa para trás dele.
    if (norte === 1) porAMangueira(q, t, beira, 72700)
    roda(norte)
    porOCarrinho(q, t, 72800)
    frente()
    cima()
    roda(sul)
    if (sul === 1) porAMangueira(q, t, beira, 72700)
    return
  }
  if (q.olhar === 1 && q.uy < 0) {
    // O bico vai para longe: ele primeiro, o tanque e a mangueira na frente.
    frente()
    roda(-1)
    roda(1)
    porOCarrinho(q, t, 72800)
    cima()
    porAMangueira(q, t, beira, 72700)
    return
  }
  porAMangueira(q, t, beira, 72700)
  roda(-1)
  roda(1)
  porOCarrinho(q, t, 72800)
  if (q.olhar === 1) {
    cima()
    frente()
    return
  }
  frente()
  cima()
}

/** O retângulo arrastado do pé até a altura `z`, para onde a sombra cai. */
function arrastado([x0, y0, x1, y1]: Caixa, z: number): Forma {
  const [dx, dy] = [SOMBRA_X * z, SOMBRA_Y * z]
  return poligono([[x0, y0], [x1, y0], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x0 + dx, y1 + dy], [x0, y1]])
}

/** As sombras no chão: as rodas, as selas, o tanque, o bico lá no alto, a forquilha e a mangueira. */
function sombrasDoJato(p: Planta, k: number, sobra: number, beira: number): Sombra[] {
  const sombras: Sombra[] = []
  for (const lado of [-1, 1]) {
    const a: DeAte = lado > 0 ? [RODA.dentro, RODA.dentro + RODA.largura] : [-RODA.dentro - RODA.largura, -RODA.dentro]
    const [x0, y0, x1, y1] = naPlanta(p, [RODA.ao - 4, RODA.ao + 4], a)
    sombras.push(contato(naEscala(caixa(x0, y0, x1, y1, 1.5), k), 0.48))
    sombras.push({ forma: naEscala(arrastado(naPlanta(p, [RODA.ao - RODA.raio, RODA.ao + RODA.raio], a), 20), k), z: 0, suave: 1.8 * k, forca: 0.26 })
  }
  for (const ao of SELAS) {
    const [x0, y0, x1, y1] = naPlanta(p, [ao - 3.4, ao + 3.4], [-LONGARINA.fora, LONGARINA.fora])
    sombras.push(contato(naEscala(caixa(x0, y0, x1, y1, 1), k), 0.44))
  }
  const tanque = naPlanta(p, [TANQUE.tras + 2, TANQUE.tras + COMPRIMENTO_DO_TANQUE - 2], [-TANQUE.raio + 3, TANQUE.raio - 3])
  sombras.push({ forma: naEscala(arrastado(tanque, 46), k), z: 0, suave: 5 * k, forca: 0.36 })
  const fim = COMPRIMENTO_DO_BICO + sobra
  const bico = sombraDoEixo(eixoDoBico(p, 0), [[0, 13], [6.5, 10.8], [42, 5], [fim - 6, 4.4], [fim, 5.6]])
  sombras.push({ forma: naEscala(bico, k), z: 0, suave: 3 * k, forca: 0.3 })
  const [x0, y0, x1, y1] = naPlanta(p, [FORQUILHA.ao - 4.5, FORQUILHA.ao + 4.5], [-FORQUILHA.meia, FORQUILHA.meia])
  sombras.push(contato(naEscala(caixa(x0, y0, x1, y1, 1), k), 0.36))
  const chao = curva([...CAMINHO_DA_MANGUEIRA.slice(2, -1), [beira + 2, CAMINHO_DA_MANGUEIRA[CAMINHO_DA_MANGUEIRA.length - 1][1], 0]]).map(([ao, a]): Ponto => {
    const [x, y] = lugar(p, ao, a, 0)
    return [x + 0.6, y + 0.5]
  })
  sombras.push(contato(naEscala(cadeia(chao, MANGUEIRA.raio + 0.6), k), 0.42))
  return sombras
}

/** O canhão de jato inteiro, cheio ou vazio. */
export function canhaoDeJatoNo(estado: EstadoDoJato): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w / LARGURA, c.h / ALTURA)
    const sobra = Math.max(0, c.w / k - LARGURA)
    const t: Tintas = {
      tanque: { tons: tonsDoMetal(c.m.tanque.rgb), brilho: 0.82, ferrugem: 0.24, mossas: MOSSAS_DO_TANQUE },
      bico: { tons: tonsDoMetal(c.m.corpo.rgb), brilho: 0.95, ferrugem: 0.2 },
      ferro: tonsDe(materialDaPeca('ferro').rgb),
      latao: tonsDoMetal(materialDaPeca('latao').rgb),
      roxo: tonsDe(ROXO, [1, 1, 1], 0.25),
      lona: tonsDe(LONA, [0.95, 0.9, 0.96], 0.4),
      mostrador: tonsDe(MOSTRADOR, [1, 0.97, 0.94], 0.3),
    }
    const beira = -LARGURA / 2 - sobra / 2
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: -sobra / 2 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          const q: Praca = { ...planta, k, pecas, olhar }
          porOConjunto(q, t, estado, sobra, beira + sobra / 2)
          return pecas
        },
        sombras: sombrasDoJato(planta, k, sobra, beira + sobra / 2),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

export const montarCanhaoDeJato: MontarMovel = canhaoDeJatoNo('cheio')
