import { comMaisUmErro, senhaConfere, senhaTravada } from '../../lib/fechaduras/fechadura'
import { SENHA_MAX, type DificuldadeDaFechadura, type Fechadura } from '../../lib/fechaduras/tipos'
import { normalizeLockAnswer } from '../../lib/pinLock'
import type { MetasDoTipo } from '../tipos'

/**
 * SENHA, A PORTA DE TECNOLOGIA (docs/design/fechaduras/PLANO.md, tipo 3): a
 * regra pura do painel de teclado, sem DOM. O jogador digita a senha que o
 * mestre definiu (letras ou números) e confirma; quem confere é o HOST (a
 * senha nunca sai dele). Aqui mora o visor (só pontos), o "NEGADO", o apagar,
 * a dificuldade e a simulação do host para o robô e as provas, que reaproveita
 * a conferência única da porta (`senhaConfere`, `comMaisUmErro`, `senhaTravada`).
 *
 * Sem relógio: a prova mede passos e erros (METAS_DA_SENHA).
 */
export const METAS: MetasDoTipo = null

export interface ConfigDaSenha {
  /** O último caractere aparece por tantos ms antes de virar ponto. 0 = só pontos. */
  revelaMs: number
  /** Tem a tecla de apagar um? Sem ela, só "Limpar" (apaga tudo). */
  apagaUm: boolean
  /** O teclado apaga a entrada sozinho depois de tantos ms sem tecla. `null` = nunca. */
  esqueceMs: number | null
}

/**
 * A dificuldade (decisão do Claude): a senha é do mestre, então o que muda é o
 * painel. Fácil mostra a tecla por um instante (vê o erro de digitação);
 * Normal só pontos; Difícil só pontos, sem apagar um e com a entrada que se
 * apaga depois de 4 s parado.
 */
export const CONFIG_DA_SENHA: Readonly<Record<DificuldadeDaFechadura, ConfigDaSenha>> = {
  facil: { revelaMs: 800, apagaUm: true, esqueceMs: null },
  normal: { revelaMs: 0, apagaUm: true, esqueceMs: null },
  dificil: { revelaMs: 0, apagaUm: false, esqueceMs: 4000 },
}

/** Quanto tempo o visor mostra NEGADO antes de voltar a pedir a senha. */
export const NEGADO_MS = 900

// ------------------------------------------------------------------ metas (escritas antes do código)

export interface MetaDaSenha {
  /** Abriu / partidas, com a senha certa e sem trava. */
  abreMin: number
  /** Senhas erradas mandadas por partida (erros médios). */
  errosMin: number
  errosMax: number
  /** Teclas apertadas por partida (passos médios), com a senha padrão de 4 dígitos (mínimo 5: 4 + OK). */
  passosMax: number
}

/** Camada 1, 200 partidas por dificuldade, semente 3011, senha padrão "1234". */
export const METAS_DA_SENHA: Readonly<Record<DificuldadeDaFechadura, MetaDaSenha>> = {
  facil: { abreMin: 1, errosMin: 0, errosMax: 0.08, passosMax: 6.5 },
  normal: { abreMin: 1, errosMin: 0.04, errosMax: 0.3, passosMax: 7.5 },
  dificil: { abreMin: 1, errosMin: 0.04, errosMax: 0.4, passosMax: 10 },
}

/** A trava da prova: depois de 3 senhas erradas. */
export const TRAVA_DA_PROVA = 3
/** Com a trava de 3 erros, a pessoa que sabe a senha ainda abre (só o erro de digitação trava). */
export const METAS_COM_TRAVA: Readonly<Record<DificuldadeDaFechadura, number>> = { facil: 0.99, normal: 0.97, dificil: 0.95 }
/** A senha "PORTA7" (letras e um número), Normal: abre sempre, em até 12 passos médios (mínimo 9: 6 + 2 trocas de teclado + OK). */
export const META_DAS_LETRAS = { abreMin: 1, passosMax: 12 } as const

// ------------------------------------------------------------------ o painel

export type ModoDoTeclado = 'numeros' | 'letras'

export const TECLAS_DE_NUMEROS: readonly string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
export const TECLAS_DE_LETRAS: readonly string[] = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

/** O teclado em que a tecla mora. */
export function modoDaTecla(tecla: string): ModoDoTeclado {
  return /^[0-9]$/.test(tecla) ? 'numeros' : 'letras'
}

/** A tecla como entra no visor: uma letra ou um número, em maiúscula. `null` = não entra. */
export function teclaLimpa(tecla: string): string | null {
  return /^[a-z0-9]$/i.test(tecla) ? tecla.toUpperCase() : null
}

export type FaseDaSenha = 'digitando' | 'conferindo' | 'negado' | 'aberta' | 'travada'

