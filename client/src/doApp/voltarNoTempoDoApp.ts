import type { Ponto, PontoCriado, UltimaVolta } from '../lib/pontos/ponteDosPontos'
import { diaEHora } from '../lib/pontos/textosDosPontos'
import type { FichaRecusada, LerDoPonto } from '../tipos/rede'
import type { PassoDaVolta, ResultadoDaVolta } from '../tipos/voltaNoTempo'

/**
 * VOLTAR NO TEMPO, A ORDEM (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md
 * §7). Aqui só se guarda o de agora e se marca a volta; quem troca os arquivos é
 * o Rust, na abertura seguinte, antes de qualquer janela ler o disco.
 *
 * Três regras que não podem cair:
 * - nenhum caminho termina com o Lobby parado sem dizer: do `pausarLobby` em diante,
 *   toda saída que não seja o reinício passa por `religar`. Ele só deixa o Lobby parado,
 *   com um aviso na tela, se a volta continuar marcada no disco;
 * - nada grava a campanha entre o guardado e o reinício (`segurarGravacoes`): o que
 *   mudasse ali ficaria fora do guardado;
 * - o que muda só na MEMÓRIA nesse meio (a janela da batalha, um link do Prelúdio) a
 *   porta não segura: `vigiarAMesa` confere antes de marcar e de novo antes de reiniciar.
 *
 * Sem React, rede nem disco: tudo entra por `PortasDaVolta` (as de verdade ficam em
 * `portasDaVolta.ts`), para cada falha ter teste.
 */

export const SALA_ABERTA = 'Feche a sala antes de voltar no tempo.'
const SEM_GUARDADO = 'O estado de agora não foi guardado, então a volta não começou.'
const NADA_MARCADO = 'O Labirinto não conseguiu marcar a volta.'
const NAO_REINICIOU = 'O Labirinto não reiniciou.'
const ALGO_MUDOU = 'Algo mudou na mesa enquanto a volta era preparada. Tente de novo.'
const CANCELADA = 'A volta foi cancelada e a campanha ficou como estava.'
const FICOU_MARCADA = 'A volta continua marcada e vai acontecer quando o Labirinto abrir de novo. O de agora está nesta lista, como guardado antes de voltar.'
const FICHAS_RECUSADAS = 'A volta não começou. O Lobby recusaria as fichas abaixo como estavam nessa data. Escolha outra data.'

/** O que o app de verdade faz em cada passo. */
export interface PortasDaVolta {
  salaAberta: () => Promise<boolean>
  /** A pergunta de trabalho não salvo. Sem nada por salvar, `seguir` roda direto; `ficar` = o mestre continua editando. */
  perguntarDoMapa: (seguir: () => Promise<void>, ficar: () => void) => void
  /** Guarda como a mesa está agora (logo depois da resposta do mestre) e devolve quem diz se, desde então, algo mudou que o reinício perderia. */
  vigiarAMesa: () => () => Promise<boolean>
  /** O Prelúdio grava o que a digitação segura; `false` = não gravou tudo e o mestre preferiu não seguir. */
  preludioDeixa: () => Promise<boolean>
  lerDoPonto: (id: string, caminho: string) => Promise<string | null>
  fichasRecusadas: (ler: LerDoPonto) => Promise<readonly FichaRecusada[]>
  pausarLobby: () => Promise<{ religar: () => Promise<void> }>
  /** Espera o que está gravando e segura o resto; devolve quem solta. */
  segurarGravacoes: () => Promise<() => void>
  /** O ponto do estado de agora; `null` = não há quem o crie. */
  criarPonto: () => Promise<PontoCriado | null>
  gravarMudadas: (ler: LerDoPonto) => Promise<void>
  prepararVolta: (id: string, guardadoId: string) => Promise<{ arquivos: number } | null>
  desistirDaVolta: () => Promise<void>
  /** Quando dá certo o processo morre, então a promessa pode nunca responder. */
  reiniciar: () => Promise<void>
  /** Resolve quando já era para o app ter fechado. */
  prazoDoReinicio: () => Promise<void>
}

function naoVoltou(mensagem: string, fichas: readonly FichaRecusada[] = []): ResultadoDaVolta {
  return { t: 'nao-voltou', mensagem, fichas }
}

/** O erro do Rust e o do Lobby já vêm em português, prontos para a tela. */
function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

