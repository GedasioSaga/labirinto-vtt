/**
 * A LEITURA DO PUZZLE vindo de fora (plano §1.6, §1.7): o `map.json` da cena,
 * o "Meus puzzles" do disco e a ação que chega pela rede. Tudo é entrada
 * hostil: arquivo editado à mão, versão de outro app, jogador mal-intencionado.
 *
 * A regra é a dos outros leitores do mapa (`lib/conteudoDoObjeto.ts`,
 * `lib/leituraDoItem.ts`): campo torto vira o padrão, campo a campo, e o
 * puzzle continua; número fora da faixa é trazido para dentro dela; texto é
 * cortado no teto; imagem só como referência de mídia (`midia:<id>`), nunca
 * `data:` (o mapa não cresce). Só o que não dá para ler de jeito nenhum volta
 * `null`.
 *
 * Compatibilidade para a frente: a mecânica de uma leva futura (`futuro`) é
 * guardada como veio, e a versão maior não é rebaixada, para que um app
 * desta leva não apague nem estrague um puzzle mais novo ao salvar o mapa.
 */
import { lerConteudoDoArquivo, MOEDAS_NO_CONTEUDO_MAX } from '../lib/conteudoDoObjeto'
import { jogadaLida } from '../lib/fechaduras/fechadura'
import { readCarriedItems } from '../lib/items'
import { ehIdDeItemDoAcervo } from '../lib/leituraDoItem'
import { ehRefDeMidia } from '../lib/midia'
import type { CarriedItem, ItemNoConteudo } from '../types/map'
import { lerCombinacao, minutosNoMostrador } from './combinacao'
import { lerCooperacao } from './cooperacao/cooperacao'
import { lerMistura } from './mistura/mistura'
import { lerCamadas } from './camadas/camadas'
import { LANCES_MAX, lerDeslizantes } from './deslizantes/deslizantes'
import { lerSombra, MOVIMENTOS_MAX } from './sombra/sombra'
import { INCLINACOES_MAX, lerBolinha } from './bolinha/bolinha'
import { lerEspelhos, MOVIMENTOS_DOS_ESPELHOS_MAX } from './espelhos/espelhos'
import { lerFios, MOVIMENTOS_DOS_FIOS_MAX } from './fios/fios'
import { lerCaixaDeMusica } from './caixaDeMusica/caixaDeMusica'
import { lerEstatuas } from './estatuas/estatuas'
import { lerOlhares } from './olhares/olhares'
import { lerOlharesNoProgresso } from './olhares/leitura'
import { lerBalanca } from './balanca/balanca'
import { lerBalancaNoProgresso } from './balanca/leitura'
import { lerBarco } from './barco/barco'
import { lerAcaoDoBarco, lerBarcoNoProgresso } from './barco/leitura'
import { LADO_DO_XADREZ_MAX, LANCES_MAX as LANCES_DO_XADREZ_MAX, lerPecas, lerXadrez, PROMOCOES as PROMOCOES_DO_XADREZ } from './xadrez/xadrez'
import { EMPURROES_MAX, ESTATUAS_MAX, LADO_DAS_ESTATUAS_MAX } from './tipos'
import { LUGARES_NA_BALANCA } from './tipos'
import { LAMINAS_DA_CAIXA_DE_MUSICA_MAX, MOVIMENTOS_DA_CAIXA_DE_MUSICA_MAX, PASSOS_DA_CAIXA_DE_MUSICA_MAX } from './tipos'
import { lerGiratorias } from './giratorias/giratorias'
import { lerInterruptores } from './interruptores/interruptores'
import { aceitaMolduraPorta, PADROES_DOS_MODELOS, POSICAO_DA_TROCA_PADRAO, PESO_DA_TROCA_PADRAO, PV_DO_CASTIGO_PADRAO, puzzleDoModelo, visualEhPorta } from './padroes'
import {
  BANDEJA_MAX,
  DOCUMENTOS_DO_DESFECHO_MAX,
  ENCAIXES_MAX,
  ESCALA_DO_CONTROLE_MAX,
  ESCALA_DO_CONTROLE_MIN,
  FORMAS_DO_ENCAIXE,
  INSCRICAO_MAX,
  MODELOS_DO_PUZZLE,
  NOME_DA_PECA_MAX,
  NOME_DO_PUZZLE_MAX,
  PESO_MAX,
  PESO_MIN,
  PESOS_MAX,
  PV_DO_CASTIGO_MAX,
  REGRAS_DO_PUZZLE,
  TAMANHO_DO_ENCAIXE_MAX,
  TAMANHO_DO_ENCAIXE_MIN,
  TEXTO_DO_CASTIGO_MAX,
  TEXTO_DO_PUZZLE_MAX,
  VERSAO_DO_PUZZLE,
  CENAS_DO_RELEVO,
  METAIS_DO_RELEVO,
  PONTOS_MAX,
  CAPACIDADE_MAX,
  ITENS_NO_RECIPIENTE_MAX,
  LIQUIDOS_DA_MISTURA,
  RECIPIENTES_MAX,
  LAMINAS_MAX,
  LADO_DAS_DESLIZANTES_MAX,
  ULTIMAS_DESLIZADAS_MAX,
  ALVO_DA_LUZ,
  CASAS_DA_LUZ,
  CASAS_DO_TRILHO,
  GIROS_DA_SOMBRA,
  PECAS_DA_SOMBRA_MAX,
  DIRECOES_DA_BOLINHA,
  LADO_DA_BOLINHA_MAX,
  GIROS_DO_ESPELHO,
  LADO_DOS_ESPELHOS_MAX,
  MOVEIS_DOS_ESPELHOS_MAX,
  CORES_DOS_FIOS,
  GIROS_DO_FIO,
  LADO_DOS_FIOS_MAX,
} from './tipos'
import { ehPlaca } from './relevo/placas'
import type { VisualDoRelevo } from './tipos'
import type {
  AcaoNoPuzzle,
  AcionamentoDoPonto,
  CastigoDoPuzzle,
  DesfechoDoPuzzle,
  DicaDoPuzzle,
  EncaixeDoPuzzle,
  FormaDoEncaixe,
  MetadesPostas,
  MinigamePuzzle,
  ModeloDoPuzzle,
  PecaPosta,
  ProgressoDoPuzzle,
  Puzzle,
  QuemMexe,
  RecipienteNoProgresso,
  RegraDoPuzzle,
  TrocaDePeso,
  VisualDoPuzzle,
} from './tipos'

