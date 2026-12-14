import { invoke } from '@tauri-apps/api/core'
import { ARQUIVO_SO_NO_APP_MESSAGE, temPonteDoApp } from '../foraDoApp'
import { ehRegistro, proprio } from '../nuvem/json'

/**
 * A PONTE DOS PONTOS (0.6.40, docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md):
 * um ponto é a campanha inteira, sem imagem, áudio nem vídeo, como estava no disco
 * num Salvar ou numa abertura. Quem lê, guarda e troca os arquivos é o Rust
 * (`desktop/src-tauri/src/pontos/`); daqui sai só o verbo. O contrato, com nome,
 * argumento e código de erro de cada comando, está no topo do `mod.rs` de lá, e o
 * que entra num ponto, no `escopo.json` ao lado dele.
 *
 * Fora do app nada é chamado: cada função devolve o seu "não há nada". Só
 * `porNaLixeira` recusa, porque quem apaga não pode achar que deu certo.
 */

export type MotivoDoPonto = 'salvar' | 'abrir' | 'antes-de-restaurar'

export interface Ponto {
  id: string
  /** Milissegundos desde 1970. */
  quando: number
  motivo: MotivoDoPonto
  arquivos: number
  bytes: number
  /** Arquivos que mudaram desde o ponto anterior; `null` = não há anterior para comparar. */
  mudaram: number | null
}

export interface PontoCriado {
  ponto: Ponto
  /** `false` = nada mudou desde o último: `ponto` é ele, e nenhum nasceu. */
  criado: boolean
  avisos: string[]
}

export interface ListaDePontos {
  /** Do mais novo para o mais velho. */
  pontos: Ponto[]
  bytes: number
  bytesDaLixeira: number
}

export interface UltimaVolta {
  id: string
  quando: number
  /** O ponto da campanha como estava antes da volta. */
  guardadoId: string
  estado: 'voltou' | 'desfeita'
  avisos: string[]
}

/** O que subiu agora para o Google Drive do mestre. */
export interface PontosEnviados {
  /** Quantos pontos subiram; zero também quando não há conta conectada. */
  enviados: number
  bytesEnviados: number
  avisos: string[]
}

/** Um ponto guardado no Google Drive. */
export interface PontoNoDrive {
  driveId: string
  /** O mesmo do ponto deste PC, quando ele ainda está aqui. */
  id: string
  quando: number
  motivo: MotivoDoPonto
  arquivos: number
  bytes: number
}

/** Os códigos do Rust, mais os dois que nascem aqui: `sem_ponte` (fora do app, ou app sem o comando) e `desconhecido`. */
export type CodigoDoErroDosPontos =
  | 'janela'
  | 'outro_aberto'
  | 'sem_espaco'
  | 'mudando'
  | 'teto'
  | 'vazio'
  | 'nao_existe'
  | 'ponto_invalido'
  | 'guardado_invalido'
  | 'volta_no_meio'
  | 'pedido_invalido'
  | 'escopo'
  | 'disco'
  | 'ocupado'
  | 'sem_conta'
  | 'sem_credenciais_na_build'
  | 'cofre'
  | 'rede'
  | 'google'
  | 'sem_ponte'
  | 'desconhecido'

const CODIGOS: Readonly<Record<CodigoDoErroDosPontos, true>> = {
  janela: true,
  outro_aberto: true,
  sem_espaco: true,
  mudando: true,
  teto: true,
  vazio: true,
  nao_existe: true,
  ponto_invalido: true,
  guardado_invalido: true,
  volta_no_meio: true,
  pedido_invalido: true,
  escopo: true,
  disco: true,
  ocupado: true,
  sem_conta: true,
  sem_credenciais_na_build: true,
  cofre: true,
  rede: true,
  google: true,
  sem_ponte: true,
  desconhecido: true,
}

/** A falha de um comando. É `Error` para os avisos de disco que já existem (que leem `message`) servirem sem mudança. */
export class ErroDosPontos extends Error {
  readonly codigo: CodigoDoErroDosPontos
  readonly mensagem: string

  constructor(codigo: CodigoDoErroDosPontos, mensagem: string) {
    super(mensagem)
    this.name = 'ErroDosPontos'
    this.codigo = codigo
    this.mensagem = mensagem
  }
}

function ehCodigo(valor: unknown): valor is CodigoDoErroDosPontos {
  return typeof valor === 'string' && Object.hasOwn(CODIGOS, valor)
}

