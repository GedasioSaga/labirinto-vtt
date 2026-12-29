/**
 * PUZZLES — as mensagens do puzzle (plano dos puzzles, §2.2; fase P7).
 * Aditivo como o resto do protocolo: jogador antigo cai no `default` e
 * ignora; mestre antigo responde `error invalid_message`.
 *
 *  - jogador → mestre: `puzzle.entrar` (encostou e tocou em "Examinar"),
 *    `puzzle.acao` (pôr, tirar, bandeja, trocar; na combinação, girar,
 *    ponteiro, apertar e tentar) e `puzzle.sair`;
 *  - mestre → jogador: `puzzle.vista` (o puzzle como ELE o vê, a cada
 *    mudança, a quem está dentro), `puzzle.recusado`, `puzzle.castigo` (só a
 *    quem errou, e só agora), `puzzle.resolvido` (a quem está dentro, cada um
 *    com o que ELE ganhou) e `puzzle.fechado` (o mestre mudou ou apagou).
 *
 * O host é a autoridade: o jogador só pede, e a resposta certa nunca viaja.
 * A vista é montada por lista branca em `puzzles/recorte.ts`; aqui o jogador
 * confere a forma de tudo, e a mensagem torta cai inteira em vez de virar
 * meia tela.
 *
 * Este módulo não importa `protocol.ts`, que importa daqui.
 */
import { ACABAMENTOS_DO_XADREZ, ESTADOS_DO_XADREZ, LADO_DO_XADREZ_MAX, LADO_DO_XADREZ_MIN, lerRegras as lerRegrasDoXadrez, MARCAS_DO_XADREZ_MAX, OBJETIVOS_DO_XADREZ, PECAS_DO_XADREZ_MAX, PROMOCOES as PROMOCOES_DO_XADREZ, TIPOS_DA_PECA } from '../puzzles/xadrez/xadrez'
import { ehIdDeDocumento } from '../documentos/leitor'
import { lerAcaoNoPuzzle } from '../puzzles/leitor'
import { lerOlharesNaVista } from '../puzzles/olhares/leitura'
import { lerBalancaNaVista } from '../puzzles/balanca/leitura'
import { lerBarcoNaVista } from '../puzzles/barco/leitura'
import { ESTATUAS_MAX, LADO_DAS_ESTATUAS_MAX, LADO_DAS_ESTATUAS_MIN, MATERIAIS_DAS_ESTATUAS } from '../puzzles/tipos'
import { ALGARISMOS, NOTAS_TOCADAS_MAX } from '../puzzles/combinacao'
import { NOTAS_DA_ESCALA, PASSOS_DA_CAIXA_DE_MUSICA, PAUSA } from '../puzzles/caixaDeMusica/musica'
import { teclasDoPiano } from '../puzzles/piano/piano'
import {
  FIGURAS_DAS_DESLIZANTES,
  AO_CAIR_NA_BOLINHA,
  DIRECOES_DA_BOLINHA,
  LADO_DA_BOLINHA_MAX,
  LADO_DA_BOLINHA_MIN,
  MATERIAIS_DA_BOLINHA,
  TEMPO_DA_BOLINHA_MAX,
  ALVO_DA_LUZ,
  CASAS_DA_LUZ,
  CASAS_DO_TRILHO,
  FIGURAS_DA_SOMBRA,
  GIROS_DA_SOMBRA,
  MATERIAIS_DA_SOMBRA,
  CORES_DA_LUZ,
  GIROS_DO_ESPELHO,
  LADO_DOS_ESPELHOS_MAX,
  LADO_DOS_ESPELHOS_MIN,
  MATERIAIS_DOS_ESPELHOS,
  MOVEIS_DOS_ESPELHOS_MAX,
  PECAS_DOS_ESPELHOS_MAX,
  TIPOS_DAS_PECAS_DE_LUZ,
  CORES_DOS_FIOS,
  FORMAS_DO_FIO,
  GIROS_DO_FIO,
  LADO_DOS_FIOS_MAX,
  LADO_DOS_FIOS_MIN,
  MATERIAIS_DOS_FIOS,
  MATERIAIS_DA_CAIXA_DE_MUSICA,
  ESCALAS_DA_CAIXA_DE_MUSICA,
  MODOS_DOS_FIOS,
  PECAS_DA_SOMBRA_MAX,
  LADO_DAS_DESLIZANTES_MAX,
  LADO_DAS_DESLIZANTES_MIN,
  MATERIAIS_DAS_DESLIZANTES,
  MODOS_DAS_DESLIZANTES,
  ULTIMAS_DESLIZADAS_MAX,
  BANDEJA_MAX,
  BOTOES_MAX,
  BOTOES_MIN,
  ENCAIXES_MAX,
  ESCALA_DO_CONTROLE_MAX,
  MINUTOS_NO_MOSTRADOR,
  RODAS_MAX,
  RODAS_MIN,
  ROTULO_DO_BOTAO_MAX,
  SEQUENCIA_MAX,
  SIMBOLOS_DA_RODA,
  FORMAS_DO_ENCAIXE,
  INSCRICAO_MAX,
  MODELOS_DO_PUZZLE,
  NOME_DO_PUZZLE_MAX,
  PESO_MAX,
  PV_DO_CASTIGO_MAX,
  TEXTO_DA_RECUSA,
  TEXTO_DO_CASTIGO_MAX,
  TEXTO_DO_PUZZLE_MAX,
  CENAS_DO_RELEVO,
  METAIS_DO_RELEVO,
  PLACAS_DO_RELEVO,
  ANEIS_MAX,
  ANEIS_MIN,
  DESENHOS_DAS_GIRATORIAS,
  MATERIAIS_DAS_GIRATORIAS,
  PASSOS_DO_GIRO,
  INTERRUPTORES_MAX,
  INTERRUPTORES_MIN,
  MATERIAIS_DOS_INTERRUPTORES,
  CONTROLES_DOS_INTERRUPTORES,
  OBJETIVOS_DOS_INTERRUPTORES,
  ARTES_DO_PONTO,
  JANELA_MAX,
  JANELA_MIN,
  PONTOS_MAX,
  PONTOS_MIN,
  ROTULO_DO_PONTO_MAX,
  AO_ERRAR_NA_MISTURA,
  CAPACIDADE_MAX,
  CAPACIDADE_MIN,
  INGREDIENTES_MAX,
  ITENS_NO_RECIPIENTE_MAX,
  LIQUIDOS_DA_MISTURA,
  MODOS_DA_MISTURA,
  NOME_DO_INGREDIENTE_MAX,
  RECIPIENTES_MAX,
  RECIPIENTES_MIN,
  CACOS_MAX,
  CODIGO_DAS_CAMADAS_MAX,
  FIGURAS_DAS_CAMADAS,
  LAMINAS_MAX,
  LAMINAS_MIN,
  MARCAS_DAS_LAMINAS,
  MATERIAIS_DAS_CAMADAS,
} from '../puzzles/tipos'
import type {
  AcaoNoPuzzle,
  CamadasNaVista,
  DeslizantesNaVista,
  SombraNaVista,
  EspelhosNaVista,
  PecaDeLuzNaVista,
  FiosNaVista,
  CaixaDeMusicaNaVista,
  EstatuasNaVista,
  XadrezNaVista,
  PecaDoXadrez,
  MarcaDoXadrez,
  TipoDaPeca,
  PecaDeFioNaVista,
  PecaQueFaltaNaVista,
  BolinhaNaVista,
  LaminaNaVista,
  AlvoDaMisturaNaVista,
  MisturaNaVista,
  RecipienteNaVista,
  CombinacaoNaVista,
  CooperacaoNaVista,
  PontoNaVista,
  GiratoriasNaVista,
  InterruptoresNaVista,
  EncaixeNaVista,
  FormaDoEncaixe,
  ModeloDoPuzzle,
  MotivoDaRecusa,
  PostaNaVista,
  TipoDeCastigo,
  VagaNaVista,
  VisualDoPuzzle,
  VistaDoPuzzle,
} from '../puzzles/tipos'
import { isRecord } from '../lib/fio/validar'
import { avisarCampoIgnorado, leitorTolerante } from '../lib/fio/leitorTolerante'

