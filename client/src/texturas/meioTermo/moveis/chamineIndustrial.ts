/**
 * CHAMINÉ INDUSTRIAL (14/12/2026): a chaminé de fábrica, de três casas de altura. De cima é a boca negra, a coroa de
 * ferro parafusada e a cinta de cobre do pé; na 3/4 é um corpo que sobe, com as chapas emendadas, a escada de mão e os quatro
 * tirantes até os cantos.
 *
 * Três versões, cada uma com a sua construção: de AÇO (esta), de TIJOLO (coroa de vinte tijolos em leque, três caídos) e
 * APAGADA (a de aço, tomada pela ferrugem, com um tirante rompido, um ninho na beira e uma teia na boca).
 *
 * TAMANHO. Tudo acompanha o menor lado da pegada, a altura também; a chaminé fica no meio, e os tirantes vão até os
 * cantos da pegada que houver.
 *
 * AS DUAS VISTAS saem da mesma descrição (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 3 * G }`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { caixa, type Ponto } from './formas'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena, MaterialDaPeca, Sombra } from './motor'
import { montarNasDuasVistas, naTela, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { pregar, quartosDoGiro } from './pipaDeitada'
import { assentar, degrau, PISO_DE_AMEIXA, pintarTom, tonsDoMetalVelho, type TonsDoMetal } from './doTubulao/chapa'
import { barraNoAr, bolaDeFerro, caboNoAr, sombraDaBarra } from './doCorpoEmPe/barras'
import { texturaDaChapaEmPe, texturaDoAnel } from './doCorpoEmPe/chapaEmPe'
import { andadoNoPerfil, silhuetaDaCinta, silhuetaDoCorpo, sombraDoCorpo, type Perfil, type Ponto3, type VistoNoCorpo } from './doCorpoEmPe/corpo'
import { almaDaBoca, fuligemDoVento, fuligemNoChao, ninhoDePalha, pintarFuligem, teiaNaBoca, type Rumo } from './doChamine/boca'
import { escorrerNoTijolo, texturaDoTijolo, TIJOLOS_DA_COROA } from './doChamine/tijolo'

/** O vapor que sai da boca, no meio da pegada: um fio a cada 2,4 s. Só na de aço e na de tijolo; a apagada não solta nada. */
export const ANIMACAO_DA_CHAMINE_INDUSTRIAL: AnimacaoDoMovel = { animador: 'vapor', pivo: { x: 0.5, y: 0.5 }, periodoMs: 2400 }

// ---------- as medidas (px do protótipo, numa chaminé de 3 casas; 56 px = 1 casa) ----------

const LADO_DA_PEGADA = 168
const ALTURA = 168
const RAIO_DA_ALMA = 44.8
/** A altura em que a alma começa: a beira de dentro da coroa. */
const ALTURA_DA_ALMA = 163.4
const ALTURA_DO_COLAR = 106
/** Meia largura da escada (0,4 casa de fora a fora) e quanto ela fica afastada da parede. */
const MEIA_ESCADA = 10.4
const FOLGA_DA_ESCADA = 5
const PASSO_DOS_DEGRAUS = 8.6
/** Para onde vai a fumaça: para cima à direita. */
const VENTO: Rumo = [0.79, -0.61]

const CINTA_DO_PE: Perfil = [[78.4, 0], [78.4, 6.2], [77, 8], [67, 9]]
const CORPO_DE_ACO: Perfil = [[69.6, 8.4], [65, 19], [55.5, 152]]
/** A coroa de ferro: a virola de pé, a face deitada com as porcas, o degrau e a beira da alma. */
const COROA_DE_ACO: Perfil = [[55.5, 144], [59, 147], [61.6, 148.4], [61.6, 164.4], [60.2, 167.2], [58.8, 168], [51.8, 168], [50.6, 166.4], [46.8, 166], [RAIO_DA_ALMA, 163.4]]
const CORPO_DE_TIJOLO: Perfil = [[71, 8.4], [66, 18], [57, 139], [59.4, 139.1], [59.4, 146.6], [61.6, 146.7], [61.6, 168], [RAIO_DA_ALMA, 168]]
/** As alturas das três emendas do aço e das três cintas do tijolo. */
const EMENDAS = [50, 86, 124] as const
const CINTAS_DO_TIJOLO = [44, 80, 118] as const
/** Em que lado da volta cada cinta do tijolo fecha (radianos, 0 = de frente). */
const LADO_DA_FIVELA = [0.52, -0.86, 0.94] as const

