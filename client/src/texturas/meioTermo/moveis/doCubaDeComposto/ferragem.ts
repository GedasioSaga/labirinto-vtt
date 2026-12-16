/**
 * O FERRO DA CUBA DE COMPOSTO (14/12/2026): a parede de chapa com as duas cintas de cobre, a sapata, a borda larga com os
 * 20 rebites, a calha de transbordo do lado direito, o braço misturador atravessado com as duas pás e a caixa do meio, e
 * o que passa da borda na versão que transborda.
 */
import type { Rgb } from '../../../ruido'
import { barra, capsula, elipse, poligono, type Caixa, type Forma, type Ponto } from '../formas'
import { ruido, type Sombra } from '../motor'
import { naTela, uniaoDe, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { pocaDeBorra, porcaoDeBorra, type DesenhoDaPoca } from '../doTubulao/borra'
import { limitar, texturaDaChapaEmPe, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { cintaNoPerfil, noOlhar, silhuetaDaCinta, silhuetaDoCorpo, sombraDoCorpo, type Perfil, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, bolaDeFerro, sombraDaBarra } from '../doCorpoEmPe/barras'
import { torneado } from '../doTanqueDeVidro/ferragem'
import { escalado } from '../doTanqueDeVidro/obra'
import { pintarIlha } from './conteudo'
import {
  ALTURA,
  ALTURA_DO_BRACO,
  comoTanque,
  CROSTA,
  ESPUMA_FUNDA,
  MEIA_PA,
  NIVEL,
  noLugar,
  PAS,
  PE_DA_PA,
  RAIO_DA_BORDA,
  RAIO_DA_PAREDE,
  RAIO_DE_DENTRO,
  RAIO_DO_BRACO,
  ROXO_FUNDO,
  ROXO_MEIO,
  rumoDoBraco,
  TRANSBORDOS,
  type Cuba,
} from './obra'

const PAREDE: Perfil = [
  [98.6, 0],
  [RAIO_DA_PAREDE, 2.4],
  [RAIO_DA_PAREDE, 58.6],
]
export const SAPATA: Perfil = [
  [104.6, 0],
  [104.6, 3.2],
  [102.8, 5.4],
  [100, 5.4],
]
export const BORDA: Perfil = [
  [99, 57.4],
  [105.2, 58],
  [RAIO_DA_BORDA, 60.4],
  [105.7, 63.2],
  [103.6, 64],
  [RAIO_DE_DENTRO + 1.4, 64],
  [RAIO_DE_DENTRO, 62.6],
  [RAIO_DE_DENTRO, 58],
]
const CUBO: Perfil = [
  [12.6, 61],
  [12.6, 75.5],
  [10.8, 78.6],
  [5.2, 78.6],
  [5.2, 82.4],
  [3.4, 83.4],
]
/** As duas cintas de cobre: de que altura até qual (px) e quanto saltam da parede. */
const CINTAS = [
  { de: 12, ate: 19 },
  { de: 37, ate: 44 },
] as const
const SALTO_DA_CINTA = 2.6
/** Do pé da parede até a altura z, quanto se anda pelo perfil dela (o primeiro trecho é a quina do pé). */
const andado = (z: number): number => z + 0.99

const LUZ_FRIA: Rgb = [0x9a, 0x86, 0xa8]

/** A parede de chapa: as emendas, os rebites e a ferrugem que escorre; a borda faz sombra logo embaixo dela. */
export function parede(q: Cuba, olhar: Olhar): PecaNaVista {
  const { k } = q
  const perfil = escalado(PAREDE, k)
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.32,
      metal: 0,
      semente: 67000,
      textura: texturaDaChapaEmPe({
        perfil,
        cx: 0,
        cy: 0,
        olhar,
        tons: q.ferro,
        emendas: olhar === 0 ? [] : [andado(31) * k],
        topo: andado(58.6) * k,
        raio: RAIO_DA_PAREDE * k,
        chapas: 7,
        k,
        semente: 67000 + q.semente,
        ferrugem: q.versao === 'vazia' ? 1.35 : 1.1,
        sombra: (v) => 0.55 * degrau(51, 57.5, v.z / k),
      }),
    },
  }
}

