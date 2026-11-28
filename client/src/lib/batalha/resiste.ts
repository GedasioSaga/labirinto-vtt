import type { VantagemDoDado } from './combate'
import type { ContraDaDisputa, QuemRola } from './disputa'
import type { CategoriaDoTeste } from './mecanica/pecas'
import type { ResisteAMao } from './mecanicasAMao'

/**
 * A RESISTÊNCIA NOS TESTES COM CATEGORIA (kit magnético, docs/design/kit-magnetico/PLANO.md D7, E3): um teste só
 * (`rolarDisputa`), e uma função que diz se quem testa tem vantagem ou passa sem rolar, pela peça Resiste das
 * passivas dele (a Âncora Magnética: vantagem contra deslocamento, desarme e derrubar enquanto Carga 1 ou mais).
 * Os três roladores (o teste do uso, o teste do selo e o teste do Mover) passam por aqui.
 *
 * Puro e leve (só tipos de fora): a leitura da ficha mora em `resisteNaFicha.ts`.
 */

/** O que a Resiste dá no teste: vantagem ou imune, e o nome da técnica (para o registro). */
export interface ResistenciaNoTeste {
  como: 'vantagem' | 'imune'
  nome: string
}

/**
 * A Resiste que vale no teste da `categoria`, entre as do dono (`resistes`, na ordem das chaves): a imune vence a de
 * vantagem; `nivelDe` = o nível de agora do acumulador do "enquanto". `null` = nenhuma vale.
 */
export function resistenciaPelasPecas(resistes: readonly ResisteAMao[], categoria: CategoriaDoTeste | undefined, nivelDe: (acumulador: { id?: string; nome: string }) => number): ResistenciaNoTeste | null {
  if (categoria === undefined) return null
  let comVantagem: ResistenciaNoTeste | null = null
  for (const resiste of resistes) {
    if (!resiste.contra.includes(categoria)) continue
    if (resiste.enquanto !== undefined && nivelDe(resiste.enquanto.acumulador) < resiste.enquanto.nivel) continue
    if (resiste.como === 'imune') return { como: 'imune', nome: resiste.nome }
    comVantagem ??= { como: 'vantagem', nome: resiste.nome }
  }
  return comVantagem
}

/** O "testa sempre" da Resiste que vale na `categoria` (até o deslocamento sem teste pede um); `null` = nenhum. */
export function testeSemprePelasPecas(resistes: readonly ResisteAMao[], categoria: CategoriaDoTeste, nivelDe: (acumulador: { id?: string; nome: string }) => number): { atributoId: string; cd: number; nome: string } | null {
  for (const resiste of resistes) {
    if (resiste.testaSempre === undefined || !resiste.contra.includes(categoria)) continue
    if (resiste.enquanto !== undefined && nivelDe(resiste.enquanto.acumulador) < resiste.enquanto.nivel) continue
    return { ...resiste.testaSempre, nome: resiste.nome }
  }
  return null
}

/** A vantagem do dado com a da Resiste: a vantagem com uma desvantagem se anulam (fica o dado normal). */
export function vantagemComAResistencia(atual: VantagemDoDado | undefined, resistencia: ResistenciaNoTeste | null): VantagemDoDado | undefined {
  if (resistencia === null || resistencia.como !== 'vantagem') return atual
  return atual === 'desvantagem' ? undefined : 'vantagem'
}

/** Quem rola com a vantagem da Resiste (sem vantagem nenhuma = sem a chave). */
function quemRolaComAResistencia(quem: QuemRola, resistencia: ResistenciaNoTeste | null): QuemRola {
  const vantagem = vantagemComAResistencia(quem.vantagem, resistencia)
  return vantagem === undefined ? { atributoId: quem.atributoId } : { atributoId: quem.atributoId, vantagem }
}

/**
 * A disputa com a Resiste de quem resiste: quando o alvo testa, o d20 dele; na disputa de quem usa contra o alvo, o d20
 * do outro lado. Sem Resiste de vantagem = a MESMA disputa.
 */
export function disputaComAResistencia<T extends { testa: 'quemUsa' | 'alvo'; rola: QuemRola; contra: ContraDaDisputa }>(disputa: T, resistencia: ResistenciaNoTeste | null): T {
  if (resistencia === null || resistencia.como !== 'vantagem') return disputa
  if (disputa.testa === 'alvo') return { ...disputa, rola: quemRolaComAResistencia(disputa.rola, resistencia) }
  return disputa.contra.tipo === 'rolagem' ? { ...disputa, contra: { tipo: 'rolagem', quem: quemRolaComAResistencia(disputa.contra.quem, resistencia) } } : disputa
}

/** "resiste com vantagem (Âncora Magnética)" ou "imune (Âncora Magnética): passou sem rolar". */
export function textoDaResistencia(resistencia: ResistenciaNoTeste): string {
  return resistencia.como === 'imune' ? `imune (${resistencia.nome}): passou sem rolar` : `resiste com vantagem (${resistencia.nome})`
}