type Versao = 'aco' | 'tijolo' | 'apagada'

interface Chamine {
  readonly versao: Versao
  readonly k: number
  readonly kd: number
  readonly corpo: TonsDoMetal
  readonly coroa: TonsDoMetal
  readonly cinta: TonsDoMetal
  readonly matCorpo: MaterialDaPeca
  readonly matCinta: MaterialDaPeca
  readonly semente: number
  /** Os quatro cantos da pegada, o rumo da escada e o do vento, já na tela. */
  readonly cantos: readonly Ponto[]
  readonly escada: Rumo
  readonly vento: Rumo
  readonly quartos: number
}

function escalado(perfil: Perfil, k: number): Perfil {
  return perfil.map(([r, z]): Ponto => [r * k, z * k])
}

/** O corpo da altura `z` para cima: é o que tapa a parte de trás de uma cinta. */
function daliParaCima(perfil: Perfil, z: number): Perfil {
  return [[raioNaAltura(perfil, z), z], ...perfil.filter((p) => p[1] > z)]
}

/** O raio do corpo na altura `z` (px do protótipo). */
function raioNaAltura(perfil: Perfil, z: number): number {
  const i = Math.max(1, perfil.findIndex((p) => p[1] >= z))
  const [[r0, z0], [r1, z1]] = [perfil[i - 1], perfil[i]]
  return r0 + ((r1 - r0) * (z - z0)) / (z1 - z0 || 1)
}

// ---------- as partes ----------

/** A cinta de cobre do pé, com os chumbadores. */
function cintaDoPe(q: Chamine, olhar: Olhar): PecaNaVista {
  const perfil = escalado(CINTA_DO_PE, q.k)
  const anel: PecaNaVista = {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matCinta,
    o: {
      bisel: 0,
      contorno: 0.32,
      metal: 0,
      semente: 63010,
      textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar, tons: q.cinta, k: q.k, semente: 63010 + q.semente, gomos: 4, porcas: { r: 73 * q.k, quantas: 14, raio: 2.3 * q.kd }, sombra: (v) => 0.7 * degrau(70.6 * q.k, 67.6 * q.k, v.r) }),
    },
  }
  return anel
}

/** O corpo de chapa, com as três emendas. */
function corpoDeAco(q: Chamine, olhar: Olhar): PecaNaVista {
  const { k } = q
  const perfil = escalado(CORPO_DE_ACO, k)
  const andado = andadoNoPerfil(perfil)
  const emS = (z: number): number => andado[1] + ((z * k - perfil[1][1]) * (andado[2] - andado[1])) / (perfil[2][1] - perfil[1][1])
  const apagada = q.versao === 'apagada'
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matCorpo,
    o: {
      bisel: 0,
      contorno: 0.32,
      metal: 0,
      semente: 63100,
      textura: texturaDaChapaEmPe({
        perfil,
        cx: 0,
        cy: 0,
        olhar,
        tons: q.corpo,
        // De cima a parede quase em pé se espreme num fio: as emendas dela virariam um pontilhado.
        emendas: olhar === 0 ? [] : EMENDAS.map(emS),
        topo: emS(149),
        raio: 60 * k,
        k,
        semente: 63100 + q.semente,
        ferrugem: apagada ? 1.5 : 1,
        remendo: { ang: 0.62, s: emS(apagada ? 66 : 69), meiaVolta: 10.5 * k, meiaAltura: 9 * k },
        sombra: (v) => sombraDaCoroa(v, k),
        porCima: apagada ? undefined : (v, luz, s) => pintarFuligem(s, fuligemNaParede(v, q), q.corpo, luz.direta),
      }),
    },
  }
}

/** A sombra que a coroa faz na parede logo embaixo dela: mais comprida do lado de lá da luz. */
function sombraDaCoroa(v: VistoNoCorpo, k: number): number {
  if (v.z < 133 * k) return 0
  const alcance = (9 + 7 * degrau(-0.6, 0.8, v.ux)) * k
  return degrau(149 * k - alcance, 149 * k - alcance * 0.35, v.z) * 0.9
}

/** Até quantos px abaixo da coroa a fuligem escorre, e para que lado da parede (o do vento, um pouco mais de frente). */
const DESCE_A_FULIGEM = 88
const LADO_DA_FULIGEM: Rumo = [0.96, 0.28]

