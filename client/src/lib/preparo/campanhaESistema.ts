import type { IndiceDasPastas } from '../pastasDeMapas'
import { nomeDaFonte } from '../fonteNoPreludio'
import { idNovo } from './enciclopedia'
import type { Campanha, IndiceDoPreparo } from './tipos'

/**
 * A CAMPANHA LIGADA A UM SISTEMA (E3, decisão do mestre de 16/11: "Na pasta de
 * mapas"). O sistema mora na pasta de mapas (`<appData>/pastas/<id>/rpg.json`,
 * `sistemaDeRpg`), que o Labirinto já lê; a campanha guarda o dela
 * (`Campanha.sistemaId`) só enquanto não tem pasta, ou enquanto a pasta
 * escolhida ainda não tem sistema. Uma fonte só: a pasta, quando tem, ganha.
 * Virar NPC e Pôr no mapa perguntam aqui qual é o sistema da campanha.
 *
 * O NOME DA CAMPANHA (28/12/2026) também é daqui: criar e renomear. Tudo se liga
 * pelo id, que nasce uma vez e nunca muda: os verbetes, o revelado, a pasta de
 * mapas e a cópia do Grimório continuam ligados com o nome novo.
 */

export const NOME_DA_CAMPANHA_MAX = 80
export const CAMPANHA_SEM_NOME = 'A campanha precisa de um nome.'
export const CAMPANHA_REPETIDA = 'Já existe uma campanha com esse nome.'

/** Numa linha só, sem espaço sobrando e no teto. */
export function nomeDaCampanhaLimpo(nome: string): string {
  return nomeDaFonte(nome.replace(/\s+/g, ' ')).slice(0, NOME_DA_CAMPANHA_MAX).trim()
}

const chaveDaCampanha = (nome: string): string => nomeDaCampanhaLimpo(nome).toLocaleLowerCase('pt-BR')

/** O motivo de este nome não servir; `null` = serve. Dois nomes que só diferem na caixa ou no espaço ninguém distingue numa lista. */
function problemaDoNome(nome: string, outras: readonly Campanha[]): string | null {
  if (nome === '') return CAMPANHA_SEM_NOME
  return outras.some((outra) => chaveDaCampanha(outra.nome) === chaveDaCampanha(nome)) ? CAMPANHA_REPETIDA : null
}

/** O índice com a campanha nova no fim, sem pasta nem sistema; ou o motivo de não criar. */
export function comCampanhaNova(indice: IndiceDoPreparo, id: string, nome: string): IndiceDoPreparo | string {
  const limpo = nomeDaCampanhaLimpo(nome)
  return problemaDoNome(limpo, indice.campanhas) ?? { ...indice, campanhas: [...indice.campanhas, { id, nome: limpo }] }
}

/** O índice com o nome novo na campanha, e nada mais mudado; ou o motivo. */
export function comCampanhaRenomeada(indice: IndiceDoPreparo, id: string, nome: string): IndiceDoPreparo | string {
  if (!indice.campanhas.some((campanha) => campanha.id === id)) return 'Essa campanha não está mais no Prelúdio.'
  const limpo = nomeDaCampanhaLimpo(nome)
  const problema = problemaDoNome(
    limpo,
    indice.campanhas.filter((campanha) => campanha.id !== id),
  )
  return problema ?? { ...indice, campanhas: indice.campanhas.map((campanha) => (campanha.id === id ? { ...campanha, nome: limpo } : campanha)) }
}

/**
 * O que a segunda campanha tira da primeira, para o mestre ler antes de criar; `null` = nada. Com uma só, todo mapa é dela
 * (`campanhaDaMesa`, em `preludioDaMesa.ts`). Com duas, quem diz é a pasta de mapas, e sem ela os cartões sumiam calados.
 */
export function avisoDaSegundaCampanha(campanhas: readonly Campanha[]): string | null {
  const [unica, ...outras] = campanhas
  if (unica === undefined || outras.length > 0) return null
  const nome = unica.nome || 'a campanha sem nome'
  return unica.pastaId === undefined
    ? `Com duas campanhas, é a pasta de mapas que diz de qual delas é o mapa aberto. Escolha também a pasta de ${nome}: sem ela, os cartões somem da tela dos jogadores.`
    : `Com duas campanhas, só os mapas da pasta de ${nome} continuam sendo dela: nos outros, os cartões somem da tela dos jogadores.`
}

export function idDeCampanhaNova(): string {
  return idNovo('camp')
}

/** De onde vem o sistema da campanha. */
export type OrigemDoSistema = 'pasta' | 'campanha'

export interface SistemaDaCampanha {
  /** Id na biblioteca de sistemas; `null` = falta escolher. */
  readonly sistemaId: string | null
  readonly de: OrigemDoSistema | null
}

/** `sistemaDaPasta`: o `sistemaDeRpg` do `rpg.json` da pasta (`undefined` = a pasta não tem, ou não foi lida). */
export function sistemaDaCampanha(campanha: Campanha, sistemaDaPasta: (pastaId: string) => string | undefined): SistemaDaCampanha {
  const daPasta = campanha.pastaId === undefined ? undefined : sistemaDaPasta(campanha.pastaId)
  if (daPasta !== undefined) return { sistemaId: daPasta, de: 'pasta' }
  if (campanha.sistemaId !== undefined) return { sistemaId: campanha.sistemaId, de: 'campanha' }
  return { sistemaId: null, de: null }
}

/**
 * A campanha com outra pasta de mapas (`null` = nenhuma). Pasta com sistema:
 * o da campanha sai (a pasta manda). Pasta sem sistema, ou nenhuma: o da
 * campanha fica, para não perder a escolha.
 */
export function campanhaComPasta(campanha: Campanha, pastaId: string | null, sistemaDaPasta: string | undefined): Campanha {
  const { pastaId: _pasta, sistemaId, ...resto } = campanha
  const comPasta: Campanha = pastaId === null ? resto : { ...resto, pastaId }
  return sistemaId === undefined || (pastaId !== null && sistemaDaPasta !== undefined) ? comPasta : { ...comPasta, sistemaId }
}

/** O sistema guardado na campanha (`null` = nenhum). */
export function campanhaComSistema(campanha: Campanha, sistemaId: string | null): Campanha {
  const { sistemaId: _antes, ...resto } = campanha
  return sistemaId === null ? resto : { ...resto, sistemaId }
}

/** Quantos mapas usam o sistema da pasta: os que estão nela e não preferem o próprio ("Configurar só neste mapa"). */
export function mapasQueUsamAPasta(indice: IndiceDasPastas, pastaId: string): number {
  return indice.mapas.filter((mapa) => mapa.pastaId === pastaId && mapa.proprio !== true).length
}

/** Quantos mapas estão na pasta (a linha "14 mapas" do cartão). */
export function mapasNaPasta(indice: IndiceDasPastas, pastaId: string): number {
  return indice.mapas.filter((mapa) => mapa.pastaId === pastaId).length
}
