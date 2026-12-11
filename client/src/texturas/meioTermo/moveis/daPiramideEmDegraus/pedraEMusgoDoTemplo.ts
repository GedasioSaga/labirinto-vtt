/**
 * A PEDRA E O MUSGO DO TEMPLO (lote L08 de 24/11/2026), tirados de `piramideEmDegraus.ts` na Fase 3 da arrumação
 * (11/12/2026) sem mudar nada: as cores que as peças de pedra do lote dividem (a pedra escura, o musgo, a folhagem
 * da selva), a textura da pedra e das lajes, o musgo nas juntas, os tufos e a pedra do sol. `piramideEmDegraus.ts`
 * reexporta o que já exportava, para quem importava de lá.
 */
import { hash, rgb, type Rgb } from '../../../ruido'
import { tomDoMeio } from '../../materiais'
import { anel, elipse, elipseGirada, type Forma } from '../formas'
import { ruido, type CriarPeca, type MaterialDaPeca, type Peca, type Textura } from '../motor'
import { limitar01, NO_OBJETO, paraOObjeto, type VistaDoTemplo } from './vistaDoTemplo'

// ---------- o que as peças do lote dividem: as cores ----------

/** O escuro da pedra do templo (o piso de luz): com a nogueira, a beira cinza saía marrom. */
export const ESCURO_DA_PEDRA_DO_TEMPLO: Rgb = [0x45, 0x44, 0x3c]
/** O musgo: o verde-oliva do Meio-Termo, apagado. O tufo tem dois tons: o escuro embaixo e o claro em cima. */
export const TOM_DO_MUSGO_DO_TEMPLO: Rgb = rgb(tomDoMeio('musgo', 0.84))
export const MUSGO_ESCURO_DO_TEMPLO: MaterialDaPeca = { classe: 'folha', rgb: rgb(tomDoMeio('musgo', 0.66)) }
export const MUSGO_CLARO_DO_TEMPLO: MaterialDaPeca = { classe: 'folha', rgb: rgb(tomDoMeio('musgo', 1)) }
/** A folhagem da selva em três tons contidos (a massa, a folha e o realce), o buxo e o alfeneiro da sebe puxados para o escuro. */
export const FOLHA_ESCURA_DA_SELVA: MaterialDaPeca = { classe: 'folha', rgb: [0x3c, 0x60, 0x45] }
export const FOLHA_DA_SELVA: MaterialDaPeca = { classe: 'folha', rgb: [0x54, 0x7c, 0x55] }
export const FOLHA_CLARA_DA_SELVA: MaterialDaPeca = { classe: 'folha', rgb: [0x6f, 0x92, 0x5c] }
/** O capim: mais amarelo que a folha. */
export const CAPIM_ESCURO: MaterialDaPeca = { classe: 'folha', rgb: [0x55, 0x74, 0x48] }
export const CAPIM_CLARO: MaterialDaPeca = { classe: 'folha', rgb: [0x86, 0x9c, 0x5c] }

/**
 * A pedra do painel como o templo a usa: a ardósia e o granito um nada mais quentes (o cinza frio azulava ao lado do
 * verde da mata); o arenito fica como está.
 */
export function pedraDoTemplo(pedra: MaterialDaPeca): MaterialDaPeca {
  const [r, g, b] = pedra.rgb
  if (pedra.pedra === 'ardosia') return { ...pedra, rgb: [r * 1.1, g * 1.01, b * 0.93] }
  if (pedra.pedra === 'granito') return { ...pedra, rgb: [r * 1.02, g, b * 0.96] }
  return pedra
}

/** A pedra é escura (a ardósia)? O alto e o pisante ganham mais luz para o olho achar o centro e a escada. */
export function ehPedraEscura(pedra: MaterialDaPeca): boolean {
  return 0.3 * pedra.rgb[0] + 0.59 * pedra.rgb[1] + 0.11 * pedra.rgb[2] < 118
}

// ---------- o que as peças do lote dividem: a pedra e o musgo ----------

/** A escala (pixels por px do protótipo) a partir da qual o grão miúdo e o líquen aparecem. */
export const ESCALA_DO_GRAO = 1.2

/**
 * A base da pedra do templo vista de cima: manchas mansas em duas escalas e o grão miúdo de perto, mais as pintas do
 * granito. Não usa a textura da classe: as camadas do arenito, deitadas na tela, riscavam a laje como veio de madeira.
 */
