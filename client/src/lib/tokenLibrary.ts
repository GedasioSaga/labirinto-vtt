import { exists, readDir, readTextFile, remove, writeFile, writeTextFile } from '@tauri-apps/plugin-fs'
import { appDataDir, join } from '@tauri-apps/api/path'
import type { CarriedItem, Light, Periodo, Token } from '../types/map'
import { buildTokenSharedPhoto, importTokenImage } from './imageImport'
import { ErroQueEnsina } from './erroQueEnsina'
import { FORMATO_CONHECIDO, GravacaoRecusada, recusaDoFormato } from './formatoDosArquivos'
import { readCarriedItems } from './items'
import { ensureDir, uniqueMapName, writeTextFileSafely } from './mapFileIO'
import { lerAcesaEm } from './periodo'
import { novoIdDePersonagem, personagemDoArquivo, type Personagem } from './personagem'
import { isTokenPhotoData, tokenPhotoRef } from './tokenPhoto'
import { readMoedas } from './troca'

/**
 * ACERVO DE TOKENS PRONTOS — o goblin que a pessoa desenhou uma vez e quer
 * colocar em qualquer mesa depois.
 *
 * É GLOBAL DO APP, não do mapa (decisão do usuário, 18/09/2026: "salvar Tokens
 * pre prontos, tipos tokens de npcs e afins para colocar para os jogadores").
 * Por isso mora em `appDataDir()/tokens`, IRMÃ de `appDataDir()/maps` — o
 * molde é `lib/mapFileIO.ts`, o único precedente de armazenamento do app, e
 * este módulo reusa dele `ensureDir`, `writeTextFileSafely` e `uniqueMapName`
 * em vez de reinventar os três.
 *
 * O que fica no disco:
 *   <appData>/tokens/acervo.json          índice: pastas + itens (id, nome, tamanho, arquivo, pasta,
 *                                         e o que a peça leva: ficha, mochila, bolsa, tochas)
 *   <appData>/tokens/token_<id>*.png|webp a foto, pelo pipeline de imageImport
 *
 * A imagem passa por `importTokenImage` (o MESMO importador de "Escolher
 * imagem..."), então ela chega aqui já reamostrada no teto de 1024 px. O nome
 * do arquivo é decidido lá dentro: `token_<id>.webp` quando houve
 * reamostragem, `token_<id>_original.<ext>` quando a foto já era pequena o
 * bastante. O índice guarda o NOME que o importador escolheu — não o caminho
 * inteiro, para a pasta do acervo poder ser copiada para outra máquina sem que
 * as fotos sumam (ver `ItemDoAcervo.arquivo`).
 *
 * NENHUMA função daqui derruba a tela por arquivo estranho: `listarAcervo`
 * nunca lança (devolve acervo vazio + aviso em português), e as que escrevem
 * lançam com a razão já traduzida, para o toast de `App.tsx` mostrar frase de
 * gente e não `os error 5`.
 */

/** Nome da pasta dentro de `appDataDir()`. Irmã de `maps` (lib/mapFileIO.ts). */
const PASTA_DO_ACERVO = 'tokens'
const ARQUIVO_DO_INDICE = 'acervo.json'
/**
 * Onde o índice ilegível é posto de lado antes de o acervo recomeçar vazio.
 * Sem isto, o primeiro "Salvar no acervo" depois de uma corrupção passaria por
 * cima do arquivo antigo e levaria junto qualquer item que ainda desse para
 * recuperar à mão.
 */
const ARQUIVO_INVALIDO = 'acervo.json.invalido'
/** Cópia do índice tirada antes de CADA gravação — ver `guardarIndiceAnterior`. */
const ARQUIVO_ANTERIOR = 'acervo.json.anterior'
/** Formato do índice (o histórico mora em `lib/formatoDosArquivos.ts`). O de formato MAIS NOVO abre, mas não se grava por cima. */
const VERSAO_DO_INDICE = FORMATO_CONHECIDO.indiceDeFichas

/**
 * A TOCHA PRESA na peça (`Light.attachedTokenId`), guardada sem lugar e sem
 * id: ela nasce no centro da peça, no mapa onde a peça for posta. O alcance vai
 * em CASAS, e não em px: o mapa de destino pode ter outra grade, e a tocha de 4
 * casas continua de 4 casas lá. Fica de fora o que é de uma aventura só
 * (`porEstado`, preso a um estado dela) e o que é arrumação do editor
 * (`locked`, `hidden`, piso, camada).
 */
export interface LuzDaPeca {
  alcanceEmCasas: number
  /** `#rrggbb` (ou `#rgb`), como `Light.color`. */
  cor: string
  /** De 0 a 1, como `Light.intensity`. */
  intensidade: number
  apagada?: true
  vistaDeLonge?: true
  acesaEm?: Periodo[]
  crepita?: true
}

/**
 * A FICHA de personagem da peça, com o id do sistema de RPG em que ela foi
 * feita: recursos, atributos e abas são chaves daquele sistema, e numa aventura
 * de outro sistema a ficha abriria com tudo no lugar errado. Guardada sem o que
 * é de uma mesa só (dono, nome do jogador, histórico, modelo da variação).
 */
export interface FichaDaPeca {
  sistemaId: string
  personagem: Personagem
}

/**
 * O que a peça leva além de foto e tamanho (análise de 18/11/2026, §2.4: "a
 * estante de tokens não guarda ficha, mochila nem luz"). Tudo opcional: o item
 * de antes abre igual, e a peça sem nada disso grava igual a antes.
 *
 * A mochila e a bolsa ficam AQUI, fora da ficha, mesmo quando há ficha. Na
 * mesa a dona delas é a ficha (`lib/mochila/espelho.ts`), mas a peça posta numa
 * aventura de outro sistema entra sem ficha, e a mochila não pode sumir junto.
 * Quem põe a peça decide onde a mochila mora (`stores/criarToken.ts`).
 */
export interface ExtrasDaPeca {
  ficha?: FichaDaPeca
  mochila?: CarriedItem[]
  moedas?: number
  luzes?: LuzDaPeca[]
}

/** Item como ele fica GRAVADO no `acervo.json`. */
export interface ItemDoAcervo extends ExtrasDaPeca {
  id: string
  nome: string
  /** Tamanho em múltiplos da célula da grade — o mesmo `Token.size`. */
  tamanho: number
  /**
   * NOME do arquivo de imagem dentro da pasta do acervo — `token_<id>.webp` —,
   * nunca o caminho inteiro.
   *
   * Guardar o caminho absoluto quebrava a única forma natural de levar o
   * acervo junto: copiar `%APPDATA%\com.labirinto.app\tokens` para outro PC (ou
   * para outro usuário do Windows, ou depois de reinstalar com perfil novo).
   * Depois da cópia, todo `arquivo` apontava para o `C:\Users\<o de antes>` e o
   * painel abria com a estante inteira sem miniatura, com os arquivos ali do
   * lado do próprio `acervo.json`. Índice antigo, com caminho absoluto, continua
   * abrindo: `caminhoDaImagem` reconhece os dois formatos.
   */
  arquivo: string
  /**
   * `id` da pasta onde o token mora, ou `null` quando ele está fora de pasta.
   * Pasta que não existe mais no índice é lida como `null`: o token volta para
   * fora de pasta em vez de sumir da tela dentro de um grupo que ninguém vê.
   */
  pasta: string | null
}

