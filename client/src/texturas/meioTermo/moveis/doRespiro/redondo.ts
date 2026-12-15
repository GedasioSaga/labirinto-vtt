/**
 * O RESPIRO REDONDO (14/12/2026): um anel grosso de ferro aparafusado, com a dobradiça de um lado e o trinco do outro, e
 * dentro dele quatro barras cruzadas, duas de cada lado, por cima do escuro. Os parafusos são vermelho-ferrugem.
 */
import { hash, type Rgb } from '../../../ruido'
import { quina } from '../doCorpoEmPe/chapaEmPe'
import { LUZ_EM_PE, type Ponto3 } from '../doCorpoEmPe/corpo'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { capsula, elipse, menos } from '../formas'
import { ruido, type Sombra } from '../motor'
import { LUZ, type PecaNaVista } from '../tubosEmDuasVistas'
import { barraDa, chapaDa, comAzinhavre, ESCURO, parafusoDa, sombraRasa, varaoDa, type Obra } from './obra'

/** As medidas, em px do protótipo numa casa: o raio do anel (0,8 casa de ponta a ponta), a largura dele e a altura. */
const RAIO = 22.4
const LARGURA_DO_ANEL = 7
const ALTURA = 8.5
/** A nesga da parede de dentro que a luz alcança. */
const PAREDE_DE_DENTRO: Rgb = [0x6a, 0x56, 0x5c]

/** Onde vão as barras de cada lado, pelo tamanho do respiro em casas: o grande ganha barras, e não barras gordas. */
function afastamentos(casas: number): readonly number[] {
  if (casas < 1.7) return [-0.36, 0.36]
  return casas < 2.9 ? [-0.54, 0, 0.54] : [-0.66, -0.22, 0.22, 0.66]
}

interface Medidas {
  readonly raio: number
  readonly dentro: number
  readonly alto: number
  /** O meio da boca na tela. */
  readonly boca: number
}

function medidasDe(o: Obra, k: number): Medidas {
  const alto = ALTURA * o.d
  return { raio: RAIO * k, dentro: RAIO * k - LARGURA_DO_ANEL * o.d, alto, boca: -o.olhar * alto }
}

/** O fundo: escuro, com a parede de dentro aparecendo do lado que a luz alcança. */
function fundoNaVista(o: Obra, m: Medidas): PecaNaVista {
  const { d, olhar } = o
  const r = m.dentro + 1.5 * d
  return {
    forma: elipse(0, m.boca, r, r),
    mat: o.moldura.mat,
    o: {
      bisel: 0,
      contorno: 0,
      metal: 0,
      semente: o.semente + 1,
      textura: (_u, _v, X, Y, peca, s) => {
        // O fundo está mais longe que a boca: na 3/4 ele desce, e a parede de trás aparece em cima dele.
        const longe = Math.hypot(X, Y - m.boca - olhar * 1.1 * m.alto) / m.dentro
        const daBoca = Math.hypot(X, Y - m.boca) / m.dentro
        const paraALuz = (X * 0.79 + (Y - m.boca) * 0.61) / (m.dentro * Math.max(0.2, daBoca))
        const naParede = olhar === 1 ? degrau(0.97, 1.03, longe) : degrau(0.8, 0.9, daBoca)
        const grao = ruido((X * 0.14) / d + peca.su, (Y * 0.14) / d + peca.sv)
        for (let i = 0; i < 3; i += 1) s[i] = ESCURO[i]
        puxar(s, PAREDE_DE_DENTRO, naParede * (olhar === 1 ? 0.5 + 0.3 * grao : 0.9 * degrau(0.1, 0.9, paraALuz)))
        if (naParede > 0.2) enferrujar(s, 0.5 * degrau(0, 0.4, grao) * naParede, 0.5, 0.2)
        assentar(s)
      },
    },
  }
}