/** As duas cintas de cobre em volta da parede. */
export function cintas(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const perfil = escalado(PAREDE, k)
  return CINTAS.map((c, i) => {
    const { cinta, acima } = cintaNoPerfil(perfil, andado(c.de) * k, andado(c.ate) * k, SALTO_DA_CINTA * k)
    return {
      forma: silhuetaDaCinta(cinta, acima, olhar),
      mat: q.matCobre,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: 67030 + i,
        projeta: { dist: 1.2 * k, forca: 0.3, suave: k },
        textura: texturaDoAnel({ perfil: cinta, cx: 0, cy: 0, olhar, tons: q.cobre, k, semente: 67030 + i + q.semente, gomos: 3, ferrugem: 1 }),
      },
    }
  })
}

/** A sapata de ferro, a borda com os 20 rebites e a caixa do meio com o eixo que desce dela. */
export function sapata(q: Cuba, olhar: Olhar): PecaNaVista {
  return torneado(comoTanque(q), olhar, 67010, { perfil: SAPATA, ferro: true, ferrugem: 1.3 })
}
export function borda(q: Cuba, olhar: Olhar): PecaNaVista {
  return torneado(comoTanque(q), olhar, 67020, {
    perfil: BORDA,
    ferro: true,
    porcas: { r: 96.6, quantas: 20, raio: 2.6 },
    furo: { r: RAIO_DE_DENTRO, de: 58, ate: 64 },
    ferrugem: 1.25,
    projeta: 2.2,
  })
}
export function cubo(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const { k, kd } = q
  const pe = q.versao === 'vazia' ? PE_DA_PA - 6 : NIVEL[q.versao] - 2
  return [
    barraNoAr([0, 0, pe * k], [0, 0, 62 * k], 3.2 * kd, olhar, q.ferro, q.matFerro, { semente: 67070, claro: 0.6, ferrugem: 1.2 }),
    torneado(comoTanque(q), olhar, 67072, { perfil: CUBO, ferro: true, porcas: { r: 8.8, quantas: 4, raio: 1.7 }, ferrugem: 1.1, projeta: 4 }),
  ]
}

/** O braço atravessado de borda a borda, com um mancal redondo em cada ponta. */
export function braco(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const { k, kd } = q
  const { u } = rumoDoBraco(q.quartos)
  const ponta = RAIO_DA_BORDA - 5
  const a: Ponto3 = [-u[0] * ponta * k, -u[1] * ponta * k, ALTURA_DO_BRACO * k]
  const b: Ponto3 = [u[0] * ponta * k, u[1] * ponta * k, ALTURA_DO_BRACO * k]
  return [
    barraNoAr(a, b, RAIO_DO_BRACO * kd, olhar, q.ferro, q.matFerro, { semente: 67060, claro: 0.8, ferrugem: 1 }),
    ...[a, b].map((p, i) => bolaDeFerro([p[0], p[1], p[2] - k], 7 * kd, olhar, q.ferro, q.matFerro, 67062 + i, 2 * k)),
  ]
}