/** Id de encaixe, de documento e de modelo: a forma dos do app, num teto. */
const ID_MAX = 80
const FORMA_DO_ID = /^[A-Za-z0-9_-]+$/
/** Nomes que, como chave de um objeto, mexem no protótipo dele em vez de guardar um valor. */
const IDS_PROIBIDOS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype'])
/** Id de vaga e de boneco: o app não fixa a forma (o "!" antigo usa o id do pino), só o teto. */
const ID_SOLTO_MAX = 200
/** O nome de quem pôs ("Lara"), como o nome do jogador no chat. */
const NOME_DE_QUEM_MAX = 40
const NOME_DE_QUEM_PADRAO = 'Alguém'
/** O tamanho de um encaixe sem tamanho: o meio da faixa do editor, perto dos 9,4 da Fonte. */
const TAMANHO_DO_ENCAIXE_PADRAO = 9
/** Tetos do que o progresso guarda das levas futuras e dos encaixes que o mestre já tirou. */
const ENTRADAS_DO_PROGRESSO_MAX = 64
const LISTA_DO_FUTURO_MAX = 64
/** A mecânica futura guardada como veio: maior que isto não é um puzzle, é lixo ou ataque. */
const FUTURO_MAX_CARACTERES = 64 * 1024
const ERROS_MAX = 1_000_000
const COR = /^#[0-9a-fA-F]{6}$/

// ------------------------------------------------------------------ peças pequenas

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** Corta em `max` unidades UTF-16 sem deixar meio emoji no fim (como `lib/leituraDoItem.ts`). */
function cortado(valor: string, max: number): string {
  if (valor.length <= max) return valor
  const ultima = valor.charCodeAt(max - 1)
  return valor.slice(0, ultima >= 0xd800 && ultima <= 0xdbff ? max - 1 : max)
}

/** Texto aparado no teto; o vazio vale. Não é texto: o padrão. */
function textoLido(valor: unknown, max: number, padrao: string): string {
  return typeof valor === 'string' ? cortado(valor.trim(), max) : padrao
}

/** Como `textoLido`, mas o vazio também cai no padrão (um nome precisa existir). */
function textoNaoVazio(valor: unknown, max: number, padrao: string): string {
  const texto = textoLido(valor, max, '')
  return texto === '' ? padrao : texto
}

/** Número finito trazido para a faixa; o resto, o padrão. */
function numeroEntre(valor: unknown, min: number, max: number, padrao: number): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return padrao
  return Math.min(max, Math.max(min, valor))
}

function inteiroEntre(valor: unknown, min: number, max: number, padrao: number): number {
  return Math.round(numeroEntre(valor, min, max, padrao))
}

function idLido(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor === '' || valor.length > ID_MAX || !FORMA_DO_ID.test(valor) || IDS_PROIBIDOS.has(valor)) return null
  return valor
}

function idSolto(valor: unknown): string | null {
  return typeof valor === 'string' && valor !== '' && valor.length <= ID_SOLTO_MAX ? valor : null
}

/** O id do item do acervo, com a forma dos do Acervo e fora dos nomes proibidos (vira chave de `pesos`). */
function itemIdLido(valor: unknown): string | null {
  return ehIdDeItemDoAcervo(valor) && !IDS_PROIBIDOS.has(valor) ? valor : null
}

function imagemLida(valor: unknown): string | null {
  return ehRefDeMidia(valor) ? valor : null
}

function corLida(valor: unknown, padrao: string): string {
  return typeof valor === 'string' && COR.test(valor) ? valor : padrao
}

function ehModelo(valor: unknown): valor is ModeloDoPuzzle {
  return MODELOS_DO_PUZZLE.some((modelo) => modelo === valor)
}

function ehRegra(valor: unknown): valor is RegraDoPuzzle {
  return REGRAS_DO_PUZZLE.some((regra) => regra === valor)
}

function ehForma(valor: unknown): valor is FormaDoEncaixe {
  return FORMAS_DO_ENCAIXE.some((forma) => forma === valor)
}

// ------------------------------------------------------------------ o desafio e o puzzle

/**
 * `Desafio.minigame` com `jogo: 'puzzle'`, como vem do disco ou da rede.
 * `null` = não é um puzzle. A versão 1 é a primeira: quando houver a 2, o
 * passo de 1 para 2 entra aqui, antes de ler os campos.
 */
export function lerPuzzleDoArquivo(valor: unknown): MinigamePuzzle | null {
  if (!isRecord(valor) || valor.jogo !== 'puzzle') return null
  const minigame: MinigamePuzzle = {
    jogo: 'puzzle',
    // A versão maior (app mais novo) fica como veio: rebaixá-la diria que o arquivo é desta leva.
    versao: inteiroEntre(valor.versao, VERSAO_DO_PUZZLE, Number.MAX_SAFE_INTEGER, VERSAO_DO_PUZZLE),
    npc: '',
    modeloId: idLido(valor.modeloId),
    puzzle: lerPuzzle(valor.puzzle),
  }
  if (valor.mudadaAqui === true) minigame.mudadaAqui = true
  return minigame
}

/**
 * Um `Puzzle` de fora, sempre utilizável: os campos tortos caem no padrão do
 * modelo do visual (a Fonte, se nem o visual se lê). Serve o mapa e o "Meus puzzles".
 */
export function lerPuzzle(valor: unknown): Puzzle {
  const bruto = isRecord(valor) ? valor : {}
  const visual = lerVisual(bruto.visual)
  const padrao = puzzleDoModelo(visual.tipo === 'modelo' ? visual.modelo : 'fonte')
  const futuro = lerFuturo(bruto.futuro)
  // A porta ligada abre com um visual de porta, com o medalhão das peças giratórias, com o painel dos interruptores ou com os pontos da cooperação.
  const abrePorta = visualEhPorta(visual) || futuro?.tipo === 'giratorias' || futuro?.tipo === 'interruptores' || futuro?.tipo === 'cooperacao' || futuro?.tipo === 'mistura' || futuro?.tipo === 'camadas' || futuro?.tipo === 'deslizantes' || futuro?.tipo === 'sombra' || futuro?.tipo === 'bolinha' || futuro?.tipo === 'espelhos' || futuro?.tipo === 'fios' || futuro?.tipo === 'caixaDeMusica' || futuro?.tipo === 'estatuas' || futuro?.tipo === 'xadrez' || futuro?.tipo === 'olhares' || futuro?.tipo === 'balanca' || futuro?.tipo === 'barco'
  const puzzle: Puzzle = {
    nome: textoNaoVazio(bruto.nome, NOME_DO_PUZZLE_MAX, padrao.nome),
    nomePublico: textoLido(bruto.nomePublico, NOME_DO_PUZZLE_MAX, padrao.nomePublico),
    // O painel em relevo é sempre do lugar certo: cada placa só no vão dela.
    regra: visual.tipo === 'relevo' ? 'lugarCerto' : ehRegra(bruto.regra) ? bruto.regra : padrao.regra,
    visual,
    // Sem encaixes legíveis, nenhum: inventar os do modelo criaria lugares que o progresso nunca teve.
    // As estátuas não usam encaixes (29/11, 4ª leva): os do modelo de partida não se gravam, e o dado antigo relê sem eles.
    encaixes: futuro?.tipo === 'estatuas' || futuro?.tipo === 'xadrez' || futuro?.tipo === 'olhares' || futuro?.tipo === 'balanca' || futuro?.tipo === 'barco' ? [] : lerEncaixes(bruto.encaixes),
    troca: lerTroca(bruto.troca),
    dica: lerDica(bruto.dica, padrao.dica),
    desfecho: lerDesfecho(bruto.desfecho, padrao.desfecho, abrePorta),
    castigo: lerCastigo(bruto.castigo, padrao.castigo),
    controle: lerControle(bruto.controle, padrao.controle),
  }
  if (futuro !== undefined) puzzle.futuro = futuro
  return puzzle
}

