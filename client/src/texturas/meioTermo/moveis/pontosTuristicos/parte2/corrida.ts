/**
 * A PISTA DE CORRIDA (31/12/2026): a volta de terra com as raias, a cerca, o box de largada e a linha de chegada, e os seis animais, cada um numa
 * peça que anda na raia dele. Fora da corrida eles esperam no box (`regras/corrida/corrida.ts` diz onde cada um está).
 */
import type { AnimacaoDoMovel } from '../../../../../lib/mobilia/animadores'
import { ATE_A_CHEGADA } from '../../../../../regras/corrida/corrida'
import { TETO_DE_ANIMAIS } from '../../../../../types/mapa/corrida'
import type { Rgb } from '../../../../ruido'
import { naRepeticao, type Obra } from '../../apoioDaLoja'
import { dentro, puxar } from '../../apoioDaTransmissao'
import { mais, rgbDe, type Cor } from '../../dirigiveis/apoio'
import { barra, cadeia, caixa, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../../formas'
import { juntos, naCupula, naMedida, porSombraEmCima, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, daFeira, emTabuas, MADEIRA_ESCURA, OURO } from '../apoio'
import { BRANCO, manchado, TINTA_ESCURA } from './apoio'

const PISTA = naMedida(26, 14)
/** Meia reta e o raio da raia de dentro; cada raia soma `RAIA`. */
const MEIA_RETA = 330
const R_DE_DENTRO = 146
const RAIA = 40
const R_DO_MEIO = R_DE_DENTRO + (RAIA * (TETO_DE_ANIMAIS - 1)) / 2
const [BORDA_DE_DENTRO, BORDA_DE_FORA] = [R_DE_DENTRO - RAIA / 2 - 6, R_DE_DENTRO + RAIA * (TETO_DE_ANIMAIS - 0.5) + 6]
/** O meio do animal parado no box, na reta de baixo, de onde eles saem para a direita. */
const X_DO_BOX = -262
const PASSOS = 176
const TERRA_DA_PISTA: Rgb = [0xc0, 0x94, 0x66]

const oval = (r: number): Forma => ({ b: [-MEIA_RETA - r, -r, MEIA_RETA + r, r], d: (x, y) => Math.hypot(Math.max(0, Math.abs(x) - MEIA_RETA), y) - r })

/**
 * A volta da raia `i`. Os pontos são contados pela raia do meio: na mesma parte da volta, os seis estão lado a lado, e a chegada é uma linha reta
 * só. Na curva o de fora corre mais.
 */
function voltaDaRaia(i: number): Ponto[] {
  const r = R_DE_DENTRO + i * RAIA
  const [reta, curva] = [2 * MEIA_RETA, Math.PI * R_DO_MEIO]
  const inteira = 2 * (reta + curva)
  return Array.from({ length: PASSOS }, (_, k): Ponto => {
    let d = naRepeticao(X_DO_BOX + MEIA_RETA + (k / PASSOS) * inteira, inteira)
    if (d < reta) return [-MEIA_RETA + d, r]
    d -= reta
    if (d < curva) { const a = Math.PI / 2 - (d / curva) * Math.PI; return [MEIA_RETA + Math.cos(a) * r, Math.sin(a) * r] }
    d -= curva
    if (d < reta) return [MEIA_RETA - d, -r]
    const a = -Math.PI / 2 - ((d - reta) / curva) * Math.PI
    return [-MEIA_RETA + Math.cos(a) * r, Math.sin(a) * r]
  })
}
const VOLTAS = Array.from({ length: TETO_DE_ANIMAIS }, (_, i) => voltaDaRaia(i))
/** Onde o meio do animal para na chegada, e a linha, na ponta do focinho. */
const X_DA_LINHA = X_DO_BOX + ATE_A_CHEGADA * 2 * (2 * MEIA_RETA + Math.PI * R_DO_MEIO) + 34

type Raca = 'cavalos' | 'avestruzes' | 'lagartos'
/** A manta de cada raia: seis cores que não se confundem. */
const MANTAS: readonly Rgb[] = [daFeira(0), daFeira(1), daFeira(2), [0xf2, 0xee, 0xe2], daFeira(4), daFeira(3)]
const PELOS: readonly Rgb[] = [[0x8a, 0x5a, 0x38], [0x5e, 0x42, 0x34], [0xc8, 0xa8, 0x7c], [0x46, 0x3e, 0x40], [0xa8, 0x70, 0x44], [0xd8, 0xd0, 0xc4]]
const ESCAMAS: readonly Rgb[] = [[0x74, 0x92, 0x50], [0x8e, 0x84, 0x48], [0x5a, 0x8a, 0x7a], [0x98, 0x74, 0x4c], [0x6c, 0x7c, 0x94], [0x82, 0x9c, 0x5c]]

/** O jóquei deitado na sela, com a camisa da cor da manta e o gorro. */
function porJoquei(q: Obra, x: number, i: number, z: number, n: number): void {
  const cor = MANTAS[i]
  for (const l of [-1, 1]) q.bloco(cadeia([[x - 2, l * 5], [x + 7, l * 7], [x + 13, l * 3]], 2.6), z, z + 4, cor, n + l, { camada: 6, bisel: 1.4, contorno: 0.48 })
  q.bloco(elipse(x - 2, 0, 9, 7), z, z + 8, cor, n + 3, { camada: 6, bisel: 3, contorno: 0.54 })
  q.bloco(elipse(x + 6, 0, 5.6, 5.4), z + 8, z + 15, i === 3 ? daFeira(0) : BRANCO, n + 4, { camada: 6, bisel: 2.6, contorno: 0.54, pincel: (_x, y, s, _z, topo) => { if (topo && Math.abs(y) < 1.4) puxar(s, rgbDe(cor), 0.9) } })
}

function porCavalo(q: Obra, i: number, n: number): void {
  const pelo = PELOS[i]
  const crina: Rgb = i === 5 ? [0x9c, 0x94, 0x8c] : mais(pelo, TINTA_ESCURA, 0.6)
  porSombraEmCima(q.em(4, 7), elipse(0, 0, 36, 10), 2, n, 4, 0.3)
  for (const [k, [x, y, a]] of ([[25, -8, -0.12], [28, 7, 0.1], [-26, -8, 0.2], [-29, 7, -0.16]] as const).entries()) q.bloco(elipseGirada(x, y, 12, 3, a), 1, 5, mais(pelo, TINTA_ESCURA, 0.24), n + 1 + k, { camada: 4, bisel: 1.6, contorno: 0.5 })
  q.bloco(cadeia([[-28, 0], [-38, -2], [-47, 2]], 3.4), 8, 11, crina, n + 6, { camada: 4, bisel: 1.6, contorno: 0.5 })
  q.bloco(uniao(elipse(-14, 0, 17, 10.4), elipse(8, 0, 18, 9)), 6, 20, pelo, n + 7, { camada: 5, bisel: 4.6, contorno: 0.56, pincel: naCupula(-3, 0, 36, 13, undefined, 0.34, 20) })
  q.bloco(uniao(barra(18, 0, 34, 0, 9), elipse(38, 0, 8, 4.8)), 18, 25, pelo, n + 8, { camada: 5, bisel: 2.6, contorno: 0.54 })
  for (const l of [-1, 1]) q.bloco(elipse(32, l * 4.4, 2.6, 1.8), 25, 28, pelo, n + 10 + l, { camada: 5, bisel: 1, contorno: 0.46 })
  q.bloco(barra(12, 0, 32, 0, 2.8), 25, 28, crina, n + 12, { camada: 5, bisel: 1.2, contorno: 0.4 })
  q.bloco(caixa(-15, -11, 5, 11, 3), 20, 22, MANTAS[i], n + 13, { camada: 5, bisel: 1.4, contorno: 0.52, pincel: (_x, y, s, _z, topo) => { if (topo && Math.abs(y) > 7.4 && Math.abs(y) < 9.4) puxar(s, i === 3 ? daFeira(0) : CREME, 0.9) } })
  porJoquei(q, -3, i, 22, n + 15)
}

function porAvestruz(q: Obra, i: number, n: number): void {
  porSombraEmCima(q.em(4, 7), elipse(-4, 0, 24, 14), 2, n, 4, 0.3)
  for (const [k, [x, y]] of ([[14, -7], [-16, 7]] as const).entries()) q.bloco(uniao(barra(-4, y * 0.6, x, y, 4), elipse(x + (x > 0 ? 5 : -3), y, 6, 2.6)), 1, 5, [0xd8, 0xa8, 0x90], n + 1 + k, { camada: 4, bisel: 1.4, contorno: 0.5 })
  q.bloco(uniao(elipse(-26, 0, 11, 8), uniao(elipse(-24, -7, 9, 5), elipse(-24, 7, 9, 5))), 10, 16, [0xee, 0xe8, 0xdc], n + 4, { camada: 4, bisel: 3, contorno: 0.5, pincel: (x, y, s) => { s[3] += 0.1 * Math.sin(y * 1.2 + x * 0.3) } })
  const penas: Rgb = i % 2 === 0 ? [0x46, 0x44, 0x48] : [0x8a, 0x78, 0x68]
  q.bloco({ b: [-26, -16, 20, 16], d: (x, y) => { const a = Math.atan2(y * 1.4, x + 4); return (Math.hypot((x + 4) / 1.45, y) - 14 - 0.9 * Math.sin(a * 13)) * 0.94 } }, 8, 24, penas, n + 6, { camada: 5, bisel: 5, contorno: 0.56, pincel: juntos(naCupula(-4, 0, 22, 15, undefined, 0.36, 24), (x, y, s) => { s[3] += 0.09 * Math.sin(x * 0.7 + Math.abs(y) * 0.9) }) })
  q.bloco(cadeia([[12, 0], [24, -3], [36, 0]], 3), 24, 36, [0xdc, 0xb0, 0x98], n + 7, { camada: 5, bisel: 1.8, contorno: 0.54 })
  q.bloco(uniao(elipse(39, 0, 6, 4.8), poligono([[43, -2.6], [51, 0], [43, 2.6]])), 36, 42, [0xd8, 0xa4, 0x8c], n + 8, { camada: 5, bisel: 2, contorno: 0.52 })
  for (const l of [-1, 1]) q.chapa(elipse(41, l * 3, 1.3, 1.3), 42.4, TINTA_ESCURA, n + 10 + l, { camada: 5, contorno: 0.1 })
  q.bloco(caixa(-13, -10, 3, 10, 3), 24, 26, MANTAS[i], n + 12, { camada: 5, bisel: 1.4, contorno: 0.52 })
  porJoquei(q, -4, i, 26, n + 14)
}

function porLagarto(q: Obra, i: number, n: number): void {
  const cor = ESCAMAS[i]
  const clara = mais(cor, CREME, 0.4)
  porSombraEmCima(q.em(4, 6), elipse(0, 0, 34, 9), 1, n, 4, 0.3)
  q.bloco(cadeia([[-20, 0], [-34, 4], [-46, -2]], 4.4), 3, 8, cor, n + 1, { camada: 4, bisel: 2, contorno: 0.52 })
  q.bloco(cadeia([[-44, -1], [-54, -6]], 2.2), 3, 6, cor, n + 2, { camada: 4, bisel: 1.2, contorno: 0.5 })
  for (const [k, [x, y, a]] of ([[20, -13, -0.7], [13, 13, 0.3], [-14, -13, -2.6], [-20, 13, 2.3]] as const).entries()) q.bloco(uniao(barra(x * 0.7, y * 0.5, x, y, 5), elipseGirada(x + Math.cos(a) * 5, y + Math.sin(a) * 3, 6, 3.6, a)), 1, 5, mais(cor, TINTA_ESCURA, 0.16), n + 3 + k, { camada: 4, bisel: 1.6, contorno: 0.52 })
  q.bloco(uniao(elipse(-8, 0, 19, 10), elipse(10, 0, 15, 8.6)), 4, 15, cor, n + 8, { camada: 5, bisel: 4, contorno: 0.56, pincel: juntos((x, y, s, _z, topo) => { if (topo) puxar(s, rgbDe(clara), 0.7 * dentro(Math.hypot(naRepeticao(x, 9) - 4.5, Math.abs(y) - 5) - 1.8, 1)) }, naCupula(0, 0, 32, 12, undefined, 0.32, 22)) })
  q.bloco(uniao(elipse(29, 0, 9, 7.6), elipse(38, 0, 8, 5)), 8, 16, mais(cor, CREME, 0.12), n + 9, { camada: 5, bisel: 3.4, contorno: 0.56 })
  for (const l of [-1, 1]) q.bloco(elipse(31, l * 5.2, 2.6, 2.4), 16, 19, OURO, n + 11 + l, { camada: 5, bisel: 1, contorno: 0.5 })
  q.bloco(barra(-24, 0, 24, 0, 2.6), 15, 19, clara, n + 13, { camada: 5, bisel: 1.2, contorno: 0.44 })
  q.bloco(caixa(-13, -10.4, 5, 10.4, 3), 16, 18, MANTAS[i], n + 14, { camada: 5, bisel: 1.4, contorno: 0.52 })
  porJoquei(q, -3, i, 18, n + 16)
}
const DA_RACA: Readonly<Record<Raca, (q: Obra, i: number, n: number) => void>> = { cavalos: porCavalo, avestruzes: porAvestruz, lagartos: porLagarto }

/** A cerca da borda: o cano claro com um poste a cada tanto, com o trecho da cor do pano. */
function porCerca(o: Obra, r: number, pano: Cor, n: number): void {
  const aro: Forma = { b: oval(r).b, d: (x, y) => Math.abs(oval(r).d(x, y)) - 3 }
  const andado = (x: number, y: number): number => (Math.abs(x) <= MEIA_RETA ? x : Math.atan2(y, Math.abs(x) - MEIA_RETA) * r * Math.sign(x))
  o.sombra(aro, 14, 0.2)
  o.bloco(aro, 10, 16, CREME, n, { camada: 3, bisel: 2, contorno: 0.56, pincel: (x, y, s, _z, topo) => { if (topo && naRepeticao(andado(x, y), 112) < 34) puxar(s, rgbDe(pano), 1) } })
  const [reta, curva] = [2 * MEIA_RETA, Math.PI * r]
  const quantos = Math.round((2 * (reta + curva)) / 58)
  for (let i = 0; i < quantos; i += 1) {
    let d = (i / quantos) * 2 * (reta + curva)
    let p: Ponto
    if (d < reta) p = [-MEIA_RETA + d, r]
    else if ((d -= reta) < curva) p = [MEIA_RETA + Math.sin((d / curva) * Math.PI) * r, Math.cos((d / curva) * Math.PI) * r]
    else if ((d -= curva) < reta) p = [MEIA_RETA - d, -r]
    else p = [-MEIA_RETA - Math.sin(((d - reta) / curva) * Math.PI) * r, -Math.cos(((d - reta) / curva) * Math.PI) * r]
    o.bloco(elipse(p[0], p[1], 5, 5), 0, 20, mais(CREME, MADEIRA_ESCURA, 0.16), n + 1 + i, { camada: 3, bisel: 2.2, contorno: 0.54 })
  }
}

function pista(raca: Raca): VersaoDaMaquina {
  const raia = (y: number): number => (y - R_DE_DENTRO) / RAIA
  return PISTA.versao((o, _a, _b, { m }) => {
    const faixa = menos(oval(BORDA_DE_FORA), oval(BORDA_DE_DENTRO))
    o.bloco(menos(oval(BORDA_DE_FORA + 8), oval(BORDA_DE_DENTRO - 8)), 0, 1, mais(CREME, TERRA_DA_PISTA, 0.5), 2, { camada: 1, bisel: 1.6, contorno: 0.36 })
    o.chapa(faixa, 1.2, TERRA_DA_PISTA, 3, {
      camada: 1, contorno: 0.36,
      pincel: juntos(manchado(0.16, 110, 3), manchado(0.09, 18, 4), (x, y, s) => {
        const d = oval(0).d(x, y)
        // Os sulcos do ancinho seguem a volta; entre as raias, a risca clara.
        s[3] += 0.045 * Math.sin(d * 1.15 + 0.5 * Math.sin(x * 0.03))
        puxar(s, CREME, 0.5 * dentro(RAIA / 2 - 1.2 - Math.abs(naRepeticao(d - R_DE_DENTRO + RAIA / 2, RAIA) - RAIA / 2), 1))
        s[3] -= 0.16 * dentro(BORDA_DE_FORA - d - 4, 10)
      }),
    })
    // A linha de chegada em xadrez, com os dois postes.
    const [y0, y1] = [BORDA_DE_DENTRO + 4, BORDA_DE_FORA - 4]
    o.chapa(caixa(X_DA_LINHA, y0, X_DA_LINHA + 26, y1), 1.8, BRANCO, 6, { camada: 1, contorno: 0.3, pincel: (x, y, s) => { if (naRepeticao(Math.floor((x - X_DA_LINHA) / 13) + Math.floor(y / 13), 2) === 1) puxar(s, TINTA_ESCURA, 0.94) } })
    // O box: o estrado, as divisórias acolchoadas e a trave do fundo. Os animais ficam por cima do estrado.
    const [bx0, bx1] = [X_DO_BOX - 62, X_DO_BOX + 50]
    o.chapa(caixa(bx0, y0, bx1, y1, 3), 1.8, mais(m.estrutura, TERRA_DA_PISTA, 0.3), 8, { camada: 1, contorno: 0.44, pincel: emTabuas(10, 3) })
    for (let i = 0; i <= TETO_DE_ANIMAIS; i += 1) {
      const y = R_DE_DENTRO + (i - 0.5) * RAIA
      o.sombra(caixa(bx0, y - 3, bx1, y + 3), 16, 0.26)
      o.bloco(caixa(bx0, y - 3.4, bx1, y + 3.4, 2), 2, 18, i % 2 === 0 ? m.pano : CREME, 10 + i, { camada: 3, bisel: 2.2, contorno: 0.56 })
      o.bloco(elipse(bx1, y, 5.6, 5.6), 2, 24, m.estrutura, 20 + i, { camada: 3, bisel: 2.6, contorno: 0.54 })
      if (i < TETO_DE_ANIMAIS) o.bloco(caixa(bx0 + 4, y + RAIA / 2 - 8, bx0 + 14, y + RAIA / 2 + 8, 2), 2, 4, MANTAS[Math.round(raia(y + RAIA / 2))], 30 + i, { camada: 2, bisel: 1.2, contorno: 0.5 })
    }
    o.bloco(caixa(bx0 - 6, y0 - 4, bx0 + 3, y1 + 4, 3), 2, 26, m.estrutura, 40, { camada: 3, bisel: 2.6, contorno: 0.56 })
    porCerca(o, BORDA_DE_DENTRO - 3, m.pano, 100)
    porCerca(o, BORDA_DE_FORA + 3, m.pano, 200)
    for (const [i, y] of [y0 - 9, y1 + 9].entries()) {
      o.bloco(elipse(X_DA_LINHA + 13, y, 9, 9), 0, 40, m.pano, 300 + i * 3, { camada: 4, bisel: 3, contorno: 0.56 })
      o.bloco(elipse(X_DA_LINHA + 13, y, 5, 5), 40, 48, OURO, 301 + i * 3, { camada: 4, bisel: 2.6, contorno: 0.5, metal: 0.36 })
    }
  }, {
    pecas: VOLTAS.map((volta, i) => ({
      desenhar: (o: Obra) => DA_RACA[raca](o.em(volta[0][0], volta[0][1]), i, 400 + i * 40),
      animacao: { ...PISTA.percorre(volta, 24, 0, true), corredor: i } satisfies AnimacaoDoMovel,
    })),
  })
}
export const corridaDeAnimais: VersoesDaMaquina = { cavalos: pista('cavalos'), avestruzes: pista('avestruzes'), lagartos: pista('lagartos') }
