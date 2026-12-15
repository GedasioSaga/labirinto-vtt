/**
 * CANHÃO DE MURALHA (14/12/2026, as peças de torre militar em ruína). Um cano de ferro de duas casas, a boca para a
 * direita, grosso na culatra e fino na boca, com três anéis fundidos, o botão da culatra e a tulipa queimada; ele descansa
 * pelos munhões numa carreta baixa de duas pranchas grossas em degraus, com quatro rodinhas de ferro e uma argola de cada
 * lado. O escovão fica atravessado na rabeira, encostado atrás da culatra.
 *
 * VERSÕES: `pronto` (a primeira, aqui), com a corda de recuo enrolada no chão, atrás; e `recuado`
 * (`versoes/canhaoDeMuralhaVersoes.ts`), o conjunto meia casa para trás, a corda esticada das argolas até a muralha e a
 * fuligem em leque no chão, na frente da boca. As duas saem de `canhaoDeMuralhaNo`. MATERIAIS: `cano` (o ferro do cano) e
 * `carreta` (a madeira); as rodas, as chapas e as argolas são sempre de ferro.
 *
 * ESCALA: o desenho é feito em 168 x 84 (3 x 1,5 casas) e acompanha o lado mais apertado, centrado; o comprimento que
 * sobra vai para o CANO, e a carreta guarda a forma.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): na 3/4 o cano sobe dois terços
 * de casa, as rodas do lado de cá aparecem redondas e, virado para quem olha, a boca aparece inteira. A peça lê `c.giro` e
 * `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { cadeia, caixa, capsula, elipse, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import { aparece, argola, bola, dePe, ladosDaTela, lugar, naPlanta, noEspaco, novoEixo, NO_TORNO, olharOTronco, porAFrente, porOFuro, porOTampo, porOTorneado, projetada, rumo, secao, sombraDoEixo, tronco, type DeAte, type Eixo, type Gomo, tonsDoMetal, type Metal, type Mossa, type PinturaDaFace, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { LUZ, montarNasDuasVistas, naTela, uniaoDe, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 168
const ALTURA = 84
/** Quanto o conjunto anda para trás no tiro: meia casa. */
const RECUO = 28

/** O cano: onde fica a boca, o comprimento, quanto ele aponta para cima (o seno), os munhões (a contar da culatra) e a altura. */
const CANO = { boca: 81, comprimento: 116, sobe: 0.15, munhao: 50, altura: 37, alma: 7.2 } as const
const DEITA = Math.sqrt(1 - CANO.sobe * CANO.sobe)
/** Onde ficam os munhões na carreta. */
const MUNHAO = CANO.boca - (CANO.comprimento - CANO.munhao) * DEITA
/** Daqui para a frente o cano estica quando sobra comprimento; até aqui ele guarda a forma. */
const ESTICA: DeAte = [47.5, 104]
/** O cano da culatra para a boca: o pescoço do botão, o fundo redondo, os três anéis, a bolada que afina e a tulipa. */
const GOMOS: readonly Gomo[] = [
  { de: -7.5, ate: -2, r0: 4.6, r1: 6.4 },
  { de: -3, ate: 0.5, r0: 10, r1: 15.4 },
  { de: 0.5, ate: 4.5, r0: 16.4, r1: 19.2 },
  { de: 4, ate: 13.5, r0: 22.4, r1: 22.4, anel: true },
  { de: 13, ate: 40.5, r0: 19.4, r1: 18.1 },
  { de: 40, ate: 47.5, r0: 20.4, r1: 20.4, anel: true },
  { de: 47, ate: 84.5, r0: 16.8, r1: 14.3 },
  { de: 84, ate: 90.5, r0: 16.3, r1: 16.3, anel: true },
  { de: 90, ate: 104.5, r0: 13.2, r1: 11.7 },
  { de: 104, ate: 111.5, r0: 11.6, r1: 13.6 },
  { de: 111, ate: 116, r0: 14.3, r1: 13.2, anel: true },
]
const BOTAO = { em: -8.8, raio: 6 } as const
const OUVIDO = 26
/** Amassados de estilhaço: onde ao comprido, o ângulo a contar do alto e o raio. */
const MOSSAS: readonly Mossa[] = [[33, 0.5, 3.4], [58, -0.24, 2.6], [64, -0.02, 3.6], [98, 0.42, 2.2]]

/** As pranchas da carreta: a beira de dentro e a de fora, e os degraus, da rabeira para a frente (de, até, altura). */
const PRANCHA: DeAte = [20.8, 30.8]
const DEGRAUS: readonly (readonly [number, number, number])[] = [
  [-54, -35, 13.5],
  [-35, -18, 21.5],
  [-18, -2, 30],
  [-2, 33, 38.5],
]
const PE_DA_PRANCHA = 4.5
const LEITO = { de: -51, ate: 31, meia: 21, z: 7.5 } as const
const RODA = { raio: 9.8, dentro: 31.6, fora: 38.4, cubo: 3.2, ponta: 40.6 } as const
const EIXOS_DAS_RODAS: readonly number[] = [-42, 20]
const ARGOLA = { ao: -26, z: 15.6, raio: 4.6, fio: 1.2 } as const

/** O escovão atravessado na rabeira: as duas pontas (ao, a, z), o cabo e a cabeça. */
const ESCOVAO = { de: [-49, -41, 22.6], ate: [-45.4, 41, 15.6], cabo: 1.7, cabeca: 5.3, ateACabeca: 16.5, emenda: 35 } as const

const RAIO_DA_CORDA = 2
/** O rolo de corda no chão: o meio e o raio da volta de fora. */
const ROLO = { ao: -69.4, a: 3, raio: 11.9 } as const

// ---------- as cores ----------