/** O painel em relevo: cena desconhecida (de um app mais novo) vira a imagem própria ainda sem imagem. */
function lerVisualDoRelevo(valor: Record<string, unknown>): VisualDoRelevo {
  const cena = CENAS_DO_RELEVO.find((uma) => uma === valor.cena) ?? null
  const metal = METAIS_DO_RELEVO.find((um) => um === valor.metal) ?? 'bronze'
  return { tipo: 'relevo', cena, imagem: cena === null ? imagemLida(valor.imagem) : null, metal }
}

function lerVisual(valor: unknown): VisualDoPuzzle {
  if (isRecord(valor) && valor.tipo === 'imagem') return { tipo: 'imagem', imagem: imagemLida(valor.imagem) }
  if (isRecord(valor) && valor.tipo === 'relevo') return lerVisualDoRelevo(valor)
  const bruto = isRecord(valor) ? valor : {}
  const modelo = ehModelo(bruto.modelo) ? bruto.modelo : 'fonte'
  const padrao = PADROES_DOS_MODELOS[modelo]
  const cores = isRecord(bruto.cores) ? bruto.cores : {}
  return {
    tipo: 'modelo',
    modelo,
    cores: { parede: corLida(cores.parede, padrao.cores.parede), chao: corLida(cores.chao, padrao.cores.chao), objeto: corLida(cores.objeto, padrao.cores.objeto) },
    inscricao: textoLido(bruto.inscricao, INSCRICAO_MAX, padrao.inscricao),
    // A Porta de brasões já é porta: a moldura Porta não existe para ela.
    moldura: bruto.moldura === 'porta' && aceitaMolduraPorta(modelo) ? 'porta' : 'original',
  }
}

function lerEncaixes(valor: unknown): EncaixeDoPuzzle[] {
  if (!Array.isArray(valor)) return []
  const vistos = new Set<string>()
  const encaixes: EncaixeDoPuzzle[] = []
  for (const bruto of valor) {
    if (encaixes.length >= ENCAIXES_MAX) break
    const encaixe = lerEncaixe(bruto)
    // Id repetido: o progresso é pelo id, então dois encaixes com o mesmo seriam o mesmo lugar.
    if (encaixe === null || vistos.has(encaixe.id)) continue
    vistos.add(encaixe.id)
    encaixes.push(encaixe)
  }
  return encaixes
}

function lerEncaixe(valor: unknown): EncaixeDoPuzzle | null {
  if (!isRecord(valor)) return null
  const id = idLido(valor.id)
  if (id === null) return null
  const lugar = {
    id,
    x: numeroEntre(valor.x, 0, 100, 50),
    y: numeroEntre(valor.y, 0, 100, 50),
    t: numeroEntre(valor.t, TAMANHO_DO_ENCAIXE_MIN, TAMANHO_DO_ENCAIXE_MAX, TAMANHO_DO_ENCAIXE_PADRAO),
    forma: ehForma(valor.forma) ? valor.forma : 'redondo',
    ...(ehPlaca(valor.placa) ? { placa: valor.placa } : {}),
  }
  if (valor.jeito !== 'metades') return { ...lugar, jeito: 'peca', itemId: itemIdLido(valor.itemId) }
  const metades: unknown[] = Array.isArray(valor.metades) ? valor.metades : []
  const vira = isRecord(valor.vira) ? valor.vira : {}
  return {
    ...lugar,
    jeito: 'metades',
    metades: [itemIdLido(metades[0]), itemIdLido(metades[1])],
    vira: { nome: textoNaoVazio(vira.nome, NOME_DA_PECA_MAX, 'Peça inteira'), imagem: imagemLida(vira.imagem) },
  }
}

/** Troca de peso sem a peça guardada não troca nada: volta `null` (o editor não deixa ligar sem ela). */
function lerTroca(valor: unknown): TrocaDePeso | null {
  if (!isRecord(valor)) return null
  const guarda = itemIdLido(valor.guarda)
  if (guarda === null) return null
  return {
    guarda,
    peso: inteiroEntre(valor.peso, PESO_MIN, PESO_MAX, PESO_DA_TROCA_PADRAO),
    pesos: lerPesos(valor.pesos),
    x: numeroEntre(valor.x, 0, 100, POSICAO_DA_TROCA_PADRAO.x),
    y: numeroEntre(valor.y, 0, 100, POSICAO_DA_TROCA_PADRAO.y),
  }
}

function lerPesos(valor: unknown): Record<string, number> {
  if (!isRecord(valor)) return {}
  const pesos = Object.entries(valor).flatMap(([itemId, peso]): [string, number][] => {
    const id = itemIdLido(itemId)
    return id === null || typeof peso !== 'number' || !Number.isFinite(peso) ? [] : [[id, inteiroEntre(peso, PESO_MIN, PESO_MAX, PESO_MIN)]]
  })
  return Object.fromEntries(pesos.slice(0, PESOS_MAX))
}

function lerDica(valor: unknown, padrao: DicaDoPuzzle): DicaDoPuzzle {
  if (!isRecord(valor)) return { ...padrao }
  if (valor.tipo === 'documento') {
    const docId = idLido(valor.docId)
    // O documento sem id não aponta para nada: a dica vira o texto vazio, que o jogador não vê.
    return docId === null ? { tipo: 'texto', texto: '' } : { tipo: 'documento', docId }
  }
  if (valor.tipo === 'texto') return { tipo: 'texto', texto: textoLido(valor.texto, TEXTO_DO_PUZZLE_MAX, '') }
  return { ...padrao }
}

/** Os itens pela mesma porta do conteúdo do baú (o tipo é o mesmo), com o teto dele. */
function lerItensDoDesfecho(valor: unknown): ItemNoConteudo[] {
  return Array.isArray(valor) ? (lerConteudoDoArquivo({ itens: valor }, 'bau')?.itens ?? []) : []
}

function lerDesfecho(valor: unknown, padrao: DesfechoDoPuzzle, podeAbrirPorta: boolean): DesfechoDoPuzzle {
  if (!isRecord(valor)) return structuredClone(padrao)
  const documentos = Array.isArray(valor.documentos) ? [...new Set(valor.documentos.flatMap((id) => idLido(id) ?? []))].slice(0, DOCUMENTOS_DO_DESFECHO_MAX) : []
  return {
    modo: valor.modo === 'texto' || valor.modo === 'cena' ? valor.modo : padrao.modo,
    texto: textoLido(valor.texto, TEXTO_DO_PUZZLE_MAX, padrao.texto),
    itens: lerItensDoDesfecho(valor.itens),
    moedas: inteiroEntre(valor.moedas, 0, MOEDAS_NO_CONTEUDO_MAX, 0),
    documentos,
    // Só um visual de porta (ou o medalhão giratório) abre a porta do mapa.
    abrePorta: valor.abrePorta === true && podeAbrirPorta,
  }
}