/** A fuligem que a chuva lavou da coroa: desce em riscos pela parede do lado do vento. */
function fuligemNaParede(v: VistoNoCorpo, q: Chamine): number {
  const abaixo = 150 * q.k - v.z
  if (abaixo > DESCE_A_FULIGEM * q.k) return 0
  const lado = fuligemDoVento(LADO_DA_FULIGEM, v, q.k)
  if (lado <= 0) return 0
  const risco = degrau(-0.3, 0.45, Math.sin(v.ang * 17 + 2.1) * 0.22 + Math.sin(v.ang * 41) * 0.14 + 0.1)
  const desce = (26 + (DESCE_A_FULIGEM - 26) * risco) * q.k
  return lado * 0.62 * (1 - degrau(0.1, 1, abaixo / desce))
}

/** O corpo de tijolo, com as cintas de ferro que o apertam. */
function corpoDeTijolo(q: Chamine, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const perfil = escalado(CORPO_DE_TIJOLO, k)
  const vira = (TIJOLOS_DA_COROA / 4) * q.quartos
  const faltam = [2, 9, 17].map((i) => (i + TIJOLOS_DA_COROA - vira) % TIJOLOS_DA_COROA)
  const corpo: PecaNaVista = {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matCorpo,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 63200,
      textura: texturaDoTijolo({
        perfil,
        cx: 0,
        cy: 0,
        olhar,
        raio: 61 * k,
        k,
        semente: 63200 + q.semente,
        caidos: 0.018,
        faltam,
        topo: ALTURA * k,
        sombra: (v) => (v.nz > 0.8 ? 0 : 0.7 * degrau(126 * k, 137 * k, v.z) * (1 - degrau(139 * k, 140 * k, v.z))),
        porCima: (v, luz, s) => {
          const naCoroa = v.z > 139 * k
          for (const z of CINTAS_DO_TIJOLO) escorrerNoTijolo(s, v, z * k - v.z, 61 * k, k, luz.direta)
          const suja = naCoroa ? Math.max(fuligemDoVento(q.vento, v, k) * 0.72, v.nz > 0.8 ? 0.6 * degrau(52 * k, 46 * k, v.r) : 0) : fuligemNaParede(v, q)
          pintarFuligem(s, suja, q.corpo, luz.direta)
        },
      }),
    },
  }
  const cintas = CINTAS_DO_TIJOLO.flatMap((z, i): PecaNaVista[] => {
    if (olhar === 0) return []
    const r = raioNaAltura(CORPO_DE_TIJOLO, z)
    const aperto: Perfil = escalado([[r + 0.8, z - 0.2], [r + 1.5, z], [r + 1.1, z + 5.2], [r, z + 5.6]], k)
    const a = LADO_DA_FIVELA[i]
    const ponto = (da: number): Ponto3 => [Math.sin(a + da) * (r + 3.4) * k, Math.cos(a + da) * (r + 3.4) * k, (z + 2.6) * k]
    return [
      {
        forma: silhuetaDaCinta(aperto, escalado(daliParaCima(CORPO_DE_TIJOLO, z + 5), k), olhar),
        mat: q.matCorpo,
        o: {
          bisel: 0,
          contorno: 0.34,
          metal: 0,
          semente: 63250 + i,
          textura: texturaDoAnel({ perfil: aperto, cx: 0, cy: 0, olhar, tons: q.corpo, k, semente: 63250 + i + q.semente, gomos: 0, ferrugem: 1.2 }),
        },
      },
      barraNoAr(ponto(-0.1), ponto(0.1), 2 * q.kd, olhar, q.corpo, q.matCorpo, { semente: 63260 + i, claro: 0.6, afastada: 2 * q.kd }),
    ]
  })
  return [corpo, ...cintas]
}

/** A coroa de ferro da boca, em seis gomos parafusados. */
function coroa(q: Chamine, olhar: Olhar): PecaNaVista {
  const { k, kd } = q
  const perfil = escalado(COROA_DE_ACO, k)
  const apagada = q.versao === 'apagada'
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matCorpo,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 63300,
      projeta: olhar === 0 ? { dist: 7 * k, forca: 0.34, suave: 2 * k } : undefined,
      textura: texturaDoAnel({
        perfil,
        cx: 0,
        cy: 0,
        olhar,
        tons: q.coroa,
        k,
        semente: 63300 + q.semente,
        gomos: 6,
        porcas: { r: 55.4 * k, quantas: 18, raio: 1.8 * kd },
        ferrugem: apagada ? 1.7 : 1,
        porCima: (v, luz, s) => {
          const deDentro = degrau(50.6 * k, 45 * k, v.r)
          pintarFuligem(s, apagada ? deDentro * 0.3 : Math.max(fuligemDoVento(q.vento, v, k) * 0.84, deDentro * 0.5), q.corpo, luz.direta)
        },
      }),
    },
  }
}