const TINTA_DA_MADEIRA: Rgb = [0.94, 0.84, 0.8]
/** Quanto a madeira velha perde da cor para o cinza da própria luz. */
const CINZA_DA_MADEIRA = 0.22

function tonsDaMadeira(cor: Rgb): EscalaDeTons {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const velha = (i: 0 | 1 | 2): number => cor[i] + (cinza - cor[i]) * CINZA_DA_MADEIRA
  return tonsDe([velha(0), velha(1), velha(2)], TINTA_DA_MADEIRA, 0.3)
}

/** A corda: cânhamo sujo de graxa, e o escuro entre os fios da torção. */
const CORDA: Rgb = [0xa3, 0x91, 0x76]
const TORCAO: Rgb = [0x66, 0x56, 0x4c]
/** A pele de carneiro do escovão, encardida de pólvora. */
const PELE: Rgb = [0x9a, 0x8e, 0x7e]

interface Tintas {
  readonly cano: Metal
  readonly madeira: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly pele: EscalaDeTons
}

// ---------- o referencial ----------

/** Quanto uma face de pé virada para a culatra olha para a luz. */
function luzDaCulatra(q: Planta): number {
  return -(LUZ[0] * q.ux + LUZ[1] * q.uy)
}

// ---------- a carreta ----------

/** A prancha: veio comprido no rumo da peça, rachas finas e a madeira cansada. `v` = de través no veio. */
function veio(tons: EscalaDeTons, ao: number, v: number, tom: number, s: Float32Array, p: Parameters<Pintura>[3]): void {
  const racha = ruido(ao * 0.034 + p.sv, v * 0.62 + p.su)
  const t = tom + pincelada(ao * 1.2, v * 2.1, p) * 0.95 + ruido(ao * 0.07 + p.su, v * 1.5 + p.sv) * 0.09 - 0.2 * passoSuave(0.27, 0.34, racha)
  tingir(s, tons, t)
}

/** Uma cabeça de ferro redonda em cima de uma face deitada. */
function porACavilha(q: Praca, ao: number, a: number, z: number, raio: number, tom: number, ferro: EscalaDeTons, semente: number): void {
  const [x, y] = aparece(q.olhar, lugar(q, ao, a, z + 0.8))
  por(q, elipse(x, y, raio, raio), (_X, _Y, s) => tingir(s, ferro, tom), { bisel: raio * 0.9, contorno: 0.28, semente, projeta: projetada(1.4, 0.4, 0.8) })
}

function porARoda(q: Praca, ao: number, lado: 1 | -1, ferro: EscalaDeTons, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, ao, lado * RODA.dentro, RODA.raio), rumo(q, 0, lado, 0))
  const largura = RODA.fora - RODA.dentro
  const ponta = RODA.ponta - RODA.dentro
  const banda: Metal = { tons: ferro, brilho: 0.8, ferrugem: 0.22 }
  // Um filete de cada lado da banda, que é por onde ela roda.
  porOTorneado(q, e, [{ de: 0, ate: largura, r0: RODA.raio, r1: RODA.raio }, { de: 1.5, ate: largura - 1.5, r0: RODA.raio - 0.9, r1: RODA.raio - 0.9, tom: -0.06 }], banda, semente, { altura: 5, forca: 0.3 })
  if (e.D[0] > 0.5) {
    const ver = olharOTronco(e, largura - 1, largura, RODA.raio, RODA.raio)
    const face = secao(e, largura, RODA.raio)
    if (face !== null)
      por(
        q,
        face,
        (X, Y, s, p) => {
          ver(X, Y)
          const { l, u } = NO_TORNO
          const r = modulo(l, u)
          const paraALuz = (l * e.luz[1] + u * e.luz[2]) / Math.max(r, 0.6)
          let t = 0.2 + batida(l * 2, u * 2, p) * 0.8
          if (r > 7) t += 0.16 + 0.14 * paraALuz
          else if (r > 6.1) t -= 0.12
          else if (r > 2.9) {
            // Cinco janelas na alma da roda: os raios curtos entre elas pegam luz.
            const raioDaRoda = Math.cos(5 * (Math.atan2(u, l) + 0.35))
            t += 0.05 * paraALuz - 0.2 * passoSuave(0.1, -0.35, raioDaRoda) * passoSuave(2.9, 3.6, r) * passoSuave(6.1, 5.5, r)
          }
          tingir(s, ferro, t)
          sujar(s, FERRUGEM, 0.5 * escorrido(l * 2, -u * 1.5, 0.42, p))
        },
        { bisel: 0.8, contorno: 0.32, semente: semente + 4 },
      )
  }
  porOTorneado(q, e, [{ de: largura - 0.5, ate: ponta, r0: RODA.cubo, r1: RODA.cubo * 0.86 }], { tons: ferro, brilho: 0.8, ferrugem: 0.3 }, semente + 6, { altura: 1.4, forca: 0.3 })
}

/** O eixo de madeira que atravessa de uma roda à outra. */
function porOEixo(q: Praca, ao: number, madeira: EscalaDeTons, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, ao, -RODA.dentro - 1, RODA.raio), rumo(q, 0, 1, 0))
  porOTorneado(q, e, [{ de: 0, ate: RODA.dentro * 2 + 2, r0: 3.2, r1: 3.2, tom: -0.04 }], { tons: madeira, brilho: 0.46, ferrugem: 0 }, semente, { altura: 4, forca: 0.3 })
}

