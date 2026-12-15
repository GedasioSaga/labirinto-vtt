/**
 * BÚSSOLA DE ESFERA (14/12/2026, as peças de torre militar em ruína), de 0,6 x 0,6 casa, vista de cima: uma esfera de
 * vidro de 0,42 casa presa num aro de latão, que é o mostrador de uma pulseira aberta de couro, largada no chão ou na
 * estante. Dentro, a agulha vermelho-tijolo e marfim suspensa, sem letra nenhuma; o reflexo em vírgula em cima, à
 * esquerda. A pulseira atravessa na diagonal: a fivela numa ponta, a ponta furada na outra.
 *
 * VERSÕES: `umaAgulha` (a 1ª, aqui), `tresAgulhas` e `quebrada` (`versoes/bussolaDeEsferaVersoes.ts`). UMA AGULHA: a
 * ponta vermelha aponta para baixo na folha. TRÊS AGULHAS: uma base quadrada de latão com três esferinhas em fila, sobre
 * um forro de couro; a do meio aponta para baixo e as dos lados se torcem para ela. QUEBRADA: o vidro em estrela, a agulha
 * caída no fundo e cacos em cima da pulseira.
 *
 * Perfil `DERIVADO`: a 3/4 sai da vista de cima. MATERIAIS: `pulseira` (o couro; na de três agulhas, o forro) e `aro`
 * (o aro, a fivela, a base e o pino da agulha). O vidro e a agulha têm cor própria. ESCALA: o desenho é feito em
 * 33,6 x 33,6 (56 por casa) e cresce inteiro com o lado mais justo, centrado.
 */