function lerCastigo(valor: unknown, padrao: CastigoDoPuzzle): CastigoDoPuzzle {
  if (!isRecord(valor)) return { ...padrao }
  const texto = textoLido(valor.texto, TEXTO_DO_CASTIGO_MAX, '')
  switch (valor.tipo) {
    case 'nada':
      return { tipo: 'nada' }
    case 'dano':
      return { tipo: 'dano', pv: inteiroEntre(valor.pv, 1, PV_DO_CASTIGO_MAX, PV_DO_CASTIGO_PADRAO), texto }
    case 'armadilha':
      // A armadilha pode ser só o susto (0 PV), como o texto "Uma armadilha dispara." do v2.
      return { tipo: 'armadilha', pv: inteiroEntre(valor.pv, 0, PV_DO_CASTIGO_MAX, PV_DO_CASTIGO_PADRAO), texto }
    case 'barulho':
      return { tipo: 'barulho', texto }
    default:
      return { ...padrao }
  }
}

function lerControle(valor: unknown, padrao: Puzzle['controle']): Puzzle['controle'] {
  if (!isRecord(valor)) return { ...padrao }
  return {
    x: numeroEntre(valor.x, 0, 100, padrao.x),
    y: numeroEntre(valor.y, 0, 100, padrao.y),
    s: numeroEntre(valor.s, ESCALA_DO_CONTROLE_MIN, ESCALA_DO_CONTROLE_MAX, padrao.s),
  }
}

/**
 * A combinação, ou a mecânica de uma leva futura guardada como veio (uma cópia
 * pelo JSON, que tira o que não é dado). Sem `tipo` de texto, ou grande demais: some.
 */
function lerFuturo(valor: unknown): Puzzle['futuro'] {
  // A combinação que este app joga é lida campo a campo; a de uma forma que ele não conhece segue como veio.
  const combinacao = lerCombinacao(valor)
  if (combinacao !== null) return combinacao
  // As peças giratórias também são lidas campo a campo (a imagem só como referência de mídia).
  const giratorias = lerGiratorias(valor, imagemLida)
  if (giratorias !== null) return giratorias
  const interruptores = lerInterruptores(valor)
  if (interruptores !== null) return interruptores
  const cooperacao = lerCooperacao(valor)
  if (cooperacao !== null) return cooperacao
  const mistura = lerMistura(valor)
  if (mistura !== null) return mistura
  // A mesa de luz também (a imagem só como referência de mídia).
  const camadas = lerCamadas(valor, imagemLida)
  if (camadas !== null) return camadas
  // As peças deslizantes também (a imagem só como referência de mídia).
  const deslizantes = lerDeslizantes(valor, imagemLida)
  if (deslizantes !== null) return deslizantes
  // A sombra projetada também (a imagem só como referência de mídia).
  const sombra = lerSombra(valor, imagemLida)
  if (sombra !== null) return sombra
  // O labirinto da bolinha também.
  const bolinha = lerBolinha(valor)
  if (bolinha !== null) return bolinha
  // Os espelhos e o feixe de luz também.
  const espelhos = lerEspelhos(valor)
  if (espelhos !== null) return espelhos
  // Os fios e conexões também.
  const fios = lerFios(valor)
  if (fios !== null) return fios
  // A caixa de música também.
  const caixaDeMusica = lerCaixaDeMusica(valor)
  if (caixaDeMusica !== null) return caixaDeMusica
  // O xadrez também.
  const xadrez = lerXadrez(valor)
  if (xadrez !== null) return xadrez
  // O Cada um vê uma parte também.
  const olhares = lerOlhares(valor)
  if (olhares !== null) return olhares
  // A Balança também.
  const balanca = lerBalanca(valor)
  if (balanca !== null) return balanca
  // O puzzle do barco também.
  if (isRecord(valor) && valor.tipo === 'barco') return lerBarco(valor)
  // Empurrar estátuas também.
  const estatuas = lerEstatuas(valor)
  if (estatuas !== null) return estatuas
  if (!isRecord(valor) || typeof valor.tipo !== 'string' || valor.tipo === '') return undefined
  let json: string
  try {
    json = JSON.stringify(valor)
  } catch {
    // Ciclo ou BigInt: não veio de um arquivo nem da rede, e não dá para guardar.
    return undefined
  }
  if (json.length > FUTURO_MAX_CARACTERES) return undefined
  const copia: unknown = JSON.parse(json)
  if (!isRecord(copia) || typeof copia.tipo !== 'string') return undefined
  return { ...copia, tipo: copia.tipo }
}

// ------------------------------------------------------------------ o progresso

/**
 * `Desafio.progressoDoPuzzle` como vem do disco. `undefined` = sem progresso
 * (ninguém mexeu). A peça de um encaixe que o mestre já tirou do puzzle FICA:
 * apagá-la sumiria com o item de alguém; o "Zerar progresso" a devolve.
 */