/** O leito entre as pranchas: tábuas atravessadas, no escuro, com a graxa que pinga do cano. */
function porOLeito(q: Praca, madeira: EscalaDeTons, semente: number): void {
  const a: DeAte = [-LEITO.meia, LEITO.meia]
  const ao: DeAte = [LEITO.de, LEITO.ate]
  porAFrente(q, ao, a, [3, LEITO.z], (x, y, _z, s, p) => veio(madeira, y, x, 0.1, s, p), { contorno: 0.3, semente })
  porOTampo(q, ao, a, LEITO.z, (x, y, _z, s, p) => {
    const tabua = (x - LEITO.de) / 11.8
    const daFresta = Math.abs(tabua - Math.round(tabua)) * 11.8
    veio(madeira, y, x + Math.floor(tabua) * 17, 0.2 - 0.16 * passoSuave(1.2, 0.2, daFresta) - 0.07 * passoSuave(14, 2, Math.abs(y)), s, p)
  }, { contorno: 0.3, semente: semente + 1 })
}

/** A prancha de um lado: a face comprida (na 3/4), os degraus e as cavilhas. */
function porAPrancha(q: Praca, lado: 1 | -1, { madeira, ferro }: Tintas, semente: number): void {
  const a: DeAte = lado > 0 ? PRANCHA : [-PRANCHA[1], -PRANCHA[0]]
  const meio = (a[0] + a[1]) / 2
  const { deTraves } = ladosDaTela(q)
  const paraTras = luzDaCulatra(q)
  if (q.olhar === 1 && deTraves) {
    const sul = naPlanta(q, [0, 1], a)[3]
    const naFace = (ao: number, z: number): Ponto => [lugar(q, ao, 0, 0)[0], sul - z]
    const perfil = DEGRAUS.flatMap(([de, ate, z]): Ponto[] => [naFace(de, z), naFace(ate, z)])
    // O pé da prancha tem um rebaixo entre as rodas.
    const pe = [[33, PE_DA_PRANCHA], [7, PE_DA_PRANCHA], [2, 8.5], [-27, 8.5], [-32, PE_DA_PRANCHA], [-54, PE_DA_PRANCHA]].map(([ao, z]) => naFace(ao, z))
    const pintura: PinturaDaFace = (ao, _a, z, s, p) => {
      // Duas tábuas encavilhadas, uma em cima da outra.
      const daEmenda = Math.abs(z - 20.5 - ruido(ao * 0.05, 8.3) * 1.2)
      const alto = ao < -35 ? 13.5 : ao < -18 ? 21.5 : ao < -2 ? 30 : 38.5
      veio(madeira, ao, z, 0.2 + 0.07 * passoSuave(5, 0.8, alto - z) - 0.15 * passoSuave(1.2, 0.2, daEmenda) - 0.06 * passoSuave(11, 5, z), s, p)
    }
    por(q, poligono([...perfil, ...pe]), dePe(q, sul, pintura), { bisel: 0.8, contorno: 0.32, semente, projeta: projetada(5, 0.3, 2) })
    for (const [ao, z] of [[-45, 8.4], [-8, 14], [-8, 25], [28, 11], [28, 31]] as const) {
      const [x, y] = naFace(ao, z)
      por(q, elipse(x, y, 1.8, 1.8), (_X, _Y, s) => tingir(s, ferro, 0.28), { bisel: 1.6, contorno: 0.28, semente: semente + 1, projeta: projetada(1, 0.32, 0.7) })
    }
  }
  const fila = DEGRAUS.map((_, i) => i)
  if (q.olhar === 1 && q.uy < -0.5) fila.reverse()
  for (const i of fila) {
    const [de, ate, z] = DEGRAUS[i]
    if (!deTraves) {
      // De frente ou de costas, o que se vê em pé é o topo cortado da madeira: anéis de crescimento, sem veio.
      const abaixo = q.uy < 0 && i > 0 ? DEGRAUS[i - 1][2] : PE_DA_PRANCHA
      if (q.uy < 0 || i === DEGRAUS.length - 1)
        porAFrente(q, [de, ate], a, [abaixo, z], (_ao, y, h, s, p) => {
          const anel = ruido(modulo((y - meio) * 1.4, h - 9) * 0.5 + p.su, 1.7)
          tingir(s, madeira, 0.22 + anel * 0.2 + batida(y * 1.6, h * 1.6, p) * 0.7 - 0.1 * passoSuave(3, 0, h - abaixo))
        }, { contorno: 0.32, semente: semente + 2 + i })
    }
    porOTampo(q, [de, ate], a, z, (ao, y, _z, s, p) => {
      // A quina gasta do degrau, do lado da culatra; e o escuro no pé do degrau seguinte.
      const gasta = passoSuave(2.4, 0.5, ao - de + ruido(y * 0.5 + p.su, 3.1) * 1.6)
      const noPe = i === DEGRAUS.length - 1 ? 0 : passoSuave(5, 0, ate - ao)
      const deFora = passoSuave(1.8, 0.4, Math.min(y - a[0], a[1] - y))
      veio(madeira, ao, y * 1.3, 0.35 + i * 0.035 + gasta * (0.05 + 0.2 * paraTras) - noPe * 0.16 + deFora * 0.05, s, p)
    }, { bisel: 1, contorno: 0.32, semente: semente + 10 + i, projeta: projetada(i === 0 ? 3 : 6, 0.36, 1.6) })
  }
  for (const [ao, degrau] of [[-45.5, 0], [-27, 1], [-9.5, 2], [29, 3]] as const) porACavilha(q, ao, meio, DEGRAUS[degrau][2], 2, 0.34, ferro, semente + 20 + degrau)
}

