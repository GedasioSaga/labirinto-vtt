import { NUMERO_DA_FICHA_MAX, type Ajuste } from '../lib/ajusteDaFicha'
import { camposDBTDaRede, ligacaoDoCartaoDoArquivo, mecanicaDoArquivo, mecanicaPropostaDoArquivo, PARTES_DO_AJUSTE, personagemDoArquivo, type CampoExtra, type CamposDaFichaDBT, type CartaoDaFicha, type Modificador, type Personagem } from '../lib/personagem'
import { MULTIPLICA_DA_FORMA_MAX, MULTIPLICA_DA_FORMA_MIN } from '../lib/batalha/mecanica/pecas'
import { CATALOGOS_DO_LIVRO, type ChaveDoCatalogo, type ResumoDoLivro } from '../lib/livroDeRegras'
import { idValido, lerSistemaDeRpg, LIVRO_CAPITULOS_MAX, type SistemaDeRpg } from '../lib/sistemaDeRpg'
import { fitsTokenPhotoSend } from '../lib/tokenPhoto'

/**
 * FICHA DE PERSONAGEM NA MESA (entrega 2 dos sistemas de RPG): as mensagens com
 * que o JOGADOR lê, cria e edita a ficha DELE, e a validação de fronteira de
 * cada uma. Vocabulário: aqui "personagem" é a ficha de personagem; "ficha",
 * no resto do código, é o TOKEN no mapa (`TokenDoPersonagem.tokenId`).
 *
 * Do jogador para o host (teto de `PLAYER_MESSAGE_MAX_BYTES`, 64 KiB, ou o
 * servidor derruba o jogador):
 *  - `personagem.criar`: personagem novo do sistema da aventura, ligado a uma
 *    ficha dele que ainda não tem personagem;
 *  - `personagem.editar`: só as PARTES que mudaram, e cartão sem imagem — a
 *    ficha inteira com retrato e imagens de cartão não caberia;
 *  - `personagem.imagem`: uma imagem por mensagem (o retrato ou a de um
 *    cartão), no mesmo teto da foto do token (`fitsTokenPhotoSend`);
 *  - `personagem.ajustar`: o ajuste rápido (−/+ do HP, a transformação que
 *    liga), com o valor NOVO de cada parte (`lib/ajusteDaFicha.ts`). O host
 *    passa cada um pelas regras de novo e grava o histórico em nome dele.
 *
 * Do host para o jogador (sem teto de tamanho no servidor, mas nada se repete
 * à toa): `rpg.sistema` (a definição do sistema sem o livro de regras, uma vez
 * por conexão e quando muda), `personagens` (os dele, quando algum muda) e `personagem.resultado`
 * (a resposta a cada pedido, pelo `reqId`).
 *
 * Este módulo não importa `protocol.ts`, que importa daqui: o ciclo entre os
 * dois deixaria um deles meio carregado conforme a ordem de import.
 */

/** Mesmo teto de `REQ_ID_MAX_LENGTH` (protocol.ts): ids de pedido e de ficha (token). */
const REQ_ID_MAX = 64
/** Id de personagem e de cartão: o do app tem 41 caracteres (`pers_<uuid>`); o importado do projeto-rpg-v2 pode ser outro. */
export const PERSONAGEM_ID_MAX = 128
/** Nome do personagem: o que aparece no alto da ficha e na lista do mestre. */
export const PERSONAGEM_NOME_MAX = 80
/** Descrição do personagem e texto de cada campo de cartão. */
export const PERSONAGEM_TEXTO_MAX = 8000
/** Nome de cartão, de campo extra, valor de escolha (Raça) e etiqueta. */
export const PERSONAGEM_ROTULO_MAX = 120
export const PERSONAGEM_ETIQUETAS_MAX = 20
/** Chaves de cada registro (atributos, recursos, escolhas, abas, campos do cartão) e atributos de uma perícia. */
export const PERSONAGEM_CHAVES_MAX = 64
/** Cartões por aba, e subcartões por cartão. */
export const PERSONAGEM_CARTOES_MAX = 100
export const PERSONAGEM_EXTRAS_MAX = 30
export const PERSONAGEM_MODIFICADORES_MAX = 30
/**
 * Ajustes num `personagem.ajustar`: o jogador junta os cliques de ~400 ms num
 * pedido só (uma linha por parte mexida); 64 cobre a ficha inteira mexida de uma vez.
 */
