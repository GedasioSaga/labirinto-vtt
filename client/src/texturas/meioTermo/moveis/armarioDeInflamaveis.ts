/**
 * ARMÁRIO DE INFLAMÁVEIS visto de cima (lote M6 da Cidade viva, 28/12/2026): o armário amarelo de chapa dupla, com a chama no teto e
 * nas portas, e os respiros dos lados. Como lê de longe: a caixa amarela da chama.
 *
 * A chama é desenho nosso, sem o losango nem o quadro do padrão. Material: nenhum: a cor é o aviso. As outras moram em
 * `versoes/armarioDeInflamaveisVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, VERMELHO_DE_SOCORRO } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { formasDaChama, MIOLO_DA_CHAMA, porChama, porSinalNaFrente, tampa, VERMELHO_DA_CHAMA, vidroDoFrasco } from './apoioDoLaboratorioEDaObra'
import { caixa, elipse } from './formas'
import { ruido } from './motor'

export const AMARELO_DE_AVISO: Rgb = [0xd2, 0xae, 0x5c]
export const ALTO_DO_ARMARIO_AMARELO = 62
const SOLEIRA = 7
const PRATELEIRA = 17

/** A lata ou o frasco na prateleira, em `x` e `z` a partir dela; `null` = o fundo. */
function lata(x: number, z: number, andar: number): Rgb | null {
  if (z < 1.6) return [0x8e, 0x8e, 0x88]
  const passo = 6.4
  const [i, dentro] = [Math.floor(x / passo) + andar * 13, naRepeticao(x, passo)]
  const alto = i % 3 === 0 ? 9 : 11.4
  if (dentro < 0.9 || z > alto) return null
  if (z > alto - 2) return entre(dentro, 2.4, 4.8) ? tampa(i) : null
  return entre(z, 4, 7.4) ? [0xe2, 0xde, 0xd2] : vidroDoFrasco(i)
}

/** O armário com o meio em `o`. `aberto` = sem as portas na frente, com as latas à vista; `fuligem` = de 0 a 1. */
export function porArmarioAmarelo(o: Obra, a: number, b: number, aberto = false, fuligem = 0): void {
  const queimado = (x: number, alto: number, s: Float32Array): void => {
    if (fuligem === 0) return
    const quanto = Math.max(0, Math.min(1, 0.9 - Math.hypot((x - 9) / 21, (alto - 0.6) * 0.8) + ruido(x * 0.17, alto * 3) * 0.7)) * fuligem
    s[0] += (0x54 - s[0]) * quanto
    s[1] += (0x4c - s[1]) * quanto
    s[2] += (0x46 - s[2]) * quanto
  }
  const corpo = caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 1.4, 1.2)
  o.sombra(corpo, ALTO_DO_ARMARIO_AMARELO)
  o.bloco(corpo, 0, ALTO_DO_ARMARIO_AMARELO, AMARELO_DE_AVISO, 1, {
    bisel: 1.4, contorno: 0.42,
    pincel: (x, y, s, z, topo) => {
      if (topo) { if (Math.abs(Math.max(Math.abs(x) - a + 4, Math.abs(y) - b + 4)) < 0.4) s[3] -= 0.12; queimado(x, 1 - (y + b) / (6 * b), s); return }
      const noAlto = z - SOLEIRA
      if (aberto && noAlto > 0 && z < ALTO_DO_ARMARIO_AMARELO - 3 && Math.abs(x) < a - 3.4) tinta(s, lata(x + 60, naRepeticao(noAlto, PRATELEIRA), Math.floor(noAlto / PRATELEIRA)) ?? [0x8e, 0x7a, 0x4e])
      else if (!aberto) {
        if (Math.abs(x) < 0.6 || Math.abs(z - SOLEIRA) < 0.6) s[3] -= 0.3
        if (entre(z, ALTO_DO_ARMARIO_AMARELO - 12, ALTO_DO_ARMARIO_AMARELO - 7) && Math.abs(x) < a - 5 && Math.abs(x) > 2.4) tinta(s, VERMELHO_DE_SOCORRO)
        if (entre(z, 24, 34) && entre(x, 2, 4.2)) tinta(s, GRAFITE)
      }
      queimado(x, z / ALTO_DO_ARMARIO_AMARELO, s)
    },
  })
  // A chama de cada porta: some no meio da fuligem.
  if (!aberto) {
    const { fora, miolo } = formasDaChama(0, -30, 7.4)
    for (const x of [-a * 0.52, a * 0.52]) porSinalNaFrente(o, x, b - 1, 7, [20, 40], (dx, z) => (fora.d(dx, -z) > 0 || (fuligem > 0 && x > 0) ? null : miolo.d(dx, -z) < 0 ? MIOLO_DA_CHAMA : VERMELHO_DA_CHAMA), 5)
  }
  porChama(o, 0, 0.4, ALTO_DO_ARMARIO_AMARELO + 0.4, 6, 7.6)
  for (const lado of [-1, 1]) {
    o.bloco(elipse(lado * (a - 7), -b + 5, 2, 2), ALTO_DO_ARMARIO_AMARELO, ALTO_DO_ARMARIO_AMARELO + 1.4, GRAFITE, 8 + lado, { camada: 2, contorno: 0.4 })
  }
}

export const montarArmarioDeInflamaveis = naPegada(1.1, 0.5, (o, a, b) => porArmarioAmarelo(o, a, b))
