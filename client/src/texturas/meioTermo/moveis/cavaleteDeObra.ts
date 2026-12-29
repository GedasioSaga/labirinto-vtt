/**
 * CAVALETE DE OBRA visto de cima (lote M10 da Cidade viva, 28/12/2026): as duas tábuas de faixas laranja e brancas entre dois pés em
 * A, com um farol âmbar em cada ponta. As tábuas deitam um pouco para trás, como as telas, para as faixas se verem do alto. Como lê
 * de longe: a barreira listrada.
 *
 * OS DOIS FARÓIS AQUI ESTÃO APAGADOS: quem os faz piscar é a luz do objeto (`lib/mobilia/luzesDosModernos.ts`, `cavaleteDeObra`), nos
 * lugares de `FAROIS`. Mudou um, mude o outro. Substitui a versão Cavalete do cone de trânsito, que ainda abre em mapa salvo.
 *
 * Material: nenhum. O da polícia, azul e branco sem letra nenhuma, e o tombado moram em `versoes/cavaleteDeObraVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { BRANCO_GELO, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { faixasDeVies, LARANJA_DE_OBRA, porCanoDeVies } from './apoioDoLaboratorioEDaObra'
import { porTela } from './apoioDosAparelhos'
import { capsula, elipse } from './formas'

export const FAROIS = { x: 24, y: -4.6, z: 60 } as const
export const AMBAR_APAGADO: Rgb = [0xb4, 0x86, 0x52]
const FAIXA = 15

/** O farol: a lente redonda na caixinha escura, com o aro. `n` = a semente. */
export function porFarol(o: Obra, x: number, y: number, z: number, n: number, cor: Rgb = AMBAR_APAGADO): void {
  o.bloco(elipse(x, y, 4.6, 4.6), z - 5, z, GRAFITE, n, { camada: 5, bisel: 1, contorno: 0.44 })
  o.chapa(elipse(x, y, 3.5, 3.5), z + 0.4, cor, n + 1, { camada: 5, bisel: 1.6, contorno: 0.3, pincel: (px, py, s) => { if (Math.hypot(px - x + 1.2, py - y + 1.2) < 0.9) s[3] += 0.34 } })
}

/** Os pés em A, as duas tábuas listradas de `uma` e `outra`, e os faróis. */
export function porCavalete(o: Obra, a: number, uma: Rgb, outra: Rgb): void {
  for (const lado of [-1, 1]) {
    const x = lado * (a - 5)
    o.sombra(capsula(x, -10, x, 10, 1.4), 26, 0.2)
    const pe = o.em(x, 0, Math.PI / 2)
    porCanoDeVies(pe, 0, [-11.4, 1], [-2.6, 52], 1)
    porCanoDeVies(pe, 0, [9.4, 1], [-2.6, 52], 2)
    for (const y of [-11.4, 9.4]) o.bloco(capsula(x - 1, y, x + 1, y, 1.4), 0, 2, GRAFITE, 3, { contorno: 0.4 })
    o.bloco(capsula(x, -8, x, 5.6, 1), 15, 17, GRAFITE, 4, { contorno: 0.36 })
  }
  o.sombra(capsula(-a + 2, 3, a - 2, 3, 2), 40, 0.16, true)
  const listra = faixasDeVies(FAIXA, uma, outra)
  const { f, k } = o.pilha()
  for (const [i, { y, z0, z1 }] of [{ y: 12, z0: 20, z1: 33 }, { y: 4.4, z0: 38, z1: 54 }].entries()) {
    porTela(f, { x0: -a + 1.4, x1: a - 1.4, y, z0, z1, recuo: 6.4, espessura: 2, moldura: 0.7, corpo: BRANCO_GELO, mostra: (u, v, s) => { listra(u * (2 * a - 4), v * (z1 - z0), s); if (v < 0.08) s[3] -= 0.12 }, semente: 10 + i * 4 }, k)
  }
}

export const LISTRAS_DE_OBRA: readonly [Rgb, Rgb] = [LARANJA_DE_OBRA, [0xde, 0xda, 0xce]]

export const montarCavaleteDeObra = naPegada(1.2, 0.5, (o, a) => {
  porCavalete(o, a, ...LISTRAS_DE_OBRA)
  for (const lado of [-1, 1]) porFarol(o, lado * FAROIS.x, FAROIS.y, FAROIS.z, 30 + lado * 3)
})
