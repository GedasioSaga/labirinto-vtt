/**
 * ELEVADOR DE MINA visto de cima (29/12/2026): o poço aberto no chão com o quadro de vigas em volta, os quatro postes e a gaiola de tábuas
 * e ferro pendurada no cabo, que sobe para a roda no alto.
 *
 * É desenho: para levar alguém, o mestre o põe em cima do pino da cabine de transporte, como o Elevador antigo. Por isso não barra.
 * A gaiola embaixo e o cabo partido moram em `versoes/elevadorDeMinaVersoes.ts`. Materiais: `madeira` e `ferragens`.
 */
import { misturar } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao, type Obra } from './apoioDaLoja'
import { BREU, porCorda, porCravo, porPoste, porTabua, porViga } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { anel, caixa, capsula, elipse } from './formas'
import { ruido } from './motor'

/** A meia abertura do poço, em px. */
const POCO = 41

/** O poço: a terra cortada em volta, o escuro com as camadas de pedra que somem para baixo, e o quadro de vigas. */
export function porPoco(o: Obra, m: MateriaisDoMovel): void {
  const boca = caixa(-POCO, -POCO, POCO, POCO, 3)
  o.chapa(boca, 0.4, BREU, 1, {
    camada: 1, bisel: 0, contorno: 0.4,
    pincel: (x, y, s) => {
      const daBeira = Math.min(POCO - Math.abs(x), POCO - Math.abs(y))
      const degrau = Math.floor(daBeira / 6 + ruido(x * 0.12, y * 0.12) * 1.2)
      const claro = Math.max(0, 1 - degrau / 4)
      const tom = misturar(BREU, [0x86, 0x78, 0x6a], claro * 0.62)
      s[0] = tom[0]
      s[1] = tom[1]
      s[2] = tom[2]
      s[3] = ruido(x * 0.3, y * 0.3) * 0.16 * claro + (naRepeticao(daBeira, 6) < 1.1 ? -0.12 * claro : 0)
    },
  })
  for (const [i, v] of [-46, 46].entries()) {
    o.sombra(caixa(-55, v - 5, 55, v + 5), 8, 0.22)
    porViga(o, [-55, v], [55, v], 10, [0, 9], m.madeira, 4 + i, { camada: 1 })
  }
  for (const [i, v] of [-46, 46].entries()) porViga(o, [v, -41], [v, 41], 10, [0, 9], m.madeira, 8 + i, { camada: 1 })
  for (const [i, [x, y]] of ([[-46, -46], [46, -46], [46, 46], [-46, 46]] as const).entries()) {
    o.sombra(elipse(x, y, 6.4, 6.4), 70, 0.2)
    porPoste(o, x, y, 6.4, [9, 74], m.madeira, 12 + i, x < 0 && y < 0 ? 2 : 6)
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]] as const) porCravo(o, x + dx * 9, y + dy * 9 * (y > 0 ? -1 : 1), 9, 16, 2)
  }
}

/** A roda do alto e a viga que a segura, atravessada no meio do poço. */
export function porRodaDoAlto(o: Obra, m: MateriaisDoMovel): void {
  porViga(o, [-46, 0], [46, 0], 8, [74, 81], m.madeira, 20, { camada: 8 })
  o.bloco(elipse(0, 0, 3.4, 13), 80, 86, m.ferragens, 22, { camada: 9, bisel: 1.4, contorno: 0.46, pincel: (x, _y, s) => { if (Math.abs(x) < 1) s[3] -= 0.28 } })
  for (const x of [-9, 9]) o.bloco(caixa(x - 2.4, -5, x + 2.4, 5, 1), 80, 84, m.ferragens, 24, { camada: 9, bisel: 0.8, contorno: 0.42 })
  for (const x of [-38, 38]) porCravo(o, x, 0, 81, 26, 9, 1.8)
}

/** A gaiola: o piso de tábuas, o rodapé de ferro, o gradil dos lados e o teto em cruz que o cabo segura. `t` encolhe a que está lá embaixo. */
export function porGaiola(o: Obra, m: MateriaisDoMovel, z: number, t = 1): void {
  const meia = 35 * t
  o.bloco(caixa(-meia, -meia, meia, meia, 2), z, z + 4, m.madeira, 30, {
    camada: 3, bisel: 1, contorno: 0.44, frente: 0.7,
    pincel: (x, y, s, _z, topo) => { if (topo && naRepeticao(x + meia, 10 * t) < 1.2) s[3] -= 0.34; s[3] -= t < 1 ? 0.3 : 0; s[3] += ruido(Math.floor((x + meia) / (10 * t)) * 7, y * 0.04) * 0.24 },
  })
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const v = -meia + 3 + (i * (2 * meia - 6)) / 5
      o.bloco(elipse(lado * meia, v, 1.7 * t, 1.7 * t), z + 4, z + 30 * t, m.ferragens, 34, { camada: 4, contorno: 0.36 })
    }
    o.bloco(caixa(lado * meia - 2.2 * t, -meia, lado * meia + 2.2 * t, meia, 1), z + 30 * t, z + 34 * t, m.ferragens, 36, { camada: 5, bisel: 1, contorno: 0.46 })
  }
  for (const y of [-meia, meia]) o.bloco(caixa(-meia, y - 2.2 * t, meia, y + 2.2 * t, 1), z + (y < 0 ? 30 : 4) * t, z + (y < 0 ? 34 : 7) * t, m.ferragens, 38, { camada: 5, bisel: 1, contorno: 0.46 })
  for (const s of [-1, 1]) o.bloco(capsula(-meia, -meia * s, meia, meia * s, 2 * t), z + 34 * t, z + 37 * t, m.ferragens, 40, { camada: 5, bisel: 1, contorno: 0.44 })
  o.bloco(anel(0, 0, 7 * t, 7 * t, 3.4 * t, 3.4 * t), z + 37 * t, z + 40 * t, m.ferragens, 42, { camada: 5, bisel: 1, contorno: 0.46 })
}

export const montarElevadorDeMina = naPegada(2, 2, (o, _a, _b, { m }) => {
  porPoco(o, m)
  porGaiola(o, m, 8)
  porRodaDoAlto(o, m)
})

/** O poço sem a gaiola à vista: ela está no fundo, pequena e escura, e o cabo desce reto até ela. */
export const montarElevadorEmbaixo = naPegada(2, 2, (o, _a, _b, { m }) => {
  porPoco(o, m)
  porGaiola(o, m, 0.6, 0.52)
  porRodaDoAlto(o, m)
})

/** O cabo arrebentou: a ponta desfiada balança da roda, a gaiola caiu torta e duas tábuas fecham o poço. */
export const montarElevadorPartido = naPegada(2, 2, (o, _a, _b, { m }) => {
  porPoco(o, m)
  porGaiola(o.em(6, 7, 0.34), m, 0.6, 0.62)
  porTabua(o, [-54, -20], [40, 10], 11, 9, m.madeira, 50, { camada: 5 })
  porTabua(o, [-30, 50], [53, 18], 11, 9, m.madeira, 52, { camada: 5, partida: 'comeco' })
  porRodaDoAlto(o, m)
  porCorda(o, [[0, 12], [3, 20], [-3, 27], [-1, 33]], 1.7, 70, 54, 9, [0x8c, 0x84, 0x74])
  for (const [x, y] of [[-5, 38], [0, 40], [4, 37]] as const) porCorda(o, [[-1, 33], [x, y]], 0.7, 70, 56, 9, [0x8c, 0x84, 0x74])
})
