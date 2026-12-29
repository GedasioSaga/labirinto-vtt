/**
 * CAPELA DE EXAUSTÃO vista de cima (lote M6 da Cidade viva, 28/12/2026): o armário de laboratório que chupa o vapor. Encosta na
 * parede: o teto com o duto redondo cobre a metade de trás, o vidro fica erguido, e a bancada com a vidraria aparece na frente.
 *
 * Como lê de longe: o duto, a barra de luz e a fila de vidros na bancada. Material: nenhum. A luz de dentro é a do objeto
 * (`lib/mobilia/luzesDosModernos.ts`, `capelaDeExaustao`), na barra de `LUZ_DA_CAPELA`: aqui a lâmpada está apagada.
 * As outras três moram em `versoes/capelaDeExaustaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESMALTE, naPegada, porTubo, VIDRO } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { porFrasco, porVidraria } from './apoioDoLaboratorioEDaObra'
import { anel, caixa, capsula, elipse } from './formas'
import { alturas } from './pilhaDeFatias'

export const ALTO_DA_CAPELA = 80
export const BANCADA = 32
/** A barra da lâmpada, rente à beira do teto. */
export const LUZ_DA_CAPELA = { y: -3.4, z: 73, meia: 27 } as const
const TAMPO: Rgb = [0x86, 0x90, 0x94]
const FUNDO: Rgb = [0xb2, 0xbc, 0xbc]

/** O móvel sem nada em cima: o armário de baixo, a bancada, a parede do fundo, os lados e o teto com o duto. */
export function porCapela(o: Obra, a: number, b: number): void {
  o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 2, 1.6), ALTO_DA_CAPELA * 0.7)
  o.bloco(caixa(-a + 1.4, -b + 1, a - 1.4, b - 3, 1.4), 0, BANCADA - 4, ESMALTE, 1, {
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      const naPorta = naRepeticao(x + a, a)
      if (z < 4) s[3] -= 0.3
      else if (Math.min(naPorta, a - naPorta) < 0.7) s[3] -= 0.24
      else if (entre(z, 17, 24) && Math.abs(Math.abs(x) - 4) < 1) tinta(s, [0x7c, 0x84, 0x88])
    },
  })
  o.bloco(caixa(-a + 0.4, -b + 0.6, a - 0.4, b - 0.8, 1.6), BANCADA - 4, BANCADA, TAMPO, 3, {
    bisel: 1.4, contorno: 0.42,
    pincel: (x, y, s, _z, topo) => { if (topo) { s[3] -= 0.12 * Math.max(0, Math.min(1, (4 - y) / 14)); if (Math.abs(Math.max(Math.abs(x) - a + 4, y - b + 4.4)) < 0.4) s[3] += 0.14 } },
  })
  // A parede do fundo, com as duas fendas por onde o ar sai, e os lados.
  o.bloco(caixa(-a + 1, -b + 1, a - 1, -b + 9, 1), BANCADA, 74, FUNDO, 5, { frente: 0.96, pincel: (x, _y, s, z, topo) => { if (!topo) { s[3] -= 0.12 * Math.max(0, (z - 52) / 22); if ((Math.abs(z - 40) < 1.1 || Math.abs(z - 62) < 1.1) && Math.abs(x) < a - 9) s[3] -= 0.3 } } })
  for (const lado of [-1, 1]) o.bloco(caixa(Math.min(lado * (a - 4.4), lado * (a - 1)), -b + 1, Math.max(lado * (a - 4.4), lado * (a - 1)), 1.4, 0.8), BANCADA, 74, ESMALTE, 7, { camada: 4, contorno: 0.36 })
  porCano(o, a)
  o.bloco(caixa(-a, -b, a, -b + 19, 1.8), 74, ALTO_DA_CAPELA, ESMALTE, 20, { camada: 6, bisel: 1.6, contorno: 0.44, pincel: (_x, y, s, _z, topo) => { if (topo && Math.abs(y - (-b + 15.6)) < 0.4) s[3] -= 0.14 } })
  const [dx, dy] = [a - 17, -b + 8.4]
  o.bloco(elipse(dx, dy, 7, 7), ALTO_DA_CAPELA, ALTO_DA_CAPELA + 5, ACO, 24, { camada: 7, contorno: 0.42 })
  o.chapa(elipse(dx, dy, 5.2, 5.2), ALTO_DA_CAPELA + 5.3, [0x54, 0x58, 0x5c], 25, { camada: 7, pincel: (x, y, s) => { if (naRepeticao(Math.atan2(y - dy, x - dx) * 5.2, 4.08) < 0.9) tinta(s, [0x8c, 0x92, 0x96]) } })
  o.chapa(anel(dx, dy, 9, 9, 8.2, 8.2), ALTO_DA_CAPELA + 0.4, ACO, 26, { camada: 7, contorno: 0.16 })
  // A barra da lâmpada, apagada: quem a acende é a luz do objeto.
  const { y, z, meia } = LUZ_DA_CAPELA
  o.bloco(capsula(-meia, y, meia, y, 1.9), z - 1, z + 1.6, [0xcc, 0xce, 0xc2], 28, { camada: 6, bisel: 1.2, contorno: 0.42 })
}