/** O sobremunhão: a chapa aparafusada em cima da prancha, a meia-cana que prende o munhão e, do lado de fora, a ponta dele. */
function porOSobremunhao(q: Praca, lado: 1 | -1, ferro: EscalaDeTons, semente: number): void {
  const alto = DEGRAUS[3][2]
  const a: DeAte = lado > 0 ? [21.8, 30] : [-30, -21.8]
  const ao: DeAte = [MUNHAO - 13.6, MUNHAO + 13.6]
  porAFrente(q, ao, a, [alto - 0.4, alto + 1.4], (_x, _y, _z, s) => tingir(s, ferro, 0.18), { contorno: 0.26, semente })
  porOTampo(q, ao, a, alto + 1.4, (x, y, _z, s, p) => {
    tingir(s, ferro, 0.28 + batida(x * 1.5, y * 1.5, p))
    sujar(s, FERRUGEM, 0.5 * escorrido(x * 1.4, y * 2, 0.4, p))
  }, { bisel: 0.8, contorno: 0.3, semente: semente + 1, projeta: projetada(1.6, 0.36, 0.9) }, 1)
  for (const volta of [-1, 1]) porACavilha(q, MUNHAO + volta * 10.8, (a[0] + a[1]) / 2, alto + 1.4, 1.9, 0.4, ferro, semente + 3 + volta)
  const e = novoEixo(q.olhar, lugar(q, MUNHAO, lado * 21.2, CANO.altura + 0.6), rumo(q, 0, lado, 0))
  porOTorneado(q, e, [{ de: 0, ate: 9.2, r0: 7.4, r1: 7.4 }], { tons: ferro, brilho: 0.82, ferrugem: 0.4 }, semente + 6, { altura: 2.4, forca: 0.36 })
  porOTorneado(q, e, [{ de: 8.6, ate: 10.8, r0: 4.8, r1: 4.5, tom: 0.06 }], { tons: ferro, brilho: 0.8, ferrugem: 0 }, semente + 9, { altura: 1, forca: 0.3 })
}

/**
 * A argola lateral, pendurada no olhal da prancha (ou puxada para a frente pela corda). `porCima` = a do lado de lá, que
 * sobe com a corda e se vira para quem olha: no ângulo da outra ela aparecia de perfil, como um pino.
 */
function porAArgola(q: Praca, lado: 1 | -1, porCima: boolean, puxada: boolean, ferro: EscalaDeTons, semente: number): void {
  const z = alturaDaArgola(porCima)
  const olhal = lugar(q, ARGOLA.ao, lado * 31.6, z)
  const [x0, y0] = aparece(q.olhar, lugar(q, ARGOLA.ao, lado * 30, z))
  const [x1, y1] = aparece(q.olhar, lugar(q, ARGOLA.ao, lado * 33.6, z))
  const meio: Vetor = puxada ? lugar(q, ARGOLA.ao + 3.8, lado * 33.6, z + 2) : lugar(q, ARGOLA.ao, lado * 33, z - 3.6)
  const aro = argola(q.olhar, meio, rumo(q, 0, porCima ? -lado : lado, puxada ? 0.9 : 0.62), ARGOLA.raio, ARGOLA.fio)
  // A de lá fica um tom abaixo: o que se lê primeiro é a deste lado.
  const [claro, daAltura] = porCima ? [0.42, aparece(q.olhar, meio)[1]] : [0.36, olhal[1]]
  por(q, aro, (X, Y, s, p) => tingir(s, ferro, claro + ruido(X * 0.3 + p.su, Y * 0.3) * 0.2 - 0.02 * (Y - daAltura)), { bisel: 1.1, contorno: 0.34, semente, projeta: projetada(1.6, 0.36, 0.9) })
  por(q, capsula(x0, y0, x1, y1, 1.7), (_X, _Y, s) => tingir(s, ferro, 0.42), { bisel: 1.4, contorno: 0.3, semente: semente + 1 })
}

// ---------- o cano ----------

/** O eixo do cano, com o comprimento a contar da culatra. */
function eixoDoCano(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, MUNHAO - CANO.munhao * DEITA, 0, CANO.altura - CANO.munhao * CANO.sobe), rumo(q, DEITA, 0, CANO.sobe))
}

/** O cano com a sobra de comprimento da pegada, que entra depois do segundo anel. */
function gomosCom(sobra: number): Gomo[] {
  const anda = (s: number): number => s + sobra * Math.min(1, Math.max(0, (s - ESTICA[0]) / (ESTICA[1] - ESTICA[0])))
  return GOMOS.map((g) => ({ ...g, de: anda(g.de), ate: anda(g.ate) }))
}

function porOCano(q: Praca, { cano }: Tintas, { recuado, sobra }: Estado, semente: number): void {
  const e = eixoDoCano(q, q.olhar)
  const boca = CANO.comprimento + sobra
  const metal: Metal = { ...cano, fogo: { em: boca, alcance: 30, forca: cano.fogo?.forca ?? 0.5 } }
  const botao = (): void => {
    const onde = noEspaco(e, BOTAO.em, 0, 0)
    const [x, y] = aparece(q.olhar, onde)
    por(q, bola(q.olhar, onde, BOTAO.raio), (X, Y, s, p) => tingir(s, metal.tons, 0.22 - ((X - x) * 0.5 + (Y - y) * 0.34) * 0.034 + 0.4 * passoSuave(3.4, 0.6, modulo(X - x + 1.9, (Y - y + 1.7) * (q.olhar === 1 ? 0.72 : 1))) + batida(X * 2, Y * 2, p) * 0.5), { bisel: 3, contorno: 0.34, semente: semente + 30, projeta: projetada(9, 0.3, 2) })
  }
  // Só de frente para quem olha o botão fica atrás do cano; nos outros giros a sombra do cano não pode apagá-lo.
  const escondido = e.D[0] > 0.5
  if (escondido) botao()
  // O munhão entre o cano e a prancha.
  const pino = novoEixo(q.olhar, lugar(q, MUNHAO, -22, CANO.altura), rumo(q, 0, 1, 0))
  porOTorneado(q, pino, [{ de: 0, ate: 44, r0: 5.4, r1: 5.4 }], { ...cano, ferrugem: 0.1, mossas: undefined }, semente + 32, { altura: 6, forca: 0.3 })
  porOTorneado(q, e, gomosCom(sobra), metal, semente, { altura: 17, forca: 0.36 })
  // O ouvido: a chapinha e o furo por onde se dá fogo, com a fuligem que sai dele.
  const ouvido = novoEixo(q.olhar, noEspaco(e, OUVIDO, 0, 18.9), e.U)
  const chapinha = secao(ouvido, 0, 3)
  const furo = secao(ouvido, 0.4, 1.15)
  if (chapinha !== null && furo !== null) {
    por(q, chapinha, (_X, _Y, s) => tingir(s, metal.tons, 0.44), { bisel: 1, contorno: 0.26, semente: semente + 40 })
    por(q, furo, (_X, _Y, s) => tingir(s, metal.tons, 0), { contorno: 0.2, semente: semente + 41 })
  }
  if (recuado) porAFuligemDoLabio(q, e, gomosCom(sobra), boca, metal.tons, semente + 44)
  porOFuro(q, e, boca, CANO.alma, metal.tons, semente + 42)
  if (!escondido) botao()
}