export interface PartidaDaSenha {
  readonly config: ConfigDaSenha
  readonly fase: FaseDaSenha
  /** O que está no visor, em maiúscula. */
  readonly entrada: string
  readonly modo: ModoDoTeclado
  readonly tempoMs: number
  /** Quando a última tecla mexeu no painel (o Difícil esquece contando daqui). */
  readonly ultimaTeclaMs: number
  /** Até quando o último caractere aparece (Fácil). `null` = só pontos. */
  readonly reveladaAteMs: number | null
  readonly negadoDesdeMs: number | null
  /** Toques no painel: teclas, apagar, limpar, trocar o teclado e OK. */
  readonly passos: number
  /** Senhas erradas que o host recusou. */
  readonly erros: number
}

export type EventoDaSenha = 'tecla' | 'cheio' | 'apagou' | 'limpou' | 'modo' | 'enviou' | 'negado' | 'abriu' | 'travou' | 'escondeu' | 'esqueceu' | 'pronto'

export interface PassoDaSenha {
  partida: PartidaDaSenha
  eventos: EventoDaSenha[]
}

/** A resposta do host a uma tentativa. */
export type RespostaDaSenha = 'aberta' | 'negado' | 'travada'

const parado = (partida: PartidaDaSenha): PassoDaSenha => ({ partida, eventos: [] })

export function criarPartida(fechadura: Pick<Fechadura, 'dificuldade'>): PartidaDaSenha {
  return {
    config: CONFIG_DA_SENHA[fechadura.dificuldade],
    fase: 'digitando',
    entrada: '',
    modo: 'numeros',
    tempoMs: 0,
    ultimaTeclaMs: 0,
    reveladaAteMs: null,
    negadoDesdeMs: null,
    passos: 0,
    erros: 0,
  }
}

export function terminou(p: PartidaDaSenha): boolean {
  return p.fase === 'aberta' || p.fase === 'travada'
}

/** Pode mexer na entrada? (O NEGADO some na primeira tecla.) */
function aceitaTecla(p: PartidaDaSenha): boolean {
  return p.fase === 'digitando' || p.fase === 'negado'
}

/** Sai do NEGADO, se estava nele: a entrada nova começa vazia. */
function semNegado(p: PartidaDaSenha): PartidaDaSenha {
  return p.fase === 'negado' ? { ...p, fase: 'digitando', negadoDesdeMs: null, entrada: '' } : p
}

export function teclar(p: PartidaDaSenha, tecla: string): PassoDaSenha {
  const c = teclaLimpa(tecla)
  if (c === null || !aceitaTecla(p)) return parado(p)
  const base = semNegado(p)
  const toque = { ...base, passos: base.passos + 1, ultimaTeclaMs: base.tempoMs }
  if (base.entrada.length >= SENHA_MAX) return { partida: toque, eventos: ['cheio'] }
  const reveladaAteMs = base.config.revelaMs > 0 ? base.tempoMs + base.config.revelaMs : null
  return { partida: { ...toque, entrada: base.entrada + c, reveladaAteMs }, eventos: ['tecla'] }
}

/** A tecla de apagar um (Fácil e Normal). No Difícil ela não existe. */
export function apagar(p: PartidaDaSenha): PassoDaSenha {
  if (!p.config.apagaUm || !aceitaTecla(p)) return parado(p)
  const base = semNegado(p)
  if (base.entrada === '') return base === p ? parado(p) : { partida: base, eventos: [] }
  return { partida: { ...base, entrada: base.entrada.slice(0, -1), reveladaAteMs: null, passos: base.passos + 1, ultimaTeclaMs: base.tempoMs }, eventos: ['apagou'] }
}

/** "Limpar": apaga tudo (o único apagar do Difícil). */
export function limpar(p: PartidaDaSenha): PassoDaSenha {
  if (!aceitaTecla(p)) return parado(p)
  const base = semNegado(p)
  if (base.entrada === '') return base === p ? parado(p) : { partida: base, eventos: [] }
  return { partida: { ...base, entrada: '', reveladaAteMs: null, passos: base.passos + 1, ultimaTeclaMs: base.tempoMs }, eventos: ['limpou'] }
}

/** Troca o teclado da tela (123 / ABC). Não mexe na entrada; conta um passo. */
export function trocarModo(p: PartidaDaSenha, modo: ModoDoTeclado): PassoDaSenha {
  if (p.modo === modo || terminou(p)) return parado(p)
  return { partida: { ...p, modo, passos: p.passos + 1, ultimaTeclaMs: p.tempoMs }, eventos: ['modo'] }
}

/** OK: manda o que está no visor ao host. Vazio não manda nada. */
export function confirmar(p: PartidaDaSenha): PassoDaSenha & { tentativa: string | null } {
  if (p.fase !== 'digitando' || p.entrada === '') return { ...parado(p), tentativa: null }
  const partida: PartidaDaSenha = { ...p, fase: 'conferindo', entrada: '', reveladaAteMs: null, passos: p.passos + 1, ultimaTeclaMs: p.tempoMs }
  return { partida, eventos: ['enviou'], tentativa: p.entrada }
}