// ------------------------------------------------------------------ tetos do fio (só barram lixo)

/** Ids de desafio, de ficha, de encaixe e de vaga. */
export const PUZZLE_ID_MAX = 200
/** Nome de item, de quem pôs ("Lara e Bento") e título de documento. */
const NOME_NO_FIO_MAX = 120
/** Referência de imagem (`midia:<id>`); maior que isto não é referência. */
const IMAGEM_NO_FIO_MAX = 512
/** Cor do modelo (`#rrggbb`), com folga. */
const COR_NO_FIO_MAX = 32
/** Vagas da mochila na vista: a mochila de uma ficha nunca chega perto disto. */
const VAGAS_NA_VISTA_MAX = 500
const QUANTIDADE_MAX = 9999
const NUMERO_MAX = 999_999
/** Coordenada e tamanho em % do quadro, com folga para o que o leitor do mapa aceita. */
const PORCENTO_MIN = -1000
const PORCENTO_MAX = 1000
/** Itens do desfecho que viajam no `puzzle.resolvido`. */
const ITENS_DO_PREMIO_MAX = 60
const DOCUMENTOS_DO_PREMIO_MAX = 20

// ------------------------------------------------------------------ recusas

/**
 * Por que o host não deixou. Os do motor e do host (`MotivoDaRecusa`, com o
 * texto em `TEXTO_DA_RECUSA`) mais os da sala: `indisponivel` (cena em pausa,
 * puzzle fora do recorte dele, ele não está dentro), `congelado` (a ficha está
 * parada) e `ficha_recusada` (o Lobby não aceitou a ficha, e nada mudou).
 */
export type PuzzleMotivoDaRecusa = MotivoDaRecusa | 'indisponivel' | 'congelado' | 'ficha_recusada'

const MOTIVOS_DA_SALA: readonly PuzzleMotivoDaRecusa[] = ['indisponivel', 'congelado', 'ficha_recusada']

/** Para a jogadora, no puzzle e no baú: sem o nome do item nem o motivo técnico, que só o mestre lê (no aviso dele). */
export const TEXTO_DA_FICHA_RECUSADA = 'O Lobby não aceitou guardar isto na sua ficha, então nada mudou. Avise o mestre e tente de novo.'

function ehMotivoDaRecusa(valor: unknown): valor is PuzzleMotivoDaRecusa {
  if (typeof valor !== 'string') return false
  return Object.hasOwn(TEXTO_DA_RECUSA, valor) || MOTIVOS_DA_SALA.some((motivo) => motivo === valor)
}

/** O texto curto de cada recusa, na tela do jogador. */
export function textoDaRecusaDoPuzzle(motivo: PuzzleMotivoDaRecusa): string {
  switch (motivo) {
    case 'indisponivel':
      return 'Não dá para mexer neste puzzle agora.'
    case 'congelado':
      return 'Sua ficha está parada agora.'
    case 'ficha_recusada':
      return TEXTO_DA_FICHA_RECUSADA
    default:
      return TEXTO_DA_RECUSA[motivo]
  }
}

// ------------------------------------------------------------------ o que viaja

/**
 * O erro que castigou: a Ordem certa cheia na ordem errada, o peso errado na
 * bandeja, ou, na combinação, as rodas, a hora ou o botão fora da sequência.
 */
export type ErroDoPuzzleNoFio = { em: 'ordem' | 'combinacao' | 'hora' | 'sequencia' | 'mistura' | 'giros' | 'puxadas' | 'queda' | 'empurroes' | 'lances' | 'tecla' | 'pesagens' | 'falsa' | 'material' | 'fechadura' } | { em: 'peso'; soma: number; pedido: number }

/**
 * O castigo como ele chegou a quem errou. `texto` já é o do mestre ou o padrão
 * (vazio só no `nada`); `pv` é o que de fato saiu da ficha (0 no barulho, no
 * nada e na ficha sem vida).
 */
export interface CastigoDoPuzzleNoFio {
  tipo: TipoDeCastigo
  texto: string
  pv: number
}

/** O que UM jogador ganhou ao resolver: quem resolveu leva o desfecho; quem só estava dentro, nada. */
export interface PremioDoPuzzleNoFio {
  itens: { nome: string; quantidade: number }[]
  moedas: number
  /** Os títulos dos documentos que entraram agora na lista dele, com o "novo" (o que ele já tinha não volta aqui). */
  documentos: string[]
}

/** O desfecho como chega a quem está dentro: o mesmo texto para todos, o prêmio de cada um. */
export interface DesfechoDoPuzzleNoFio {
  /** O nome de quem resolveu (a ficha dele). */
  por: string
  modo: 'texto' | 'cena'
  /** O texto do desfecho (o do mestre, ou o padrão). */
  texto: string
  premio: PremioDoPuzzleNoFio
  abriuPorta: boolean
  /** PUZZLE DO BARCO: o material DELE que estava numa obra que ninguém terminou, e que já voltou à mochila. */
  voltou?: PremioDoPuzzleNoFio['itens']
}

/** Por que a tela do puzzle fechou: o mestre mudou a cópia, ou o puzzle saiu do lugar (apagado, outra cena). */
export type PuzzleFechadoMotivo = 'mudou' | 'sumiu'
const MOTIVOS_DO_FECHADO: readonly PuzzleFechadoMotivo[] = ['mudou', 'sumiu']

export type PuzzlePlayerMessage =
  /** `tokenId` ausente: o host usa a primeira ficha dele encostada e solta. */
  | { type: 'puzzle.entrar'; desafioId: string; tokenId?: string }
  /** `rev` = o da vista que ele vê; a tela velha recebe `velho` e a vista nova. */
  | { type: 'puzzle.acao'; desafioId: string; rev: number; acao: AcaoNoPuzzle }
  | { type: 'puzzle.sair'; desafioId: string }

export type PuzzleHostMessage =
  | { type: 'puzzle.vista'; vista: VistaDoPuzzle }
  | { type: 'puzzle.recusado'; desafioId: string; motivo: PuzzleMotivoDaRecusa }
  | { type: 'puzzle.castigo'; desafioId: string; erro: ErroDoPuzzleNoFio; castigo: CastigoDoPuzzleNoFio }
  | ({ type: 'puzzle.resolvido'; desafioId: string } & DesfechoDoPuzzleNoFio)
  | { type: 'puzzle.fechado'; desafioId: string; motivo: PuzzleFechadoMotivo }

// ------------------------------------------------------------------ peças pequenas

function textoAte(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max
}

function idAte(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= PUZZLE_ID_MAX
}

function inteiroAte(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
}

function porcento(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= PORCENTO_MIN && value <= PORCENTO_MAX
}

function umDaLista<T extends string>(lista: readonly T[], value: unknown): T | undefined {
  return lista.find((item) => item === value)
}

/** A imagem do fio: referência curta, ou `null`. O que não é texto (ou é grande demais) vira `null`, sem derrubar a vista. */
function imagemDoFio(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= IMAGEM_NO_FIO_MAX ? value : null
}

// ------------------------------------------------------------------ do jogador, no host

/** Do jogador, no host: a sessão confere o resto (alcance, recorte, rev, mochila). */
export function parsePuzzlePlayerMessage(value: unknown): PuzzlePlayerMessage | null {
  if (!isRecord(value) || !idAte(value.desafioId)) return null
  const desafioId = value.desafioId
  switch (value.type) {
    case 'puzzle.entrar':
      if (value.tokenId === undefined) return { type: 'puzzle.entrar', desafioId }
      return idAte(value.tokenId) ? { type: 'puzzle.entrar', desafioId, tokenId: value.tokenId } : null
    case 'puzzle.acao': {
      if (!inteiroAte(value.rev, Number.MAX_SAFE_INTEGER)) return null
      const acao = lerAcaoNoPuzzle(value.acao)
      return acao === null ? null : { type: 'puzzle.acao', desafioId, rev: value.rev, acao }
    }
    case 'puzzle.sair':
      return { type: 'puzzle.sair', desafioId }
    default:
      return null
  }
}

// ------------------------------------------------------------------ do mestre, no jogador