// ---------- o escovão ----------

/** O escovão entre `de` e `ate` (px ao comprido): o cabo, a virola e a cabeça de pele de carneiro. */
function porOEscovao(q: Praca, { madeira, ferro, pele }: Tintas, [de, ate]: DeAte, semente: number): void {
  const p0 = lugar(q, ...ESCOVAO.de)
  const p1 = lugar(q, ...ESCOVAO.ate)
  const e = novoEixo(q.olhar, p0, [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]])
  const inteiro = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
  const comeca = Math.max(de, ESCOVAO.ateACabeca)
  const acaba = Math.min(ate, inteiro)
  if (acaba > comeca) porOTorneado(q, e, [{ de: comeca, ate: acaba, r0: ESCOVAO.cabo, r1: ESCOVAO.cabo }], { tons: madeira, brilho: 0.86, ferrugem: 0 }, semente, { altura: 4, forca: 0.34 })
  if (de > 0) return
  porOTorneado(q, e, [{ de: ESCOVAO.ateACabeca - 1, ate: ESCOVAO.ateACabeca + 2.6, r0: 2.9, r1: 2.4 }], { tons: ferro, brilho: 0.8, ferrugem: 0.4 }, semente + 3, { altura: 3, forca: 0.3 })
  // A cabeça: tufos curtos, encardidos, com as pontas roídas.
  const gordo = ESCOVAO.cabeca + 0.5
  const corpo = uniaoDe([tronco(e, 0, 2.4, 3.8, gordo), tronco(e, 2.2, ESCOVAO.ateACabeca - 2, gordo, gordo), tronco(e, ESCOVAO.ateACabeca - 2.2, ESCOVAO.ateACabeca, gordo, 3.6)])
  const ver = olharOTronco(e, 0, ESCOVAO.ateACabeca, ESCOVAO.cabeca, ESCOVAO.cabeca)
  // As pontas roídas só tiram da forma: somando, sobravam tufos soltos no ar.
  por(q, { b: corpo.b, d: (x, y) => corpo.d(x, y) + Math.max(0, 0.45 + ruido(x * 0.8, y * 0.8) * 1.3) }, (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u } = NO_TORNO
    const volta = Math.atan2(l, u) * ESCOVAO.cabeca
    // Mechas curtas que dão a volta na cabeça, umas mais encardidas que as outras.
    const mecha = ruido((ao + ruido(volta * 0.3, ao * 0.2) * 5) * 1.05 + p.su, volta * 0.2 + p.sv)
    tingir(s, pele, 0.27 + (0.22 * (l * e.luz[1] + u * e.luz[2])) / ESCOVAO.cabeca + mecha * 0.42 + ruido(ao * 0.16 + p.sv, volta * 0.16) * 0.2)
  }, { bisel: 2.4, contorno: 0.3, semente: semente + 6, projeta: projetada(6, 0.36, 1.8) })
}

// ---------- a corda ----------

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
}

/** A curva macia que passa pelos pontos. */
function curva(pontos: readonly Vetor[], passos = 5): Vetor[] {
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

/** Comprimento de uma volta da torção (px). */
const PASSO_DA_TORCAO = 3.5

/** Põe a corda que passa pelos pontos (`ao`, `a`, `z`) da peça: a torção anda com ela nas curvas. */
function porACorda(q: Praca, pontos: readonly Vetor[], semente: number, altura: number): void {
  const naVista = pontos.map(([ao, a, z]) => aparece(q.olhar, lugar(q, ao, a, z)))
  const n = naVista.length
  const ate = [0]
  for (let i = 1; i < n; i += 1) ate.push(ate[i - 1] + modulo(naVista[i][0] - naVista[i - 1][0], naVista[i][1] - naVista[i - 1][1]))
  const X0 = Float64Array.from(naVista, (p) => p[0])
  const Y0 = Float64Array.from(naVista, (p) => p[1])
  por(q, cadeia(naVista, RAIO_DA_CORDA), (x, y, s, p) => {
    let menor = Infinity
    let aoLongo = 0
    let deTraves = 0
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
      deTraves = (qy * dx - qx * dy) / Math.sqrt(l2)
    }
    const fio = Math.sin((aoLongo / PASSO_DA_TORCAO) * Math.PI * 2 + (deTraves / RAIO_DA_CORDA) * 1.3)
    const t = passoSuave(0.1, 0.9, fio) * 0.8
    const graxa = 0.9 + ruido(aoLongo * 0.06 + p.su, 2.2) * 0.5
    for (let i = 0; i < 3; i += 1) s[i] = (CORDA[i] + (TORCAO[i] - CORDA[i]) * t) * graxa
  }, { bisel: RAIO_DA_CORDA * 0.95, contorno: 0.32, semente, projeta: projetada(altura, 0.4, 0.8 + altura * 0.08) })
}