export const DA_PEDRA: Textura = (_u, _v, x, y, p, s, escala) => {
  let luz = ruido(x * 0.085 + p.su, y * 0.085 + p.sv) * 0.13 + ruido(x * 0.33 + p.sv, y * 0.33 + 7) * 0.06
  if (escala >= ESCALA_DO_GRAO) luz += ruido(x * 1.3 + 5, y * 1.3 + p.su) * 0.035
  s[3] += luz
  if (p.mat.pedra !== 'granito') return
  const h = hash(Math.floor(x * 1.5), Math.floor(y * 1.5), p.semente)
  if (h > 0.95) s[6] = -0.16
  else if (h < 0.04) s[6] = 0.1
}

/** Mistura a cor do ponto com `cor` em `t` (0 a 1): o musgo, o limo e a mancha não são só menos luz. */
export function tingir(s: Float32Array, cor: Rgb, t: number): void {
  s[0] += (cor[0] - s[0]) * t
  s[1] += (cor[1] - s[1]) * t
  s[2] += (cor[2] - s[2]) * t
}

/** O musgo cresce em TRECHOS (px por volta do ruído que escolhe o trecho) e tem a beira roída por um grão miúdo. */
const TRECHO_DO_MUSGO = 17
const GRAO_DO_MUSGO = 1.5

/**
 * O musgo de uma JUNTA no ponto (0 a 1): só até `largura` px da junta, só nos trechos sorteados (perto de um terço
 * deles) e com a beira roída. É o musgo "onde a água para": não mancha o miolo da pedra.
 */
export function musgoDaJunta(x: number, y: number, junta: number, largura: number, semente: number): number {
  if (junta >= largura) return 0
  const trecho = ruido(x / TRECHO_DO_MUSGO + semente * 1.7, y / TRECHO_DO_MUSGO + semente * 0.9)
  if (trecho < -0.03) return 0
  const roido = 0.7 + 0.6 * ruido(x / GRAO_DO_MUSGO + 31, y / GRAO_DO_MUSGO + semente)
  return limitar01((trecho + 0.03) * 6) * (1 - (junta / largura) * (junta / largura)) * roido
}

/** Pinta o musgo `t` (0 a 1) no ponto: a cor do musgo e um nada menos de luz. */
export function pintarMusgo(s: Float32Array, t: number): void {
  if (t <= 0.04) return
  const k = t > 0.86 ? 0.86 : t
  tingir(s, TOM_DO_MUSGO_DO_TEMPLO, k)
  s[3] -= 0.04 * k
}

/**
 * A PEDRA DO TEMPLO de uma peça solta (o bloco, o pedestal, o muro): a pedra do painel com o líquen de perto e, com
 * `musgo` (0 a 1), o musgo roído só no PÉ da peça (o lado de baixo da caixa dela, onde a água para), em trechos.
 */
export function texDaPedraDoTemplo(musgo: number, semente = 0): Textura {
  return (u, v, x, y, p, s, escala) => {
    DA_PEDRA(u, v, x, y, p, s, escala)
    if (musgo > 0) {
      const b = p.forma.b
      pintarMusgo(s, musgoDaJunta(x, y, b[3] - y, 2 + 5 * musgo, semente) * (0.5 + 0.5 * musgo))
    }
    if (escala < ESCALA_DO_GRAO) return
    const l = ruido(x / 1.4 + 51 + semente, y / 1.4 + 3)
    if (l > 0.36) s[3] += (l - 0.36) * 0.6
  }
}

/**
 * As LAJES de um piso do templo (o patamar, a laje do topo): fiadas desencontradas de `laje` px, cada laje no seu tom,
 * a junta escura e o musgo só nas juntas, em trechos. Com `v` e `z`, o piso está à altura `z` do objeto e gira com ele.
 */
export function texDasLajesDoTemplo(laje: number, v?: VistaDoTemplo, z = 0): Textura {
  return (_u, _v, sx, sy, p, s, escala) => {
    let [x, y] = [sx, sy]
    if (v !== undefined) {
      paraOObjeto(v, z, sx, sy)
      x = NO_OBJETO[0]
      y = NO_OBJETO[1]
    }
    DA_PEDRA(0, 0, x, y, p, s, escala)
    const fileira = Math.floor(y / laje + 0.5)
    const xx = x / laje + (((fileira % 2) + 2) % 2) * 0.5
    const fila = Math.floor(xx)
    const [fx, fy] = [(xx - fila) * laje, (y / laje + 0.5 - fileira) * laje]
    const junta = Math.min(fx, laje - fx, fy, laje - fy)
    s[3] += (hash(fila, fileira, 917) - 0.5) * 0.1
    if (junta < 0.9) s[3] -= 0.24 * (1 - junta / 0.9)
    pintarMusgo(s, musgoDaJunta(x, y, junta, 1.9, 23) * 0.72)
  }
}