/** As barras cruzadas: um par por baixo e o outro por cima, amarradas em cada encontro por uma chapinha com rebite. */
function barrasNaVista(o: Obra, m: Medidas, casas: number, giro: number): PecaNaVista[] {
  const { d } = o
  const em = afastamentos(casas)
  const [cs, sn] = [Math.cos(giro), Math.sin(giro)]
  const ponto = (ao: number, de: number, z: number): Ponto3 => [ao * cs - de * sn, ao * sn + de * cs, z]
  const zs = [m.alto - 5.6 * d, m.alto - 2.4 * d]
  const par = (qual: 0 | 1): PecaNaVista[] =>
    em.map((f, i) => {
      const de = (f + (hash(i + qual * 5, o.semente, 671) - 0.5) * 0.07) * m.dentro
      // A ponta entra só um pouco debaixo do anel: mais comprida, a sombra dela sairia do outro lado, na parede da caixa.
      const meia = Math.sqrt(m.dentro * m.dentro - de * de) + 0.8 * d
      const [a, b] = qual === 0 ? [ponto(de, -meia, zs[0]), ponto(de, meia, zs[0])] : [ponto(-meia, de, zs[1]), ponto(meia, de, zs[1])]
      return comAzinhavre(varaoDa(o, o.grade, a, b, (qual === 0 ? 2.1 : 2.3) * d, { semente: o.semente + 20 + qual * 10 + i, ferrugem: 0.6, claro: qual === 0 ? 0.62 : 0.95, afastada: (qual === 0 ? 3 : 2.4) * d }), d, 0.5)
    })
  const chapinhas = em.flatMap((f, i) =>
    em.flatMap((g, j) => {
      const z = zs[1] + 2.3 * d
      const [x, y, l] = [f * m.dentro, g * m.dentro, 2.05 * d]
      return chapaDa(o, o.moldura, { contorno: [ponto(x - l, y - l, z), ponto(x + l, y - l, z), ponto(x + l, y + l, z), ponto(x - l, y + l, z)], vira: [0, 0, 1], rebites: [ponto(x, y, z)], grossa: 0.7 * d, raioDoRebite: 1.05 * d }, { semente: o.semente + 60 + i * 4 + j, ferrugem: 0.8, afastada: 1.2 * d })
    }),
  )
  return [...par(0), ...par(1), ...chapinhas]
}

/** O lado do anel, que só aparece na 3/4. */
function ladoNaVista(o: Obra, m: Medidas): PecaNaVista[] {
  if (o.olhar === 0) return []
  const L = LUZ_EM_PE[1]
  return [
    {
      forma: capsula(0, -m.alto, 0, 0, m.raio),
      mat: o.moldura.mat,
      o: {
        bisel: 0,
        contorno: 0.38,
        metal: 0,
        semente: o.semente + 2,
        textura: (_u, _v, X, Y, peca, s) => {
          const n = Math.min(1, Math.abs(X) / m.raio)
          const direta = Math.sign(X) * n * L[0] + Math.sqrt(1 - n * n) * L[1]
          const grao = ruido((X * 0.1) / o.d + peca.su, (Y * 0.06) / o.d)
          pintarTom(o.moldura.tons, direta + grao * 0.24, s)
          const escorre = degrau(0.02, 0.36, ruido((X * 0.24) / o.d + peca.sv, (Y * 0.03) / o.d))
          if (escorre > 0.02) enferrujar(s, 0.55 * escorre, 0.4 + grao, direta)
          assentar(s)
        },
      },
    },
  ]
}

/** A face do anel: chanfrada por fora e por dentro, em duas metades soldadas. */
function anelNaVista(o: Obra, m: Medidas, giro: number): PecaNaVista {
  const { d } = o
  const { tons, mat } = o.moldura
  const [gx, gy] = o.girado([Math.cos(giro + 1.1), Math.sin(giro + 1.1), 0])
  return {
    forma: menos(elipse(0, m.boca, m.raio, m.raio), elipse(0, m.boca, m.dentro, m.dentro)),
    mat,
    o: {
      bisel: 0,
      contorno: 0.4,
      metal: 0,
      semente: o.semente + 3,
      projeta: { dist: 3.4 * d, forca: 0.42, suave: 1.2 * d },
      textura: (_u, _v, X, Y, peca, s) => {
        const [x, y] = [X, Y - m.boca]
        const r = Math.hypot(x, y) || 1
        const paraALuz = (x * LUZ[0] + y * LUZ[1]) / r
        const [fora, dentro] = [m.raio - r, r - m.dentro]
        const grao = ruido((X * 0.09) / d + peca.su, (Y * 0.09) / d + peca.sv)
        // O chanfro de fora cai para fora, o de dentro para dentro.
        const direta = LUZ[2] + grao * 0.2 + 0.85 * paraALuz * (1 - degrau(1.2 * d, 2.1 * d, fora)) - 0.8 * paraALuz * (1 - degrau(0.8 * d, 1.5 * d, dentro))
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, 0.6 * quina(fora - 2.1 * d, 0.8 * d) * degrau(0, 0.7, paraALuz + 0.2 + grao * 0.5) + 0.4 * quina(dentro - 1.5 * d, 0.7 * d) * degrau(0, 0.7, -paraALuz))
        // A emenda das duas metades: um risco de solda, com ferrugem dos dois lados.
        const naSolda = Math.abs(x * gx + y * gy)
        const ferrugem = Math.max(0.65 * degrau(0.04, 0.38, ruido((X * 0.15) / d + peca.sv, (Y * 0.15) / d + 7)), 0.7 * (1 - degrau(0, 4 * d, naSolda)) * (0.6 + grao))
        if (ferrugem > 0.02) enferrujar(s, ferrugem, 0.5 + grao, direta)
        puxar(s, tons.faixa, 0.36 * quina(naSolda - 0.9 * d, 0.7 * d))
        clarear(s, 1 - 0.4 * quina(naSolda, 0.9 * d))
        assentar(s)
      },
    },
  }
}