export const PERSONAGEM_AJUSTES_MAX = 64

/**
 * Cartão como viaja do jogador: sem a imagem, que vai sozinha em
 * `personagem.imagem`. O host devolve a imagem que o cartão de mesmo id já
 * tinha — cartão novo nasce sem.
 */
export interface CartaoSemImagem {
  id: string
  nome: string
  campos: Record<string, string>
  extras: CampoExtra[]
  atributos: string[]
  modificadores: Modificador[]
  subcartoes: CartaoSemImagem[]
  /** `CartaoDaFicha.aMao`: volta na edição do jogador para o Salvar dele não apagar a marca do mestre. */
  aMao?: true
  /**
   * `CartaoDaFicha.mecanica` (construtor de mecânicas): viaja com o cartão para
   * o campo não se perder no caminho. O host NÃO a aplica: guarda a do cartão
   * de mesmo id que já tinha (`aplicarPartes`), porque a mecânica que o jogador
   * muda só vale depois que o mestre aprovar (decisão 1 do mestre).
   */
  mecanica?: CartaoDaFicha['mecanica']
  /**
   * `CartaoDaFicha.mecanicaProposta` (fatia C2): a mecânica que o dono montou.
   * O host a guarda no cartão como PROPOSTA (nunca na `mecanica`), e o mestre
   * aceita ou recusa na janela da ficha.
   */
  mecanicaProposta?: CartaoDaFicha['mecanicaProposta']
  /**
   * `CartaoDaFicha.armaPadrao` (construtor C8): viaja com o cartão, como o
   * `aMao`, para o Salvar do jogador na aba Armas não apagar a marca do mestre
   * e para a marca do jogador chegar ao host (mestre e dono editam).
   */
  armaPadrao?: true
  /**
   * `CartaoDaFicha.itemId` e `CartaoDaFicha.municaoPeloNome` (a arma e a bala
   * ligadas à mochila): viajam com o cartão, como a `mecanica`, para a aba
   * Armas que o jogador salva inteira chegar com a ligação. O host NÃO os
   * aplica: guarda a ligação do cartão de mesmo id que já tinha (`aplicarPartes`).
   * Sem isto a bala zerada voltava a ser só texto no host e o tiro com 0 saía
   * de graça; e o jogador que mandasse o campo à mão criaria uma ligação que
   * não tem, ou apagaria a do mestre.
   */
  itemId?: string
  municaoPeloNome?: true
  /** `CartaoDaFicha.naMochila` (sistema de itens refeito, E1): a marca da conversão; o host guarda a dele, como a ligação. */
  naMochila?: true
}

/**
 * As partes da ficha que a edição troca. Parte ausente = não mexe. Registro
 * (`escolhas`, `recursos`, `atributos`, `abas`) troca CHAVE A CHAVE: a chave
 * que não veio fica como estava — o mestre mudou a Força enquanto o jogador
 * escrevia a descrição, e o Salvar do jogador não desfaz a Força. Sem `tipo`
 * (Jogador/NPC é do mestre) e sem `retrato` (vai em `personagem.imagem`).
 */
export interface PartesDoPersonagem {
  nome?: string
  descricao?: string
  etiquetas?: string[]
  escolhas?: Record<string, string>
  recursos?: Record<string, number>
  maximos?: Record<string, number>
  modificadoresDosRecursos?: Record<string, number>
  atributos?: Record<string, number>
  modificadoresDosAtributos?: Record<string, number>
  abas?: Record<string, CartaoSemImagem[]>
  /**
   * DRAGON BALL TALES: os campos de topo da ficha estruturada (`Personagem.dbt`)
   * que mudaram, cada um inteiro; o host os põe sobre a de agora e confere de
   * novo a transformação ligada (`aplicarCamposDBT`, lib/personagem.ts).
   */
  dbt?: CamposDaFichaDBT
}