/** As duas pás que pendem do braço, de través: de cima, só o fio de cima; na 3/4, a face que sai do líquido. */
export function pas(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const { k, kd, versao } = q
  const { u, w } = rumoDoBraco(q.quartos)
  const baixo = versao === 'vazia' ? PE_DA_PA : NIVEL[versao] - 1
  const alto = ALTURA_DO_BRACO - 2
  // A pá fica no plano do braço, um fio à frente dele, e mostra a face que olha para quem vê.
  const n: Ponto = w[1] >= 0 ? w : [-w[0], -w[1]]
  const direta = -0.62 * n[0] - 0.48 * n[1]
  const grossa = 3.2 * kd
  return PAS.map((t, i) => {
    const c: Ponto = [u[0] * t + n[0] * 2, u[1] * t + n[1] * 2]
    const a: Ponto = [c[0] - u[0] * MEIA_PA, c[1] - u[1] * MEIA_PA]
    const b: Ponto = [c[0] + u[0] * MEIA_PA, c[1] + u[1] * MEIA_PA]
    const P = (p: Ponto, z: number): Ponto => [p[0] * k, (p[1] - olhar * z) * k]
    const [ta, tb] = [P(a, alto), P(b, alto)]
    const forma: Forma = olhar === 0 ? barra(ta[0], ta[1], tb[0], tb[1], grossa) : uniaoDe([poligono([P(a, baixo), P(b, baixo), tb, ta]), barra(ta[0], ta[1], tb[0], tb[1], grossa)])
    return {
      forma,
      mat: q.matFerro,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: 67090 + i,
        textura: (_u, _v, X, Y, _p, s) => {
          const ao = Math.abs(u[0]) > 0.2 ? (X / k - c[0]) / u[0] : 0
          const z = olhar === 1 ? c[1] + ao * u[1] - Y / k : alto
          const fio = olhar === 1 ? degrau(alto - 2.4, alto - 0.6, z) : 1
          pintarTom(q.ferro, (olhar === 0 ? 0.6 : 0.9 * direta + 0.15) + 0.35 * fio, s)
          enferrujar(s, 0.45 * degrau(0, 0.3, ruido((X / k) * 0.3 + i * 4, z * 0.05)), 0.35, direta)
          if (versao === 'vazia') puxar(s, CROSTA, 0.55 * degrau(52, 44, z + 3 * ruido((X / k) * 0.2, 2)))
          else puxar(s, ROXO_FUNDO, 0.55 * degrau(baixo + 5, baixo, z))
          assentar(s)
        },
      },
    }
  })
}

/**
 * A calha de transbordo: um U de ferro, da cor do aro, que sai da borda do lado direito e cai um pouco: ~0,35 x 0,8 casa,
 * com as duas paredes à mostra e só um fio de líquido no fundo. A barra roxa cheia de antes, num meio cano de cobre
 * enferrujado, lia na mesa como alavanca ou cabo.
 */
const CALHA = { de: [84, 5, 62] as const, ate: [131, 9, 55.5] as const, raio: 9.8 }
/** A abertura do U (o vão entre as paredes, em frações do raio) e a meia largura do fio no fundo (em frações da abertura). */
const ABERTURA_DA_CALHA = 0.74
const FIO_DA_CALHA = 0.2

