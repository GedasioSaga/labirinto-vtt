/**
 * PORTÃO DE ROCHA visto de cima (29/12/2026): a porta escondida da caverna. À esquerda, a rocha maciça; à direita, o vão de uma casa, que a
 * laje talhada fecha. Ela corre num sulco do chão pela frente da rocha, e aberta fica encostada nela.
 *
 * ABRE de verdade: o que barra está em `regras/abreEFecha/tabela.ts`, e a laje que anda, em `pixi/passagens/` (`PERCURSO_DA_LAJE` é a medida de
 * lá, em fração da meia peça). Material: `pedra`.
 */
import { misturar } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { dentro, puxar } from './apoioDaTransmissao'
import { BREU, contornoDaPedra, pincelDaRocha, porPedrinhas, porRocha, tonsDaPedra } from './apoioDoSubsolo'
import { G, type ContextoDoMovel } from './contexto'
import { caixa, uniao } from './formas'
import { ruido } from './motor'
import { quartosDoGiro } from './pipaDeitada'

/** Onde a laje fechada começa e acaba, em fração da meia largura, e quanto ela anda para a esquerda. */
const LAJE = { de: 0.02, ate: 0.94 } as const
export const PERCURSO_DA_LAJE = LAJE.ate - LAJE.de
const [LAJE_Y0, LAJE_Y1] = [3, 18]
const ALTO_DA_LAJE = 42

/** A parte parada: o sulco, a rocha da esquerda e o batente da direita. */
function porRochaDoPortao(o: Obra, c: ContextoDoMovel): void {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  o.chapa(caixa(-54, 7, 54, 14, 2), 0.3, misturar(BREU, c.m.pedra.rgb, 0.24), 2, { camada: 0, contorno: 0.36, pincel: (x, y, s) => { s[3] += ruido(x * 0.3, y * 0.5) * 0.24 - (y < 9 ? 0.18 : 0) } })
  porRocha(o, q, { forma: uniao(contornoDaPedra(-30, -10, 27, 13, 4, 10, 1.4), caixa(-52, -20, 0, 0, 5)), alto: 50, saia: 6, escada, semente: 4, miudo: 1.9 })
  porRocha(o, q, { forma: contornoDaPedra(51, -5, 5.4, 16, 8, 8, 0.8), alto: 48, saia: 3.4, escada, semente: 8, miudo: 2.6 })
  porPedrinhas(o, q, [[-50, 19, 2.6], [4, -19, 2.8], [44, 19, 2.2]], escada, 40)
}

/** A laje talhada: mais lisa que a rocha, com três sulcos e o losango no meio, para se ler como porta. `aberta` = de 0 a 1. */
function porLaje(o: Obra, c: ContextoDoMovel, aberta: number): void {
  const [q, escada] = [quartosDoGiro(c.giro), tonsDaPedra(c.m.pedra)]
  const p = o.em(((LAJE.de + LAJE.ate) / 2 - aberta * PERCURSO_DA_LAJE) * G, (LAJE_Y0 + LAJE_Y1) / 2)
  const [meia, grossa] = [(PERCURSO_DA_LAJE / 2) * G, (LAJE_Y1 - LAJE_Y0) / 2]
  const forma = caixa(-meia, -grossa, meia, grossa, 2.6)
  const pedra = pincelDaRocha(q, () => ALTO_DA_LAJE, { alto: ALTO_DA_LAJE, escada, semente: 21, miudo: 1.4, forca: 0.26 })
  p.sombra(forma, ALTO_DA_LAJE * 0.6, 0.26)
  p.bloco(forma, 0, ALTO_DA_LAJE, c.m.pedra, 30, {
    camada: 3, bisel: 2, contorno: 0.5, frente: 0.86,
    pincel: (x, y, s, z, topo) => {
      if (topo) {
        pedra(x, y, s, z, topo)
        s[3] += 0.1
        const sulco = Math.min(Math.abs(Math.abs(x) - 15), Math.abs(Math.abs(x) + Math.abs(y) * 1.4 - 6)) - 0.7
        puxar(s, BREU, dentro(sulco, 0.7) * 0.55)
        return
      }
      s[3] += ruido(x * 0.2, z * 0.2) * 0.2
      if (Math.abs(Math.abs(x) - 15) < 0.9 || Math.abs(Math.abs(x) + Math.abs(z - 22) - 9) < 0.9) s[3] -= 0.26
    },
  })
}

export const montarPortaoDeRochaSemLaje = naPegada(2, 0.8, (o, _a, _b, c) => porRochaDoPortao(o, c))
export const montarLajeDoPortao = naPegada(2, 0.8, (o, _a, _b, c) => porLaje(o, c, 0))
export const montarPortaoDeRocha = naPegada(2, 0.8, (o, _a, _b, c) => { porRochaDoPortao(o, c); porLaje(o, c, 0) })
export const montarPortaoDeRochaAberto = naPegada(2, 0.8, (o, _a, _b, c) => { porRochaDoPortao(o, c); porLaje(o, c, 1) })