/** A dobradiça de um lado e o trinco do outro: quebram o círculo, e dizem que a tampa abre. */
function ferragemNaVista(o: Obra, m: Medidas, giro: number): PecaNaVista[] {
  const { d } = o
  const noAnel = (angulo: number, r: number, de: number, z: number): Ponto3 => [Math.cos(angulo) * r - Math.sin(angulo) * de, Math.sin(angulo) * r + Math.cos(angulo) * de, z]
  const abre = giro + Math.PI + 0.12
  const fecha = giro + 0.06
  const velha = { ferrugem: 0.9, dasPontas: 5 }
  const paraCima: Ponto3 = [0, 0, 1]
  return [
    ...[-1, 1].map((s, i) => barraDa(o, o.moldura, { a: noAnel(abre, m.dentro + 1.4 * d, s * 4.4 * d, m.alto + 1.4 * d), b: noAnel(abre, m.raio + 3.4 * d, s * 4.4 * d, m.alto + 1.4 * d), vira: paraCima, larg: 4 * d, alto: 2.4 * d }, { semente: o.semente + 90 + i, ...velha, afastada: 1.4 * d })),
    varaoDa(o, o.grade, noAnel(abre, m.raio + 2.4 * d, -6.6 * d, m.alto + 1.4 * d), noAnel(abre, m.raio + 2.4 * d, 6.6 * d, m.alto + 1.4 * d), 1.9 * d, { semente: o.semente + 93, ferrugem: 0.7, claro: 0.95, afastada: 2 * d }),
    barraDa(o, o.moldura, { a: noAnel(fecha, m.dentro - 1.6 * d, 0, m.alto + 1.6 * d), b: noAnel(fecha, m.raio + 3.6 * d, 0, m.alto + 1.6 * d), vira: paraCima, larg: 5.4 * d, alto: 3 * d }, { semente: o.semente + 94, ...velha, afastada: 2 * d }),
    parafusoDa(o, noAnel(fecha, m.raio + 0.6 * d, 0, m.alto + 3 * d), 1.7 * d, o.semente + 95),
  ]
}

export function redondoNaVista(o: Obra, k: number): PecaNaVista[] {
  const m = medidasDe(o, k)
  const { d } = o
  const giro = 0.22 + (hash(1, o.semente, 672) - 0.5) * 0.24
  const meio = (m.raio + m.dentro) / 2 + 0.2 * d
  const n = Math.max(8, Math.round((2 * Math.PI * meio) / (14.6 * d)))
  // Um parafuso ou outro já caiu.
  const falta = hash(2, o.semente, 673) > 0.55 ? Math.floor(hash(3, o.semente, 674) * n) : -1
  const parafusos = Array.from({ length: n }, (_, i) => i)
    .filter((i) => i !== falta)
    .map((i) => {
      const t = giro + ((i + 0.5) / n) * Math.PI * 2
      return parafusoDa(o, [Math.cos(t) * meio, Math.sin(t) * meio, m.alto + 0.6 * d], 2.05 * d, o.semente + 120 + i)
    })
  return [...ladoNaVista(o, m), fundoNaVista(o, m), ...barrasNaVista(o, m, k, giro), anelNaVista(o, m, giro), ...parafusos, ...ferragemNaVista(o, m, giro)]
}

export function sombraDoRedondo(o: Obra, k: number): Sombra[] {
  return [sombraRasa(([x, y]) => capsula(0, 0, x, y, RAIO * k), ALTURA * o.d, o.d)]
}