export function calha(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const { k, versao } = q
  const a = noLugar(q, ...CALHA.de)
  const b = noLugar(q, ...CALHA.ate)
  const raio = CALHA.raio * k
  const tubo = barraNoAr(a, b, raio, olhar, q.ferro, q.matFerro, { semente: 67040, claro: 0.62, afastada: 2.4 * k, ferrugem: 0.35 })
  // O vão do U visto de cima: as duas paredes de dentro (a do lado da luz clara, a outra na sombra) e o fundo, com o fio.
  const sobe = raio * 0.62
  const [ax, ay] = noOlhar([a[0], a[1], a[2] + sobe], olhar)
  const [bx, by] = noOlhar([b[0], b[1], b[2] + sobe], olhar)
  const largura = raio * ABERTURA_DA_CALHA
  const [dx, dy] = [bx - ax, by - ay]
  const comprimento = Math.max(1e-3, Math.hypot(dx, dy))
  const rego: PecaNaVista = {
    forma: capsula(ax, ay, bx, by, largura),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.2,
      metal: 0,
      semente: 67041,
      textura: (_u, _v, X, Y, _p, s) => {
        // De -1 a 1 através do vão: o lado negativo é o de lá (a parede que olha para a luz).
        const atravessa = ((X - ax) * dy - (Y - ay) * dx) / comprimento / largura
        const longe = Math.abs(atravessa)
        pintarTom(q.ferro, atravessa < 0 ? 0.42 - 0.2 * longe : 0.1 + 0.08 * (1 - longe), s)
        // O fundo do U, mais escuro que as paredes; nele, o fio de líquido (ou a crosta seca, na vazia).
        const fundo = degrau(FIO_DA_CALHA + 0.18, FIO_DA_CALHA, longe)
        puxar(s, q.ferro.sombra, 0.35 * degrau(0.5, 0.3, longe))
        if (versao === 'vazia') {
          // Na vazia o fio sobra no fundo, mais ralo e meio seco, com a crosta por cima.
          puxar(s, ROXO_MEIO, 0.6 * fundo)
          puxar(s, CROSTA, 0.4 * fundo * degrau(-0.2, 0.25, ruido(X * 0.2, Y * 0.2)))
        } else {
          puxar(s, ROXO_MEIO, 0.92 * fundo)
          puxar(s, LUZ_FRIA, 0.3 * fundo * degrau(0, -FIO_DA_CALHA, atravessa))
        }
        assentar(s)
        s[3] = 0
      },
    },
  }
  return [tubo, rego]
}

/** Na versão que transborda, a calha despeja: um fio até o chão (na 3/4) e a poça em baixo da boca. */
const POCA_DA_CALHA: DesenhoDaPoca = {
  barrigas: [
    { de: [-6, -4], ate: [10, 6], r0: 9, r1: 12 },
    { de: [4, 8], ate: [-10, 15], r0: 8, r1: 6 },
    { de: [12, 4], ate: [25, -2], r0: 7, r1: 4 },
  ],
  gotas: [
    { x: -17, y: -8, r: 2.2 },
    { x: 29, y: 11, r: 1.8 },
  ],
}

export function despejoDaCalha(q: Cuba, olhar: Olhar): { readonly naFrente: boolean; readonly pecas: PecaNaVista[] } {
  const { k, kd } = q
  const fim = noLugar(q, CALHA.ate[0] + 4, CALHA.ate[1], 0)
  const [cx, cy] = naTela(q.quartos, (CALHA.ate[0] + 9) * k, (CALHA.ate[1] + 4) * k)
  const pecas = pocaDeBorra(POCA_DA_CALHA, cx, cy, (x, y) => naTela(q.quartos, x, y), k, q.matCobre, () => 0)
  if (olhar === 1) {
    const [ax, ay] = noOlhar([fim[0], fim[1], (CALHA.ate[2] - 4) * k], 1)
    const [bx, by] = noOlhar([fim[0], fim[1], 2 * k], 1)
    pecas.push(porcaoDeBorra(capsula(ax, ay, bx, by, 2.4 * kd), k, q.matCobre, () => 0, 67045, 2))
  }
  return { naFrente: fim[1] > -20 * k, pecas }
}

/*
 * Os três lençóis de espuma que passam da borda, na metade da frente (`TRANSBORDOS`, em obra.ts). Rodada 4 (15/12): cada
 * um é a continuação de uma ilha de espuma encostada na parede no mesmo ângulo (`conteudo.ts`): a mesma placa fosca
 * #9b86a8, com a mesma textura e a mesma beira que se desfaz, cruza o aro de 0,35 casa e escorre 0,4 casa pela parede
 * de fora (3/4) ou para fora do anel (de cima), afinando, e só a ponta escurece. Antes eram três manchas de gosma roxa
 * (#806890) em estrela, soltas, que não nasciam de ilha nenhuma.
 */