export function lerProgressoDoPuzzle(valor: unknown): ProgressoDoPuzzle | undefined {
  if (!isRecord(valor)) return undefined
  const encaixes = isRecord(valor.encaixes)
    ? Object.entries(valor.encaixes).flatMap(([id, posta]): [string, PecaPosta | MetadesPostas | null][] => (idLido(id) === null ? [] : [[id, lerPostaNoEncaixe(posta)]]))
    : []
  const progresso: ProgressoDoPuzzle = {
    rev: inteiroEntre(valor.rev, 0, Number.MAX_SAFE_INTEGER, 0),
    encaixes: Object.fromEntries(encaixes.slice(0, ENTRADAS_DO_PROGRESSO_MAX)),
    bandeja: Array.isArray(valor.bandeja) ? valor.bandeja.flatMap((pedra) => lerPecaPosta(pedra) ?? []).slice(0, BANDEJA_MAX) : [],
    trocaFeita: valor.trocaFeita === true,
    resolvido: lerResolvido(valor.resolvido),
    erros: inteiroEntre(valor.erros, 0, ERROS_MAX, 0),
  }
  const controles = lerControles(valor.controles)
  if (controles !== undefined) progresso.controles = controles
  const rotacoes = listaDe(valor.rotacoes, (n): n is number => typeof n === 'number' && Number.isFinite(n))
  if (rotacoes !== undefined) progresso.rotacoes = rotacoes
  const luzes = listaDe(valor.luzes, (n): n is boolean => typeof n === 'boolean')
  if (luzes !== undefined) progresso.luzes = luzes
  // O piano: quem tocou a última nota (o piano salvo antes de 29/11 não tem: ninguém).
  if (isRecord(valor.notaPor)) progresso.notaPor = lerQuem(valor.notaPor)
  // A cooperação: o último acionamento de cada ponto, com a hora do host e quem acionou.
  if (Array.isArray(valor.acionados)) {
    const acionados = valor.acionados.slice(0, PONTOS_MAX).map((acionado): AcionamentoDoPonto | null => {
      if (!isRecord(acionado) || typeof acionado.em !== 'number' || !Number.isFinite(acionado.em) || acionado.em <= 0) return null
      return { em: Math.min(acionado.em, Number.MAX_SAFE_INTEGER), por: lerQuem(acionado.por) }
    })
    if (acionados.some((acionado) => acionado !== null)) progresso.acionados = acionados
  }
  // A mistura de líquidos: as partes de cada líquido, os ingredientes postos (voltam a quem pôs) e o turvo.
  if (Array.isArray(valor.mistura)) {
    const mistura = valor.mistura.slice(0, RECIPIENTES_MAX).map((bruto): RecipienteNoProgresso => {
      const recipiente = isRecord(bruto) ? bruto : {}
      const partes: readonly unknown[] = Array.isArray(recipiente.partes) ? recipiente.partes : []
      return {
        partes: LIQUIDOS_DA_MISTURA.map((_, i) => inteiroEntre(partes[i], 0, CAPACIDADE_MAX, 0)),
        itens: Array.isArray(recipiente.itens) ? recipiente.itens.flatMap((item) => lerPecaPosta(item) ?? []).slice(0, ITENS_NO_RECIPIENTE_MAX) : [],
        turvo: recipiente.turvo === true,
      }
    })
    if (mistura.length > 0) progresso.mistura = mistura
  }
  // Sobrepor camadas: a pilha da mesa (ids de encaixe, de baixo para cima) e o giro de cada lâmina (o motor ainda confere com os encaixes).
  if (isRecord(valor.camadas)) {
    const brutos = valor.camadas
    const pilha = (Array.isArray(brutos.pilha) ? brutos.pilha : []).flatMap((id) => {
      const lido = idLido(id)
      return lido === null ? [] : [lido]
    })
    const giros = isRecord(brutos.giros) ? Object.entries(brutos.giros).flatMap(([id, giro]): [string, number][] => (idLido(id) === null ? [] : [[id, inteiroEntre(giro, 0, 3, 0)]])) : []
    if (pilha.length > 0) progresso.camadas = { pilha: pilha.slice(0, LAMINAS_MAX), giros: Object.fromEntries(giros.slice(0, ENTRADAS_DO_PROGRESSO_MAX)) }
  }
  // As peças deslizantes: a peça de cada casa (o motor ainda confere com o lado e a volta), os lances e quem mexeu por último.
  if (isRecord(valor.deslizantes)) {
    const brutos = valor.deslizantes
    const pecaMax = LADO_DAS_DESLIZANTES_MAX * LADO_DAS_DESLIZANTES_MAX - 1
    const casas = (Array.isArray(brutos.casas) ? brutos.casas.slice(0, pecaMax + 1) : []).map((peca) => inteiroEntre(peca, 0, pecaMax, -1))
    const ultimas = (Array.isArray(brutos.ultimas) ? brutos.ultimas.slice(-ULTIMAS_DESLIZADAS_MAX) : []).flatMap((ultima) =>
      isRecord(ultima) && inteiroEntre(ultima.peca, 0, pecaMax, -1) !== -1 ? [{ peca: inteiroEntre(ultima.peca, 0, pecaMax, 0), por: lerQuem(ultima.por) }] : [],
    )
    if (casas.length > 0 && casas.every((peca) => peca !== -1)) progresso.deslizantes = { casas, lances: inteiroEntre(brutos.lances, 0, LANCES_MAX, 0), ultimas }
  }
  // A sombra projetada: o giro e a casa de cada recorte, o lampião, os movimentos e quem mexeu por último (o motor ainda confere com o puzzle).
  if (isRecord(valor.sombra)) {
    const brutos = valor.sombra
    const giros = (Array.isArray(brutos.giros) ? brutos.giros.slice(0, PECAS_DA_SOMBRA_MAX) : []).map((giro) => inteiroEntre(giro, 0, GIROS_DA_SOMBRA - 1, -1))
    const casas = (Array.isArray(brutos.casas) ? brutos.casas.slice(0, PECAS_DA_SOMBRA_MAX) : []).map((casa) => inteiroEntre(casa, 0, CASAS_DO_TRILHO - 1, -1))
    const ultimas = (Array.isArray(brutos.ultimas) ? brutos.ultimas.slice(-ULTIMAS_DESLIZADAS_MAX) : []).flatMap((ultima) =>
      isRecord(ultima) && inteiroEntre(ultima.peca, ALVO_DA_LUZ, PECAS_DA_SOMBRA_MAX - 1, -2) !== -2 ? [{ peca: inteiroEntre(ultima.peca, ALVO_DA_LUZ, PECAS_DA_SOMBRA_MAX - 1, 0), por: lerQuem(ultima.por) }] : [],
    )
    if (giros.length > 0 && giros.length === casas.length && [...giros, ...casas].every((n) => n !== -1)) {
      progresso.sombra = { giros, casas, luz: inteiroEntre(brutos.luz, 0, CASAS_DA_LUZ - 1, 0), movimentos: inteiroEntre(brutos.movimentos, 0, MOVIMENTOS_MAX, 0), ultimas }
    }
  }
  // Espelhos e feixe de luz: o giro e a casa de cada peça móvel, os movimentos e quem mexeu por último (o motor ainda confere com o tabuleiro).
  if (isRecord(valor.espelhos)) {
    const brutos = valor.espelhos
    const giros = (Array.isArray(brutos.giros) ? brutos.giros.slice(0, MOVEIS_DOS_ESPELHOS_MAX) : []).map((giro) => inteiroEntre(giro, 0, GIROS_DO_ESPELHO - 1, -1))
    const casas = (Array.isArray(brutos.casas) ? brutos.casas.slice(0, MOVEIS_DOS_ESPELHOS_MAX) : []).map((casa) => inteiroEntre(casa, 0, LADO_DOS_ESPELHOS_MAX * LADO_DOS_ESPELHOS_MAX - 1, -1))
    const ultimas = (Array.isArray(brutos.ultimas) ? brutos.ultimas.slice(-ULTIMAS_DESLIZADAS_MAX) : []).flatMap((ultima) =>
      isRecord(ultima) && inteiroEntre(ultima.peca, 0, MOVEIS_DOS_ESPELHOS_MAX - 1, -1) !== -1 ? [{ peca: inteiroEntre(ultima.peca, 0, MOVEIS_DOS_ESPELHOS_MAX - 1, 0), por: lerQuem(ultima.por) }] : [],
    )
    if (giros.length === casas.length && [...giros, ...casas].every((n) => n !== -1)) {
      progresso.espelhos = { giros, casas, movimentos: inteiroEntre(brutos.movimentos, 0, MOVIMENTOS_DOS_ESPELHOS_MAX, 0), ultimas }
    }
  }
  // Fios e conexões: o giro de cada peça que gira, o fio de cada par, os movimentos e quem mexeu por último (o motor ainda confere com a placa).
  if (isRecord(valor.fios)) {
    const brutos = valor.fios
    const total = LADO_DOS_FIOS_MAX * LADO_DOS_FIOS_MAX
    const giros = (Array.isArray(brutos.giros) ? brutos.giros.slice(0, total) : []).map((giro) => inteiroEntre(giro, 0, GIROS_DO_FIO - 1, -1))
    const caminhos = (Array.isArray(brutos.caminhos) ? brutos.caminhos.slice(0, CORES_DOS_FIOS) : []).map((caminho) => (Array.isArray(caminho) ? caminho.slice(0, total).map((casa) => inteiroEntre(casa, 0, total - 1, -1)) : [-1]))
    const ultimas = (Array.isArray(brutos.ultimas) ? brutos.ultimas.slice(-ULTIMAS_DESLIZADAS_MAX) : []).flatMap((ultima) =>
      isRecord(ultima) && inteiroEntre(ultima.peca, 0, total - 1, -1) !== -1 ? [{ peca: inteiroEntre(ultima.peca, 0, total - 1, 0), por: lerQuem(ultima.por) }] : [],
    )
    if (giros.every((n) => n !== -1) && caminhos.every((caminho) => caminho.every((n) => n !== -1))) {
      progresso.fios = { giros, caminhos, movimentos: inteiroEntre(brutos.movimentos, 0, MOVIMENTOS_DOS_FIOS_MAX, 0), ultimas }
    }
  }
  // Empurrar estátuas: a forma da sala, as casas das estátuas, os empurrões e o último (o motor ainda confere com a sala de agora).
  if (isRecord(valor.estatuas)) {
    const brutos = valor.estatuas
    const casaMax = LADO_DAS_ESTATUAS_MAX * LADO_DAS_ESTATUAS_MAX - 1
    const sala = typeof brutos.sala === 'string' && brutos.sala.length <= 48 ? brutos.sala : null
    const casas = (Array.isArray(brutos.casas) ? brutos.casas.slice(0, ESTATUAS_MAX) : []).map((casa) => inteiroEntre(casa, 0, casaMax, -1))
    const ultima = isRecord(brutos.ultima) ? brutos.ultima : null
    const de = ultima === null ? -1 : inteiroEntre(ultima.de, 0, casaMax, -1)
    const para = ultima === null ? -1 : inteiroEntre(ultima.para, 0, casaMax, -1)
    if (sala !== null && casas.length > 0 && casas.every((casa) => casa !== -1)) {
      progresso.estatuas = {
        sala,
        casas: [...new Set(casas)].sort((a, b) => a - b),
        empurroes: inteiroEntre(brutos.empurroes, 0, EMPURROES_MAX, 0),
        ...(ultima !== null && de !== -1 && para !== -1 ? { ultima: { de, para, por: lerQuem(ultima.por), ...(ultima.puxou === true ? { puxou: true } : {}) } } : {}),
      }
    }
  }
  // O xadrez: a forma da posição, as peças, os lances e o último (o motor ainda confere com a posição de agora).
  if (isRecord(valor.xadrez)) {
    const brutos = valor.xadrez
    const casaMax = LADO_DO_XADREZ_MAX * LADO_DO_XADREZ_MAX - 1
    const posicao = typeof brutos.posicao === 'string' && brutos.posicao.length <= 256 ? brutos.posicao : null
    const ultima = isRecord(brutos.ultima) ? brutos.ultima : null
    const de = ultima === null ? -1 : inteiroEntre(ultima.de, 0, casaMax, -1)
    const para = ultima === null ? -1 : inteiroEntre(ultima.para, 0, casaMax, -1)
    const bruta = ultima !== null && isRecord(ultima.resposta) ? ultima.resposta : null
    // A peça da promoção (30/11): só as quatro em que o peão vira.
    const promovida = (valor: unknown) => PROMOCOES_DO_XADREZ.find((tipo) => tipo === valor)
    const promoveDela = bruta === null ? undefined : promovida(bruta.promove)
    const resposta = bruta === null ? null : { de: inteiroEntre(bruta.de, 0, casaMax, -1), para: inteiroEntre(bruta.para, 0, casaMax, -1), ...(promoveDela !== undefined ? { promove: promoveDela } : {}) }
    const comResposta = ultima !== null && resposta !== null && resposta.de !== -1 && resposta.para !== -1 ? { resposta, antes: lerPecas(ultima.antes, LADO_DO_XADREZ_MAX) } : {}
    const promove = ultima === null ? undefined : promovida(ultima.promove)
    // O roque e o en passant de agora (30/11); ausentes = nenhum.
    const direitos = inteiroEntre(brutos.direitos, 1, 15, 0)
    const enPassant = inteiroEntre(brutos.enPassant, 0, casaMax, -1)
    if (posicao !== null) {
      progresso.xadrez = {
        posicao,
        pecas: lerPecas(brutos.pecas, LADO_DO_XADREZ_MAX),
        lances: inteiroEntre(brutos.lances, 0, LANCES_DO_XADREZ_MAX, 0),
        ...(direitos > 0 ? { direitos } : {}),
        ...(enPassant >= 0 ? { enPassant } : {}),
        ...(ultima !== null && de !== -1 && para !== -1 ? { ultima: { de, para, por: lerQuem(ultima.por), ...(promove !== undefined ? { promove } : {}), ...comResposta } } : {}),
      }
    }
  }
  // A caixa de música: a forma da grade, os pinos e os movimentos (o motor ainda confere a grade com a melodia de agora).
  if (isRecord(valor.caixaDeMusica)) {
    const brutos = valor.caixaDeMusica
    const total = PASSOS_DA_CAIXA_DE_MUSICA_MAX * LAMINAS_DA_CAIXA_DE_MUSICA_MAX
    const grade = typeof brutos.grade === 'string' && /^\d{1,2}x\d$/.test(brutos.grade) ? brutos.grade : null
    const pinos = (Array.isArray(brutos.pinos) ? brutos.pinos.slice(0, total) : []).map((casa) => inteiroEntre(casa, 0, total - 1, -1))
    // O último furo de cada pessoa (a caixa salva antes de 29/11 não tem: ninguém marcado).
    const ultimas = (Array.isArray(brutos.ultimas) ? brutos.ultimas.slice(-ULTIMAS_DESLIZADAS_MAX) : []).flatMap((ultima) =>
      isRecord(ultima) && inteiroEntre(ultima.peca, 0, total - 1, -1) !== -1 ? [{ peca: inteiroEntre(ultima.peca, 0, total - 1, 0), por: lerQuem(ultima.por) }] : [],
    )
    if (grade !== null && pinos.every((casa) => casa !== -1)) {
      progresso.caixaDeMusica = { grade, pinos: [...new Set(pinos)].sort((a, b) => a - b), movimentos: inteiroEntre(brutos.movimentos, 0, MOVIMENTOS_DA_CAIXA_DE_MUSICA_MAX, 0), ultimas }
    }
  }
  // O Cada um vê uma parte: o arranjo e as teclas acesas (a leitura mora com ele; o motor ainda confere com o painel de agora).
  const olhares = lerOlharesNoProgresso(valor.olhares, lerQuem)
  if (olhares !== null) progresso.olhares = olhares
  // A Balança: onde está cada peça e as pesagens feitas.
  const balanca = lerBalancaNoProgresso(valor.balanca, lerQuem)
  if (balanca !== null) progresso.balanca = balanca
  // O barco: o material de cada pessoa em cada obra, os passos do gesto e os lugares examinados.
  const barco = lerBarcoNoProgresso(valor.barco, lerPecaPosta, lerQuem)
  if (barco !== null) progresso.barco = barco
  // O labirinto da bolinha: a casa, as contas, quando a tentativa começou e a última inclinação (o motor ainda confere com o labirinto).
  if (isRecord(valor.bolinha)) {
    const brutos = valor.bolinha
    const casaMax = LADO_DA_BOLINHA_MAX * LADO_DA_BOLINHA_MAX - 1
    const casa = inteiroEntre(brutos.casa, 0, casaMax, -1)
    const ultima = isRecord(brutos.ultima) ? brutos.ultima : null
    const direcao = ultima === null ? undefined : DIRECOES_DA_BOLINHA.find((lado) => lado === ultima.direcao)
    const de = ultima === null ? -1 : inteiroEntre(ultima.de, 0, casaMax, -1)
    if (casa !== -1) {
      progresso.bolinha = {
        casa,
        inclinacoes: inteiroEntre(brutos.inclinacoes, 0, INCLINACOES_MAX, 0),
        quedas: inteiroEntre(brutos.quedas, 0, INCLINACOES_MAX, 0),
        esgotados: inteiroEntre(brutos.esgotados, 0, INCLINACOES_MAX, 0),
        desde: typeof brutos.desde === 'number' && Number.isFinite(brutos.desde) && brutos.desde >= 0 ? brutos.desde : null,
        ultima: ultima !== null && direcao !== undefined && de !== -1 ? { n: inteiroEntre(ultima.n, 0, INCLINACOES_MAX, 0), de, direcao, por: lerQuem(ultima.por) } : null,
      }
    }
  }
  return progresso
}