/** O que o `invoke` rejeitou: o erro do Rust (`{codigo, mensagem}`), o texto do próprio Tauri ou a ponte ausente. */
function erroLido(erro: unknown): ErroDosPontos {
  if (ehRegistro(erro)) {
    const codigo = proprio(erro, 'codigo')
    const mensagem = proprio(erro, 'mensagem')
    if (typeof mensagem === 'string') return new ErroDosPontos(ehCodigo(codigo) ? codigo : 'desconhecido', mensagem)
  }
  if (!temPonteDoApp()) return new ErroDosPontos('sem_ponte', ARQUIVO_SO_NO_APP_MESSAGE)
  const texto = erro instanceof Error ? erro.message : String(erro)
  // O Tauri responde em texto quando o comando não existe neste binário.
  return new ErroDosPontos(/not found|unknown command|not allowed/i.test(texto) ? 'sem_ponte' : 'desconhecido', texto)
}

async function chamar<T>(comando: string, argumentos?: Record<string, unknown>): Promise<T | null> {
  try {
    // O Tauri de mentira dos testes responde vazio ao comando que não conhece.
    return (await invoke<T | null | undefined>(comando, argumentos)) ?? null
  } catch (erro) {
    throw erroLido(erro)
  }
}

/** Cria um ponto da campanha que está no disco. `null` = não há quem crie (fora do app). */
export async function criarPonto(motivo: MotivoDoPonto): Promise<PontoCriado | null> {
  if (!temPonteDoApp()) return null
  return chamar<PontoCriado>('pontos_criar', { motivo })
}

export async function listarPontos(): Promise<ListaDePontos> {
  const vazia: ListaDePontos = { pontos: [], bytes: 0, bytesDaLixeira: 0 }
  if (!temPonteDoApp()) return vazia
  return (await chamar<ListaDePontos>('pontos_listar')) ?? vazia
}

/** O texto de um arquivo como estava no ponto (`caminho` relativo à pasta de dados, com `/`). `null` = não existia nele. */
export async function lerDoPonto(id: string, caminho: string): Promise<string | null> {
  if (!temPonteDoApp()) return null
  return chamar<string>('pontos_ler', { id, caminho })
}

/**
 * Deixa a volta marcada para a próxima abertura, que é quem troca os arquivos.
 * `guardadoId` = o ponto `antes-de-restaurar` criado logo antes. `null` = nada
 * ficou marcado (fora do app): quem chama não deve reiniciar.
 */
export async function prepararVolta(id: string, guardadoId: string): Promise<{ arquivos: number } | null> {
  if (!temPonteDoApp()) return null
  return chamar<{ arquivos: number }>('pontos_preparar_volta', { id, guardadoId })
}

/** Desmarca a volta que ainda não aconteceu. */
export async function desistirDaVolta(): Promise<void> {
  if (!temPonteDoApp()) return
  await chamar<null>('pontos_desistir_da_volta')
}

/**
 * Há uma volta marcada, ou no meio, que vai acontecer na próxima abertura? Enquanto
 * houver, o disco de agora vai ser trocado, e nada pode contar com ele. Só olha.
 */
export async function voltaMarcada(): Promise<boolean> {
  if (!temPonteDoApp()) return false
  return (await chamar<boolean>('pontos_volta_marcada')) ?? false
}

/** Como terminou a última volta; `null` = nunca houve uma, ou já foi contada (o Rust a entrega uma vez só). */
export async function ultimaVolta(): Promise<UltimaVolta | null> {
  if (!temPonteDoApp()) return null
  return chamar<UltimaVolta>('pontos_ultima_volta')
}

/** Manda ao Google Drive do mestre os pontos que faltam lá. Sem conta conectada, não manda nada e não é erro. */
export async function enviarPontos(): Promise<PontosEnviados | null> {
  if (!temPonteDoApp()) return null
  return chamar<PontosEnviados>('pontos_enviar')
}

/** Os pontos que estão no Google Drive, do mais novo para o mais velho; vazia também quando não há conta. */
export async function pontosNoDrive(): Promise<PontoNoDrive[]> {
  if (!temPonteDoApp()) return []
  return (await chamar<PontoNoDrive[]>('pontos_no_drive')) ?? []
}

/** Traz um ponto do Google Drive para este PC, com o que faltar dele. Ele entra na lista; voltar é outro passo. */
export async function trazerPonto(driveId: string): Promise<{ id: string } | null> {
  if (!temPonteDoApp()) return null
  return chamar<{ id: string }>('pontos_trazer', { driveId })
}

/**
 * Move um mapa (`maps/<pasta>`), uma foto do acervo (`tokens/<arquivo>`) ou um
 * vídeo (`midia/<arquivo>`) para a lixeira, de onde um ponto o traz de volta. O
 * que não existe não é erro. Lançou = nada saiu do lugar, e quem chama NÃO apaga.
 */
export async function porNaLixeira(caminho: string): Promise<void> {
  await chamar<null>('pontos_por_na_lixeira', { caminho })
}
