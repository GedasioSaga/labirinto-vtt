/**
 * PLACA DE PERIGO (29/12/2026): a tábua amarela gasta com o triângulo e as pedras caindo, em dois postes curtos. O sinal é desenho nosso e
 * não tem letra: serve em qualquer língua da mesa. A da parede e a caída moram em `versoes/placaDePerigoVersoes.ts`. Material: `madeira`.
 */
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { dentro, puxar } from './apoioDaTransmissao'
import { BREU, porCravo, porPoste } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { caixa, elipse, poligono } from './formas'
import { ruido } from './motor'

const AMARELO: Rgb = [0xd8, 0xb4, 0x5e]
const TINTA: Rgb = [0x4a, 0x42, 0x3e]

/** O triângulo de quina para cima, com o meio um pouco abaixo do meio da placa. */
const TRIANGULO = poligono([[0, -11.4], [13, 9.4], [-13, 9.4]])
/** O que cai: a pedra grande, a média e a pequena, mais o chão que racha embaixo delas. */
const PEDRAS = [poligono([[-4.4, 0.2], [-1, -2.2], [3, -0.4], [3.6, 3.4], [-0.6, 5], [-4, 3.8]]), poligono([[-1.6, -7], [1.4, -7.4], [2.2, -4.8], [-0.8, -3.8]]), poligono([[4.6, 4.2], [7.4, 4.2], [8, 7], [5, 7.2]]), poligono([[-8, 5], [-5.6, 5.2], [-5.4, 7.2], [-8.6, 7.2]])]

/** A face pintada: `x`, `y` contados do meio da tábua; `gasto` descasca a tinta. */
function pintarSinal(x: number, y: number, s: Float32Array, gasto: number): void {
  const falha = ruido(x * 0.24 + gasto * 9, y * 0.24) + ruido(x * 0.7, y * 0.7) * 0.6
  const pegou = 1 - dentro(0.34 - gasto * 0.3 - falha, 0.12)
  puxar(s, AMARELO, 0.86 * pegou)
  const t = TRIANGULO.d(x, y + 0.6)
  puxar(s, TINTA, dentro(t - 1.2) * (1 - dentro(t + 1.4)) * 0.92 * pegou)
  puxar(s, misturar(AMARELO, [0xf0, 0xe4, 0xc0], 0.5), dentro(t + 1.6) * 0.7 * pegou)
  for (const pedra of PEDRAS) puxar(s, TINTA, dentro(pedra.d(x, y + 0.6)) * 0.9 * pegou)
}

/** A tábua da placa com a beira gasta e um cravo em cada canto. */
export function porTabuaDoSinal(o: Obra, m: MateriaisDoMovel, z: number, n: number, gasto = 0.2): void {
  o.bloco(poligono([[-22, -14], [21, -14.6], [22, 12.6], [2, 13.4], [-21.4, 13]]), z, z + 3, m.madeira, n, {
    camada: 4, bisel: 1.2, contorno: 0.48,
    pincel: (x, y, s, _z, topo) => { if (!topo) return; pintarSinal(x, y, s, gasto); if (Math.abs(y + 0.4) < 0.5) s[3] -= 0.2; s[3] += ruido(x * 0.06, y * 1.1) * 0.12 },
  })
  for (const [x, y] of [[-18, -10.6], [18, -11], [18.4, 9], [-18, 9.4]] as const) porCravo(o, x, y, z + 3, n + 2, 5, 1.1)
}

export const montarPlacaDePerigo = naPegada(0.9, 0.6, (o, _a, _b, { m }) => {
  for (const [i, x] of [-14, 14].entries()) {
    o.sombra(elipse(x, 9, 2.6, 2.6), 18, 0.24)
    porPoste(o, x, 12, 2.6, [0, 16], m.madeira, 2 + i, 1)
  }
  o.sombra(caixa(-21, -4, 21, 14, 1), 9, 0.22, true)
  porTabuaDoSinal(o, m, 14, 8)
})

export const montarPlacaNaParede = naPegada(0.9, 0.6, (o, _a, _b, { m }) => {
  o.sombra(caixa(-21, -13, 21, 13, 1), 3, 0.3)
  porTabuaDoSinal(o, m, 1, 8, 0.05)
})

/** Caída: um poste quebrado, a tábua torta no chão e a poeira por cima. Pegada de 1,1 x 0,9 casa. */
export const montarPlacaCaida = naPegada(1.1, 0.9, (o, _a, _b, { m }) => {
  const p = o.em(1, 0, 0.42)
  p.sombra(caixa(-22, -14, 22, 13, 1), 4, 0.28)
  for (const [i, x] of [-13, 13].entries()) p.bloco(caixa(x - 2.4, 8, x + 2.4, i === 0 ? 24 : 18, 0.8), 0, 3, m.madeira, 2 + i, { camada: 1, bisel: 1, contorno: 0.44, eixo: Math.PI / 2 })
  porTabuaDoSinal(p, m, 1, 8, 0.75)
  p.chapa(poligono([[2, -15], [4.4, -6], [2.6, 0], [5, 13.6], [3.6, 13.6], [1, 0.4], [2.8, -6]]), 4.6, BREU, 12, { camada: 5, bisel: 0, contorno: 0, alfa: 0.8 })
})
