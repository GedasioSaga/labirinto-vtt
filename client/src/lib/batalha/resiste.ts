import type { Personagem } from '../personagem'
import type { TrechoDaFicha, VantagemDoDado } from './combate'
import type { ContraDaDisputa, QuemRola } from './disputa'
import type { CategoriaDoTeste } from './mecanica/pecas'
import type { MecanicaAMao, ResisteAMao } from './mecanicasAMao'
import type { QuemUsaNoContexto } from './requisitos/contexto'
import { enquantoVale } from './requisitos/soSe'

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
 * vantagem; `dono` = o retrato de agora de quem testa (o "Enquanto", com o acumulador de antes como estado "contador",
 * L4 SOS 1). `null` = nenhuma vale.
 */
export function resistenciaPelasPecas(resistes: readonly ResisteAMao[], categoria: CategoriaDoTeste | undefined, dono: QuemUsaNoContexto | null): ResistenciaNoTeste | null {
  if (categoria === undefined) return null
  let comVantagem: ResistenciaNoTeste | null = null
  for (const resiste of resistes) {
    if (!resiste.contra.includes(categoria)) continue
    if (!enquantoVale(resiste.enquanto, dono)) continue
    if (resiste.como === 'imune') return { como: 'imune', nome: resiste.nome }
    comVantagem ??= { como: 'vantagem', nome: resiste.nome }
  }
  return comVantagem
}

/** O "testa sempre" da Resiste que vale na `categoria` (até o deslocamento sem teste pede um); `null` = nenhum. */
export function testeSemprePelasPecas(resistes: readonly ResisteAMao[], categoria: CategoriaDoTeste, dono: QuemUsaNoContexto | null): { atributoId: string; cd: number; nome: string } | null {
  for (const resiste of resistes) {
    if (resiste.testaSempre === undefined || !resiste.contra.includes(categoria)) continue
    if (!enquantoVale(resiste.enquanto, dono)) continue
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

/** O mesmo, sem o nome da passiva. */
const RESISTENCIA_SEM_O_NOME: Readonly<Record<ResistenciaNoTeste['como'], string>> = { imune: 'imune: passou sem rolar', vantagem: 'resiste com vantagem' }

/** B34: o texto da Resiste com a versão de quem não lê a ficha de quem testou. Ficha de jogador, ou sem Resiste: nenhum trecho. */
export function trechosDaResistencia(resistencia: ResistenciaNoTeste | null, quemTesta: Pick<Personagem, 'id' | 'tipo'> | undefined): TrechoDaFicha[] {
  if (resistencia === null || quemTesta?.tipo !== 'npc') return []
  return [{ trecho: textoDaResistencia(resistencia), publico: RESISTENCIA_SEM_O_NOME[resistencia.como], de: quemTesta.id }]
}

/**
 * L4 (ACU 2, nº 9b): as categorias que o golpe testa no alvo (o teste da técnica, o do Mover e o do selo), para a mira
 * dizer "Âncora Magnética: vantagem" no alvo que tem a Resiste valendo. Nenhuma = o golpe não testa nada com categoria.
 */
export function categoriasQueOGolpeTesta(mecanica: Pick<MecanicaAMao, 'disputa' | 'mover' | 'selo' | 'selosAMais'>): CategoriaDoTeste[] {
  const achadas = [mecanica.disputa?.categoria, mecanica.mover?.teste?.contra, mecanica.selo?.pega?.contra, ...(mecanica.selosAMais ?? []).map((selo) => selo.pega?.contra)]
  return [...new Set(achadas.filter((categoria): categoria is CategoriaDoTeste => categoria !== undefined))]
}

/** L4 (ACU 2): a nota da mira no alvo: "Âncora Magnética: vantagem" ou "Âncora Magnética: imune". */
export function notaDaResistenciaNaMira(resistencia: ResistenciaNoTeste): string {
  return `${resistencia.nome}: ${resistencia.como === 'imune' ? 'imune' : 'vantagem'}`
}