/**
 * Pasta da estante — NPCs, Veículos, Jogadores e as que o mestre criar.
 *
 * Mora no MESMO `acervo.json` dos itens, e não num arquivo à parte: um índice
 * só é uma gravação só, então não existe o meio-termo "a pasta foi apagada mas
 * os tokens ainda apontam para ela" depois de uma queda de luz.
 */
export interface PastaDoAcervo {
  id: string
  nome: string
  /** Recolhida no painel. Fica gravada: o mestre reabre a estante do jeito que deixou. */
  recolhida: boolean
  /**
   * SUBPASTA (versão 4): o `id` da pasta mãe, um nível só (NPCs › Inimigos).
   * Ausente = pasta de cima. Mãe que não existe, ou que já é subpasta, faz a
   * pasta voltar a ser de cima na leitura.
   */
  dentroDe?: string
}

/** O que `itensDoIndice` extrai do texto: o que ele entende, e o que ele preserva sem entender. */
export interface IndiceLido {
  itens: ItemDoAcervo[]
  pastas: PastaDoAcervo[]
  /** Itens que este código não reconhece e regrava intactos — ver `itensDoIndice`. */
  ignorados: unknown[]
  /** O `versao` do arquivo, como veio: o de app mais novo barra a gravação (`recusaDoFormato`). */
  versao: unknown
}

/** Item como a TELA o recebe: com a resposta de "a imagem ainda está lá?". */
export interface ItemDoAcervoNaTela extends ItemDoAcervo {
  /**
   * `false` quando o arquivo de imagem sumiu do disco (pasta limpa à mão,
   * pendrive removido). O item continua na lista, sem miniatura — some da
   * lista seria perder o nome que a pessoa deu, por causa de um arquivo.
   */
  imagemNoDisco: boolean
  /** Caminho absoluto de agora, resolvido a partir de `arquivo` e da pasta do acervo. */
  caminho: string
}

export interface AcervoCarregado {
  itens: ItemDoAcervoNaTela[]
  /** Frase pronta para a tela quando a leitura deu errado; `null` = tudo certo. */
  aviso: string | null
  /**
   * O índice foi lido E pode ser regravado? `false` quando a leitura falhou
   * por I/O (antivírus, sincronizador, permissão), quando o JSON é ilegível
   * (uma cópia fica em `acervo.json.invalido`) e quando o formato é de um app
   * mais novo (os itens abrem, mas regravar apagaria o que esta versão não
   * conhece). Quem grava recusa o trabalho enquanto isto for `false`: medido
   * em 18/09/2026, a leitura que falhava virava lista vazia e o "Apagar"
   * seguinte gravava 0 itens por cima de 20 (Fase 2, item 3, para o ilegível).
   */
  lido: boolean
  /** Com `lido` falso por arquivo ilegível ou de app mais novo: o erro que a gravação lança. */
  recusa?: GravacaoRecusada
  pastas: PastaDoAcervo[]
  /** Itens do índice que este código não reconhece; voltam intactos na gravação. */
  ignorados: unknown[]
}

/** Pasta como ela fica no disco: `recolhida` só aparece quando é verdade. */
interface PastaGravada {
  id: string
  nome: string
  recolhida?: true
  dentroDe?: string
}

/** Item como ele fica no disco: `pasta` só aparece quando o token está numa. */
type ItemGravado = Omit<ItemDoAcervo, 'pasta'> & { pasta?: string }

interface IndiceGravado {
  versao: number
  pastas?: PastaGravada[]
  itens: ItemGravado[]
}

/**
 * As pastas com que toda estante nasce (pedido do usuário, 26/09/2026). Os
 * `id`s são fixos e legíveis para o `acervo.json` continuar dando para
 * consertar à mão; as pastas que o mestre cria ganham `id` aleatório.
 */
const PASTAS_PADRAO: readonly PastaDoAcervo[] = [
  { id: 'npcs', nome: 'NPCs', recolhida: false },
  { id: 'veiculos', nome: 'Veículos', recolhida: false },
  { id: 'jogadores', nome: 'Jogadores', recolhida: false },
]

function pastasPadrao(): PastaDoAcervo[] {
  return PASTAS_PADRAO.map((pasta) => ({ ...pasta }))
}

/**
 * A pasta é uma das três com que a estante nasce? Pelo `id`, nunca pelo nome:
 * o mestre pode criar a sua "NPCs" (que vira "NPCs (2)"), e o `id` dela é
 * aleatório (`criarPastaNoAcervo`).
 */
export function ehPastaPadrao(pasta: PastaDoAcervo): boolean {
  return PASTAS_PADRAO.some((padrao) => padrao.id === pasta.id)
}

/** Começo de TODO aviso desta tela: o usuário reconhece o assunto na primeira linha. */
const AVISO = 'Não foi possível ler o acervo de tokens'

const AVISO_ILEGIVEL = `${AVISO}: o arquivo estava ilegível. O acervo abre vazio e não grava nada por cima dele até o arquivo ser consertado; uma cópia ficou guardada como ${ARQUIVO_INVALIDO}, na mesma pasta.`

/** Nome que a pessoa vê quando salva um token sem nome nenhum. */
const NOME_PADRAO = 'Token sem nome'

export async function pastaDoAcervo(): Promise<string> {
  return join(await appDataDir(), PASTA_DO_ACERVO)
}

async function caminhoDoIndice(): Promise<string> {
  return join(await pastaDoAcervo(), ARQUIVO_DO_INDICE)
}

/**
 * Razão da falha, em português, para o toast de quem chamou.
 *
 * A mensagem crua do Tauri/Windows é inglês de sistema ("Access is denied.
 * (os error 5)") e não diz à pessoa o que fazer. O texto original continua
 * entre parênteses: ele é inútil para o usuário e essencial para quem for
 * consertar depois.
 */
/** A mensagem crua do sistema, do jeito que ela veio — o que vai entre parênteses. */
function textoCru(causa: unknown): string {
  return causa instanceof Error ? causa.message : String(causa)
}

function motivoEmPortugues(causa: unknown): string {
  const bruto = textoCru(causa)
  if (/denied|permission|forbidden|read-?only|os error 5|os error 13/i.test(bruto)) {
    return `a pasta do acervo não aceitou a gravação, provavelmente por falta de permissão de escrita (${bruto})`
  }
  return bruto
}

function falha(acao: string, causa: unknown): Error {
  return new Error(`${acao}: ${motivoEmPortugues(causa)}`)
}

/**
 * Item do JSON que tem os quatro campos, com o tipo certo em cada um. A pasta
 * só vale se estiver em `pastas`; qualquer outra coisa é "fora de pasta".
 */
function itemValido(valor: ItemGravado | undefined, pastas: ReadonlySet<string>): ItemDoAcervo | null {
  if (!valor || typeof valor !== 'object') return null
  const { id, nome, tamanho, arquivo, pasta } = valor
  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof nome !== 'string') return null
  if (typeof arquivo !== 'string' || arquivo.length === 0) return null
  const medida = typeof tamanho === 'number' && Number.isFinite(tamanho) && tamanho > 0 ? tamanho : 1
  return { id, nome, tamanho: medida, arquivo, pasta: typeof pasta === 'string' && pastas.has(pasta) ? pasta : null, ...extrasLidos(valor) }
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

const FORMA_DA_COR = /^#([0-9a-f]{3}){1,2}$/i
/** Guarda contra arquivo torto: nenhuma tocha de verdade passa de 200 casas. */
const ALCANCE_DA_LUZ_MAX = 200

