import { normalizar } from '../normalizar'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { CAMPOS_DA_SAUDE, type AchadoDaSaude, type CampoDaSaude } from './saude'
import { sugestoesPara, type RegraDaSugestao } from './sugestoes'

/**
 * CORRIGIR EM LOTE, os GRUPOS (Saúde da ficha): junta por semelhança os textos
 * que a batalha não lê, de todas as fichas, para a tela fazer UMA pergunta por
 * grupo ("o que isto quer dizer?"). Só entra o que `lerSaude` devolve como
 * "Não lê": o "Lê na hora" já funciona na batalha. Puro: sem store, sem disco.
 *
 * Dois textos são a mesma ideia quando a mesma regra de sugestão os conserta,
 * ou quando dizem quase as mesmas palavras trocando só o número e o atributo
 * ("2 vezes por luta" e "Só 3 vezes na batalha"). A palavra que muda a regra do
 * jogo separa sempre: HP não é SP, "por dia" não é "por batalha".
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

/** Dado, número, palavra, "%" ou "/" (o "por" de "10 SP/alvo"); o resto é pontuação e sai. */
const PEDACO = /((?:\d+ ?)?d\d+(?![\p{L}\d]))|(\d+(?:[.,]\d+)?)|([\p{L}\p{M}]+)|(%)|(\/)/giu

/** "uma vez", "duas batalhas": número por extenso só conta colado no que se conta ("dois golpes" não é número). */
const NUMERO_POR_EXTENSO: Readonly<Record<string, string>> = { um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7', oito: '8', nove: '9', dez: '10' }
const CONTADOS: ReadonlySet<string> = new Set(['vez', 'turno'])
/** Destes, "um" é artigo ("em uma batalha"); de "dois" para cima é conta ("a cada duas batalhas"). */
const PRAZOS: ReadonlySet<string> = new Set(['combate', 'dia', 'noite', 'sessao', 'cena', 'hora', 'minuto', 'semana', 'mes'])
const UM: ReadonlySet<string> = new Set(['um', 'uma'])

/** Terminam em "s" sem ser plural. */
const SEM_PLURAL: ReadonlySet<string> = new Set(['apos', 'depois', 'antes', 'apenas', 'bonus', 'simples', 'mais', 'menos', 'gratis'])

/** Palavras diferentes para a mesma coisa na mesa (já no singular). */
const SINONIMOS: Readonly<Record<string, string>> = { batalha: 'combate', luta: 'combate', rodada: 'turno', vida: 'hp', uso: 'vez', apos: 'depois', mese: 'mes' }

/** Palavras que não mudam o sentido: ficam fora da comparação (já no singular). */
const VAZIAS: ReadonlySet<string> = new Set([
  'de', 'do', 'da', 'no', 'na', 'em', 'por', 'pelo', 'pela', 'e', 'o', 'a', 'ao', 'um', 'uma', 'com', 'para', 'pra', 'pro', 'que', 'se', 'so', 'apenas', 'ate',
  'pode', 'poder', 'usar', 'usa', 'usado', 'usada', 'ser', 'isso', 'isto', 'este', 'esta', 'esse', 'essa', 'ele', 'ela', 'seu', 'sua',
])

/** Os prazos menores que a batalha, ou de fora dela. */
export const PRAZOS_QUE_NAO_SAO_A_BATALHA = ['turno', 'dia', 'noite', 'sessao', 'cena', 'hora', 'minuto', 'semana', 'mes'] as const

/** As palavras que mudam a regra do jogo: "30 de HP" e "30 de SP" diferem numa só, e são preços diferentes. */
const PALAVRAS_DE_REGRA = [
  'sp',
  'hp',
  TOKEN_DO_PORCENTO,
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
  'menos',
  'minimo',
  'curto',
  'longo',
  'alvo',
  'aliado',
  'inimigo',
] as const

/** "10 SP por aliado" conta por cabeça: é "por <coisa>", e não só uma frase que fala em aliado. */
const PESSOAS: ReadonlySet<string> = new Set(['alvo', 'aliado', 'inimigo'])

/** O que uma palavra de regra diz. "por <coisa>" = conta por algo que não é prazo nem recurso ("10 SP por metro"). */
export type Sentido = (typeof PALAVRAS_DE_REGRA)[number] | 'nega' | 'espera' | 'dura' | `por ${string}`

const SENTIDO_DA_PALAVRA: ReadonlyMap<string, Sentido> = new Map<string, Sentido>([
  ...PALAVRAS_DE_REGRA.map((palavra): [string, Sentido] => [palavra, palavra]),
  ...['nao', 'sem', 'nunca', 'nem'].map((palavra): [string, Sentido] => [palavra, 'nega']),
  ...['espera', 'esperar', 'esperando', 'recarga', 'recarrega', 'recarregar', 'descansa', 'descansar', 'aguarda', 'aguardar', 'intervalo', 'novo', 'novamente'].map((palavra): [string, Sentido] => [palavra, 'espera']),
  ...['dura', 'durar', 'duracao', 'durante', 'enquanto', 'permanece', 'ativo', 'ativa'].map((palavra): [string, Sentido] => [palavra, 'dura']),
  ['completo', 'completa'],
  ['passivo', 'passiva'],
])

/**
 * O que o texto diz que muda a regra do jogo. Dois textos só se juntam quando
 * dizem o mesmo aqui: "por dia" e "por batalha" são quase a mesma frase e regras diferentes.
 */
export function sentidosDe(tokens: readonly string[], campo: CampoDaSaude): Set<Sentido> {
  const sentidos = new Set<Sentido>()
  tokens.forEach((token, i) => {
    const sentido = SENTIDO_DA_PALAVRA.get(token)
    // Na Ação, "do turno" só diz quando se usa a ação; "por turno" (abaixo) pesa em qualquer campo.
    if (sentido !== undefined && !(campo === 'acao' && sentido === 'turno')) sentidos.add(sentido)
    if (token !== 'por' && token !== 'cada') return
    // "por 3 turnos" é quanto dura; "a cada 3 turnos" é de quanto em quanto.
    if (tokens[i + 1] === TOKEN_DO_NUMERO) {
      if (token === 'por' && tokens[i + 2] === 'turno') sentidos.add('dura')
      return
    }
    const medida = tokens.slice(i + 1).find((seguinte) => !VAZIAS.has(seguinte))
    // "por uso" é o caso comum: não muda nada.
    if (medida === undefined || medida === 'vez' || medida === 'cada' || TOKENS_DE_VAGA.has(medida)) return
    const conhecida = PESSOAS.has(medida) ? undefined : SENTIDO_DA_PALAVRA.get(medida)
    sentidos.add(conhecida ?? (`por ${medida}` as const))
  })
  return sentidos
}

/** Na régua de Dice (0 a 1): abaixo disto as frases já dizem coisas diferentes. */
const SEMELHANCA_MINIMA = 0.7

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
  tipo: 'dado' | 'numero' | 'palavra' | 'porcento' | 'barra'
  chave: string
}