function lerVisual(value: unknown): VisualDoPuzzle | null {
  if (!isRecord(value)) return null
  if (value.tipo === 'imagem') return value.imagem === null ? { tipo: 'imagem', imagem: null } : { tipo: 'imagem', imagem: imagemDoFio(value.imagem) }
  if (value.tipo === 'relevo') {
    // O painel em relevo: cena de fábrica ou a imagem do mestre (`cena: null`), e o metal.
    const cena = value.cena === null ? null : umDaLista(CENAS_DO_RELEVO, value.cena)
    const metal = umDaLista(METAIS_DO_RELEVO, value.metal)
    if (cena === undefined || metal === undefined) return null
    return { tipo: 'relevo', cena, imagem: cena === null && value.imagem !== null ? imagemDoFio(value.imagem) : null, metal }
  }
  if (value.tipo !== 'modelo') return null
  const modelo: ModeloDoPuzzle | undefined = umDaLista(MODELOS_DO_PUZZLE, value.modelo)
  const moldura = value.moldura === 'original' || value.moldura === 'porta' ? value.moldura : undefined
  const cores = value.cores
  if (modelo === undefined || moldura === undefined || !textoAte(value.inscricao, INSCRICAO_MAX) || !isRecord(cores)) return null
  const { parede, chao, objeto } = cores
  if (!textoAte(parede, COR_NO_FIO_MAX) || !textoAte(chao, COR_NO_FIO_MAX) || !textoAte(objeto, COR_NO_FIO_MAX)) return null
  return { tipo: 'modelo', modelo, cores: { parede, chao, objeto }, inscricao: value.inscricao, moldura }
}

function lerPosta(value: unknown): PostaNaVista | null | undefined {
  if (value === null) return null
  if (!isRecord(value) || !textoAte(value.nome, NOME_NO_FIO_MAX) || !textoAte(value.por, NOME_NO_FIO_MAX)) return undefined
  return { nome: value.nome, imagem: imagemDoFio(value.imagem), por: value.por }
}

function lerEncaixe(value: unknown): EncaixeNaVista | null {
  if (!isRecord(value) || !idAte(value.id) || !porcento(value.x) || !porcento(value.y) || !porcento(value.t)) return null
  const forma: FormaDoEncaixe | undefined = umDaLista(FORMAS_DO_ENCAIXE, value.forma)
  const jeito = value.jeito === 'peca' || value.jeito === 'metades' ? value.jeito : undefined
  const posta = lerPosta(value.posta)
  if (forma === undefined || jeito === undefined || posta === undefined) return null
  const encaixe: EncaixeNaVista = { id: value.id, x: value.x, y: value.y, t: value.t, forma, jeito, posta }
  // Fase 2 da arrumação: as metades e a placa tortas saem sozinhas com aviso, e o encaixe chega sem elas.
  const metades = opcionalNaVista('metadesPostas', value.metadesPostas, (item) => (item === 0 || item === 1 || item === 2 ? item : null))
  if (metades !== undefined) encaixe.metadesPostas = metades
  // A placa do painel em relevo (o desenho do vão).
  const placa = opcionalNaVista('placa', value.placa, (item) => (inteiroAte(item, PLACAS_DO_RELEVO - 1) ? item : null))
  if (placa !== undefined) encaixe.placa = placa
  return encaixe
}

function lerTroca(value: unknown): VistaDoPuzzle['troca'] | undefined {
  if (value === null) return null
  if (!isRecord(value) || !porcento(value.x) || !porcento(value.y) || !inteiroAte(value.pesoPedido, PESO_MAX) || typeof value.feita !== 'boolean') return undefined
  if (!Array.isArray(value.naBandeja) || value.naBandeja.length > BANDEJA_MAX) return undefined
  const naBandeja: { nome: string; peso: number }[] = []
  for (const pedra of value.naBandeja) {
    if (!isRecord(pedra) || !textoAte(pedra.nome, NOME_NO_FIO_MAX) || !inteiroAte(pedra.peso, PESO_MAX)) return undefined
    naBandeja.push({ nome: pedra.nome, peso: pedra.peso })
  }
  return { x: value.x, y: value.y, pesoPedido: value.pesoPedido, naBandeja, feita: value.feita }
}

function lerDica(value: unknown): VistaDoPuzzle['dica'] | undefined {
  if (value === null) return null
  if (!isRecord(value)) return undefined
  if (value.tipo === 'texto') return textoAte(value.texto, TEXTO_DO_PUZZLE_MAX) ? { tipo: 'texto', texto: value.texto } : undefined
  if (value.tipo === 'documento' && textoAte(value.titulo, NOME_NO_FIO_MAX)) {
    // Só o que ele já leu leva o id (o da lista dele); o que não leu vem sem título e sem id.
    if (value.podeLer === true) return ehIdDeDocumento(value.docId) ? { tipo: 'documento', titulo: value.titulo, podeLer: true, docId: value.docId } : undefined
    if (value.podeLer === false) return { tipo: 'documento', titulo: value.titulo, podeLer: false }
  }
  return undefined
}

function lerVaga(value: unknown): VagaNaVista | null {
  if (!isRecord(value) || !idAte(value.vagaId) || !textoAte(value.nome, NOME_NO_FIO_MAX) || typeof value.peca !== 'boolean') return null
  if (!inteiroAte(value.quantidade, QUANTIDADE_MAX) || value.quantidade < 1) return null
  return { vagaId: value.vagaId, nome: value.nome, imagem: imagemDoFio(value.imagem), quantidade: value.quantidade, peca: value.peca }
}

/** Lê cada item da lista com `ler`; um torto derruba a lista inteira (`null`). */
function lerLista<T>(value: unknown, max: number, ler: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > max) return null
  const lidos: T[] = []
  for (const item of value) {
    const lido = ler(item)
    if (lido === null) return null
    lidos.push(lido)
  }
  return lidos
}

/** O controle da combinação: ausente = puzzle de encaixes (`undefined`); torto = `null`, e a vista cai inteira. */
function lerCombinacaoNaVista(value: unknown): CombinacaoNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value) || !porcento(value.x) || !porcento(value.y) || typeof value.s !== 'number' || !Number.isFinite(value.s) || value.s <= 0 || value.s > ESCALA_DO_CONTROLE_MAX) return null
  const { x, y, s } = value
  switch (value.forma) {
    case 'numeros':
    case 'simbolos': {
      const tamanho = value.forma === 'numeros' ? ALGARISMOS : SIMBOLOS_DA_RODA.length
      const rodas = lerLista(value.rodas, RODAS_MAX, (roda) => (inteiroAte(roda, tamanho - 1) ? roda : null))
      return rodas === null || rodas.length < RODAS_MIN ? null : { x, y, s, forma: value.forma, rodas }
    }
    case 'relogio':
      return inteiroAte(value.minutos, MINUTOS_NO_MOSTRADOR - 1) ? { x, y, s, forma: 'relogio', minutos: value.minutos } : null
    case 'botoes': {
      const rotulos = lerLista(value.rotulos, BOTOES_MAX, (rotulo) => (textoAte(rotulo, ROTULO_DO_BOTAO_MAX) ? rotulo : null))
      if (rotulos === null || rotulos.length < BOTOES_MIN || !inteiroAte(value.total, SEQUENCIA_MAX) || !inteiroAte(value.certos, value.total)) return null
      return { x, y, s, forma: 'botoes', rotulos, total: value.total, certos: value.certos }
    }
    case 'piano': {
      if (typeof value.nomesDasNotas !== 'boolean' || !inteiroAte(value.tocadas, NOTAS_TOCADAS_MAX)) return null
      // A vista de antes de 29/11 não tem as oitavas, os bemóis nem quem tocou: uma oitava, sustenidos, ninguém.
      const oitavas = value.oitavas === undefined ? 1 : value.oitavas === 1 || value.oitavas === 2 ? value.oitavas : null
      const bemois = value.bemois === undefined ? false : typeof value.bemois === 'boolean' ? value.bemois : null
      const por = value.por === undefined || value.por === null ? null : textoAte(value.por, NOME_NO_FIO_MAX) ? value.por : undefined
      if (oitavas === null || bemois === null || por === undefined) return null
      const ultima = value.ultima === null ? null : inteiroAte(value.ultima, teclasDoPiano(oitavas) - 1) ? value.ultima : undefined
      return ultima === undefined ? null : { x, y, s, forma: 'piano', nomesDasNotas: value.nomesDasNotas, tocadas: value.tocadas, ultima, oitavas, bemois, por }
    }
    default:
      return null
  }
}

