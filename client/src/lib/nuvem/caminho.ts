import { ehIdDeDocumento, lerDocumentoNaFicha } from '../../documentos/leitor'
import type { DocumentoNaFicha } from '../../documentos/tipos'
import type { CarriedItem } from '../../types/map'
import { ITEM_QUANTIDADE_MAX, readCarriedItems } from '../items'
import { ehRefDeMidia } from '../midia'
import { ocultasDoArquivo, personagemDoArquivo } from '../personagem'
import type { AcumuladorGuardado, AlcanceGuardado, CampoDaFichaDBT, CampoExtra, CartaoDaFicha, MarcaDeCombate, MecanicaGuardada, Modificador, Personagem, RequisitosGuardados } from '../personagem'
import { MOEDAS_MAX } from '../troca'
import { bytesDoJson, bytesDoTexto, CHAVES_PROIBIDAS, ehJson, ehRegistro, jsonIgual, PROFUNDIDADE_MAX, problemaNoValor, proprio, type Json } from './json'
import type { Acao, MotivoNegado, Mudanca } from './tipos'

/**
 * CAMINHO E ESQUEMA (docs/planos/lobby-jogadores-2026-11-05.md §4.7): a tabela
 * única de campos que uma op pode tocar, com as ações, o tipo, o teto e quem
 * escreve. Op fora da tabela = `negado`. O emissor (app e site) passa cada op
 * por aqui ANTES de aplicar e de pôr na fila; o servidor passa de novo.
 *
 * Regra de ouro dos valores compostos (cartão, item, campos do mestre): o
 * valor tem de ser EXATAMENTE o que o leitor do disco do app leria
 * (`personagemDoArquivo`, `readCarriedItems`). O leitor é tolerante — tira o
 * campo torto em silêncio —, então aqui o que ele mudaria vira recusa: objeto
 * em campo de texto, número que não é finito, chave a mais.
 */

const KIB = 1024

export const TETOS_DO_CAMINHO = {
  segmentos: 24,
  nome: 120,
  descricaoBytes: 16 * KIB,
  etiqueta: 60,
  etiquetas: 30,
  escolha: 200,
  numero: 1e7,
  cartaoBytes: 32 * KIB,
  campoDoCartaoBytes: 8 * KIB,
  itemBytes: 4 * KIB,
  docBytes: 256 * KIB,
  idsNaOrdem: 1000,
} as const

