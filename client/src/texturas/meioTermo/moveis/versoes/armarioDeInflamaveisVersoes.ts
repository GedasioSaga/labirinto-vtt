/** As versões do ARMÁRIO DE INFLAMÁVEIS (28/12/2026): a 1ª, fechado, é o desenho de `../armarioDeInflamaveis.ts`. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { entre, tinta, type Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { FULIGEM, porFrasco } from '../apoioDoLaboratorioEDaObra'
import { ALTO_DO_ARMARIO_AMARELO, AMARELO_DE_AVISO, porArmarioAmarelo } from '../armarioDeInflamaveis'
import { caixa, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

/** Uma porta escancarada, vista de quina, com a trava por dentro. */
function porPorta(o: Obra, x: number, y: number, ang: number, n: number): void {
  const p = o.em(x, y, ang)
  p.sombra(caixa(-1.7, 0, 1.7, 27, 0.6), ALTO_DO_ARMARIO_AMARELO - 6, 0.2)
  p.bloco(caixa(-1.7, 0, 1.7, 27, 0.6), 7, ALTO_DO_ARMARIO_AMARELO - 2, AMARELO_DE_AVISO, n, { camada: 3, contorno: 0.42, pincel: (_x, py, s, z, topo) => { if (!topo && entre(py, 20, 23) && entre(z, 26, 40)) tinta(s, [0x6e, 0x70, 0x70]) } })
}

export const versoesDoArmarioDeInflamaveis = {
  aberto: naPegada(1.1, 1, (o, a, b) => {
    porArmarioAmarelo(o.em(0, -b + 14), a, 14, true)
    porPorta(o, -a + 2.4, -1.4, 0.1, 40)
    porPorta(o, a - 2.4, -1.4, -0.1, 44)
    // O que ficou no chão, ao alcance da mão.
    for (const [i, [x, y, r]] of ([[-9, 9, 4.4], [2, 13, 3.6], [9, 6, 3.8]] as const).entries()) { o.sombra(caixa(x - r, y - r, x + r, y + r, r), 11); porFrasco(o, x, y, 0, i * 5 + 2, { r, alto: 12 }) }
  }),
  // Pegou fogo por dentro: a chapa preta em volta da porta e a fuligem no chão.
  chamuscado: naPegada(1.1, 0.5, (o, a, b) => {
    o.chapa(mancha([[-18, -2], [0, -8], [22, -6], [29, 4], [24, 12], [6, 13], [-12, 12], [-22, 8]] as readonly Ponto[]), 0.3, FULIGEM, 60, { camada: 0, alfa: 0.4, bisel: 0, contorno: 0, suave: 3 })
    porArmarioAmarelo(o, a, b - 1, false, 1)
  }),
} as const satisfies VersoesDesenhadas
