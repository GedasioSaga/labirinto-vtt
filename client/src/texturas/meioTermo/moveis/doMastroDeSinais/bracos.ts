/**
 * OS QUATRO BRAÇOS TRELIÇADOS (14/12/2026): três banzos (dois em cima e um embaixo, no meio) e a diagonal em zigue-zague
 * entre eles, afinando até a ponta, onde fica a lâmpada na gaiola. Saem de baixo do mirante, em cruz.
 *
 * De cima basta o zigue-zague de cima, com o banzo de baixo escuro no meio. Na 3/4 entra também o da face virada para
 * quem olha, que é o que dá a altura da treliça. Um braço tem uma diagonal solta, pendurada; uma lâmpada está quebrada.
 */
import type { Rgb } from '../../../ruido'
import { cadeia, elipse, type Ponto } from '../formas'
import { ruido, type Sombra } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, puxar } from '../doTubulao/chapa'
import { noOlhar, silhuetaDoCorpo, type Perfil, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, sombraDaBarra } from '../doCorpoEmPe/barras'
import { texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { GIRO_DA_CRUZ, R, sombraDe, Z, type Obra } from './obra'

export const BRACOS = 4
const PAINEIS = 6
/** De onde o braço sai (dentro da coluna) e a meia largura e o fundo dele, na raiz e na ponta. */
const RAIZ = { r: 14, meia: 9, fundo: 14 } as const
const PONTA = { r: R.braco, meia: 3.4, fundo: 5.5 } as const
/** A lâmpada que quebrou e a diagonal que se soltou (braço, painel). */
const LAMPADA_QUEBRADA = 2
const DIAGONAL_SOLTA = { braco: 3, painel: 4 } as const

const AMBAR: Rgb = [0xc4, 0x92, 0x58]
const BRASA: Rgb = [0x78, 0x48, 0x38]
const VIDRO_MORTO: Rgb = [0x40, 0x38, 0x48]

export function anguloDoBraco(i: number): number {
  return GIRO_DA_CRUZ + (i * Math.PI) / 2
}

/** Um ponto do braço `i`: `t` da raiz à ponta, `lado` de -1 a 1 e `desce` de 0 (banzo de cima) a 1 (o de baixo). */
function noBraco(o: Obra, i: number, t: number, lado: number, desce: number): Ponto3 {
  const a = anguloDoBraco(i)
  const r = RAIZ.r + (PONTA.r - RAIZ.r) * t
  const meia = (RAIZ.meia + (PONTA.meia - RAIZ.meia) * t) * lado
  const fundo = (RAIZ.fundo + (PONTA.fundo - RAIZ.fundo) * t) * desce
  return o.em(Math.cos(a) * r - Math.sin(a) * meia, Math.sin(a) * r + Math.cos(a) * meia, Z.braco - fundo)
}

function umBraco(o: Obra, i: number, olhar: Olhar): PecaNaVista[] {
  const { kd, tons, mastro } = o
  const p = (t: number, lado: number, desce: number): Ponto3 => noBraco(o, i, t, lado, desce)
  const semente = 71400 + i * 40
  const pecas: PecaNaVista[] = [barraNoAr(p(0, 0, 1), p(0.97, 0, 1), 1.6 * kd, olhar, tons.ferro, mastro, { semente, claro: 0.22, ferrugem: 0.8 })]
  if (olhar === 1) {
    // A face da treliça virada para quem olha.
    const frente = p(0.5, 1, 0)[1] > p(0.5, -1, 0)[1] ? 1 : -1
    for (let j = 0; j < PAINEIS; j += 1) {
      const [de, meio, ate] = [j / PAINEIS, (j + 0.5) / PAINEIS, (j + 1) / PAINEIS]
      pecas.push(barraNoAr(p(de, frente, 0), p(meio, 0, 1), 0.95 * kd, olhar, tons.ferro, mastro, { semente: semente + 20 + j, claro: 0.42 }))
      pecas.push(barraNoAr(p(meio, 0, 1), p(ate, frente, 0), 0.95 * kd, olhar, tons.ferro, mastro, { semente: semente + 28 + j, claro: 0.56 }))
    }
  }
  for (let j = 0; j < PAINEIS; j += 1) {
    const lado = j % 2 === 0 ? 1 : -1
    const solta = i === DIAGONAL_SOLTA.braco && j === DIAGONAL_SOLTA.painel
    const fim = solta ? p((j + 0.5) / PAINEIS, -lado * 2.3, 1.5) : p((j + 1) / PAINEIS, -lado, 0)
    pecas.push(barraNoAr(p(j / PAINEIS, lado, 0), fim, 1.1 * kd, olhar, tons.ferro, mastro, { semente: semente + 1 + j, claro: 0.6, afastada: 3 * o.k, ferrugem: solta ? 1 : 0.55 }))
  }
  for (const lado of [-1, 1]) {
    pecas.push(barraNoAr(p(0, lado, 0), p(1, lado, 0), 2 * kd, olhar, tons.ferro, mastro, { semente: semente + 10 + lado, claro: 0.86, ferrugem: 0.6 }))
  }
  return [...pecas, ...lampada(o, i, olhar)]
}

/** A lâmpada: o prato de ferro, o vidro e a gaiola em cruz. O âmbar é fraco: ela marca a ponta, não ilumina o chão. */
function lampada(o: Obra, i: number, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  const a = anguloDoBraco(i)
  const [cx, cy] = o.noRaio(a, PONTA.r + 2.5, 0)
  const base = Z.braco + 1.4
  const doPrato: Perfil = ([[5.4, base - 5], [6.1, base - 4], [6.1, base - 1], [4.8, base]] as const).map(([r, z]) => [r * k, z * k] as const)
  const doVidro: Perfil = ([[4.3, base - 0.4], [4.4, base + 1.2], [3.5, base + 3], [1.6, base + 4.2]] as const).map(([r, z]) => [r * k, z * k] as const)
  const acesa = i !== LAMPADA_QUEBRADA
  const meioDoVidro = cy - olhar * (base + 1.8) * k
  const alto = (base + 4.8) * k
  return [
    {
      forma: silhuetaDoCorpo(doPrato, cx, cy, olhar),
      mat: mastro,
      o: { bisel: 0, contorno: 0.36, metal: 0, semente: 71600 + i, textura: texturaDoAnel({ perfil: doPrato, cx, cy, olhar, tons: tons.ferroFino, k: k * 0.5, semente: 71600 + i, gomos: 0, ferrugem: 1.2 }) },
    },
    {
      forma: silhuetaDoCorpo(doVidro, cx, cy, olhar),
      mat: mastro,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: 71610 + i,
        textura: (_u, _v, X, Y, _peca, s) => {
          const [dx, dy] = [(X - cx) / (4.2 * k), (Y - meioDoVidro) / (4.2 * k)]
          const r = Math.sqrt(dx * dx + dy * dy)
          const brilho = Math.exp(-((dx + 0.36) ** 2 + (dy + 0.36) ** 2) / 0.05)
          if (acesa) {
            s[0] = BRASA[0]
            s[1] = BRASA[1]
            s[2] = BRASA[2]
            puxar(s, AMBAR, degrau(1.05, 0.1, r))
            s[4] = 0.5 * degrau(1.15, 0.3, r)
          } else {
            // Quebrada: o fundo escuro e dois cacos de pé.
            s[0] = VIDRO_MORTO[0]
            s[1] = VIDRO_MORTO[1]
            s[2] = VIDRO_MORTO[2]
            clarear(s, 1 + 0.9 * degrau(0.52, 0.7, r + ruido(dx * 3.1, dy * 3.1 + 5) * 0.9) * degrau(0.1, -0.4, dx + dy * 0.4))
          }
          puxar(s, [0xe0, 0xd0, 0xc4], (acesa ? 0.5 : 0.24) * brilho)
          assentar(s)
        },
      },
    },
    ...[a + Math.PI / 4, a - Math.PI / 4].map((g, j): PecaNaVista => {
      const [vx, vy] = [Math.cos(g) * 4.6 * k, Math.sin(g) * 4.6 * k]
      const pontos = [-1, -0.62, 0, 0.62, 1].map((t): Ponto => noOlhar([cx + vx * t, cy + vy * t, (base + 4.8 * (1 - t * t * t * t)) * k], olhar))
      return { forma: cadeia(pontos, 0.5 * kd), mat: mastro, o: { bisel: 0, contorno: 0, metal: 0, semente: 71620 + i * 2 + j, textura: (_u, _v, X, Y, _peca, s) => {
        const t = tons.ferro
        for (let q = 0; q < 3; q += 1) s[q] = t.sombra[q]
        puxar(s, t.faixa, 0.5 * degrau(1.4 * k, -3 * k, X - cx + (Y - cy + olhar * alto)))
        assentar(s)
      } } }
    }),
  ]
}

