/**
 * CAIXA DE CORREIO vista de cima (lote M3 da Cidade viva, 28/12/2026): a de rua, de pé nas quatro pernas, com o alto boleado, a boca
 * com a aba de puxar na frente (ao sul) e o envelope pintado em cima. Sem brasão nem nome de correio nenhum. Como lê de longe: um
 * bauzinho de cor com o envelope claro.
 *
 * Material: `pintura`. Abarrotada e arrombada moram em `versoes/caixaDeCorreioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { ACO, comObra, entre, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, capsula, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_CORREIO: Ponto = [0.3 * G, 0.3 * G]
export const PAPEL_DE_CARTA: Rgb = [0xe8, 0xe2, 0xd2]
export const ALTO_DA_CAIXA = 46

/** O envelope: a folha clara com o V da aba. */
export const envelope = (mx: number, my: number, cx = 0, cy = 0) => (x: number, y: number, s: Float32Array): void => {
  const [dx, dy] = [x - cx, y - cy]
  if (Math.abs(dx) > mx || Math.abs(dy) > my) return
  tinta(s, PAPEL_DE_CARTA)
  if (Math.abs(dy - (my * 0.35 - (Math.abs(dx) * 1.25 * my) / mx)) < 0.55) tinta(s, [0x9a, 0x92, 0x84])
}

/** A caixa com o meio em `o`. `aberta` = sem a porta da frente, com o vão escuro. */
export function porCaixaDeCorreio(o: Obra, pintura: MaterialDaPeca, aberta = false): void {
  const corpo = caixa(-13.4, -11.6, 13.4, 9.6, 2)
  o.sombra(corpo, ALTO_DA_CAIXA - 4)
  for (const x of [-10.6, 10.6]) for (const y of [-8.6, 6.8]) o.bloco(caixa(x - 1.6, y - 1.6, x + 1.6, y + 1.6, 0.4), 0, 7, GRAFITE, 1)
  o.bloco(corpo, 6, ALTO_DA_CAIXA - 8, pintura, 2, {
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      if (aberta && entre(z, 9, 33) && Math.abs(x) < 10.4) tinta(s, [0x46, 0x44, 0x46])
      else if (!aberta && (entre(z, 9, 10) || entre(z, 28, 29)) && Math.abs(x) < 10.4) s[3] -= 0.16
      else if (!aberta && Math.hypot(x - 7.6, z - 19) < 1.4) tinta(s, ACO)
    },
  })
  // O alto boleado, que aperta para o meio.
  for (const [i, dentro] of [0, 0.8, 2, 3.8].entries()) {
    const z = ALTO_DA_CAIXA - 8 + i * 2
    o.bloco(caixa(-13.4, -11.6 + dentro, 13.4, 9.6 - dentro, 2), z, z + 2, pintura, 3, { bisel: i === 3 ? 1.8 : 0.3, contorno: i === 0 ? 0.36 : i === 3 ? 0.14 : 0.05, pincel: (x, y, s, _z, topo) => { if (i === 3 && topo) envelope(7.4, 3.6, 0, -3.8)(x, y, s) } })
  }
  // A boca: o vão escuro com a aba de metal por cima.
  o.bloco(caixa(-10, 2.6, 10, 11.4, 1.4), ALTO_DA_CAIXA - 9, ALTO_DA_CAIXA - 3.4, pintura, 8, { camada: 2, bisel: 1.2 })
  o.chapa(caixa(-8.4, 4.2, 8.4, 7.2, 0.7), ALTO_DA_CAIXA - 3, [0x46, 0x44, 0x46], 9, { camada: 3 })
  o.bloco(capsula(-7, 9.4, 7, 9.4, 1.2), ALTO_DA_CAIXA - 5, ALTO_DA_CAIXA - 2, ACO, 10, { camada: 3 })
}

/** Uma carta solta, com o meio em `o`. */
export function porCarta(o: Obra, z: number, n: number, camada = 3): void {
  o.chapa(caixa(-5, -3.2, 5, 3.2, 0.3), z, n % 3 === 1 ? [0xd0, 0xb6, 0x88] : PAPEL_DE_CARTA, 30 + n, { camada, contorno: 0.34, pincel: (x, y, s) => { if (n % 3 === 1) { if (entre(x, 2, 4) && entre(y, -2.2, -0.2)) tinta(s, [0xa8, 0x64, 0x58]) } else envelope(4.6, 2.8)(x, y, s) } })
}

export const montarCaixaDeCorreio: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_CORREIO, (o) => porCaixaDeCorreio(o, c.m.pintura))
