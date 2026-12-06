import { normalizar } from '../../../../lib/batalha/formula'
import { ABA_DAS_TECNICAS } from '../../../../lib/batalha/leituraDaFicha'
import { mesmaReferencia } from '../../../../lib/batalha/requisitos/contexto'
import type { ObjetoJson, Referencia, ValorJson } from '../../../../lib/batalha/requisitos/modelo'
import { grupoDaForma } from '../../../../lib/batalha/transformacao'
import { ABA_DAS_TRANSFORMACOES } from '../../../../lib/livros/catalogo'
import type { CartaoDaFicha, Personagem } from '../../../../lib/personagem'
import { contadorComOGasto, ehObjetoJson, gastoDoContador, idNovo, referenciaJson, type GastoDoContador } from '../../blocos/requisitosNaTela'
import { blocoCru, comUsar, todosCru } from '../requisitosDoCartao'

/**
 * AS LIGAÇÕES QUE A PEÇA MOSTRA E MUDA NOUTRO CARTÃO (rework do editor de habilidades, E4; PLANO.md D8:
 * "um lugar só: o requisito; a peça mostra e leva até ele"). A Transformação lista as técnicas da forma,
 * que são as que pedem "Numa forma <esta>" (B3) nos Requisitos delas; o Acumulador lista as técnicas que
 * ele libera ao chegar a N, que são as que pedem "<acumulador> N ou mais" (A4, sem gastar). Ligar ou
 * desligar grava o requisito no cartão da técnica, nunca na peça.
 *
 * Só olha a raiz "Todos estes" do `usar` (a ligação que a peça grava). Um B3 ou A4 dentro de "Um
 * destes", com "não ter" ou com "e gasta" é outra regra, montada à mão nos Requisitos: a peça não
 * mostra nem mexe. Transformações (M2): as duas exceções que a peça da forma grava ela mesma, o "Um destes" formado SÓ
 * por B3 sem "não" (a cópia única do grupo) e o B3 da própria forma com "não" (a forma tranca a técnica enquanto dura).
 *
 * Puro: devolve o cartão novo; quem grava é o editor (`ArredoresDaPeca.aoMudarOutroCartao`).
 */

/** As técnicas da ficha (aba Habilidades, com os subcartões das formas), menos o cartão `menos`. */
export function tecnicasDaFicha(personagem: Pick<Personagem, 'abas'>, menos?: string): CartaoDaFicha[] {
  const achadas: CartaoDaFicha[] = []
  const juntar = (cartao: CartaoDaFicha): void => {
    if (cartao.id !== menos && cartao.nome.trim() !== '' && cartao.acumulador === undefined) achadas.push(cartao)
    cartao.subcartoes.forEach(juntar)
  }
  for (const cartao of personagem.abas[ABA_DAS_TECNICAS] ?? []) juntar(cartao)
  return achadas
}

/** A referência de um cartão ({ id, nome }). */
export function referenciaDoCartao(cartao: Pick<CartaoDaFicha, 'id' | 'nome'>): Referencia {
  return { id: cartao.id, nome: cartao.nome.trim() }
}

function referenciaDoJson(valor: ValorJson | undefined): Referencia | null {
  if (!ehObjetoJson(valor) || typeof valor.nome !== 'string') return null
  return typeof valor.id === 'string' ? { id: valor.id, nome: valor.nome } : { nome: valor.nome }
}

/** A peça B3 "Numa forma <forma>" que a Transformação grava (sem "não ter"). */
function ehNaForma(peca: ValorJson, forma: Referencia): boolean {
  if (!ehObjetoJson(peca) || peca.tipo !== 'naForma' || peca.nao === true) return false
  const ref = referenciaDoJson(peca.forma)
  return ref !== null && mesmaReferencia(ref, forma)
}

/**
 * A peça A4 "<acumulador> N ou mais" que o Acumulador grava (sem "não ter"). Pedido de 28/11/2026: o marco
 * e o requisito da técnica são a MESMA regra, então o A4 que gasta ("e gasta N", "gasta tudo") também é dele.
 */
function ehNoNivel(peca: ValorJson, acumulador: Referencia): boolean {
  if (!ehObjetoJson(peca) || peca.tipo !== 'contador' || peca.nao === true) return false
  const ref = referenciaDoJson(peca.acumulador)
  return ref !== null && mesmaReferencia(ref, acumulador)
}