const FORMA_DO_SEGMENTO = /^[A-Za-z0-9_:.#-]{1,80}$/

/** O segmento que troca a ordem de uma lista de cartões. Id de cartão nunca começa com `#`. */
export const ORDEM = '#ordem'

export function segmentoValido(segmento: unknown): segmento is string {
  return typeof segmento === 'string' && FORMA_DO_SEGMENTO.test(segmento) && !CHAVES_PROIBIDAS.has(segmento)
}

/** Lista de até 24 segmentos válidos. O que vem do fio pode nem ser lista: aí é `false`, nunca erro. */
function ehCaminho(valor: unknown): valor is readonly string[] {
  if (!Array.isArray(valor) || valor.length > TETOS_DO_CAMINHO.segmentos) return false
  // `Array.from` visita os buracos da lista como `undefined` (o `every` sozinho os pularia).
  return Array.from(valor).every(segmentoValido)
}

/** Guarda de tipo a partir de uma tabela completa (`Record`): campo novo no tipo do app não compila sem entrar aqui. */
function guardaDe<T extends string>(tabela: Readonly<Record<T, unknown>>): (valor: string) => valor is T {
  return (valor: string): valor is T => Object.hasOwn(tabela, valor)
}

function chavesDe<T extends string>(tabela: Readonly<Record<T, unknown>>, guarda: (valor: string) => valor is T): readonly T[] {
  return Object.keys(tabela).filter(guarda)
}

const ACAO: Record<Acao, true> = { definir: true, somar: true, criar: true, apagar: true, ordenar: true }
const ehAcao = guardaDe(ACAO)

export type MapaNumerico = 'recursos' | 'maximos' | 'modificadoresDosRecursos' | 'atributos' | 'modificadoresDosAtributos'
const MAPA_NUMERICO: Record<MapaNumerico, true> = {
  recursos: true,
  maximos: true,
  modificadoresDosRecursos: true,
  atributos: true,
  modificadoresDosAtributos: true,
}
const ehMapaNumerico = guardaDe(MAPA_NUMERICO)
export const MAPAS_NUMERICOS = chavesDe(MAPA_NUMERICO, ehMapaNumerico)

/**
 * Partes do cartão trocadas inteiras por `definir`; `imagem`, `campos` e `subcartoes` têm caminho próprio.
 * Construtor de mecânicas (decisão 1 do mestre: o mestre E o dono da ficha editam): a
 * `mecanicaProposta` é do dono e do mestre, como o resto do cartão, e entra aqui. A `mecanica`
 * que vale na batalha tem caminho próprio, só do mestre (`mecanicaDoCartao`): o dono propõe e o
 * mestre aceita. As duas pedem o servidor do Lobby publicado com esta tabela (ele usa esta mesma).
 */
// Fase B do alcance: o `alcance` do cartão é regra como a `mecanica`: caminho próprio, só do mestre (`alcanceDoCartao`).
// Fase B2 dos requisitos: `requisitos`, `marcas` e `acumulador` andam como campos do cartão, só do mestre (`CAMPOS_DO_CARTAO_DO_MESTRE`).
export type CampoSimplesDoCartao = Exclude<keyof CartaoDaFicha, 'id' | 'imagem' | 'campos' | 'subcartoes' | 'mecanica' | 'alcance' | CampoDeOculta>

/**
 * Habilidade oculta (fatia C7, `lib/habilidadeOculta.ts`): as duas marcas do cartão, só do mestre. O cartão
 * oculto nunca sobe ao Lobby (o emissor o tira), então estas ops só correm entre a janela e a ficha do
 * próprio app (`salvarPelaBase`); o caminho existe para a mescla não perder a marca.
 */
export type CampoDeOculta = 'oculta' | 'revelaAoUsar'
const CAMPO_SIMPLES_DO_CARTAO: Record<CampoSimplesDoCartao, true> = {
  nome: true,
  aMao: true,
  extras: true,
  modificadores: true,
  atributos: true,
  mecanicaProposta: true,
  armaPadrao: true,
  itemId: true,
  // D1 da auditoria de 16/11: a bala que gastou de vaga só pelo nome segue ligada com 0; sem a op, o Lobby a soltaria.
  municaoPeloNome: true,
  // SISTEMA DE ITENS REFEITO (E1): a marca de que a conversão já levou o cartão para a mochila; só o mestre grava.
  naMochila: true,
  // Fase B2 dos requisitos: o bloco, as marcas e a definição do acumulador (o leitor da ficha é o juiz; só o mestre grava).
  requisitos: true,
  marcas: true,
  acumulador: true,
}
const ehCampoSimplesDoCartao = guardaDe(CAMPO_SIMPLES_DO_CARTAO)
export const CAMPOS_SIMPLES_DO_CARTAO = chavesDe(CAMPO_SIMPLES_DO_CARTAO, ehCampoSimplesDoCartao)

/** Partes do item trocadas por `definir`; a `quantidade` soma. */
/** EFEITO DO ITEM (Fase 7, decisão C8): as peças ficam no app do mestre; pela nuvem vai só a frase (`efeitoResumo`). */
// Fase B2 dos requisitos: o bloco da vaga anda (o jogador o vê, como a frase), mas só o mestre grava (`CAMPOS_DO_ITEM_DO_MESTRE`).
// O nome guardado do verbete oculto (24/12/2026) também fica no app: a nuvem é lida pelos jogadores.
export type CampoDoItem = Exclude<keyof CarriedItem, 'id' | 'quantidade' | 'efeito' | 'doVerbete'>
const CAMPO_DO_ITEM: Record<CampoDoItem, true> = {
  nome: true,
  itemId: true,
  imagem: true,
  descricao: true,
  categoria: true,
  preco: true,
  empilhavel: true,
  // MUNIÇÃO: a lista da arma viaja com a vaga (o jogador vê "Balas de prata" sem o Acervo); o leitor da mochila é o juiz.
  municoes: true,
  // ITEM QUE ILUMINA (18/11/2026): a luz do item e o "aceso" da vaga viajam como os outros dados; o leitor é o juiz.
  luz: true,
  acesa: true,
  // EFEITO DO ITEM (Fase 7): a frase viaja; o leitor da mochila é o juiz (uma linha, no teto).
  efeitoResumo: true,
  // Fase B2 dos requisitos: o bloco copiado do Acervo; o leitor da mochila o guarda como veio.
  requisitos: true,
  // SISTEMA DE ITENS REFEITO (PLANO §2.3, E1): o tipo, o "em uso" e o pente andam com a vaga; o leitor é o juiz.
  tipo: true,
  equipado: true,
  pente: true,
  // A regra em instantâneo (A1) e a nota da vaga (A4): só o mestre grava (`CAMPOS_DO_ITEM_DO_MESTRE`).
  regra: true,
  notaDaVaga: true,
  // Rodada 3 (28/11/2026): o toque "Arma padrão" da arma em uso; anda com a vaga. O dono também grava (bugs de 28/11).
  armaPadrao: true,
}
const ehCampoDoItem = guardaDe(CAMPO_DO_ITEM)
export const CAMPOS_DO_ITEM = chavesDe(CAMPO_DO_ITEM, ehCampoDoItem)

/**
 * EFEITO DO ITEM (Fase 7, decisão C8: só o mestre dá item com efeito): a ligação com o Acervo e a
 * frase do efeito só o mestre grava, também dentro de uma vaga nova. O jogador vê o `itemId` da poção
 * na ficha de um colega; se pudesse pô-lo na própria vaga, a pilha do "Dar a…" (no app e no `aplicar`)
 * e o "Atualizar as cópias" levariam o efeito de verdade até ela.
 */
// Fase B2 dos requisitos: o bloco da vaga é regra do item (o host o confere): o jogador que o tirasse usaria sem cumprir.
const CAMPOS_DO_ITEM_DO_MESTRE: ReadonlySet<CampoDoItem> = new Set<CampoDoItem>(['itemId', 'efeitoResumo', 'requisitos', 'regra', 'notaDaVaga'])

const EFEITO_FICA_NO_APP = 'O efeito do item fica no app do mestre'

/**
 * ARMAS-FONTE-UNICA §8: a ligação do cartão com o Acervo (`itemId`) diz qual regra do livro o host copia
 * para ele, então só o mestre grava, também dentro de um cartão novo (como a vaga).
 */
// Fase B2 dos requisitos: o bloco, as marcas (dizem quem pode ajudar, G2) e o acumulador são regra, como o `alcance`.
// Nº 14 do levantamento de 25/11/2026 (um juiz só): a marca da bala que gasta pelo nome (`municaoPeloNome`) também. Na
// mesa LAN o Salvar do jogador nunca a cria, troca nem apaga (`aplicarPartes` em net/edicaoDoPersonagem.ts); só o tiro
// no host e a conversão das balas, no app do mestre, a gravam. No Lobby o dono podia soltar a bala zerada da vaga.
const CAMPOS_DO_CARTAO_DO_MESTRE: ReadonlySet<CampoSimplesDoCartao> = new Set<CampoSimplesDoCartao>(['itemId', 'requisitos', 'marcas', 'acumulador', 'municaoPeloNome', 'naMochila'])

/** Só do mestre e nunca difundidos ao jogador (§6.4). */
export type CampoDoMestre = 'dono' | 'combate' | 'soCenario' | 'nomeDoJogador' | 'notaDoMestre'
const CAMPO_DO_MESTRE: Record<CampoDoMestre, true> = { dono: true, combate: true, soCenario: true, nomeDoJogador: true, notaDoMestre: true }
const ehCampoDoMestre = guardaDe(CAMPO_DO_MESTRE)
export const CAMPOS_DO_MESTRE = chavesDe(CAMPO_DO_MESTRE, ehCampoDoMestre)

/** O tipo de cada campo de topo da ficha Dragon Ball; o detalhe é conferido pelo leitor dela ao aplicar. */
type TipoDoCampoDbt = 'texto' | 'numero' | 'lista' | 'registro' | 'textoOuNulo' | 'registroOuNulo'
const TIPO_DO_CAMPO_DBT: Record<CampoDaFichaDBT, TipoDoCampoDbt> = {
  raca: 'texto',
  variante: 'texto',
  racaLivre: 'registroOuNulo',
  pdl: 'numero',
  epInicial: 'numero',
  aumentos: 'lista',
  periciasTreinadas: 'lista',
  talentos: 'lista',
  movimentos: 'lista',
  tecnicas: 'lista',
  transformacoes: 'lista',
  transformacaoAtiva: 'textoOuNulo',
  inventario: 'lista',
  caracteristicas: 'lista',
  contadores: 'lista',
  tamanho: 'texto',
  idade: 'texto',
  personalidade: 'texto',
  historia: 'texto',
  notas: 'texto',
  kiBloqueado: 'numero',
  ajustes: 'registro',
  npc: 'registro',
}
const ehCampoDbt = guardaDe(TIPO_DO_CAMPO_DBT)
export const CAMPOS_DBT = chavesDe(TIPO_DO_CAMPO_DBT, ehCampoDbt)

export type NomeDaRegra =
  | 'ficha'
  | 'texto'
  | 'retrato'
  | 'etiqueta'
  | 'escolha'
  | 'numero'
  | 'cartaoAtivo'
  | 'cartao'
  | 'ordemDosCartoes'
  | 'campoDoCartao'
  | 'imagemDoCartao'
  | 'mecanicaDoCartao'
  | 'alcanceDoCartao'
  | 'ocultaDoCartao'
  | 'textoDoCartao'
  | 'vaga'
  | 'quantidade'
  | 'campoDoItem'
  | 'moedas'
  | 'dbt'
  | 'npcDoDbt'
  | 'doMestre'
  | 'ocultas'
  | 'documento'

/** `donoOuMestre`: o dono da ficha (qualquer conta dele) e o mestre. Ficha sem dono: só o mestre (§6.4, permissão na N2). */
export type QuemEscreve = 'mestre' | 'donoOuMestre'

export interface RegraDoEsquema {
  /** O caminho como na tabela 4.7, para a mensagem de recusa. */
  caminho: string
  acoes: readonly Acao[]
  quem: QuemEscreve
  /** `false` = a projeção do jogador tira (§6.4). */
  visivelAoJogador: boolean
}

/**
 * A tabela 4.7. Desvios dela, todos para o desfazer (§5.3) funcionar:
 * `quantidade` e `moedas` também aceitam `definir` (a volta de uma soma que o
 * teto cortou), e `definir` sem valor tira a chave (a volta de um campo que
 * não existia; em `quantidade` e `moedas` é o ausente, 1 e 0). Imagem (retrato
 * e cartão) é só do mestre na v1 (pergunta 12.4), inclusive a que vem dentro
 * de um cartão novo (`quemEscreveAMudanca`), e só `midia:` (Si7, `imagemDaOp`).
 */
export const ESQUEMA_DO_CAMINHO: Readonly<Record<NomeDaRegra, RegraDoEsquema>> = {
  ficha: { caminho: '[]', acoes: ['criar', 'apagar'], quem: 'mestre', visivelAoJogador: true },
  texto: { caminho: "['nome'] | ['descricao']", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  retrato: { caminho: "['retrato']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: true },
  etiqueta: { caminho: "['etiquetas', chaveDaEtiqueta]", acoes: ['criar', 'apagar'], quem: 'donoOuMestre', visivelAoJogador: true },
  escolha: { caminho: "['escolhas', k]", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  numero: { caminho: "['recursos' | 'maximos' | 'modificadoresDosRecursos' | 'atributos' | 'modificadoresDosAtributos', k]", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  cartaoAtivo: { caminho: "['cartoesAtivos', cartaoId]", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  cartao: { caminho: "['abas', aba, cartaoId]", acoes: ['criar', 'apagar'], quem: 'donoOuMestre', visivelAoJogador: true },
  ordemDosCartoes: { caminho: "['abas', aba, '#ordem']", acoes: ['ordenar'], quem: 'donoOuMestre', visivelAoJogador: true },
  campoDoCartao: {
    caminho: "['abas', aba, cartaoId, 'nome' | 'aMao' | 'extras' | 'modificadores' | 'atributos' | 'mecanicaProposta' | 'armaPadrao' | 'itemId' | 'municaoPeloNome' | 'naMochila' | 'requisitos' | 'marcas' | 'acumulador']",
    acoes: ['definir'],
    quem: 'donoOuMestre',
    visivelAoJogador: true,
  },
  imagemDoCartao: { caminho: "['abas', aba, cartaoId, 'imagem']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: true },
  mecanicaDoCartao: { caminho: "['abas', aba, cartaoId, 'mecanica']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: true },
  // Fase B do alcance: a forma do alcance do cartão só de texto; o jogador a vê (é a da própria mira).
  alcanceDoCartao: { caminho: "['abas', aba, cartaoId, 'alcance']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: true },
  ocultaDoCartao: { caminho: "['abas', aba, cartaoId, 'oculta' | 'revelaAoUsar']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: false },
  textoDoCartao: { caminho: "['abas', aba, cartaoId, 'campos', campoId]", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  vaga: { caminho: "['mochila', vagaId]", acoes: ['criar', 'apagar'], quem: 'donoOuMestre', visivelAoJogador: true },
  // Na vaga com efeito, o jogador só baixa a quantidade (gasta); quem dá mais é o mestre (`permissaoDaMudanca`).
  quantidade: { caminho: "['mochila', vagaId, 'quantidade']", acoes: ['somar', 'definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  // `itemId` e `efeitoResumo` são só do mestre (`CAMPOS_DO_ITEM_DO_MESTRE`), também dentro da vaga nova.
  campoDoItem: { caminho: "['mochila', vagaId, campo]", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  moedas: { caminho: "['moedas']", acoes: ['somar', 'definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  dbt: { caminho: "['dbt', chaveDeTopo]", acoes: ['definir'], quem: 'donoOuMestre', visivelAoJogador: true },
  npcDoDbt: { caminho: "['dbt', 'npc']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: false },
  doMestre: { caminho: "['dono'] | ['combate'] | ['soCenario'] | ['nomeDoJogador'] | ['notaDoMestre']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: false },
  // Fatia C7: quantos "???" cada aba mostra ao jogador. Quem escreve é o emissor do app do mestre (a projeção).
  ocultas: { caminho: "['ocultas']", acoes: ['definir'], quem: 'mestre', visivelAoJogador: true },
  // Plano dos puzzles, D4: uma linha da lista de documentos (só metadados, o texto mora no app do mestre).
  // Só o mestre escreve: o documento chega pelo jogo (mapa, puzzle, baú, "Dar a…") e o "novo" sai pela leitura na mesa.
  documento: { caminho: "['documentos', docId]", acoes: ['definir'], quem: 'mestre', visivelAoJogador: true },
}

/**
 * Onde o caminho aponta. Nos cartões, `trilha` são os ids do cartão de cima
 * até o alvo (subcartões no meio); na ordem, os ids do cartão dono da lista
 * (vazia = a lista da aba).
 */
export type Alvo =
  | { regra: 'ficha' }
  | { regra: 'texto'; campo: 'nome' | 'descricao' }
  | { regra: 'retrato' }
  | { regra: 'etiqueta'; chave: string }
  | { regra: 'escolha'; chave: string }
  | { regra: 'numero'; mapa: MapaNumerico; chave: string }
  | { regra: 'cartaoAtivo'; cartaoId: string }
  | { regra: 'cartao'; aba: string; trilha: string[] }
  | { regra: 'ordemDosCartoes'; aba: string; trilha: string[] }
  | { regra: 'campoDoCartao'; aba: string; trilha: string[]; campo: CampoSimplesDoCartao }
  | { regra: 'imagemDoCartao'; aba: string; trilha: string[] }
  | { regra: 'mecanicaDoCartao'; aba: string; trilha: string[] }
  | { regra: 'alcanceDoCartao'; aba: string; trilha: string[] }
  | { regra: 'ocultaDoCartao'; aba: string; trilha: string[]; campo: CampoDeOculta }
  | { regra: 'textoDoCartao'; aba: string; trilha: string[]; campoId: string }
  | { regra: 'vaga'; vagaId: string }
  | { regra: 'quantidade'; vagaId: string }
  | { regra: 'campoDoItem'; vagaId: string; campo: CampoDoItem }
  | { regra: 'moedas' }
  | { regra: 'dbt'; campo: CampoDaFichaDBT }
  | { regra: 'npcDoDbt' }
  | { regra: 'doMestre'; campo: CampoDoMestre }
  | { regra: 'ocultas' }
  | { regra: 'documento'; docId: string }

function alvoNaLista(aba: string, dono: readonly string[], resto: readonly string[]): Alvo | null {
  if (resto.length === 0) return null
  const [primeiro, ...depois] = resto
  if (primeiro === ORDEM) return depois.length === 0 ? { regra: 'ordemDosCartoes', aba, trilha: [...dono] } : null
  if (primeiro.startsWith('#')) return null
  const trilha = [...dono, primeiro]
  if (depois.length === 0) return { regra: 'cartao', aba, trilha }
  const [campo, ...mais] = depois
  if (campo === 'subcartoes') return alvoNaLista(aba, trilha, mais)
  if (campo === 'campos') return mais.length === 1 ? { regra: 'textoDoCartao', aba, trilha, campoId: mais[0] } : null
  if (mais.length > 0) return null
  if (campo === 'imagem') return { regra: 'imagemDoCartao', aba, trilha }
  if (campo === 'mecanica') return { regra: 'mecanicaDoCartao', aba, trilha }
  if (campo === 'alcance') return { regra: 'alcanceDoCartao', aba, trilha }
  if (campo === 'oculta' || campo === 'revelaAoUsar') return { regra: 'ocultaDoCartao', aba, trilha, campo }
  return ehCampoSimplesDoCartao(campo) ? { regra: 'campoDoCartao', aba, trilha, campo } : null
}

function alvoNaMochila(resto: readonly string[]): Alvo | null {
  if (resto.length === 0 || resto.length > 2) return null
  const [vagaId, campo] = resto
  if (resto.length === 1) return { regra: 'vaga', vagaId }
  if (campo === 'quantidade') return { regra: 'quantidade', vagaId }
  return ehCampoDoItem(campo) ? { regra: 'campoDoItem', vagaId, campo } : null
}

function alvoNoDbt(resto: readonly string[]): Alvo | null {
  if (resto.length !== 1) return null
  const campo = resto[0]
  if (campo === 'npc') return { regra: 'npcDoDbt' }
  return ehCampoDbt(campo) ? { regra: 'dbt', campo } : null
}

/** Para onde o caminho aponta na tabela 4.7; `null` = fora dela (não é lista, segmento torto, chave proibida, campo que não existe). */
export function alvoDoCaminho(caminho: unknown): Alvo | null {
  if (!ehCaminho(caminho)) return null
  if (caminho.length === 0) return { regra: 'ficha' }
  const [topo, ...resto] = caminho
  const umaChave = resto.length === 1 ? resto[0] : undefined
  switch (topo) {
    case 'nome':
    case 'descricao':
      return resto.length === 0 ? { regra: 'texto', campo: topo } : null
    case 'retrato':
      return resto.length === 0 ? { regra: 'retrato' } : null
    case 'moedas':
      return resto.length === 0 ? { regra: 'moedas' } : null
    case 'ocultas':
      return resto.length === 0 ? { regra: 'ocultas' } : null
    case 'etiquetas':
      return umaChave === undefined ? null : { regra: 'etiqueta', chave: umaChave }
    case 'escolhas':
      return umaChave === undefined ? null : { regra: 'escolha', chave: umaChave }
    case 'cartoesAtivos':
      return umaChave === undefined ? null : { regra: 'cartaoAtivo', cartaoId: umaChave }
    case 'abas':
      return resto.length >= 2 ? alvoNaLista(resto[0], [], resto.slice(1)) : null
    case 'mochila':
      return alvoNaMochila(resto)
    case 'dbt':
      return alvoNoDbt(resto)
    case 'documentos':
      // O id na forma dos do app (`ehIdDeDocumento`), mais estreita que a do segmento: sem `:`, `.` nem `#`.
      return umaChave !== undefined && ehIdDeDocumento(umaChave) ? { regra: 'documento', docId: umaChave } : null
    default:
      if (ehMapaNumerico(topo)) return umaChave === undefined ? null : { regra: 'numero', mapa: topo, chave: umaChave }
      if (ehCampoDoMestre(topo)) return resto.length === 0 ? { regra: 'doMestre', campo: topo } : null
      return null
  }
}

/**
 * Quem pode escrever no caminho, olhando só o caminho; `null` = fora da
 * tabela. Serve para a tela (mostrar ou não o controle). A permissão de uma
 * mudança é `quemEscreveAMudanca`, que olha também o valor.
 */
export function quemEscreve(caminho: unknown): QuemEscreve | null {
  const alvo = alvoDoCaminho(caminho)
  return alvo === null ? null : quemEscreveNoAlvo(alvo)
}

/** A regra da tabela, mais o campo da vaga que é só do mestre (`CAMPOS_DO_ITEM_DO_MESTRE`). */
function quemEscreveNoAlvo(alvo: Alvo): QuemEscreve {
  if (alvo.regra === 'campoDoItem' && CAMPOS_DO_ITEM_DO_MESTRE.has(alvo.campo)) return 'mestre'
  if (alvo.regra === 'campoDoCartao' && CAMPOS_DO_CARTAO_DO_MESTRE.has(alvo.campo)) return 'mestre'
  return ESQUEMA_DO_CAMINHO[alvo.regra].quem
}

/**
 * Quem pode fazer a mudança: o caminho e, no criar de cartão, o que vai
 * dentro. Imagem é só do mestre na v1 (12.4), então o cartão novo que já
 * traz imagem, nele ou num subcartão, também é só do mestre — senão bastaria
 * apagar o próprio cartão e criar de novo com outra imagem. É esta que a
 * permissão (servidor e emissor) usa; `null` = fora da tabela.
 */
export function quemEscreveAMudanca(m: Pick<Mudanca, 'caminho' | 'acao' | 'valor'>): QuemEscreve | null {
  const alvo = alvoDoCaminho(m.caminho)
  if (alvo === null) return null
  if (alvo.regra === 'cartao' && m.acao === 'criar' && cartaoTrazDoMestre(m.valor)) return 'mestre'
  if (alvo.regra === 'vaga' && m.acao === 'criar' && vagaTrazDoMestre(m.valor)) return 'mestre'
  return quemEscreveNoAlvo(alvo)
}

/** A vaga nova, como veio, já traz o que só o mestre grava (`itemId`, `efeitoResumo`): senão bastaria criá-la com eles. */
function vagaTrazDoMestre(valor: unknown): boolean {
  return ehRegistro(valor) && [...CAMPOS_DO_ITEM_DO_MESTRE].some((campo) => Object.hasOwn(valor, campo))
}

/**
 * O cartão como veio (antes do leitor) ou algum subcartão dele traz o que só o
 * mestre grava: imagem, ou a `mecanica` que vale na batalha (o dono só propõe).
 * Sem isso bastaria apagar o próprio cartão e criar de novo com outra. Fundo
 * demais conta como sim: na dúvida, só o mestre.
 */
function cartaoTrazDoMestre(valor: unknown, profundidade = 0): boolean {
  if (profundidade > PROFUNDIDADE_MAX) return true
  if (!ehRegistro(valor)) return false
  const imagem = proprio(valor, 'imagem')
  if (imagem !== undefined && imagem !== null) return true
  // Fase B do alcance: o `alcance` do cartão é regra do mestre, como a `mecanica`.
  if (proprio(valor, 'mecanica') !== undefined || proprio(valor, 'alcance') !== undefined) return true
  // ARMAS-FONTE-UNICA §8: o cartão que já nasce ligado ao Acervo escolheria a regra do livro que o host copia.
  if ([...CAMPOS_DO_CARTAO_DO_MESTRE].some((campo) => proprio(valor, campo) !== undefined)) return true
  // Fatia C7: o cartão que já nasce oculto também é do mestre (o jogador não esconde nada de si).
  if (proprio(valor, 'oculta') !== undefined || proprio(valor, 'revelaAoUsar') !== undefined) return true
  const subcartoes = proprio(valor, 'subcartoes')
  return Array.isArray(subcartoes) && Array.from(subcartoes).some((sub: unknown) => cartaoTrazDoMestre(sub, profundidade + 1))
}

// ───────────────────────────────────────────────────────────────────────────
// Etiqueta: texto livre ("Chapéu de Palha") não cabe no segmento
// ───────────────────────────────────────────────────────────────────────────

const FNV_PRIMO = 0x01000193
const FNV_BASE = 0x811c9dc5
/** Segunda base, para 64 bits de chave com duas passadas de 32: com até 30 etiquetas, colisão não acontece na prática. */
const FNV_BASE_2 = 0x2b4e8f13

function fnv1a(texto: string, base: number): string {
  let hash = base
  for (let indice = 0; indice < texto.length; indice++) {
    hash ^= texto.charCodeAt(indice)
    hash = Math.imul(hash, FNV_PRIMO)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/**
 * O segmento de uma etiqueta. A tabela 4.7 diz `['etiquetas', etiqueta]`, mas
 * a etiqueta tem acento e espaço, que o segmento não aceita: o caminho leva o
 * hash do texto, e o `criar` leva o texto no valor (o servidor confere que batem).
 */
export function chaveDaEtiqueta(etiqueta: string): string {
  return `et_${fnv1a(etiqueta, FNV_BASE)}${fnv1a(etiqueta, FNV_BASE_2)}`
}

// ───────────────────────────────────────────────────────────────────────────
// Leitura da mudança: caminho + ação + valor já com o tipo do app
// ───────────────────────────────────────────────────────────────────────────

export type MudancaNoCartao =
  | { campo: 'nome'; valor: string }
  | { campo: 'aMao'; valor: true | undefined }
  | { campo: 'extras'; valor: CampoExtra[] }
  | { campo: 'modificadores'; valor: Modificador[] }
  | { campo: 'atributos'; valor: string[] }
  | { campo: 'mecanicaProposta'; valor: MecanicaGuardada | undefined }
  /** Construtor C8: a arma padrão da ficha (o dono ou o mestre marcam). */
  | { campo: 'armaPadrao'; valor: true | undefined }
  /** Fase 5 (coisa x regra): a coisa do Acervo de que o cartão da arma é a regra. */
  | { campo: 'itemId'; valor: string | undefined }
  /** D1 da auditoria de 16/11: o tipo de bala ligado à mochila só pelo nome (`CartaoDaFicha.municaoPeloNome`). */
  | { campo: 'municaoPeloNome'; valor: true | undefined }
  /** Sistema de itens refeito (E1): a conversão já levou o cartão para a mochila (`CartaoDaFicha.naMochila`). */
  | { campo: 'naMochila'; valor: true | undefined }
  /** Fase B2 dos requisitos: o bloco (`lerRequisitos`), as marcas (`lerMarcas`) e a definição do acumulador (`lerAcumulador`). */
  | { campo: 'requisitos'; valor: RequisitosGuardados | undefined }
  | { campo: 'marcas'; valor: string[] | undefined }
  | { campo: 'acumulador'; valor: AcumuladorGuardado | undefined }

export type MudancaDoMestre =
  | { campo: 'dono'; valor: string | undefined }
  | { campo: 'combate'; valor: MarcaDeCombate | undefined }
  | { campo: 'soCenario'; valor: true | undefined }
  | { campo: 'nomeDoJogador'; valor: string | undefined }
  | { campo: 'notaDoMestre'; valor: string | undefined }

/** A mudança conferida, com o valor no tipo do app: `aplicar` não precisa de cast. */
export type MudancaLida =
  | { regra: 'ficha'; acao: 'criar'; doc: Personagem }
  | { regra: 'ficha'; acao: 'apagar' }
  | { regra: 'texto'; campo: 'nome' | 'descricao'; valor: string }
  | { regra: 'retrato'; valor: string | null }
  | { regra: 'etiqueta'; acao: 'criar'; chave: string; texto: string }
  | { regra: 'etiqueta'; acao: 'apagar'; chave: string }
  | { regra: 'escolha'; chave: string; valor: string | undefined }
  | { regra: 'numero'; mapa: MapaNumerico; chave: string; valor: number | undefined }
  | { regra: 'cartaoAtivo'; cartaoId: string; valor: boolean }
  | { regra: 'cartao'; acao: 'criar'; aba: string; trilha: string[]; cartao: CartaoDaFicha }
  | { regra: 'cartao'; acao: 'apagar'; aba: string; trilha: string[] }
  | { regra: 'ordemDosCartoes'; aba: string; trilha: string[]; ids: string[] }
  | { regra: 'campoDoCartao'; aba: string; trilha: string[]; mudar: MudancaNoCartao }
  | { regra: 'imagemDoCartao'; aba: string; trilha: string[]; valor: string | null }
  | { regra: 'mecanicaDoCartao'; aba: string; trilha: string[]; valor: MecanicaGuardada | undefined }
  | { regra: 'alcanceDoCartao'; aba: string; trilha: string[]; valor: AlcanceGuardado | undefined }
  | { regra: 'ocultaDoCartao'; aba: string; trilha: string[]; campo: CampoDeOculta; valor: true | undefined }
  | { regra: 'textoDoCartao'; aba: string; trilha: string[]; campoId: string; valor: string | undefined }
  | { regra: 'vaga'; acao: 'criar'; item: CarriedItem }
  | { regra: 'vaga'; acao: 'apagar'; vagaId: string }
  | { regra: 'quantidade'; vagaId: string; acao: 'somar'; delta: number }
  | { regra: 'quantidade'; vagaId: string; acao: 'definir'; valor: number }
  | { regra: 'campoDoItem'; vagaId: string; campo: CampoDoItem; valor: Json | undefined }
  | { regra: 'moedas'; acao: 'somar'; delta: number }
  | { regra: 'moedas'; acao: 'definir'; valor: number }
  | { regra: 'dbt'; campo: CampoDaFichaDBT; valor: Json | undefined }
  | { regra: 'doMestre'; mudar: MudancaDoMestre }
  | { regra: 'ocultas'; valor: Record<string, number> | undefined }
  /** Sem valor, a linha sai da lista. */
  | { regra: 'documento'; docId: string; valor: DocumentoNaFicha | undefined }

export interface RecusaDoEsquema {
  ok: false
  motivo: MotivoNegado
  /** Em português, para a tela ("Texto grande demais: máximo 16 KiB"). */
  detalhe: string
}

/** `mudanca`: a mudança conferida e tipada, já sem o envelope da op — o que vem do fio passa a ter tipo sem cast. */
export type LeituraDaMudanca = { ok: true; lida: MudancaLida; mudanca: Mudanca } | RecusaDoEsquema

type Leitura = { ok: true; lida: MudancaLida } | RecusaDoEsquema

function recusa(motivo: MotivoNegado, detalhe: string): RecusaDoEsquema {
  return { ok: false, motivo, detalhe }
}

function aceita(lida: MudancaLida): Leitura {
  return { ok: true, lida }
}

const FORA_DO_FORMATO = 'Valor fora do formato deste campo'
const IMAGEM_FORA_DA_MIDIA = 'Imagem que não é da mídia da mesa'

/**
 * A imagem que a op aceita (decisão Si7, §11): só a referência `midia:` ou
 * nenhuma. A foto embutida de antes (data URL, que a ficha do disco ainda lê)
 * não viaja na op: a publicação (A6/W3) a converte em `midia:` antes.
 */
function imagemDaOp(valor: unknown): valor is string | null {
  return valor === null || ehRefDeMidia(valor)
}

/** O cartão ou algum subcartão dele traz imagem que a op não aceita. */
function cartaoComImagemForaDaMidia(cartao: CartaoDaFicha): boolean {
  return !imagemDaOp(cartao.imagem) || cartao.subcartoes.some(cartaoComImagemForaDaMidia)
}

/** O retrato ou a imagem de algum cartão (em qualquer aba e nível) é das que a op não aceita. */
function fichaComImagemForaDaMidia(doc: Personagem): boolean {
  return !imagemDaOp(doc.retrato) || Object.values(doc.abas).some((cartoes) => cartoes.some(cartaoComImagemForaDaMidia))
}

/** O último id da trilha: o cartão alvo. */
function ultimo(trilha: readonly string[]): string | undefined {
  return trilha[trilha.length - 1]
}

/**
 * Confere uma mudança contra a tabela 4.7, sem olhar a ficha: forma,
 * segmento, campo, ação, tipo e teto. O que depende da ficha (o cartão
 * existe? a soma passa do teto?) é conferido em `aplicar`. Recebe `unknown`
 * porque o servidor passa por aqui o que veio do fio: op torta (caminho que
 * não é lista, ação que não existe, nem objeto) vira recusa, nunca erro que
 * derrube o lote.
 */
export function lerMudanca(entrada: unknown): LeituraDaMudanca {
  const forma = formaDaMudanca(entrada)
  if (!forma.ok) return forma
  const leitura = lerConferida(forma.mudanca)
  return leitura.ok ? { ok: true, lida: leitura.lida, mudanca: forma.mudanca } : leitura
}

/** A forma da mudança, campo a campo, com a cópia tipada (só os campos da mudança, sem o envelope da op). */
function formaDaMudanca(entrada: unknown): { ok: true; mudanca: Mudanca } | RecusaDoEsquema {
  if (!ehRegistro(entrada)) return recusa('fora-do-esquema', 'Mudança fora do formato')
  const fichaId = proprio(entrada, 'fichaId')
  const caminho = proprio(entrada, 'caminho')
  const acao = proprio(entrada, 'acao')
  const valor = proprio(entrada, 'valor')
  const delta = proprio(entrada, 'delta')
  const atomico = proprio(entrada, 'atomico')
  if (!segmentoValido(fichaId)) return recusa('fora-do-esquema', 'Ficha sem id válido')
  if (!ehCaminho(caminho)) return recusa('fora-do-esquema', 'Campo fora da tabela do Lobby')
  if (typeof acao !== 'string' || !ehAcao(acao)) return recusa('fora-do-esquema', 'Ação que não existe')
  if (delta !== undefined && typeof delta !== 'number') return recusa('fora-do-esquema', 'A soma leva só um número inteiro')
  if (atomico !== undefined && atomico !== true) return recusa('fora-do-esquema', 'Tudo ou nada fora do formato')
  const mudanca: Mudanca = { fichaId, caminho: [...caminho], acao }
  if (valor !== undefined) {
    if (!ehJson(valor)) return recusa('fora-do-esquema', problemaNoValor(valor) ?? 'Valor que não é JSON')
    mudanca.valor = valor
  }
  if (delta !== undefined) mudanca.delta = delta
  if (atomico === true) mudanca.atomico = true
  return { ok: true, mudanca }
}

function lerConferida(m: Mudanca): Leitura {
  const alvo = alvoDoCaminho(m.caminho)
  if (alvo === null) return recusa('fora-do-esquema', 'Campo fora da tabela do Lobby')
  const regra = ESQUEMA_DO_CAMINHO[alvo.regra]
  if (!regra.acoes.includes(m.acao)) return recusa('fora-do-esquema', `A ação "${m.acao}" não vale em ${regra.caminho}`)
  if (m.acao === 'somar') {
    if (m.valor !== undefined || typeof m.delta !== 'number' || !Number.isSafeInteger(m.delta)) return recusa('fora-do-esquema', 'A soma leva só um número inteiro')
    return lerSoma(alvo, m.delta)
  }
  if (m.delta !== undefined) return recusa('fora-do-esquema', 'Só a soma leva número a somar')
  if (m.acao === 'apagar' && m.valor !== undefined) return recusa('fora-do-esquema', 'Apagar não leva valor')
  return lerNoAlvo(m, alvo)
}

function lerSoma(alvo: Alvo, delta: number): Leitura {
  if (alvo.regra === 'quantidade') {
    if (Math.abs(delta) > ITEM_QUANTIDADE_MAX) return recusa('acima-do-teto', `Quantidade grande demais: máximo ${ITEM_QUANTIDADE_MAX}`)
    return aceita({ regra: 'quantidade', vagaId: alvo.vagaId, acao: 'somar', delta })
  }
  if (alvo.regra === 'moedas') {
    if (Math.abs(delta) > MOEDAS_MAX) return recusa('acima-do-teto', `Moedas demais: máximo ${MOEDAS_MAX}`)
    return aceita({ regra: 'moedas', acao: 'somar', delta })
  }
  return recusa('fora-do-esquema', 'Este campo não soma')
}

function lerNoAlvo(m: Mudanca, alvo: Alvo): Leitura {
  const valor = m.valor
  switch (alvo.regra) {
    case 'ficha':
      return lerFicha(m)
    case 'texto':
      return lerTexto(alvo.campo, valor)
    case 'retrato':
      return imagemDaOp(valor) ? aceita({ regra: 'retrato', valor }) : recusa('fora-do-esquema', IMAGEM_FORA_DA_MIDIA)
    case 'etiqueta':
      return lerEtiqueta(m.acao, alvo.chave, valor)
    case 'escolha':
      if (valor !== undefined && typeof valor !== 'string') return recusa('fora-do-esquema', FORA_DO_FORMATO)
      if (valor !== undefined && valor.length > TETOS_DO_CAMINHO.escolha) return recusa('acima-do-teto', `Texto grande demais: máximo ${TETOS_DO_CAMINHO.escolha} letras`)
      return aceita({ regra: 'escolha', chave: alvo.chave, valor })
    case 'numero':
      if (valor !== undefined && (typeof valor !== 'number' || !Number.isFinite(valor))) return recusa('fora-do-esquema', 'Esperava um número')
      if (valor !== undefined && Math.abs(valor) > TETOS_DO_CAMINHO.numero) return recusa('acima-do-teto', 'Número grande demais: máximo 10.000.000')
      return aceita({ regra: 'numero', mapa: alvo.mapa, chave: alvo.chave, valor })
    case 'cartaoAtivo':
      return typeof valor === 'boolean' ? aceita({ regra: 'cartaoAtivo', cartaoId: alvo.cartaoId, valor }) : recusa('fora-do-esquema', 'Esperava ligado ou desligado')
    case 'cartao':
      return m.acao === 'criar' ? lerCartaoNovo(alvo.aba, alvo.trilha, valor) : aceita({ regra: 'cartao', acao: 'apagar', aba: alvo.aba, trilha: alvo.trilha })
    case 'ordemDosCartoes':
      return lerOrdem(alvo.aba, alvo.trilha, valor)
    case 'campoDoCartao':
      return lerCampoDoCartao(alvo.aba, alvo.trilha, alvo.campo, valor)
    case 'imagemDoCartao':
      return imagemDaOp(valor)
        ? aceita({ regra: 'imagemDoCartao', aba: alvo.aba, trilha: alvo.trilha, valor })
        : recusa('fora-do-esquema', IMAGEM_FORA_DA_MIDIA)
    case 'mecanicaDoCartao':
      return lerMecanicaDoCartao(alvo.aba, alvo.trilha, valor)
    case 'alcanceDoCartao':
      return lerAlcanceDoCartao(alvo.aba, alvo.trilha, valor)
    case 'ocultaDoCartao':
      return valor === undefined || valor === true
        ? aceita({ regra: 'ocultaDoCartao', aba: alvo.aba, trilha: alvo.trilha, campo: alvo.campo, valor })
        : recusa('fora-do-esquema', FORA_DO_FORMATO)
    case 'textoDoCartao':
      if (valor !== undefined && typeof valor !== 'string') return recusa('fora-do-esquema', FORA_DO_FORMATO)
      if (valor !== undefined && bytesDoTexto(valor) > TETOS_DO_CAMINHO.campoDoCartaoBytes) return recusa('acima-do-teto', 'Texto grande demais: máximo 8 KiB')
      return aceita({ regra: 'textoDoCartao', aba: alvo.aba, trilha: alvo.trilha, campoId: alvo.campoId, valor })
    case 'vaga':
      return m.acao === 'criar' ? lerItemNovo(alvo.vagaId, valor) : aceita({ regra: 'vaga', acao: 'apagar', vagaId: alvo.vagaId })
    case 'quantidade':
      // Sem valor = 1, o ausente (`quantidadeDe`): é a volta da primeira soma numa vaga que não tinha quantidade (§5.3).
      return lerQuantidade(alvo.vagaId, valor === undefined ? 1 : valor)
    case 'campoDoItem':
      return lerCampoDoItem(alvo.vagaId, alvo.campo, valor)
    case 'moedas':
      // Sem valor = 0, o ausente (`Personagem.moedas`): é a volta do primeiro ganho de moedas (§5.3).
      return lerMoedas(valor === undefined ? 0 : valor)
    case 'dbt':
      return lerCampoDbt(alvo.campo, valor)
    case 'npcDoDbt':
      return lerCampoDbt('npc', valor)
    case 'doMestre':
      return lerDoMestre(m.fichaId, alvo.campo, valor)
    case 'ocultas':
      return lerOcultas(valor)
    case 'documento':
      return lerLinhaDeDocumento(alvo.docId, valor)
  }
}

/**
 * Uma linha da lista de documentos pelo leitor da ficha (`lerDocumentoNaFicha`):
 * o que ele não guardaria igual (título com espaço na ponta ou acima de 60
 * letras, `de` vazio, papel que não existe, chave a mais) é recusado. Os tetos
 * do leitor deixam a linha bem abaixo do teto da op. Sem valor, a linha sai.
 */
function lerLinhaDeDocumento(docId: string, valor: Json | undefined): Leitura {
  if (valor === undefined) return aceita({ regra: 'documento', docId, valor: undefined })
  const linha = lerDocumentoNaFicha(valor)
  if (linha === null || !jsonIgual(linha, valor)) return recusa('fora-do-esquema', 'Documento fora do formato da ficha')
  if (linha.docId !== docId) return recusa('fora-do-esquema', 'O documento não bate com o caminho')
  return aceita({ regra: 'documento', docId, valor: linha })
}

/** A contagem "???" por aba (fatia C7) pelo leitor do disco: o que ele não guardaria igual é recusado. */
function lerOcultas(valor: Json | undefined): Leitura {
  if (valor === undefined) return aceita({ regra: 'ocultas', valor: undefined })
  const lido = ocultasDoArquivo(valor).ocultas
  if (lido === undefined || !jsonIgual(lido, valor)) return recusa('fora-do-esquema', FORA_DO_FORMATO)
  return aceita({ regra: 'ocultas', valor: lido })
}

function lerQuantidade(vagaId: string, valor: Json): Leitura {
  if (typeof valor !== 'number' || !Number.isSafeInteger(valor) || valor < 1) return recusa('fora-do-esquema', 'Quantidade inteira de 1 para cima')
  if (valor > ITEM_QUANTIDADE_MAX) return recusa('acima-do-teto', `Quantidade grande demais: máximo ${ITEM_QUANTIDADE_MAX}`)
  return aceita({ regra: 'quantidade', vagaId, acao: 'definir', valor })
}

function lerMoedas(valor: Json): Leitura {
  if (typeof valor !== 'number' || !Number.isSafeInteger(valor) || valor < 0) return recusa('fora-do-esquema', 'Moedas: inteiro de 0 para cima')
  if (valor > MOEDAS_MAX) return recusa('acima-do-teto', `Moedas demais: máximo ${MOEDAS_MAX}`)
  return aceita({ regra: 'moedas', acao: 'definir', valor })
}

function lerFicha(m: Mudanca): Leitura {
  if (m.acao === 'apagar') return aceita({ regra: 'ficha', acao: 'apagar' })
  if (!ehRegistro(m.valor)) return recusa('fora-do-esquema', 'Ficha que não é ficha')
  if (bytesDoJson(m.valor) > TETOS_DO_CAMINHO.docBytes) return recusa('doc-grande', 'Ficha grande demais: máximo 256 KiB')
  // EFEITO DO ITEM (Fase 7, decisão C8): a ficha inteira sobe sem as peças, como a vaga nova (`diferencas`
  // as tira). Olha o que veio do fio, não o lido: a peça torta que o leitor tiraria ficaria no log da op.
  if (fichaTrazPecasDoEfeito(m.valor)) return recusa('fora-do-esquema', EFEITO_FICA_NO_APP)
  // Só o mestre cria ficha: o leitor do disco normaliza (nome aparado, campo torto fora), como ao abrir a pasta.
  const doc = personagemDoArquivo(m.valor)
  if (doc === null || doc.id !== m.fichaId) return recusa('fora-do-esquema', 'A ficha não bate com o id da op')
  // Si7 também na ficha inteira: o leitor do disco ainda aceita a foto embutida, e ela no doc do servidor
  // deixaria sem volta o desfazer de qualquer mudança sobre ela (a volta passa de novo por `lerMudanca`).
  if (fichaComImagemForaDaMidia(doc)) return recusa('fora-do-esquema', IMAGEM_FORA_DA_MIDIA)
  return aceita({ regra: 'ficha', acao: 'criar', doc })
}

/** Alguma vaga da mochila, como veio do fio, traz a chave `efeito` (as peças), mesmo torta. */
function fichaTrazPecasDoEfeito(valor: Readonly<Record<string, unknown>>): boolean {
  const mochila = proprio(valor, 'mochila')
  return Array.isArray(mochila) && Array.from(mochila).some((vaga: unknown) => ehRegistro(vaga) && Object.hasOwn(vaga, 'efeito'))
}

function lerTexto(campo: 'nome' | 'descricao', valor: Json | undefined): Leitura {
  if (typeof valor !== 'string') return recusa('fora-do-esquema', 'Esperava texto')
  if (campo === 'nome') {
    if (valor.trim() === '') return recusa('fora-do-esquema', 'O nome não pode ficar vazio')
    if (valor.length > TETOS_DO_CAMINHO.nome) return recusa('acima-do-teto', `Nome grande demais: máximo ${TETOS_DO_CAMINHO.nome} letras`)
  } else if (bytesDoTexto(valor) > TETOS_DO_CAMINHO.descricaoBytes) {
    return recusa('acima-do-teto', 'Texto grande demais: máximo 16 KiB')
  }
  return aceita({ regra: 'texto', campo, valor })
}

function lerEtiqueta(acao: Acao, chave: string, valor: Json | undefined): Leitura {
  if (acao === 'apagar') return aceita({ regra: 'etiqueta', acao: 'apagar', chave })
  if (typeof valor !== 'string' || valor.trim() === '') return recusa('fora-do-esquema', 'Etiqueta sem texto')
  if (valor.length > TETOS_DO_CAMINHO.etiqueta) return recusa('acima-do-teto', `Etiqueta grande demais: máximo ${TETOS_DO_CAMINHO.etiqueta} letras`)
  if (chaveDaEtiqueta(valor) !== chave) return recusa('fora-do-esquema', 'A etiqueta não bate com o caminho')
  return aceita({ regra: 'etiqueta', acao: 'criar', chave, texto: valor })
}

function lerOrdem(aba: string, trilha: string[], valor: Json | undefined): Leitura {
  if (!Array.isArray(valor)) return recusa('fora-do-esquema', 'A ordem é uma lista de ids')
  if (valor.length > TETOS_DO_CAMINHO.idsNaOrdem) return recusa('acima-do-teto', `Cartões demais: máximo ${TETOS_DO_CAMINHO.idsNaOrdem}`)
  const ids = valor.filter(segmentoValido)
  if (ids.length !== valor.length || new Set(ids).size !== ids.length) return recusa('fora-do-esquema', 'A ordem tem id torto ou repetido')
  return aceita({ regra: 'ordemDosCartoes', aba, trilha, ids })
}

// ── Cartão: o leitor do disco é o juiz ──────────────────────────────────────

const ABA_DE_LEITURA = 'leitura'
const CARTAO_DE_LEITURA: CartaoDaFicha = { id: 'leitura', nome: 'leitura', campos: {}, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [] }

/** O cartão como `personagemDoArquivo` o lê (o leitor de cartão não é exportado); `null` = o leitor não aceita. */
function cartaoPeloLeitor(valor: unknown): CartaoDaFicha | null {
  const lido = personagemDoArquivo({ id: ABA_DE_LEITURA, abas: { [ABA_DE_LEITURA]: [valor] } })
  if (lido === null) return null
  return proprio(lido.abas, ABA_DE_LEITURA)?.[0] ?? null
}

/** O cartão tem de ser endereçável por caminho: ids e chaves de campo no formato do segmento, subcartões sem id repetido. */
function problemaDeEndereco(cartao: CartaoDaFicha): string | null {
  if (!segmentoValido(cartao.id) || cartao.id.startsWith('#')) return 'Cartão com id torto'
  if (!Object.keys(cartao.campos).every(segmentoValido)) return 'Campo do cartão com chave torta'
  if (cartao.nome.length > TETOS_DO_CAMINHO.nome) return 'Nome do cartão grande demais'
  if (new Set(cartao.subcartoes.map((sub) => sub.id)).size !== cartao.subcartoes.length) return 'Subcartão com id repetido'
  for (const sub of cartao.subcartoes) {
    const problema = problemaDeEndereco(sub)
    if (problema !== null) return problema
  }
  return null
}

function lerCartaoNovo(aba: string, trilha: string[], valor: Json | undefined): Leitura {
  const cartao = cartaoPeloLeitor(valor)
  if (cartao === null || !jsonIgual(cartao, valor)) return recusa('fora-do-esquema', 'Cartão fora do formato da ficha')
  if (cartao.id !== ultimo(trilha)) return recusa('fora-do-esquema', 'O cartão não bate com o caminho')
  const problema = problemaDeEndereco(cartao)
  if (problema !== null) return recusa('fora-do-esquema', problema)
  if (cartaoComImagemForaDaMidia(cartao)) return recusa('fora-do-esquema', IMAGEM_FORA_DA_MIDIA)
  if (bytesDoJson(valor) > TETOS_DO_CAMINHO.cartaoBytes) return recusa('acima-do-teto', 'Cartão grande demais: máximo 32 KiB')
  return aceita({ regra: 'cartao', acao: 'criar', aba, trilha, cartao })
}

function mudancaNoCartao(campo: CampoSimplesDoCartao, valor: Json | undefined): MudancaNoCartao | null {
  const lido = cartaoPeloLeitor({ ...CARTAO_DE_LEITURA, [campo]: valor })
  if (lido === null || !jsonIgual(lido[campo], valor)) return null
  switch (campo) {
    case 'nome':
      return { campo, valor: lido.nome }
    case 'aMao':
      return { campo, valor: lido.aMao }
    case 'extras':
      return { campo, valor: lido.extras }
    case 'modificadores':
      return { campo, valor: lido.modificadores }
    case 'atributos':
      return { campo, valor: lido.atributos }
    case 'mecanicaProposta':
      return { campo, valor: lido.mecanicaProposta }
    case 'armaPadrao':
      return { campo, valor: lido.armaPadrao }
    case 'itemId':
      return { campo, valor: lido.itemId }
    case 'municaoPeloNome':
      return { campo, valor: lido.municaoPeloNome }
    case 'naMochila':
      return { campo, valor: lido.naMochila }
    case 'requisitos':
      return { campo, valor: lido.requisitos }
    case 'marcas':
      return { campo, valor: lido.marcas }
    case 'acumulador':
      return { campo, valor: lido.acumulador }
  }
}

function lerCampoDoCartao(aba: string, trilha: string[], campo: CampoSimplesDoCartao, valor: Json | undefined): Leitura {
  const mudar = mudancaNoCartao(campo, valor)
  if (mudar === null) return recusa('fora-do-esquema', FORA_DO_FORMATO)
  if (mudar.campo === 'nome' && mudar.valor.length > TETOS_DO_CAMINHO.nome) return recusa('acima-do-teto', `Nome grande demais: máximo ${TETOS_DO_CAMINHO.nome} letras`)
  if (bytesDoJson(valor) > TETOS_DO_CAMINHO.cartaoBytes) return recusa('acima-do-teto', 'Cartão grande demais: máximo 32 KiB')
  return aceita({ regra: 'campoDoCartao', aba, trilha, mudar })
}

/**
 * A mecânica que vale (só o mestre): o leitor do disco é o juiz, como no resto
 * do cartão. Ele guarda opaca a mecânica torta ou de app mais novo (quem a
 * confere é `lerMecanica`, na batalha), e tira a que não é objeto ou passa do teto.
 */
function lerMecanicaDoCartao(aba: string, trilha: string[], valor: Json | undefined): Leitura {
  const lido = cartaoPeloLeitor({ ...CARTAO_DE_LEITURA, mecanica: valor })
  if (lido === null || !jsonIgual(lido.mecanica, valor)) return recusa('fora-do-esquema', FORA_DO_FORMATO)
  return aceita({ regra: 'mecanicaDoCartao', aba, trilha, valor: lido.mecanica })
}

/** Fase B do alcance: a forma do alcance do cartão (só o mestre), pelo mesmo juiz: o leitor guarda opaca a forma com `tipo` e tira o resto. */
function lerAlcanceDoCartao(aba: string, trilha: string[], valor: Json | undefined): Leitura {
  const lido = cartaoPeloLeitor({ ...CARTAO_DE_LEITURA, alcance: valor })
  if (lido === null || !jsonIgual(lido.alcance, valor)) return recusa('fora-do-esquema', FORA_DO_FORMATO)
  return aceita({ regra: 'alcanceDoCartao', aba, trilha, valor: lido.alcance })
}

// ── Item da mochila: `readCarriedItems` é o juiz ────────────────────────────

/** O item como a mochila do disco o lê; `null` = o leitor não aceita. */
export function itemPeloLeitor(valor: unknown): CarriedItem | null {
  return readCarriedItems([valor])?.[0] ?? null
}

function lerItemNovo(vagaId: string, valor: Json | undefined): Leitura {
  const item = itemPeloLeitor(valor)
  if (item === null || !jsonIgual(item, valor)) return recusa('fora-do-esquema', 'Item fora do formato da mochila')
  // EFEITO DO ITEM (Fase 7, decisão C8): as peças nunca vêm pela nuvem; senão o jogador forjaria o efeito que o host executa.
  if (item.efeito !== undefined) return recusa('fora-do-esquema', EFEITO_FICA_NO_APP)
  if (item.id !== vagaId) return recusa('fora-do-esquema', 'O item não bate com o caminho')
  if (bytesDoJson(valor) > TETOS_DO_CAMINHO.itemBytes) return recusa('acima-do-teto', 'Item grande demais: máximo 4 KiB')
  return aceita({ regra: 'vaga', acao: 'criar', item })
}

function lerCampoDoItem(vagaId: string, campo: CampoDoItem, valor: Json | undefined): Leitura {
  // ITEM QUE ILUMINA (25/11/2026): o leitor só guarda o "aceso" na vaga que tem luz (`readCarriedItem`),
  // e a luz está na ficha, não na op — a vaga de teste abaixo não a tem e apagava o `true`, então o
  // Acender do jogador era sempre recusado. Aqui só a forma (`true` ou nada); a vaga inteira, com a
  // luz, o `aplicar` confere contra a ficha (`mudarCampoDoItem`): aceso em vaga sem luz continua fora.
  if (campo === 'acesa') return valor === undefined || valor === true ? aceita({ regra: 'campoDoItem', vagaId, campo, valor }) : recusa('fora-do-esquema', FORA_DO_FORMATO)
  // ARMA PADRÃO (LC-3, bancada do site): o leitor só guarda a marca na vaga EQUIPADA (lib/items.ts), e a vaga de teste
  // não é: a marca do jogador pelo site saía sempre "fora do formato". Aqui só a forma; a vaga inteira, equipada ou
  // não, o `aplicar` confere contra a ficha (`mudarCampoDoItem`), como o "aceso" acima.
  const lido = itemPeloLeitor({ id: 'leitura', nome: 'leitura', ...(campo === 'armaPadrao' ? { equipado: true } : {}), [campo]: valor })
  if (lido === null || !jsonIgual(lido[campo], valor)) return recusa('fora-do-esquema', FORA_DO_FORMATO)
  if (bytesDoJson(valor) > TETOS_DO_CAMINHO.itemBytes) return recusa('acima-do-teto', 'Item grande demais: máximo 4 KiB')
  return aceita({ regra: 'campoDoItem', vagaId, campo, valor })
}

// ── Dragon Ball e campos do mestre ──────────────────────────────────────────

function valorDoTipo(tipo: TipoDoCampoDbt, valor: Json): boolean {
  switch (tipo) {
    case 'texto':
      return typeof valor === 'string'
    case 'numero':
      return typeof valor === 'number'
    case 'lista':
      return Array.isArray(valor)
    case 'registro':
      return ehRegistro(valor)
    case 'textoOuNulo':
      return valor === null || typeof valor === 'string'
    case 'registroOuNulo':
      return valor === null || ehRegistro(valor)
  }
}

/** Só o tipo de topo; o leitor da ficha Dragon Ball confere o resto ao aplicar, contra a ficha de agora. */
function lerCampoDbt(campo: CampoDaFichaDBT, valor: Json | undefined): Leitura {
  // Só o bloco do NPC pode sumir (a ficha de jogador não o tem); os outros campos existem sempre.
  const podeFaltar = campo === 'npc'
  if (valor === undefined ? !podeFaltar : !valorDoTipo(TIPO_DO_CAMPO_DBT[campo], valor)) return recusa('fora-do-esquema', FORA_DO_FORMATO)
  if (bytesDoJson(valor) > TETOS_DO_CAMINHO.docBytes) return recusa('doc-grande', 'Ficha grande demais: máximo 256 KiB')
  return aceita({ regra: 'dbt', campo, valor })
}

/** Campo do mestre pelo leitor do disco: o que ele não guardaria igual (dono torto, nota em branco, força fora do passo) é recusado. */
function mudancaDoMestre(fichaId: string, campo: CampoDoMestre, valor: Json | undefined): MudancaDoMestre | null {
  const lido = personagemDoArquivo({ id: fichaId, [campo]: valor })
  if (lido === null || !jsonIgual(lido[campo], valor)) return null
  switch (campo) {
    case 'dono':
      return { campo, valor: lido.dono }
    case 'combate':
      return { campo, valor: lido.combate }
    case 'soCenario':
      return { campo, valor: lido.soCenario }
    case 'nomeDoJogador':
      return { campo, valor: lido.nomeDoJogador }
    case 'notaDoMestre':
      return { campo, valor: lido.notaDoMestre }
  }
}

function lerDoMestre(fichaId: string, campo: CampoDoMestre, valor: Json | undefined): Leitura {
  const mudar = mudancaDoMestre(fichaId, campo, valor)
  return mudar === null ? recusa('fora-do-esquema', FORA_DO_FORMATO) : aceita({ regra: 'doMestre', mudar })
}
