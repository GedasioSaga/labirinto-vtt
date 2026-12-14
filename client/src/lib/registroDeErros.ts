import { getVersion } from '@tauri-apps/api/app'
import { BaseDirectory, mkdir, rename, stat, writeTextFile } from '@tauri-apps/plugin-fs'
import { abrirCanalDoNavegador } from '../net/visaoDeTeste/canal'
import { ehNumeroFinito, ehTextoAte, isRecord } from './fio/validar'

/**
 * ERROS EM ARQUIVO: o que quebra no app do mestre vira uma linha em
 * `<appData>/erros/erros.log`, com data, hora, versão e janela. O app instalado
 * não tem console, então sem isto o erro sumia.
 *
 * Quem liga é o `ligarRegistroDeErros.ts`, a primeira linha de cada entrada.
 * Este arquivo só importa folhas (o plugin do disco, o canal e os validadores): o que
 * ele importar roda antes dele, e quebraria sem registro.
 *
 * O caminho de um erro:
 * 1. a janela ouve `error`, `unhandledrejection` e o console embrulhado;
 * 2. o texto é LIMPO ali mesmo (nada de caminho com o nome do usuário, IP,
 *    e-mail, endereço, trecho de ficha nem código de sala sai da janela);
 * 3. o juntador troca os repetidos por uma contagem e segura o teto do minuto;
 * 4. a `main` grava, em fila. As outras janelas não têm permissão de disco:
 *    mandam à `main` por um `BroadcastChannel`.
 *
 * A queda do Rust tem arquivo próprio (`quedas.log`, `registro_de_quedas.rs`):
 * dois programas escrevendo no mesmo arquivo se atropelariam.
 */

/** As janelas do app, com o rótulo que o Rust dá a cada uma. A página de cada uma é `<rótulo>.html`. */
const JANELAS = ['main', 'batalha', 'sons', 'preludio', 'visao-jogador'] as const
export type Janela = (typeof JANELAS)[number]

const TIPOS = ['erro', 'promessa', 'console.error', 'console.warn', 'teto'] as const
type Tipo = (typeof TIPOS)[number]

const PASTA = 'erros'
const ARQUIVO = `${PASTA}/erros.log`
const ARQUIVO_ANTERIOR = `${PASTA}/erros-anterior.log`
const NO_APP_DATA = { baseDir: BaseDirectory.AppData }
const NOME_DO_CANAL = 'labirinto-registro-de-erros'

const ARQUIVO_MAX_BYTES = 1024 * 1024
const TEXTO_MAX = 300
/** O texto cru é cortado aqui antes da limpeza: erro de shader passa de 100 mil letras. */
const TEXTO_CRU_MAX = 4000
const LINHAS_POR_MINUTO = 30
const UM_MINUTO_MS = 60_000

interface Anotacao {
  /** A hora do erro, e não a da gravação. */
  quando: number
  janela: Janela
  tipo: Tipo
  texto: string
  /** O primeiro quadro da pilha; vazio = o erro não trouxe pilha. */
  quadro: string
  /** Quantas vezes a mesma linha voltou depois de gravada; 0 = é a primeira. */
  repetiu: number
}

type Entregar = (anotacao: Anotacao) => void

// ---------------------------------------------------------------------------
// Limpeza
// ---------------------------------------------------------------------------

