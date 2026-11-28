import { partesDoLivro } from '../../net/protocoloDoLivro'
import type { CarriedItem } from '../../types/map'
import { resumoDoLivro, type ResumoDoLivro } from '../livroDeRegras'
import { semOcultas } from '../habilidadeOculta'
import { readCarriedItems } from '../items'
import { semAsPecasDoEfeito } from '../leituraDoItem'
import { ehArmaEquipada } from '../mochila/armaNaMochila'
import type { Personagem } from '../personagem'
import { lerSistemaDeRpg, type SistemaDeRpg } from '../sistemaDeRpg'
import { alvoDoCaminho, CAMPOS_DO_MESTRE, ESQUEMA_DO_CAMINHO, type NomeDaRegra } from './caminho'
import { ehRegistro, proprio, type Json } from './json'
import { ACERVO_DA_VAGA } from './mochilaDoJogador'
import { podeEscreverNaFicha, podeVer } from './permissao'
import type { FichaGuardada, FichaNoEstado, Membro, MembroProjetado, OpGravada, Visibilidade } from './tipos'

/**
 * PROJEÇÃO (docs/planos/lobby-jogadores-2026-11-05.md §6.4): o que o jogador
 * recebe. Ele vê TUDO dos colegas, menos os campos do mestre (dono, combate,
 * soCenario, nomeDoJogador, notaDoMestre) e o bloco de NPC da ficha Dragon
 * Ball. Mochila e moedas ficam (≠ `paraOFio`, que é só da sala LAN); a
 * mochila, sem as peças do efeito do item (decisão C8: só a frase desce).
 *
 * O INIMIGO LIBERADO para o treino (§8.2, T8) tem projeção própria, mais
 * estreita: além dos campos do mestre, também sem moedas e documentos, e da
 * mochila só as ARMAS EQUIPADAS, com o pente (o resto do que o NPC carrega é
 * segredo do mestre; o Atacar só lê a vaga equipada, bug de 28/11/2026).
 *
 * A remoção é pelo VALOR, não só pelo caminho: a op que cria ou apaga a
 * ficha inteira leva o doc no `valor` ou no `antes`, e os dois saem
 * projetados. Lista própria (`CAMPOS_DO_MESTRE`), sem importar código de
 * `personagem.ts`, que roda também no Worker.
 */

/**
 * O que o inimigo liberado deixa para trás, além dos campos do mestre. Os
 * documentos (plano dos puzzles, D4) vão junto da mochila: o que o NPC leva é
 * segredo do mestre, e o treino não os usa. A mochila sai inteira e volta só
 * com as armas equipadas (`armasDoTreino`).
 */
const CAMPOS_FORA_DO_TREINO = ['mochila', 'moedas', 'documentos'] as const

/** As regras da tabela 4.7 que mexem na mochila, na bolsa e na lista de documentos: nunca saem de uma ficha do treino. */
const REGRAS_FORA_DO_TREINO: ReadonlySet<NomeDaRegra> = new Set<NomeDaRegra>(['vaga', 'quantidade', 'campoDoItem', 'moedas', 'documento'])

/**
 * A cópia de treino tem id próprio (`treino_<id do NPC>`): nunca encontra a
 * ficha da mesa com o mesmo id (o NPC que vira jogador sobe com o id dele), e
 * o app reconhece a cópia que volta pelo `desde` sem precisar da visibilidade.
 */
export const PREFIXO_DA_COPIA_DE_TREINO = 'treino_'

export function idDaCopiaDeTreino(npcId: string): string {
  return `${PREFIXO_DA_COPIA_DE_TREINO}${npcId}`
}

export function ehCopiaDeTreino(fichaId: string): boolean {
  return fichaId.startsWith(PREFIXO_DA_COPIA_DE_TREINO)
}

/** A ficha sem os campos do mestre e sem o NPC da Dragon Ball; mantém mochila e moedas. Nunca muda a recebida. */
export function projetarParaJogador(doc: Personagem): Personagem {
  // Fatia C7, por garantia: o app do mestre nunca sobe cartão oculto (o emissor o tira), mas se um chegar, não desce ao jogador.
  const copia: Personagem = { ...semOcultas(doc) }
  for (const campo of CAMPOS_DO_MESTRE) delete copia[campo]
  // EFEITO DO ITEM (Fase 7, decisão C8), por garantia: as peças nunca sobem (`lerFicha` recusa), mas se um doc as tiver, não descem.
  if (copia.mochila !== undefined) copia.mochila = copia.mochila.map(semAsPecasDoEfeito)
  if (copia.dbt !== undefined && copia.dbt.npc !== undefined) {
    // Sem a chave, como a ficha de jogador (nada de `npc: undefined`).
    const { npc: _doMestre, ...fichaPublica } = copia.dbt
    copia.dbt = fichaPublica
  }
  return copia
}