/**
 * O que a técnica gasta do acumulador ao usar (pedido de 28/11/2026): nada, o nível do marco, tudo ou (kit magnético)
 * de N até um teto, escolhido na hora. É o gasto do requisito A4 (`gastoDoContador`, um lugar só com a linha Requisitos).
 */
export type GastoNoMarco = GastoDoContador

/** Como a técnica liberada no marco gasta o acumulador ao usar; não liberada = 'nao'. */
export function gastoQuePede(cartao: CartaoDaFicha, acumulador: Referencia): GastoNoMarco {
  const peca = todosCru(blocoCru(cartao), 'usar').find((candidata) => ehNoNivel(candidata, acumulador))
  return ehObjetoJson(peca) ? gastoDoContador(peca) : 'nao'
}

/** O teto do "gasta de N até M" da técnica liberada (`ate`); `null` = não escolhe na hora. */
export function tetoQuePede(cartao: CartaoDaFicha, acumulador: Referencia): number | null {
  const peca = todosCru(blocoCru(cartao), 'usar').find((candidata) => ehNoNivel(candidata, acumulador))
  return ehObjetoJson(peca) && typeof peca.ate === 'number' ? peca.ate : null
}

/**
 * A técnica do marco com o gasto trocado ("Ao usar: gasta N / gasta tudo / gasta de N até M / não gasta"). `teto` = o M
 * de partida do "escolhe na hora" (o nível máximo do acumulador). Sem a liberação ou já assim = o MESMO cartão.
 */
export function comOGastoNoNivel(cartao: CartaoDaFicha, acumulador: Referencia, gasto: GastoNoMarco, teto = 1): CartaoDaFicha {
  const todos = todosCru(blocoCru(cartao), 'usar')
  const atual = todos.find((peca) => ehNoNivel(peca, acumulador))
  if (!ehObjetoJson(atual) || gastoQuePede(cartao, acumulador) === gasto) return cartao
  const peca = contadorComOGasto(atual, gasto, teto)
  return comUsar(cartao, todos.map((outra) => (outra === atual ? peca : outra)))
}

/**
 * A técnica pede a forma (B3) na raiz dos Requisitos. Transformações (M2, D5): ou num "Um destes" da cópia única do grupo
 * (só B3 sem "não"), que cita a forma.
 */
export function pedeAForma(cartao: CartaoDaFicha, forma: Referencia): boolean {
  return todosCru(blocoCru(cartao), 'usar').some((peca) => ehNaForma(peca, forma) || umDestesComAForma(peca, forma))
}

/** O nível que a técnica pede do acumulador (A4), ou `null` (não pede). */
export function nivelQuePede(cartao: CartaoDaFicha, acumulador: Referencia): number | null {
  const peca = todosCru(blocoCru(cartao), 'usar').find((candidata) => ehNoNivel(candidata, acumulador))
  return ehObjetoJson(peca) && typeof peca.nivel === 'number' ? peca.nivel : null
}

/**
 * A técnica com o B3 "Numa forma <forma>" (liga) ou sem ele (desliga). Já como pedido = o MESMO cartão. M2 (D5): desligar
 * a técnica de cópia única tira também o "Um destes" do grupo que cita a forma (ela sai do grupo inteiro).
 */
export function comATecnicaNaForma(cartao: CartaoDaFicha, forma: Referencia, liga: boolean): CartaoDaFicha {
  const todos = todosCru(blocoCru(cartao), 'usar')
  if (liga === pedeAForma(cartao, forma)) return cartao
  return comUsar(cartao, liga ? [...todos, b3(forma)] : todos.filter((outra) => !ehNaForma(outra, forma) && !umDestesComAForma(outra, forma)))
}

/** A técnica liberada no nível `nivel` do acumulador (A4; o gasto que já tinha fica), ou sem a liberação (`null`). */
export function comATecnicaNoNivel(cartao: CartaoDaFicha, acumulador: Referencia, nivel: number | null): CartaoDaFicha {
  const todos = todosCru(blocoCru(cartao), 'usar')
  const sem = todos.filter((peca) => !ehNoNivel(peca, acumulador))
  if (nivel === null) return sem.length === todos.length ? cartao : comUsar(cartao, sem)
  const atual = todos.find((peca) => ehNoNivel(peca, acumulador))
  if (ehObjetoJson(atual) && atual.nivel === nivel) return cartao
  const peca: ObjetoJson = ehObjetoJson(atual) ? { ...atual, nivel } : { id: idNovo(), tipo: 'contador', acumulador: referenciaJson(acumulador), nivel }
  // A liberação fica onde estava (ou no fim): a ordem dos outros requisitos não muda.
  return comUsar(cartao, ehObjetoJson(atual) ? todos.map((outra) => (outra === atual ? peca : outra)) : [...todos, peca])
}

