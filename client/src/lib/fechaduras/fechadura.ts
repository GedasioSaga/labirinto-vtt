import type { DoorState } from '../../types/map'
import {
  ATRIBUTO_MAX,
  CANSA_S_MAX,
  DICA_MAX,
  DIFICULDADES_DA_FECHADURA,
  ERROS_MAX,
  NOME_DA_PECA_MAX,
  ONDE_ESTA_A_PECA_MAX,
  SENHA_MAX,
  SENHA_PADRAO,
  TIPOS_DE_FECHADURA,
  TRAVA_APOS_MAX,
  type Fechadura,
  type JogadaNaFechadura,
  type TipoDeFechadura,
} from './tipos'

/**
 * FECHADURAS: as regras puras da fechadura, sem DOM e sem store. O disco
 * (`lib/mapFile.ts`), o recorte (`lib/fogFilter.ts`), o host
 * (`net/fechaduraNoHost.ts`) e o editor leem daqui.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function umDaLista<T extends string>(lista: readonly T[], value: unknown): T | undefined {
  return lista.find((item) => item === value)
}

/** Texto aparado e não vazio até `max`; o resto volta ausente. */
function textoLido(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const limpo = value.trim()
  return limpo === '' || limpo.length > max ? undefined : limpo
}

function inteiroLido(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : undefined
}

/** A senha como fica gravada e como se confere: aparada, só letras e números, até `SENHA_MAX`. `null` = torta. */
export function senhaLimpa(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const limpa = value.trim()
  return limpa.length >= 1 && limpa.length <= SENHA_MAX && /^[0-9A-Za-z]+$/.test(limpa) ? limpa : null
}

/** A fechadura nova de cada tipo: Normal, e a Senha com a senha de sempre. */
export function fechaduraPadrao(tipo: TipoDeFechadura): Fechadura {
  return tipo === 'senha' ? { tipo, dificuldade: 'normal', senha: SENHA_PADRAO } : { tipo, dificuldade: 'normal' }
}

/**
 * A fechadura do disco ou do fio: só o que tem forma volta. Tipo ou
 * dificuldade tortos = sem fechadura (`undefined`); campo torto sai sozinho, e
 * a porta fica com o padrão daquela opção.
 */
export function fechaduraLida(value: unknown): Fechadura | undefined {
  if (!isRecord(value)) return undefined
  const tipo = umDaLista(TIPOS_DE_FECHADURA, value.tipo)
  const dificuldade = umDaLista(DIFICULDADES_DA_FECHADURA, value.dificuldade)
  if (tipo === undefined || dificuldade === undefined) return undefined
  const lida: Fechadura = { tipo, dificuldade }
  if (value.quebra === false) lida.quebra = false
  const senha = senhaLimpa(value.senha)
  if (senha !== null) lida.senha = senha
  const dica = textoLido(value.dica, DICA_MAX)
  if (dica !== undefined) lida.dica = dica
  const travaApos = inteiroLido(value.travaApos, 1, TRAVA_APOS_MAX)
  if (travaApos !== undefined) lida.travaApos = travaApos
  const erros = inteiroLido(value.erros, 1, ERROS_MAX)
  if (erros !== undefined) lida.erros = erros
  const peca = textoLido(value.peca, NOME_DA_PECA_MAX)
  if (peca !== undefined) lida.peca = peca
  const onde = textoLido(value.ondeEstaAPeca, ONDE_ESTA_A_PECA_MAX)
  if (onde !== undefined) lida.ondeEstaAPeca = onde
  if (value.barulho === false) lida.barulho = false
  const cansaS = inteiroLido(value.cansaS, 1, CANSA_S_MAX)
  if (cansaS !== undefined) lida.cansaS = cansaS
  const atributo = value.atributo === false ? false : textoLido(value.atributo, ATRIBUTO_MAX)
  if (atributo !== undefined) lida.atributo = atributo
  return lida
}

/** A fechadura como o jogador a recebe: sem a senha, a trava, os erros e o lugar da peça. */
export function fechaduraParaOJogador(fechadura: Fechadura): Fechadura {
  const { senha: _senha, travaApos: _trava, erros: _erros, ondeEstaAPeca: _onde, ...publica } = fechadura
  return publica
}

/** A porta com outra fechadura; `null` tira o campo (a porta volta a ser só do mestre). */
export function portaComFechadura(door: DoorState, fechadura: Fechadura | null): DoorState {
  const { fechadura: _antes, ...semFechadura } = door
  return fechadura === null ? semFechadura : { ...semFechadura, fechadura }
}

export function senhaTravada(fechadura: Fechadura): boolean {
  return fechadura.travaApos !== undefined && (fechadura.erros ?? 0) >= fechadura.travaApos
}

/** A tentativa abre? Sem diferença de maiúscula; Senha sem senha gravada nunca abre. */
export function senhaConfere(fechadura: Fechadura, tentativa: string): boolean {
  const certa = fechadura.senha
  const limpa = senhaLimpa(tentativa)
  return certa !== undefined && limpa !== null && limpa.toLocaleUpperCase('pt-BR') === certa.toLocaleUpperCase('pt-BR')
}

/** Mais um erro de senha (no teto, fica no teto). */
export function comMaisUmErro(fechadura: Fechadura): Fechadura {
  return { ...fechadura, erros: Math.min(ERROS_MAX, (fechadura.erros ?? 0) + 1) }
}

/** "Destravar" do mestre: os erros voltam a zero. */
export function destravada(fechadura: Fechadura): Fechadura {
  const { erros: _erros, ...semErros } = fechadura
  return semErros
}

/** Quantas tentativas sobram antes de travar; `null` = nunca trava. */
export function tentativasQueSobram(fechadura: Fechadura): number | null {
  return fechadura.travaApos === undefined ? null : Math.max(0, fechadura.travaApos - (fechadura.erros ?? 0))
}

/** A jogada que chega do fio: só as três formas, e a senha bem formada. */
export function jogadaLida(value: unknown): JogadaNaFechadura | null {
  if (!isRecord(value)) return null
  switch (value.resultado) {
    case 'venceu':
      return { resultado: 'venceu' }
    case 'falhou':
      return { resultado: 'falhou' }
    case 'senha': {
      // A tentativa errada de forma é só uma tentativa errada: volta vazia, e o host a nega.
      const senha = typeof value.senha === 'string' && value.senha.length <= SENHA_MAX * 4 ? value.senha : null
      return senha === null ? null : { resultado: 'senha', senha }
    }
    default:
      return null
  }
}

// ------------------------------------------------------------------ o selo no fio

/** O `desafioId` das mensagens do puzzle que falam de uma fechadura (PLANO, "Via de rede"). */
const PREFIXO_DO_SELO = 'fechadura:'

export function seloDaFechadura(wallId: string): string {
  return `${PREFIXO_DO_SELO}${wallId}`
}

/** A parede do selo; `null` = não é selo de fechadura (é um puzzle de verdade). */
export function paredeDoSelo(desafioId: string): string | null {
  if (!desafioId.startsWith(PREFIXO_DO_SELO)) return null
  const wallId = desafioId.slice(PREFIXO_DO_SELO.length)
  return wallId === '' ? null : wallId
}