/** Os pedaços do texto, na ordem, com as vagas já reconhecidas (o atributo só no Dano: fora dele "Força" é palavra). */
export function pedacosDoTexto(texto: string, campo: CampoDaSaude, sistema: SistemaDeRpg): PedacoDoTexto[] {
  const brutos: Bruto[] = [...texto.matchAll(PEDACO)].map((achado) => ({
    inicio: achado.index,
    fim: achado.index + achado[0].length,
    tipo: achado[1] !== undefined ? 'dado' : achado[2] !== undefined ? 'numero' : achado[3] !== undefined ? 'palavra' : achado[4] !== undefined ? 'porcento' : 'barra',
    chave: normalizar(achado[0]),
  }))
  const atributos = campo === 'dano' ? nomesDosAtributos(sistema) : []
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
    const atributo = atributos.find(({ palavras }) => palavras.every((palavra, passo) => brutos[i + passo]?.tipo === 'palavra' && brutos[i + passo].chave === palavra))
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
    pedacos.push({ inicio, fim, token: tokenDaPalavra(chave) })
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

/** As regras que já dizem, sozinhas, o que a carta quer dizer: um grupo por regra, mude o texto o que mudar. */
const REGRAS_QUE_JUNTAM: ReadonlySet<RegraDaSugestao> = new Set<RegraDaSugestao>(['acaoSemA', 'abreviacao', 'ignoraEscudo', 'dadoNaMedia', 'dadoAMao'])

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

interface MoldeComCartas {
  molde: string
  palavras: ReadonlySet<string>
  /** O que ele diz que muda a regra, e quantas vagas tem: só se junta com quem tem o mesmo. */
  regra: string
  cartas: CartaDoLote[]
}

function novoMolde(carta: CartaDoLote, { molde, tokens, vagas }: MoldeDoTexto): MoldeComCartas {
  const cheias = tokens.filter((token) => !VAZIAS.has(token))
  // "Espera 3 turnos" e "Espera 2 a 4 turnos" têm as mesmas palavras: a conta das vagas é que separa.
  const regra = [...sentidosDe(tokens, carta.campo), ...vagas.map((vaga) => vaga.tipo)].sort().join('|')
  return { molde, palavras: new Set(cheias.length === 0 ? tokens : cheias), regra, cartas: [carta] }
}

/** Dice: o dobro das palavras em comum sobre a soma das duas frases. */
function semelhanca(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size + b.size === 0) return 1
  let comuns = 0
  for (const palavra of a) if (b.has(palavra)) comuns += 1
  return (2 * comuns) / (a.size + b.size)
}

