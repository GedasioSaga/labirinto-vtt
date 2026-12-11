/**
 * A consulta à tabela das mecânicas à mão: a linha pelo id do cartão (a cópia do "Trazer" cai na do
 * original, B05), a linha da técnica montada, e as cópias de ficha registradas na batalha. Saiu de
 * `mecanicasAMao.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { CartaoDaFicha, Personagem } from '../../personagem'
import { linhaDoCartaoMontado } from '../mecanica/leitura'
import { normalizar } from '../formula'
import type { MecanicaAMao, ChaveDaMecanica } from './tipos'
import { MECANICAS_A_MAO, CHAVE_DA_RACA, CHAVE_DA_FICHA } from './tabela'

/**
 * B05 (docs/design/habilidades/ANALISE.md): a CÓPIA que o "Trazer de outra
 * ficha" faz de um cartão da tabela nasce com o id do original mais este
 * separador e um sufixo ("cart_<uuid>.copia-1a2b3c4d"), e a tabela vale nela pelo
 * id do original. O vínculo mora no próprio id, e não num campo à parte:
 * cerca de 100 leituras da batalha procuram a tabela só pelo id (o
 * `pedido.cartaoId`, o `selo.cartaoId`, as `chavesDoDono`), e o id já viaja
 * por todo lado (disco, fio do jogador, Lobby, Arena) sem nenhum leitor novo.
 */
export const SEPARADOR_DA_COPIA = '.copia-'

/** B05: o id do cartão de onde a cópia veio (`null` = não é cópia de cartão da tabela). */
export function origemDaCopia(cartaoId: string): string | null {
  const onde = cartaoId.indexOf(SEPARADOR_DA_COPIA)
  return onde > 0 ? cartaoId.slice(0, onde) : null
}

/** A linha da tabela pelo id do cartão; a cópia (B05) cai na do original. */
function linhaPeloId(cartaoId: string): MecanicaAMao | null {
  if (Object.hasOwn(MECANICAS_A_MAO, cartaoId)) return MECANICAS_A_MAO[cartaoId]
  const origem = origemDaCopia(cartaoId)
  return origem !== null && Object.hasOwn(MECANICAS_A_MAO, origem) ? MECANICAS_A_MAO[origem] : null
}

/** B05: o cartão tem linha na tabela (por ele ou pelo original): a cópia dele precisa levar o vínculo. */
export function temLinhaNaTabela(cartaoId: string): boolean {
  return linhaPeloId(cartaoId) !== null
}

/** O nome da linha sem o dono entre parênteses ("Corta Cenoura (Jimboy)" → "corta cenoura"), para comparar com o nome do cartão. */
const nomeSemDono = (nome: string): string => normalizar(nome.replace(/\s*\([^)]*\)\s*$/u, '')).trim()

/**
 * B05 (seção 10 do docs/design/habilidades/SISTEMA.md): a técnica de texto com
 * o nome de uma técnica da tabela e sem a linha dela: a cópia que o "Trazer"
 * fez antes do conserto, que veio sem o vínculo e vale só pelo texto.
 */
export function perdeuARegraAoSerTrazida(cartao: Pick<CartaoDaFicha, 'id' | 'nome' | 'mecanica'>): boolean {
  if (cartao.mecanica !== undefined || temLinhaNaTabela(cartao.id)) return false
  const nome = normalizar(cartao.nome).trim()
  return nome !== '' && Object.values(MECANICAS_A_MAO).some((linha) => nomeSemDono(linha.nome) === nome)
}

/** A mecânica à mão do cartão; `null` = a técnica segue só pelo texto da ficha. */
export function mecanicaDoCartao(chave: ChaveDaMecanica): MecanicaAMao | null {
  if (typeof chave !== 'string') return linhaDoCartaoMontado(chave) ?? mecanicaDoCartao(chave.id)
  return linhaPeloId(chave)
}

/**
 * U5 (plano de 10/11): de qual ficha cada CÓPIA veio (id da cópia → id da
 * ficha de verdade). A Arena de Testes e o treino do site lutam com cópias de
 * id novo (`copiaDaFicha`, a mesa em memória do treino), e a linha presa à
 * ficha (`ficha:<id>`: a esquiva normal da Ryoko, a pergunta da arma do
 * Siegfried) era procurada pelo id da cópia: sumia. Quem cria a cópia registra
 * a origem (`registrarCopiaDaFicha`); `chavesDoDono` monta a chave com ela.
 * Com teto: quem esquecer de `esquecerCopiaDaFicha` não enche a memória (o
 * servidor do treino fica de pé por muito tempo).
 */
