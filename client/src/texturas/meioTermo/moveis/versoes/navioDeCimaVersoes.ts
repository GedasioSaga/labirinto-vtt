/**
 * As VERSÕES do NAVIO INTEIRO visto de cima (22/12/2026, item 16 do goal): os dois mastros de vela enrolada, o convés
 * limpo e as três partes que emendam (a proa, o meio e a popa alta). A de partida, com o lugar de um mastro, é o
 * `montarNavioDeCima` de `../navioDeCima.ts`.
 *
 * As partes são cortes do mesmo casco: com a mesma largura de pegada, encostadas, as tábuas, a amurada e a sombra na água
 * continuam de uma para a outra. O meio, esticado, faz o navio do tamanho que o mestre quiser.
 *
 * Os mastros são ALTOS, e quem diz isso é a sombra: a verga e a vela a fazem longe delas, no convés, e mais longe ainda
 * na água, que está mais embaixo.
 */
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { capsula, type Forma, type Ponto } from '../formas'
import { SOMBRA_X, SOMBRA_Y, type Cena } from '../motor'
import { levada } from '../apoioDosCaixotes'
import { dentro, levarPonto, liso, paraSombra } from '../apoioDoBarcoENavio'
import { ALTURA_DO_MASTRO, materiaisDoMastro, porAmantilhos, porTiraDeCorda, porTopoDoMastro, RAIO_DO_MASTRO, raioDaVerga, vergaParaSombra, type MateriaisDoMastro, type Verga } from '../mastroDeCima'
import { ALTURA_DO_NAVIO_DE_CIMA, porNavio, SOMBRA_NO_CONVES, type DesenhoDoNavio, type Navio } from '../navioDeCima'
import { porCintaNoPau, porPau, porRoloDePano } from '../apoioDoNavioDeCima'
import type { VersoesDesenhadas } from '.'

// ---------- os mastros ----------

/** De través na largura do mastro (px, da popa para a proa): a tora atrás, a verga encostada nela e a vela na frente. */
const NO_MASTRO = { tora: -10.6, verga: 1.2, vela: 12 } as const
const MEIA_LARGURA_DO_ROLO = 10.4
const PASSO_DAS_TIRAS = 0.92 * G

/** A altura da verga até a água, em casas: o navio menor tem o mastro mais baixo. */
const alturaDaVerga = (n: Navio): number => ALTURA_DO_MASTRO * n.k

/** A sombra do mastro no convés: a mancha da verga e da vela, longe delas, e a da tora, que sai do pé e vai até lá. */
function sombraNoConves(c: ContextoDoMovel, n: Navio, altas: readonly Forma[], pe: Ponto, raio: number): Forma {
  const altura = Math.max(0.5, alturaDaVerga(n) - ALTURA_DO_NAVIO_DE_CIMA) * G
  const volta = -(Math.round(c.giro / 90) * Math.PI) / 2
  const [co, si] = [Math.cos(volta), Math.sin(volta)]
  const [ox, oy] = [(SOMBRA_X * co - SOMBRA_Y * si) * altura, (SOMBRA_X * si + SOMBRA_Y * co) * altura]
  const doAlto = paraSombra(altas)
  const daTora = capsula(pe[0], pe[1], pe[0] + ox, pe[1] + oy, raio * 0.8)
  const casco = levada({ b: [n.popa, -n.meiaBoca, n.proa, n.meiaBoca], d: n.medida.longe }, n)
  const [x0, y0, x1, y1] = doAlto.b
  return {
    b: [Math.min(x0 + ox, daTora.b[0]), Math.min(y0 + oy, daTora.b[1]), Math.max(x1 + ox, daTora.b[2]), Math.max(y1 + oy, daTora.b[3])],
    d: (x, y) => Math.max(Math.min(doAlto.d(x - ox, y - oy), daTora.d(x, y)), casco.d(x, y) + 3),
  }
}