/** O medalhão das peças giratórias: ausente = não é desse tipo (`undefined`); torto = `null`, e a vista cai inteira. */
function lerGiratoriasNaVista(value: unknown): GiratoriasNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value) || typeof value.vizinhas !== 'boolean') return null
  const desenho = umDaLista(DESENHOS_DAS_GIRATORIAS, value.desenho)
  const material = umDaLista(MATERIAIS_DAS_GIRATORIAS, value.material)
  const cena = value.cena === null ? null : umDaLista(CENAS_DO_RELEVO, value.cena)
  const giros = lerLista(value.giros, ANEIS_MAX, (giro) => (inteiroAte(giro, PASSOS_DO_GIRO - 1) ? giro : null))
  if (desenho === undefined || material === undefined || cena === undefined || giros === null || giros.length < ANEIS_MIN) return null
  return { desenho, cena, imagem: imagemDoFio(value.imagem), material, giros, vizinhas: value.vizinhas }
}

/** Os lampiões do painel: uma lista de aceso/apagado do tamanho certo, ou `null`. */
function lerLampioes(value: unknown): boolean[] | null {
  const lidos = lerLista(value, INTERRUPTORES_MAX, (acesa) => (typeof acesa === 'boolean' ? acesa : null))
  return lidos === null || lidos.length < INTERRUPTORES_MIN ? null : lidos
}

/** O painel dos interruptores: ausente = não é desse tipo (`undefined`); torto = `null`, e a vista cai inteira. */
function lerInterruptoresNaVista(value: unknown): InterruptoresNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DOS_INTERRUPTORES, value.material)
  const objetivo = umDaLista(OBJETIVOS_DOS_INTERRUPTORES, value.objetivo)
  const luzes = lerLampioes(value.luzes)
  const desenho = value.desenho === null ? null : lerLampioes(value.desenho)
  // O controle (29/11): a vista de antes não o tem e lê como alavanca.
  const controle = value.controle === undefined ? 'alavanca' : umDaLista(CONTROLES_DOS_INTERRUPTORES, value.controle)
  if (material === undefined || objetivo === undefined || controle === undefined || luzes === null || (value.desenho !== null && (desenho === null || desenho.length !== luzes.length))) return null
  // O fusível que falta (29/11): a vista de antes não o tem, e o painel tem força.
  const falta = value.pecaQueFalta === undefined ? undefined : lerPecaQueFalta(value.pecaQueFalta, 1)
  if (falta === null) return null
  return { material, luzes, objetivo, desenho, controle, ...(falta !== undefined ? { pecaQueFalta: falta } : {}) }
}

/** O nome de quem acionou um ponto (o teto do nome no progresso, com folga). */
const POR_DO_PONTO_MAX = 60

function lerPontoNaVista(value: unknown): PontoNaVista | null {
  if (!isRecord(value) || typeof value.aceso !== 'boolean') return null
  const arte = umDaLista(ARTES_DO_PONTO, value.arte)
  if (arte === undefined || !textoAte(value.rotulo, ROTULO_DO_PONTO_MAX + 12) || !inteiroAte(value.restaMs, JANELA_MAX * 1000) || !textoAte(value.por, POR_DO_PONTO_MAX)) return null
  return { arte, rotulo: value.rotulo, aceso: value.aceso, restaMs: value.restaMs, por: value.por }
}

/** Os pontos da cooperação: ausente = não é desse tipo (`undefined`); torto = `null`, e a vista cai inteira. */
function lerCooperacaoNaVista(value: unknown): CooperacaoNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DOS_INTERRUPTORES, value.material)
  const pontos = lerLista(value.pontos, PONTOS_MAX, lerPontoNaVista)
  if (material === undefined || pontos === null || pontos.length < PONTOS_MIN) return null
  if (!inteiroAte(value.janela, JANELA_MAX) || value.janela < JANELA_MIN) return null
  const meuPonto = value.meuPonto === null ? null : inteiroAte(value.meuPonto, pontos.length - 1) ? value.meuPonto : undefined
  if (meuPonto === undefined) return null
  return { material, janela: value.janela, meuPonto, pontos }
}

/** Um recipiente da bancada: a capacidade, as partes de cada líquido (somando no máximo a capacidade), os ingredientes e o turvo. */
function lerRecipienteNaVista(value: unknown): RecipienteNaVista | null {
  if (!isRecord(value) || !inteiroAte(value.capacidade, CAPACIDADE_MAX) || value.capacidade < CAPACIDADE_MIN || typeof value.turvo !== 'boolean') return null
  const partes = lerLista(value.partes, LIQUIDOS_DA_MISTURA.length, (p) => (inteiroAte(p, CAPACIDADE_MAX) ? p : null))
  const itens = lerLista(value.itens, ITENS_NO_RECIPIENTE_MAX, (item) => lerPosta(item) ?? null)
  if (partes === null || partes.length !== LIQUIDOS_DA_MISTURA.length || partes.reduce((soma, p) => soma + p, 0) > value.capacidade || itens === null) return null
  return { capacidade: value.capacidade, partes, itens, turvo: value.turvo }
}

/** O alvo da plaqueta: os litros, a tinta pronta (`#rrggbb`) ou os nomes da receita; `null` = o mestre o guardou. */
function lerAlvoDaMistura(value: unknown): AlvoDaMisturaNaVista | null | undefined {
  if (value === null) return null
  if (!isRecord(value)) return undefined
  if (value.tipo === 'litros') return inteiroAte(value.litros, CAPACIDADE_MAX) && value.litros >= 1 ? { tipo: 'litros', litros: value.litros } : undefined
  if (value.tipo === 'cor') return typeof value.cor === 'string' && /^#[0-9a-f]{6}$/.test(value.cor) ? { tipo: 'cor', cor: value.cor } : undefined
  if (value.tipo !== 'receita' || typeof value.emOrdem !== 'boolean') return undefined
  const ingredientes = lerLista(value.ingredientes, INGREDIENTES_MAX, (nome) => (textoAte(nome, NOME_DO_INGREDIENTE_MAX) ? nome : null))
  const litros = value.litros === null ? null : inteiroAte(value.litros, CAPACIDADE_MAX) && value.litros >= 1 ? value.litros : undefined
  if (ingredientes === null || litros === undefined) return undefined
  return { tipo: 'receita', ingredientes, emOrdem: value.emOrdem, litros }
}

/** A bancada da mistura: ausente = não é desse tipo (`undefined`); torta = `null`, e a vista cai inteira. */
function lerMisturaNaVista(value: unknown): MisturaNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const modo = umDaLista(MODOS_DA_MISTURA, value.modo)
  const material = umDaLista(MATERIAIS_DOS_INTERRUPTORES, value.material)
  const aoErrar = umDaLista(AO_ERRAR_NA_MISTURA, value.aoErrar)
  const recipientes = lerLista(value.recipientes, RECIPIENTES_MAX, lerRecipienteNaVista)
  const alvo = lerAlvoDaMistura(value.alvo)
  if (modo === undefined || material === undefined || aoErrar === undefined || typeof value.fonte !== 'boolean' || typeof value.noComeco !== 'boolean' || recipientes === null || recipientes.length < RECIPIENTES_MIN || alvo === undefined) return null
  return { modo, material, fonte: value.fonte, aoErrar, recipientes, alvo, noComeco: value.noComeco }
}

