/**
 * A TAMPA DO TUBULÃO EM PÉ (14/12/2026): a calota de ferro em seis gomos, com as nervuras que os separam, o miolo e a
 * argola de puxar, e a SETA EM RELEVO que diz para onde o cano corre (`tubulaoVertical.ts`). A mesma tampa aparece
 * deitada no alto do cano, vista de cima, e em pé na escotilha, vista de frente: só a luz muda.
 */
import { hash } from '../../../ruido'
import { anel, capsula, elipse, poligono, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, faixaClara, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'

const GOMOS = 6
const UM_GOMO = (Math.PI * 2) / GOMOS

/** De onde vem a luz para uma peça redonda: pela direita da tela, para baixo dela e para quem olha. */
export interface LuzDaPecaRedonda {
  readonly luz: readonly [number, number, number]
  /** Para onde está virada a pele que brilha. */
  readonly brilho: readonly [number, number, number]
}
/** A tampa deitada, vista de cima: a luz do motor. */
export const LUZ_DE_CIMA: LuzDaPecaRedonda = { luz: [-0.62, -0.48, 0.62], brilho: [-0.33, -0.27, 0.905] }
/** A tampa em pé, de frente para quem olha: ela fica na meia sombra, e o alto à esquerda pega a luz. */
export const LUZ_DE_FRENTE: LuzDaPecaRedonda = { luz: [-0.6, -0.66, 0.36], brilho: [-0.3, -0.36, 0.883] }

export interface PedidoDaTampa {
  /** O meio dela na tela e o raio (px). */
  readonly cx: number
  readonly cy: number
  readonly raio: number
  readonly luz: LuzDaPecaRedonda
  /** Quanto os gomos estão virados (radianos). */
  readonly vira: number
  readonly tons: TonsDoMetal
  /** A escala dos detalhes: a tampa pequena tem nervura mais fina. */
  readonly detalhe: number
  readonly semente: number
  readonly projeta?: { readonly dist: number; readonly forca: number; readonly suave: number }
}

/** Onde acaba a aba lisa e onde começa o miolo (partes do raio). */
const ABA = 0.885
const MIOLO = 0.27
/** Quanto a calota tomba perto da aba (o seno do ângulo). */
const TOMBO = 0.6

/** A calota: seis gomos estufados, cada um de um tom, entre seis nervuras que vão do miolo à aba. */
export function tampaEmGomos(p: PedidoDaTampa, mat: MaterialDaPeca): PecaNaVista {
  const { cx, cy, raio, tons, detalhe: d, vira } = p
  const [lx, ly, lz] = p.luz.luz
  const [bx, by, bz] = p.luz.brilho
  const meiaNervura = 2.9 * d
  const tomDoGomo = Array.from({ length: GOMOS }, (_, i) => (hash(i, 5, p.semente) - 0.5) * 0.15)
  const semente = p.semente % 97
  return {
    forma: elipse(cx, cy, raio, raio),
    mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: p.semente,
      projeta: p.projeta,
      textura: (_u, _v, X, Y, peca, s, escala) => {
        const dx = X - cx
        const dy = Y - cy
        const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
        const [px, py] = [dx / r, dy / r]
        const t = r / raio
        const ang = Math.atan2(dx, dy) - vira
        const gomo = ang / UM_GOMO
        const qual = Math.round(gomo)
        const g = gomo - qual
        const doGomo = ((qual % GOMOS) + GOMOS) % GOMOS
        // Quantos px até o eixo da nervura mais perto, e de que lado dela.
        const daNervura = (0.5 - Math.abs(g)) * UM_GOMO * r
        const lado = g < 0 ? -1 : 1
        const naAba = degrau(ABA + 0.018 / d, ABA - 0.004, t) < 0.5
        const noMiolo = t < MIOLO

        // Para onde a pele está virada: para fora do meio (`fora`) e em volta dele (`emVolta`).
        let fora = naAba || noMiolo ? 0.1 : TOMBO * Math.min(1, t / ABA)
        let emVolta = 0
        let escuro = 0
        let gasto = 0
        if (!naAba && !noMiolo) {
          if (daNervura < meiaNervura) {
            // O lombo da nervura: cai para os dois lados.
            emVolta = -lado * 0.72 * (1 - daNervura / meiaNervura) * 0.2 + lado * -0.74 * (daNervura / meiaNervura) ** 1.5
            gasto = quina(daNervura, meiaNervura)
          } else {
            // O gomo é estufado: perto das nervuras ele cai para elas.
            emVolta = lado * 0.46 * Math.min(1, Math.abs(g) * 2) ** 4
            escuro += 0.44 * quina(daNervura - meiaNervura - 0.3 * d, 1.5 * d)
          }
        }
        // O degrau da aba e o do miolo: uma quina que pega a luz e o fio de sombra no pé dela.
        const daAba = (t - ABA) * raio
        const doMiolo = (t - MIOLO) * raio
        escuro += 0.5 * quina(daAba - 0.7 * d, 1.5 * d) + 0.46 * quina(doMiolo - 1.1 * d, 1.7 * d)
        if (Math.abs(doMiolo + 1 * d) < 1.6 * d) fora = 0.72
        if (raio - r < 1.8 * d) fora = 0.66

        const nx = px * fora + py * emVolta
        const ny = py * fora - px * emVolta
        const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny))
        const direta = nx * lx + ny * ly + nz * lz
        pintarTom(tons, direta, s)

        const mancha = ruido(dx * 0.036 / d + peca.su, dy * 0.036 / d)
        // A pincelada corre do miolo para a aba, cada gomo com a sua.
        const pincel = ruido((g * UM_GOMO * r * 0.3) / d + doGomo * 17.3 + peca.sv, (r * 0.05) / d)
        const brilha = faixaClara(Math.max(0, 1 - (nx * bx + ny * by + nz * bz)), 1.15)
        puxar(s, tons.faixa, limitar(brilha * (1 + pincel * 0.34 + mancha * 0.5), 0, 0.9))

        // A água para no pé das nervuras, do miolo e da aba: é dali que a ferrugem cresce.
        let ferrugem = 0
        if (!noMiolo) {
          const onde = ruido((dx * 0.085) / d + 9, (dy * 0.085) / d + semente)
          const alcance = (1.2 + 13 * degrau(-0.08, 0.46, onde)) * d
          if (!naAba && daNervura > meiaNervura) ferrugem = 0.66 * (1 - degrau(0.1, 1, (daNervura - meiaNervura) / alcance))
          if (doMiolo > 0) ferrugem = Math.max(ferrugem, 0.6 * (1 - degrau(0.1, 1, doMiolo / alcance)))
          ferrugem = Math.max(ferrugem, 0.6 * (1 - degrau(0.1, 1, Math.abs(daAba) / (alcance * 0.8))))
        }
        if (ferrugem > 0.02) {
          const salpico = ruido((dx * 0.5) / d + 3, (dy * 0.45) / d + peca.sv)
          enferrujar(s, limitar(ferrugem * (1 + salpico * 0.9), 0, 0.84), limitar(0.42 + mancha * 1.2 + salpico * 0.7, 0, 1), direta)
        }
        // O lombo da nervura perde a tinta em pontos.
        if (gasto > 0 && direta > 0) puxar(s, tons.faixa, gasto * degrau(-0.25, 0.3, ruido(dx * 0.12 + 5, dy * 0.12 + peca.su)) * 0.42 * limitar(direta * 1.5, 0, 1))
        const tom = naAba || noMiolo ? 0.04 : tomDoGomo[doGomo]
        clarear(s, (1 + tom + mancha * 0.18 + pincel * 0.08) * (1 - limitar(escuro, 0, 0.6)))
        s[3] += ruido(X * 0.9 + 3, Y * 0.9) * (escala < 1.5 ? 0.02 : 0.034)
        assentar(s)
      },
    },
  }
}