/** Uma tocha do `acervo.json`; forma torta volta `null` e só aquela tocha sai. */
function luzDaPecaLida(valor: unknown): LuzDaPeca | null {
  if (!ehRegistro(valor)) return null
  const { alcanceEmCasas, cor, intensidade } = valor
  if (typeof alcanceEmCasas !== 'number' || !Number.isFinite(alcanceEmCasas) || alcanceEmCasas <= 0) return null
  if (typeof cor !== 'string' || !FORMA_DA_COR.test(cor)) return null
  if (typeof intensidade !== 'number' || !Number.isFinite(intensidade)) return null
  const acesaEm = lerAcesaEm(valor.acesaEm)
  return {
    alcanceEmCasas: Math.min(alcanceEmCasas, ALCANCE_DA_LUZ_MAX),
    cor,
    intensidade: Math.min(Math.max(intensidade, 0), 1),
    ...(valor.apagada === true ? { apagada: true } : {}),
    ...(valor.vistaDeLonge === true ? { vistaDeLonge: true } : {}),
    ...(acesaEm !== undefined ? { acesaEm } : {}),
    ...(valor.crepita === true ? { crepita: true } : {}),
  }
}

/**
 * O personagem como a estante o guarda: tipo NPC (a estante é a de NPCs
 * prontos, e a peça nasce marcada como NPC), sem o que é de uma mesa só — dono
 * e nome do jogador (entregariam a ficha nova a quem tinha a antiga), histórico
 * (o registro das mudanças daquela mesa), modelo da variação e invocação (ids
 * de outros personagens, que lá não existem), cartões ocultos (só a cópia do
 * jogador tem) — e sem mochila e bolsa, que moram em `ExtrasDaPeca`.
 */
function fichaSemAMesa(personagem: Personagem): Personagem {
  const { dono: _dono, nomeDoJogador: _jogador, ocultas: _ocultas, mochila: _mochila, moedas: _moedas, combate, ...resto } = personagem
  return { ...resto, tipo: 'npc', historico: [], ...(combate !== undefined ? { combate: { forca: combate.forca } } : {}) }
}

/** A ficha do `acervo.json`: sem sistema ou com personagem ilegível, a peça fica sem ficha. */
function fichaDaPecaLida(valor: unknown): FichaDaPeca | undefined {
  if (!ehRegistro(valor) || typeof valor.sistemaId !== 'string' || valor.sistemaId.length === 0) return undefined
  const personagem = personagemDoArquivo(valor.personagem)
  return personagem === null ? undefined : { sistemaId: valor.sistemaId, personagem: fichaSemAMesa(personagem) }
}

/**
 * Os extras do item, cada um pela leitura que a mesa já usa para o mesmo dado
 * (a mochila por `readCarriedItems`, a bolsa por `readMoedas`, o personagem
 * por `personagemDoArquivo`). Campo torto sai sozinho; a peça continua.
 */
function extrasLidos(valor: Partial<Record<keyof ExtrasDaPeca, unknown>>): ExtrasDaPeca {
  const ficha = fichaDaPecaLida(valor.ficha)
  const mochila = readCarriedItems(valor.mochila)
  const moedas = readMoedas(valor.moedas)
  const luzes = Array.isArray(valor.luzes) ? valor.luzes.flatMap((bruta) => luzDaPecaLida(bruta) ?? []) : []
  return {
    ...(ficha !== undefined ? { ficha } : {}),
    ...(mochila !== undefined ? { mochila } : {}),
    ...(moedas !== undefined ? { moedas } : {}),
    ...(luzes.length > 0 ? { luzes } : {}),
  }
}

/** Os extras de um item, sem os campos de tela — para regravar o item inteiro. */
function extrasDoItem({ ficha, mochila, moedas, luzes }: ExtrasDaPeca): ExtrasDaPeca {
  return {
    ...(ficha !== undefined ? { ficha } : {}),
    ...(mochila !== undefined ? { mochila } : {}),
    ...(moedas !== undefined ? { moedas } : {}),
    ...(luzes !== undefined ? { luzes } : {}),
  }
}

/** O que `extrasDaPeca` precisa saber da mesa aberta. */
export interface MesaDaPeca {
  /** As luzes do mapa aberto; as presas na peça vão junto. */
  luzes: readonly Light[]
  /** Px por casa no mapa aberto: o alcance da tocha vira casas. */
  grade: number
  /** Os personagens em uso (`personagensAtivos`). */
  personagens: readonly Personagem[]
  /** A aventura já passou a mochila para a ficha (`mochilaMoraNaFicha`): a dona é a ficha; falso, o boneco. */
  mochilaNaFicha: boolean
  /** O sistema de RPG em uso (`sistemaAtivo`); ausente = mapa solto, a ficha não vai. */
  sistemaId: string | undefined
}

/**
 * O que a peça leva para a estante: a ficha ligada (se a mesa tem sistema), a
 * mochila e a bolsa da DONA delas e as tochas presas nela. As vagas acesas vão
 * acesas: guardar não é dar nem trocar (`CarriedItem.acesa`), e o guarda salvo
 * com a lanterna acesa volta com ela acesa. Puro: quem chama lê a mesa.
 *
 * A dona (Nº 23 do levantamento de 25/11/2026): com a mochila na ficha, a
 * ficha, também vazia — o boneco só mostra, e a cópia dele pode ser velha (a
 * ficha esvaziada levava a mochila velha do boneco para a estante). Antes da
 * migração fica a regra de sempre: a ficha que tem mochila ou bolsa, senão o
 * boneco.
 */
export function extrasDaPeca(token: Pick<Token, 'id' | 'characterId' | 'mochila' | 'moedas'>, mesa: MesaDaPeca): ExtrasDaPeca {
  const personagem = token.characterId === null ? undefined : mesa.personagens.find((candidato) => candidato.id === token.characterId)
  const ficha = personagem !== undefined && mesa.sistemaId !== undefined ? { sistemaId: mesa.sistemaId, personagem: fichaSemAMesa(personagem) } : undefined
  const fichaEDona = personagem !== undefined && (mesa.mochilaNaFicha || personagem.mochila !== undefined || personagem.moedas !== undefined)
  const dono = fichaEDona ? personagem : token
  const mochila = dono.mochila !== undefined && dono.mochila.length > 0 ? dono.mochila.map((vaga) => ({ ...vaga })) : undefined
  const moedas = readMoedas(dono.moedas)
  const grade = Number.isFinite(mesa.grade) && mesa.grade > 0 ? mesa.grade : 1
  const luzes = mesa.luzes.filter((luz) => luz.attachedTokenId === token.id).map((luz) => luzGuardada(luz, grade))
  return extrasDoItem({ ficha, mochila, moedas, luzes: luzes.length > 0 ? luzes : undefined })
}

function luzGuardada(luz: Light, grade: number): LuzDaPeca {
  return {
    alcanceEmCasas: Math.min(Math.max(luz.radius / grade, 0.1), ALCANCE_DA_LUZ_MAX),
    cor: luz.color,
    intensidade: Math.min(Math.max(luz.intensity, 0), 1),
    ...(luz.apagada === true ? { apagada: true } : {}),
    ...(luz.vistaDeLonge === true ? { vistaDeLonge: true } : {}),
    ...(luz.acesaEm !== undefined ? { acesaEm: [...luz.acesaEm] } : {}),
    ...(luz.crepita === true ? { crepita: true } : {}),
  }
}