export interface PersonagemCriarMessage {
  type: 'personagem.criar'
  reqId: string
  /** A ficha (token) dele que ganha o personagem. */
  tokenId: string
}

export interface PersonagemEditarMessage {
  type: 'personagem.editar'
  reqId: string
  personagemId: string
  partes: PartesDoPersonagem
}

export interface PersonagemImagemMessage {
  type: 'personagem.imagem'
  reqId: string
  personagemId: string
  /** Ausente = o retrato; presente = a imagem do cartão com esse id (em qualquer aba, subcartão incluso). */
  cartaoId?: string
  /** `null` tira a imagem. */
  imagem: string | null
}

/**
 * Ajuste rápido, sem Editar/Salvar: o valor novo de cada parte mexida, em
 * ordem, e de qual valor o jogador partiu (`de`: o host aplica a diferença se
 * a ficha mudou no meio). Não traz histórico: quem grava a linha é o host,
 * com o nome do jogador — o jogador não escreve o que "o mestre fez".
 */
export interface PersonagemAjustarMessage {
  type: 'personagem.ajustar'
  reqId: string
  personagemId: string
  ajustes: Ajuste[]
}

export type PersonagemPlayerMessage = PersonagemCriarMessage | PersonagemEditarMessage | PersonagemImagemMessage | PersonagemAjustarMessage

/** Uma ficha (token) do jogador e o personagem dela; `null` = ainda sem personagem (o "Criar minha ficha" a oferece). */
export interface TokenDoPersonagem {
  tokenId: string
  nome: string
  personagemId: string | null
}

/**
 * Os personagens DESTE jogador e as fichas dele. Substitui tudo o que a tela
 * tinha. Só sai quando algo mudou para ele: o retrato não viaja a cada recorte.
 */
export interface PersonagensMessage {
  type: 'personagens'
  personagens: Personagem[]
  tokens: TokenDoPersonagem[]
}

/**
 * O sistema de RPG da aventura, por valor (o embutido também): `null` = sem
 * sistema escolhido, ou ele não está na biblioteca do mestre. O host manda o
 * sistema SEM o livro de regras (`sistemaSemLivro`): o livro vai à parte, sob
 * pedido (`protocoloDoLivro.ts`), e aqui vem só o resumo dele.
 */
export interface SistemaDeRpgMessage {
  type: 'rpg.sistema'
  sistema: SistemaDeRpg | null
  /** Ausente = o sistema não tem livro (ou o host é de antes do livro). */
  livro?: ResumoDoLivro
}

/** A resposta a `personagem.criar`/`editar`/`imagem`. `personagemId`: o personagem que nasceu (só no criar aceito). */
export interface PersonagemResultadoMessage {
  type: 'personagem.resultado'
  reqId: string
  ok: boolean
  personagemId?: string
}

export type PersonagemHostMessage = PersonagensMessage | SistemaDeRpgMessage | PersonagemResultadoMessage

// ───────────────────────────────────────────────────────────────────────────
// Validação do que o jogador manda: toda forma torta recusa a mensagem inteira
// ───────────────────────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textoEntre(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max
}

function inteiro(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null
}

/** Número da ficha (atual, máximo, base, modificador): inteiro dentro do teto, ou a tela do mestre desenharia "1e+21". */
function numeroNoTeto(value: unknown): number | null {
  const lido = inteiro(value)
  return lido !== null && Math.abs(lido) <= NUMERO_DA_FICHA_MAX ? lido : null
}

/** Máximo base: o mesmo, sem negativo. */
function maximoNoTeto(value: unknown): number | null {
  const lido = numeroNoTeto(value)
  return lido !== null && lido >= 0 ? lido : null
}