/** Os braços que na tela ficam atrás da coluna e os que ficam na frente dela. */
export function partesDosBracos(o: Obra, olhar: Olhar): { atras: PecaNaVista[]; frente: PecaNaVista[] } {
  const ordem = Array.from({ length: BRACOS }, (_, i) => ({ i, y: noBraco(o, i, 1, 0, 0)[1] })).sort((a, b) => a.y - b.y)
  return {
    atras: ordem.filter((b) => b.y < 0).flatMap((b) => umBraco(o, b.i, olhar)),
    frente: ordem.filter((b) => b.y >= 0).flatMap((b) => umBraco(o, b.i, olhar)),
  }
}

/** Onde, no braço, acaba a sombra do mirante e começa a dele. */
const FORA_DA_SOMBRA = 0.43

/** A treliça também faz sombra de treliça: os dois banzos e o zigue-zague, longe da peça. */
export function sombrasDosBracos(o: Obra): Sombra[] {
  return Array.from({ length: BRACOS }, (_, i) => {
    const zigue = Array.from({ length: PAINEIS + 1 }, (_, j): Ponto => {
      const t = Math.max(FORA_DA_SOMBRA, j / PAINEIS)
      return sombraDe(noBraco(o, i, t, j % 2 === 0 ? 1 : -1, 0))
    }).filter((_, j) => (j + 1) / PAINEIS > FORA_DA_SOMBRA)
    const [x, y] = sombraDe(noBraco(o, i, 1.03, 0, 0))
    return [
      ...[-1, 1].map((lado) => sombraDaBarra(noBraco(o, i, FORA_DA_SOMBRA, lado, 0), noBraco(o, i, 1, lado, 0), 1.5 * o.kd, 0.3)),
      { forma: cadeia(zigue, 0.9 * o.kd), z: 0, suave: 1.4 * o.k, forca: 0.24 },
      { forma: elipse(x, y, 5.4 * o.k, 5.4 * o.k), z: 0, suave: 2 * o.k, forca: 0.3 },
    ]
  }).flat()
}
