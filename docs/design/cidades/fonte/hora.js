/**
 * A HORA DO DIA nas cidades do mar: o fim de tarde dourado e a noite, com as luzes que acendem. A tinta escurece o mapa
 * pelo mesmo caminho da noite da cidade moderna; aqui se diz a cor dela e onde há luz.
 */
import { comprimento, curto, medirLinha, sorte } from './contas.js'

export const HORAS = [['dia', 'Dia'], ['tarde', 'Fim de tarde'], ['noite', 'Noite']]
/** Por quanto se multiplica o que não tem luz. */
export const TINTAS_DA_HORA = { tarde: [230, 178, 146], noite: [58, 70, 112] }
export const LUZ_DE_FABRICA = 0.7
/** Com o sol baixo a sombra se estica e perde o azul. */
export const SOMBRA_DA_TARDE = 2.4

const [JANELA, LANTERNA, FAROL] = [[255, 190, 104], [255, 178, 92], [255, 226, 168]]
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
  for (const o of cena.obras || []) if (['cais', 'pier', 'casas', 'pedra', 'castelo'].includes(o.tipo) && o.linha.length > 1) aoLongo(o.linha, CADA_LANTERNA[1], Math.min(2, o.largura / 2 - 0.35), 4.4)
  for (const e of cena.enfeites || []) if (e.peca === 'farol' || e.tipo === 'farolete') por('farol', e.x, e.y, e.peca === 'farol' ? 11 : 7, FAROL, 1.2)
  return luzes
}