import type { Rgb } from '../../ruido'
import { batida, naEscala, por, sujar, tingir as porTom, tonsDe, type EscalaDeTons, type Prancheta } from './canhaoColossal'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { agulha, estrela, LUZ_X, LUZ_Y, miolo, pele, REFLEXO_DA_PEQUENA, type Esfera } from './doBussola/vidro'
import { anel, cadeia, caixa, elipse, menos, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import { pisoDaCor, suave, tingir } from './pedraDeMuralha'

const LADO = 33.6
const ESFERA: Esfera = { cx: 0.4, cy: -0.6, r: 11.76 }
/** O caminho da pulseira, da fivela (em cima, à esquerda) à ponta furada (embaixo, à direita), e a meia largura. */
const PULSEIRA: readonly Ponto[] = [[-13.2, -11.6], [-7.5, -6.2], [0, -0.8], [7.6, 5.2], [13.6, 11.4]]
const MEIA_PULSEIRA = 3.3

const ESCURO_DO_COURO: Rgb = [0x2e, 0x22, 0x26]
const CACO: Rgb = [0xbc, 0xb6, 0xc0]
const AZINHAVRE: Rgb = [0x5c, 0x66, 0x62]
/** O escuro em que o motor levanta o pixel escuro demais: o do couro, na luz exata do piso. */
const PISO_DE_LUZ: Rgb = pisoDaCor([0x3c, 0x30, 0x38])

function prancheta(c: ContextoDoMovel, cena: Cena): Prancheta {
  return { c, cena, k: Math.min(c.w, c.h) / LADO }
}

/** O couro: a cor do material, gasto no meio, escuro e afundado na beira, com o vinco da costura. */
function pintarCouro(base: Rgb, forma: Forma, sal: number) {
  const claro: Rgb = [Math.min(220, base[0] * 1.14), Math.min(220, base[1] * 1.12), Math.min(220, base[2] * 1.12)]
  return (x: number, y: number, s: Float32Array): void => {
    const dentro = -forma.d(x, y)
    tingir(s, base, 1)
    tingir(s, ESCURO_DO_COURO, 0.22)
    tingir(s, claro, 0.4 * suave(0.2, 0.75, ruido(x * 0.22 + sal, y * 0.22)) * suave(0.8, 2.6, dentro))
    tingir(s, ESCURO_DO_COURO, 0.55 * suave(1.1, 0.1, dentro))
    // O vinco da costura, sem os pontos: um sulco fino a um palmo da beira.
    tingir(s, ESCURO_DO_COURO, 0.42 * suave(0.42, 0.06, Math.abs(dentro - 1.05)))
  }
}

/** Um retângulo girado de `ang` radianos em volta de (cx, cy). */
function retangulo(cx: number, cy: number, meiaL: number, meiaA: number, ang: number): Forma {
  const [c, s] = [Math.cos(ang), Math.sin(ang)]
  const canto = (u: number, v: number): Ponto => [cx + u * c - v * s, cy + u * s + v * c]
  return poligono([canto(-meiaL, -meiaA), canto(meiaL, -meiaA), canto(meiaL, meiaA), canto(-meiaL, meiaA)])
}

function tomDoLatao(tons: EscalaDeTons, base: number, cx: number, cy: number, r: number) {
  return (x: number, y: number, s: Float32Array, p: Parameters<typeof batida>[2]): void => {
    porTom(s, tons, base + (0.36 * ((x - cx) * LUZ_X + (y - cy) * LUZ_Y)) / r + batida(x * 4, y * 4, p) * 0.5)
    sujar(s, AZINHAVRE, 0.4 * suave(0.05, 0.3, ruido(x * 0.5 + cx, y * 0.5)))
  }
}

/** A pulseira aberta: o couro, a fivela de latão numa ponta e os dois furos gastos na outra. */
function pulseira(pr: Prancheta, couro: Rgb, tons: EscalaDeTons): void {
  const forma = cadeia(PULSEIRA, MEIA_PULSEIRA)
  pr.cena.sombras.push(contato(naEscala(forma, pr.k), 0.3))
  por(pr, forma, pintarCouro(couro, forma, 3), { contorno: 0.34, bisel: 0.6, projeta: { dist: 0.5, forca: 0.3 } })
  const [a, b] = [PULSEIRA[PULSEIRA.length - 1], PULSEIRA[PULSEIRA.length - 2]]
  for (const f of [0.18, 0.62]) {
    const [hx, hy] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    por(pr, elipse(hx, hy, 0.85, 0.75), (_x, _y, s) => tingir(s, ESCURO_DO_COURO, 1), { contorno: 0.2 })
  }
  const [f0, f1] = [PULSEIRA[0], PULSEIRA[1]]
  const ang = Math.atan2(f1[1] - f0[1], f1[0] - f0[0])
  const [fx, fy] = [f0[0] + Math.cos(ang) * 2.2, f0[1] + Math.sin(ang) * 2.2]
  const fivela = menos(retangulo(fx, fy, 2.6, MEIA_PULSEIRA + 1.3, ang), retangulo(fx, fy, 1.3, MEIA_PULSEIRA + 0.1, ang))
  por(pr, fivela, tomDoLatao(tons, 0.48, fx, fy, 4), { contorno: 0.36, bisel: 0.4, projeta: { dist: 0.6, forca: 0.34 } })
  por(pr, retangulo(fx + Math.cos(ang) * 1.6, fy + Math.sin(ang) * 1.6, 2.2, 0.42, ang), tomDoLatao(tons, 0.56, fx, fy, 4), { contorno: 0.3 })
}

/** O aro de latão em volta da esfera, com as duas orelhas que o prendem na pulseira. */
function aro(pr: Prancheta, e: Esfera, tons: EscalaDeTons): void {
  const ang = Math.atan2(PULSEIRA[3][1] - PULSEIRA[1][1], PULSEIRA[3][0] - PULSEIRA[1][0])
  for (const lado of [-1, 1]) {
    const [ox, oy] = [e.cx + Math.cos(ang) * lado * (e.r + 1.6), e.cy + Math.sin(ang) * lado * (e.r + 1.6)]
    por(pr, retangulo(ox, oy, 1.9, 2.6, ang), tomDoLatao(tons, 0.42, ox, oy, 3), { contorno: 0.34, bisel: 0.4 })
  }
  por(pr, anel(e.cx, e.cy, e.r + 1.5, e.r + 1.5, e.r - 0.2, e.r - 0.2), tomDoLatao(tons, 0.46, e.cx, e.cy, e.r), { contorno: 0.36, bisel: 0.5, projeta: { dist: 0.7, forca: 0.36 } })
}

/**
 * A sombra da bola no chão, caída para baixo, à direita. Rente (altura 0): na 3/4 derivada, sombra com altura vira
 * coluna, e a bola subiria num pé escuro.
 */
function sombraDaBola(pr: Prancheta, e: Esfera): void {
  pr.cena.sombras.push(contato(naEscala(elipse(e.cx + e.r * 0.3, e.cy + e.r * 0.34, e.r * 0.98, e.r * 0.9), pr.k), 0.34))
}

interface EstadoDaEsfera {
  readonly quebrada: boolean
}

function esferaNo(estado: EstadoDaEsfera): MontarMovel {
  return (c, cena) => {
    const pr = prancheta(c, cena)
    const latao = tonsDe(c.m.aro.rgb)
    cena.corDoPiso = PISO_DE_LUZ
    pulseira(pr, c.m.pulseira.rgb, latao)
    sombraDaBola(pr, ESFERA)
    miolo(pr, ESFERA, 'escuro', 5)
    if (estado.quebrada) {
      // A agulha caiu do pino e deitou torta no fundo, embaixo, à direita.
      agulha(pr, { cx: ESFERA.cx + 2.4, cy: ESFERA.cy + 4.2, comprimento: 16, largura: 3, angulo: 17, encurta: 0.86, pino: latao })
      pele(pr, ESFERA, 'escuro', REFLEXO_DA_PEQUENA)
      estrela(pr, ESFERA, ESFERA.cx + 4.2, ESFERA.cy - 3.6, 10.5, 0.62)
    } else {
      agulha(pr, { cx: ESFERA.cx, cy: ESFERA.cy, comprimento: 17.6, largura: 3.2, angulo: 90, pino: latao })
      pele(pr, ESFERA, 'escuro', REFLEXO_DA_PEQUENA)
    }
    aro(pr, ESFERA, latao)
    if (estado.quebrada) {
      const cacos: readonly (readonly Ponto[])[] = [[[-12.4, 9.6], [-10.9, 8.9], [-10.2, 10.3], [-11.6, 11]], [[-6.6, 14], [-5.1, 13.3], [-4.6, 14.6]], [[13.6, -3.6], [15, -2.9], [14.2, -1.8], [13.3, -2.4]]]
      for (const caco of cacos) por(pr, poligono(caco), (x, y, s) => tingir(s, CACO, 0.8 + 0.2 * ruido(x, y)), { contorno: 0.3, alfa: 0.62, projeta: { dist: 0.4, forca: 0.3 } })
    }
  }
}

/** UMA AGULHA: a ponta vermelha para baixo na folha (a 1ª versão). */
export const montarBussolaDeEsfera: MontarMovel = esferaNo({ quebrada: false })
/** QUEBRADA: o vidro em estrela, a agulha caída e os cacos. */
export const montarBussolaDeEsferaQuebrada: MontarMovel = esferaNo({ quebrada: true })

/** As três esferinhas em fila na base de latão: [x, para onde a ponta vermelha aponta]. */
const ESFERINHAS: readonly (readonly [number, number])[] = [[-9.2, 22], [0, 90], [9.2, 157]]

/** TRÊS AGULHAS: a base quadrada de latão sobre o forro de couro, com as três esferinhas. */
export const montarBussolaDeEsferaTresAgulhas: MontarMovel = (c, cena) => {
  const pr = prancheta(c, cena)
  const latao = tonsDe(c.m.aro.rgb)
  cena.corDoPiso = PISO_DE_LUZ
  const forro = retangulo(0.3, 0.4, 15.6, 15.2, -0.07)
  cena.sombras.push(contato(naEscala(forro, pr.k), 0.3))
  por(pr, forro, pintarCouro(c.m.pulseira.rgb, forro, 9), { contorno: 0.34, bisel: 0.6 })
  const base = caixa(-13.4, -13.4, 13.4, 13.4, 2)
  cena.sombras.push(contato(naEscala(caixa(-12.6, -12.2, 14.8, 14.6, 2), pr.k), 0.3))
  por(pr, base, (x, y, s, p) => {
    // O friso gravado a um dedo da beira e o azinhavre nos cantos.
    const beira = Math.min(13.4 - Math.abs(x), 13.4 - Math.abs(y))
    porTom(s, latao, 0.42 + 0.1 * ((x * LUZ_X + y * LUZ_Y) / 13.4) + batida(x * 3, y * 3, p) * 0.6 - 0.22 * suave(0.5, 0.1, Math.abs(beira - 2.1)))
    sujar(s, AZINHAVRE, 0.5 * suave(3.5, 0.5, beira) * suave(0, 0.3, ruido(x * 0.4, y * 0.4)))
  }, { contorno: 0.36, bisel: 1.1, projeta: { dist: 0.8, forca: 0.36 } })
  for (const [x, angulo] of ESFERINHAS) {
    const e: Esfera = { cx: x, cy: 0.6, r: 4.1 }
    sombraDaBola(pr, e)
    miolo(pr, e, 'escuro', 11 + x)
    agulha(pr, { cx: e.cx, cy: e.cy, comprimento: 6.2, largura: 1.5, angulo, pino: latao })
    pele(pr, e, 'escuro', REFLEXO_DA_PEQUENA)
    por(pr, anel(e.cx, e.cy, e.r + 1, e.r + 1, e.r - 0.15, e.r - 0.15), tomDoLatao(latao, 0.5, e.cx, e.cy, e.r), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.5, forca: 0.34 } })
  }
}