/**
 * Kit magnético (PLANO.md E2): a técnica liberada no marco com "gasta de N até `ate`, escolhe na hora" (o requisito A4
 * `ate`, com `gasta` e sem `tudo`); `null` = volta a gastar o nível. Sem a liberação = o MESMO cartão. O mesmo lugar do
 * `comOGastoNoNivel`: o gasto é do requisito, nunca da peça.
 */
export function comOGastoAte(cartao: CartaoDaFicha, acumulador: Referencia, ate: number | null): CartaoDaFicha {
  const todos = todosCru(blocoCru(cartao), 'usar')
  const atual = todos.find((peca) => ehNoNivel(peca, acumulador))
  if (!ehObjetoJson(atual)) return cartao
  const peca = ate === null ? contadorComOGasto(atual, 'nivel', 1) : contadorComOGasto(atual, 'ate', ate)
  return comUsar(cartao, todos.map((outra) => (outra === atual ? peca : outra)))
}

// ─── Transformações, etapa M2 (docs/design/transformacoes/PLANO.md, D5 e a forma que tranca) ──────────────────────────

/** O B3 "Numa forma <forma>" novo (com "não" = fora da forma). */
function b3(forma: Referencia, nao = false): ObjetoJson {
  return nao ? { id: idNovo(), tipo: 'naForma', nao: true, forma: referenciaJson(forma) } : { id: idNovo(), tipo: 'naForma', forma: referenciaJson(forma) }
}

/**
 * M2 (D5): as formas do "Um destes" que a peça grava na técnica de cópia única: SÓ B3 "Numa forma <Parte>" sem "não", dois ou
 * mais. Qualquer outra coisa dentro (outro tipo, "não", B3 sem forma) = regra montada à mão nos Requisitos: `null`, a peça
 * não mostra nem mexe (risco 3 do PLANO).
 */
function formasDoUmDestes(peca: ValorJson): Referencia[] | null {
  if (!ehObjetoJson(peca) || !Array.isArray(peca.umDestes) || peca.umDestes.length < 2) return null
  const formas: Referencia[] = []
  for (const opcao of peca.umDestes) {
    if (!ehObjetoJson(opcao) || opcao.tipo !== 'naForma' || opcao.nao === true) return null
    const ref = referenciaDoJson(opcao.forma)
    if (ref === null) return null
    formas.push(ref)
  }
  return formas
}

/** O "Um destes" da cópia única cita a forma. */
function umDestesComAForma(peca: ValorJson, forma: Referencia): boolean {
  return formasDoUmDestes(peca)?.some((dela) => mesmaReferencia(dela, forma)) === true
}

/**
 * M2 (D5): as Partes do grupo `grupo` na ordem da aba Transformações (a ordem em que a forma desce), com a forma `forma` no
 * lugar dela (ou no fim, se ainda não está gravada): é ela quem está sendo editada, com o grupo de agora. Sem grupo = nenhuma.
 */
export function partesDoGrupo(personagem: Pick<Personagem, 'abas'>, forma: Referencia, grupo: string): Referencia[] {
  const chave = normalizar(grupo.trim())
  if (chave === '') return []
  const partes: Referencia[] = []
  let comEla = false
  for (const cartao of personagem.abas[ABA_DAS_TRANSFORMACOES] ?? []) {
    if (cartao.id === forma.id) {
      partes.push(forma)
      comEla = true
      continue
    }
    const dela = grupoDaForma(cartao)
    if (dela !== null && normalizar(dela.trim()) === chave && cartao.nome.trim() !== '') partes.push(referenciaDoCartao(cartao))
  }
  return comEla ? partes : [...partes, forma]
}

