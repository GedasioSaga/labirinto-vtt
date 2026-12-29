import {
  aplicarAjustes,
  JANELA_DO_REGISTRO_MS,
  maximoBase,
  NOME_DO_MESTRE,
  rotuloDaParte,
  temMaximo,
  valorDaParte,
  type Ajuste,
} from '../ajusteDaFicha'
import { numeroDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { vidasDaLinha, type LeitorDasVidas } from '../../regras/batalha/vidasNoRegistro'
import type { AutorDaAcao } from './turnos'
import type { TrocaDeNomes } from './nomesParaOJogador'
import type { LinhaDoRegistro, LinhaParaJogador, ParteDaFicha, Reversao, TextosDaLinha, TipoDaLinha } from './doRegistro/tipos'
import { partesDe } from './doRegistro/vez'
export type { TipoDaLinha, ParteDaFicha, Reversao, CombateNaVez, SeloNaVez, MudancasDaVez, CausaDaLinha, LinhaDoRegistro, LinhaParaJogador, TextosDaLinha, VidaNaLinha } from './doRegistro/tipos'
export { mudancasDaVez, vezSemOsSelosDesfeitos, semOGastoNaFotoDaVez, semARecargaNasVezes } from './doRegistro/vez'
export { reverterTurnos } from './doRegistro/reverter'

/**
 * REGISTRO DA BATALHA (decisão 5 de docs/planos/batalha-one-piece-2026-10-30.md):
 * cada coisa que muda na batalha vira uma linha com Desfazer. O mestre desfaz
 * qualquer linha; o jogador, só a dele e só durante a vez dele. A linha
 * desfeita FICA, riscada, com quem desfez — e não se desfaz de novo.
 *
 * Cada linha guarda o que precisa para voltar (`Reversao`). A ficha volta por
 * DELTA sobre o valor de agora, nunca pelo personagem inteiro de antes: isso
 * apagaria o que mudou depois (outro golpe, a ficha editada pelo jogador).
 *
 * Mora na sessão do mestre (`stores/batalhaStore.ts`); ao jogador sai só o
 * recorte de `registroParaJogador`. Os tipos da F2 (golpe, reação, dano,
 * ações gastas e extras) já estão aqui para a tela e o Desfazer não mudarem
 * de forma quando ela chegar; a F1 só escreve os da primeira linha.
 *
 * Puro: sem store, sem rede.
 *
 * Fachada (Fase 3): os tipos, o campo sem a linha, a troca de vez e o
 * `reverterTurnos` moram em `doRegistro/` e saem daqui. Importe de
 * `registro.ts`, como sempre.
 */

/** Linhas guardadas por batalha: passou, as mais velhas saem. */
export const REGISTRO_MAX = 300
/** Quantas linhas o jogador recebe: as mais novas. */
export const REGISTRO_PARA_JOGADOR_MAX = 50
/** Teto do texto de uma linha (cortado ao montar; o fio recusa acima disso). */
export const REGISTRO_TEXTO_MAX = 200
/** Teto do nome de quem fez ou desfez, no fio. */
export const AUTOR_NO_REGISTRO_MAX = 80

/** Os tipos de linha que o JOGADOR desfaz (na vez dele, só as dele). */
export const TIPOS_QUE_O_JOGADOR_DESFAZ: ReadonlySet<TipoDaLinha> = new Set<TipoDaLinha>(['ficha', 'acao', 'golpe', 'habilidade', 'dano', 'reacao', 'transformacao'])

/** Quem pede o Desfazer: o mestre, ou o jogador desta conexão. O nome não decide nada. */
export type QuemDesfaz = { tipo: 'mestre' } | { tipo: 'jogador'; playerId: string }

/**
 * A linha pode ser desfeita por `quem`? Desfeita nunca. O mestre, qualquer
 * outra. O jogador, só a que ele fez, de tipo permitido, e só quando é a vez
 * dele (`vezDoJogador`: a carta da vez é de ficha dele).
 */
export function podeDesfazer(linha: LinhaDoRegistro, quem: QuemDesfaz, vezDoJogador: boolean): boolean {
  if (linha.desfeita !== undefined) return false
  if (quem.tipo === 'mestre') return true
  return (
    vezDoJogador &&
    linha.autor.tipo === 'jogador' &&
    linha.autor.playerId === quem.playerId &&
    TIPOS_QUE_O_JOGADOR_DESFAZ.has(linha.tipo)
  )
}

/** Quem fez ou desfez sem nome (não deveria acontecer: a mesa exige nome na entrada). */
const AUTOR_SEM_NOME = 'Jogador'

/** O nome do autor como aparece na linha. */
export function nomeDoAutor(autor: AutorDaAcao): string {
  return autor.tipo === 'mestre' ? NOME_DO_MESTRE : autor.nome
}

/** O nome no teto do fio e nunca vazio: o fio recusa autor vazio e derrubaria o estado inteiro. */
function nomeNoFio(nome: string): string {
  return nome.trim().slice(0, AUTOR_NO_REGISTRO_MAX) || AUTOR_SEM_NOME
}

/** O que o recorte do registro precisa saber do jogador. */
export interface ContextoDoRegistro {
  playerId: string
  /** É a vez dele agora (acende o Desfazer). */
  minhaVez: boolean
  /** Os tokens que a tela dele tem agora. */
  tokensNoRecorte: ReadonlySet<string>
  /** Os personagens dele e os dos aliados (`aliadosDe`). */
  personagensVisiveis: ReadonlySet<string>
  /** Os personagens de tipo NPC: linha de ficha que toca um deles nunca sai. */
  npcs: ReadonlySet<string>
  /** 0.6.39: troca o nome de trabalho no texto pelo que a tela dele mostra. Ausente = o texto sai como foi escrito (o site e a Arena, sem mestre). */
  nomes?: TrocaDeNomes
  /** 0.6.39: as fichas que a tela dele mostra disfarçadas: nem o nome de quem joga com elas, nem a linha da forma delas. Ausente = nenhuma. */
  disfarcadas?: ReadonlySet<string>
  /** De quem ele pode ler o HP antes e depois na linha (`vidasDaLinha`). Ausente = a linha sai sem as vidas (o registro do duelo do site). */
  leitorDasVidas?: LeitorDasVidas
}

function linhaVisivel(linha: LinhaDoRegistro, ctx: ContextoDoRegistro): boolean {
  if (linha.soDoMestre === true) return false
  const { tokenIds, personagemIds } = linha.envolve
  if (!tokenIds.every((id) => ctx.tokensNoRecorte.has(id))) return false
  if (!personagemIds.every((id) => ctx.personagensVisiveis.has(id))) return false
  // 0.6.39: a carta da ficha disfarçada não diz a forma, e a linha que a liga ou desliga diria.
  if (linha.tipo === 'transformacao' && tokenIds.some((id) => ctx.disfarcadas?.has(id) === true)) return false
  // Ficha de NPC é número que o jogador nunca vê (decisão 1), nem a do NPC que ele controla.
  return linha.tipo !== 'ficha' || !personagemIds.some((id) => ctx.npcs.has(id))
}

/** Quem fez a linha é outro jogador, e ela fala de uma ficha disfarçada: o nome dele diria de quem ela é. */
function escondeOAutor({ autor, envolve }: LinhaDoRegistro, ctx: ContextoDoRegistro): boolean {
  return autor.tipo === 'jogador' && autor.playerId !== ctx.playerId && envolve.tokenIds.some((id) => ctx.disfarcadas?.has(id) === true)
}

/**
 * Ele lê o choque com a ficha batida `tokenId`? Lê se a tela dele a tem. O invocado que o próprio choque derrubou sai do mapa antes de a
 * linha chegar, e não está mais em tela nenhuma: aí decide de quem ele era (dele, de aliado ou, na Arena, de todos).
 */
function leOChoqueCom(tokenId: string, { reversao }: LinhaDoRegistro, ctx: ContextoDoRegistro): boolean {
  if (ctx.tokensNoRecorte.has(tokenId)) return true
  return partesDe(reversao).some((parte) => parte.tipo === 'invocadoSaiu' && parte.invocado.tokenId === tokenId && ctx.personagensVisiveis.has(parte.invocado.donoPersonagemId))
}

/**
 * O texto da linha para ele: o inteiro, ou o público se falta a ele uma das fichas de `segredoDe` (na Arena, onde todas são de todos, não
 * falta); os dois sem os choques se ele não lê um deles (`leOChoqueCom`).
 */
function textoParaJogador(linha: LinhaDoRegistro, ctx: ContextoDoRegistro): string {
  const { texto, publico, semVista, envolve } = linha
  const leTudo = publico === undefined || publico.segredoDe.every((id) => ctx.personagensVisiveis.has(id))
  const semChoque = semVista?.tokenIds.every((id) => leOChoqueCom(id, linha, ctx)) === false ? semVista : undefined
  const inteiro = semChoque === undefined ? texto : semChoque.texto
  const semAsFichas = semChoque === undefined ? publico?.texto : semChoque.publico
  const dele = leTudo ? inteiro : (semAsFichas ?? inteiro)
  return (ctx.nomes === undefined ? dele : ctx.nomes(dele, envolve.tokenIds)).slice(0, REGISTRO_TEXTO_MAX)
}

/**
 * O registro como o jogador o vê: só as linhas cujas fichas estão todas no
 * recorte dele e cujos personagens são dele ou de aliado; nunca a de ficha de
 * NPC. As `REGISTRO_PARA_JOGADOR_MAX` mais novas, na mesma ordem do registro
 * (da mais velha à mais nova): a tela inverte se quiser a mais nova em cima.
 */
export function registroParaJogador(linhas: readonly LinhaDoRegistro[], ctx: ContextoDoRegistro): LinhaParaJogador[] {
  const quem: QuemDesfaz = { tipo: 'jogador', playerId: ctx.playerId }
  const saem: LinhaParaJogador[] = []
  // De trás para a frente: para nas 50 mais novas sem varrer as 300.
  for (let i = linhas.length - 1; i >= 0 && saem.length < REGISTRO_PARA_JOGADOR_MAX; i -= 1) {
    const linha = linhas[i]
    if (linha === undefined || !linhaVisivel(linha, ctx)) continue
    const autor = nomeDoAutor(linha.autor)
    const semAutor = escondeOAutor(linha, ctx)
    const paraJogador: LinhaParaJogador = {
      id: linha.id,
      rodada: linha.rodada,
      autor: semAutor ? AUTOR_SEM_NOME : nomeNoFio(autor),
      texto: textoParaJogador(linha, ctx),
      podeDesfazer: podeDesfazer(linha, quem, ctx.minhaVez),
    }
    if (linha.desfeita !== undefined) paraJogador.desfeita = { por: semAutor && linha.desfeita.por === autor ? AUTOR_SEM_NOME : nomeNoFio(linha.desfeita.por) }
    const vidas = ctx.leitorDasVidas === undefined ? [] : vidasDaLinha(linha, ctx.leitorDasVidas)
    if (vidas.length > 0) paraJogador.vidas = vidas
    saem.push(paraJogador)
  }
  return saem.reverse()
}

// ───────────────────────────────────────────────────────────────────────────
// Escrever e desfazer (o lado da store)
// ───────────────────────────────────────────────────────────────────────────

export function novoIdDeLinha(): string {
  return `linha_${crypto.randomUUID()}`
}

/** O registro com a linha no fim; passou de `REGISTRO_MAX`, as mais velhas saem. */
export function comLinha(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): LinhaDoRegistro[] {
  return [...registro, linha].slice(-REGISTRO_MAX)
}

/** O próximo `seq`: um a mais que a última linha (o teto tira as velhas, nunca a última). */
export function proximoSeq(registro: readonly LinhaDoRegistro[]): number {
  return (registro[registro.length - 1]?.seq ?? 0) + 1
}

/** O texto da linha no teto do fio. */
export function textoDaLinha(texto: string): string {
  return texto.length <= REGISTRO_TEXTO_MAX ? texto : `${texto.slice(0, REGISTRO_TEXTO_MAX - 1)}…`
}

/** Os textos da linha, cada um no teto do fio. */
export function textosNoTeto(textos: TextosDaLinha): TextosDaLinha {
  return emCadaTexto(textos, textoDaLinha)
}

/** `muda` em cada versão da linha; `naSemVista`, na de quem não vê as fichas batidas. */
function emCadaTexto({ texto, publico, semVista }: TextosDaLinha, muda: (texto: string) => string, naSemVista = muda): TextosDaLinha {
  return {
    texto: muda(texto),
    ...(publico === undefined ? {} : { publico: { ...publico, texto: muda(publico.texto) } }),
    ...(semVista === undefined ? {} : { semVista: { ...semVista, texto: naSemVista(semVista.texto), ...(semVista.publico === undefined ? {} : { publico: naSemVista(semVista.publico) }) } }),
  }
}

/** Os textos com `mais` no fim de cada um; `semAsBatidas`, no de quem não vê as fichas batidas. */
export function comNoFim(textos: TextosDaLinha, mais: string, semAsBatidas = mais): TextosDaLinha {
  return emCadaTexto(textos, (texto) => `${texto}${mais}`, (texto) => `${texto}${semAsBatidas}`)
}

/** B36: a frase sobre uma ficha: a inteira e, se a ficha é de NPC, a de quem não a lê. */
export function textosDaFicha(ficha: Pick<Personagem, 'id' | 'tipo'>, texto: string, publico: string): TextosDaLinha {
  return ficha.tipo !== 'npc' || texto === publico ? { texto } : { texto, publico: { texto: publico, segredoDe: [ficha.id] } }
}

/** B36: várias frases numa linha só, cada uma com a versão dela, depois de `antes`. */
export function textosJuntos(frases: readonly TextosDaLinha[], antes = ''): TextosDaLinha {
  const segredoDe = [...new Set(frases.flatMap(({ publico }) => publico?.segredoDe ?? []))]
  const juntar = (quais: readonly string[]): string => `${antes}${quais.join(' · ')}`
  const texto = juntar(frases.map((frase) => frase.texto))
  return segredoDe.length === 0 ? { texto } : { texto, publico: { texto: juntar(frases.map((frase) => frase.publico?.texto ?? frase.texto)), segredoDe } }
}

/** Uma nota do rastro no fim da linha ("Carga Magnética +1 (só nos golpes corpo a corpo)"). */
export interface NotaDoRastro {
  texto: string
  /** B34: a ficha de NPC de onde ela sai, que só o mestre lê; `null` = todos leem. */
  segredoDe: string | null
}

/** Os textos com as notas no fim, entre parênteses: todas no inteiro, e no público só as que todos leem. */
export function comAsNotas(textos: TextosDaLinha, notas: readonly NotaDoRastro[]): TextosDaLinha {
  const juntas = (quais: readonly NotaDoRastro[]): string => (quais.length === 0 ? '' : ` (${quais.map((nota) => nota.texto).join('; ')})`)
  const donos = notas.flatMap((nota) => (nota.segredoDe === null ? [] : [nota.segredoDe]))
  if (donos.length === 0) return comNoFim(textos, juntas(notas))
  const { semVista, publico = { texto: textos.texto, segredoDe: [] } } = textos
  const [todas, deTodos] = [juntas(notas), juntas(notas.filter((nota) => nota.segredoDe === null))]
  return {
    texto: `${textos.texto}${todas}`,
    publico: { texto: `${publico.texto}${deTodos}`, segredoDe: [...new Set([...publico.segredoDe, ...donos])] },
    ...(semVista === undefined ? {} : { semVista: { ...semVista, texto: `${semVista.texto}${todas}`, publico: `${semVista.publico ?? semVista.texto}${deTodos}` } }),
  }
}

/** A linha riscada: `por` já é o nome que aparece ("Mestre", "Lia", "Mestre (em parte)"). Já desfeita: a mesma lista. */
export function marcarDesfeita(registro: readonly LinhaDoRegistro[], linhaId: string, por: string, quando: number): readonly LinhaDoRegistro[] {
  const indice = registro.findIndex((linha) => linha.id === linhaId)
  const linha = registro[indice]
  if (linha === undefined || linha.desfeita !== undefined) return registro
  const lista = [...registro]
  lista[indice] = { ...linha, desfeita: { por, quando } }
  return lista
}

/**
 * O golpe ou a reação que deu o contra-ataque foi desfeito: a linha que já
 * o gastou perde a parte "contra", e o Desfazer dela não o devolve mais (o
 * contra não expira: ficaria uma ação extra fantasma pelo resto da batalha).
 * `tokenId` `null` = todo contra do golpe. Nenhuma linha muda = a MESMA lista.
 */
export function semOContraGasto(registro: readonly LinhaDoRegistro[], golpeId: string, tokenId: string | null): readonly LinhaDoRegistro[] {
  const ehOContra = (parte: Reversao): boolean => parte.tipo === 'contra' && parte.contra.golpeId === golpeId && (tokenId === null || parte.contra.tokenId === tokenId)
  let mudou = false
  const lista = registro.map((linha) => {
    const { reversao } = linha
    if (linha.desfeita !== undefined || reversao.tipo !== 'composta' || !reversao.partes.some(ehOContra)) return linha
    mudou = true
    return { ...linha, reversao: { ...reversao, partes: reversao.partes.filter((parte) => !ehOContra(parte)) } }
  })
  return mudou ? lista : registro
}

/**
 * Tipos de habilidade F3: o Desligar logo depois do Ligar de graça (sem
 * custo, uso, recarga nem lembrete: a linha só pôs o selo `seloId`) do mesmo
 * autor tira a linha do Ligar em vez de escrever outra. Ida e volta não fica
 * no registro (como no ajuste da ficha), e o vaivém não empurra as linhas
 * velhas para fora do teto. `null` = a última linha não é esse Ligar.
 */
export function semOLigarDeGraca(registro: readonly LinhaDoRegistro[], autor: AutorDaAcao, seloId: string): readonly LinhaDoRegistro[] | null {
  const ultima = registro[registro.length - 1]
  if (ultima === undefined || ultima.desfeita !== undefined || ultima.tipo !== 'habilidade' || !mesmoAutor(ultima.autor, autor)) return null
  const { reversao } = ultima
  const parte = reversao.tipo === 'composta' && reversao.partes.length === 1 ? reversao.partes[0] : undefined
  return parte?.tipo === 'selo' && parte.seloId === seloId && parte.antes === null ? registro.slice(0, -1) : null
}

/** A linha existe e foi desfeita (a que saiu do teto do registro conta como NÃO desfeita). */
export function linhaDesfeita(registro: readonly LinhaDoRegistro[], linhaId: string): boolean {
  return registro.find((linha) => linha.id === linhaId)?.desfeita !== undefined
}

/**
 * Invocação: o personagem foi o temporário de um invocado desta batalha (uma
 * linha o pôs no mapa). O Desfazer de outra linha que mexeu na ficha dele,
 * depois que ele saiu, volta "em parte" em vez de falhar inteiro.
 */
export function ehPersonagemDeInvocado(registro: readonly LinhaDoRegistro[], personagemId: string): boolean {
  return registro.some((linha) => partesDe(linha.reversao).some((parte) => parte.tipo === 'invocacaoColocada' && parte.invocado.personagemId === personagemId))
}

/**
 * Invocação: o invocado do token saiu do mapa por uma linha ainda de pé (HP
 * 0, o Ultra que entrou). O Desfazer da colocação não devolve a pendência
 * dele: passaria do máximo e ele voltaria com o HP cheio. Saiu sem linha
 * (Ctrl+Z do mapa logo depois de pôr) = `false`.
 */
export function invocadoSaiuPorLinha(registro: readonly LinhaDoRegistro[], tokenId: string): boolean {
  return registro.some((linha) => linha.desfeita === undefined && partesDe(linha.reversao).some((parte) => parte.tipo === 'invocadoSaiu' && parte.invocado.tokenId === tokenId))
}

/**
 * C10: o maior Escudo que a ficha teve nesta batalha, lido do registro (toda
 * mudança da ficha na batalha vai numa linha com o "de" e o "para"). É o
 * cheio da barra do Escudo, que não tem máximo na ficha. Nenhuma linha mexeu
 * no Escudo = 0 (quem chama usa o atual). Conserto das fichas F1 (bug 12): a
 * linha desfeita não conta (o Escudo 500 posto por engano e desfeito deixava
 * a barra quase vazia até o fim da luta).
 */
export function escudoMaisAlto(registro: readonly Pick<LinhaDoRegistro, 'reversao' | 'desfeita'>[], personagemId: string, escudoId: string): number {
  let maior = 0
  for (const linha of registro) {
    if (linha.desfeita !== undefined) continue
    for (const parte of partesDe(linha.reversao)) {
      if (parte.tipo !== 'ficha' || parte.personagemId !== personagemId) continue
      for (const mudanca of parte.partes) if (mudanca.parte === 'recurso' && mudanca.chave === escudoId) maior = Math.max(maior, mudanca.de, mudanca.para)
    }
  }
  return maior
}

/**
 * Os números que mudaram de `antes` para `depois`: o atual de cada recurso,
 * o máximo BASE (gravar o máximo de uma ficha de antes não conta) e as
 * transformações ligadas ou desligadas. Na ordem recurso, máximo, cartão.
 */
export function partesDoAjuste(antes: Personagem, depois: Personagem, sistema: SistemaDeRpg | null): ParteDaFicha[] {
  const partes: ParteDaFicha[] = []
  const recursos = sistema === null ? [...new Set([...Object.keys(antes.recursos), ...Object.keys(depois.recursos)])] : sistema.recursos.map((recurso) => recurso.id)
  for (const chave of recursos) {
    const de = numeroDaFicha(antes.recursos, chave)
    const para = numeroDaFicha(depois.recursos, chave)
    if (de !== para) partes.push({ parte: 'recurso', chave, de, para })
  }
  for (const chave of recursos) {
    if (sistema !== null && !temMaximo(sistema, chave)) continue
    const de = maximoBase(antes, chave)
    const para = maximoBase(depois, chave)
    if (de !== para) partes.push({ parte: 'maximo', chave, de, para })
  }
  for (const chave of new Set([...antes.cartoesAtivos, ...depois.cartoesAtivos])) {
    const de = antes.cartoesAtivos.includes(chave) ? 1 : 0
    const para = depois.cartoesAtivos.includes(chave) ? 1 : 0
    if (de !== para) partes.push({ parte: 'cartao', chave, de, para })
  }
  // Conserto das fichas F1: o modificador do atributo (o cansaço do Overload) volta no Desfazer da linha.
  if (antes.modificadoresDosAtributos !== depois.modificadoresDosAtributos) {
    const atributos = sistema === null ? [...new Set([...Object.keys(antes.modificadoresDosAtributos), ...Object.keys(depois.modificadoresDosAtributos)])] : sistema.atributos.map((atributo) => atributo.id)
    for (const chave of atributos) {
      const de = numeroDaFicha(antes.modificadoresDosAtributos, chave)
      const para = numeroDaFicha(depois.modificadoresDosAtributos, chave)
      if (de !== para) partes.push({ parte: 'modAtributo', chave, de, para })
    }
  }
  return partes
}

/** "Lia: HP 450 → 380, ativou Forma Híbrida". */
export function textoDaFicha(personagem: Personagem, partes: readonly ParteDaFicha[], sistema: SistemaDeRpg | null): string {
  const rotulo = (parte: ParteDaFicha): string => (sistema === null ? parte.chave : rotuloDaParte(sistema, personagem, parte.parte, parte.chave))
  const pedacos = partes.map((parte) => {
    if (parte.parte === 'cartao') return `${parte.para === 1 ? 'ativou' : 'desativou'} ${rotulo(parte)}`
    const nome = parte.parte === 'maximo' ? `${rotulo(parte)} máx.` : parte.parte === 'modAtributo' ? `${rotulo(parte)} (modificador)` : rotulo(parte)
    return `${nome} ${parte.de} → ${parte.para}`
  })
  return textoDaLinha(`${personagem.nome}: ${pedacos.join(', ')}`)
}

function mesmoAutor(a: AutorDaAcao, b: AutorDaAcao): boolean {
  return a.tipo === 'mestre' ? b.tipo === 'mestre' : b.tipo === 'jogador' && a.playerId === b.playerId
}

/** Um ajuste rápido aceito, como a store o passa ao registro. */
export interface AjusteNoRegistro {
  antes: Personagem
  depois: Personagem
  autor: AutorDaAcao
  sistema: SistemaDeRpg | null
  quando: number
  rodada: number
  /** As fichas da ordem ligadas ao personagem: o recorte do jogador olha por elas. */
  tokenIds: readonly string[]
}

/**
 * O ajuste vira linha "ficha". Dentro de `JANELA_DO_REGISTRO_MS` da última
 * linha do MESMO autor e personagem (não desfeita), funde com ela — dez
 * cliques no "−" são uma linha, como o histórico da ficha; ida e volta tira a
 * linha. Nada mudou = a MESMA lista.
 */
export function registrarAjuste(registro: readonly LinhaDoRegistro[], ajuste: AjusteNoRegistro): readonly LinhaDoRegistro[] {
  const novas = partesDoAjuste(ajuste.antes, ajuste.depois, ajuste.sistema)
  if (novas.length === 0) return registro
  const personagemId = ajuste.depois.id
  let indice = -1
  for (let i = registro.length - 1; i >= 0; i -= 1) {
    const linha = registro[i]
    if (linha !== undefined && linha.reversao.tipo === 'ficha' && linha.reversao.personagemId === personagemId) {
      indice = i
      break
    }
  }
  const anterior = registro[indice]
  const passou = anterior === undefined ? Infinity : ajuste.quando - anterior.quando
  if (anterior !== undefined && anterior.reversao.tipo === 'ficha' && anterior.desfeita === undefined && mesmoAutor(anterior.autor, ajuste.autor) && passou >= 0 && passou < JANELA_DO_REGISTRO_MS) {
    const juntas = juntarPartes(anterior.reversao.partes, novas)
    const lista = [...registro]
    if (juntas.length === 0) {
      lista.splice(indice, 1)
      return lista
    }
    lista[indice] = { ...anterior, quando: ajuste.quando, texto: textoDaFicha(ajuste.depois, juntas, ajuste.sistema), reversao: { tipo: 'ficha', personagemId, partes: juntas } }
    return lista
  }
  return comLinha(registro, {
    id: novoIdDeLinha(),
    seq: proximoSeq(registro),
    quando: ajuste.quando,
    rodada: ajuste.rodada,
    autor: ajuste.autor,
    tipo: 'ficha',
    texto: textoDaFicha(ajuste.depois, novas, ajuste.sistema),
    envolve: { tokenIds: [...ajuste.tokenIds], personagemIds: [personagemId] },
    reversao: { tipo: 'ficha', personagemId, partes: novas },
  })
}

/** As partes da linha velha com as novas por cima: o `de` fica o de quando começou, o `para` é o último. Ida e volta sai. */
export function juntarPartes(velhas: readonly ParteDaFicha[], novas: readonly ParteDaFicha[]): ParteDaFicha[] {
  const juntas = velhas.map((parte) => ({ ...parte }))
  for (const nova of novas) {
    const igual = juntas.find((parte) => parte.parte === nova.parte && parte.chave === nova.chave)
    if (igual === undefined) juntas.push({ ...nova })
    else igual.para = nova.para
  }
  return juntas.filter((parte) => parte.de !== parte.para)
}

/**
 * Os ajustes que desfazem as partes sobre o personagem de AGORA, da última
 * para a primeira: número = o valor de agora menos o que a linha mudou
 * (delta, para não apagar o que mudou depois); cartão = como estava.
 */
export function ajustesParaDesfazer(partes: readonly ParteDaFicha[], atual: Personagem): Ajuste[] {
  return [...partes].reverse().map((parte): Ajuste => {
    if (parte.parte === 'cartao') return { parte: 'cartao', chave: parte.chave, valor: parte.de }
    return { parte: parte.parte, chave: parte.chave, valor: valorDaParte(atual, parte.parte, parte.chave) - (parte.para - parte.de) }
  })
}

/**
 * Desfaz a linha de ficha sobre `atual`, pelas regras do ajuste (limite entre
 * 0 e o máximo) e com linha nova no histórico da ficha em nome de `quem` (o
 * histórico só cresce). `emParte` = algum número bateu no limite e não voltou
 * todo o caminho.
 */
export function desfazerFicha(
  atual: Personagem,
  sistema: SistemaDeRpg,
  partes: readonly ParteDaFicha[],
  quem: string,
  quando: number,
): { personagem: Personagem; emParte: boolean } {
  const ajustes = ajustesParaDesfazer(partes, atual)
  const personagem = aplicarAjustes(atual, sistema, ajustes, quem, quando)
  const emParte = ajustes.some((ajuste) => valorDaParte(personagem, ajuste.parte, ajuste.chave) !== ajuste.valor)
  return { personagem, emParte }
}
