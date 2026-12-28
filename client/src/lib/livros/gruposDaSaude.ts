import { normalizar } from '../normalizar'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { CAMPOS_DA_SAUDE, type AchadoDaSaude, type CampoDaSaude } from './saude'
import { sugestoesPara, type RegraDaSugestao } from './sugestoes'

/**
 * CORRIGIR EM LOTE, os GRUPOS (Saúde da ficha): junta os textos que a batalha
 * não lê e que dizem o mesmo, de todas as fichas, para a tela fazer UMA pergunta por
 * grupo ("o que isto quer dizer?"). Só entra o que `lerSaude` devolve como
 * "Não lê": o "Lê na hora" já funciona na batalha. Puro: sem store, sem disco.
 *
 * Dois textos são a mesma ideia quando a mesma regra de sugestão os conserta,
 * ou quando dizem as mesmas palavras trocando só o número, o atributo e o que
 * não muda o sentido ("2 vezes por luta" e "Só 3 vezes na batalha"). Palavra que
 * o app não conhece separa: na dúvida é uma pergunta a mais, nunca uma resposta
 * gravada na carta errada ("Gasta 10 de SP" e "Devolve 10 de SP").
 */

/** O que muda de uma carta para outra dentro da mesma frase. */
export interface VagaDoTexto {
  tipo: 'numero' | 'atributo' | 'dado'
  /** O número em algarismo ("duas" = "2"), o nome inteiro do atributo ("FOR." = "Força") ou o dado ("2d6"). */
  texto: string
}

/** Uma palavra, número ou dado do texto, com o lugar em que está nele (quem troca a vaga precisa do lugar). */
export interface PedacoDoTexto {
  inicio: number
  fim: number
  /** A palavra como os textos se comparam: sem acento, sem plural, com os sinônimos da mesa juntados. */
  token: string
  vaga?: VagaDoTexto
}

export interface MoldeDoTexto {
  tokens: readonly string[]
  /** A frase sem o que muda: "# vez por combate". */
  molde: string
  vagas: readonly VagaDoTexto[]
}

export const TOKEN_DO_NUMERO = '#'
export const TOKEN_DO_ATRIBUTO = '@'
export const TOKEN_DO_DADO = 'dado'
export const TOKEN_DO_PORCENTO = 'porcento'
const TOKENS_DE_VAGA: ReadonlySet<string> = new Set([TOKEN_DO_NUMERO, TOKEN_DO_ATRIBUTO, TOKEN_DO_DADO])

/** Dado, número, palavra, "%", "/" (o "por" de "10 SP/alvo") ou um sinal que diz algo; o resto é pontuação e sai. */
const PEDACO = /((?:\d+ ?)?d\d+(?![\p{L}\d]))|(\d+(?:[.,]\d+)?)|([\p{L}\p{M}]+)|(%)|(\/)|([-–−+*×<>≤≥?~≈½¼¾⅓⅔])/giu

/** O sinal como a palavra que ele quer dizer: "+10 de SP", "HP < 20", "½ da Força", "10 de SP?". */
const SINAIS: Readonly<Record<string, string>> = { '+': 'mais', '*': 'x', '×': 'x', '<': 'abaixo', '≤': 'abaixo', '>': 'acima', '≥': 'acima', '?': 'talvez', '~': 'talvez', '≈': 'talvez', '½': 'metade', '¼': 'quarto', '¾': 'quarto', '⅓': 'terco', '⅔': 'terco' }

