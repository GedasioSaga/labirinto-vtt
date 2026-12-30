/**
 * A HORA DO DIA nas cidades do mar: o fim de tarde dourado e a noite, com as luzes que acendem. A tinta escurece o mapa
 * pelo mesmo caminho da noite da cidade moderna; aqui se diz a cor dela e onde há luz.
 */
import { aguaEm, rumoDoMar } from './agua.js'
import { comprimento, curto, medirLinha, sorte } from './contas.js'

export const HORAS = [['dia', 'Dia'], ['tarde', 'Fim de tarde'], ['noite', 'Noite'], ['acesa', 'Ruas acesas']]
/** Por quanto se multiplica o que não tem luz. */
export const TINTAS_DA_HORA = { tarde: [230, 178, 146], noite: [58, 70, 112], acesa: [40, 48, 80] }
export const LUZ_DE_FABRICA = 0.7
/** Com o sol baixo a sombra se estica e perde o azul. */
export const SOMBRA_DA_TARDE = 2.4

const [JANELA, LANTERNA, FAROL] = [[255, 190, 104], [255, 178, 92], [255, 226, 168]]
/** A rua acesa inteira: uma luz emenda na outra e, de longe, a cidade se desenha pelas ruas. */
const REFLEXO = [255, 88, 14]
const RUA_ACESA = { cor: [255, 134, 44], cada: 3.4, forca: 0.62 }
/** Da rua até a água: mais longe que isto a luz não chega para se espelhar nela. */
const [REFLEXO_DE, REFLEXO_ATE, CADA_REFLEXO] = [2, 16, 3]
/** Uma lanterna a cada tantos quadrados de rua, de cais e de muro. */
const CADA_LANTERNA = [13, 9, 15]

/**
 * As luzes de uma cena: janelas, lanternas da rua, do cais e do portão, e o farol. Sai só do que está na cena: na vista
 * da jogadora acende o que ela já viu, e nada conta o resto.
 */
export function luzesDoMar(cena) {
  const luzes = []
  const por = (tipo, x, y, r, cor, forca) => luzes.push({ tipo, x: curto(x), y: curto(y), r, cor, forca })
  for (const { cantos: P } of cena.telhados) {
    const [x, y] = P[0]
    const h = sorte(43, Math.round(x * 4), Math.round(y * 4))
    // Nem toda casa está acordada: vila inteira acesa parece enfeite.
    if (h > 0.62) continue
    const f = 0.25 + sorte(44, Math.round(x * 4), Math.round(y * 4)) * 0.5
    const [ax, ay] = [P[2][0] + (P[3][0] - P[2][0]) * f, P[2][1] + (P[3][1] - P[2][1]) * f]
    const l = comprimento(P[3][0] - P[2][0], P[3][1] - P[2][1]) || 1
    const [nx, ny] = [(P[2][1] - P[3][1]) / l, (P[3][0] - P[2][0]) / l]
    por('janela', ax + nx * 0.35, ay + ny * 0.35, 2.6 + h * 1.6, JANELA, 0.85)
  }
  /** A rua inteira clara, da largura dela, e o espelho das luzes na água que corre ao lado. */
  const acender = (linha, largura, quanto = 1) => {
    const medida = medirLinha(linha)
    for (let s = 0, k = 0; s <= medida.total; s += RUA_ACESA.cada, k += 1) {
      const [x, y] = medida.em(s)
      por('rua', x, y, 2.7 + largura * 0.55, RUA_ACESA.cor, quanto * RUA_ACESA.forca * (largura > 4 ? 1.25 : largura < 2 ? 0.6 : 1))
      if (!cena.agua || k % CADA_REFLEXO) continue
      const d = -aguaEm(cena.agua.campo, x, y)
      const rumo = d > REFLEXO_DE && d < REFLEXO_ATE && rumoDoMar(cena.agua.campo, x, y)
      if (rumo) por('rua', x + rumo[0] * (d + 1.6), y + rumo[1] * (d + 1.6), 3.2, REFLEXO, 1.3)
    }
  }
  const aoLongo = (linha, cada, fora, r) => {
    const medida = medirLinha(linha)
    const salto = sorte(45, Math.round(linha[0][0] * 4), Math.round(linha[0][1] * 4)) * cada * 0.6
    for (let s = cada * 0.4 + salto, k = 0; s < medida.total - 1; s += cada, k += 1) {
      const [x, y] = medida.em(s)
      const [a, b] = [medida.em(Math.max(0, s - 0.5)), medida.em(Math.min(medida.total, s + 0.5))]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const lado = k % 2 ? fora : -fora
      por('lanterna', x - ((b[1] - a[1]) / l) * lado, y + ((b[0] - a[0]) / l) * lado, r, LANTERNA, 1)
    }
  }
  for (const r of cena.ruas) if (!r.fina) for (const linha of r.linhas || [r.linha]) if (linha && linha.length > 1) aoLongo(linha, CADA_LANTERNA[0], (r.largura || 3) / 2 - 0.2, 4.6)
  if (cena.hora === 'acesa') {
    for (const r of cena.ruas) for (const linha of r.linhas || [r.linha]) if (linha && linha.length > 1) acender(linha, r.largura || 3, r.chao === 'terra-batida' ? 0.5 : 1)
    for (const o of cena.obras || []) if (o.linha.length > 1 && !['cais', 'pier', 'quebramar'].includes(o.tipo)) acender(o.linha, o.largura * 0.8)
  }
  for (const o of cena.obras || []) if (['cais', 'pier', 'casas', 'pedra', 'castelo'].includes(o.tipo) && o.linha.length > 1) aoLongo(o.linha, CADA_LANTERNA[1], Math.min(2, o.largura / 2 - 0.35), 4.4)
  for (const e of cena.enfeites || []) if (e.peca === 'farol' || e.tipo === 'farolete') por('farol', e.x, e.y, e.peca === 'farol' ? 11 : 7, FAROL, 1.2)
  return luzes
}