/** O varão do fundo com a garra: é nele que a vidraria se prende. */
function porCano(o: Obra, a: number): void {
  o.bloco(capsula(-a + 6, -13.6, a - 6, -13.6, 0.9), 53, 55, ACO, 10, { camada: 2, contorno: 0.36 })
}

/** O vidro, da altura `z0` à `z1`: erguido é a tira debaixo do teto; fechado desce até a bancada, deitado para a frente. */
export function porVidro(o: Obra, a: number, b: number, z0: number, yDeBaixo: number): void {
  const [alto, atras] = [74, -b + 20.4]
  for (const z of alturas(z0, alto, 1.2)) {
    const y = yDeBaixo + ((atras - yDeBaixo) * (z - z0)) / (alto - z0)
    o.chapa(caixa(-a + 3.4, y - 1.2, a - 3.4, y + 0.6, 0.3), z, VIDRO, 40, { camada: 5, alfa: 0.34, bisel: 0, contorno: 0, pincel: (x, _y, s) => { const v = naRepeticao(x + (z - z0) * 0.8, a * 0.9); if (v < 5 || entre(v, 7, 8.6)) s[3] += 0.3 } })
  }
  o.bloco(capsula(-a + 4, yDeBaixo + 0.6, a - 4, yDeBaixo + 0.6, 1.3), z0 - 1.6, z0 + 1, ACO, 42, { camada: 5, contorno: 0.42 })
  o.bloco(caixa(-6, yDeBaixo + 1, 6, yDeBaixo + 2.6, 0.6), z0 - 1, z0 + 1, GRAFITE, 43, { camada: 5 })
}

/** O que está em uso na bancada: o balão no suporte, o copo azul, o cônico verde, o aquecedor e os frascos. */
export function porVidrariaDaCapela(o: Obra): void {
  o.bloco(caixa(-37, -2, -23, 10, 1.4), BANCADA, BANCADA + 5, [0xd2, 0xd4, 0xce], 50, { camada: 3, pincel: (x, _y, s, z, topo) => { if (!topo && z > BANCADA + 1 && Math.abs(Math.abs(x + 30) - 4) < 1.3) tinta(s, GRAFITE) } })
  porVidraria(o, -30, 3.4, BANCADA + 5, 5.4, 9, [0xc2, 0xa2, 0x62], 52)
  porVidraria(o, -13, 9, BANCADA, 5, 12, [0x7c, 0xa8, 0x94], 56, 0.34)
  porVidraria(o, 0, 13.6, BANCADA, 4, 8, [0x74, 0x9c, 0xb8], 60)
  porVidraria(o, 9.4, 4.4, BANCADA, 4.6, 11, [0xb2, 0x7c, 0x94], 64, 0.36)
  for (const [i, [x, y]] of ([[21, 12], [28.4, 13.4], [24.6, 4.6], [35, 6.6]] as const).entries()) porFrasco(o, x, y, BANCADA, i * 3 + 1, { r: 3.3, alto: 10 + (i % 2) * 2 })
  porTubo(o, [[-30, -8], [-22, -10], [-13, -4], [-13, 5]], BANCADA + 15, 70, ARAME, 4)
}

export const montarCapelaDeExaustao = naPegada(1.6, 0.9, (o, a, b) => {
  porCapela(o, a, b)
  porVidrariaDaCapela(o)
  porVidro(o, a, b, 60, -b + 24)
})