const origemDasCopias = new Map<string, string>()

/** U5: quantas cópias o registro guarda; passou, a mais antiga sai. Uma luta usa poucas dezenas. */
export const COPIAS_REGISTRADAS_MAX = 2_000

/**
 * U5: `copiaId` é cópia da ficha `origemId`: as mecânicas presas à ficha de
 * origem valem na cópia. Cópia de cópia aponta para a primeira origem. Chamar
 * de novo com a mesma cópia troca a origem. Quem cria a cópia chama (a Arena:
 * `arenaStore`; o treino do site: a mesa em memória).
 */
export function registrarCopiaDaFicha(copiaId: string, origemId: string): void {
  const origem = origemDaFicha(origemId)
  if (origem === copiaId) return
  origemDasCopias.delete(copiaId)
  origemDasCopias.set(copiaId, origem)
  // O Map guarda a ordem de entrada: a primeira chave é a mais antiga.
  for (const antiga of origemDasCopias.keys()) {
    if (origemDasCopias.size <= COPIAS_REGISTRADAS_MAX) break
    origemDasCopias.delete(antiga)
  }
}

/** U5: a cópia saiu (a luta acabou): a chave dela volta a ser a do próprio id. */
export function esquecerCopiaDaFicha(copiaId: string): void {
  origemDasCopias.delete(copiaId)
}

/** U5: o id da ficha de verdade de `personagemId`: a origem registrada da cópia, ou o próprio id (a ficha não é cópia). */
export function origemDaFicha(personagemId: string): string {
  return origemDasCopias.get(personagemId) ?? personagemId
}

/**
 * F2 (fatia E): as chaves da tabela que valem para o dono: os ids dos cartões
 * da ficha (todas as abas), a da raça (`raca:ogro`, sem acento nem caixa) e a
 * da ficha (`ficha:<id>`). Quem lê "os cartões do dono" (as perguntas de todo
 * golpe, o Atacar melhorado) passa por aqui. U5: a chave da ficha usa o id da
 * ficha de ORIGEM (`origemDaFicha`), para valer nas cópias da Arena e do treino.
 *
 * Rework das habilidades (PLANO.md D4): os cartões vão como CARTÃO, não como id: o montado (com
 * `mecanica`) dá a linha das peças (`mecanicaDoCartao`), o de texto cai na tabela pelo id como antes.
 * As chaves da raça e da ficha seguem texto. O id de cada uma: `idDaChave`.
 */
export function chavesDoDono(personagem: Pick<Personagem, 'id' | 'abas' | 'escolhas'>): ChaveDaMecanica[] {
  const cartoes: ChaveDaMecanica[] = Object.values(personagem.abas).flat()
  const raca = normalizar(personagem.escolhas.raca ?? '').trim()
  return [...cartoes, ...(raca.length === 0 ? [] : [`${CHAVE_DA_RACA}${raca}`]), `${CHAVE_DA_FICHA}${origemDaFicha(personagem.id)}`]
}

/** D4: o id da chave (o do cartão, ou a chave de texto da raça e da ficha como veio). */
export function idDaChave(chave: ChaveDaMecanica): string {
  return typeof chave === 'string' ? chave : chave.id
}

/**
 * D4: os cartões ligados agora (`cartoesAtivos`, as formas) como CARTÃO (o montado dá a linha das
 * peças). O id que não acha cartão na ficha segue como id (a tabela por id, como antes).
 */
export function cartoesLigados(personagem: Pick<Personagem, 'abas' | 'cartoesAtivos'>): ChaveDaMecanica[] {
  const porId = cartoesPeloId(personagem.abas)
  return personagem.cartoesAtivos.map((id) => porId.get(id) ?? id)
}

/**
 * B1 do balanceador (otimização, sem mudar regra): o índice id → cartão das abas, montado uma vez por objeto `abas`
 * (a luta do treino o pedia a cada passo para cada ficha). Invariante: as abas mudam por cópia, nunca no lugar.
 */
const CARTOES_PELO_ID = new WeakMap<Personagem['abas'], ReadonlyMap<string, CartaoDaFicha>>()

function cartoesPeloId(abas: Personagem['abas']): ReadonlyMap<string, CartaoDaFicha> {
  const guardado = CARTOES_PELO_ID.get(abas)
  if (guardado !== undefined) return guardado
  const porId = new Map(Object.values(abas).flatMap((lista) => lista.map((cartao): [string, CartaoDaFicha] => [cartao.id, cartao])))
  CARTOES_PELO_ID.set(abas, porId)
  return porId
}