/** A mochila da peça com vagas novas: a vaga é única no mapa, e a mesma peça posta duas vezes não pode repetir. */
export function mochilaComVagasNovas(mochila: readonly CarriedItem[]): CarriedItem[] {
  return mochila.map((vaga) => ({ ...vaga, id: `item_${crypto.randomUUID()}` }))
}

/**
 * A ficha que entra na aventura com a peça: id novo (a mesma peça posta duas
 * vezes são dois goblins, cada um com a sua vida), com a mochila e a bolsa da
 * peça, que na mesa moram na ficha. `null` quando a peça não tem ficha ou ela
 * é de outro sistema — a peça entra sem ficha.
 */
export function fichaQueEntra(
  extras: Pick<ExtrasDaPeca, 'ficha'>,
  sistemaId: string | undefined,
  bolso: { mochila: readonly CarriedItem[]; moedas: number | undefined },
): Personagem | null {
  if (extras.ficha === undefined || sistemaId === undefined || extras.ficha.sistemaId !== sistemaId) return null
  return {
    ...fichaSemAMesa(extras.ficha.personagem),
    id: novoIdDePersonagem(),
    ...(bolso.mochila.length > 0 ? { mochila: [...bolso.mochila] } : {}),
    ...(bolso.moedas !== undefined ? { moedas: bolso.moedas } : {}),
  }
}

/**
 * As tochas da peça no mapa: no centro dela, no piso dela, presas nela, com o
 * alcance de volta em px da grade DESTE mapa.
 */
export function luzesDaPecaNoMapa(
  luzes: readonly LuzDaPeca[],
  peca: Pick<Token, 'id' | 'x' | 'y' | 'piso'>,
  grade: number,
): Light[] {
  return luzes.map((luz) => ({
    id: crypto.randomUUID(),
    x: peca.x,
    y: peca.y,
    radius: luz.alcanceEmCasas * grade,
    color: luz.cor,
    intensity: luz.intensidade,
    attachedTokenId: peca.id,
    ...(peca.piso !== undefined && peca.piso !== 0 ? { piso: peca.piso } : {}),
    ...(luz.apagada === true ? { apagada: true } : {}),
    ...(luz.vistaDeLonge === true ? { vistaDeLonge: true } : {}),
    ...(luz.acesaEm !== undefined ? { acesaEm: [...luz.acesaEm] } : {}),
    ...(luz.crepita === true ? { crepita: true } : {}),
  }))
}

/** "ficha · 3 itens · 12 moedas · luz": o que a peça leva, numa linha, para a estante mostrar. Vazio = só foto e tamanho. */
export function resumoDosExtras(extras: ExtrasDaPeca): string {
  const partes: string[] = []
  if (extras.ficha !== undefined) partes.push('ficha')
  const itens = extras.mochila?.length ?? 0
  if (itens > 0) partes.push(itens === 1 ? '1 item' : `${itens} itens`)
  if (extras.moedas !== undefined) partes.push(extras.moedas === 1 ? '1 moeda' : `${extras.moedas} moedas`)
  const luzes = extras.luzes?.length ?? 0
  if (luzes > 0) partes.push(luzes === 1 ? 'luz' : `${luzes} luzes`)
  return partes.join(' · ')
}

/**
 * `pastas` do JSON → lista de pastas. Índice SEM o campo (o de antes das
 * pastas) ganha as padrão; índice COM o campo vale como está — inclusive vazio,
 * porque pasta padrão que o mestre apagou não pode voltar sozinha ao reabrir.
 * Pasta sem `id` ou sem nome sai fora, e `id` repetido vale a primeira vez.
 */
function pastasValidas(valor: unknown): PastaDoAcervo[] {
  if (!Array.isArray(valor)) return pastasPadrao()
  const pastas: PastaDoAcervo[] = []
  const vistos = new Set<string>()
  for (const bruto of valor as Partial<PastaGravada>[]) {
    if (!bruto || typeof bruto !== 'object') continue
    const { id, nome, recolhida, dentroDe } = bruto
    if (typeof id !== 'string' || id.length === 0 || vistos.has(id)) continue
    if (typeof nome !== 'string') continue
    vistos.add(id)
    pastas.push({ id, nome, recolhida: recolhida === true, ...(typeof dentroDe === 'string' && dentroDe !== id ? { dentroDe } : {}) })
  }
  return comUmNivelSo(pastas)
}

/** Subpasta só dentro de pasta de CIMA que existe: a de mãe sumida, ou de mãe que já é subpasta, volta a ser de cima. */
function comUmNivelSo(pastas: PastaDoAcervo[]): PastaDoAcervo[] {
  const deCima = new Set(pastas.filter((pasta) => pasta.dentroDe === undefined).map((pasta) => pasta.id))
  return pastas.map((pasta) => {
    if (pasta.dentroDe === undefined || deCima.has(pasta.dentroDe)) return pasta
    const { dentroDe: _solta, ...deCimaAgora } = pasta
    return deCimaAgora
  })
}

/**
 * Texto do `acervo.json` → lista de itens, ou `null` quando o arquivo não é um
 * índice de acervo. O `as` é a fronteira de validação (`JSON.parse` devolve
 * `any`): NENHUM campo é usado antes de `itemValido` conferir o tipo dele —
 * mesmo padrão de `deserializeMapFields` em `lib/mapFile.ts`.
 */
export function itensDoIndice(texto: string): IndiceLido | null {
  let lido: Partial<IndiceGravado>
  try {
    lido = JSON.parse(texto) as Partial<IndiceGravado>
  } catch {
    return null
  }
  if (!lido || typeof lido !== 'object' || !Array.isArray(lido.itens)) return null
  const pastas = pastasValidas(lido.pastas)
  const idsDasPastas = new Set(pastas.map((pasta) => pasta.id))
  const itens: ItemDoAcervo[] = []
  const ignorados: unknown[] = []
  for (const bruto of lido.itens) {
    const item = itemValido(bruto, idsDasPastas)
    // Item quebrado sai fora sozinho; o resto do acervo continua abrindo, que
    // é o oposto de "perdi todos os meus NPCs por causa de uma linha". Mas ele
    // sai fora só da LISTA, não do arquivo: guardado aqui, volta inteiro na
    // próxima gravação. Sem isso, um item que uma versão futura do formato
    // gravou (campo novo que este código não conhece) era apagado de vez pelo
    // primeiro "Salvar no acervo" de uma versão antiga.
    if (item !== null) itens.push(item)
    else ignorados.push(bruto)
  }
  return { itens, pastas, ignorados, versao: lido.versao }
}

/** O que vai para o disco. Campo com valor "nenhum" fica de fora, para o arquivo seguir legível à mão. */
function itemGravado({ pasta, ...resto }: ItemDoAcervo): ItemGravado {
  return pasta === null ? resto : { ...resto, pasta }
}

function pastaGravada({ id, nome, recolhida, dentroDe }: PastaDoAcervo): PastaGravada {
  const gravada: PastaGravada = recolhida ? { id, nome, recolhida: true } : { id, nome }
  return dentroDe === undefined ? gravada : { ...gravada, dentroDe }
}

/** O índice inteiro, do jeito que cada operação o regrava. */
interface ConteudoDoIndice {
  itens: readonly ItemDoAcervo[]
  pastas: readonly PastaDoAcervo[]
  ignorados: readonly unknown[]
}