/**
 * A mochila que o inimigo do treino leva (bug de 28/11/2026): só as vagas de ARMA EQUIPADA, com o
 * pente delas (a munição carregada vai; a solta, as guardadas e a roupa ficam). Desde os itens refeitos
 * (E6a) o Atacar lê só a vaga equipada: sem ela o NPC lutava de Mão nua. O tipo vem da cópia da vaga
 * (`ACERVO_DA_VAGA`), como o leem o site e o Worker, que não têm o Acervo.
 */
function armasDoTreino(mochila: readonly CarriedItem[]): CarriedItem[] {
  return mochila.filter((vaga) => ehArmaEquipada(vaga, ACERVO_DA_VAGA))
}

/** O inimigo liberado como o jogador o recebe: a projeção do jogador, sem moedas, e a mochila só com as armas equipadas. Nunca muda a recebida. */
export function projetarParaTreino(doc: Personagem): Personagem {
  const copia = projetarParaJogador(doc)
  // Sem mochila é mochila vazia; sem arma equipada a ficha vai sem a chave, como antes.
  const armas = armasDoTreino(copia.mochila ?? [])
  for (const campo of CAMPOS_FORA_DO_TREINO) delete copia[campo]
  if (armas.length > 0) copia.mochila = armas
  return copia
}

type ObjetoJson = { [chave: string]: Json }

function ehObjetoJson(valor: Json | undefined): valor is ObjetoJson {
  return valor !== undefined && valor !== null && typeof valor === 'object' && !Array.isArray(valor)
}

const CHAVES_DO_MESTRE: ReadonlySet<string> = new Set(CAMPOS_DO_MESTRE)
const CHAVES_FORA_DO_TREINO: ReadonlySet<string> = new Set([...CAMPOS_DO_MESTRE, ...CAMPOS_FORA_DO_TREINO])

/** O mesmo que `projetarParaJogador` (ou `projetarParaTreino`), sobre o doc em JSON do `valor`/`antes` de uma op. */
function projetarDocEmJson(valor: Json | undefined, tiradas: ReadonlySet<string>): Json | undefined {
  if (!ehObjetoJson(valor)) return valor
  const publico: ObjetoJson = Object.fromEntries(Object.entries(mochilaSemAsPecas(valor)).filter(([chave]) => !tiradas.has(chave)))
  const dbt = publico.dbt
  if (ehObjetoJson(dbt) && Object.hasOwn(dbt, 'npc')) {
    publico.dbt = Object.fromEntries(Object.entries(dbt).filter(([chave]) => chave !== 'npc'))
  }
  return publico
}

/**
 * `armasDoTreino` sobre a mochila em JSON: a vaga fica se a leitura da mochila (a mesma de quem recebe)
 * a dá como arma equipada, pelo id. Sai sem as peças do efeito, como na mochila do jogador.
 */
function armasDoTreinoEmJson(mochila: Json | undefined): Json[] {
  if (!Array.isArray(mochila)) return []
  // Lista vazia ou só lixo: a leitura devolve ausente, que é mochila vazia.
  const ids = new Set(armasDoTreino(readCarriedItems(mochila) ?? []).map((vaga) => vaga.id))
  return mochila.filter((vaga) => ehObjetoJson(vaga) && typeof vaga.id === 'string' && ids.has(vaga.id)).map(vagaEmJsonSemAsPecas)
}

/** O doc do inimigo do treino em JSON, como `projetarParaTreino`: a projeção sem mochila, moedas e documentos, e a mochila de volta só com as armas equipadas. */
function projetarDocDoTreinoEmJson(valor: Json | undefined): Json | undefined {
  const publico = projetarDocEmJson(valor, CHAVES_FORA_DO_TREINO)
  if (!ehObjetoJson(valor) || !ehObjetoJson(publico)) return publico
  const armas = armasDoTreinoEmJson(proprio(valor, 'mochila'))
  return armas.length === 0 ? publico : { ...publico, mochila: armas }
}