/** M2 (D5): a técnica vale em TODAS as Partes `partes` (o "Um destes" da cópia única cita cada uma). */
export function valeNoGrupo(cartao: CartaoDaFicha, partes: readonly Referencia[]): boolean {
  if (partes.length < 2) return false
  return todosCru(blocoCru(cartao), 'usar').some((peca) => {
    const formas = formasDoUmDestes(peca)
    return formas !== null && partes.every((parte) => formas.some((dela) => mesmaReferencia(dela, parte)))
  })
}

/**
 * M2 (D5): a técnica de cópia única em todas as Partes do grupo (liga: os B3 das Partes e o "Um destes" velho saem, entra um
 * "Um destes" com o B3 de cada Parte, na ordem do grupo) ou só na forma `forma` de novo (desliga). Já como pedido = o MESMO cartão.
 */
export function comATecnicaNoGrupo(cartao: CartaoDaFicha, forma: Referencia, partes: readonly Referencia[], liga: boolean): CartaoDaFicha {
  if (liga === valeNoGrupo(cartao, partes)) return cartao
  const todos = todosCru(blocoCru(cartao), 'usar')
  const doGrupo = (peca: ValorJson): boolean => partes.some((parte) => ehNaForma(peca, parte) || umDestesComAForma(peca, parte))
  const sem = todos.filter((peca) => !doGrupo(peca))
  const novo: ObjetoJson = liga ? { id: idNovo(), umDestes: partes.map((parte) => b3(parte)) } : b3(forma)
  return comUsar(cartao, [...sem, novo])
}

/**
 * M2b (pendência 6 do PLANO): a ficha com a forma `forma` (já gravada) somada ao "Um destes" das técnicas que valiam em
 * TODAS as outras Partes do grupo dela (duas ou mais): a Parte nova entra sem o dono lembrar de marcar a caixa de novo.
 * Técnica que valia só em parte do grupo, ou regra montada à mão nos Requisitos, fica como está. Nada muda = a MESMA ficha.
 */
export function comOsGruposEmDia(personagem: Personagem, forma: CartaoDaFicha): Personagem {
  const grupo = grupoDaForma(forma)
  if (grupo === null) return personagem
  const ela = referenciaDoCartao(forma)
  const partes = partesDoGrupo(personagem, ela, grupo)
  const outras = partes.filter((parte) => !mesmaReferencia(parte, ela))
  if (outras.length < 2) return personagem
  const refeita = (cartao: CartaoDaFicha): CartaoDaFicha => {
    const subcartoes = cartao.subcartoes.map(refeita)
    const comSubs = subcartoes.every((sub, i) => sub === cartao.subcartoes[i]) ? cartao : { ...cartao, subcartoes }
    if (comSubs.acumulador !== undefined || !valeNoGrupo(comSubs, outras) || valeNoGrupo(comSubs, partes)) return comSubs
    return comATecnicaNoGrupo(comSubs, ela, partes, true)
  }
  const tecnicas = personagem.abas[ABA_DAS_TECNICAS] ?? []
  const novas = tecnicas.map(refeita)
  return novas.every((cartao, i) => cartao === tecnicas[i]) ? personagem : { ...personagem, abas: { ...personagem.abas, [ABA_DAS_TECNICAS]: novas } }
}

/** A peça B3 "Numa forma <forma>" com "não" (a forma tranca a técnica enquanto dura). */
function ehForaDaForma(peca: ValorJson, forma: Referencia): boolean {
  if (!ehObjetoJson(peca) || peca.tipo !== 'naForma' || peca.nao !== true) return false
  const ref = referenciaDoJson(peca.forma)
  return ref !== null && mesmaReferencia(ref, forma)
}

/** M2: a forma `forma` tranca a técnica enquanto dura (o B3 com "não" na raiz dos Requisitos dela). */
export function trancaAForma(cartao: CartaoDaFicha, forma: Referencia): boolean {
  return todosCru(blocoCru(cartao), 'usar').some((peca) => ehForaDaForma(peca, forma))
}

/** M2: a técnica trancada pela forma (liga: grava o B3 "Numa forma <forma>" com "não") ou destrancada. Já como pedido = o MESMO cartão. */
export function comATecnicaTrancada(cartao: CartaoDaFicha, forma: Referencia, liga: boolean): CartaoDaFicha {
  if (liga === trancaAForma(cartao, forma)) return cartao
  const todos = todosCru(blocoCru(cartao), 'usar')
  return comUsar(cartao, liga ? [...todos, b3(forma, true)] : todos.filter((peca) => !ehForaDaForma(peca, forma)))
}
