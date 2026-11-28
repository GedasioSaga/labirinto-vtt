import type { CartaoDaFicha } from '../personagem'
import type { BonusDaBatalha, ParteDoBonus } from './combate'
import { etiquetasDoGolpe } from './etiquetas'
import { categoriaAtira, type ArmaDaFicha, type BalaDaArma } from './leituraDaFicha'
import { corpoACorpoDe } from './mecanicasAMao'
import { golpeVale, type FatosDoGolpe } from './valeEm'

export { golpeVale, type FatosDoGolpe } from './valeEm'

/**
 * O "VALE EM" DO DANO (pedido do dono de 28/11/2026, "como eu sei quais técnicas aumentam o dano?"): uma
 * parte do dano do bônus da batalha pode valer só em alguns golpes (`ParteDoBonus.soEm`, posta pelo
 * acumulador). Uma coisa, um lugar: a tela (a mira) e o host tiram, por esta função, as partes que não
 * valem no golpe de agora, então a linha do dano mostra "+15 (Carga Magnética 2)" só onde ela soma.
 * Decisão do Claude: "só físicos" = o golpe que não sai de arma que atira (o contrário do "só tiros").
 *
 * Kit magnético (docs/design/kit-magnetico/PLANO.md D4): o golpe virou os `FatosDoGolpe` (mais o corpo a
 * corpo e as etiquetas), montados aqui uma vez por golpe, e o "Vale em" virou o filtro de golpe de todos
 * (`golpeVale`, valeEm.ts).
 *
 * Puro: sem store, sem rede.
 */

/** O nome de antes dos fatos do golpe (o bônus da batalha por golpe). */
export type GolpeDoBonus = FatosDoGolpe

/**
 * A arma lida (`ArmaDaFicha`, que estende o cartão com a `categoria` lida); o menu das técnicas a recebe como
 * `CartaoDaFicha`. Guarda pela chave `categoria`, que só a leitura da arma põe: o cartão cru não atira.
 */
function ehArmaLida(arma: CartaoDaFicha): arma is ArmaDaFicha {
  return 'categoria' in arma
}

/** F2 (fatia E, Força Aumentada do Ogro): o Atacar é corpo a corpo sem arma ou com arma que não atira nem é de arremesso. */
export function atacarCorpoACorpo(arma: ArmaDaFicha | null): boolean {
  return arma === null || (!categoriaAtira(arma.categoria) && arma.categoria !== 'arremesso')
}

/**
 * Os fatos do golpe da técnica (ou do Atacar, sem técnica) com a arma e a bala da vez. Corpo a corpo: o
 * Atacar por `atacarCorpoACorpo`; a técnica pela tabela (a caixa "Golpe corpo a corpo" da montada e as
 * técnicas à mão). Etiquetas: as da arma (ou do arremesso) e as da bala.
 */
export function golpeDoBonus(tecnica: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'> | null, arma: CartaoDaFicha | null, bala?: BalaDaArma | null): FatosDoGolpe {
  const lida = arma !== null && ehArmaLida(arma) ? arma : null
  return {
    tecnica: tecnica === null ? null : { id: tecnica.id, nome: tecnica.nome },
    tiro: lida !== null && categoriaAtira(lida.categoria),
    // O cartão cru (sem a categoria lida) não atira: o Atacar com ele é corpo a corpo, como sem arma.
    corpoACorpo: tecnica === null ? lida === null || atacarCorpoACorpo(lida) : corpoACorpoDe(tecnica) !== null,
    etiquetas: etiquetasDoGolpe({ arma: lida, bala: bala ?? null }),
  }
}

/** A parte vale neste golpe: sem `soEm`, sempre (o filtro de golpe, `golpeVale`). */
export function parteValeNoGolpe(parte: ParteDoBonus, golpe: FatosDoGolpe): boolean {
  return golpeVale(parte.soEm, golpe)
}

/** O bônus para UM golpe: as partes com `soEm` que não valem nele saem. Nenhuma saiu = o MESMO bônus. */
export function bonusParaOGolpe(bonus: BonusDaBatalha | undefined, golpe: FatosDoGolpe): BonusDaBatalha | undefined {
  if (bonus === undefined) return undefined
  let mudou = false
  const filtrado: Record<string, readonly ParteDoBonus[]> = {}
  for (const [alvo, partes] of Object.entries(bonus)) {
    const ficam = partes.filter((parte) => parteValeNoGolpe(parte, golpe))
    if (ficam.length !== partes.length) mudou = true
    if (ficam.length > 0) filtrado[alvo] = ficam
  }
  return mudou ? filtrado : bonus
}