/** Uma lâmina na mesa: o encaixe, o nome e a imagem do item, quem pôs, o giro, a marca e os índices dos cacos e das manchas. */
function lerLaminaNaVista(value: unknown): LaminaNaVista | null {
  if (!isRecord(value) || !idAte(value.encaixeId) || !textoAte(value.nome, NOME_NO_FIO_MAX) || !textoAte(value.por, NOME_NO_FIO_MAX) || !inteiroAte(value.giro, 3)) return null
  const marca = umDaLista(MARCAS_DAS_LAMINAS, value.marca)
  const indice = (caco: unknown): number | null => (inteiroAte(caco, CACOS_MAX - 1) ? caco : null)
  const cacos = lerLista(value.cacos, CACOS_MAX, indice)
  const manchas = lerLista(value.manchas, CACOS_MAX, indice)
  if (marca === undefined || cacos === null || manchas === null) return null
  return { encaixeId: value.encaixeId, nome: value.nome, imagem: imagemDoFio(value.imagem), por: value.por, giro: value.giro, marca, cacos, manchas }
}

/** A mesa de luz: ausente = não é desse tipo (`undefined`); torta = `null`, e a vista cai inteira. */
function lerCamadasNaVista(value: unknown): CamadasNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DAS_CAMADAS, value.material)
  const figura = umDaLista(FIGURAS_DAS_CAMADAS, value.figura)
  const pilha = lerLista(value.pilha, LAMINAS_MAX, lerLaminaNaVista)
  const imagem = value.imagem === null ? null : imagemDoFio(value.imagem)
  if (material === undefined || figura === undefined || pilha === null || !textoAte(value.codigo, CODIGO_DAS_CAMADAS_MAX) || !inteiroAte(value.corte, 0xffffffff)) return null
  if (typeof value.ordemImporta !== 'boolean' || typeof value.rotacaoImporta !== 'boolean' || !inteiroAte(value.total, LAMINAS_MAX) || value.total < LAMINAS_MIN) return null
  return { material, figura, codigo: value.codigo, imagem, corte: value.corte, ordemImporta: value.ordemImporta, rotacaoImporta: value.rotacaoImporta, total: value.total, pilha }
}

/** O tabuleiro das peças deslizantes: ausente = não é desse tipo (`undefined`); torto = `null`, e a vista cai inteira. */
/** O maior desvio de sombra que a vista aceita (o trilho inteiro e o lampião na ponta dão bem menos). */
const DESVIO_DA_SOMBRA_MAX = 5000

/** A bancada da sombra projetada: ausente = não é desse tipo (`undefined`); torta = `null`, e a vista cai inteira. */
function lerSombraNaVista(value: unknown): SombraNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const figura = umDaLista(FIGURAS_DA_SOMBRA, value.figura)
  const material = umDaLista(MATERIAIS_DA_SOMBRA, value.material)
  if (figura === undefined || material === undefined || typeof value.luzMove !== 'boolean' || !inteiroAte(value.luz, CASAS_DA_LUZ - 1) || !inteiroAte(value.movimentos, NUMERO_MAX)) return null
  const pecas = lerLista(value.pecas, PECAS_DA_SOMBRA_MAX, (peca) =>
    isRecord(peca) && inteiroAte(peca.fileira, 3) && inteiroAte(peca.casa, CASAS_DO_TRILHO - 1) && inteiroAte(peca.giro, GIROS_DA_SOMBRA - 1) && typeof peca.desvio === 'number' && Number.isFinite(peca.desvio) && Math.abs(peca.desvio) <= DESVIO_DA_SOMBRA_MAX
      ? { fileira: peca.fileira, casa: peca.casa, giro: peca.giro, desvio: peca.desvio }
      : null,
  )
  if (pecas === null || pecas.length === 0) return null
  const total = pecas.length
  const ultimas = lerLista(value.ultimas, ULTIMAS_DESLIZADAS_MAX, (ultima) =>
    isRecord(ultima) && typeof ultima.peca === 'number' && Number.isInteger(ultima.peca) && ultima.peca >= ALVO_DA_LUZ && ultima.peca < total && textoAte(ultima.por, NOME_NO_FIO_MAX) ? { peca: ultima.peca, por: ultima.por } : null,
  )
  if (ultimas === null) return null
  return { figura, imagem: value.imagem === null ? null : imagemDoFio(value.imagem), material, luzMove: value.luzMove, luz: value.luz, movimentos: value.movimentos, pecas, ultimas }
}

/** A caixa do labirinto da bolinha: ausente = não é desse tipo (`undefined`); torta = `null`, e a vista cai inteira. */
function lerBolinhaNaVista(value: unknown): BolinhaNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DA_BOLINHA, value.material)
  const aoCair = umDaLista(AO_CAIR_NA_BOLINHA, value.aoCair)
  const lado = value.lado
  if (material === undefined || aoCair === undefined || typeof lado !== 'number' || !Number.isInteger(lado) || lado < LADO_DA_BOLINHA_MIN || lado > LADO_DA_BOLINHA_MAX) return null
  const total = lado * lado
  const ehCasa = (casa: unknown): casa is number => inteiroAte(casa, total - 1)
  const { paredes, restaMs } = value
  if (typeof paredes !== 'string' || paredes.length !== total || !/^[0-9a-f]+$/.test(paredes)) return null
  if (!ehCasa(value.saida) || !ehCasa(value.inicio) || !ehCasa(value.casa) || typeof value.recomecar !== 'boolean') return null
  if (!inteiroAte(value.inclinacoes, NUMERO_MAX) || !inteiroAte(value.quedas, NUMERO_MAX) || !inteiroAte(value.esgotados, NUMERO_MAX) || !inteiroAte(value.tempo, TEMPO_DA_BOLINHA_MAX)) return null
  if (restaMs !== null && !(typeof restaMs === 'number' && Number.isFinite(restaMs) && restaMs >= 0 && restaMs <= TEMPO_DA_BOLINHA_MAX * 1000)) return null
  const buracos = lerLista(value.buracos, total, (buraco) => (ehCasa(buraco) ? buraco : null))
  if (buracos === null) return null
  let ultima: BolinhaNaVista['ultima'] = null
  if (value.ultima !== null) {
    const bruta = value.ultima
    if (!isRecord(bruta)) return null
    const direcao = umDaLista(DIRECOES_DA_BOLINHA, bruta.direcao)
    if (direcao === undefined || !inteiroAte(bruta.n, NUMERO_MAX) || !ehCasa(bruta.de) || !textoAte(bruta.por, NOME_NO_FIO_MAX)) return null
    ultima = { n: bruta.n, de: bruta.de, direcao, por: bruta.por }
  }
  return { material, lado, paredes, buracos, saida: value.saida, inicio: value.inicio, casa: value.casa, aoCair, recomecar: value.recomecar, inclinacoes: value.inclinacoes, quedas: value.quedas, tempo: value.tempo, restaMs, esgotados: value.esgotados, ultima }
}

/** Uma peça do tabuleiro dos espelhos, na grade de `total` casas. */
function lerPecaDeLuz(peca: unknown, total: number): PecaDeLuzNaVista | null {
  if (!isRecord(peca)) return null
  const tipo = umDaLista(TIPOS_DAS_PECAS_DE_LUZ, peca.tipo)
  const cor = umDaLista(CORES_DA_LUZ, peca.cor)
  const movel = peca.movel === null ? null : inteiroAte(peca.movel, MOVEIS_DOS_ESPELHOS_MAX - 1) ? peca.movel : undefined
  if (tipo === undefined || cor === undefined || movel === undefined || !inteiroAte(peca.casa, total - 1) || !inteiroAte(peca.giro, GIROS_DO_ESPELHO - 1) || typeof peca.divide !== 'boolean') return null
  return { tipo, casa: peca.casa, giro: peca.giro, cor, divide: peca.divide, movel }
}

