/**
 * O MATO DE CADA BEIRA (pedido de 24/12/2026: os ajustes moram na ficha da água e da trilha). A chave da cena liga e desliga
 * tudo; com ela ligada, cada água e cada trilha segue o da cena ou o que o mestre escolheu para ela. Pura.
 */
import type { Agua, MapData } from '../../types/map'
import type { BordasDoMapa, MatoDaBeira } from '../../types/mapa/bordas'

export const O_QUE_NASCE = ['capim', 'pedras', 'folhas'] as const
export type OQueNasce = (typeof O_QUE_NASCE)[number]

/** O mato da beira com esta escolha; `null` = desligado na cena inteira. */
export function matoQueVale(bordas: BordasDoMapa | undefined, escolha: MatoDaBeira | undefined): MatoDaBeira | null {
  const daCena = bordas?.beira
  return daCena?.ligado === true ? (escolha ?? daCena) : null
}

/** O que se grava: o que é igual ao da cena não é escolha, e o arquivo continua como antes. */
export function escolhaParaGravar(bordas: BordasDoMapa | undefined, mato: MatoDaBeira): MatoDaBeira | undefined {
  const daCena = bordas?.beira
  if (daCena === undefined || mato.semente !== undefined) return mato
  const igual = mato.ligado === daCena.ligado && mato.valor === daCena.valor && O_QUE_NASCE.every((o) => mato[o] === daCena[o])
  return igual ? undefined : mato
}

/** A parte sem a chave é ligada: só `false` fica gravado. */
export function comOQueNasce(mato: MatoDaBeira, qual: OQueNasce, nasce: boolean): MatoDaBeira {
  const { [qual]: _antes, ...resto } = mato
  return nasce ? resto : { ...resto, [qual]: false }
}

/**
 * O mato da próxima água da ferramenta: o que o mestre escolheu nela ou o da cena. A de esgoto nasce sem: canal e tanque são
 * obra, e o mato em volta deles foi a queixa que abriu este pedido. As que já estão no mapa ficam como estão.
 */
export function matoDaAguaNova(bordas: BordasDoMapa | undefined, escolha: MatoDaBeira | undefined, corPronta: string | null): MatoDaBeira | null {
  const vale = matoQueVale(bordas, escolha)
  return vale !== null && escolha === undefined && corPronta === 'esgoto' ? { ...vale, ligado: false } : vale
}

/** Por que esta água não tem mato, com a chave da cena ligada; `null` = pode ter. */
export function motivoSemMato(agua: Pick<Agua, 'beira' | 'enchente'>): string | null {
  if (agua.beira === 'pedra') return 'A margem de pedra não tem mato. Troque a Margem para Natural.'
  return agua.enchente === undefined ? null : 'A água que enche a sala não tem mato na beira.'
}

/** Alguma água ou trilha do mapa escolheu o próprio mato? */
export function temMatoProprio({ bordas, aguas, floor, drawings }: Pick<MapData, 'bordas' | 'aguas' | 'floor' | 'drawings'>): boolean {
  if (bordas?.pintada !== undefined || (aguas ?? []).some((a) => a.mato !== undefined)) return true
  return floor.some((p) => p.mato !== undefined) || drawings.some((d) => d.kind === 'path' && d.mato !== undefined)
}