/** "uma vez", "duas batalhas": número por extenso só conta colado no que se conta ("dois golpes" não é número). */
const NUMERO_POR_EXTENSO: Readonly<Record<string, string>> = { um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7', oito: '8', nove: '9', dez: '10' }
const CONTADOS: ReadonlySet<string> = new Set(['vez', 'turno'])
/** Destes, "um" é artigo ("em uma batalha"); de "dois" para cima é conta ("a cada duas batalhas"). */
const PRAZOS: ReadonlySet<string> = new Set(['combate', 'dia', 'noite', 'sessao', 'cena', 'hora', 'minuto', 'semana', 'mes'])
const UM: ReadonlySet<string> = new Set(['um', 'uma'])

/** Ficam com o "s": não são plural, ou o plural diz outra coisa ("todas as condições" são as condições; "toda a munição" não é a munição). */
const SEM_PLURAL: ReadonlySet<string> = new Set(['apos', 'depois', 'antes', 'apenas', 'bonus', 'simples', 'mais', 'menos', 'gratis', 'todos', 'todas'])

/** Palavras diferentes para a mesma coisa na mesa (já no singular). */
const SINONIMOS: Readonly<Record<string, string>> = { batalha: 'combate', luta: 'combate', rodada: 'turno', vida: 'hp', uso: 'vez', apos: 'depois', mese: 'mes' }

/** Palavras que não mudam o sentido: ficam fora da comparação (já no singular). */
const VAZIAS: ReadonlySet<string> = new Set([
  'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'em', 'por', 'pelo', 'pela', 'e', 'o', 'a', 'os', 'as', 'ao', 'aos', 'um', 'uma', 'com', 'para', 'pra', 'pro', 'que', 'se', 'so', 'apenas', 'ate',
  'pode', 'poder', 'usar', 'usa', 'usado', 'usada', 'ser', 'isso', 'isto', 'este', 'esta', 'esse', 'essa', 'ele', 'ela', 'seu', 'sua',
])

/** Os prazos menores que a batalha, ou de fora dela. */
export const PRAZOS_QUE_NAO_SAO_A_BATALHA = ['turno', 'dia', 'noite', 'sessao', 'cena', 'hora', 'minuto', 'semana', 'mes'] as const

/** As palavras que só nomeiam o próprio campo: não se perde nada quando saem dele, e a frase é a mesma com ou sem elas. */
export const PALAVRAS_DO_CAMPO: Readonly<Record<CampoDaSaude, readonly string[]>> = {
  tempo: ['tempo', 'recarga', 'recarrega', 'recarregar', 'espera', 'esperar', 'aguarda', 'aguardar', 'intervalo', 'novo', 'novamente', 'depois', 'volta', 'cada', 'maximo', 'limite', 'toda', 'todo', 'todas', 'todos', 'dar'],
  acao: ['acao', 'gasta', 'gastar', 'tipo', 'turno', 'vez'],
  custo: ['custo', 'custa', 'gasta', 'gastar', 'consome', 'consumir', 'perde', 'perder', 'paga', 'pagar', 'ponto', 'total', 'vez'],
  dano: ['dano', 'dar', 'causa', 'causar', 'mais', 'dele', 'dela'],
}

/** As palavras que mudam a regra do jogo: "30 de HP" e "30 de SP" diferem numa só, e são preços diferentes. */
const PALAVRAS_DE_REGRA = [
  'sp',
  'hp',
  'combate',
  ...PRAZOS_QUE_NAO_SAO_A_BATALHA,
  'simples',
  'completa',
  'bonus',
  'livre',
  'movimento',
  'passiva',
  'reacao',
  'overload',
  'transformacao',
  'antes',
  'volta',
  'curto',
  'longo',
  'alvo',
  'aliado',
  'inimigo',
] as const

/** "10 SP por aliado" conta por cabeça: é "por <coisa>", e não só uma frase que fala em aliado. */
const PESSOAS: ReadonlySet<string> = new Set(['alvo', 'aliado', 'inimigo'])

/**
 * As RESSALVAS: o que inverte, limita ou deixa solto o que a frase diz. Com uma
 * delas o app nunca traz resposta marcada, porque nenhuma resposta pronta diz
 * "metade", "se errar" ou "devolve". A palavra que falta aqui também não vira
 * palpite: `respostasDaSaude.ts` só marca a frase em que conhece tudo.
 */
const PALAVRAS_DA_RESSALVA = [
  ['nega', ['nao', 'sem', 'nunca', 'jamais', 'nem', 'nenhum', 'nenhuma', 'nada']],
  ['condicao', ['se', 'caso', 'quando', 'enquanto', 'exceto', 'salvo', 'senao', 'precisa', 'precisar', 'requer', 'exige']],
  ['opcional', ['ou', 'talvez', 'opcional', 'escolhe', 'escolher']],
  ['fracao', [TOKEN_DO_PORCENTO, 'metade', 'meio', 'meia', 'terco', 'quarto', 'dobro', 'dobra', 'dobrar', 'triplo', 'triplica', 'tudo', 'resto', 'restante', 'sobra', 'sobrar', 'sobrou']],
  ['depende', ['depende', 'depender', 'dependendo', 'conforme', 'igual', 'equivalente', 'proporcional', 'variavel', 'varia', 'nivel', 'quanto']],
  ['limite', ['ate', 'maximo', 'limite', 'minimo', 'acima', 'abaixo']],
  ['devolve', ['devolve', 'devolver', 'restitui', 'reembolsa']],
  ['recupera', ['recupera', 'recuperar', 'cura', 'curar', 'restaura', 'restaurar', 'regenera', 'regenerar']],
  ['ganha', ['ganha', 'ganhar', 'recebe', 'receber', 'obtem']],
  ['rouba', ['rouba', 'roubar', 'suga', 'sugar', 'drena', 'drenar', 'absorve', 'absorver', 'tira', 'tirar', 'toma', 'tomar']],
  ['aumenta', ['aumenta', 'aumentar', 'acrescenta', 'adiciona', 'soma', 'somar', 'extra', 'adicional']],
  ['reduz', ['reduz', 'reduzir', 'diminui', 'diminuir', 'desconta', 'desconto', 'economiza', 'poupa']],
  ['dura', ['dura', 'durar', 'duracao', 'durante', 'permanece', 'ativo', 'ativa']],
  // "10 de SP para ele": o número é de outra pessoa. Quem reconhece é o lugar na frase (`sentidoNoLugar`).
  ['outro', []],
] as const satisfies readonly (readonly [string, readonly string[]])[]
type Ressalva = (typeof PALAVRAS_DA_RESSALVA)[number][0]

/** O que uma palavra de regra diz. "por <coisa>" = conta por algo que não é prazo nem recurso ("10 SP por metro"). */
export type Sentido = (typeof PALAVRAS_DE_REGRA)[number] | Ressalva | 'menos' | 'espera' | 'depois' | 'perde' | 'todos' | 'todo turno' | `por ${string}`

const RESSALVAS: ReadonlySet<string> = new Set(PALAVRAS_DA_RESSALVA.map(([ressalva]) => ressalva))

/** O texto nega, põe condição, fala de uma parte, de um limite, de um número que depende de outra coisa, ou do contrário de gastar? */
export function temRessalva(sentidos: ReadonlySet<Sentido>): boolean {
  return [...sentidos].some((sentido) => RESSALVAS.has(sentido) || sentido.startsWith('por '))
}

const comSentido = (sentido: Sentido, palavras: readonly string[]): [string, Sentido][] => palavras.map((palavra) => [palavra, sentido])
const SENTIDO_DA_PALAVRA: ReadonlyMap<string, Sentido> = new Map<string, Sentido>([
  ...PALAVRAS_DE_REGRA.map((palavra): [string, Sentido] => [palavra, palavra]),
  ...PALAVRAS_DA_RESSALVA.flatMap(([ressalva, palavras]) => comSentido(ressalva, palavras)),
  ...comSentido('espera', ['espera', 'esperar', 'esperando', 'recarga', 'recarrega', 'recarregar', 'descansa', 'descansar', 'aguarda', 'aguardar', 'intervalo', 'novo', 'novamente']),
  ...comSentido('perde', ['perde', 'perder']),
  ['completo', 'completa'],
  ['passivo', 'passiva'],
])

/** "a menos que", "sempre que", "toda vez que", "desde que". */
const ABRE_CONDICAO: ReadonlySet<string> = new Set(['menos', 'sempre', 'vez', 'desde', 'contanto', 'assim', 'logo', 'ate'])

/** A ligação antes de uma pessoa: "do aliado para o alvo" e "do alvo para o aliado" têm as mesmas palavras. */
const LIGACAO: Readonly<Record<string, string | undefined>> = { de: 'de', do: 'de', da: 'de', dos: 'de', das: 'de', para: 'para', pra: 'para', pro: 'para', ao: 'para', aos: 'para', em: 'em', no: 'em', na: 'em', com: 'com' }

/** "aliado" com a ligação dele ("para aliado"); sem ligação, ou se não é pessoa, a palavra como está. */
function comLigacao(tokens: readonly string[], i: number): string {
  if (!PESSOAS.has(tokens[i])) return tokens[i]
  // Entre a ligação e a pessoa só cabem artigos ("em um aliado").
  let antes = i - 1
  while (antes >= 0 && VAZIAS.has(tokens[antes]) && LIGACAO[tokens[antes]] === undefined) antes -= 1
  const ligacao = LIGACAO[tokens[antes]]
  return ligacao === undefined ? tokens[i] : `${ligacao} ${tokens[i]}`
}

/** O sentido da palavra no lugar em que está;`undefined` = ali ela não muda a regra. */
function sentidoNoLugar(tokens: readonly string[], i: number, campo: CampoDaSaude): Sentido | undefined {
  const [antes, token, depois] = [tokens[i - 1], tokens[i], tokens[i + 1]]
  switch (token) {
    // Na Ação, "do turno" só diz quando se usa a ação; "por turno" pesa em qualquer campo (`sentidosDe`).
    case 'turno':
      return campo === 'acao' ? undefined : 'turno'
    // "até 3 vezes" é o jeito comum de dizer "3 vezes"; "até 30 de SP" deixa o preço solto.
    case 'ate':
    case 'maximo':
    case 'limite':
      return campo === 'tempo' && tokens.includes('vez') ? undefined : 'limite'
    case 'menos':
      return depois === 'de' || antes === 'pelo' || antes === 'ao' ? 'limite' : 'menos'
    // No Dano, "10 mais a Força" é a conta; "10 a mais" e "mais de 10" não.
    case 'mais':
      return campo === 'dano' && i > 0 && antes !== 'a' && depois !== undefined && depois !== 'de' ? undefined : 'aumenta'
    case 'que':
      return antes !== undefined && ABRE_CONDICAO.has(antes) ? 'condicao' : undefined
    // "Pode usar 2 vezes" é o normal do Tempo; "pode gastar 10 de SP" é escolha.
    case 'pode':
    case 'poder':
      return campo === 'tempo' ? undefined : 'opcional'
    case 'ele':
    case 'ela':
      return campo === 'custo' || LIGACAO[antes] === 'para' ? 'outro' : undefined
    // "Dá 10 de SP", "dá uma ação bônus": é de quem recebe. No Tempo e no Dano é o normal ("Dá para usar 2 vezes", "dá 20 de dano").
    case 'dar':
      return campo === 'custo' || campo === 'acao' ? 'ganha' : undefined
    // No Custo, "por uso" é o caso comum; "perde a vez" é o turno.
    case 'vez':
      return campo === 'custo' && !['por', 'cada', 'toda'].includes(antes) ? 'turno' : undefined
    // "3 turnos depois de usar" é a espera; "depois de 3 vezes" é outra regra.
    case 'depois':
      return tokens.includes('turno') ? undefined : 'depois'
    case 'todo':
    case 'toda':
    case 'todos':
    case 'todas': {
      const seguinte = tokens.slice(i + 1).find((palavra) => !VAZIAS.has(palavra))
      if (seguinte === 'sp' || seguinte === 'hp') return 'fracao'
      if (seguinte === 'turno') return pesaACadaTurno(campo) ? 'todo turno' : undefined
      return seguinte !== undefined && PESSOAS.has(seguinte) ? 'todos' : undefined
    }
    default:
      return SENTIDO_DA_PALAVRA.get(token)
  }
}

/** "10 de SP a cada turno" e "10 de SP no turno em que usa" são preços diferentes; no Tempo, "1 vez por turno" e "1 vez no turno" são a mesma regra. */
const pesaACadaTurno = (campo: CampoDaSaude): boolean => campo === 'custo' || campo === 'dano'

/**
 * O que o texto diz que muda a regra do jogo. Dois textos só se juntam quando
 * dizem o mesmo aqui: "por dia" e "por batalha" são quase a mesma frase e regras diferentes.
 */
export function sentidosDe(tokens: readonly string[], campo: CampoDaSaude): Set<Sentido> {
  const sentidos = new Set<Sentido>()
  tokens.forEach((token, i) => {
    const sentido = sentidoNoLugar(tokens, i, campo)
    if (sentido !== undefined) sentidos.add(sentido)
    if (token !== 'por' && token !== 'cada') return
    // "por 3 turnos" é quanto dura; "a cada 3 turnos" é de quanto em quanto.
    if (tokens[i + 1] === TOKEN_DO_NUMERO) {
      if (token === 'por' && tokens[i + 2] === 'turno') sentidos.add('dura')
      return
    }
    const medida = tokens.slice(i + 1).find((seguinte) => !VAZIAS.has(seguinte))
    // "3 vezes cada": por cabeça, sem dizer de quem.
    if (medida === undefined && token === 'cada') sentidos.add('por cada')
    // "por uso" é o caso comum: não muda nada.
    if (medida === undefined || medida === 'vez' || medida === 'cada' || TOKENS_DE_VAGA.has(medida)) return
    if (medida === 'turno' && pesaACadaTurno(campo)) sentidos.add('todo turno')
    const conhecida = PESSOAS.has(medida) ? undefined : SENTIDO_DA_PALAVRA.get(medida)
    sentidos.add(conhecida ?? (`por ${medida}` as const))
  })
  return sentidos
}

export function ehPalavraVazia(token: string): boolean {
  return VAZIAS.has(token)
}

function noSingular(palavra: string): string {
  if (palavra.length <= 3 || SEM_PLURAL.has(palavra)) return palavra
  if (palavra.endsWith('oes')) return `${palavra.slice(0, -3)}ao`
  if (palavra.endsWith('zes')) return palavra.slice(0, -2)
  return palavra.endsWith('s') ? palavra.slice(0, -1) : palavra
}

function tokenDaPalavra(chave: string): string {
  const singular = noSingular(chave)
  return SINONIMOS[singular] ?? singular
}

/** As palavras de cada atributo do sistema (nome e abreviação), as mais compridas primeiro. */
function nomesDosAtributos(sistema: SistemaDeRpg): { palavras: string[]; nome: string; abreviado: boolean }[] {
  return sistema.atributos
    .flatMap((atributo) => [
      { palavras: normalizar(atributo.nome).split(' '), nome: atributo.nome, abreviado: false },
      { palavras: normalizar(atributo.abreviacao).split(' '), nome: atributo.nome, abreviado: true },
    ])
    .filter(({ palavras }) => palavras[0] !== '')
    .sort((a, b) => b.palavras.length - a.palavras.length)
}

interface Bruto {
  inicio: number
  fim: number
  tipo: 'dado' | 'numero' | 'palavra' | 'porcento' | 'barra' | 'sinal'
  chave: string
}

/** Os pedaços do texto, na ordem, com as vagas já reconhecidas (o atributo só no Dano: fora dele "Força" é palavra). */
export function pedacosDoTexto(texto: string, campo: CampoDaSaude, sistema: SistemaDeRpg): PedacoDoTexto[] {
  const brutos: Bruto[] = [...texto.matchAll(PEDACO)].map((achado) => ({
    inicio: achado.index,
    fim: achado.index + achado[0].length,
    tipo: achado[1] !== undefined ? 'dado' : achado[2] !== undefined ? 'numero' : achado[3] !== undefined ? 'palavra' : achado[4] !== undefined ? 'porcento' : achado[5] !== undefined ? 'barra' : 'sinal',
    chave: achado[6] ?? normalizar(achado[0]),
  }))
  const atributos = campo === 'dano' ? nomesDosAtributos(sistema) : []
  const atributoEm = (i: number) => atributos.find(({ palavras }) => palavras.every((palavra, passo) => brutos[i + passo]?.tipo === 'palavra' && brutos[i + passo].chave === palavra))
  const pedacos: PedacoDoTexto[] = []
  for (let i = 0; i < brutos.length; i += 1) {
    const { inicio, fim, tipo, chave } = brutos[i]
    if (tipo === 'dado') {
      pedacos.push({ inicio, fim, token: TOKEN_DO_DADO, vaga: { tipo: 'dado', texto: chave.replace(' ', '') } })
      continue
    }
    if (tipo === 'numero') {
      pedacos.push({ inicio, fim, token: TOKEN_DO_NUMERO, vaga: { tipo: 'numero', texto: chave } })
      continue
    }
    if (tipo === 'porcento') {
      pedacos.push({ inicio, fim, token: TOKEN_DO_PORCENTO })
      continue
    }
    if (tipo === 'barra') {
      // "10 SP/alvo" é "10 SP por alvo"; na Ação a barra separa duas ações ("Reação/Bônus").
      if (campo !== 'acao') pedacos.push({ inicio, fim, token: 'por' })
      continue
    }
    if (tipo === 'sinal') {
      const seguinte = brutos[i + 1]?.tipo
      // O traço só é conta no Dano, antes de um valor: no Custo "-15 SP" é o jeito comum de dizer "15 SP", e no resto é pontuação.
      const token = SINAIS[chave] ?? (campo === 'dano' && (seguinte === 'numero' || seguinte === 'dado' || atributoEm(i + 1) !== undefined) ? 'menos' : undefined)
      if (token !== undefined) pedacos.push({ inicio, fim, token })
      continue
    }
    const atributo = atributoEm(i)
    if (atributo !== undefined) {
      const ultimo = brutos[i + atributo.palavras.length - 1]
      // O ponto de "FOR." é da abreviação: quem troca a vaga leva os dois.
      const fimDoAtributo = atributo.abreviado && texto[ultimo.fim] === '.' ? ultimo.fim + 1 : ultimo.fim
      pedacos.push({ inicio, fim: fimDoAtributo, token: TOKEN_DO_ATRIBUTO, vaga: { tipo: 'atributo', texto: atributo.nome } })
      i += atributo.palavras.length - 1
      continue
    }
    const seguinte = brutos[i + 1]
    const porExtenso = NUMERO_POR_EXTENSO[chave]
    const contado = porExtenso === undefined || seguinte?.tipo !== 'palavra' ? '' : tokenDaPalavra(seguinte.chave)
    if (porExtenso !== undefined && (CONTADOS.has(contado) || (PRAZOS.has(contado) && !UM.has(chave)))) {
      pedacos.push({ inicio, fim, token: TOKEN_DO_NUMERO, vaga: { tipo: 'numero', texto: porExtenso } })
      continue
    }
    // Sem o acento, o "Dá" de "Dá 10 de SP" virava o "da" de "da arma", palavra vazia: quem dá passava por quem gasta.
    const ehVerboDar = chave === 'da' && (texto.slice(inicio, fim).normalize('NFC').toLowerCase() === 'dá' || seguinte?.tipo === 'numero' || seguinte?.tipo === 'dado')
    pedacos.push({ inicio, fim, token: ehVerboDar ? 'dar' : tokenDaPalavra(chave) })
  }
  return pedacos
}

/** A frase sem o que muda de carta para carta, e o que muda, na ordem. */
export function moldeDoTexto(texto: string, campo: CampoDaSaude, sistema: SistemaDeRpg): MoldeDoTexto {
  const pedacos = pedacosDoTexto(texto, campo, sistema)
  const tokens = pedacos.map((pedaco) => pedaco.token)
  return { tokens, molde: tokens.join(' '), vagas: pedacos.flatMap((pedaco) => (pedaco.vaga === undefined ? [] : [pedaco.vaga])) }
}

/** Uma carta do lote: o achado da Saúde com a ficha e o cartão de onde veio. */
export interface CartaDoLote extends AchadoDaSaude {
  /** A identidade dela na fila (`marcaDoAchado`). */
  marca: string
  /** A frase dela sem o que muda (`moldeDoTexto`): duas com o mesmo molde estão escritas do mesmo jeito. */
  molde: string
  personagem: Personagem
  cartao: CartaoDaFicha
}

export interface GrupoDaSaude {
  chave: string
  campo: CampoDaSaude
  /** A regra de sugestão que serve primeiro para as cartas dele; `null` = nenhuma. */
  familia: RegraDaSugestao | null
  /** A carta com o jeito de escrever mais repetido: é a que a pergunta mostra. */
  modelo: CartaDoLote
  /** Os textos diferentes do grupo e em quantas cartas cada um está, do jeito mais repetido para o menos. */
  escritos: readonly { texto: string; quantas: number }[]
  /** Na ordem das fichas e dos cartões. */
  cartas: readonly CartaDoLote[]
  /** Em quantas fichas. */
  fichas: number
}

export interface FilaDaSaude {
  grupos: GrupoDaSaude[]
  /** As cartas "Não lê" que o mestre pulou ou tirou de um grupo: fora da fila até ele rever. */
  puladas: number
}

/** A marca de uma carta na fila. Leva o texto: se ele muda, a marca caduca e a carta volta a ser perguntada. */
export function marcaDoAchado({ personagemId, cartaoId, campo, texto }: Pick<AchadoDaSaude, 'personagemId' | 'cartaoId' | 'campo' | 'texto'>): string {
  return JSON.stringify([personagemId, cartaoId, campo, texto])
}

/**
 * As regras que já dizem, sozinhas, o que a carta quer dizer: um grupo por
 * regra, mude o texto o que mudar. O `dadoAMao` não entra: é o dado com algo em
 * volta que o app não leu ("2d6 no mar", "2d6 de cura").
 */
const REGRAS_QUE_JUNTAM: ReadonlySet<RegraDaSugestao> = new Set<RegraDaSugestao>(['acaoSemA', 'abreviacao', 'ignoraEscudo', 'dadoNaMedia'])

/** Os cartões da ficha pelo id, os de dentro das transformações também. */
function cartoesPorId(personagem: Personagem): Map<string, CartaoDaFicha> {
  const mapa = new Map<string, CartaoDaFicha>()
  const juntar = (cartoes: readonly CartaoDaFicha[]) => {
    for (const cartao of cartoes) {
      if (!mapa.has(cartao.id)) mapa.set(cartao.id, cartao)
      juntar(cartao.subcartoes)
    }
  }
  Object.values(personagem.abas).forEach(juntar)
  return mapa
}

/**
 * Com ou sem estas a frase é a mesma: "Seguir todas as condições" e "seguir as
 * condições". O "cada" já está nos sentidos ("a cada turno" é "por turno", "10 de SP cada" é por cabeça).
 */
const NEUTRAS: Readonly<Record<CampoDaSaude, ReadonlySet<string>>> = {
  tempo: new Set(PALAVRAS_DO_CAMPO.tempo),
  acao: new Set(PALAVRAS_DO_CAMPO.acao),
  custo: new Set([...PALAVRAS_DO_CAMPO.custo, 'todas', 'todos', 'cada']),
  dano: new Set([...PALAVRAS_DO_CAMPO.dano, 'cada']),
}

/**
 * A ideia do texto: o que ele diz que muda a regra, quantas vagas tem ("Espera
 * 3 turnos" não é "Espera 2 a 4 turnos") e as palavras que sobram sem as vazias
 * e as neutras. Dois textos ficam na mesma pergunta só com a MESMA ideia: por
 * semelhança, uma palavra a mais ("Devolve") passava, e é ela que muda tudo.
 */
function ideiaDoTexto({ tokens, vagas }: MoldeDoTexto, sentidos: ReadonlySet<Sentido>, campo: CampoDaSaude): string {
  const cheias = tokens.flatMap((token, i) => (VAZIAS.has(token) ? [] : [comLigacao(tokens, i)]))
  // Com dois números, a ordem é que diz de que é cada um ("Gasta 10 de SP e ganha 5 de HP"): aí a neutra que liga ou tem sentido também conta.
  const emOrdem = vagas.length > 1
  const proprias = cheias.filter((token) => !NEUTRAS[campo].has(token) || (emOrdem && (token === 'cada' || SENTIDO_DA_PALAVRA.has(token))))
  const palavras = proprias.length > 0 ? proprias : cheias.length > 0 ? cheias : tokens
  return [[...sentidos].sort().join(','), vagas.map((vaga) => vaga.tipo).join(','), (emOrdem ? palavras : [...new Set(palavras)].sort()).join(' ')].join('|')
}

/** Ordem fixa em qualquer computador (o `localeCompare` muda com o idioma do sistema). */
function compararTexto(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function montarGrupo(chave: string, campo: CampoDaSaude, familia: RegraDaSugestao | null, cartas: readonly CartaDoLote[]): GrupoDaSaude {
  const doMolde = new Map<string, number>()
  const porTexto = new Map<string, { texto: string; molde: string; quantas: number }>()
  for (const { texto: escrito, molde } of cartas) {
    const texto = escrito.trim()
    doMolde.set(molde, (doMolde.get(molde) ?? 0) + 1)
    porTexto.set(texto, { texto, molde, quantas: (porTexto.get(texto)?.quantas ?? 0) + 1 })
  }
  // O jeito mais repetido se conta sem o número: "Só 2 vezes" e "Só 3 vezes" são o mesmo jeito.
  const escritos = [...porTexto.values()].sort((a, b) => (doMolde.get(b.molde) ?? 0) - (doMolde.get(a.molde) ?? 0) || compararTexto(a.molde, b.molde) || b.quantas - a.quantas || compararTexto(a.texto, b.texto))
  const modelo = cartas.find((carta) => carta.texto.trim() === escritos[0].texto) ?? cartas[0]
  return { chave, campo, familia, modelo, escritos, cartas, fichas: new Set(cartas.map((carta) => carta.personagemId)).size }
}

/**
 * A fila do "Corrigir em lote": os grupos do que a batalha não lê, os de mais
 * cartas primeiro (as primeiras respostas resolvem mais). `adiados` são as
 * marcas das cartas que o mestre pulou.
 */
export function agruparSaude(achados: readonly AchadoDaSaude[], personagens: readonly Personagem[], sistema: SistemaDeRpg, adiados: ReadonlySet<string>): FilaDaSaude {
  const fichas = new Map(personagens.map((personagem) => [personagem.id, personagem]))
  const cartoes = new Map<string, Map<string, CartaoDaFicha>>()
  const porIdeia = new Map<string, { campo: CampoDaSaude; familia: RegraDaSugestao | null; cartas: CartaDoLote[] }>()
  let puladas = 0

  for (const achado of achados) {
    if (achado.leitura.estado !== 'naoLe') continue
    const personagem = fichas.get(achado.personagemId)
    if (personagem === undefined) continue
    const daFicha = cartoes.get(personagem.id) ?? cartoesPorId(personagem)
    cartoes.set(personagem.id, daFicha)
    const cartao = daFicha.get(achado.cartaoId)
    if (cartao === undefined) continue
    const marca = marcaDoAchado(achado)
    if (adiados.has(marca)) {
      puladas += 1
      continue
    }
    const { campo } = achado
    const lido = moldeDoTexto(achado.texto, campo, sistema)
    const carta: CartaDoLote = { ...achado, marca, molde: lido.molde, personagem, cartao }
    const familia = sugestoesPara(campo, cartao, personagem, sistema)[0]?.regra ?? null
    const sentidos = sentidosDe(lido.tokens, campo)
    // A carta com ressalva ("ção Bônus / se errar") não segue a regra: é a pergunta da ideia dela.
    const juntaPelaRegra = familia !== null && REGRAS_QUE_JUNTAM.has(familia) && !temRessalva(sentidos)
    const ideia = juntaPelaRegra ? '' : ideiaDoTexto(lido, sentidos, campo)
    const chave = `${campo}|${familia ?? ''}|${ideia}`
    const daIdeia = porIdeia.get(chave)
    if (daIdeia === undefined) porIdeia.set(chave, { campo, familia, cartas: [carta] })
    else daIdeia.cartas.push(carta)
  }

  const grupos = [...porIdeia]
    .map(([chave, { campo, familia, cartas }]) => montarGrupo(chave, campo, familia, cartas))
    .sort((a, b) => b.cartas.length - a.cartas.length || CAMPOS_DA_SAUDE.indexOf(a.campo) - CAMPOS_DA_SAUDE.indexOf(b.campo) || compararTexto(a.chave, b.chave))
  return { grupos, puladas }
}