function serializarIndice({ itens, pastas, ignorados }: ConteudoDoIndice): string {
  const indice: IndiceGravado = {
    versao: VERSAO_DO_INDICE,
    pastas: pastas.map(pastaGravada),
    itens: [...itens.map(itemGravado), ...(ignorados as ItemGravado[])],
  }
  return JSON.stringify(indice, null, 2)
}

/**
 * Lê o acervo. NUNCA lança: pasta que ainda não existe é acervo vazio (é a
 * primeira execução), e arquivo ilegível é acervo vazio COM aviso.
 */
export async function listarAcervo(): Promise<AcervoCarregado> {
  let texto: string
  let pasta: string
  try {
    pasta = await pastaDoAcervo()
    const caminho = await join(pasta, ARQUIVO_DO_INDICE)
    // Pasta ainda sem índice é a primeira execução, não uma leitura que falhou:
    // `lido` continua verdadeiro e o primeiro "Salvar no acervo" pode gravar.
    if (!(await exists(caminho))) return { itens: [], aviso: null, lido: true, pastas: pastasPadrao(), ignorados: [] }
    texto = await readTextFile(caminho)
  } catch (erro) {
    return { itens: [], aviso: `${AVISO}: ${motivoEmPortugues(erro)}.`, lido: false, pastas: [], ignorados: [] }
  }

  const indice = itensDoIndice(texto)
  if (indice === null) {
    await guardarIndiceInvalido(texto)
    const recusa = new GravacaoRecusada('indiceDeFichas', { tipo: 'leitura-falhou', detalhe: `o arquivo estava ilegível; uma cópia está em ${ARQUIVO_INVALIDO}` })
    return { itens: [], aviso: AVISO_ILEGIVEL, lido: false, recusa, pastas: pastasPadrao(), ignorados: [] }
  }

  const naTela: ItemDoAcervoNaTela[] = []
  for (const item of indice.itens) {
    const caminho = await caminhoDaImagem(item.arquivo, pasta)
    let imagemNoDisco = false
    try {
      imagemNoDisco = await exists(caminho)
    } catch {
      // Caminho que o sistema recusa sequer consultar (unidade removida) conta
      // como imagem ausente — o item aparece sem miniatura, e nada quebra.
    }
    naTela.push({ ...item, imagemNoDisco, caminho })
  }
  const recusa = recusaDoFormato('indiceDeFichas', indice.versao)
  if (recusa !== null) return { itens: naTela, aviso: recusa.message, lido: false, recusa, pastas: indice.pastas, ignorados: indice.ignorados }
  return { itens: naTela, aviso: null, lido: true, pastas: indice.pastas, ignorados: indice.ignorados }
}

/**
 * `arquivo` do índice → caminho absoluto de agora.
 *
 * Aceita os DOIS formatos porque o índice de 18/09/2026 (o único que pode
 * existir antes desta mudança) guardava caminho absoluto: quem já tem acervo
 * gravado continua vendo as fotos, e o formato novo — só o nome — passa a valer
 * a partir da próxima gravação.
 */
async function caminhoDaImagem(arquivo: string, pasta: string): Promise<string> {
  const absoluto = arquivo.indexOf('/') !== -1 || arquivo.indexOf('\\') !== -1
  return absoluto ? arquivo : join(pasta, arquivo)
}

/** Caminho absoluto → só o nome do arquivo, que é o que o índice guarda. */
function nomeDeArquivo(caminho: string): string {
  const corte = Math.max(caminho.lastIndexOf('/'), caminho.lastIndexOf('\\'))
  return corte === -1 ? caminho : caminho.slice(corte + 1)
}

/** Melhor esforço: se nem a cópia der, o aviso na tela continua sendo a verdade útil. */
async function guardarIndiceInvalido(texto: string): Promise<void> {
  try {
    const destino = await join(await pastaDoAcervo(), ARQUIVO_INVALIDO)
    await writeTextFile(destino, texto)
  } catch {
    // Sem cópia de segurança, mas a tela abre e o aviso aparece.
  }
}

/** `data:image/webp;base64,...` → bytes + extensão de arquivo. */
function fotoEmBytes(dataUrl: string): { bytes: Uint8Array; extensao: string } {
  const virgula = dataUrl.indexOf(',')
  if (virgula === -1) throw new Error('a foto embutida deste token está num formato que não dá para gravar')
  // Hoje só chega aqui o que `isTokenPhotoData` aprova, e o padrão dele exige
  // `;base64,` (lib/tokenPhoto.ts:23) — então o `;` existe sempre. O piso é
  // para o dia em que esse padrão aceitar `data:image/webp,...`: sem ele, o
  // `slice` até -1 comeria a última letra e o arquivo sairia `.web`.
  const pontoEVirgula = dataUrl.indexOf(';')
  const fimDoTipo = pontoEVirgula === -1 || pontoEVirgula > virgula ? virgula : pontoEVirgula
  const tipo = dataUrl.slice('data:image/'.length, fimDoTipo)
  const binario = atob(dataUrl.slice(virgula + 1))
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i)
  return { bytes, extensao: tipo === 'jpeg' ? 'jpg' : tipo }
}

export const SEM_FOTO_PARA_SALVAR =
  'este token ainda não tem foto — escolha uma imagem para ele antes de guardar no acervo'

/**
 * Guarda o token no acervo. Devolve o item já gravado (com o nome final, que
 * pode ter ganhado sufixo).
 *
 * Duas origens de foto, porque o token tem duas:
 *  - `image`, o arquivo no disco do mestre: passa por `importTokenImage`, o
 *    mesmo importador de "Escolher imagem...", e entra reamostrado;
 *  - `imageData`, a cópia embutida (é a única foto que o token tem quando o
 *    JOGADOR escolheu a imagem dele): já vem reduzida a 256 px por
 *    `lib/tokenPhoto.ts`, então aqui ela só é decodificada e gravada.
 *
 * NOME REPETIDO: ganha sufixo numérico — "Goblin", "Goblin (2)" — reusando o
 * `uniqueMapName` que a lista de mapas já usa pelo mesmo motivo. Permitir
 * repetido era a outra opção e foi recusada: no painel o item é uma linha com
 * foto e nome, e duas linhas idênticas não dão para distinguir na hora de
 * apagar.
 */
export async function salvarNoAcervo(
  token: Pick<Token, 'name' | 'size' | 'image' | 'imageData'>,
  extras: ExtrasDaPeca = {},
): Promise<ItemDoAcervo> {
  const foto = tokenPhotoRef(token)
  // `ErroQueEnsina`, e não `Error`: a frase termina numa tarefa da pessoa
  // ("escolha uma imagem para ele antes de guardar no acervo"), e quem lança é
  // quem sabe disso. `App.tsx` lê a marca e mostra o aviso sem prazo — ver
  // `lib/erroQueEnsina.ts`.
  if (foto === null) throw new ErroQueEnsina(SEM_FOTO_PARA_SALVAR)
  return naFilaDoIndice(() => gravarTokenNoAcervo(token, foto, extrasDoItem(extras)))
}

/**
 * O miolo de `salvarNoAcervo`, já dentro da fila do índice. A imagem é gravada
 * ENTRE a leitura e a regravação do índice (a leitura vem antes para recusar o
 * trabalho sem deixar foto órfã), então a operação inteira ocupa a vez.
 */
