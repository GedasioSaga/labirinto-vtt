import { ask } from '@tauri-apps/plugin-dialog'
import { rascunhoAberto } from './estado/rascunhos'

/**
 * O PRELÚDIO NA HORA DE FECHAR A JANELA (X, Alt+F4). Este arquivo fica no
 * pacote principal e só importa do Prelúdio a lista do que está por salvar,
 * que é pequena: a loja dele (que só baixa quando o mestre abre o Prelúdio) se
 * registra aqui ao carregar, e o aviso ao fechar do `App.tsx` chama
 * `preludioDeixaFechar` antes da pergunta dele.
 *
 * O texto digitado espera 250 ms no editor e mais 800 ms na loja antes de ir
 * ao disco; fechar nesse meio perdia a frase. Aqui ele é gravado na hora e,
 * se algo não gravou (o disco recusou, ou há um formulário com Salvar próprio
 * ainda aberto), a janela pergunta antes de fechar.
 *
 * Um segundo `onCloseRequested` só do Prelúdio não serviria: o do App termina
 * sem `preventDefault` e o Tauri destrói a janela antes de a gravação acabar.
 */

/** Grava o que falta; devolve `null` (tudo no disco) ou o motivo do que não gravou. */
export type SalvarAoFechar = () => Promise<string | null>

let salvarAoFechar: SalvarAoFechar | null = null
/**
 * PRELÚDIO EM JANELA PRÓPRIA (P1): fechar a principal fecha a janela do
 * Prelúdio (o Rust a derruba). Antes, ela grava o que a digitação dela segura:
 * o fio (`janela/mesaDoPreludio.ts`) registra aqui o pedido "grave agora".
 */
let salvarNaJanela: SalvarAoFechar | null = null

/** Gravar não pode prender a janela para sempre: passado isto, pergunta como se tivesse falhado. */
const ESPERA_PARA_GRAVAR_MS = 5000

const AINDA_GRAVANDO = 'O Prelúdio ainda está gravando as últimas mudanças.'

export function registrarSalvarAoFechar(salvar: SalvarAoFechar): void {
  salvarAoFechar = salvar
}

/** `null` = não há janela do Prelúdio aberta. */
export function registrarSalvarNaJanela(salvar: SalvarAoFechar | null): void {
  salvarNaJanela = salvar
}

/** As duas gravações ao mesmo tempo; o primeiro motivo que vier vale para a pergunta. */
async function salvarTudo(): Promise<string | null> {
  const motivoDe = (salvar: SalvarAoFechar | null): Promise<string | null> =>
    salvar === null ? Promise.resolve(null) : salvar().catch((erro: unknown) => (erro instanceof Error ? erro.message : String(erro)))
  const motivos = await Promise.all([motivoDe(salvarAoFechar), motivoDe(salvarNaJanela)])
  // O formulário por salvar no Prelúdio desta tela (cheia, ou ao lado do mapa); o da janela própria já vem no motivo dela.
  return motivos.find((motivo) => motivo !== null) ?? rascunhoAberto()
}

function depoisDe<T>(ms: number, valor: T): { promessa: Promise<T>; cancelar: () => void } {
  let relogio: ReturnType<typeof setTimeout> | undefined
  const promessa = new Promise<T>((resolve) => {
    relogio = setTimeout(() => resolve(valor), ms)
  })
  return { promessa, cancelar: () => clearTimeout(relogio) }
}

/** Grava o que falta, com prazo. `null` = tudo no disco (ou nenhum Prelúdio aberto nesta sessão); senão, o motivo. */
async function oQueNaoGravou(): Promise<string | null> {
  if (salvarAoFechar === null && salvarNaJanela === null) return null
  const prazo = depoisDe(ESPERA_PARA_GRAVAR_MS, AINDA_GRAVANDO)
  try {
    return await Promise.race([salvarTudo(), prazo.promessa])
  } finally {
    prazo.cancelar()
  }
}

/** O mesmo de `preludioDeixaFechar`, sem perguntar nada: grava e diz se sobrou algo fora do disco. */
export async function preludioTemPendencia(): Promise<boolean> {
  return (await oQueNaoGravou()) !== null
}

/** O texto da pergunta, a partir do motivo que veio da gravação. */
export function perguntaDoPreludio(motivo: string): string {
  return `${motivo.trim()} Se fechar o Labirinto agora, o que o Prelúdio não salvou se perde. Fechar mesmo assim?`
}

export interface OpcoesAoFechar {
  /** Se o diálogo não responder até aqui, fecha (a mesma regra do aviso do mapa). */
  esperaMaximaMs: number
  /** Diálogo nativo: `true` = fechar. */
  perguntar?: (texto: string) => Promise<boolean>
}

/**
 * `true` = pode fechar. Sem o Prelúdio aberto nesta sessão, responde na hora.
 * Diálogo que falha fecha, como no aviso do mapa: travar a janela é pior.
 */
export async function preludioDeixaFechar({ esperaMaximaMs, perguntar = (texto) => ask(texto, { title: 'Labirinto', kind: 'warning' }) }: OpcoesAoFechar): Promise<boolean> {
  const motivo = await oQueNaoGravou()
  if (motivo === null) return true
  const resposta = depoisDe(esperaMaximaMs, true)
  try {
    return await Promise.race([perguntar(perguntaDoPreludio(motivo)).catch(() => true), resposta.promessa])
  } finally {
    resposta.cancelar()
  }
}