/** O tabuleiro dos espelhos: ausente = não é desse tipo (`undefined`); torto = `null`, e a vista cai inteira. */
function lerEspelhosNaVista(value: unknown): EspelhosNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DOS_ESPELHOS, value.material)
  const lado = inteiroAte(value.lado, LADO_DOS_ESPELHOS_MAX) && value.lado >= LADO_DOS_ESPELHOS_MIN ? value.lado : null
  if (material === undefined || lado === null || typeof value.cores !== 'boolean' || typeof value.mover !== 'boolean' || !inteiroAte(value.movimentos, NUMERO_MAX)) return null
  const pecas = lerLista(value.pecas, PECAS_DOS_ESPELHOS_MAX, (peca) => lerPecaDeLuz(peca, lado * lado))
  if (pecas === null || new Set(pecas.map((peca) => peca.casa)).size !== pecas.length) return null
  // As móveis numeradas de 0 em diante, cada número uma vez.
  const moveis = pecas.flatMap((peca) => (peca.movel === null ? [] : [peca.movel]))
  if (new Set(moveis).size !== moveis.length || moveis.some((movel) => movel >= moveis.length)) return null
  const ultimas = lerLista(value.ultimas, ULTIMAS_DESLIZADAS_MAX, (ultima) => (isRecord(ultima) && inteiroAte(ultima.peca, moveis.length - 1) && textoAte(ultima.por, NOME_NO_FIO_MAX) ? { peca: ultima.peca, por: ultima.por } : null))
  if (ultimas === null) return null
  const espelhos: EspelhosNaVista = { material, lado, cores: value.cores, mover: value.mover, pecas, movimentos: value.movimentos, ultimas }
  // O espelho que falta (29/11): ausente = como antes; torto derruba a vista.
  if (value.pecaQueFalta !== undefined) {
    const falta = lerPecaQueFalta(value.pecaQueFalta, pecas.length)
    if (falta === null) return null
    espelhos.pecaQueFalta = falta
  }
  return espelhos
}

/** A peça que falta (espelhos e fios): o índice de uma das `quantas` peças e se já foi encaixada. */
function lerPecaQueFalta(value: unknown, quantas: number): PecaQueFaltaNaVista | null {
  if (!isRecord(value) || !inteiroAte(value.peca, quantas - 1) || typeof value.posta !== 'boolean') return null
  return { peca: value.peca, posta: value.posta }
}

/** Uma peça da placa de fios, na grade de `total` casas. */
function lerPecaDeFio(peca: unknown, total: number): PecaDeFioNaVista | null {
  if (!isRecord(peca)) return null
  const forma = umDaLista(FORMAS_DO_FIO, peca.forma)
  const movel = peca.movel === null ? null : inteiroAte(peca.movel, total - 1) ? peca.movel : undefined
  if (forma === undefined || movel === undefined || !inteiroAte(peca.casa, total - 1) || !inteiroAte(peca.giro, GIROS_DO_FIO - 1) || !inteiroAte(peca.cor, CORES_DOS_FIOS - 1)) return null
  return { forma, casa: peca.casa, giro: peca.giro, cor: peca.cor, movel }
}

/** A placa de fios: ausente = não é desse tipo (`undefined`); torta = `null`, e a vista cai inteira. */
function lerFiosNaVista(value: unknown): FiosNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const modo = umDaLista(MODOS_DOS_FIOS, value.modo)
  const material = umDaLista(MATERIAIS_DOS_FIOS, value.material)
  const lado = inteiroAte(value.lado, LADO_DOS_FIOS_MAX) && value.lado >= LADO_DOS_FIOS_MIN ? value.lado : null
  if (modo === undefined || material === undefined || lado === null || typeof value.cores !== 'boolean' || typeof value.cobrir !== 'boolean' || !inteiroAte(value.movimentos, NUMERO_MAX)) return null
  const total = lado * lado
  const pecas = lerLista(value.pecas, total, (peca) => lerPecaDeFio(peca, total))
  if (pecas === null || new Set(pecas.map((peca) => peca.casa)).size !== pecas.length) return null
  // As que giram numeradas de 0 em diante, cada número uma vez.
  const moveis = pecas.flatMap((peca) => (peca.movel === null ? [] : [peca.movel]))
  if (new Set(moveis).size !== moveis.length || moveis.some((movel) => movel >= moveis.length)) return null
  // Os fios: casas da grade, e nenhuma casa em dois fios (fio não cruza).
  const caminhos = lerLista(value.caminhos, CORES_DOS_FIOS, (caminho) => lerLista(caminho, total, (casa) => (inteiroAte(casa, total - 1) ? casa : null)))
  if (caminhos === null) return null
  const comFio = caminhos.flat()
  if (new Set(comFio).size !== comFio.length) return null
  const quantas = Math.max(moveis.length, caminhos.length, 1)
  const ultimas = lerLista(value.ultimas, ULTIMAS_DESLIZADAS_MAX, (ultima) => (isRecord(ultima) && inteiroAte(ultima.peca, quantas - 1) && textoAte(ultima.por, NOME_NO_FIO_MAX) ? { peca: ultima.peca, por: ultima.por } : null))
  if (ultimas === null) return null
  const fios: FiosNaVista = { modo, material, lado, cores: value.cores, cobrir: value.cobrir, pecas, caminhos, movimentos: value.movimentos, ultimas }
  // O fusível que falta (29/11): ausente = como antes; torto derruba a vista.
  if (value.pecaQueFalta !== undefined) {
    const falta = lerPecaQueFalta(value.pecaQueFalta, pecas.length)
    if (falta === null) return null
    fios.pecaQueFalta = falta
  }
  return fios
}

/**
 * O cilindro da caixa de música: ausente = não é desse tipo (`undefined`);
 * torto = `null`, e a vista cai inteira. Os pinos são casas da grade, sem
 * repetir; a partitura, uma nota da escala ou a pausa por passo.
 */
function lerCaixaDeMusicaNaVista(value: unknown): CaixaDeMusicaNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DA_CAIXA_DE_MUSICA, value.material)
  const escala = umDaLista(ESCALAS_DA_CAIXA_DE_MUSICA, value.escala)
  const passos = PASSOS_DA_CAIXA_DE_MUSICA.find((candidato) => candidato === value.passos)
  if (material === undefined || escala === undefined || passos === undefined || typeof value.nomesDasNotas !== 'boolean' || !inteiroAte(value.movimentos, NUMERO_MAX)) return null
  const notas = NOTAS_DA_ESCALA[escala].length
  const total = passos * notas
  const pinos = lerLista(value.pinos, total, (casa) => (inteiroAte(casa, total - 1) ? casa : null))
  if (pinos === null || new Set(pinos).size !== pinos.length) return null
  let partitura: number[] | null = null
  if (value.partitura !== null) {
    partitura = lerLista(value.partitura, passos, (nota) => (nota === PAUSA ? PAUSA : inteiroAte(nota, notas - 1) ? nota : null))
    if (partitura === null || partitura.length !== passos) return null
  }
  // O último furo de cada pessoa; o host de antes de 29/11 não manda (ninguém marcado).
  const ultimas = value.ultimas === undefined ? [] : lerLista(value.ultimas, ULTIMAS_DESLIZADAS_MAX, (ultima) => (isRecord(ultima) && inteiroAte(ultima.peca, total - 1) && textoAte(ultima.por, NOME_NO_FIO_MAX) ? { peca: ultima.peca, por: ultima.por } : null))
  if (ultimas === null) return null
  return { material, passos, escala, nomesDasNotas: value.nomesDasNotas, partitura, pinos, movimentos: value.movimentos, ultimas }
}

/**
 * A sala das estátuas: ausente = não é desse tipo (`undefined`); torta =
 * `null`, e a vista cai inteira. Pilares, marcas e estátuas são casas da
 * grade; as estátuas não se repetem e são tantas quanto as marcas.
 */
function lerEstatuasNaVista(value: unknown): EstatuasNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const material = umDaLista(MATERIAIS_DAS_ESTATUAS, value.material)
  const lado = value.lado
  if (material === undefined || typeof lado !== 'number' || !Number.isInteger(lado) || lado < LADO_DAS_ESTATUAS_MIN || lado > LADO_DAS_ESTATUAS_MAX) return null
  if (typeof value.puxar !== 'boolean' || typeof value.presa !== 'boolean' || !inteiroAte(value.empurroes, NUMERO_MAX)) return null
  const total = lado * lado
  const casa = (item: unknown): number | null => (inteiroAte(item, total - 1) ? item : null)
  const pilares = lerLista(value.pilares, total, casa)
  const marcas = lerLista(value.marcas, ESTATUAS_MAX, casa)
  const casas = lerLista(value.casas, ESTATUAS_MAX, casa)
  if (pilares === null || marcas === null || casas === null || marcas.length === 0 || casas.length !== marcas.length || new Set(casas).size !== casas.length) return null
  let ultima: EstatuasNaVista['ultima'] = null
  if (value.ultima !== null) {
    const bruta = value.ultima
    if (!isRecord(bruta) || !inteiroAte(bruta.de, total - 1) || !inteiroAte(bruta.para, total - 1) || !textoAte(bruta.por, NOME_NO_FIO_MAX) || typeof bruta.puxou !== 'boolean') return null
    ultima = { de: bruta.de, para: bruta.para, por: bruta.por, puxou: bruta.puxou }
  }
  return { lado, material, pilares, marcas, casas, puxar: value.puxar, empurroes: value.empurroes, presa: value.presa, ultima }
}

