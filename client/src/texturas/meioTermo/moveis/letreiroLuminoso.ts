/**
 * LETREIRO LUMINOSO visto de cima (lote M2 da Cidade viva, 28/12/2026): a caixa de luz da fachada, de acrílico leitoso na moldura
 * de lata, com o rosto virado para quem olha. É pintada APAGADA, no acrílico neutro: quem acende é a luz
 * (`lib/mobilia/luzesDosModernos.ts`), e o texto do mestre entra por cima (`lib/mobilia/letreiros.ts`).
 *
 * Como lê de longe: a placa clara e lisa na moldura de cor, com as duas hastes na parede (ao norte). Material: `pintura`, a
 * moldura. A bandeira e o quebrado moram em `versoes/letreiroLuminosoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ACO, comObra, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, type Forma, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_LETREIRO: Ponto = [G, 0.25 * G]
/** A altura do rosto: a mesma da linha do letreiro em `lib/mobilia/letreiros.ts`. */
export const ROSTO_DO_LETREIRO = 0.6 * G
export const ACRILICO: Rgb = [0xd2, 0xcf, 0xc2]

/** A caixa de lata com o acrílico no rosto, da forma `fora` com o vão `dentro`. */
export function porCaixaDeLuz(o: Obra, pintura: MaterialDaPeca, fora: Forma, dentro: Forma, acrilico: (x: number, y: number, s: Float32Array) => void): void {
  o.sombra(fora, ROSTO_DO_LETREIRO, 0.2)
  o.bloco(fora, ROSTO_DO_LETREIRO - 9, ROSTO_DO_LETREIRO, pintura, 1, { bisel: 1.6 })
  o.chapa(dentro, ROSTO_DO_LETREIRO + 0.2, ACRILICO, 2, { bisel: 0.3, contorno: 0.24, pincel: acrilico })
}

/** O acrílico apagado: o friso fino por dentro e a sombra dos tubos lá no fundo. */
export const acrilicoLiso = (mx: number, my: number) => (x: number, y: number, s: Float32Array): void => {
  const beira = Math.min(mx - Math.abs(x), my - Math.abs(y))
  if (beira > 1.6 && beira < 2.3) s[3] -= 0.12
  s[3] -= 0.035 * (1 - Math.min(1, Math.abs(Math.abs(y) - my * 0.45) / 2.4))
}

/** As hastes que prendem a caixa na parede. */
export function porHastes(o: Obra, xs: readonly number[], b: number): void {
  for (const x of xs) o.bloco(caixa(x - 1.6, -b, x + 1.6, -b + 5, 0.5), ROSTO_DO_LETREIRO - 7, ROSTO_DO_LETREIRO - 3, ACO, 5)
}

export const montarLetreiroLuminoso: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_LETREIRO, (o, a, b) => {
  porHastes(o, [-a * 0.62, a * 0.62], b)
  porCaixaDeLuz(o, c.m.pintura, caixa(-a + 0.6, -b + 2, a - 0.6, b - 0.4, 2.6), caixa(-a + 3, -b + 4.2, a - 3, b - 2.6, 1.4), acrilicoLiso(a - 3, b - 3.4))
})

/** O fundo escuro da caixa com os tubos à mostra, onde o acrílico quebrou. */
export const tubosAMostra = (x: number, y: number, s: Float32Array): void => {
  tinta(s, [0x62, 0x64, 0x64])
  for (const linha of [-4.6, 4.6]) if (Math.abs(y - linha) < 1.3) tinta(s, Math.abs(x) % 40 < 2 ? [0x86, 0x86, 0x82] : [0xb8, 0xbc, 0xb8])
}