async function gravarTokenNoAcervo(
  token: Pick<Token, 'name' | 'size'>,
  foto: string,
  extras: ExtrasDaPeca,
): Promise<ItemDoAcervo> {
  const acervo = await listarAcervo()
  exigirLeitura(acervo, 'guardar o token no acervo')

  // O nome sai ANTES da gravação da imagem. Token de mapa antigo, ou criado
  // fora do type-checker, pode chegar sem `name` — e com a conta feita depois,
  // `name.trim()` estourava com o arquivo de imagem já no disco, deixando uma
  // foto órfã que nenhum "apagar" alcança (ele só varre o que tem item no
  // índice) e um toast em inglês de sistema.
  const nomeCru = typeof token.name === 'string' ? token.name.trim() : ''
  const nomeBase = nomeCru.length > 0 ? nomeCru : NOME_PADRAO
  const tamanho = typeof token.size === 'number' && Number.isFinite(token.size) && token.size > 0 ? token.size : 1

  const id = crypto.randomUUID()
  const pasta = await pastaDoAcervo()

  let arquivo: string
  try {
    await ensureDir(pasta)
    if (isTokenPhotoData(foto)) {
      const { bytes, extensao } = fotoEmBytes(foto)
      arquivo = `token_${id}.${extensao}`
      await writeFile(await join(pasta, arquivo), bytes)
    } else {
      arquivo = nomeDeArquivo((await importTokenImage(foto, pasta, id)).destPath)
    }
  } catch (erro) {
    throw falha('guardar a imagem do token no acervo', erro)
  }

  // Token novo entra FORA de pasta: é onde o mestre procura o que acabou de
  // guardar, e escolher a pasta por ele seria adivinhar.
  const item: ItemDoAcervo = {
    id,
    nome: uniqueMapName(nomeBase, acervo.itens.map((outro) => outro.nome)),
    tamanho,
    arquivo,
    pasta: null,
    ...extras,
  }
  await gravarIndice({ ...acervo, itens: [...acervo.itens.map(semCampoDeTela), item] }, 'guardar o token no acervo')
  return item
}

export const ACERVO_NAO_LIDO =
  'não deu para ler o acervo agora, então nada foi alterado. Feche outro programa que possa estar com a pasta aberta (antivírus, sincronizador de nuvem) e tente de novo'

/**
 * Recusa a gravação enquanto o índice não pôde ser lido.
 *
 * É a guarda que impede o defeito medido em 18/09/2026: sem ela, uma leitura
 * falha virava lista vazia e a gravação seguinte passava por cima do acervo
 * inteiro, calada. Vale para salvar, apagar e renomear — todos os três
 * reescrevem o índice inteiro a partir do que leram.
 */
function exigirLeitura(acervo: AcervoCarregado, acao: string): void {
  if (acervo.lido) return
  throw acervo.recusa ?? new Error(`${acao}: ${ACERVO_NAO_LIDO}`)
}

/**
 * Fim da fila das operações que REGRAVAM o índice (salvar, apagar, renomear).
 *
 * As três leem o `acervo.json` inteiro, mexem num item e gravam o índice
 * inteiro de volta. Com duas em voo ao mesmo tempo — dois cliques rápidos em
 * "Salvar no acervo", ou um salvar enquanto o apagar anterior ainda grava —
 * ambas liam a MESMA lista, e a segunda gravação passava por cima da primeira:
 * a ficha salva antes sumia da estante, com a foto órfã na pasta e nenhum erro
 * na tela. Na fila, cada uma lê o índice que a anterior já gravou.
 *
 * A fila nunca rejeita: o erro de uma operação volta para quem a chamou, e a
 * seguinte roda do mesmo jeito.
 */
let filaDoIndice: Promise<void> = Promise.resolve()

function naFilaDoIndice<T>(operacao: () => Promise<T>): Promise<T> {
  const resultado = filaDoIndice.then(operacao)
  filaDoIndice = resultado.then(
    () => undefined,
    () => undefined,
  )
  return resultado
}

/**
 * `listarAcervo` pela fila: a leitura só começa depois das gravações já pedidas.
 *
 * É a porta da TELA (`recarregar` da store). Fora da fila, a releitura podia ler
 * o índice de antes de um movimento que ainda gravava e devolver o token para a
 * pasta antiga na tela (achado em revisão, 27/09/2026). As operações daqui de
 * dentro continuam chamando `listarAcervo` direto: elas já rodam NA fila, e
 * esperar a própria fila seria esperar a si mesmas para sempre.
 */
export function listarAcervoNaFila(): Promise<AcervoCarregado> {
  return naFilaDoIndice(listarAcervo)
}

/**
 * O que é resposta de agora (`imagemNoDisco`, `caminho`) não vira dado gravado.
 * Os extras vão junto: sem eles, renomear, mover ou apagar OUTRO token
 * regravava o índice e tirava a ficha e a mochila de todos.
 */
function semCampoDeTela(item: ItemDoAcervoNaTela): ItemDoAcervo {
  return { id: item.id, nome: item.nome, tamanho: item.tamanho, arquivo: item.arquivo, pasta: item.pasta, ...extrasDoItem(item) }
}

/**
 * Regrava o índice INTEIRO — itens, pastas e ignorados. Quem chama passa o
 * acervo que leu com a parte que mudou trocada: esquecer as pastas aqui era
 * desfazer a organização do mestre no primeiro "Salvar no acervo".
 */
async function gravarIndice(conteudo: ConteudoDoIndice, acao: string): Promise<void> {
  try {
    const caminho = await caminhoDoIndice()
    await ensureDir(await pastaDoAcervo())
    await guardarIndiceAnterior(caminho)
    await writeTextFileSafely(caminho, serializarIndice(conteudo))
  } catch (erro) {
    throw falha(acao, erro)
  }
}

/**
 * Cópia do índice ANTES de cada gravação, em `acervo.json.anterior`.
 *
 * `writeTextFileSafely` já protege contra a gravação interrompida no meio, mas
 * não contra a gravação que dá certo com a lista errada. Uma linha de defesa a
 * mais custa um arquivo pequeno e é a diferença entre "perdi 30 NPCs" e
 * "renomeie um arquivo". Melhor esforço: sem a cópia, a gravação segue — travar
 * o salvamento por causa do backup seria trocar um risco por um estorvo certo.
 */
async function guardarIndiceAnterior(caminho: string): Promise<void> {
  try {
    if (!(await exists(caminho))) return
    await writeTextFile(await join(await pastaDoAcervo(), ARQUIVO_ANTERIOR), await readTextFile(caminho))
  } catch {
    // Sem cópia desta vez; a gravação em si continua valendo.
  }
}

/**
 * A foto que o disco RECUSOU apagar.
 *
 * `ErroQueEnsina`, e não `Error`: a frase termina numa tarefa da pessoa —
 * fechar o programa que está segurando o arquivo e apagá-lo à mão —, e essa
 * tarefa acontece FORA do app, na pasta, com o nome do arquivo na mão. O nome
 * é um `token_<uuid>...`: um aviso que se apaga sozinho aos 7 s leva embora a
 * única informação que torna a tarefa possível. Mesmo argumento do conserto de
 * 21/09/2026 em `stores/toastStore.ts`, e o oposto de `IMAGEM_SUMIU_DO_ACERVO`,
 * que relata um arquivo que JÁ não existe e não deixa nada a fazer.
 *
 * `arquivos` fica no erro (e não só embutido na frase) para quem tratar poder
 * contar e listar sem reler texto.
 */
export class FotoQueSobrouNoDisco extends ErroQueEnsina {
  readonly arquivos: readonly string[]

  constructor(message: string, arquivos: readonly string[]) {
    super(message)
    this.name = 'FotoQueSobrouNoDisco'
    this.arquivos = arquivos
  }
}