/** O quanto a espuma desce pela parede abaixo da borda (na 3/4) e passa do anel (de cima): 0,4 casa, a 56 px a casa. */
const ESCORRE = 22.4
/** A face de baixo da borda, de onde o lençol começa a escorrer pela parede. */
const BAIXO_DA_BORDA = 57.4
/** Até onde (de 0, na beira do aro, a 1, na ponta) o lençol continua espuma clara; dali para a ponta ele escurece. */
const PONTA_ESCURA = { de: 0.62, ate: 1 } as const

function alargar(b: Caixa, m: number): Caixa {
  return [b[0] - m, b[1] - m, b[2] + m, b[3] + m]
}

/**
 * A beira da espuma: lóbulos em três tamanhos, como a das ilhas (rodada 5, 16/12: com o ruído manso de antes, as
 * cápsulas de largura igual e a gota redonda na ponta, o transbordo lia como bastão ou osso liso). O lóbulo largo
 * (~14 px) tira a forma da cápsula; os miúdos fazem a beira de espuma.
 */
const LOBOS_DA_ESPUMA = [
  { freq: 0.07, forca: 2.6 },
  { freq: 0.16, forca: 1.3 },
  { freq: 0.36, forca: 0.6 },
] as const
function beiraDeEspuma(base: Forma, k: number, i: number): Forma {
  return {
    b: alargar(base.b, 4.6 * k),
    d: (x, y) => LOBOS_DA_ESPUMA.reduce((d, l, n) => d + l.forca * k * ruido((x * l.freq) / k + i * (4 - n), (y * l.freq) / k - n * 3), base.d(x, y)),
  }
}

/**
 * Quanta espuma há no ponto do lençol (0 a 1): a mesma beira mole e desfeita das ilhas (`conteudo.ts`: some de 5 px
 * para dentro até 2 px para fora, comida por um ruído de manchas de 2,4 px), para a ilha e o transbordo lerem iguais.
 */
const BEIRA_DO_LENCOL = { dentro: -5, fora: 2, desfaz: 2.4 } as const
function espumaDoLencol(forma: Forma, k: number, X: number, Y: number): number {
  const desfaz = BEIRA_DO_LENCOL.desfaz * k * ruido((X * 0.36) / k + 3.3, (Y * 0.36) / k - 1.7)
  return degrau(BEIRA_DO_LENCOL.fora * k, BEIRA_DO_LENCOL.dentro * k, forma.d(X, Y) + desfaz)
}

/**
 * A espuma em cima da borda: a mesma placa da ilha de onde ela sai, pintada pela mesma conta (`pintarIlha`) e no mesmo
 * lugar da planta (na 3/4 a superfície do líquido está na altura da borda), para a ilha e o lençol lerem como uma coisa só.
 */
function espumaNaBorda(q: Cuba, forma: Forma, i: number, olhar: Olhar): PecaNaVista {
  const { k } = q
  return {
    forma,
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.06,
      metal: 0,
      semente: 67080 + i,
      projeta: { dist: 1.4 * k, forca: 0.32, suave: 1.2 * k },
      textura: (_u, _v, X, Y, _p, s) => {
        for (let c = 0; c < 3; c += 1) s[c] = ROXO_MEIO[c]
        const e = espumaDoLencol(forma, k, X, Y)
        pintarIlha(s, X / k, Y / k + olhar * ALTURA, e, 1 - espumaDoLencol(forma, k, X + 2.2 * k, Y + 1.8 * k))
        s[3] = 0
        s[5] = degrau(0, 0.35, e)
      },
    },
  }
}

/**
 * O lençol que desce (`ondePonta` diz quanto de 0, na beira do aro, a 1, na ponta, o ponto já andou): espuma clara como
 * a da borda até `PONTA_ESCURA.de`; dali o tom vai fundo até o roxo do meio na ponta. A sombra dele fica do lado direito.
 */