/** A escada de mão: dois banzos que passam da beira e dobram para dentro dela, e os degraus. */
function escada(q: Chamine, olhar: Olhar): PecaNaVista[] {
  const { k, kd } = q
  const [dx, dy] = q.escada
  const perfil = q.versao === 'tijolo' ? CORPO_DE_TIJOLO : CORPO_DE_ACO
  /** `longe` do eixo, `lado` px de través e `z` do chão (px do protótipo) no espaço. */
  const ponto = (longe: number, lado: number, z: number): Ponto3 => [(dx * longe - dy * lado) * k, (dy * longe + dx * lado) * k, z * k]
  const [pe, alto] = [raioNaAltura(perfil, 20) + FOLGA_DA_ESCADA, 61.6 + FOLGA_DA_ESCADA]
  const banzo = (lado: number, i: number): PecaNaVista[] => [
    barraNoAr(ponto(pe, lado, 9), ponto(alto, lado, 175), 1.35 * kd, olhar, q.coroa, q.matCorpo, { semente: 63400 + i, claro: 0.62, afastada: FOLGA_DA_ESCADA * k }),
    barraNoAr(ponto(alto, lado, 175), ponto(52, lado, 169.5), 1.35 * kd, olhar, q.coroa, q.matCorpo, { semente: 63402 + i, claro: 0.8, afastada: 3 * k }),
  ]
  const degraus: PecaNaVista[] = []
  const quantos = Math.floor((168 - 14) / PASSO_DOS_DEGRAUS)
  for (let i = 0; i < quantos; i += 1) {
    const z = 16 + i * PASSO_DOS_DEGRAUS
    const t = (z - 9) / (175 - 9)
    const longe = pe + (alto - pe) * t
    // De cima os degraus caem um em cima do outro: bastam o de cima e o do pé.
    if (olhar === 0 && i > 0 && i < quantos - 1) continue
    // Na apagada um degrau se soltou de um lado.
    const torto = q.versao === 'apagada' && i === 9 ? 5 : 0
    degraus.push(barraNoAr(ponto(longe, -MEIA_ESCADA, z), ponto(longe, MEIA_ESCADA, z - torto), 1 * kd, olhar, q.coroa, q.matCorpo, { semente: 63420 + i, claro: 0.66, afastada: FOLGA_DA_ESCADA * k }))
  }
  return [...degraus, ...banzo(-MEIA_ESCADA, 0), ...banzo(MEIA_ESCADA, 1)]
}

/** Onde cada tirante sai do colar e onde ele prende no chão. */
function pontasDoTirante(q: Chamine, canto: Ponto): readonly [Ponto3, Ponto3] {
  const { k } = q
  const perfil = q.versao === 'tijolo' ? CORPO_DE_TIJOLO : CORPO_DE_ACO
  const l = Math.hypot(canto[0], canto[1])
  const r = (raioNaAltura(perfil, ALTURA_DO_COLAR) + 4) * k
  const recuo = 6 * k
  return [
    [(canto[0] / l) * r, (canto[1] / l) * r, (ALTURA_DO_COLAR + 3) * k],
    [canto[0] - Math.sign(canto[0]) * recuo, canto[1] - Math.sign(canto[1]) * recuo, 3 * k],
  ]
}

/** Na apagada, o tirante da frente à esquerda rompeu. */
function rompido(q: Chamine, canto: Ponto): boolean {
  if (q.versao !== 'apagada') return false
  const [x, y] = naTela(q.quartos, -1, 1)
  return Math.sign(canto[0]) === x && Math.sign(canto[1]) === y
}

