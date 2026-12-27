/**
 * AS PASSAGENS QUE ANDAM (26/12/2026, ideia 8): por tipo, o desenho sem a folha (a parte parada) e a folha sozinha, na pose
 * fechada. Só servem enquanto a grade sobe ou a porta gira (`pixi/passagens/`): parada, a peça é a imagem inteira da versão dela,
 * uma só, sem nada por cima. Por isso não mora em `MOVEIS_QUE_MEXEM`, que divide a imagem o tempo todo.
 */
import type { TipoMobilia } from '../../../lib/mobilia/tipos'
import type { MontarMovel } from './contexto'
import { montarJaulaSemPorta, montarPortaDaJaula } from './jaulaDeChao'
import { montarFolhaDaGradeDoPortao, montarPortaoSemGrade } from './portaoComGradeLevadica'

export interface PassagemDesenhada {
  readonly parada: MontarMovel
  readonly folha: MontarMovel
}

const PASSAGENS: Readonly<Partial<Record<TipoMobilia, PassagemDesenhada>>> = {
  portaoComGradeLevadica: { parada: montarPortaoSemGrade, folha: montarFolhaDaGradeDoPortao },
  jaulaDeChao: { parada: montarJaulaSemPorta, folha: montarPortaDaJaula },
}

export function passagemDesenhada(tipo: TipoMobilia): PassagemDesenhada | null {
  return Object.hasOwn(PASSAGENS, tipo) ? (PASSAGENS[tipo] ?? null) : null
}
