/**
 * OS CORTES DO DANO (B33, 28/12/2026): quanto de um golpe chega no alvo, numa conta só. A mira dizia o golpe cheio em quem tinha
 * corte em % ou em número, e a conta existia três vezes (o golpe, o robô e o boneco do editor). A ordem é a do golpe:
 *  1. a marca que o golpe aproveita (multiplica);
 *  2. a guarda: a parte que vai para quem a pôs, para baixo; o resto fica no alvo;
 *  3. o que anula o dano (tudo, ou uma parte);
 *  4. as %, uma depois da outra: as do alvo e depois as de quem bate (o arredondamento é um só, no fim delas);
 *  5. os números ("recebe +10", "causa −5"), dos dois.
 *
 * O golpe resolve a marca e a guarda antes de chegar aqui (elas mexem nos selos e na ficha de quem guarda): só a mira as manda.
 *
 * `CortesDoDano` é só dado: a Mesa da batalha o manda à janela dela, que refaz a conta quando o mestre mexe no dano.
 * Puro: sem React, Pixi, Tauri, rede nem store.
 */

import { danoDepoisDoCorte, type CorteDoAnula } from '../../lib/batalha/anulaODano'
import { parteDaGuarda } from '../../lib/batalha/guarda'
import { danoComAMarca } from '../../lib/batalha/reacao'
import { acrescimosDoDanoCausado, acrescimosDosSelos, danoComAsReducoes, danoComOsAcrescimos, reducoesDoDanoCausado, reducoesDosSelos, type AcrescimoDoDano, type ReducaoDoDano, type SeloQueMexeNoDano } from '../../lib/batalha/reducaoDoDano'
import type { TipoDoGolpe } from '../../lib/condicoes/modelo'

/** Tudo o que mexe no dano deste golpe neste alvo, na ordem da conta. */
export interface CortesDoDano {
  /** A marca que este golpe aproveita. Ausente = nenhuma. */
  marca?: { nome: string; vezes: number }
  /** A parte do dano que vai para quem pôs a guarda. Ausente = ninguém guarda. */
  guarda?: { nome: string; porcento: number }
  /** Quem anulou e quanto; sem o `corte`, tudo. Ausente = ninguém. */
  anula?: { nome: string; corte?: CorteDoAnula }
  /** As % do alvo e depois as de quem bate (o aumento é a redução negativa). */
  reducoes: readonly ReducaoDoDano[]
  acrescimos: readonly AcrescimoDoDano[]
}

/** O que os selos dos dois fazem num golpe destes tipos. As % vêm separadas: o "toma 0" só olha as do alvo. */
export function cortesDosSelos({ selos, alvoTokenId, atacanteTokenId, tipos }: { selos: readonly SeloQueMexeNoDano[] | undefined; alvoTokenId: string; atacanteTokenId: string; tipos: readonly TipoDoGolpe[] | undefined }): { doAlvo: ReducaoDoDano[]; deQuemBate: ReducaoDoDano[]; acrescimos: AcrescimoDoDano[] } {
  return {
    doAlvo: reducoesDosSelos(selos, alvoTokenId, tipos),
    deQuemBate: reducoesDoDanoCausado(selos, atacanteTokenId),
    acrescimos: [...acrescimosDosSelos(selos, alvoTokenId, tipos), ...acrescimosDoDanoCausado(selos, atacanteTokenId)],
  }
}

/** O dano que chega. O golpe sem dano, ou anulado inteiro, para ali: os números não o ressuscitam. */
export function danoPelosCortes(dano: number, { marca, guarda, anula, reducoes, acrescimos }: CortesDoDano): number {
  const daMarca = marca === undefined ? dano : danoComAMarca(dano, marca.vezes)
  const noAlvo = guarda === undefined ? daMarca : daMarca - parteDaGuarda(daMarca, guarda.porcento)
  const sobra = anula === undefined ? noAlvo : danoDepoisDoCorte(noAlvo, anula.corte)
  return sobra <= 0 ? 0 : danoComOsAcrescimos(danoComAsReducoes(sobra, reducoes), acrescimos)
}