/** O endereço do próprio app some e o caminho fica: ele diz QUAL arquivo falhou. */
const ENDERECO_DO_APP = /\bhttps?:\/\/(?:tauri\.localhost|localhost(?::\d+)?)(\/[^\s"'<>)?]*)?(?:\?[^\s"'<>):]*)?/gi
/** O `asset.localhost` leva o caminho do disco codificado, e o link da sala leva o código. */
const OUTRO_ENDERECO = /\b(?:https?|wss?|blob|data|asset):[^\s"'<>)]+/gi
/**
 * Nome de pasta do Windows tem espaço, então não dá para saber onde o caminho acaba: ele
 * vai até a primeira letra que um nome de arquivo não pode ter, ou até o motivo que o Rust põe depois.
 */
const CAMINHO = /(?:\b[A-Za-z]:|\\)[\\/](?:(?! \(os error| with error)[^:*?"<>|\r\n])*/g
const EMAIL = /[^\s@"'<>()[\],;:]+@[^\s@"'<>()[\],;:]+\.[A-Za-z]{2,}/g
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b(?::\d+)?/g
const IPV6 = /\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|\b(?:[0-9a-f]{1,4}:){1,6}(?::[0-9a-f]{1,4}){1,6}\b/gi

/** O erro do `JSON.parse` copia um pedaço do arquivo: seria um trecho da ficha. */
const TRECHO_DE_JSON = /,\s*(?:\.\.\.)?"[^]*"(?:\.\.\.)? is not valid JSON/g
const OBJETO_ESCRITO = /\{[^]*"[^]*\}/g
/** O apóstrofo no meio da palavra (d'água) não abre aspas. */
const ENTRE_ASPAS = /"[^"]*"|“[^”]*”|«[^»]*»|`[^`]*`|(?<![\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu
/** Até aqui, e sem espaço, é nome de campo ou de rota. Com espaço é texto de gente (nome de mapa, de pino). */
const NOME_DE_CAMPO_MAX = 40
const SEGREDO_COM_NOME = /\b(c[oó]digo|code|token|senha|secret)\b(["']?\s*[:=]\s*)[^\s,;]{6,}/giu
const CHAVE_COMPRIDA = /[\w+=-]{32,}/g

function limparLugares(texto: string): string {
  return texto
    .replace(ENDERECO_DO_APP, '$1')
    .replace(OUTRO_ENDERECO, '[endereço]')
    .replace(CAMINHO, '[caminho]')
    .replace(EMAIL, '[e-mail]')
    .replace(IPV4, '[ip]')
    .replace(IPV6, '[ip]')
}

function limparAspas(trecho: string): string {
  const dentro = trecho.slice(1, -1)
  if (dentro.length <= NOME_DE_CAMPO_MAX && !/\s/.test(dentro)) return trecho
  return `${trecho.slice(0, 1)}[texto]${trecho.slice(-1)}`
}

/** Uma linha só, sem o separador do arquivo: uma mensagem não forja outra linha nem outro campo. */
function emUmaLinha(texto: string): string {
  return texto.replace(/\s+/g, ' ').replaceAll('|', '/').trim().slice(0, TEXTO_MAX)
}

function limparTexto(cru: string): string {
  return emUmaLinha(
    limparLugares(cru.slice(0, TEXTO_CRU_MAX))
      .replace(TRECHO_DE_JSON, ', [texto] is not valid JSON')
      .replace(OBJETO_ESCRITO, '{[texto]}')
      .replace(ENTRE_ASPAS, limparAspas)
      .replace(SEGREDO_COM_NOME, '$1$2[código]')
      .replace(CHAVE_COMPRIDA, '[código]'),
  )
}

/** No quadro só há nome de função e lugar: a limpeza de texto comeria nome comprido de função. */
function limparQuadro(cru: string): string {
  return emUmaLinha(limparLugares(cru.slice(0, TEXTO_CRU_MAX)))
}

// ---------------------------------------------------------------------------
// Do valor lançado ao texto
// ---------------------------------------------------------------------------

interface Lido {
  texto: string
  quadro: string
}

/** O quadro do próprio navegador (`at JSON.parse (<anonymous>)`) não diz lugar nenhum: vale o primeiro com linha e coluna. */
const QUADRO_COM_LUGAR = /^\s*at .*:\d+:\d+\)?$/

/**
 * Lê o que foi lançado. Vale para `Error`, para o `{codigo, mensagem}` do Rust e
 * para valor solto. Objeto sem mensagem não é escrito: poderia ser uma ficha.
 */
function lerLancado(valor: unknown): Lido {
  if (typeof valor === 'function') return { texto: '[função]', quadro: '' }
  if (typeof valor !== 'object' || valor === null) return { texto: String(valor), quadro: '' }
  const campo = (...nomes: string[]): string | undefined => {
    for (const nome of nomes) {
      const lido: unknown = Reflect.get(valor, nome)
      if (typeof lido === 'string' && lido !== '') return lido
    }
    return undefined
  }
  const mensagem = campo('message', 'mensagem')
  if (mensagem === undefined && !(valor instanceof Error)) return { texto: '[objeto]', quadro: '' }
  const quadro = (campo('stack') ?? '').split('\n').find((linha) => QUADRO_COM_LUGAR.test(linha)) ?? ''
  return { texto: [campo('name', 'codigo'), mensagem].filter((parte) => parte !== undefined).join(': '), quadro }
}

function lerConsole(args: readonly unknown[]): Lido {
  const lidos = args.map(lerLancado)
  return { texto: lidos.map((lido) => lido.texto).join(' '), quadro: lidos.find((lido) => lido.quadro !== '')?.quadro ?? '' }
}

/** Sem `error` (o navegador só deu a mensagem), o lugar vem do próprio evento. */
function lerEventoDeErro(evento: ErrorEvent): Lido {
  const erro: unknown = evento.error
  if (erro !== undefined && erro !== null) return lerLancado(erro)
  return { texto: evento.message, quadro: evento.filename === '' ? '' : `at ${evento.filename}:${evento.lineno}:${evento.colno}` }
}

// ---------------------------------------------------------------------------
// Repetidos e teto
// ---------------------------------------------------------------------------

/**
 * A primeira vez sai na hora (o app pode morrer logo depois). As iguais em sequência
 * viram uma linha de contagem, quando a sequência acaba ou no fim do minuto. Passou do
 * teto do minuto, o resto vira uma linha só. É isto que impede o laço: a falha de uma
 * gravação que reclame no console volta como repetida, uma vez por minuto.
 */
function criarJuntador(janela: Janela, entregar: Entregar): { anotar: (tipo: Tipo, lido: Lido) => void; parar: () => void } {
  let ultima: Anotacao | null = null
  let inicioDoMinuto = 0
  let linhasNoMinuto = 0
  let deFora = 0
  let relogio: ReturnType<typeof setTimeout> | undefined

  const agendarVirada = () => {
    relogio ??= setTimeout(() => virarMinuto(Date.now()), UM_MINUTO_MS)
  }
  const soltar = (anotacao: Anotacao) => {
    if (linhasNoMinuto >= LINHAS_POR_MINUTO) {
      deFora += Math.max(1, anotacao.repetiu)
      agendarVirada()
      return
    }
    linhasNoMinuto += 1
    entregar(anotacao)
  }
  const soltarRepetidas = () => {
    if (ultima === null || ultima.repetiu === 0) return
    soltar({ ...ultima })
    ultima.repetiu = 0
  }
  const virarMinuto = (agora: number) => {
    clearTimeout(relogio)
    relogio = undefined
    inicioDoMinuto = agora
    linhasNoMinuto = 0
    soltarRepetidas()
    if (deFora > 0) entregar({ quando: agora, janela, tipo: 'teto', texto: `${deFora} registros a mais neste minuto ficaram de fora`, quadro: '', repetiu: 0 })
    deFora = 0
  }

  return {
    anotar: (tipo, lido) => {
      const quando = Date.now()
      const texto = limparTexto(lido.texto)
      const quadro = limparQuadro(lido.quadro)
      // `<`: o relógio do computador pode voltar.
      if (quando - inicioDoMinuto >= UM_MINUTO_MS || quando < inicioDoMinuto) virarMinuto(quando)
      if (ultima !== null && ultima.tipo === tipo && ultima.texto === texto && ultima.quadro === quadro) {
        ultima.repetiu += 1
        ultima.quando = quando
        agendarVirada()
        return
      }
      soltarRepetidas()
      ultima = { quando, janela, tipo, texto, quadro, repetiu: 0 }
      soltar({ ...ultima })
    },
    parar: () => clearTimeout(relogio),
  }
}

// ---------------------------------------------------------------------------
// Disco (só a main)
// ---------------------------------------------------------------------------

/** `2026-12-14 01:30:05`, no relógio do computador do mestre. */
function dataEHora(quando: number): string {
  const data = new Date(quando)
  const dois = (numero: number) => String(numero).padStart(2, '0')
  const dia = `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`
  return `${dia} ${dois(data.getHours())}:${dois(data.getMinutes())}:${dois(data.getSeconds())}`
}

function linhaDoArquivo(anotacao: Anotacao, versao: string): string {
  const { quando, janela, tipo, texto, quadro, repetiu } = anotacao
  const campos = [dataEHora(quando), versao, janela, tipo, texto === '' ? '-' : texto, quadro === '' ? '-' : quadro]
  if (repetiu > 0) campos.push(`repetiu mais ${repetiu} ${repetiu === 1 ? 'vez' : 'vezes'}`)
  return `${campos.join(' | ')}\n`
}

async function acrescentar(linha: string): Promise<void> {
  await mkdir(PASTA, { ...NO_APP_DATA, recursive: true })
  // O tamanho vem do disco a cada linha (no máximo 30 por minuto): dois Labirintos abertos gravam no mesmo arquivo.
  const tamanho = await stat(ARQUIVO, NO_APP_DATA).then((info) => info.size, () => 0)
  if (tamanho + linha.length > ARQUIVO_MAX_BYTES) {
    // Não girou (arquivo aberto noutro programa): a linha entra assim mesmo, e a próxima tenta de novo.
    await rename(ARQUIVO, ARQUIVO_ANTERIOR, { oldPathBaseDir: BaseDirectory.AppData, newPathBaseDir: BaseDirectory.AppData }).catch(() => undefined)
  }
  await writeTextFile(ARQUIVO, linha, { ...NO_APP_DATA, append: true })
}

/** Uma fila só, que começa esperando a versão: o erro da abertura entra antes dos outros, com a versão certa. */
function criarGravador(): Entregar {
  let versao = '?'
  let fila: Promise<void> = Promise.resolve()
    .then(getVersion)
    .then(
      (lida) => {
        versao = lida
      },
      () => undefined,
    )
  return (anotacao) => {
    // A falha morre aqui: sem disco não há onde registrar, e avisar no console voltaria para esta fila.
    fila = fila.then(() => acrescentar(linhaDoArquivo(anotacao, versao))).catch(() => undefined)
  }
}

// ---------------------------------------------------------------------------
// Ligação
// ---------------------------------------------------------------------------

/** A anotação que veio de outra janela, limpa de novo: a `main` só grava o que ela mesma conferiu. */
function lerAnotacao(dado: unknown): Anotacao | null {
  if (!isRecord(dado)) return null
  const { quando, texto, quadro, repetiu } = dado
  const janela = JANELAS.find((uma) => uma === dado.janela)
  const tipo = TIPOS.find((um) => um === dado.tipo)
  if (janela === undefined || tipo === undefined || !ehNumeroFinito(quando) || !ehNumeroFinito(repetiu)) return null
  if (!ehTextoAte(texto, 0, TEXTO_MAX) || !ehTextoAte(quadro, 0, TEXTO_MAX)) return null
  return { quando, janela, tipo, texto: limparTexto(texto), quadro: limparQuadro(quadro), repetiu }
}

/** A janela desta página, pelo nome do arquivo dela; o resto é a principal. */
export function janelaDaPagina(pathname: string): Janela {
  return JANELAS.find((janela) => pathname.endsWith(`/${janela}.html`)) ?? 'main'
}

let desligarAtual: (() => void) | null = null

/** Liga o registro nesta janela, uma vez só (a segunda chamada não embrulha o console de novo). Devolve o desligar. */
export function ligarRegistroDeErros(janela: Janela): () => void {
  if (desligarAtual !== null) return desligarAtual

  const canal = abrirCanalDoNavegador(NOME_DO_CANAL)
  const entregar: Entregar = janela === 'main' ? criarGravador() : (anotacao) => canal.enviar(anotacao)
  if (janela === 'main') {
    canal.ouvir((dado) => {
      const anotacao = lerAnotacao(dado)
      if (anotacao !== null) entregar(anotacao)
    })
  }

  const juntador = criarJuntador(janela, entregar)
  let anotando = false
  const anotar = (tipo: Tipo, ler: () => Lido) => {
    // Ler um erro estranho pode, ele mesmo, reclamar no console: sem a trava, seria um laço na mesma chamada.
    if (anotando) return
    anotando = true
    try {
      juntador.anotar(tipo, ler())
    } catch {
      // Nada daqui pode derrubar o app: o erro que não se deixa ler fica sem linha.
    } finally {
      anotando = false
    }
  }

  const aoErrar = (evento: ErrorEvent) => anotar('erro', () => lerEventoDeErro(evento))
  const aoRecusar = (evento: PromiseRejectionEvent) => anotar('promessa', () => lerLancado(evento.reason))
  window.addEventListener('error', aoErrar)
  window.addEventListener('unhandledrejection', aoRecusar)

  const { error, warn } = console
  console.error = (...args: unknown[]) => {
    error.apply(console, args)
    anotar('console.error', () => lerConsole(args))
  }
  console.warn = (...args: unknown[]) => {
    warn.apply(console, args)
    anotar('console.warn', () => lerConsole(args))
  }

  desligarAtual = () => {
    window.removeEventListener('error', aoErrar)
    window.removeEventListener('unhandledrejection', aoRecusar)
    console.error = error
    console.warn = warn
    juntador.parar()
    canal.fechar()
    desligarAtual = null
  }
  return desligarAtual
}