/**
 * Registro chave → valor: chave no formato dos ids do sistema (`idValido`:
 * sem `__proto__`, sem `..`), no máximo `PERSONAGEM_CHAVES_MAX` chaves, cada
 * valor aceito por `ler`. Qualquer chave ou valor torto recusa o registro.
 */
function registro<T>(value: unknown, ler: (valor: unknown) => T | null): Record<string, T> | null {
  if (!isRecord(value)) return null
  const pares = Object.entries(value)
  if (pares.length > PERSONAGEM_CHAVES_MAX) return null
  const lido: Record<string, T> = {}
  for (const [chave, bruto] of pares) {
    if (!idValido(chave)) return null
    const valor = ler(bruto)
    if (valor === null) return null
    lido[chave] = valor
  }
  return lido
}

/** Lista de no máximo `max` itens, cada um aceito por `ler`. */
function lista<T>(value: unknown, max: number, ler: (valor: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > max) return null
  const lidos: T[] = []
  for (const bruto of value) {
    const item = ler(bruto)
    if (item === null) return null
    lidos.push(item)
  }
  return lidos
}

const textoDeCampo = (value: unknown): string | null => (textoEntre(value, 0, PERSONAGEM_TEXTO_MAX) ? value : null)
const rotulo = (value: unknown): string | null => (textoEntre(value, 0, PERSONAGEM_ROTULO_MAX) ? value : null)
const etiqueta = (value: unknown): string | null => (textoEntre(value, 1, PERSONAGEM_ROTULO_MAX) ? value : null)
const idDeAtributo = (value: unknown): string | null => (idValido(value) ? value : null)

function extra(value: unknown): CampoExtra | null {
  if (!isRecord(value)) return null
  const nome = rotulo(value.nome)
  const valor = textoDeCampo(value.valor)
  return nome === null || valor === null ? null : { nome, valor }
}

function modificador(value: unknown): Modificador | null {
  if (!isRecord(value) || !idValido(value.atributo)) return null
  const delta = inteiro(value.delta)
  if (delta === null) return null
  // Rodada 2 (dados-2): o "Multiplica" da forma (M1, D2) passa pela LAN; sem ele, o Salvar do jogador gravava delta 0 no
  // host. A regra do arquivo, no teto do editor (101 a 300%): número torto fica de fora (o cartão volta a só somar).
  const vezes = value.vezes
  const vezesValido = typeof vezes === 'number' && Number.isInteger(vezes) && vezes >= MULTIPLICA_DA_FORMA_MIN && vezes <= MULTIPLICA_DA_FORMA_MAX
  return vezesValido ? { atributo: value.atributo, delta, vezes } : { atributo: value.atributo, delta }
}

/**
 * Um cartão. `nivel` 1 é o cartão da aba; 2, o subcartão (a técnica dentro da
 * transformação), que não tem subcartão próprio — a tela não desenha um
 * terceiro nível, e a recursão sem fundo seria a porta de uma mensagem que
 * explode a pilha do host. Cartão com `imagem` é recusado: ela vai sozinha.
 */