/** Sorteio fixo de 0 a 1 por índice e sal. */
export function acasoDoTemplo(i: number, sal: number): number {
  return hash(i, sal, 7127)
}

/** O quanto a direção do ângulo `a` olha para a luz do motor no chão (-1 de costas, 1 de frente). */
export function paraALuz(a: number): number {
  return Math.cos(a) * -0.79 + Math.sin(a) * -0.61
}

/**
 * Uma MANCHA de beira irregular: a elipse girada com a beira empurrada por um ruído (o tufo de musgo, a massa de
 * folhagem). Não é oval: cada semente dá um contorno.
 */
export function manchaIrregular(x: number, y: number, rx: number, ry: number, giro: number, semente: number, aspereza = 0.5): Forma {
  const e = elipseGirada(x, y, rx, ry, giro)
  const m = Math.min(rx, ry)
  const folga = m * aspereza * 0.8
  const f = 1.25 / Math.max(1.6, m)
  return {
    b: [e.b[0] - folga, e.b[1] - folga, e.b[2] + folga, e.b[3] + folga],
    d: (px, py) => e.d(px, py) + (ruido(px * f + semente * 3.1, py * f + semente * 1.3) * 1.4 + ruido(px * f * 2.7 + 9, py * f * 2.7 + semente) * 0.5) * m * aspereza,
  }
}

/**
 * Um TUFO DE MUSGO: a mancha escura de beira roída e, por cima dela, deslocada para o lado da luz, a mancha clara
 * menor (os dois tons: escuro embaixo, claro em cima). `r` = o raio maior (px); nunca um oval chapado.
 */
export function tufoDeMusgo(L: Peca[], P: CriarPeca, x: number, y: number, r: number, semente: number, achata = 0.62): void {
  const giro = acasoDoTemplo(semente, 7) * Math.PI
  L.push(P(manchaIrregular(x, y, r, r * achata, giro, semente + 3, 0.62), MUSGO_ESCURO_DO_TEMPLO, { bisel: 0, contorno: 0.16, alfa: 0.94, suave: 0.5, tom: 0.94 + 0.12 * acasoDoTemplo(semente, 8), semente: 6300 + semente, projeta: { dist: 0.7, forca: 0.14 } }))
  L.push(P(manchaIrregular(x - r * 0.2, y - r * 0.24, r * 0.6, r * achata * 0.56, giro, semente + 17, 0.7), MUSGO_CLARO_DO_TEMPLO, { bisel: 0, contorno: 0, alfa: 0.9, suave: 0.6, tom: 0.92 + 0.14 * acasoDoTemplo(semente, 9), semente: 6340 + semente }))
}

/**
 * A PEDRA DO SOL: o medalhão do templo (o disco em relevo baixo, o sulco em volta do miolo, os oito raios e o olho).
 * Está no patamar da pirâmide e na crista do topo do templo: o motivo que amarra as duas peças. `r` = o raio (px).
 */
export function pedraDoSol(L: Peca[], P: CriarPeca, pedra: MaterialDaPeca, x: number, y: number, r: number, tom: number, semente: number): void {
  L.push(P(elipse(x, y, r, r), pedra, { bisel: Math.min(1.5, r * 0.2), tom: tom * 1.04, contorno: 0.26, textura: texDaPedraDoTemplo(0, 5), semente, projeta: { dist: Math.min(1.5, r * 0.16), forca: 0.3 } }))
  L.push(P(anel(x, y, r * 0.8, r * 0.8, r * 0.7, r * 0.7), pedra, { bisel: 0, contorno: 0, tom: tom * 0.62, alfa: 0.8, semente: semente + 1 }))
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    L.push(P(elipseGirada(x + Math.cos(a) * r * 0.57, y + Math.sin(a) * r * 0.57, r * 0.105, r * 0.05, a), pedra, { bisel: 0, contorno: 0, tom: tom * 0.6, alfa: 0.8, semente: semente + 2 + i }))
  }
  L.push(P(elipse(x, y, r * 0.36, r * 0.36), pedra, { bisel: r * 0.16, tom: tom * 1.1, contorno: 0.26, semente: semente + 10, projeta: { dist: Math.min(1, r * 0.1), forca: 0.26 } }))
  L.push(P(elipse(x, y, r * 0.13, r * 0.13), pedra, { bisel: 0, contorno: 0, tom: tom * 0.56, alfa: 0.85, recesso: { k: 0.8, forca: 0.3 }, semente: semente + 11 }))
}