/** EFEITO DO ITEM (Fase 7, decisão C8): a vaga em JSON sem as peças do efeito; a frase (`efeitoResumo`) fica. */
function vagaEmJsonSemAsPecas(vaga: Json): Json {
  if (!ehObjetoJson(vaga) || !Object.hasOwn(vaga, 'efeito')) return vaga
  return Object.fromEntries(Object.entries(vaga).filter(([chave]) => chave !== 'efeito'))
}

/**
 * A ficha em JSON com a mochila sem as peças do efeito; sem peça, a mesma
 * referência. A projeção a usa por garantia, e o publicar do Worker, porque
 * o app manda a ficha como a tem (a peça só fica no app do mestre).
 */
export function fichaEmJsonSemAsPecas(valor: Json): Json {
  return ehObjetoJson(valor) ? mochilaSemAsPecas(valor) : valor
}

function mochilaSemAsPecas(doc: ObjetoJson): ObjetoJson {
  const mochila = proprio(doc, 'mochila')
  if (!Array.isArray(mochila) || mochila.every((vaga) => vagaEmJsonSemAsPecas(vaga) === vaga)) return doc
  return { ...doc, mochila: mochila.map(vagaEmJsonSemAsPecas) }
}

/**
 * A op como o jogador a recebe, nos quatro pontos (`estado`, `aplicada`,
 * `historico`, `exportar`). `null` = não vai: ficha escondida, campo do
 * mestre (o jogador vê um buraco na numeração das revs, de propósito) ou, na
 * ficha do treino, a mochila e a bolsa. Na ficha inteira (`[]`), `valor` e
 * `antes` saem projetados pela projeção da visibilidade dela.
 */
export function projetarOpParaJogador(op: OpGravada, visivel: Visibilidade): OpGravada | null {
  if (visivel === 'mestre') return null
  const alvo = alvoDoCaminho(op.caminho)
  if (alvo === null || !ESQUEMA_DO_CAMINHO[alvo.regra].visivelAoJogador) return null
  if (visivel === 'treino' && REGRAS_FORA_DO_TREINO.has(alvo.regra)) return null
  if (alvo.regra === 'vaga') return opDaVagaSemAsPecas(op)
  if (alvo.regra !== 'ficha') return op
  const projetar = (doc: Json | undefined): Json | undefined => (visivel === 'treino' ? projetarDocDoTreinoEmJson(doc) : projetarDocEmJson(doc, CHAVES_DO_MESTRE))
  const projetada: OpGravada = { ...op }
  const valor = projetar(op.valor)
  const antes = projetar(op.antes)
  if (valor !== undefined) projetada.valor = valor
  if (antes !== undefined) projetada.antes = antes
  return projetada
}

/** A op de uma vaga (o item novo, ou o `antes` do apagar) sem as peças do efeito, por garantia; sem peça, a mesma op. */
function opDaVagaSemAsPecas(op: OpGravada): OpGravada {
  const valor = op.valor === undefined ? undefined : vagaEmJsonSemAsPecas(op.valor)
  const antes = op.antes === undefined ? undefined : vagaEmJsonSemAsPecas(op.antes)
  if (valor === op.valor && antes === op.antes) return op
  const projetada: OpGravada = { ...op }
  if (valor !== undefined) projetada.valor = valor
  if (antes !== undefined) projetada.antes = antes
  return projetada
}

/**
 * A ficha no `estado` para quem a recebe; `null` = não vê. Para o jogador,
 * o doc vai projetado (a do treino, pela projeção do treino). `ehMinha` =
 * quem recebe pode editá-la (dono, ou o mestre); `nomeDoDono` = `null` na
 * ficha sem dono e no inimigo do treino (o dono é campo do mestre e não
 * chega ao jogador nem pelo nome).
 */
export function fichaNoEstado(eu: Membro, ficha: FichaGuardada, nomeDaConta: (contaId: string) => string | null): FichaNoEstado | null {
  if (!podeVer(eu.papel, ficha) || ficha.apagada) return null
  const doTreino = ficha.visivel === 'treino'
  const dono = doTreino ? undefined : ficha.doc.dono
  const projetar = doTreino ? projetarParaTreino : projetarParaJogador
  return {
    doc: eu.papel === 'mestre' ? ficha.doc : projetar(ficha.doc),
    visivel: ficha.visivel,
    rev: ficha.rev,
    ehMinha: podeEscreverNaFicha(eu, ficha),
    nomeDoDono: dono === undefined ? null : nomeDaConta(dono),
  }
}

/** O que fica fora do sistema no `estado`: o livro de regras e os catálogos dele. */
const PARTES_DO_LIVRO: ReadonlySet<string> = new Set(['livro', 'catalogos'])