function fioQueDesce(q: Cuba, forma: Forma, i: number, ondePonta: (X: number, Y: number) => number): PecaNaVista {
  const { k } = q
  return {
    forma,
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.08,
      metal: 0,
      semente: 67090 + i,
      projeta: { dist: 1.2 * k, forca: 0.36, suave: 1 * k },
      textura: (_u, _v, X, Y, _p, s) => {
        const t = ondePonta(X, Y)
        for (let c = 0; c < 3; c += 1) s[c] = ROXO_MEIO[c]
        const e = espumaDoLencol(forma, k, X, Y)
        pintarIlha(s, X / k, Y / k, e, 1 - espumaDoLencol(forma, k, X + 1.5 * k, Y + 1 * k))
        // Só a ponta escurece: primeiro para a espuma funda, depois para o roxo do meio.
        puxar(s, ESPUMA_FUNDA, 0.75 * degrau(PONTA_ESCURA.de, PONTA_ESCURA.de + 0.2, t))
        puxar(s, ROXO_MEIO, 0.6 * degrau(PONTA_ESCURA.de + 0.15, PONTA_ESCURA.ate, t))
        puxar(s, LUZ_FRIA, 0.18 * e * degrau(-1.2 * k, 0.6 * k, forma.d(X - 1.8 * k, Y)))
        s[3] = 0
        s[5] = degrau(0, 0.35, e)
      },
    },
  }
}