export interface PedidoDaArgola {
  readonly cx: number
  readonly cy: number
  /** O raio de fora e a grossura do ferro (px). */
  readonly raio: number
  readonly grossura: number
  readonly luz: LuzDaPecaRedonda
  readonly tons: TonsDoMetal
  readonly semente: number
  /** Para que lado fica o grampo que a prende (comprimento 1, na tela). */
  readonly grampo: Ponto
}

/** A argola de ferro e o grampo em que ela gira. */
export function argola(p: PedidoDaArgola, mat: MaterialDaPeca): PecaNaVista[] {
  const { cx, cy, raio, grossura: g, tons } = p
  const [lx, ly, lz] = p.luz.luz
  const [bx, by, bz] = p.luz.brilho
  const [doMeio, meia] = [raio - g / 2, g / 2]
  const [gx, gy] = [cx + p.grampo[0] * doMeio, cy + p.grampo[1] * doMeio]
  const ferro: PecaNaVista = {
    forma: anel(cx, cy, raio, raio, raio - g, raio - g),
    mat,
    o: {
      bisel: 0,
      contorno: 0.4,
      metal: 0,
      semente: p.semente,
      projeta: { dist: g * 0.62, forca: 0.5, suave: g * 0.22 },
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X - cx, Y - cy]
        const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
        const de = limitar((r - doMeio) / meia, -1, 1)
        const [nx, ny, nz] = [(dx / r) * de, (dy / r) * de, Math.sqrt(Math.max(0, 1 - de * de))]
        const direta = nx * lx + ny * ly + nz * lz
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, limitar(faixaClara(Math.max(0, 1 - (nx * bx + ny * by + nz * bz)), 3.4) * 1.1, 0, 0.9))
        const velha = degrau(0.04, 0.4, ruido(X * 0.1 + peca.su, Y * 0.1)) * 0.6
        if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
        assentar(s)
      },
    },
  }
  const grampo: PecaNaVista = {
    forma: capsula(gx - p.grampo[0] * g * 0.75, gy - p.grampo[1] * g * 0.75, gx + p.grampo[0] * g * 0.75, gy + p.grampo[1] * g * 0.75, g * 0.62),
    mat,
    o: {
      bisel: g * 0.5,
      contorno: 0.38,
      metal: 0,
      semente: p.semente + 1,
      projeta: { dist: g * 0.4, forca: 0.4, suave: g * 0.2 },
      textura: (_u, _v, X, Y, _p, s) => {
        pintarTom(tons, 0.5 - (X - gx + (Y - gy)) * (0.05 / g), s)
        assentar(s)
      },
    },
  }
  return [ferro, grampo]
}