/** A espiral do rolo, de fora para dentro. */
function espiral(ao: number, a: number, z: number, deRaio: number, ateRaio: number, voltas: number, comeca: number): Vetor[] {
  const n = Math.ceil(voltas * 15)
  return Array.from({ length: n + 1 }, (_, i): Vetor => {
    const t = i / n
    const raio = deRaio + (ateRaio - deRaio) * t
    const volta = comeca + t * voltas * Math.PI * 2
    return [ao + Math.cos(volta) * raio, a + Math.sin(volta) * raio * 0.97, z]
  })
}

/**
 * A corda de recuo enrolada atrás: do pescoço da culatra as duas pontas descem por cima da rabeira até o chão; a do norte
 * passa por baixo do rolo, e a do sul dá as voltas dele, em duas camadas.
 */
function porACordaEnrolada(q: Praca, semente: number): void {
  const { ao, a, raio } = ROLO
  const z = RAIO_DA_CORDA
  porACorda(q, curva([[-38.6, -3, 28], [-43, -7, 24.5], [-50, -10.2, 13], [-56.5, -11.2, 3.6], [-61, -9.8, 2.2], [-67, -8.2, z]]), semente, 4)
  porACorda(q, [...curva([[-38.6, 3, 28], [-43.4, 8, 24.5], [-49.6, 13.4, 13.4], [-56, 16.2, 3.8], [-61, 16.4, 2.2]], 4), ...espiral(ao, a, z, raio, 4.4, 2.75, 1.25)], semente + 1, 3)
  porACorda(q, espiral(ao - 0.6, a + 0.8, z * 2.6, raio - 3.4, raio - 6.4, 1.35, 3.3), semente + 2, 3)
}

/**
 * Quanto a corda esticada do lado de lá sobe na 3/4, com o cano de través: na argola da carreta e no gancho da muralha. Na
 * altura da outra ela passava escondida atrás do cano e saía de dentro da boca, como um arpão; mais alta, ela corre
 * inteira por cima dele, com um vão de chão no meio.
 */
const SOBE_A_CORDA_DE_LA = { naArgola: 14, noGancho: 22 } as const

/** A altura da argola da carreta. */
function alturaDaArgola(porCima: boolean): number {
  return ARGOLA.z + (porCima ? SOBE_A_CORDA_DE_LA.naArgola : 0)
}

/** Onde a corda esticada passa pela argola. */
function naArgola(lado: 1 | -1, porCima: boolean): Vetor {
  return [ARGOLA.ao + 4, lado * 34, alturaDaArgola(porCima) + 6.4]
}

/** A corda esticada pelo tiro: da argola até o gancho da muralha, na beira da pegada. */
function porACordaEsticada(q: Praca, lado: 1 | -1, porCima: boolean, beira: number, ferro: EscalaDeTons, semente: number): void {
  const gancho: Vetor = [beira - 5.5, lado * 37, 21 + (porCima ? SOBE_A_CORDA_DE_LA.noGancho : 0)]
  porACorda(q, [naArgola(lado, porCima), gancho], semente + 1, 7)
  // A falcaça que fecha a alça e o gancho de ferro, cravado na muralha.
  const [x, y] = aparece(q.olhar, lugar(q, gancho[0] + 1.6, gancho[1], gancho[2]))
  const [fx, fy] = aparece(q.olhar, lugar(q, beira - 0.8, gancho[1], gancho[2]))
  por(q, capsula(x, y, fx, fy, 1.7), (_X, _Y, s) => tingir(s, ferro, 0.36), { bisel: 1.4, contorno: 0.32, semente: semente + 3 })
  por(q, argola(q.olhar, lugar(q, gancho[0] + 0.6, gancho[1], gancho[2]), rumo(q, 0.2, 0.5, 1), 2.6, 1.15), (_X, _Y, s) => tingir(s, ferro, 0.44), { bisel: 1, contorno: 0.32, semente: semente + 4, projeta: projetada(3, 0.3, 1) })
}

// ---------- a fuligem ----------

/** A sombra do cano no chão: a força e a suavidade. */
const SOMBRA_DO_CANO = { forca: 0.3, suave: 4 } as const
/**
 * A fuligem no chão: a força dela sozinha, de quão atrás da boca ela vem surgindo (px), a meia largura junto da boca,
 * quanto ela abre a cada px que anda e quanto dela ainda se soma onde já há a sombra do cano.
 */
const FULIGEM = { forca: 0.27, desde: -26, meia: 13, abre: 0.5, naSombra: 0.35 } as const
/** A força da mancha inteira, com a sombra do cano por baixo, e a meia largura do borrão que a desenha (px). */
const FORCA_DA_MANCHA = 0.42
const GRAU_DA_MANCHA = 2

/** Onde a rampa macia da borda da sombra vale `t`: a conta inversa da do motor. */
function naRampa(t: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3)
}

/**
 * A fuligem que o tiro deixou no chão, na frente da boca: uma mancha macia em leque, mais cheia junto dela e esfumada na
 * beira. É uma sombra desenhada pela densidade. Sombras que se cruzam não somam, e a do cano cai na mesma pedra: a
 * mancha já leva a dela por baixo, senão a ponta da sombra aparecia recortada na fuligem. `cano` = a forma dessa sombra.
 */