function cartao(value: unknown, nivel: 1 | 2): CartaoSemImagem | null {
  if (!isRecord(value) || value.imagem !== undefined) return null
  if (!textoEntre(value.id, 1, PERSONAGEM_ID_MAX)) return null
  const nome = rotulo(value.nome)
  const campos = registro(value.campos, textoDeCampo)
  const extras = lista(value.extras, PERSONAGEM_EXTRAS_MAX, extra)
  const atributos = lista(value.atributos, PERSONAGEM_CHAVES_MAX, idDeAtributo)
  const modificadores = lista(value.modificadores, PERSONAGEM_MODIFICADORES_MAX, modificador)
  const subcartoes = lista<CartaoSemImagem>(value.subcartoes, nivel === 1 ? PERSONAGEM_CARTOES_MAX : 0, (sub) => cartao(sub, 2))
  if (nome === null || campos === null || extras === null || atributos === null || modificadores === null || subcartoes === null) return null
  // A mecânica pelo leitor do disco, com o mesmo teto: a que passa dele ou não é objeto sai (o host guarda a dele de qualquer jeito).
  return {
    id: value.id,
    nome,
    campos,
    extras,
    atributos,
    modificadores,
    subcartoes,
    ...(value.aMao === true ? { aMao: true } : {}),
    ...(value.armaPadrao === true ? { armaPadrao: true } : {}),
    ...mecanicaDoArquivo(value.mecanica),
    ...mecanicaPropostaDoArquivo(value.mecanicaProposta),
    // O leitor do disco: a ligação torta sai calada (o host guarda a dele de qualquer jeito), sem recusar o Salvar inteiro.
    ...ligacaoDoCartaoDoArquivo(value),
  }
}

/** Os ids de cartão de uma lista, subcartões juntos. */
function idsDosCartoes(cartoes: readonly CartaoSemImagem[]): string[] {
  return cartoes.flatMap((c) => [c.id, ...idsDosCartoes(c.subcartoes)])
}

/** Os cartões de uma aba, sem id repetido: a imagem do cartão é achada pelo id, e dois iguais trocariam de imagem. */
function cartoesDaAba(value: unknown): CartaoSemImagem[] | null {
  const cartoes = lista(value, PERSONAGEM_CARTOES_MAX, (bruto) => cartao(bruto, 1))
  if (cartoes === null) return null
  const ids = idsDosCartoes(cartoes)
  return new Set(ids).size === ids.length ? cartoes : null
}

type NumerosDasPartes = 'recursos' | 'maximos' | 'modificadoresDosRecursos' | 'atributos' | 'modificadoresDosAtributos'

/** Os números da ficha nas partes: cada valor inteiro no teto; o máximo base, sem negativo. */
const NUMEROS_DAS_PARTES: readonly [NumerosDasPartes, (valor: unknown) => number | null][] = [
  ['recursos', numeroNoTeto],
  ['maximos', maximoNoTeto],
  ['modificadoresDosRecursos', numeroNoTeto],
  ['atributos', numeroNoTeto],
  ['modificadoresDosAtributos', numeroNoTeto],
]

/** As partes da edição. Nenhuma parte = nada a fazer: recusada, como o `token.edit` que não muda nada. */
export function parsePartesDoPersonagem(value: unknown): PartesDoPersonagem | null {
  if (!isRecord(value)) return null
  const partes: PartesDoPersonagem = {}
  const { nome, descricao, etiquetas, escolhas, abas } = value
  if (nome !== undefined) {
    if (!textoEntre(nome, 0, PERSONAGEM_NOME_MAX)) return null
    partes.nome = nome
  }
  if (descricao !== undefined) {
    if (!textoEntre(descricao, 0, PERSONAGEM_TEXTO_MAX)) return null
    partes.descricao = descricao
  }
  if (etiquetas !== undefined) {
    const lidas = lista(etiquetas, PERSONAGEM_ETIQUETAS_MAX, etiqueta)
    if (lidas === null) return null
    partes.etiquetas = lidas
  }
  if (escolhas !== undefined) {
    const lidas = registro(escolhas, rotulo)
    if (lidas === null) return null
    partes.escolhas = lidas
  }
  for (const [campo, ler] of NUMEROS_DAS_PARTES) {
    if (value[campo] === undefined) continue
    const lidos = registro(value[campo], ler)
    if (lidos === null) return null
    partes[campo] = lidos
  }
  if (abas !== undefined) {
    const lidas = registro(abas, cartoesDaAba)
    if (lidas === null) return null
    partes.abas = lidas
  }
  if (value.dbt !== undefined) {
    // O leitor do disco: prende cada texto e lista nos `LIMITES_DBT`; o que não é ficha recusa a mensagem.
    const dbt = camposDBTDaRede(value.dbt)
    if (dbt === null) return null
    partes.dbt = dbt
  }
  return Object.keys(partes).length === 0 ? null : partes
}

