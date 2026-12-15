/**
 * A PORTA DA FORNALHA (14/12/2026) da caldeira colossal (`caldeiraColossal.ts`): uma boca de ferro fundido inclinada,
 * como a de um alimentador de carvão. É a inclinação que deixa o fogo à mostra também na vista de cima. Acesa, o fogo
 * âmbar atrás das cinco barras; fria, a grade erguida contra o corpo e a cinza derramada; a da rachada está fechada e
 * escura.
 */
import type { Rgb } from '../../../ruido'
import { capsula, uniao, type Forma, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import { deslocada } from '../pipaDeitada'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { distanciaDosFios, type FioDeBorra } from '../doTubulao/borra'
import { assentar, clarear, degrau, enferrujar, mistura, PISO_DE_AMEIXA, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { BOSSA, cabecaDeRebite, limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import { emArco, faceNaTela, NA_FACE, naFace, retangulo, type Face, type FaceNaTela } from '../doCorpoEmPe/faces'
import { barraNoAr } from '../doCorpoEmPe/barras'

export type Fogo = 'aceso' | 'erguida' | 'fechada'

export interface PedidoDaPorta {
  readonly fogo: Fogo
  readonly olhar: Olhar
  readonly quartos: number
  readonly k: number
  readonly kd: number
  readonly ferro: TonsDoMetal
  readonly moldura: TonsDoMetal
  readonly cobre: TonsDoMetal
  readonly matFerro: MaterialDaPeca
  readonly matCobre: MaterialDaPeca
}

// ---------- as medidas (px do protótipo, numa caldeira de 4 casas; 56 px = 1 casa) ----------

/** A soleira e a verga: a distância do eixo e a altura do chão. */
const SOLEIRA: Ponto = [110, 7]
const VERGA: Ponto = [80, 52]
/** O vão de 1,4 x 0,9 casa e a moldura em volta. */
const MEIA_PORTA = 39.2
const MEIA_MOLDURA = 47
const COMPRIDA = Math.hypot(SOLEIRA[0] - VERGA[0], VERGA[1] - SOLEIRA[1])
const VAO_EMBAIXO = 3.5
const VAO_EM_CIMA = COMPRIDA - 1.5
const BARRAS = [-29, -14.2, 0.4, 14.8, 29.2] as const

// ---------- o fogo ----------

const CARVAO: Rgb = [0x4e, 0x32, 0x36]
const BRASA_FUNDA: Rgb = [0x84, 0x42, 0x30]
const BRASA: Rgb = [0xb8, 0x68, 0x3c]
const BRASA_CLARA: Rgb = [0xdc, 0xa0, 0x62]
const CHAMA: Rgb = [0xee, 0xcc, 0x90]
const CINZA_NA_SOMBRA: Rgb = [0x58, 0x4f, 0x57]
const CINZA: Rgb = [0x78, 0x6e, 0x73]
const CINZA_CLARA: Rgb = [0xa4, 0x98, 0x96]

/** A cor do fogo pelo calor do ponto (0 = carvão apagado, 1 = o miolo da chama). */
function corDoFogo(calor: number): Rgb {
  if (calor < 0.25) return mistura(CARVAO, BRASA_FUNDA, Math.max(0, calor) / 0.25)
  if (calor < 0.5) return mistura(BRASA_FUNDA, BRASA, (calor - 0.25) / 0.25)
  if (calor < 0.78) return mistura(BRASA, BRASA_CLARA, (calor - 0.5) / 0.28)
  return mistura(BRASA_CLARA, CHAMA, Math.min(1, (calor - 0.78) / 0.22))
}

/** O fogo visto pela boca: o leito de carvão embaixo, as línguas subindo e o fundo mais escuro no alto. */
function pintarFogo(u: number, v: number, s: Float32Array): void {
  const alto = v / COMPRIDA
  const lingua = ruido(u * 0.1 + ruido(v * 0.07, 3.1) * 1.6, v * 0.045 - 2) * 1.5
  const fina = ruido(u * 0.26 + 11, v * 0.11 + 5) * 0.5
  let calor = 0.98 - alto * 0.82 + (lingua + fina) * (0.3 + alto * 0.55) - (Math.abs(u) / MEIA_PORTA) ** 4 * 0.3
  // O leito: pedras de carvão com a brasa entre elas.
  const leito = 12 + ruido(u * 0.13, 8.8) * 9
  if (v < leito) {
    const pedra = ruido(u * 0.2 + 2, v * 0.28 + 1)
    calor = 0.62 - 0.9 * degrau(-0.04, 0.24, pedra) + ruido(u * 0.5, v * 0.5) * 0.2
  }
  puxar(s, corDoFogo(calor), 1)
  s[4] = 0.9
}

/** A cor da cinza pela luz que chega nela (0 = na sombra, 1 = de frente para a luz). */
function corDaCinza(luz: number): Rgb {
  return luz < 0.5 ? mistura(CINZA_NA_SOMBRA, CINZA, limitar(luz * 2, 0, 1)) : mistura(CINZA, CINZA_CLARA, limitar(luz * 2 - 1, 0, 1))
}

/** A crista do monte de cinza dentro da boca: uma corcova à esquerda do meio e outra menor à direita, as duas roliças. */
function cristaDaCinza(u: number): number {
  const corcova = (em: number, larga: number, alta: number): number => alta * Math.exp(-(((u - em) / larga) ** 2))
  return VAO_EMBAIXO - 1.5 + corcova(-10, 19, 13.4) + corcova(21, 12, 7.6)
}

/** O escuro da boca apagada, com a cinza amontoada na soleira: um monte baixo, de menos de um terço da altura do vão. */
function pintarBocaFria(u: number, v: number, comCinza: boolean, ferro: TonsDoMetal, s: Float32Array): void {
  puxar(s, PISO_DE_AMEIXA, 1)
  // A parede do fundo ainda se adivinha perto da verga.
  puxar(s, ferro.sombra, 0.4 * degrau(0.5, 1, v / COMPRIDA) * (1 + ruido(u * 0.1, v * 0.1)))
  if (!comCinza) return
  const crista = cristaDaCinza(u)
  if (v > crista + 0.8) return
  const alto = limitar((v - VAO_EMBAIXO + 1.5) / (crista - VAO_EMBAIXO + 1.5), 0, 1)
  // Roliço: no pé o monte está virado para quem olha, na crista para o céu; a encosta da esquerda pega luz, a da direita não.
  const encosta = (cristaDaCinza(u + 2) - cristaDaCinza(u - 2)) / 4
  const ondas = ruido(u * 0.09 + 3, v * 0.13 + 6) * 0.5 + ruido(u * 0.5, v * 0.5) * 0.2
  puxar(s, corDaCinza(0.2 + 0.42 * alto * alto + encosta * (0.3 + 0.6 * alto) + ondas), degrau(0.8, -0.8, v - crista))
}

// ---------- as peças ----------

/** A face da boca no lugar dela: de frente para o lado em que o objeto está virado. */
function faceDaBoca(q: PedidoDaPorta, soleira: Ponto, verga: Ponto): Face {
  const { quartos, k } = q
  const l = Math.hypot(soleira[0] - verga[0], verga[1] - soleira[1])
  const [ox, oy] = naTela(quartos, 0, soleira[0] * k)
  const [ux, uy] = naTela(quartos, 1, 0)
  const [vx, vy] = naTela(quartos, 0, (verga[0] - soleira[0]) / l)
  return { o: [ox, oy, soleira[1] * k], u: [ux, uy, 0], v: [vx, vy, (verga[1] - soleira[1]) / l] }
}

/** Um ponto a `longe` px do eixo, `lado` px para a direita da porta e `z` do chão. */
function daPorta(q: PedidoDaPorta, longe: number, lado: number, z: number): Ponto3 {
  const [x, y] = naTela(q.quartos, lado * q.k, longe * q.k)
  return [x, y, z * q.k]
}

/** Uma barra da grade, desenhada na face. */
function barraDaGrade(q: PedidoDaPorta, f: FaceNaTela, u: number, i: number): PecaNaVista {
  const { k } = q
  const meia = 2.7 * k
  const [a, b] = [f.ponto(u * k, (VAO_EMBAIXO - 2) * k), f.ponto(u * k, (VAO_EM_CIMA + 2) * k)]
  return {
    forma: capsula(a[0], a[1], b[0], b[1], meia),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 64120 + i,
      projeta: q.fogo === 'aceso' ? undefined : { dist: 3 * k, forca: 0.3, suave: 1 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        f.ler(X, Y)
        const de = (NA_FACE.u / k - u) / 2.7
        const v = NA_FACE.v / k
        pintarTom(q.ferro, f.direta * 0.5 - 0.5 * de, s)
        puxar(s, q.ferro.faixa, 0.5 * quina(de + 0.35, 0.5))
        enferrujar(s, 0.5 * degrau(0, 0.4, ruido(v * 0.13 + peca.su, 2.2)), 0.5, 0.2)
        if (q.fogo === 'aceso') {
          // O fogo lambe as duas beiras da barra, mais embaixo do que em cima.
          const beira = degrau(0.35, 1, Math.abs(de)) * (0.85 - 0.5 * (v / COMPRIDA))
          puxar(s, BRASA, beira * 0.8)
          s[4] = beira * 0.6
        }
        assentar(s)
      },
    },
  }
}

/** A moldura de ferro fundido, com o cravo em cada canto. */
function moldura(q: PedidoDaPorta, f: FaceNaTela): PecaNaVista {
  const { k } = q
  const [meia, baixo, cima] = [MEIA_MOLDURA * k, -5 * k, (COMPRIDA + 8) * k]
  const cravos: readonly Ponto[] = [[-43, 0], [43, 0], [-43, 18], [43, 18], [-43, 36], [43, 36], [-42.4, COMPRIDA + 2.4], [42.4, COMPRIDA + 2.4], [-14.5, COMPRIDA + 3.4], [14.5, COMPRIDA + 3.4]]
  return {
    forma: naFace(f, retangulo(-meia, baixo, meia, cima, 5 * k)),
    mat: q.matFerro,
    o: {
      bisel: 2.2 * k,
      contorno: 0.34,
      metal: 0,
      semente: 64100,
      projeta: { dist: 6 * k, forca: 0.36, suave: 2 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        f.ler(X, Y)
        const [u, v] = [NA_FACE.u / k, NA_FACE.v / k]
        let gu = 0
        let gv = 0
        let escuro = 0
        for (const c of cravos) {
          // O cravo é uma bola: na tela ele é redondo, por mais deitada que esteja a face.
          const du = (u - c[0]) * f.porU
          const dv = (v - c[1]) * f.porV
          if (Math.abs(du) > 5 || Math.abs(dv) > 5) continue
          cabecaDeRebite(du, dv, 2.7)
          gu = BOSSA.x * 1.5
          gv = BOSSA.y * 1.5
          escuro = 0.36 * BOSSA.pe
        }
        pintarTom(q.moldura, f.direta + 0.12 - gu * 0.4 + gv * 0.3, s)
        const mancha = ruido(u * 0.07 + peca.su, v * 0.07)
        enferrujar(s, 0.56 * degrau(0, 0.4, ruido(u * 0.16 + 5, v * 0.05 + peca.sv)), 0.45 + mancha, 0.4)
        clarear(s, (1 + mancha * 0.2) * (1 - escuro))
        if (q.fogo === 'aceso') {
          // O calor no metal em volta do vão.
          const fora = Math.max(Math.abs(u) - MEIA_PORTA, v - VAO_EM_CIMA, VAO_EMBAIXO - v)
          const quente = 0.62 * (1 - degrau(0, 8, fora))
          puxar(s, BRASA, quente)
          s[4] = quente * 0.5
        }
        assentar(s)
      },
    },
  }
}

/** As peças da porta, de baixo para cima. Vista por trás (a 3/4 de costas) ela some atrás do corpo. */
export function portaDaFornalha(q: PedidoDaPorta): PecaNaVista[] {
  const { k, kd, olhar, fogo } = q
  const f = faceNaTela(faceDaBoca(q, SOLEIRA, VERGA), olhar)
  if (!f.visivel) return []
  const pecas: PecaNaVista[] = []
  // A bochecha da boca: só aparece quando a porta está de lado para quem olha.
  const [, deFrente] = naTela(q.quartos, 1, 0)
  if (olhar === 1 && deFrente !== 0) {
    const lado = deFrente > 0 ? MEIA_MOLDURA - 3 : 3 - MEIA_MOLDURA
    const cantos = [daPorta(q, SOLEIRA[0] + 1, lado, 2), daPorta(q, VERGA[0] + 1, lado, VERGA[1] + 5), daPorta(q, VERGA[0] - 12, lado, VERGA[1] + 5), daPorta(q, VERGA[0] - 4, lado, 2)]
    const bochecha: Face = { o: cantos[0], u: [1, 0, 0], v: [0, 0, 1] }
    const b = faceNaTela(bochecha, olhar)
    pecas.push({
      forma: naFace(b, cantos.map((c): Ponto => [c[0] - cantos[0][0], c[2] - cantos[0][2]])),
      mat: q.matFerro,
      o: {
        bisel: 1.4 * k,
        contorno: 0.34,
        metal: 0,
        semente: 64090,
        textura: (_u, _v, X, Y, peca, s) => {
          pintarTom(q.ferro, 0.14 + ruido(X * 0.05 + peca.su, Y * 0.05) * 0.3, s)
          enferrujar(s, 0.5 * degrau(0, 0.4, ruido(X * 0.14, Y * 0.05 + peca.sv)), 0.5, 0.2)
          assentar(s)
        },
      },
    })
  }
  pecas.push(moldura(q, f))
  const vao: Forma = naFace(f, emArco(MEIA_PORTA * k, VAO_EMBAIXO * k, VAO_EM_CIMA * k, 5 * k))
  pecas.push({
    forma: vao,
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: fogo === 'aceso' ? 0.1 : 0.2,
      metal: 0,
      semente: 64110,
      textura: (_u, _v, X, Y, _p, s) => {
        f.ler(X, Y)
        const [u, v] = [NA_FACE.u / k, NA_FACE.v / k]
        if (fogo === 'aceso') {
          pintarFogo(u, v, s)
          // A espessura da boca faz sombra no alto do vão.
          clarear(s, 1 - 0.4 * degrau(7, 0, VAO_EM_CIMA - v))
        } else pintarBocaFria(u, v, fogo === 'erguida', q.ferro, s)
      },
    },
  })
  if (fogo === 'erguida') {
    // A grade está erguida, encostada no corpo acima da verga.
    const g = faceNaTela(faceDaBoca(q, [VERGA[0] + 5, VERGA[1] + 4], [VERGA[0] + 1, VERGA[1] + 56]), olhar)
    if (g.visivel) {
      const meia = (MEIA_PORTA + 2) * k
      const alto = 49 * k
      const aro = (v0: number, v1: number): Forma => naFace(g, retangulo(-meia, v0, meia, v1, 1.2 * k))
      const trave = (forma: Forma, i: number): PecaNaVista => ({
        forma,
        mat: q.matFerro,
        o: {
          bisel: 1.6 * k,
          contorno: 0.34,
          metal: 0,
          semente: 64140 + i,
          projeta: { dist: 4 * k, forca: 0.36, suave: 1.4 * k },
          textura: (_u, _v, X, Y, peca, s) => {
            pintarTom(q.moldura, 0.42 + ruido(X * 0.08 + peca.su, Y * 0.08) * 0.3, s)
            enferrujar(s, 0.6 * degrau(0, 0.4, ruido(X * 0.15, Y * 0.06 + peca.sv)), 0.5, 0.4)
            assentar(s)
          },
        },
      })
      const ripas = [-38, -22, -7.4, 7.6, 22.4, 38].map((u, i): PecaNaVista => {
        const [a, b] = [g.ponto(u * k, 1 * k), g.ponto(u * k, alto - 1 * k)]
        return trave(capsula(a[0], a[1], b[0], b[1], 2.5 * k), i)
      })
      pecas.push(...ripas, trave(uniao(aro(-1 * k, 5 * k), aro(alto - 5 * k, alto + 1 * k)), 9))
    }
  } else BARRAS.forEach((u, i) => pecas.push(barraDaGrade(q, f, u, i)))
  // A soleira de cobre gasto e a verga de ferro que cobre a boca.
  pecas.push(
    barraNoAr(daPorta(q, SOLEIRA[0] + 0.6, -MEIA_MOLDURA - 1, SOLEIRA[1] - 3), daPorta(q, SOLEIRA[0] + 0.6, MEIA_MOLDURA + 1, SOLEIRA[1] - 3), 3.3 * kd, olhar, q.cobre, q.matCobre, { semente: 64160, claro: 0.7, afastada: 2 * k }),
    barraNoAr(daPorta(q, VERGA[0] - 1, -MEIA_MOLDURA + 2, VERGA[1] + 7), daPorta(q, VERGA[0] - 1, MEIA_MOLDURA - 2, VERGA[1] + 7), 3.6 * kd, olhar, q.moldura, q.matFerro, { semente: 64161, claro: 0.75, afastada: 5 * k }),
  )
  return pecas
}

/** Os montinhos de cinza no chão à frente da soleira (px do protótipo, a porta para baixo): um comprido e os que rolaram para os lados. */
const MONTINHOS: readonly (readonly FioDeBorra[])[] = [
  [
    { de: [-27, 115], ate: [-4, 117], r0: 7.5, r1: 10.5 },
    { de: [-4, 117], ate: [20, 115], r0: 10.5, r1: 6.5 },
  ],
  [{ de: [-45, 115.5], ate: [-41, 116], r0: 4.2, r1: 4.8 }],
  [{ de: [35, 116], ate: [38, 116.5], r0: 4.4, r1: 3.4 }],
  [{ de: [28, 125], ate: [28.6, 125.2], r0: 1.9, r1: 1.7 }],
]
/** Quanto a poeira rala passa da beira de cada montinho (px do protótipo). */
const POEIRA = 2.6

/** A forma dos montinhos na tela, `sobra` px para fora da beira deles. */
function montinhosDeCinza(quartos: number, k: number, sobra: number): Forma {
  const montes = MONTINHOS.map((fios) => fios.map((f): FioDeBorra => ({ de: naTela(quartos, f.de[0] * k, f.de[1] * k), ate: naTela(quartos, f.ate[0] * k, f.ate[1] * k), r0: f.r0 * k, r1: f.r1 * k })))
  const pontas = montes.flat().flatMap((f) => [f.de, f.ate])
  const folga = 15 * k + sobra
  return {
    b: [Math.min(...pontas.map((p) => p[0])) - folga, Math.min(...pontas.map((p) => p[1])) - folga, Math.max(...pontas.map((p) => p[0])) + folga, Math.max(...pontas.map((p) => p[1])) + folga],
    d(x, y) {
      let menor = Infinity
      for (const fios of montes) menor = Math.min(menor, distanciaDosFios(fios, 8 * k, x, y))
      // A beira ondula devagar: redonda, nunca rasgada.
      return menor - sobra + ruido((x * 0.07) / k, (y * 0.07) / k + 3) * 4 * k
    },
  }
}

/** A altura dos montinhos, para a sombra deles (px do protótipo). */
const ALTURA_DA_CINZA = 9

/** A sombra dos montinhos: baixa e curta. Vai já no lugar dela, com `z` zero: a 3/4 tomaria a altura por uma parede. */
export function sombraDaCinza(quartos: number, k: number): Sombra {
  const alto = ALTURA_DA_CINZA * k
  return { forma: deslocada(montinhosDeCinza(quartos, k, 0), SOMBRA_X * alto, SOMBRA_Y * alto), z: 0, suave: 2 * k, forca: 0.4 }
}

/** A cinza que caiu pela soleira, no chão à frente da porta: montinhos roliços, claros do lado da luz. */
export function cinzaNoChao(q: PedidoDaPorta): PecaNaVista[] {
  const { k } = q
  const forma = montinhosDeCinza(q.quartos, k, POEIRA * k)
  // Um passo comprido: o claro vira escuro aos poucos, sem vinco no alto do montinho.
  const passo = 3.2 * k
  return [
    {
      forma,
      mat: q.matFerro,
      o: {
        bisel: 0,
        contorno: 0,
        metal: 0,
        semente: 64180,
        textura: (_u, _v, X, Y, peca, s) => {
          const d = forma.d(X, Y)
          const dentro = -d / k - POEIRA
          // Para que lado a encosta cai: 1 = de frente para a luz, -1 = de costas; no alto do monte ela se deita.
          const encosta = ((forma.d(X - passo * 0.79, Y - passo * 0.61) - d) / passo) * (1 - 0.85 * degrau(0, 9, dentro))
          const ondas = ruido((X * 0.09) / k + peca.su, (Y * 0.13) / k) * 0.5 + ruido((X * 0.5) / k, (Y * 0.5) / k + peca.sv) * 0.2
          puxar(s, corDaCinza(0.46 + encosta * 0.5 + ondas), 1)
          assentar(s)
          s[5] = 0.3 * degrau(-POEIRA, 0, dentro) + 0.7 * degrau(-0.5, 1.1, dentro)
        },
      },
    },
  ]
}

/** O calor que a fornalha deixa na pele do corpo em volta dela: `lado` e `alto` em px a partir do meio da porta. */
export function calorNoMetal(lado: number, alto: number, s: Float32Array): void {
  if (Math.abs(lado) > 105 || alto > 62) return
  const q = Math.exp(-((lado / 56) ** 2) - ((alto - 4) / 30) ** 2) * 0.5
  if (q < 0.02) return
  puxar(s, BRASA, q * 0.62)
  s[4] = Math.max(s[4], q * 0.34)
}