/** Um mastro de vela enrolada, com a verga atravessada no navio, em `x` do comprimento. */
function porMastro(c: ContextoDoMovel, cena: Cena, n: Navio, m: MateriaisDoMastro, x: number, meia: number, sem: number): void {
  const k = n.k * 0.94
  // Deitado de través, com a proa para o lado de baixo dele: a vela enrolada fica na frente da verga.
  const l = dentro(n, x, 0, -QUARTO)
  const verga: Verga = { ...dentro(l, 0, NO_MASTRO.verga * k), a: meia, k, sem }
  const pano = meia - 10 * k
  const porLado = Math.max(1, Math.round((pano - 14 * k) / (PASSO_DAS_TIRAS * k)))
  const tiras = Array.from({ length: 2 * porLado }, (_, i) => (i < porLado ? -1 : 1) * ((pano - 15 * k) * ((i % porLado) + 1)) / porLado)
  const larga = (t: number): number => MEIA_LARGURA_DO_ROLO * k * (1 - 0.5 * Math.abs(t) ** 2.2)
  const pe = levarPonto(l, 0, NO_MASTRO.tora * k)
  const raio = RAIO_DO_MASTRO * k

  const antes = cena.partes.length
  porPau(c, cena, m.madeira, { ...verga, raio: (t) => raioDaVerga(t) * k, projeta: { dist: 5 * k, forca: 0.36, suave: 1.6 } })
  for (const t of [-0.965, 0.965]) porCintaNoPau(c, cena, m.ferro, verga, t * meia, raioDaVerga(t) * k, 2.4 * k)
  const rolo = porRoloDePano(c, cena, m.pano, { ...dentro(l, 0, NO_MASTRO.vela * k), a: pano, larga, tiras, sem: sem + 3, projeta: { dist: 4 * k, forca: 0.34, suave: 1.6 } })
  tiras.forEach((t, i) => {
    const q = t / meia
    porTiraDeCorda(c, cena, l, k, t, [NO_MASTRO.verga * k - raioDaVerga(q) * k - 0.6, NO_MASTRO.vela * k + larga(q) * 0.68], i % 2 === 0 ? 10 * k : 0, 31 + sem + i * 7)
  })
  porAmantilhos(c, cena, verga, (NO_MASTRO.tora - NO_MASTRO.verga) * k, raio)
  porTopoDoMastro(c, cena, m, pe, raio, sem + 5, { dist: 7 * k, forca: 0.42, suave: 2.4 })

  const altas = [rolo, vergaParaSombra(verga)]
  cena.partes.splice(antes, 0, c.peca(sombraNoConves(c, n, altas, pe, raio), liso(SOMBRA_NO_CONVES), { alfa: 0.3, suave: 5, bisel: 0, contorno: 0 }))
  // Fora do navio ela é fraca e macia: firme como a do mastro sozinho, eram duas barras pretas soltas do casco.
  cena.sombras.push({ forma: paraSombra(altas), z: alturaDaVerga(n) * G, solta: true, suave: 9, forca: 0.12 })
}

const montarVelas: MontarMovel = (c, cena) => {
  const n = porNavio(c, cena, { parte: 'inteiro', mastro: false, escotilha: false, cabo: true })
  const m = materiaisDoMastro(c)
  const daProa = n.proa - 1.75 * n.meiaBoca
  const livre = daProa - n.degrau
  // O da frente fica onde o navio já afina, e a verga dele é menor. Curto demais para os dois, o navio fica com um só.
  if (livre > 2.4 * G * n.k) porMastro(c, cena, n, m, daProa, n.meiaBoca * 0.86, 41)
  porMastro(c, cena, n, m, n.degrau + Math.max(62 * n.k, livre * 0.3), n.meiaBoca - 3 * n.k, 11)
}

// ---------- o convés limpo e as partes ----------

const montarDesenho = (desenho: DesenhoDoNavio): MontarMovel => (c, cena) => {
  porNavio(c, cena, desenho)
}

export const versoesDoNavioDeCima: VersoesDesenhadas = {
  velas: montarVelas,
  limpo: montarDesenho({ parte: 'inteiro', mastro: false, escotilha: false, cabo: false }),
  proa: montarDesenho({ parte: 'proa', mastro: false, escotilha: false, cabo: true }),
  meio: montarDesenho({ parte: 'meio', mastro: true, escotilha: true, cabo: false }),
  popa: montarDesenho({ parte: 'popa', mastro: false, escotilha: false, cabo: false }),
}
