/** As versões da GELADEIRA DE AMOSTRAS (28/12/2026): a 1ª, fechada, é o desenho de `../geladeiraDeAmostras.ts`. */
import { ESMALTE, naPegada, VIDRO } from '../apoioDaCasaEDoHospital'
import { ACO, entre, tinta, type Obra } from '../apoioDaLoja'
import { acaso, tampa } from '../apoioDoLaboratorioEDaObra'
import { caixa, capsula, elipse, poligono, type Ponto } from '../formas'
import { ALTO_DA_GELADEIRA, porGeladeira } from '../geladeiraDeAmostras'
import type { VersoesDesenhadas } from '.'

/** A grade de tubos, vista por cima: as tampinhas em fila. `faltam` = de cada quantas uma está vazia. */
function porGrade(o: Obra, colunas: number, linhas: number, z: number, n: number, faltam: number): void {
  const [mx, my] = [colunas * 1.9 + 0.8, linhas * 1.9 + 0.8]
  o.bloco(caixa(-mx, -my, mx, my, 0.8), z, z + 4, [0xd6, 0xda, 0xd6], n, { camada: 4, contorno: 0.42 })
  for (let i = 0; i < colunas * linhas; i += 1) {
    const [x, y] = [((i % colunas) - (colunas - 1) / 2) * 3.8, (Math.floor(i / colunas) - (linhas - 1) / 2) * 3.8]
    if (i % faltam === faltam - 1) o.chapa(elipse(x, y, 1.2, 1.2), z + 4.2, [0x7c, 0x84, 0x88], n + i, { camada: 5 })
    else o.bloco(elipse(x, y, 1.5, 1.5), z + 4, z + 7, tampa(n + i * 3), n + i, { camada: 5, bisel: 0.7, contorno: 0.42 })
  }
}

/** Um tubo caído no chão, com a tampa de cor. */
function porTuboCaido(o: Obra, n: number): void {
  o.bloco(capsula(-3.6, 0, 2.4, 0, 1.4), 0, 2.4, [0xe0, 0xe6, 0xe4], n, { camada: 3, contorno: 0.42 })
  o.bloco(caixa(2.4, -1.7, 5.4, 1.7, 0.5), 0, 2.8, tampa(n), n + 1, { camada: 3, contorno: 0.42 })
}

export const versoesDaGeladeiraDeAmostras = {
  // A porta escancarada para a esquerda e uma prateleira puxada, com as grades de tubos.
  aberta: naPegada(0.8, 1.4, (o, a, b) => {
    const g = o.em(0, -b + 22.4)
    porGeladeira(g, a, 22.4, 'aberta')
    const frente = -b + 43
    o.sombra(caixa(-a + 6, frente, a - 3, frente + 15, 1), 36, 0.2, true)
    o.bloco(caixa(-a + 6, frente - 2, a - 3, frente + 15, 1), 34, 36, ACO, 30, { camada: 3, contorno: 0.4 })
    porGrade(o.em(-6, frente + 6), 4, 3, 36, 40, 7)
    porGrade(o.em(11, frente + 6), 3, 3, 36, 70, 5)
    const p = o.em(-a + 2.4, frente, 0.1)
    p.sombra(caixa(-1.6, 0, 1.6, 34, 0.8), ALTO_DA_GELADEIRA - 12, 0.2)
    p.bloco(caixa(-1.6, 0, 1.6, 34, 0.8), 7, ALTO_DA_GELADEIRA - 9, ESMALTE, 100, { camada: 6, contorno: 0.42, pincel: (_x, y, s, z, topo) => { if (!topo && entre(y, 3, 31) && entre(z, 11, ALTO_DA_GELADEIRA - 13)) tinta(s, VIDRO) } })
  }),
  // O vidro furado, com os cacos e os tubos no chão.
  arrombada: naPegada(0.8, 0.8, (o, a, b) => {
    porGeladeira(o.em(0, -4), a, b - 4, 'quebrada')
    for (let i = 0; i < 9; i += 1) o.em(-17 + i * 4.2, b - 4.6 + (acaso(i) - 0.5) * 5, acaso(i + 4) * 3).chapa(poligono([[-2.4, -1.4], [2.4, -0.7], [0.2, 2.1]] as readonly Ponto[]), 0.7, VIDRO, 40 + i, { camada: 3, alfa: 0.92, contorno: 0.46 })
    porTuboCaido(o.em(-11, b - 3.4, 0.3), 60)
    porTuboCaido(o.em(8, b - 4.4, -0.5), 64)
  }),
} as const satisfies VersoesDesenhadas
