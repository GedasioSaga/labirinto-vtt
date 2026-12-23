/**
 * As VERSÕES do crânio de fera (22/12/2026, item 16, família Crânios e ossos gigantes): a 1ª, de dragão, é o desenho de
 * `../cranioDeFera.ts`.
 *
 * - `carneiro`: o focinho em cunha e os dois chifres em caracol, com anéis, que quase tapam o crânio.
 * - `presas`: a fera sem chifre: a crista no alto do crânio, as têmporas fundas e duas presas em gancho que saem do focinho.
 * - `trofeu`: preso na tábua, saindo da parede (o norte encosta no muro). A sombra cai solta no chão: ele está no alto.
 * - `meioEnterrado`: o dragão de lado na terra, que cobre a bochecha e o meio de um chifre; a ponta dele sai do outro lado.
 */
import { caixa, elipse, poligono, type Forma } from '../formas'
import { contato, type Cena } from '../motor'
import { materialDaPeca, type ContextoDoMovel } from '../contexto'
import { luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { alisar, boca, calombo, calomboGirado, cano, crista, emendar, escadaDoDente, esculpir, MANCHA_DO_OSSO, porEscultura, porTerra, type Relevo } from '../apoioDosOssosGigantes'
import { ANEIS_DO_DRAGAO, DRAGAO, naPegadaDaFera, porFera, relevoDoDragao, type Fera } from '../cranioDeFera'
import type { VersoesDesenhadas } from '.'

// ---------- o carneiro ----------

const CUNHA = cano([[0, -26, 17, 6], [0, -8, 20, 7], [0, 8, 17, 6], [0, 26, 12.5, 4], [0, 44, 9.6, 2], [0, 59, 7.4, 1]], 0.7)
const FIO_DO_CARNEIRO = crista([[0, -14, 5, 24], [0, 12, 4.6, 20.5], [0, 34, 4, 15]])
const ARO_DO_CARNEIRO = crista(alisar([[15, 10, 4.6, 18], [24, 6, 5, 19], [28, -4, 5, 18.5], [23, -14, 5, 19]], 2))

const CARNEIRO: Fera = {
  relevo: (ax, y) => {
    let z = CUNHA(ax, y)
    z = emendar(z, calombo(ax - 19, y + 3, 13, 14, 18, 0.5), 4)
    z = emendar(z, ARO_DO_CARNEIRO(ax, y), 2.5)
    return emendar(z, FIO_DO_CARNEIRO(ax, y), 3)
  },
  caixa: [-37, -45, 37, 68],
  vaos: [
    { forma: boca(21.5, -2.5, 5.4, 7, 0.2, 0.3), parede: 2.8, fundo: 16 },
    { forma: boca(3.5, 46, 2.1, 10.5, -0.07, 0.2), parede: 1.5, fundo: 9 },
  ],
  dentes: [],
  chifre: {
    nos: [[8, -24, 12.5, 9], [19, -38, 14, 9], [37, -45, 13.6, 8], [53, -37, 12.6, 7], [60, -18, 11.4, 6], [54, 1, 10.2, 4], [41, 8, 8.4, 3], [31, 1, 6.6, 2], [31, -12, 5, 2], [39, -18, 3.4, 1], [45, -13, 1.4, 0]],
    aneis: { passo: 5.2, degrau: 0.13 },
    porCima: true,
  },
  rachas: [
    [0.7, [[4, -8], [7, 2], [3, 11], [6, 20]]],
    [0.55, [[-9, 16], [-5, 24], [-8, 32]]],
  ],
}

const carneiro = naPegadaDaFera((c, cena) => {
  porFera(c, cena, { x: 0, y: -1, ang: 0, kx: 1, ky: 1 }, CARNEIRO, { sem: 41, alta: 24 })
})

// ---------- a fera das presas ----------

const CRISTA_DO_ALTO = crista([[0, -61, 5, 18], [0, -50, 4.8, 27], [0, -34, 4.8, 27.5], [0, -18, 5, 24]])
const NUCA = crista(alisar([[0, -61, 5.6, 18], [11, -59, 6, 17], [22, -51, 5.4, 13]], 2))
/** A sobrancelha: sai da crista do alto, desce para o nariz e acaba numa ponta por trás da órbita. */
const CENHO = crista(alisar([[7, 4, 4.8, 21.5], [13, -6, 6.2, 24.5], [22, -16, 7, 26], [32, -23, 5.8, 21.5], [38, -26, 3.2, 15]], 2))
/** O osso da bochecha: sai do lado do focinho, abre e volta para a nuca. */
const BOCHECHA = crista(alisar([[14, 14, 6.4, 17], [26, 11, 7, 18], [39, 1, 7.6, 18.5], [43, -14, 7, 17.5], [38, -29, 6.4, 16], [27, -40, 6, 15]], 2))
const FOCINHO = cano([[0, -12, 20, 3], [0, 8, 16.4, 4], [0, 26, 14.6, 5], [0, 37, 13.6, 4]], 0.85)
const NASAL = crista([[0, -14, 5.6, 23], [0, 6, 5.6, 23], [0, 27, 5, 21]])
/** O inchaço do osso em volta da raiz da presa. */
const RAIZ_DA_PRESA = calomboGirado(13, 28, 8.4, 13, 21.5, -0.3, 0.5)

const PRESAS: Fera = {
  relevo: (ax, y) => {
    // As têmporas, fundas dos dois lados da crista: é onde o músculo da mordida prendia.
    let z = calombo(ax, y + 26, 37, 31, 13, 0.85)
    z = emendar(z, calombo(ax, y + 38, 17, 25, 21, 0.7), 4)
    z = emendar(z, FOCINHO(ax, y), 4)
    z = emendar(z, BOCHECHA(ax, y), 4)
    z = emendar(z, CENHO(ax, y), 3)
    z = emendar(z, NASAL(ax, y), 3)
    z = emendar(z, RAIZ_DA_PRESA(ax, y), 3)
    z = emendar(z, NUCA(ax, y), 3)
    return emendar(z, CRISTA_DO_ALTO(ax, y), 3)
  },
  caixa: [-52, -67, 52, 52],
  vaos: [
    { forma: boca(26, -5.5, 11, 7.8, -0.5, 0.45), parede: 4.4, fundo: 20 },
    { forma: boca(4.8, 38.5, 4.8, 6.4, -0.4, 0.2), parede: 2.6, fundo: 15 },
  ],
  dentes: [
    [2.8, 46, 1.57, 5.2, 9, 0],
    [8, 44.5, 1.45, 5.8, 11, -0.4],
    [14.4, 17, 0.42, 7.4, 13, -2.4],
    [16.6, 8, 0.4, 6.4, 10.5, -1.8],
  ],
  rachas: [
    [0.85, [[8, -56], [12, -47], [7, -39], [12, -30], [9, -22]]],
    [0.7, [[-7, 32], [-4, 24], [-8, 16], [-5, 8]]],
    [0.7, [[-34, -34], [-26, -31], [-22, -36], [-15, -32]]],
    [0.6, [[-49, -10], [-43, -13], [-39, -8]]],
  ],
}

/** A presa: grossa na raiz, abre para fora do focinho e volta para dentro na ponta. */
const GANCHO = cano(alisar([[12, 27, 8.4, 4], [23, 34, 8.8, 4], [31.5, 44, 7.8, 3], [32.5, 55, 5.4, 2], [27, 63, 2.6, 1], [22.5, 66.4, 0.8, 0]], 4), 0.9)

const presas = naPegadaDaFera((c, cena) => {
  const luz = luzNaCoisa(c.giro, 0)
  const alarga = 1.07
  const e = esculpir((x, y) => GANCHO(Math.abs(x) / alarga, y), [-48, 14, 48, 67], luz, { pe: 3 })
  porEscultura(c, cena, e, luz, { escada: escadaDoDente(c.m.osso), sem: 63, mancha: { cor: MANCHA_DO_OSSO, quanto: 0.3 } }, 12)
  porFera(c, cena, { x: 0, y: 0, ang: 0, kx: alarga, ky: 0.985 }, PRESAS, { sem: 61, alta: 22, faltam: [-2] })
})

// ---------- o troféu ----------

/** O bicho de chifre aberto: o crânio do dragão, sem os espinhos da nuca, e os chifres para a frente. */
const DE_CHIFRE_ABERTO: Fera = {
  ...DRAGAO,
  relevo: (ax, y) => relevoDoDragao(ax, y, false),
  caixa: [-60, -48, 60, 62],
  chifre: {
    nos: [[28, -25, 9.4, 10], [41, -34, 10.6, 9], [55, -30, 9.6, 7], [64, -17, 7.8, 5], [67, -1, 5.4, 3], [65, 12, 2.8, 0], [61, 20, 0.8, 0]],
    aneis: ANEIS_DO_DRAGAO,
    porCima: true,
  },
}

/** A tábua na parede: em cima a espessura dela, clara, e embaixo a face em escudo, com o friso e os dois cravos. */
function porTabua(c: ContextoDoMovel, cena: Cena): void {
  const P = c.peca
  const escudo = (f: number, y0: number, y1: number): Forma => poligono([[-50 * f, y0], [50 * f, y0], [50 * f, y1 - 12], [41 * f, y1 - 4], [24 * f, y1], [-24 * f, y1], [-41 * f, y1 - 4], [-50 * f, y1 - 12]])
  const face = escudo(1, -61, -34)
  const tampo = caixa(-51, -67, 51, -60.4, 1.2)
  cena.sombras.push(contato(tampo, 0.34), { forma: face, z: 34, solta: true, forca: 0.26, suave: 3 })
  cena.partes.push(
    P(face, materialDaPeca('nogueira'), { tabua: 0, bisel: 2, contorno: 0.24, semente: 81 }),
    P(escudo(0.88, -58, -38), materialDaPeca('carvalho'), { tabua: 0, tom: 0.86, bisel: 1, contorno: 0.3, semente: 82 }),
    P(tampo, materialDaPeca('carvalho'), { tabua: 0, bisel: 1.2, contorno: 0.24, semente: 83, projeta: { dist: 1.4, forca: 0.4, suave: 0.8 } }),
  )
  for (const x of [-39, 39]) cena.partes.push(P(elipse(x, -54.6, 2.8, 2.6), materialDaPeca('ferro'), { tabua: 0, bisel: 1.6, contorno: 0.3, semente: 84, projeta: { dist: 1, forca: 0.4, suave: 0.6 } }))
}

const trofeu = naPegadaDaFera((c, cena) => {
  porTabua(c, cena)
  porFera(c, cena, { x: 0, y: -3, ang: 0, kx: 0.98, ky: 0.98 }, DE_CHIFRE_ABERTO, { sem: 71, noAr: 40, quanto: 0.12 })
})

// ---------- meio enterrado ----------

/** O monte que cobre a bochecha e a raiz do chifre, e desce até o focinho. */
const terraDaFrente: Relevo = (x, y) => {
  let z = calombo(x + 21, y - 7, 27, 24, 13, 0.6)
  z = emendar(z, calombo(x + 4, y - 32, 28, 16, 10, 0.6), 9)
  return emendar(z, calombo(x + 36, y - 25, 22, 16, 8, 0.6), 9)
}
const terraDeTras: Relevo = (x, y) => emendar(calombo(x + 4, y - 4, 61, 50, 5, 0.9), calombo(x - 30, y - 40, 34, 19, 5, 0.7), 3)

const meioEnterrado = naPegadaDaFera((c, cena) => {
  const luz = luzNaCoisa(c.giro, 0)
  porTerra(c, cena, luz, { relevo: terraDeTras, caixa: [-66, -48, 66, 61], sem: 91, torroes: [[59, 34, 3], [52, 47, 2.2], [-22, -36, 2.6]] })
  porFera(c, cena, { x: 11, y: 3, ang: -0.5, kx: 0.9, ky: 0.9 }, DRAGAO, { sem: 93, quanto: 0.4, alta: 18, faltam: [3] })
  porTerra(c, cena, luz, { relevo: terraDaFrente, caixa: [-59, -20, 26, 50], sem: 95, torroes: [[1, -7, 2.8], [15, 20, 2.4], [-26, -18, 3], [-58, 30, 2.4], [24, 40, 2]] })
})

export const versoesDoCranioDeFera: VersoesDesenhadas = { carneiro, presas, trofeu, meioEnterrado }