/**
 * Junta os moldes parecidos. Cada um se compara sempre com o REPRESENTANTE do
 * grupo (o molde mais repetido), nunca com o último que entrou: em cadeia, de
 * parecido em parecido, a primeira e a última frase já não teriam nada a ver.
 */
function juntarParecidos(moldes: MoldeComCartas[]): MoldeComCartas[] {
  const grupos: MoldeComCartas[] = []
  for (const molde of [...moldes].sort((a, b) => b.cartas.length - a.cartas.length || compararTexto(a.molde, b.molde))) {
    let melhor: MoldeComCartas | null = null
    let nota = SEMELHANCA_MINIMA
    for (const grupo of grupos) {
      if (grupo.regra !== molde.regra) continue
      const parecido = semelhanca(grupo.palavras, molde.palavras)
      if (parecido > nota || (parecido === nota && melhor === null)) {
        melhor = grupo
        nota = parecido
      }
    }
    if (melhor === null) grupos.push({ ...molde, cartas: [...molde.cartas] })
    else melhor.cartas.push(...molde.cartas)
  }
  return grupos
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
  const porRegra = new Map<string, { campo: CampoDaSaude; familia: RegraDaSugestao; cartas: CartaDoLote[] }>()
  const porMolde = new Map<string, { campo: CampoDaSaude; familia: RegraDaSugestao | null; moldes: Map<string, MoldeComCartas> }>()
  const ordem = new Map<string, number>()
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
    ordem.set(marca, ordem.size)
    const familia = sugestoesPara(campo, cartao, personagem, sistema)[0]?.regra ?? null
    const base = `${campo}|${familia ?? ''}`
    if (familia !== null && REGRAS_QUE_JUNTAM.has(familia)) {
      const daRegra = porRegra.get(base)
      if (daRegra === undefined) porRegra.set(base, { campo, familia, cartas: [carta] })
      else daRegra.cartas.push(carta)
      continue
    }
    const moldes = porMolde.get(base)?.moldes ?? new Map<string, MoldeComCartas>()
    porMolde.set(base, { campo, familia, moldes })
    const doMolde = moldes.get(lido.molde)
    if (doMolde === undefined) moldes.set(lido.molde, novoMolde(carta, lido))
    else doMolde.cartas.push(carta)
  }

  const naOrdem = (cartas: CartaDoLote[]) => cartas.sort((a, b) => (ordem.get(a.marca) ?? 0) - (ordem.get(b.marca) ?? 0))
  const grupos = [
    ...[...porRegra].map(([chave, { campo, familia, cartas }]) => montarGrupo(chave, campo, familia, cartas)),
    ...[...porMolde].flatMap(([base, { campo, familia, moldes }]) => juntarParecidos([...moldes.values()]).map((grupo) => montarGrupo(`${base}|${grupo.molde}`, campo, familia, naOrdem(grupo.cartas)))),
  ].sort((a, b) => b.cartas.length - a.cartas.length || CAMPOS_DA_SAUDE.indexOf(a.campo) - CAMPOS_DA_SAUDE.indexOf(b.campo) || compararTexto(a.chave, b.chave))
  return { grupos, puladas }
}