/** As peças do xadrez no fio: uma por casa, dentro do tabuleiro, cor e tipo da lista. */
function lerPecasDoXadrezNoFio(value: unknown, total: number): PecaDoXadrez[] | null {
  if (!Array.isArray(value) || value.length > PECAS_DO_XADREZ_MAX) return null
  const pecas: PecaDoXadrez[] = []
  for (const bruta of value) {
    if (!isRecord(bruta) || !inteiroAte(bruta.casa, total - 1)) return null
    const casa = bruta.casa
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    const cor = bruta.cor === 'branca' || bruta.cor === 'preta' ? bruta.cor : undefined
    if (tipo === undefined || cor === undefined || pecas.some((p) => p.casa === casa)) return null
    pecas.push({ casa, cor, tipo })
  }
  return pecas
}

/**
 * O tabuleiro do xadrez no fio: o tamanho, o objetivo, as peças, as marcas, os
 * lances, o mínimo, o estado e o último lance (com a resposta das pretas e a
 * posição antes dela, para a tela mostrar a vez de cada um).
 */
function lerXadrezNaVista(value: unknown): XadrezNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const lado = value.lado
  const objetivo = umDaLista(OBJETIVOS_DO_XADREZ, value.objetivo)
  const acabamento = umDaLista(ACABAMENTOS_DO_XADREZ, value.acabamento)
  const estado = umDaLista(ESTADOS_DO_XADREZ, value.estado)
  if (typeof lado !== 'number' || !Number.isInteger(lado) || lado < LADO_DO_XADREZ_MIN || lado > LADO_DO_XADREZ_MAX || objetivo === undefined || acabamento === undefined || estado === undefined || !inteiroAte(value.lances, NUMERO_MAX)) return null
  const minimo = value.minimo === null ? null : inteiroAte(value.minimo, NUMERO_MAX) ? value.minimo : undefined
  if (minimo === undefined) return null
  const total = lado * lado
  const pecas = lerPecasDoXadrezNoFio(value.pecas, total)
  if (pecas === null || !Array.isArray(value.marcas) || value.marcas.length > MARCAS_DO_XADREZ_MAX) return null
  const marcas: MarcaDoXadrez[] = []
  for (const bruta of value.marcas) {
    if (!isRecord(bruta) || !inteiroAte(bruta.casa, total - 1)) return null
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    if (tipo === undefined) return null
    marcas.push({ casa: bruta.casa, tipo })
  }
  let ultima: XadrezNaVista['ultima'] = null
  if (value.ultima !== null) {
    const bruta = value.ultima
    if (!isRecord(bruta) || !inteiroAte(bruta.de, total - 1) || !inteiroAte(bruta.para, total - 1) || !textoAte(bruta.por, NOME_NO_FIO_MAX)) return null
    // A peça da promoção (30/11): ausente ou uma das quatro.
    const promovida = (valor: unknown): TipoDaPeca | null | undefined => (valor === undefined ? undefined : (PROMOCOES_DO_XADREZ.find((tipo) => tipo === valor) ?? null))
    let resposta: NonNullable<XadrezNaVista['ultima']>['resposta'] = null
    if (bruta.resposta !== null) {
      const r = bruta.resposta
      if (!isRecord(r) || !inteiroAte(r.de, total - 1) || !inteiroAte(r.para, total - 1)) return null
      const dela = promovida(r.promove)
      if (dela === null) return null
      resposta = { de: r.de, para: r.para, ...(dela !== undefined ? { promove: dela } : {}) }
    }
    const antes = bruta.antes === null ? null : lerPecasDoXadrezNoFio(bruta.antes, total)
    if (antes === null && bruta.antes !== null) return null
    const promove = promovida(bruta.promove)
    if (promove === null) return null
    ultima = { de: bruta.de, para: bruta.para, por: bruta.por, ...(promove !== undefined ? { promove } : {}), resposta, antes }
  }
  // As regras ligadas, os direitos de roque e a casa do en passant (30/11); ausentes = nenhum.
  const regras = value.regras === undefined ? undefined : lerRegrasDoXadrez(value.regras)
  if (value.regras !== undefined && regras === undefined) return null
  if (value.direitos !== undefined && !(inteiroAte(value.direitos, 15) && value.direitos > 0)) return null
  if (value.enPassant !== undefined && !inteiroAte(value.enPassant, total - 1)) return null
  return {
    lado,
    objetivo,
    acabamento,
    pecas,
    marcas,
    lances: value.lances,
    minimo,
    estado,
    ultima,
    ...(regras !== undefined ? { regras } : {}),
    ...(typeof value.direitos === 'number' ? { direitos: value.direitos } : {}),
    ...(typeof value.enPassant === 'number' ? { enPassant: value.enPassant } : {}),
  }
}

function lerDeslizantesNaVista(value: unknown): DeslizantesNaVista | null | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const modo = umDaLista(MODOS_DAS_DESLIZANTES, value.modo)
  const material = umDaLista(MATERIAIS_DAS_DESLIZANTES, value.material)
  const figura = umDaLista(FIGURAS_DAS_DESLIZANTES, value.figura)
  const lado = inteiroAte(value.lado, LADO_DAS_DESLIZANTES_MAX) && value.lado >= LADO_DAS_DESLIZANTES_MIN ? value.lado : null
  if (modo === undefined || material === undefined || figura === undefined || lado === null || !inteiroAte(value.lances, NUMERO_MAX)) return null
  const total = lado * lado
  // Cada peça uma vez, uma por casa: a vista com peça repetida ou faltando cai inteira.
  const casas = lerLista(value.casas, total, (peca) => (inteiroAte(peca, total - 1) ? peca : null))
  if (casas === null || casas.length !== total || new Set(casas).size !== total) return null
  const chave = value.chave === null ? null : inteiroAte(value.chave, total - 2) ? value.chave : undefined
  const alvo = value.alvo === null ? null : inteiroAte(value.alvo, total - 1) ? value.alvo : undefined
  if (chave === undefined || alvo === undefined || (modo === 'chave') !== (chave !== null && alvo !== null)) return null
  const ultimas = lerLista(value.ultimas, ULTIMAS_DESLIZADAS_MAX, (ultima) => (isRecord(ultima) && inteiroAte(ultima.peca, total - 2) && textoAte(ultima.por, NOME_NO_FIO_MAX) ? { peca: ultima.peca, por: ultima.por } : null))
  if (ultimas === null) return null
  const deslizantes: DeslizantesNaVista = { modo, material, figura, imagem: value.imagem === null ? null : imagemDoFio(value.imagem), lado, casas, lances: value.lances, chave, alvo, ultimas }
  // A peça que falta fora do quadro (29/11): só o `true` vale; ausente = como antes.
  if (value.pecaFora === true) deslizantes.pecaFora = true
  return deslizantes
}

const ROTA_DA_VISTA = 'jogador:puzzle.vista'
const opcionalNaVista = leitorTolerante(ROTA_DA_VISTA)

/** Fase 2 da arrumação: a sub-vista torta (`null` do leitor dela) sai sozinha com aviso; ausente segue `undefined`. */
function semATorta<T>(campo: string, lida: T | null | undefined): T | undefined {
  if (lida !== null) return lida
  avisarCampoIgnorado(ROTA_DA_VISTA, campo)
  return undefined
}