export async function voltarNoTempo(ponto: Ponto, portas: PortasDaVolta, andar: (passo: PassoDaVolta) => void = () => undefined): Promise<ResultadoDaVolta> {
  const ler: LerDoPonto = (caminho) => portas.lerDoPonto(ponto.id, caminho)
  let algoMudou: () => Promise<boolean>
  try {
    if (await portas.salaAberta()) return naoVoltou(SALA_ABERTA)
    if (!(await oMestreSegue(portas))) return { t: 'desistiu' }
    // Daqui, e não do guardado: o que ele aceitou perder é o que estava na tela quando respondeu.
    algoMudou = portas.vigiarAMesa()
    if (!(await portas.preludioDeixa())) return { t: 'desistiu' }
    andar('conferindo')
    const recusadas = await portas.fichasRecusadas(ler)
    if (recusadas.length > 0) return naoVoltou(FICHAS_RECUSADAS, recusadas)
  } catch (erro) {
    return naoVoltou(mensagemDe(erro))
  }
  return comOLobbyParado(ponto, ler, portas, algoMudou, andar)
}

/** `false` = havia trabalho não salvo e o mestre preferiu continuar editando. */
function oMestreSegue(portas: PortasDaVolta): Promise<boolean> {
  return new Promise((responder) => {
    portas.perguntarDoMapa(
      async () => responder(true),
      () => responder(false),
    )
  })
}

async function comOLobbyParado(ponto: Ponto, ler: LerDoPonto, portas: PortasDaVolta, algoMudou: () => Promise<boolean>, andar: (passo: PassoDaVolta) => void): Promise<ResultadoDaVolta> {
  andar('guardando')
  const { religar } = await portas.pausarLobby()
  let soltar: (() => void) | null = null
  /** O Rust pode ter marcado a volta, mesmo que a resposta dele tenha se perdido. */
  let podeEstarMarcada = false
  try {
    soltar = await portas.segurarGravacoes()
    const guardado = await portas.criarPonto()
    if (guardado === null) throw new Error(SEM_GUARDADO)
    // Nada mudou desde o ponto pedido: o Rust devolve ele mesmo como guardado, e não há para onde voltar.
    if (guardado.ponto.id === ponto.id) throw new Error(`A campanha já está como em ${diaEHora(ponto.quando)}. Nada mudou.`)
    await portas.gravarMudadas(ler)
    if (await algoMudou()) throw new Error(ALGO_MUDOU)
    podeEstarMarcada = true
    if ((await portas.prepararVolta(ponto.id, guardado.ponto.id)) === null) throw new Error(NADA_MARCADO)
    andar('reiniciando')
    if (await algoMudou()) throw new Error(ALGO_MUDOU)
    await reiniciarOuLancar(portas)
    throw new Error(NAO_REINICIOU)
  } catch (erro) {
    const fim = podeEstarMarcada ? [(await desmarcar(portas)) ? CANCELADA : FICOU_MARCADA] : []
    // Antes de religar: o primeiro ciclo do Lobby grava fichas, e esperaria uma porta que ninguém abriria.
    soltar?.()
    await religar()
    return naoVoltou([mensagemDe(erro), ...fim].join(' '))
  }
}

/** Só volta se o app continuar aberto: recusado, respondido sem fechar ou mudo até o prazo. */
async function reiniciarOuLancar(portas: PortasDaVolta): Promise<void> {
  try {
    await Promise.race([portas.reiniciar().then(portas.prazoDoReinicio), portas.prazoDoReinicio()])
  } catch {
    throw new Error(NAO_REINICIOU)
  }
}

async function desmarcar(portas: PortasDaVolta): Promise<boolean> {
  try {
    await portas.desistirDaVolta()
    return true
  } catch {
    return false
  }
}

let voltaContada: string | null = null

/**
 * Na abertura, uma vez: como terminou a volta que o Rust acabou de aplicar. Nunca
 * lança: sem resposta não há o que contar, e a abertura não pode parar por isso.
 */
export async function contarAUltimaVolta(ler: () => Promise<UltimaVolta | null>, mostrar: (tipo: 'info' | 'error', texto: string) => void): Promise<void> {
  const volta = await ler().catch(() => null)
  if (volta === null || volta.id === voltaContada) return
  voltaContada = volta.id
  const data = diaEHora(volta.quando)
  const frase = volta.estado === 'voltou' ? `Pronto: a campanha voltou para ${data}.` : `A campanha não voltou para ${data}: a volta foi desfeita no meio.`
  mostrar(volta.estado === 'voltou' ? 'info' : 'error', [frase, ...volta.avisos].join(' '))
}