function lerPostaNoEncaixe(valor: unknown): PecaPosta | MetadesPostas | null {
  if (!isRecord(valor)) return null
  if ('vaga' in valor) return lerPecaPosta(valor)
  const metades: MetadesPostas = { a: lerPecaPosta(valor.a), b: lerPecaPosta(valor.b) }
  return metades.a === null && metades.b === null ? null : metades
}

/** A peça posta. Sem uma vaga legível não há o que devolver; sem quem pôs, ela fica (e volta a "Alguém"). */
function lerPecaPosta(valor: unknown): PecaPosta | null {
  if (!isRecord(valor)) return null
  const vaga: CarriedItem | undefined = readCarriedItems([valor.vaga])?.[0]
  if (vaga === undefined) return null
  // Posta no puzzle ela nunca está acesa (o motor tira o aceso ao pôr).
  const { acesa: _acesa, ...apagada } = vaga
  return { vaga: apagada, por: lerQuem(valor.por) }
}

function lerQuem(valor: unknown): QuemMexe {
  const bruto = isRecord(valor) ? valor : {}
  return {
    personagemId: idSolto(bruto.personagemId),
    tokenId: idSolto(bruto.tokenId) ?? '',
    nome: textoNaoVazio(bruto.nome, NOME_DE_QUEM_MAX, NOME_DE_QUEM_PADRAO),
  }
}