function fuligemEmLeque(p: Planta, k: number, boca: number, beira: number, cano: Forma): Sombra {
  const alcance = beira - boca
  const leque: Forma = {
    b: naPlanta(p, [boca + FULIGEM.desde, beira], [-34, 34]),
    d(x, y) {
      const ao = x * p.ux + y * p.uy - p.anda - boca
      const a = y * p.ux - x * p.uy
      // A beira anda um pouco para dentro e para fora, em ondas largas: sem riscos.
      const onda = ruido(Math.atan2(a, ao + 22) * 2.6 + 3.1, 7.7)
      const nuvem = ruido(ao * 0.075 + 5.2, a * 0.075 + 1.4)
      const meia = (FULIGEM.meia + FULIGEM.abre * Math.max(0, ao)) * (1 + 0.3 * onda)
      const cheia = passoSuave(1.2, 0.2, Math.abs(a) / meia) * passoSuave(FULIGEM.desde, 5, ao) * passoSuave(alcance * (1 + 0.2 * onda), alcance * 0.3, ao) * (1 + 0.7 * nuvem)
      const doCano = SOMBRA_DO_CANO.forca * passoSuave(SOMBRA_DO_CANO.suave, -SOMBRA_DO_CANO.suave, cano.d(x, y))
      const daFuligem = FULIGEM.forca * Math.max(0, Math.min(1, cheia))
      const tudo = Math.max(doCano, daFuligem) + FULIGEM.naSombra * Math.min(doCano, daFuligem)
      return GRAU_DA_MANCHA * (1 - 2 * naRampa(tudo / FORCA_DA_MANCHA))
    },
  }
  return { forma: naEscala(leque, k), z: 0, suave: GRAU_DA_MANCHA * k, forca: FORCA_DA_MANCHA }
}

/** A fuligem no lábio da boca depois do tiro: até onde o sopro a levou para trás (px) e a força dela. */
const FULIGEM_DO_LABIO = { alcance: 18, alfa: 0.56, naTesta: 0.3 } as const

/** O lábio encardido: cheio na beira da boca, e roído para trás em línguas largas pela bolada. */
function porAFuligemDoLabio(q: Praca, e: Eixo, gomos: readonly Gomo[], boca: number, tons: EscalaDeTons, semente: number): void {
  const de = boca - FULIGEM_DO_LABIO.alcance
  const doLabio = uniaoDe(gomos.filter((g) => g.ate > de).map((g) => tronco(e, Math.max(g.de, de), g.ate, g.r0, g.r1)))
  const raio = gomos[gomos.length - 1].r1
  const ver = olharOTronco(e, de, boca, raio, raio)
  por(q, { b: doLabio.b, d: (x, y) => doLabio.d(x, y) + 0.4 }, (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u, face } = NO_TORNO
    const emVolta = Math.atan2(l, u) * raio
    const lingua = ruido(emVolta * 0.15 + p.su, ao * 0.035 + p.sv)
    const vai = FULIGEM_DO_LABIO.alcance * (0.62 + 0.75 * lingua)
    tingir(s, tons, 0.015)
    // Na testa ela é rala: a boca se lê pelo lábio mais claro que o miolo.
    s[5] = face === 1 ? FULIGEM_DO_LABIO.naTesta : FULIGEM_DO_LABIO.alfa * passoSuave(vai, vai * 0.12, boca - ao)
  }, { contorno: 0, semente })
}

// ---------- a peça ----------

interface Estado {
  readonly recuado: boolean
  readonly sobra: number
  /** Até onde a pegada vai, no referencial do conjunto. */
  readonly beira: number
}

/** A carreta com o cano, na ordem em que cada vista os empilha. */
function porOConjunto(q: Praca, t: Tintas, estado: Estado): void {
  const { recuado, beira } = estado
  const { deTraves, sul } = ladosDaTela(q)
  const norte: 1 | -1 = sul === 1 ? -1 : 1
  const rodas = (lado: 1 | -1): void => EIXOS_DAS_RODAS.forEach((ao, i) => porARoda(q, ao, lado, t.ferro, 63100 + i * 30 + (lado + 1) * 40))
  const prancha = (lado: 1 | -1): void => porAPrancha(q, lado, t, 63300 + (lado + 1) * 30)
  const sobremunhao = (lado: 1 | -1): void => porOSobremunhao(q, lado, t.ferro, 63400 + (lado + 1) * 20)
  // Virado para quem olha, o cano passa na frente da corda que sai da culatra.
  const deFrente = q.olhar === 1 && q.uy > 0
  const porCima = (lado: 1 | -1): boolean => recuado && q.olhar === 1 && deTraves && lado === norte
  const daCulatra = (lado: 1 | -1): void => {
    if (recuado) porACorda(q, [[-38.4, lado * 3, 28.4], [-37, lado * 8, 28], naArgola(lado, porCima(lado))], 63700 + (lado + 1) * 10, 5)
  }
  const aDoLado = (lado: 1 | -1): void => {
    if (!deFrente) daCulatra(lado)
    if (recuado) porACordaEsticada(q, lado, porCima(lado), beira, t.ferro, 63701 + (lado + 1) * 10)
    porAArgola(q, lado, porCima(lado), recuado, t.ferro, 63450 + (lado + 1) * 10)
  }
  EIXOS_DAS_RODAS.forEach((ao, i) => porOEixo(q, ao, t.madeira, 63000 + i * 10))
  if (q.olhar === 1 && deTraves) {
    rodas(norte)
    aDoLado(norte)
    prancha(norte)
    sobremunhao(norte)
    porOLeito(q, t.madeira, 63200)
    const [deLa, deCa]: readonly [DeAte, DeAte] = norte < 0 ? [[0, ESCOVAO.emenda], [ESCOVAO.emenda, 200]] : [[ESCOVAO.emenda + 12, 200], [0, ESCOVAO.emenda + 12]]
    porOEscovao(q, t, deLa, 63500)
    if (!recuado) porACordaEnrolada(q, 63800)
    porOCano(q, t, estado, 63600)
    prancha(sul)
    sobremunhao(sul)
    porOEscovao(q, t, deCa, 63520)
    rodas(sul)
    aDoLado(sul)
    return
  }
  if (!recuado && deFrente) porACordaEnrolada(q, 63800)
  rodas(norte)
  rodas(sul)
  porOLeito(q, t.madeira, 63200)
  prancha(norte)
  prancha(sul)
  sobremunhao(norte)
  sobremunhao(sul)
  porOEscovao(q, t, [0, 200], 63500)
  // De costas para quem olha, a corda passa na frente da culatra; de frente, ela fica atrás de tudo.
  const deCostas = q.olhar === 1 && q.uy < 0
  if (!recuado && !deCostas && !deFrente) porACordaEnrolada(q, 63800)
  if (deFrente) [norte, sul].forEach(daCulatra)
  porOCano(q, t, estado, 63600)
  if (!recuado && deCostas) porACordaEnrolada(q, 63800)
  aDoLado(norte)
  aDoLado(sul)
}