/**
 * A seta em relevo: chapa soldada, com a haste e a ponta. `ponta` = onde ela acaba; `rumo` = para onde aponta
 * (comprimento 1, na tela); `comprimento` de fora a fora.
 */
export function setaEmRelevo(ponta: Ponto, rumo: Ponto, comprimento: number, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number, kd: number, claro: number): PecaNaVista {
  const c = comprimento
  const em = (atras: number, lado: number): Ponto => [ponta[0] - rumo[0] * atras - rumo[1] * lado, ponta[1] - rumo[1] * atras + rumo[0] * lado]
  const contorno = [em(0, 0), em(c * 0.43, c * 0.33), em(c * 0.43, c * 0.135), em(c, c * 0.135), em(c, -c * 0.135), em(c * 0.43, -c * 0.135), em(c * 0.43, -c * 0.33)]
  return {
    forma: poligono(contorno),
    mat,
    o: {
      bisel: 2.4 * kd,
      contorno: 0.42,
      metal: 0,
      semente,
      projeta: { dist: 2.8 * kd, forca: 0.42, suave: 1 },
      textura: (_u, _v, X, Y, peca, s) => {
        pintarTom(tons, claro, s)
        const mancha = ruido(X * 0.09 + peca.su, Y * 0.09)
        puxar(s, tons.faixa, limitar(0.26 + mancha * 0.5, 0, 0.7))
        // A tinta da seta descascou: onde caiu, a ferrugem aparece.
        const velha = degrau(0.1, 0.42, ruido(X * 0.13 + 7, Y * 0.13 + peca.sv)) * 0.62
        if (velha > 0.02) enferrujar(s, velha, 0.6, claro)
        assentar(s)
      },
    },
  }
}
