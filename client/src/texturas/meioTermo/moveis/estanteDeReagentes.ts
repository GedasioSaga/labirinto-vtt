/**
 * ESTANTE DE REAGENTES vista de cima (lote M6 da Cidade viva, 28/12/2026): a estante de aço do laboratório, com duas fileiras de
 * frascos na prateleira de cima e as outras cheias por baixo. Como lê de longe: as tampas coloridas em fila dentro da moldura.
 *
 * Material: nenhum. As outras três moram em `versoes/estanteDeReagentesVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { frasco } from './armarioDeRemedios'
import { acaso, porFrasco } from './apoioDoLaboratorioEDaObra'
import { caixa } from './formas'

const PRATELEIRA = 19
export const TAMPO_DA_ESTANTE = 58
const CHAPA: Rgb = [0xa6, 0xb0, 0xb2]
const PASSO = 7.7

/** A estante com o meio em `o`; `cheio` = quanto dos frascos ainda está lá, de 0 a 1. */
export function porEstanteDeReagentes(o: Obra, a: number, b: number, cheio: number): void {
  const corpo = caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 0.8, 1)
  o.sombra(corpo, TAMPO_DA_ESTANTE)
  o.bloco(corpo, 0, TAMPO_DA_ESTANTE, CHAPA, 1, {
    bisel: 1, contorno: 0.42,
    pincel: (x, y, s, z, topo) => {
      if (topo) { if (Math.abs(x) < a - 3 && y > -b + 3 && y < b - 3) s[3] -= 0.1; return }
      const noAlto = naRepeticao(z - 1, PRATELEIRA)
      if (Math.abs(x) > a - 3.4) { if (naRepeticao(z, 4) < 1.4) s[3] -= 0.18; return }
      if (noAlto < 2 || z > TAMPO_DA_ESTANTE - 2) return
      tinta(s, frasco(x + 60, (noAlto - 2) * 0.86, Math.floor((z - 1) / PRATELEIRA) + 3, cheio) ?? [0x74, 0x7e, 0x82])
      if (entre(noAlto, 14.6, PRATELEIRA)) s[3] -= 0.2
    },
  })
  // As quatro colunas passam do tampo, e a beira segura os frascos.
  for (const x of [-a + 2.2, a - 2.2]) for (const y of [-b + 2.2, b - 2.2]) o.bloco(caixa(x - 1.6, y - 1.6, x + 1.6, y + 1.6, 0.4), TAMPO_DA_ESTANTE, TAMPO_DA_ESTANTE + 6, ACO, 3, { camada: 2, contorno: 0.42 })
  o.bloco(caixa(-a + 3, -b + 1, a - 3, -b + 2.4, 0.4), TAMPO_DA_ESTANTE, TAMPO_DA_ESTANTE + 3, ACO, 4, { camada: 2 })
  const colunas = Math.floor((2 * a - 9) / PASSO)
  for (let i = 0; i < colunas; i += 1) {
    const x = (i - (colunas - 1) / 2) * PASSO
    for (const [fila, y] of [-5, 4.4].entries()) {
      const n = i * 3 + fila * 100
      if (acaso(n + 3) >= cheio) continue
      porFrasco(o, x + (acaso(n + 1) - 0.5) * 1.2, y + (acaso(n + 2) - 0.5) * 1.4, TAMPO_DA_ESTANTE, n, { r: 3 + acaso(n + 4) * 0.6, alto: 9 + acaso(n + 5) * 5, camada: 3 + fila })
    }
  }
}

export const montarEstanteDeReagentes = naPegada(1.4, 0.5, (o, a, b) => porEstanteDeReagentes(o, a, b, 1.1))