function lerResolvido(valor: unknown): ProgressoDoPuzzle['resolvido'] {
  if (!isRecord(valor)) return null
  return { por: textoNaoVazio(valor.por, NOME_DE_QUEM_MAX, NOME_DE_QUEM_PADRAO), em: numeroEntre(valor.em, 0, Number.MAX_SAFE_INTEGER, 0) }
}

/** Os controles da combinação (leva 2): número, ou lista de números, por id. */
function lerControles(valor: unknown): Record<string, number | number[]> | undefined {
  if (!isRecord(valor)) return undefined
  const entradas = Object.entries(valor).flatMap(([id, controle]): [string, number | number[]][] => {
    if (idLido(id) === null) return []
    if (typeof controle === 'number' && Number.isFinite(controle)) return [[id, controle]]
    const lista = listaDe(controle, (n): n is number => typeof n === 'number' && Number.isFinite(n))
    return lista === undefined ? [] : [[id, lista]]
  })
  return entradas.length === 0 ? undefined : Object.fromEntries(entradas.slice(0, ENTRADAS_DO_PROGRESSO_MAX))
}

/** A lista só com os itens bons, no teto; vazia ou não lista = ausente. */
function listaDe<T>(valor: unknown, bom: (item: unknown) => item is T): T[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const lista = valor.filter(bom).slice(0, LISTA_DO_FUTURO_MAX)
  return lista.length === 0 ? undefined : lista
}

// ------------------------------------------------------------------ a ação vinda da rede

/** A roda ou o botão pelo índice: inteiro pequeno (o motor confere se existe). */
function indiceLido(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor < LISTA_DO_FUTURO_MAX ? valor : null
}