export function linguasDeEspuma(q: Cuba, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const noAngulo = (ang: number, r: number, z: number): Ponto3 => noLugar(q, Math.sin(ang) * r, Math.cos(ang) * r, z)
  return TRANSBORDOS.flatMap((l, i) => {
    const largura = l.largura * 0.5 * k
    const naFrente = olhar === 1 && noAngulo(l.ang, RAIO_DA_PAREDE, 0)[1] > 12 * k
    // A língua engrossa para fora: a espuma se amontoa na beira antes de cair. Na 3/4, a da frente chega na quina da borda.
    // Espalhado ao longo da borda (não um bastão do miolo para fora): sai do líquido e se abre na beira.
    const abre = (l.largura * 0.42) / RAIO_DA_BORDA
    // Começa dentro do líquido, por cima da ilha encostada na parede, com quase a largura dela: é a mesma espuma que sobe.
    const [ax, ay] = noOlhar(noAngulo(l.ang, RAIO_DE_DENTRO - 10, ALTURA + 1.5), olhar)
    const [ex, ey] = noOlhar(noAngulo(l.ang + 0.02, RAIO_DE_DENTRO + 2, ALTURA + 1), olhar)
    const [l0x, l0y] = noOlhar(noAngulo(l.ang - abre, RAIO_DA_BORDA - 6, ALTURA + 1), olhar)
    const [l1x, l1y] = noOlhar(noAngulo(l.ang + abre, RAIO_DA_BORDA - 6, ALTURA + 1), olhar)
    const [bx, by] = noOlhar(naFrente ? noAngulo(l.ang - 0.015, RAIO_DA_BORDA + 0.4, ALTURA - 2.4) : noAngulo(l.ang - 0.015, RAIO_DA_BORDA - 1, ALTURA + 0.5), olhar)
    const topo = beiraDeEspuma(uniaoDe([capsula(ax, ay, ex, ey, largura * 0.85), capsula(l0x, l0y, l1x, l1y, largura * 0.5), capsula(ex, ey, bx, by, largura * 0.8), elipse(bx, by, largura * 0.95, largura * 0.85)]), k, i)
    const torto = 0.02 * (i - 1)
    if (naFrente) {
      // Pela quina da borda, pela face de baixo dela e pela parede, até 0,4 casa abaixo da borda.
      const [f0x, f0y] = noOlhar(noAngulo(l.ang, RAIO_DA_BORDA + 0.6, ALTURA - 3.6), 1)
      const [f1x, f1y] = noOlhar(noAngulo(l.ang + torto * 0.3, RAIO_DA_BORDA - 0.4, BAIXO_DA_BORDA), 1)
      // Pela parede, uma cortina de espuma: a língua do meio desce 0,4 casa e duas mais curtas, de lado, uma até ~0,6 dela
      // e outra até ~0,35, todas afinando (sem a gota redonda na ponta, que fazia o osso).
      const desce = (lado: number, quanto: number): Ponto => noOlhar(noAngulo(l.ang + torto + lado, RAIO_DA_PAREDE + 1.4, BAIXO_DA_BORDA - ESCORRE * quanto), 1)
      const [f3x, f3y] = desce(0, 1)
      const [mx, my] = desce(0, 0.55)
      const [d1x, d1y] = desce(abre * 0.5, 0.6)
      const [d2x, d2y] = desce(-abre * 0.55, 0.35)
      const [r1x, r1y] = noOlhar(noAngulo(l.ang + abre * 0.5, RAIO_DA_BORDA - 0.4, BAIXO_DA_BORDA), 1)
      const [r2x, r2y] = noOlhar(noAngulo(l.ang - abre * 0.55, RAIO_DA_BORDA - 0.4, BAIXO_DA_BORDA), 1)
      const fio = beiraDeEspuma(uniaoDe([
        capsula(f0x, f0y, f1x, f1y, largura * 1.05),
        capsula(r2x, r2y, r1x, r1y, largura * 0.62),
        capsula(f1x, f1y, mx, my, largura * 0.72),
        capsula(mx, my, f3x, f3y, largura * 0.34),
        capsula(r1x, r1y, d1x, d1y, largura * 0.42),
        capsula(r2x, r2y, d2x, d2y, largura * 0.4),
      ]), k, i + 7)
      // De 0 na quina da borda a 1 na ponta da língua do meio, pela altura na tela.
      const ponta = f3y + largura * 0.34
      return [fioQueDesce(q, fio, i, (_X, Y) => limitar((Y - f0y) / (ponta - f0y), 0, 1)), espumaNaBorda(q, topo, i, olhar)]
    }
    if (olhar === 0) {
      // De cima: a espuma passa do anel e vai 0,4 casa além dele.
      // Três línguas em leque, de comprimentos desiguais, que afinam para fora (sem a gota redonda da ponta).
      const fora = (lado: number, quanto: number): Ponto => noOlhar(noAngulo(l.ang + torto + lado, RAIO_DA_BORDA + ESCORRE * quanto - l.largura * 0.2, 0), 0)
      const [ox, oy] = fora(0, 1)
      const [o1x, o1y] = fora(abre * 0.55, 0.62)
      const [o2x, o2y] = fora(-abre * 0.6, 0.4)
      const fio = beiraDeEspuma(uniaoDe([
        capsula(bx, by, ox, oy, largura * 0.5),
        capsula(bx, by, o1x, o1y, largura * 0.46),
        capsula(bx, by, o2x, o2y, largura * 0.44),
        elipse(bx, by, largura * 0.9, largura * 0.8),
      ]), k, i + 7)
      const anel = RAIO_DA_BORDA * k
      const ponta = Math.hypot(ox, oy) + largura * 0.5
      return [fioQueDesce(q, fio, i, (X, Y) => limitar((Math.hypot(X, Y) - anel) / (ponta - anel), 0, 1)), espumaNaBorda(q, topo, i, olhar)]
    }
    return [espumaNaBorda(q, topo, i, olhar)]
  })
}

/** As sombras no chão: a larga da cuba, o escuro firme em volta do pé e a da calha. */
export function sombrasDaCuba(q: Cuba): Sombra[] {
  const { k } = q
  return [
    sombraDoCorpo(0, 0, 103 * k, [100 * k, 96 * k], 7 * k, 0.34),
    sombraDoCorpo(0, 0, 105 * k, [105 * k, 9 * k], 3.5 * k, 0.5),
    sombraDaBarra(noLugar(q, ...CALHA.de), noLugar(q, ...CALHA.ate), CALHA.raio * k, 0.2),
  ]
}