/**
 * O erro é "o item saiu da estante, mas a foto ficou no disco"?
 *
 * Existe para `App.tsx` escolher a frase de abertura certa sem saber como a
 * marca é feita — mesmo motivo de `ensinaOQueFazer` em `lib/erroQueEnsina.ts`.
 */
export function fotoSobrouNoDisco(err: unknown): err is FotoQueSobrouNoDisco {
  return err instanceof FotoQueSobrouNoDisco
}

/** Frase do aviso: o que sobrou, onde, por quê, e o que a pessoa faz com isso. */
function avisoDeFotoQueSobrou(arquivos: readonly string[], pasta: string, causa: unknown): string {
  const lista = arquivos.join(', ')
  const quantos = arquivos.length === 1 ? 'a foto' : 'as fotos'
  return (
    `${quantos} ${lista} continua${arquivos.length === 1 ? '' : 'm'} em ${pasta} (${textoCru(causa)}). ` +
    'O nome já saiu da estante; feche o programa que estiver com o arquivo aberto ' +
    '(antivírus, sincronizador de nuvem, visualizador de fotos) e apague-o à mão por lá.'
  )
}

/**
 * Apaga o item e os arquivos de imagem dele.
 *
 * Varre a pasta por `token_<id>` em vez de apagar só o caminho do índice:
 * `importTokenImage` pode ter deixado DOIS arquivos (o original e a versão
 * reamostrada) e só um deles está no índice — apagar pelo índice deixaria o
 * outro na pasta para sempre.
 *
 * O ÍNDICE SAI PRIMEIRO, E ISSO É DE PROPÓSITO: tirar o item da lista é o que a
 * pessoa pediu, e segurar o nome na estante porque o antivírus não soltou o
 * arquivo faria o gesto dela não acontecer por um motivo que não é dela. O que
 * NÃO pode é a tela ficar idêntica à de um apagamento que deu certo — era esse
 * o defeito: o `catch` em volta da varredura engolia `os error 5` e a foto
 * ficava no `%APPDATA%` para sempre, calada (jornada
 * `e2e/task-jornada-apagar-limpa-disco.spec.ts`).
 *
 * A varredura NÃO para no primeiro arquivo que resiste: o item pode ter dois, e
 * apagar o que dá enquanto se anota o que sobrou deixa menos lixo do que
 * desistir no primeiro erro. Só no fim, com a lista completa, o erro sobe.
 */
export async function apagarDoAcervo(id: string): Promise<void> {
  // Só a regravação do índice ocupa a vez na fila; a varredura das fotos mexe
  // apenas em `token_<id>*`, que nenhuma outra operação toca.
  const alvo = await naFilaDoIndice(async () => {
    const acervo = await listarAcervo()
    exigirLeitura(acervo, 'apagar o token do acervo')
    const restantes = acervo.itens.filter((item) => item.id !== id)
    await gravarIndice({ ...acervo, itens: restantes.map(semCampoDeTela) }, 'apagar o token do acervo')
    return acervo.itens.find((item) => item.id === id)
  })

  const pasta = await pastaDoAcervo()
  const sobraram: string[] = []
  let causa: unknown = null
  try {
    for (const entrada of await readDir(pasta)) {
      if (!entrada.isFile || entrada.name.indexOf(`token_${id}`) !== 0) continue
      try {
        await remove(await join(pasta, entrada.name))
      } catch (erro) {
        sobraram.push(entrada.name)
        if (causa === null) causa = erro
      }
    }
  } catch (erro) {
    // Nem LISTAR a pasta deu (unidade removida, permissão negada na pasta).
    // Não dá para saber quantos arquivos são; o índice sabe o nome de um deles,
    // e um nome verdadeiro vale mais que um aviso genérico. Item que já não
    // estava no índice não tem nome nenhum a oferecer — aí vai o prefixo.
    sobraram.push(alvo === undefined ? `token_${id}*` : nomeDeArquivo(alvo.arquivo))
    causa = erro
  }

  if (sobraram.length === 0) return
  throw new FotoQueSobrouNoDisco(avisoDeFotoQueSobrou(sobraram, pasta, causa), sobraram)
}

export const ITEM_NAO_ENCONTRADO = 'este token não está mais no acervo'

/** Troca o nome do item. Mesmo sufixo numérico de `salvarNoAcervo` em caso de colisão. */
export async function renomearNoAcervo(id: string, nome: string): Promise<ItemDoAcervo> {
  return naFilaDoIndice(() => trocarNomeNoIndice(id, nome))
}

/** O miolo de `renomearNoAcervo`, já dentro da fila do índice. */
async function trocarNomeNoIndice(id: string, nome: string): Promise<ItemDoAcervo> {
  const acervo = await listarAcervo()
  exigirLeitura(acervo, 'renomear o token do acervo')
  const alvo = acervo.itens.find((item) => item.id === id)
  if (!alvo) throw new Error(ITEM_NAO_ENCONTRADO)

  const base = nome.trim().length > 0 ? nome.trim() : NOME_PADRAO
  const outros = acervo.itens.filter((item) => item.id !== id)
  const renomeado: ItemDoAcervo = { ...semCampoDeTela(alvo), nome: uniqueMapName(base, outros.map((item) => item.nome)) }
  await gravarIndice(
    { ...acervo, itens: acervo.itens.map((item) => (item.id === id ? renomeado : semCampoDeTela(item))) },
    'renomear o token do acervo',
  )
  return renomeado
}

export const PASTA_NAO_ENCONTRADA = 'esta pasta não está mais no acervo'

/** Nome que a pasta ganha quando o mestre confirma o campo vazio. */
const NOME_DE_PASTA_PADRAO = 'Pasta nova'

/**
 * Cria uma pasta no fim da lista. Nome repetido ganha o mesmo sufixo numérico
 * dos tokens ("NPCs (2)"): duas pastas com o mesmo nome não dão para
 * distinguir na hora de escolher o destino de "Mover para".
 */
export function criarPastaNoAcervo(nome: string, dentroDe?: string): Promise<PastaDoAcervo> {
  return naFilaDoIndice(async () => {
    const acervo = await listarAcervo()
    exigirLeitura(acervo, 'criar a pasta no acervo')
    // SUBPASTA: um nível só, dentro de uma pasta de cima que ainda existe.
    const mae = dentroDe === undefined ? undefined : acervo.pastas.find((pasta) => pasta.id === dentroDe && pasta.dentroDe === undefined)
    if (dentroDe !== undefined && mae === undefined) throw new Error(PASTA_NAO_ENCONTRADA)
    const base = nome.trim().length > 0 ? nome.trim() : NOME_DE_PASTA_PADRAO
    // Nome repetido conta entre as IRMÃS: "Inimigos" dentro de NPCs e uma "Inimigos" de cima não se confundem no "Mover para".
    const irmas = acervo.pastas.filter((outra) => outra.dentroDe === mae?.id)
    const pasta: PastaDoAcervo = {
      id: crypto.randomUUID(),
      nome: uniqueMapName(base, irmas.map((outra) => outra.nome)),
      recolhida: false,
      ...(mae === undefined ? {} : { dentroDe: mae.id }),
    }
    await gravarIndice(
      { ...acervo, itens: acervo.itens.map(semCampoDeTela), pastas: [...acervo.pastas, pasta] },
      'criar a pasta no acervo',
    )
    return pasta
  })
}