export function parsePersonagemCriar(obj: Record<string, unknown>): PersonagemCriarMessage | null {
  const { reqId, tokenId } = obj
  if (!textoEntre(reqId, 1, REQ_ID_MAX) || !textoEntre(tokenId, 1, REQ_ID_MAX)) return null
  return { type: 'personagem.criar', reqId, tokenId }
}

export function parsePersonagemEditar(obj: Record<string, unknown>): PersonagemEditarMessage | null {
  const { reqId, personagemId } = obj
  if (!textoEntre(reqId, 1, REQ_ID_MAX) || !textoEntre(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  const partes = parsePartesDoPersonagem(obj.partes)
  return partes === null ? null : { type: 'personagem.editar', reqId, personagemId, partes }
}

/**
 * Um ajuste: parte conhecida; chave no formato dos ids do sistema (o cartão,
 * no do id de cartão); valor inteiro no teto — o cartão, só 0 ou 1. As
 * regras de cada parte (o atual até o máximo...) são do host, depois.
 */
function ajuste(value: unknown): Ajuste | null {
  if (!isRecord(value)) return null
  const parte = PARTES_DO_AJUSTE.find((candidata) => candidata === value.parte)
  const valor = numeroNoTeto(value.valor)
  if (parte === undefined || valor === null) return null
  if (parte === 'cartao') return textoEntre(value.chave, 1, PERSONAGEM_ID_MAX) && (valor === 0 || valor === 1) ? { parte, chave: value.chave, valor } : null
  // Conserto das fichas F1 (bug 5): de onde o jogador partiu, no mesmo teto do valor. Ausente = o valor como veio; torto = o ajuste cai.
  const de = value.de === undefined ? undefined : numeroNoTeto(value.de)
  if (de === null || !idValido(value.chave)) return null
  return de === undefined ? { parte, chave: value.chave, valor } : { parte, chave: value.chave, valor, de }
}

export function parsePersonagemAjustar(obj: Record<string, unknown>): PersonagemAjustarMessage | null {
  const { reqId, personagemId } = obj
  if (!textoEntre(reqId, 1, REQ_ID_MAX) || !textoEntre(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  const ajustes = lista(obj.ajustes, PERSONAGEM_AJUSTES_MAX, ajuste)
  return ajustes === null || ajustes.length === 0 ? null : { type: 'personagem.ajustar', reqId, personagemId, ajustes }
}

/**
 * Fronteira de segurança da imagem: só a referência auto-contida E no teto de
 * envio (`fitsTokenPhotoSend`, 48 mil caracteres) — caminho de disco,
 * `http://` e `javascript:` não casam com o padrão, e a mensagem inteira cai.
 */
export function parsePersonagemImagem(obj: Record<string, unknown>): PersonagemImagemMessage | null {
  const { reqId, personagemId, cartaoId, imagem } = obj
  if (!textoEntre(reqId, 1, REQ_ID_MAX) || !textoEntre(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  if (imagem !== null && !fitsTokenPhotoSend(imagem)) return null
  if (cartaoId === undefined) return { type: 'personagem.imagem', reqId, personagemId, imagem }
  if (!textoEntre(cartaoId, 1, PERSONAGEM_ID_MAX)) return null
  return { type: 'personagem.imagem', reqId, personagemId, cartaoId, imagem }
}

// ───────────────────────────────────────────────────────────────────────────
// Leitura do que o host manda (no jogador): tolerante como a do disco
// ───────────────────────────────────────────────────────────────────────────

function tokenDoPersonagem(value: unknown): TokenDoPersonagem | null {
  if (!isRecord(value) || typeof value.tokenId !== 'string' || typeof value.nome !== 'string') return null
  const { personagemId } = value
  if (personagemId !== null && typeof personagemId !== 'string') return null
  return { tokenId: value.tokenId, nome: value.nome, personagemId }
}

/** `personagens`: o personagem torto sai (o leitor do `adventure.json`); a lista que não é lista recusa a mensagem. */
export function parsePersonagensMessage(value: unknown): PersonagensMessage | null {
  if (!isRecord(value) || value.type !== 'personagens') return null
  if (!Array.isArray(value.personagens) || !Array.isArray(value.tokens)) return null
  const personagens = value.personagens.map(personagemDoArquivo).filter((p): p is Personagem => p !== null)
  const tokens = value.tokens.map(tokenDoPersonagem).filter((t): t is TokenDoPersonagem => t !== null)
  return { type: 'personagens', personagens, tokens }
}

const CHAVES_DOS_CATALOGOS: ReadonlySet<string> = new Set(CATALOGOS_DO_LIVRO.map(({ chave }) => chave))

function chaveDoCatalogo(value: unknown): value is ChaveDoCatalogo {
  return typeof value === 'string' && CHAVES_DOS_CATALOGOS.has(value)
}

/** O resumo do livro: torto é como se não houvesse livro (o jogador só não vê o botão). */
function resumoDoLivroLido(value: unknown): ResumoDoLivro | null {
  if (!isRecord(value) || !Array.isArray(value.catalogos)) return null
  const capitulos = inteiro(value.capitulos)
  if (capitulos === null || capitulos < 0 || capitulos > LIVRO_CAPITULOS_MAX) return null
  const catalogos = [...new Set(value.catalogos.filter(chaveDoCatalogo))]
  return capitulos === 0 && catalogos.length === 0 ? null : { capitulos, catalogos }
}

/** `rpg.sistema`: o sistema passa pelo mesmo leitor do arquivo importado; o que ele recusa vira "sem sistema". */
export function parseSistemaDeRpgMessage(value: unknown): SistemaDeRpgMessage | null {
  if (!isRecord(value) || value.type !== 'rpg.sistema') return null
  if (value.sistema === null) return { type: 'rpg.sistema', sistema: null }
  const lido = lerSistemaDeRpg(value.sistema)
  if (!lido.ok) return { type: 'rpg.sistema', sistema: null }
  const livro = resumoDoLivroLido(value.livro)
  return livro === null ? { type: 'rpg.sistema', sistema: lido.sistema } : { type: 'rpg.sistema', sistema: lido.sistema, livro }
}

export function parsePersonagemResultado(value: unknown): PersonagemResultadoMessage | null {
  if (!isRecord(value) || value.type !== 'personagem.resultado') return null
  const { reqId, ok, personagemId } = value
  if (typeof reqId !== 'string' || typeof ok !== 'boolean') return null
  return typeof personagemId === 'string' ? { type: 'personagem.resultado', reqId, ok, personagemId } : { type: 'personagem.resultado', reqId, ok }
}

/** O cartão como o jogador o manda: sem a imagem, com os subcartões também sem. */
export function cartaoSemImagem(cartao: CartaoDaFicha): CartaoSemImagem {
  return {
    id: cartao.id,
    nome: cartao.nome,
    campos: cartao.campos,
    extras: cartao.extras,
    atributos: cartao.atributos,
    modificadores: cartao.modificadores,
    subcartoes: cartao.subcartoes.map(cartaoSemImagem),
    ...(cartao.aMao === true ? { aMao: true } : {}),
    ...(cartao.armaPadrao === true ? { armaPadrao: true } : {}),
    ...(cartao.mecanica === undefined ? {} : { mecanica: cartao.mecanica }),
    ...(cartao.mecanicaProposta === undefined ? {} : { mecanicaProposta: cartao.mecanicaProposta }),
    ...(cartao.itemId === undefined ? {} : { itemId: cartao.itemId }),
    ...(cartao.municaoPeloNome === true ? { municaoPeloNome: true } : {}),
    ...(cartao.naMochila === true ? { naMochila: true } : {}),
  }
}