/** O retângulo arrastado do pé até a altura `z`, para onde a sombra cai. A 3/4 lê sombra com altura como coisa que sobe. */
function arrastado([x0, y0, x1, y1]: Caixa, z: number): Forma {
  const [dx, dy] = [SOMBRA_X * z, SOMBRA_Y * z]
  return poligono([[x0, y0], [x1, y0], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x0 + dx, y1 + dy], [x0, y1]])
}

/** As sombras no chão: o pé das rodas, o corpo da carreta, o cano lá no alto e a corda. */
function sombrasDoCanhao(p: Planta, k: number, { recuado, sobra, beira }: Estado): Sombra[] {
  const sombras: Sombra[] = []
  for (const ao of EIXOS_DAS_RODAS)
    for (const lado of [-1, 1]) {
      const a: DeAte = lado > 0 ? [RODA.dentro, RODA.fora] : [-RODA.fora, -RODA.dentro]
      const [x0, y0, x1, y1] = naPlanta(p, [ao - 7, ao + 7], a)
      sombras.push(contato(naEscala(caixa(x0, y0, x1, y1, 2), k), 0.46), { forma: naEscala(arrastado(naPlanta(p, [ao - RODA.raio, ao + RODA.raio], a), 13), k), z: 0, suave: 1.6 * k, forca: 0.28 })
    }
  sombras.push({ forma: naEscala(arrastado(naPlanta(p, [-54, 33], [-PRANCHA[1], PRANCHA[1]]), 28), k), z: 0, suave: 2.6 * k, forca: 0.36 })
  const cano = sombraDoEixo(eixoDoCano(p, 0), [[-3, 12], [4, 21], [ESTICA[0], 19], [CANO.comprimento + sobra, 13.6]])
  sombras.push({ forma: naEscala(cano, k), z: 0, suave: SOMBRA_DO_CANO.suave * k, forca: SOMBRA_DO_CANO.forca })
  if (recuado) {
    sombras.push(fuligemEmLeque(p, k, CANO.boca + sobra, beira, cano))
    const { deTraves, sul } = ladosDaTela(p)
    for (const lado of [-1, 1]) {
      // Rala, que a corda é fina e alta. A de lá some aos poucos antes da boca: na 3/4 a ponta dela saía de trás do cano.
      const [x0, y0] = lugar(p, ARGOLA.ao + 4, lado * 34, 0)
      const [x1, y1] = lugar(p, beira - 3, lado * 37, 0)
      const corda = capsula(x0 + SOMBRA_X * 21, y0 + SOMBRA_Y * 21, x1 + SOMBRA_X * 21, y1 + SOMBRA_Y * 21, 1.2)
      const boca = CANO.boca + sobra
      const some = (x: number, y: number): number => passoSuave(boca - 58, boca - 10, x * p.ux + y * p.uy - p.anda)
      const risco: Forma = deTraves && lado !== sul ? { b: corda.b, d: (x, y) => corda.d(x, y) + 6 * some(x, y) } : corda
      sombras.push({ forma: naEscala(risco, k), z: 0, suave: 3 * k, forca: 0.13 })
    }
  } else {
    const [x, y] = lugar(p, ROLO.ao, ROLO.a, 0)
    const raio = ROLO.raio + RAIO_DA_CORDA
    sombras.push(contato(naEscala(elipse(x, y, raio, raio), k), 0.42), { forma: naEscala(elipse(x + 1.6, y + 1.3, raio, raio), k), z: 0, suave: 1.8 * k, forca: 0.34 })
  }
  return sombras
}

/** O canhão inteiro, pronto para o tiro ou recuado depois dele. */
export function canhaoDeMuralhaNo(estado: 'pronto' | 'recuado'): MontarMovel {
  const recuado = estado === 'recuado'
  return (c, cena) => {
    const k = Math.min(c.w / LARGURA, c.h / ALTURA)
    const sobra = c.w / k - LARGURA
    const ferro = tonsDe(materialDaPeca('ferro').rgb)
    const t: Tintas = {
      cano: { tons: tonsDoMetal(c.m.cano.rgb), brilho: 0.96, ferrugem: 0.46, mossas: MOSSAS, fogo: { em: 0, alcance: 30, forca: recuado ? 0.85 : 0.5 } },
      madeira: tonsDaMadeira(c.m.carreta.rgb),
      ferro,
      pele: tonsDe(PELE, [0.95, 0.88, 0.86]),
    }
    const situacao: Estado = { recuado, sobra, beira: LARGURA / 2 + sobra + (recuado ? RECUO : 0) }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: -sobra / 2 - (recuado ? RECUO : 0) }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          const q: Praca = { ...planta, k, pecas, olhar }
          porOConjunto(q, t, situacao)
          return pecas
        },
        sombras: sombrasDoCanhao(planta, k, situacao),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

export const montarCanhaoDeMuralha: MontarMovel = canhaoDeMuralhaNo('pronto')