/** A vista inteira, campo a campo; obrigatório torto derruba a mensagem, a sub-vista torta sai sozinha (`semATorta`). */
export function lerVistaDoPuzzle(value: unknown): VistaDoPuzzle | null {
  if (!isRecord(value) || !idAte(value.desafioId) || !inteiroAte(value.rev, Number.MAX_SAFE_INTEGER) || !textoAte(value.titulo, NOME_DO_PUZZLE_MAX)) return null
  if (typeof value.resolvido !== 'boolean' || !isRecord(value.contagem)) return null
  const { postos, total } = value.contagem
  if (!inteiroAte(postos, ENCAIXES_MAX) || !inteiroAte(total, ENCAIXES_MAX)) return null
  const visual = lerVisual(value.visual)
  const encaixes = lerLista(value.encaixes, ENCAIXES_MAX, lerEncaixe)
  const troca = lerTroca(value.troca)
  const dica = lerDica(value.dica)
  const mochila = lerLista(value.mochila, VAGAS_NA_VISTA_MAX, lerVaga)
  if (visual === null || encaixes === null || troca === undefined || dica === undefined || mochila === null) return null
  const combinacao = semATorta('combinacao', lerCombinacaoNaVista(value.combinacao))
  const giratorias = semATorta('giratorias', lerGiratoriasNaVista(value.giratorias))
  const interruptores = semATorta('interruptores', lerInterruptoresNaVista(value.interruptores))
  const cooperacao = semATorta('cooperacao', lerCooperacaoNaVista(value.cooperacao))
  const mistura = semATorta('mistura', lerMisturaNaVista(value.mistura))
  const camadas = semATorta('camadas', lerCamadasNaVista(value.camadas))
  const deslizantes = semATorta('deslizantes', lerDeslizantesNaVista(value.deslizantes))
  const sombra = semATorta('sombra', lerSombraNaVista(value.sombra))
  const bolinha = semATorta('bolinha', lerBolinhaNaVista(value.bolinha))
  const espelhos = semATorta('espelhos', lerEspelhosNaVista(value.espelhos))
  const fios = semATorta('fios', lerFiosNaVista(value.fios))
  const caixaDeMusica = semATorta('caixaDeMusica', lerCaixaDeMusicaNaVista(value.caixaDeMusica))
  const estatuas = semATorta('estatuas', lerEstatuasNaVista(value.estatuas))
  const xadrez = semATorta('xadrez', lerXadrezNaVista(value.xadrez))
  const olhares = value.olhares === undefined ? undefined : semATorta('olhares', lerOlharesNaVista(value.olhares))
  const balanca = value.balanca === undefined ? undefined : semATorta('balanca', lerBalancaNaVista(value.balanca))
  const vista: VistaDoPuzzle = { desafioId: value.desafioId, rev: value.rev, titulo: value.titulo, visual, encaixes, troca, dica, resolvido: value.resolvido, contagem: { postos, total }, mochila }
  if (combinacao !== undefined) vista.combinacao = combinacao
  if (giratorias !== undefined) vista.giratorias = giratorias
  if (interruptores !== undefined) vista.interruptores = interruptores
  if (cooperacao !== undefined) vista.cooperacao = cooperacao
  if (mistura !== undefined) vista.mistura = mistura
  if (camadas !== undefined) vista.camadas = camadas
  if (deslizantes !== undefined) vista.deslizantes = deslizantes
  if (sombra !== undefined) vista.sombra = sombra
  if (bolinha !== undefined) vista.bolinha = bolinha
  if (espelhos !== undefined) vista.espelhos = espelhos
  if (fios !== undefined) vista.fios = fios
  if (caixaDeMusica !== undefined) vista.caixaDeMusica = caixaDeMusica
  if (estatuas !== undefined) vista.estatuas = estatuas
  if (xadrez !== undefined) vista.xadrez = xadrez
  if (olhares !== undefined) vista.olhares = olhares
  if (balanca !== undefined) vista.balanca = balanca
  const barco = value.barco === undefined ? undefined : semATorta('barco', lerBarcoNaVista(value.barco))
  if (barco !== undefined) vista.barco = barco
  if (value.versaoNova === true) vista.versaoNova = true
  return vista
}

function lerErro(value: unknown): ErroDoPuzzleNoFio | null {
  if (!isRecord(value)) return null
  if (value.em === 'ordem' || value.em === 'combinacao' || value.em === 'hora' || value.em === 'sequencia' || value.em === 'mistura' || value.em === 'giros' || value.em === 'puxadas' || value.em === 'empurroes' || value.em === 'lances' || value.em === 'tecla' || value.em === 'pesagens' || value.em === 'falsa' || value.em === 'material' || value.em === 'queda' || value.em === 'fechadura') return { em: value.em }
  if (value.em === 'peso' && inteiroAte(value.soma, NUMERO_MAX) && inteiroAte(value.pedido, PESO_MAX)) return { em: 'peso', soma: value.soma, pedido: value.pedido }
  return null
}

function lerCastigo(value: unknown): CastigoDoPuzzleNoFio | null {
  if (!isRecord(value) || !textoAte(value.texto, TEXTO_DO_CASTIGO_MAX) || !inteiroAte(value.pv, PV_DO_CASTIGO_MAX)) return null
  const tipo = value.tipo === 'nada' || value.tipo === 'dano' || value.tipo === 'armadilha' || value.tipo === 'barulho' ? value.tipo : undefined
  return tipo === undefined ? null : { tipo, texto: value.texto, pv: value.pv }
}

const lerItensDoPremio = (value: unknown): PremioDoPuzzleNoFio['itens'] | null =>
  lerLista(value, ITENS_DO_PREMIO_MAX, (item) => (isRecord(item) && textoAte(item.nome, NOME_NO_FIO_MAX) && inteiroAte(item.quantidade, QUANTIDADE_MAX) ? { nome: item.nome, quantidade: item.quantidade } : null))

function lerPremio(value: unknown): PremioDoPuzzleNoFio | null {
  if (!isRecord(value) || !inteiroAte(value.moedas, NUMERO_MAX)) return null
  const itens = lerItensDoPremio(value.itens)
  const documentos = lerLista(value.documentos, DOCUMENTOS_DO_PREMIO_MAX, (titulo) => (textoAte(titulo, NOME_NO_FIO_MAX) ? titulo : null))
  return itens === null || documentos === null ? null : { itens, moedas: value.moedas, documentos }
}

/** Do mestre, no jogador. O host é de confiança, mas a mensagem torta cai inteira em vez de virar meia tela. */
export function parsePuzzleHostMessage(value: unknown): PuzzleHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'puzzle.vista') {
    const vista = lerVistaDoPuzzle(value.vista)
    return vista === null ? null : { type: 'puzzle.vista', vista }
  }
  if (!idAte(value.desafioId)) return null
  const desafioId = value.desafioId
  switch (value.type) {
    case 'puzzle.recusado':
      return ehMotivoDaRecusa(value.motivo) ? { type: 'puzzle.recusado', desafioId, motivo: value.motivo } : null
    case 'puzzle.castigo': {
      const erro = lerErro(value.erro)
      const castigo = lerCastigo(value.castigo)
      return erro === null || castigo === null ? null : { type: 'puzzle.castigo', desafioId, erro, castigo }
    }
    case 'puzzle.resolvido': {
      const premio = lerPremio(value.premio)
      const modo = value.modo === 'texto' || value.modo === 'cena' ? value.modo : undefined
      const voltou = value.voltou === undefined ? [] : lerItensDoPremio(value.voltou)
      if (premio === null || voltou === null || modo === undefined || !textoAte(value.por, NOME_NO_FIO_MAX) || !textoAte(value.texto, TEXTO_DO_PUZZLE_MAX) || typeof value.abriuPorta !== 'boolean') return null
      return { type: 'puzzle.resolvido', desafioId, por: value.por, modo, texto: value.texto, premio, abriuPorta: value.abriuPorta, ...(voltou.length === 0 ? {} : { voltou }) }
    }
    case 'puzzle.fechado': {
      const motivo = umDaLista(MOTIVOS_DO_FECHADO, value.motivo)
      return motivo === undefined ? null : { type: 'puzzle.fechado', desafioId, motivo }
    }
    default:
      return null
  }
}