/** O cabo rompido: o pedaço enrolado no chão (px para dentro, a partir da sapata) e o que pende do colar (px para fora e para baixo). */
const VOLTA_DO_CABO: readonly Ponto[] = Array.from({ length: 26 }, (_, i): Ponto => {
  const t = i / 25
  const a = -Math.PI * 0.62 + t * Math.PI * 1.85
  const r = 9.6 - 4.4 * t * t
  return t < 0.2 ? [t * 50, -1.6 - 1.4 * Math.sin(t * 7.85)] : [13.4 + Math.cos(a) * r, 6.6 + Math.sin(a) * r]
})
const QUEDA_DO_CABO: readonly Ponto[] = [[0, 0], [2, 6], [3, 14], [3.2, 24], [2.6, 34], [3.4, 42], [5.6, 48]]

/** Um tirante: o cabo, o esticador e a sapata chumbada no canto. */
function tirante(q: Chamine, canto: Ponto, i: number, olhar: Olhar): PecaNaVista[] {
  const { k, kd } = q
  const [de, ate] = pontasDoTirante(q, canto)
  const em = (t: number): Ponto3 => [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t, de[2] + (ate[2] - de[2]) * t]
  const lado = 5.4 * k
  const [x, y] = [ate[0], ate[1]]
  const sapata: PecaNaVista = {
    forma: caixa(x - lado, y - lado - olhar * 2 * k, x + lado, y + lado, 1.2 * k),
    mat: q.matCinta,
    o: {
      bisel: 1.6 * k,
      contorno: 0.32,
      metal: 0,
      semente: 63500 + i,
      textura: (_u, _v, X, Y, _p, s) => {
        pintarTom(q.cinta, 0.5 - ((X - x) + (Y - y)) * (0.03 / k), s)
        assentar(s)
      },
    },
  }
  const olhal = bolaDeFerro([x, y, 3 * k], 2.5 * kd, olhar, q.corpo, q.matCorpo, 63510 + i, 1.6 * kd)
  const barra = (a: Ponto3, b: Ponto3, raio: number, semente: number, claro: number): PecaNaVista => barraNoAr(a, b, raio, olhar, q.coroa, q.matCorpo, { semente, claro, ferrugem: 0.4, afastada: 3 * k })
  if (rompido(q, canto)) {
    // O cabo rompido: um pedaço pende do colar, o outro ficou enrolado junto da sapata.
    const [cx, cy] = [Math.sign(x), Math.sign(y)]
    const noChao = VOLTA_DO_CABO.map(([dx, dy], j): Ponto3 => [x - cx * dx * k, y - cy * dy * k, (j === 0 ? 3 : 0.6) * k])
    const pendurado = QUEDA_DO_CABO.map(([longe, desce]): Ponto3 => [de[0] + cx * longe * k, de[1] + cy * longe * k, de[2] - desce * k])
    const cabo = { claro: 0.8, ferrugem: 0.9, afastada: 1.6 * k }
    return [
      sapata,
      caboNoAr(noChao, 1 * kd, olhar, q.coroa, q.matCorpo, { ...cabo, semente: 63530 + i }),
      olhal,
      caboNoAr(pendurado, 1 * kd, olhar, q.coroa, q.matCorpo, { ...cabo, semente: 63533 + i, afastada: 4 * k }),
    ]
  }
  return [sapata, barra(de, em(0.97), 0.95 * kd, 63540 + i, 0.72), barra(em(0.74), em(0.86), 2.1 * kd, 63550 + i, 0.66), olhal]
}

/** O colar de cobre em que os tirantes prendem. */
function colar(q: Chamine, olhar: Olhar): PecaNaVista[] {
  if (olhar === 0) return []
  const doCorpo = q.versao === 'tijolo' ? CORPO_DE_TIJOLO : CORPO_DE_ACO
  const r = raioNaAltura(doCorpo, ALTURA_DO_COLAR)
  const z = ALTURA_DO_COLAR
  const perfil = escalado([[r + 0.6, z - 1], [r + 3, z], [r + 3.2, z + 6], [r + 0.2, z + 7.4]], q.k)
  return [
    {
      forma: silhuetaDaCinta(perfil, escalado(daliParaCima(doCorpo, z + 6.6), q.k), olhar),
      mat: q.matCinta,
      o: {
        bisel: 0,
        contorno: 0.34,
        metal: 0,
        semente: 63600,
        projeta: { dist: 4 * q.k, forca: 0.3, suave: 1.4 * q.k },
        textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar, tons: q.cinta, k: q.k, semente: 63600 + q.semente, gomos: 4, ferrugem: q.versao === 'apagada' ? 1.5 : 0.9 }),
      },
    },
  ]
}

