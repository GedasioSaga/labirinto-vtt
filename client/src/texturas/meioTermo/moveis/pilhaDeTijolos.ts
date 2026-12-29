/**
 * PILHA DE TIJOLOS vista de cima (lote M10 da Cidade viva, 28/12/2026): o palete com as fiadas de tijolo de barro cruzadas, e a de cima
 * com três faltando. Como lê de longe: um quadrado de barro riscado em tijolos.
 *
 * Material: nenhum. Os soltos e os blocos de cimento moram em `versoes/pilhaDeTijolosVersoes.ts`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { acaso, ALTO_DO_TIJOLO, corDoTijolo, MEIO_TIJOLO, porPalete, porTijolo } from './apoioDoLaboratorioEDaObra'
import { caixa } from './formas'

const PALETE = 7
const FIADAS = 6
const [COMPRIDO, LARGO] = [MEIO_TIJOLO[0] * 2 + 0.4, MEIO_TIJOLO[1] * 2 + 0.3]
const COLUNAS = 4
const LINHAS = 8
/** Os que alguém já levou, da fiada de cima. */
const FALTAM: ReadonlySet<number> = new Set([22, 23, 31])

/** O corpo da pilha, de fiadas trocadas, com a última solta tijolo por tijolo. */
export function porPilhaDeTijolos(o: Obra): void {
  const [mx, my] = [(COLUNAS * COMPRIDO) / 2, (LINHAS * LARGO) / 2]
  const alto = PALETE + (FIADAS - 1) * ALTO_DO_TIJOLO
  o.sombra(caixa(-mx, -my, mx, my, 0.6), alto + ALTO_DO_TIJOLO)
  o.bloco(caixa(-mx, -my, mx, my, 0.6), PALETE, alto, corDoTijolo(4), 10, {
    camada: 2, bisel: 0.6, contorno: 0.36,
    pincel: (x, y, s, z, topo) => {
      // Em cima, o tijolo deitado ao comprido; na frente, uma fiada ao comprido e outra de topo.
      const fiada = topo ? FIADAS : Math.floor((z - PALETE) / ALTO_DO_TIJOLO)
      const passo = topo || fiada % 2 === 1 ? COMPRIDO : LARGO
      const naFiada = topo ? naRepeticao(y + my, LARGO) : naRepeticao(z - PALETE, ALTO_DO_TIJOLO)
      const i = Math.floor((x + mx) / passo) * 3 + (topo ? Math.floor((y + my) / LARGO) * 5 : fiada * 11)
      tinta(s, corDoTijolo(i))
      if (naFiada < 0.7 || naRepeticao(x + mx, passo) < 0.7) s[3] -= 0.36
      if (topo) s[3] -= 0.1
    },
  })
  for (let i = 0; i < COLUNAS * LINHAS; i += 1) {
    if (FALTAM.has(i)) continue
    const [x, y] = [-mx + ((i % COLUNAS) + 0.5) * COMPRIDO, -my + (Math.floor(i / COLUNAS) + 0.5) * LARGO]
    porTijolo(o.em(x + (acaso(i * 3) - 0.5) * 0.5, y, (acaso(i * 5) - 0.5) * 0.05), alto, i * 3 + 1, 3)
  }
}

export const montarPilhaDeTijolos = naPegada(1, 1, (o, a, b) => {
  porPalete(o, a - 1.4, b - 1.4, 1)
  porPilhaDeTijolos(o)
})