/** A ação de `puzzle.acao`, do jogador. `null` = não é uma ação desta leva (o host recusa). */
export function lerAcaoNoPuzzle(valor: unknown): AcaoNoPuzzle | null {
  if (!isRecord(valor)) return null
  const noBarco = lerAcaoDoBarco(valor, idSolto)
  if (noBarco !== undefined) return noBarco
  switch (valor.tipo) {
    case 'por': {
      const encaixeId = idLido(valor.encaixeId)
      const vagaId = idSolto(valor.vagaId)
      if (encaixeId === null || vagaId === null) return null
      const acao: AcaoNoPuzzle = { tipo: 'por', encaixeId, vagaId }
      if (valor.metade === 'a' || valor.metade === 'b') acao.metade = valor.metade
      return acao
    }
    case 'tirar': {
      const encaixeId = idLido(valor.encaixeId)
      return encaixeId === null ? null : { tipo: 'tirar', encaixeId }
    }
    case 'porNaBandeja': {
      const vagaId = idSolto(valor.vagaId)
      return vagaId === null ? null : { tipo: 'porNaBandeja', vagaId }
    }
    case 'tirarDaBandeja':
      return { tipo: 'tirarDaBandeja' }
    case 'trocar':
      return { tipo: 'trocar' }
    case 'girar': {
      const roda = indiceLido(valor.roda)
      const passo = valor.passo === 1 || valor.passo === -1 ? valor.passo : null
      return roda === null || passo === null ? null : { tipo: 'girar', roda, passo }
    }
    case 'ponteiro':
      return typeof valor.minutos === 'number' && Number.isFinite(valor.minutos) ? { tipo: 'ponteiro', minutos: minutosNoMostrador(valor.minutos) } : null
    case 'apertar': {
      const botao = indiceLido(valor.botao)
      return botao === null ? null : { tipo: 'apertar', botao }
    }
    case 'tentar':
      return { tipo: 'tentar' }
    case 'tecla': {
      const tecla = indiceLido(valor.tecla)
      return tecla === null ? null : { tipo: 'tecla', tecla }
    }
    case 'prato': {
      const peca = indiceLido(valor.peca)
      const lugar = LUGARES_NA_BALANCA.find((nome) => nome === valor.lugar)
      return peca === null || lugar === undefined ? null : { tipo: 'prato', peca, lugar }
    }
    case 'pesar':
      return { tipo: 'pesar' }
    case 'acusar':
      return { tipo: 'acusar' }
    case 'trocarDeLado': {
      const pedaco = indiceLido(valor.pedaco)
      return pedaco === null ? null : { tipo: 'trocarDeLado', pedaco }
    }
    case 'despejar': {
      const de = valor.de === 'fonte' ? 'fonte' : indiceLido(valor.de)
      const para = valor.para === 'ralo' || valor.para === 'receptaculo' ? valor.para : indiceLido(valor.para)
      return de === null || para === null ? null : { tipo: 'despejar', de, para }
    }
    case 'deitar': {
      const vagaId = idSolto(valor.vagaId)
      const recipiente = indiceLido(valor.recipiente)
      return vagaId === null || recipiente === null ? null : { tipo: 'deitar', vagaId, recipiente }
    }
    case 'recomecar':
      return { tipo: 'recomecar' }
    case 'empilhar': {
      const vagaId = idSolto(valor.vagaId)
      return vagaId === null ? null : { tipo: 'empilhar', vagaId }
    }
    case 'girarLamina':
    case 'moverLamina': {
      const encaixeId = idLido(valor.encaixeId)
      const passo = valor.passo === 1 || valor.passo === -1 ? valor.passo : null
      if (encaixeId === null || passo === null) return null
      return valor.tipo === 'girarLamina' ? { tipo: 'girarLamina', encaixeId, passo } : { tipo: 'moverLamina', encaixeId, passo }
    }
    case 'deslizar': {
      const peca = indiceLido(valor.peca)
      return peca === null ? null : { tipo: 'deslizar', peca }
    }
    case 'mexerSombra': {
      // O alvo é um recorte (0 a 3) ou o lampião (-1); a casa e o giro, quando vêm, são índices.
      const alvo = typeof valor.alvo === 'number' && Number.isInteger(valor.alvo) && valor.alvo >= ALVO_DA_LUZ && valor.alvo < PECAS_DA_SOMBRA_MAX ? valor.alvo : null
      const casa = valor.casa === undefined ? undefined : indiceLido(valor.casa)
      const giro = valor.giro === undefined ? undefined : indiceLido(valor.giro)
      if (alvo === null || casa === null || giro === null || (casa === undefined && giro === undefined)) return null
      return { tipo: 'mexerSombra', alvo, ...(casa !== undefined ? { casa } : {}), ...(giro !== undefined ? { giro } : {}) }
    }
    case 'mexerEspelho': {
      // A peça é o número da móvel; o giro e a casa, quando vêm, são índices (o host confere no tabuleiro).
      const peca = indiceLido(valor.peca)
      const casa = valor.casa === undefined ? undefined : indiceLido(valor.casa)
      const giro = valor.giro === undefined ? undefined : indiceLido(valor.giro)
      if (peca === null || casa === null || giro === null || (casa === undefined && giro === undefined)) return null
      return { tipo: 'mexerEspelho', peca, ...(casa !== undefined ? { casa } : {}), ...(giro !== undefined ? { giro } : {}) }
    }
    case 'empurrar': {
      // A casa da estátua, o lado e se puxa; o host confere na sala de agora.
      const casa = indiceLido(valor.casa)
      const direcao = DIRECOES_DA_BOLINHA.find((lado) => lado === valor.direcao)
      if (casa === null || casa >= LADO_DAS_ESTATUAS_MAX * LADO_DAS_ESTATUAS_MAX || direcao === undefined || (valor.puxar !== undefined && valor.puxar !== true)) return null
      return { tipo: 'empurrar', casa, direcao, ...(valor.puxar === true ? { puxar: true as const } : {}) }
    }
    case 'empurrarNoMapa': {
      // No mapa (01/12): a ficha que empurra, o lado e se puxa; o host confere a colisão no mapa de agora.
      const tokenId = idLido(valor.tokenId)
      const direcao = DIRECOES_DA_BOLINHA.find((lado) => lado === valor.direcao)
      if (tokenId === null || direcao === undefined || (valor.puxar !== undefined && valor.puxar !== true)) return null
      return { tipo: 'empurrarNoMapa', tokenId, direcao, ...(valor.puxar === true ? { puxar: true as const } : {}) }
    }
    case 'lance': {
      // A casa de onde e a de destino; o host confere a regra no tabuleiro de agora.
      const de = indiceLido(valor.de)
      const para = indiceLido(valor.para)
      const casas = LADO_DO_XADREZ_MAX * LADO_DO_XADREZ_MAX
      if (de === null || para === null || de >= casas || para >= casas || de === para) return null
      // A peça da promoção à escolha (30/11); outra coisa = sem pedido (o host usa a dama).
      const promove = PROMOCOES_DO_XADREZ.find((tipo) => tipo === valor.promove)
      return { tipo: 'lance', de, para, ...(promove !== undefined ? { promove } : {}) }
    }
    case 'fechadura': {
      // FECHADURAS: o fim do minigame da porta ou uma tentativa de senha; o host confere o resto.
      const jogada = jogadaLida(valor.jogada)
      return jogada === null ? null : { tipo: 'fechadura', jogada }
    }
    case 'pino': {
      // A casa do cilindro e se o pino entra ou sai (absoluto); o host confere a casa na grade de agora.
      const casa = indiceLido(valor.casa)
      if (casa === null || casa >= PASSOS_DA_CAIXA_DE_MUSICA_MAX * LAMINAS_DA_CAIXA_DE_MUSICA_MAX || typeof valor.ligado !== 'boolean') return null
      return { tipo: 'pino', casa, ligado: valor.ligado }
    }
    case 'girarFio': {
      // A peça é o número dela entre as que giram; o giro, absoluto (o host confere na placa).
      const peca = indiceLido(valor.peca)
      const giro = indiceLido(valor.giro)
      if (peca === null || giro === null || giro >= GIROS_DO_FIO) return null
      return { tipo: 'girarFio', peca, giro }
    }
    case 'ligarFio': {
      // O fio inteiro do par, de um terminal: o host confere se começa no terminal, anda de vizinha em vizinha e não cruza.
      const par = indiceLido(valor.par)
      if (par === null || par >= CORES_DOS_FIOS || !Array.isArray(valor.caminho) || valor.caminho.length > LADO_DOS_FIOS_MAX * LADO_DOS_FIOS_MAX) return null
      const caminho: number[] = []
      for (const bruta of valor.caminho) {
        const casa = indiceLido(bruta)
        if (casa === null) return null
        caminho.push(casa)
      }
      return { tipo: 'ligarFio', par, caminho }
    }
    case 'inclinar': {
      // Só o lado: a casa onde a bolinha para é o host quem diz.
      const direcao = DIRECOES_DA_BOLINHA.find((lado) => lado === valor.direcao)
      return direcao === undefined ? null : { tipo: 'inclinar', direcao }
    }
    default:
      return null
  }
}
