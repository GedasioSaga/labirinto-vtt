import { empacotar, fbm, misturar, passoSuave, rgb } from '../ruido'
import { pontoDaGrade } from '../ceu/grade'
import { CASAS, formaDoChao, naVolta } from './_chaosDeMaquina'

/**
 * GRADE SOBRE A NUVEM (30/12/2026, bases no céu): o piso de barras da passarela com a nuvem passando lá embaixo. Aqui ela é um chão como os
 * outros, com a nuvem pintada; na peça de Chão que flutua, `pixi/ceu/plataformasNoAr.ts` pinta só as barras, e a nuvem é a do fundo da cena.
 */

const NUVEM = rgb('#7d8fa3')
const FUNDA = rgb('#5f738a')

function comNuvem(u: number, v: number, remendos: boolean): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const nuvem = misturar(FUNDA, NUVEM, passoSuave(-0.35, 0.45, fbm(uu, vv, 3, 4, 5341)))
  const grade = pontoDaGrade(uu * CASAS, vv * CASAS, remendos)
  return empacotar(grade === null ? nuvem : misturar(nuvem, grade.cor, grade.alfa))
}

const forma = formaDoChao('grade-sobre-a-nuvem', 'Grade sobre a nuvem')
export const textura = forma('grade-sobre-a-nuvem', 'Aberta', (u, v) => comNuvem(u, v, false))
export const comRemendos = forma('grade-sobre-a-nuvem-remendada', 'Com remendos', (u, v) => comNuvem(u, v, true))