/**
 * O campo de texto da tela (`player/PlayerLockPad`, o mesmo da fechadura com
 * segredo do pino) manda a senha inteira de uma vez: só letras e números, sem
 * os separadores que `normalizeLockAnswer` ignora, e o painel passa a conferir
 * como no OK. Vai inteira mesmo maior que o visor (cortar poderia abrir com a
 * senha errada). Conta um toque.
 */
export function enviarDoCampo(p: PartidaDaSenha, texto: string): PassoDaSenha & { tentativa: string | null } {
  if (!aceitaTecla(p)) return { ...parado(p), tentativa: null }
  const tentativa = [...normalizeLockAnswer(texto)].map(teclaLimpa).filter((c): c is string => c !== null).join('')
  if (tentativa === '') return { ...parado(p), tentativa: null }
  const base = semNegado(p)
  const partida: PartidaDaSenha = { ...base, fase: 'conferindo', entrada: '', reveladaAteMs: null, passos: base.passos + 1, ultimaTeclaMs: base.tempoMs }
  return { partida, eventos: ['enviou'], tentativa }
}

/** O host respondeu a tentativa que estava conferindo. */
export function responder(p: PartidaDaSenha, resposta: RespostaDaSenha): PassoDaSenha {
  if (p.fase !== 'conferindo') return parado(p)
  if (resposta === 'aberta') return { partida: { ...p, fase: 'aberta' }, eventos: ['abriu'] }
  if (resposta === 'travada') return { partida: { ...p, fase: 'travada', erros: p.erros + 1 }, eventos: ['travou'] }
  return { partida: { ...p, fase: 'negado', erros: p.erros + 1, negadoDesdeMs: p.tempoMs }, eventos: ['negado'] }
}

/** O relógio do painel anda `dt` ms: o caractere revelado vira ponto, o NEGADO passa e o Difícil esquece. */
export function avancar(p: PartidaDaSenha, dt: number): PassoDaSenha {
  if (terminou(p) || dt <= 0) return parado(p)
  const tempoMs = p.tempoMs + dt
  let partida: PartidaDaSenha = { ...p, tempoMs }
  const eventos: EventoDaSenha[] = []
  if (partida.reveladaAteMs !== null && tempoMs >= partida.reveladaAteMs) {
    partida = { ...partida, reveladaAteMs: null }
    eventos.push('escondeu')
  }
  if (partida.fase === 'negado' && partida.negadoDesdeMs !== null && tempoMs - partida.negadoDesdeMs >= NEGADO_MS) {
    partida = { ...partida, fase: 'digitando', negadoDesdeMs: null }
    eventos.push('pronto')
  }
  const esquece = partida.config.esqueceMs
  if (esquece !== null && partida.fase === 'digitando' && partida.entrada !== '' && tempoMs - partida.ultimaTeclaMs >= esquece) {
    partida = { ...partida, entrada: '', reveladaAteMs: null }
    eventos.push('esqueceu')
  }
  return { partida, eventos }
}

/** Os ms que faltam para o Difícil esquecer a entrada. `null` = não vai esquecer agora. */
export function faltaParaEsquecer(p: PartidaDaSenha): number | null {
  const esquece = p.config.esqueceMs
  if (esquece === null || p.fase !== 'digitando' || p.entrada === '') return null
  return Math.max(0, esquece - (p.tempoMs - p.ultimaTeclaMs))
}

// ------------------------------------------------------------------ o visor

export type MensagemDoVisor = 'conferindo' | 'negado' | 'aberta' | 'travada'

export type VisorDaSenha = { tipo: 'entrada'; simbolos: readonly string[] } | { tipo: 'mensagem'; mensagem: MensagemDoVisor }

export const PONTO = '•'

/** O que o visor mostra: pontos (e, no Fácil, a última tecla por um instante) ou a mensagem. */
export function visorDe(p: PartidaDaSenha): VisorDaSenha {
  if (p.fase !== 'digitando') return { tipo: 'mensagem', mensagem: p.fase }
  const ultima = p.entrada.length - 1
  const revela = p.reveladaAteMs !== null && p.tempoMs < p.reveladaAteMs
  return { tipo: 'entrada', simbolos: [...p.entrada].map((c, i) => (revela && i === ultima ? c : PONTO)) }
}

// ------------------------------------------------------------------ o host, para o robô e as provas

/**
 * O que o host responde a uma tentativa, com a mesma conferência dele
 * (net/fechaduraNoHost.ts usa as mesmas três funções): certa abre, errada
 * conta um erro e, no teto da trava, trava.
 */
export function simularOHost(fechadura: Fechadura, tentativa: string): { resposta: RespostaDaSenha; fechadura: Fechadura } {
  if (senhaConfere(fechadura, tentativa)) return { resposta: 'aberta', fechadura }
  const nova = comMaisUmErro(fechadura)
  return { resposta: senhaTravada(nova) ? 'travada' : 'negado', fechadura: nova }
}