// ---------- a montagem ----------

function pecasDaChamine(q: Chamine, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const deTijolo = q.versao === 'tijolo'
  const apagada = q.versao === 'apagada'
  const tirantes = (atras: boolean): PecaNaVista[] => q.cantos.flatMap((canto, i) => (canto[1] < 0 === atras ? tirante(q, canto, i, olhar) : []))
  const aEscada = escada(q, olhar)
  const escadaAtras = olhar === 1 && q.escada[1] < -0.5
  const alma = almaDaBoca(
    {
      altura: (deTijolo ? ALTURA : ALTURA_DA_ALMA) * k,
      raio: RAIO_DA_ALMA * k,
      olhar,
      tons: q.corpo,
      k,
      semente: 63700,
      fuligem: apagada ? 0.35 : 0.9,
      porCima: apagada ? teiaNaBoca(RAIO_DA_ALMA * k, -0.5 + (q.quartos * Math.PI) / 2, k) : undefined,
    },
    q.matCorpo,
  )
  const [nx, ny] = naTela(q.quartos, -0.82, 0.57)
  const ninho = apagada ? ninhoDePalha([nx * 53.4 * k, ny * 53.4 * k, 169 * k], 14.5 * k, olhar, k, q.matCorpo, 63800) : []
  return [
    ...tirantes(true),
    ...(escadaAtras ? aEscada : []),
    cintaDoPe(q, olhar),
    ...(deTijolo ? corpoDeTijolo(q, olhar) : [corpoDeAco(q, olhar)]),
    ...colar(q, olhar),
    ...tirantes(false),
    ...(deTijolo ? [] : [coroa(q, olhar)]),
    ...(escadaAtras ? [] : aEscada),
    // A alma é a última peça (a boca do vapor, abaixo); só o ninho da apagada, que não solta vapor, passa por cima dela.
    alma,
    ...ninho,
  ]
}

function sombrasDaChamine(q: Chamine): Sombra[] {
  const { k } = q
  const tirantes = q.cantos.flatMap((canto): Sombra[] => {
    if (rompido(q, canto)) return []
    const [de, ate] = pontasDoTirante(q, canto)
    return [sombraDaBarra(ate, de, 1.1 * k, 0.26)]
  })
  return [
    sombraDoCorpo(0, 0, 76 * k, [61.6 * k, ALTURA * k], 7 * k, 0.34),
    sombraDoCorpo(0, 0, 79 * k, [79 * k, 8 * k], 4 * k, 0.5),
    ...tirantes,
    ...(q.versao === 'apagada' ? [] : [fuligemNoChao(q.vento, k)]),
  ]
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: Versao): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const semente = sementeDoObjeto(c)
  montarNasDuasVistas(c, cena, (quartos, hw, hh) => {
    const q: Chamine = {
      versao,
      k,
      kd: Math.sqrt(k),
      corpo: tonsDoMetalVelho(c.m.corpo),
      coroa: tonsDoMetalVelho(c.m.corpo, 1.12),
      cinta: tonsDoMetalVelho(c.m.cinta, 0.86),
      matCorpo: c.m.corpo,
      matCinta: c.m.cinta,
      semente,
      cantos: [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]],
      escada: naTela(quartos, 0, 1),
      vento: naTela(quartos, VENTO[0], VENTO[1]),
      quartos,
    }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDaChamine(q), pecas: (olhar) => pecasDaChamine(q, olhar) }
  })
  // A altura da boca, para o vapor do programa: a alma é a última peça da vista de cima, e o meio dela está neste pino.
  if (c.vista === undefined && quartosDoGiro(c.giro) === 0) pregar(cena, { x: 0, y: 0, z: ALTURA * k, ordem: -c.hh })
}

/** A de aço: chapas emendadas, escada de mão e quatro tirantes. */
export const montarChamineIndustrial: MontarMovel = (c, cena) => montarVersao(c, cena, 'aco')
/** A de alvenaria: fiadas desencontradas, cintas de ferro e a coroa de vinte tijolos, com três caídos. */
export const montarChamineDeTijolo: MontarMovel = (c, cena) => montarVersao(c, cena, 'tijolo')
/** A que não solta fumaça há anos: ferrugem, um tirante rompido, o ninho e a teia. */
export const montarChamineApagada: MontarMovel = (c, cena) => montarVersao(c, cena, 'apagada')