/** Põe o token na pasta `pasta`, ou fora de pasta com `null`. */
export function moverNoAcervo(id: string, pasta: string | null): Promise<ItemDoAcervo> {
  return naFilaDoIndice(async () => {
    const acervo = await listarAcervo()
    exigirLeitura(acervo, 'mover o token no acervo')
    const alvo = acervo.itens.find((item) => item.id === id)
    if (!alvo) throw new Error(ITEM_NAO_ENCONTRADO)
    // A pasta pode ter sido apagada entre o menu abrir e o clique: recusar é
    // melhor que gravar um token apontando para o nada, que a próxima leitura
    // jogaria para fora de pasta sem ninguém ter pedido.
    if (pasta !== null && !acervo.pastas.some((outra) => outra.id === pasta)) throw new Error(PASTA_NAO_ENCONTRADA)
    const movido: ItemDoAcervo = { ...semCampoDeTela(alvo), pasta }
    if (alvo.pasta === pasta) return movido
    await gravarIndice(
      { ...acervo, itens: acervo.itens.map((item) => (item.id === id ? movido : semCampoDeTela(item))) },
      'mover o token no acervo',
    )
    return movido
  })
}

/** Recolhe (`true`) ou expande (`false`) a pasta, e deixa gravado. */
export function recolherPastaNoAcervo(id: string, recolhida: boolean): Promise<void> {
  return naFilaDoIndice(async () => {
    const acervo = await listarAcervo()
    exigirLeitura(acervo, 'recolher a pasta do acervo')
    const alvo = acervo.pastas.find((pasta) => pasta.id === id)
    if (!alvo) throw new Error(PASTA_NAO_ENCONTRADA)
    if (alvo.recolhida === recolhida) return
    await gravarIndice(
      {
        ...acervo,
        itens: acervo.itens.map(semCampoDeTela),
        pastas: acervo.pastas.map((pasta) => (pasta.id === id ? { ...pasta, recolhida } : pasta)),
      },
      'recolher a pasta do acervo',
    )
  })
}

/**
 * Apaga a pasta, e SÓ a pasta: o que está nela SOBE UM NÍVEL (decisão 16) —
 * da subpasta para a mãe; da pasta de cima para fora de pasta, e as subpastas
 * dela viram pastas de cima. Apagar os tokens junto transformaria um gesto de
 * arrumação em perda de fichas. Devolve para onde o conteúdo foi (`null` =
 * fora de pasta), para quem chama levar as fichas de NPC junto. Pasta que já
 * não existe é pedido já cumprido — nada a gravar.
 */
export function apagarPastaDoAcervo(id: string): Promise<string | null> {
  return naFilaDoIndice(async () => {
    const acervo = await listarAcervo()
    exigirLeitura(acervo, 'apagar a pasta do acervo')
    const alvo = acervo.pastas.find((pasta) => pasta.id === id)
    if (alvo === undefined) return null
    const destino = alvo.dentroDe ?? null
    await gravarIndice(
      {
        ...acervo,
        itens: acervo.itens.map((item) => ({ ...semCampoDeTela(item), pasta: item.pasta === id ? destino : item.pasta })),
        pastas: acervo.pastas
          .filter((pasta) => pasta.id !== id)
          .map((pasta) => {
            if (pasta.dentroDe !== id) return pasta
            const { dentroDe: _mae, ...deCima } = pasta
            return deCima
          }),
      },
      'apagar a pasta do acervo',
    )
    return destino
  })
}

/**
 * MIGRAÇÃO DAS FICHAS (`lib/fichasNoAcervo.ts`): grava as subpastas que faltam,
 * numa gravação só. A que já existe com o mesmo nome dentro da mesma mãe é
 * reaproveitada (rodar duas vezes dá o mesmo acervo); a de mãe que sumiu entra
 * como pasta de cima. Devolve as pastas como ficaram no disco.
 */
export function garantirSubpastasNoAcervo(novas: readonly PastaDoAcervo[]): Promise<PastaDoAcervo[]> {
  return naFilaDoIndice(async () => {
    const acervo = await listarAcervo()
    exigirLeitura(acervo, 'organizar as fichas no acervo')
    const pastas = [...acervo.pastas]
    for (const nova of novas) {
      const mae = nova.dentroDe === undefined ? undefined : pastas.find((pasta) => pasta.id === nova.dentroDe && pasta.dentroDe === undefined)
      const jaTem = pastas.some((pasta) => pasta.id === nova.id || (pasta.nome === nova.nome && pasta.dentroDe === mae?.id))
      if (jaTem) continue
      pastas.push({ id: nova.id, nome: nova.nome, recolhida: false, ...(mae === undefined ? {} : { dentroDe: mae.id }) })
    }
    if (pastas.length === acervo.pastas.length) return pastas
    await gravarIndice({ ...acervo, itens: acervo.itens.map(semCampoDeTela), pastas }, 'organizar as fichas no acervo')
    return pastas
  })
}

export const IMAGEM_SUMIU_DO_ACERVO =
  'A imagem deste token não está mais no disco: ele foi colocado no mapa sem foto.'

/**
 * Traz a foto do acervo para DENTRO do mapa, do mesmo jeito que "Escolher
 * imagem..." faria: o arquivo é copiado para a pasta do mapa
 * (`importTokenImage`) e a cópia embutida sai junto (`buildTokenSharedPhoto`),
 * que é a única forma da foto atravessar o recorte e chegar ao jogador
 * (`lib/fogFilter.ts`).
 *
 * Copiar, e não apontar para a pasta do acervo, é o que mantém "Exportar mapa
 * (pasta)" levando a foto junto — `rebaseMapImagePaths` só reaponta o que mora
 * dentro da pasta do mapa.
 */
export async function trazerDoAcervo(
  item: ItemDoAcervoNaTela,
  mapDir: string,
  tokenId: string,
): Promise<{ image: string | null; imageData: string | null }> {
  if (!item.imagemNoDisco) return { image: null, imageData: null }
  // `caminho`, não `arquivo`: o índice guarda o NOME do arquivo, e quem copia
  // precisa do caminho absoluto resolvido contra a pasta do acervo de AGORA.
  const importada = await importTokenImage(item.caminho, mapDir, tokenId)
  let imageData: string | null = null
  try {
    imageData = await buildTokenSharedPhoto(item.caminho)
  } catch {
    // Mesmo critério de `App.tsx` ao escolher a imagem: perder a foto INTEIRA
    // porque a cópia que viaja não saiu seria trocar um problema pequeno
    // (jogador vê bolinha) por um grande (mestre também vê).
  }
  return { image: importada.destPath, imageData }
}

/** O que a peça trazida do acervo leva ao nascer no mapa. */
export interface PecaDoAcervo {
  id: string
  size: number
  image: string | null
  imageData: string | null
  npc: true
}

/**
 * A peça que sai do acervo nasce marcada como NPC: o acervo É a estante de
 * NPCs prontos do mestre, e sem a marca o Mordomo recém-colocado virava o
 * primeiro botão "Atribuir" do card de quem espera personagem (cena aberta
 * vem antes das outras). Quando o mestre quer entregar a peça a um jogador,
 * desliga "Ficha de NPC" no painel ou usa a lista completa.
 */
export function pecaDoAcervo(
  item: Pick<ItemDoAcervoNaTela, 'tamanho'>,
  tokenId: string,
  foto: { image: string | null; imageData: string | null },
): PecaDoAcervo {
  return { id: tokenId, size: item.tamanho, image: foto.image, imageData: foto.imageData, npc: true }
}