/**
 * O sistema publicado como o `estado` o leva (F1): só o que a ficha usa
 * (escolhas, recursos, atributos e abas), pela mesma leitura tolerante do app.
 * O livro e os catálogos ficam de fora, como no `rpg.sistema` da sala LAN
 * (`sistemaSemLivro`): passam de 1 MB no Dragon Ball, iriam em todo `estado`,
 * e o site não os mostra. Saem ANTES de ler: ler confere campo a campo, e o
 * livro é o grosso do sistema. `null` = o guardado não é um sistema que este
 * código lê (formato futuro, motor desconhecido): o `estado` vai sem ele.
 */
export function sistemaParaOJogador(publicado: unknown): SistemaDeRpg | null {
  const semLivro = ehRegistro(publicado) ? Object.fromEntries(Object.entries(publicado).filter(([chave]) => !PARTES_DO_LIVRO.has(chave))) : publicado
  const lido = lerSistemaDeRpg(semLivro)
  return lido.ok ? lido.sistema : null
}

/**
 * O sistema publicado como o jogador o recebe no `estado` (F1): o sistema sem
 * o livro, o resumo do livro (o que acende o "Livro" e o "Escolher do livro"
 * antes de baixar; o livro vem à parte, sob pedido, pelo `livro.pedir`) e a
 * marca dos dois. O site devolve a marca no `ola`: na volta com ops, marca
 * diferente da de agora = o mestre republicou com o canal caído, e o DO manda
 * o `estado` em vez das ops (um republicar que só muda o sistema não gera op
 * nem sobe a rev, então só a rev não acusaria).
 */
export interface SistemaDoJogador {
  sistema: SistemaDeRpg
  livro: ResumoDoLivro | null
  marca: string
}

/** FNV-1a de 32 bits: a marca só precisa mudar quando o texto muda, não guardar segredo. */
function fnv1a(texto: string): string {
  let hash = 0x811c9dc5
  for (let indice = 0; indice < texto.length; indice += 1) {
    hash ^= texto.charCodeAt(indice)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** A marca do que o jogador vê do sistema: mesmo sistema e mesmo resumo = mesma marca. */
export function marcaDoSistema(sistema: SistemaDeRpg, livro: ResumoDoLivro | null): string {
  return fnv1a(JSON.stringify([sistema, livro]))
}

/**
 * O publicado lido inteiro, com o livro; `null` = não se lê, ou é de outro
 * sistema que o lido sem livro (a leitura do livro deu outro resultado).
 */
function publicadoComLivro(publicado: unknown, sistemaId: string | null): SistemaDeRpg | null {
  const lido = lerSistemaDeRpg(publicado)
  return lido.ok && (sistemaId === null || lido.sistema.id === sistemaId) ? lido.sistema : null
}

/** O `sistema` do `estado` com o resumo do livro e a marca; `null` = o guardado não se lê (o `estado` vai sem nada disso). */
export function sistemaDoJogador(publicado: unknown): SistemaDoJogador | null {
  const sistema = sistemaParaOJogador(publicado)
  if (sistema === null) return null
  // O livro torto não derruba o sistema: a ficha funciona, só sem o "Livro".
  const completo = publicadoComLivro(publicado, sistema.id)
  const livro = completo === null ? null : resumoDoLivro(completo)
  return { sistema, livro, marca: marcaDoSistema(sistema, livro) }
}

/** O livro do publicado em partes, para o `livro.pedir`; `null` = sem livro, não se lê ou passa do teto de partes (o DO recusa). */
export function partesDoLivroPublicado(publicado: unknown): { sistemaId: string; partes: string[] } | null {
  const completo = publicadoComLivro(publicado, null)
  if (completo === null || resumoDoLivro(completo) === null) return null
  const partes = partesDoLivro(completo)
  return partes === null ? null : { sistemaId: completo.id, partes }
}

/** Os membros como o jogador os vê: só os ativos, sem e-mail (só `/api/eu` devolve o próprio). */
export function projetarMembros(membros: readonly Membro[]): MembroProjetado[] {
  return membros.filter((membro) => membro.estado === 'ativo').map(projetarMembro)
}

/** Um membro como o jogador o vê (o `eu` do `estado` também): sem e-mail nem estado; a foto só quando há. */
export function projetarMembro({ contaId, nome, papel, foto }: Membro): MembroProjetado {
  return foto === undefined ? { contaId, nome, papel } : { contaId, nome, papel, foto }
}
