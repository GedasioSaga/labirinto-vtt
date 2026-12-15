/**
 * A GRADE DE PISO (14/12/2026): a chapa vazada por onde se anda, em cima da viga treliçada (`vigaTrelicada.ts`). É feita
 * de painéis soltos, cada um com a moldura dele e a malha de barras por dentro; pelos furos vê-se, escuro, o que está
 * embaixo. O miolo é mais claro porque é por ali que se pisa: a bota poliu as barras. Num canto ou outro a malha juntou
 * barro e ferrugem, e um painel está meio fora do lugar: sem isso a grade viraria um papel quadriculado.
 */
import { hash } from '../../../ruido'
import { poligono, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { LUZ, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import { LUZ_EM_PE, noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'

/** Um painel da grade, no referencial do objeto: de onde a onde ele corre, e quanto está fora do lugar. */
export interface PainelDaGrade {
  readonly de: number
  readonly ate: number
  /** Quantos px ele escorregou de través, e quanto ele está torto (px de través a cada px de comprimento). */
  readonly desvio: number
  readonly torto: number
  readonly semente: number
}

export interface PedidoDaGrade {
  readonly painel: PainelDaGrade
  readonly meiaLargura: number
  /** A altura do piso e a espessura da chapa (px). */
  readonly z: number
  readonly grossa: number
  readonly k: number
  /** Leva um ponto do objeto para a tela já girada. */
  readonly girado: (q: Ponto3) => Ponto3
}

/** Medidas da malha (px do protótipo): a moldura, o passo das barras ao comprido e de través, e a meia largura delas. */
const MOLDURA = 2.5
const PASSO_AO_LONGO = 7.6
const PASSO_DE_TRAVES = 4.7
const MEIA_BARRA = 0.92
/** Quanto do que está embaixo aparece por um furo. */
const VE_ATRAVES = 0.42

/** Os painéis de uma grade de `de` a `ate`: perto de duas casas cada um, em comprimentos desiguais. */
export function paineisDaGrade(de: number, ate: number, k: number, semente: number): PainelDaGrade[] {
  const quantos = Math.max(1, Math.round((ate - de) / (112 * k)))
  const passo = (ate - de) / quantos
  const cortes = Array.from({ length: quantos + 1 }, (_, i) => de + passo * (i + (i === 0 || i === quantos ? 0 : (hash(i, semente, 630) - 0.5) * 0.36)))
  return cortes.slice(1).map((fim, i): PainelDaGrade => {
    // Um em cada três, mais ou menos, saiu um pouco do lugar.
    const solto = hash(i, semente, 631) > 0.62 ? 1 : 0
    const para = hash(i, semente, 632) > 0.5 ? 1 : -1
    return { de: cortes[i] + (i === 0 ? 0 : 0.5 * k), ate: fim - (i === quantos - 1 ? 0 : 0.5 * k), desvio: solto * para * 1.1 * k, torto: solto * -para * 0.011, semente: semente + 17 * i }
  })
}

export function gradeNaVista(p: PedidoDaGrade, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca): PecaNaVista {
  const { k, painel } = p
  const L = LUZ_EM_PE[olhar]
  const comprimento = painel.ate - painel.de
  const canto = (a: number, t: number): Ponto => noOlhar(p.girado([painel.de + a, t + painel.desvio + painel.torto * (a - comprimento / 2), p.z]), olhar)
  const m = p.meiaLargura
  const cara = poligono([canto(0, -m), canto(comprimento, -m), canto(comprimento, m), canto(0, m)])
  const [ox, oy] = canto(0, 0)
  const [fx, fy] = canto(comprimento, 0)
  const [ux, uy] = [(fx - ox) / comprimento, (fy - oy) / comprimento]
  // A luz no referencial do painel: ao comprido e de través.
  const la = LUZ[0] * ux + LUZ[1] * uy
  const lt = -LUZ[0] * uy + LUZ[1] * ux
  const desce = olhar * p.grossa
  const b = cara.b
  const forma: Forma = desce > 0 ? { b: [b[0], b[1], b[2], b[3] + desce], d: (x, y) => Math.min(cara.d(x, y), cara.d(x, y - desce)) } : cara
  const moldura = MOLDURA * k
  const miolo = [comprimento - 2 * moldura, 2 * (m - moldura)]
  const passoA = miolo[0] / Math.max(1, Math.round(miolo[0] / (PASSO_AO_LONGO * k)))
  const passoT = miolo[1] / Math.max(1, Math.round(miolo[1] / (PASSO_DE_TRAVES * k)))
  const meia = MEIA_BARRA * k
  const tom = 1 + (hash(painel.semente, 1, 633) - 0.5) * 0.14
  return {
    forma,
    mat,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 63800 + painel.semente,
      projeta: { dist: 3.2 * k, forca: 0.42, suave: 1.2 * k },
      textura: (_u, _v, X, Y, peca, s, escala) => {
        const grao = ruido((X * 0.06) / k + peca.su, (Y * 0.06) / k + peca.sv)
        if (desce > 0 && cara.d(X, Y) > 0) {
          // A testa do painel, só na 3/4.
          pintarTom(tons, L[1] - 0.05 + grao * 0.2, s)
          enferrujar(s, 0.5 * degrau(0, 0.4, grao), 0.5, 0.2)
          assentar(s)
          return
        }
        const a = (X - ox) * ux + (Y - oy) * uy
        const t = -(X - ox) * uy + (Y - oy) * ux
        const daPonta = Math.min(a, comprimento - a)
        const doLado = m - Math.abs(t)
        const naMoldura = Math.min(daPonta, doLado)
        const mancha = ruido((a * 0.035) / k + peca.sv, (t * 0.07) / k + 1.3)
        let direta = L[2] * 0.92 + grao * 0.2
        const pisada = Math.exp(-((t / (7.5 * k)) ** 2))
        let furo = 0
        if (naMoldura < moldura) {
          const vira = doLado < daPonta ? (t > 0 ? lt : -lt) : a < comprimento - a ? -la : la
          direta += 0.62 * vira * (quina(naMoldura - 0.6 * k, 1.1 * k) - 0.7 * quina(naMoldura - moldura + 0.3 * k, 1 * k))
        } else {
          const fa = (a - moldura) / passoA
          const ft = (t + m - moldura) / passoT
          const [ca, ct] = [(fa - Math.floor(fa)) * passoA, (ft - Math.floor(ft)) * passoT]
          const da = Math.min(ca, passoA - ca) - (Math.floor(fa + 0.5) === 0 || Math.floor(fa + 0.5) === Math.round(miolo[0] / passoA) ? 0 : meia)
          const dt = Math.min(ct, passoT - ct) - (Math.floor(ft + 0.5) === 0 || Math.floor(ft + 0.5) === Math.round(miolo[1] / passoT) ? 0 : meia)
          const dentro = Math.min(da, dt)
          furo = degrau(-0.4 / escala, 0.6 / escala, dentro)
          // A parede do furo do lado de lá da luz ainda brilha um fio.
          const vira = da < dt ? (ca < passoA / 2 ? la : -la) : ct < passoT / 2 ? lt : -lt
          if (furo > 0) direta += -vira * 0.9 * quina(dentro - 0.5 * k, 0.9 * k)
        }
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, (0.1 + 0.4 * pisada * degrau(-0.35, 0.25, mancha)) * (1 - furo))
        // O barro e a ferrugem entopem a malha onde a água para: nos cantos e longe de onde se pisa.
        const suja = limitar(0.9 * degrau(0.06, 0.38, mancha - 0.16 * pisada) + 0.5 * (1 - degrau(0, 6 * k, daPonta)) * degrau(-0.1, 0.3, grao), 0, 0.85)
        if (suja > 0.02) enferrujar(s, suja * 0.8, limitar(0.5 + grao, 0, 1), direta)
        if (furo > 0) {
          const aberto = furo * (1 - 0.75 * suja)
          clarear(s, 1 - 0.58 * aberto)
          s[5] = 1 - VE_ATRAVES * aberto
        }
        clarear(s, tom)
        assentar(s)
      },
    },
  }
}
