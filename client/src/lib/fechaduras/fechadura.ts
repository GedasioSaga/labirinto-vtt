import type { DoorState } from '../../types/map'
import { ehRefDeMidia } from '../midia'
import { combinacaoConfere, LOCK_ANSWER_MAX_LENGTH } from '../pinLock'
import {
  ATRIBUTO_MAX,
  CANSA_S_MAX,
  COMBINACAO_MAX,
  COMBINACAO_MIN,
  NUMEROS_DO_COFRE_ESCOLHIDOS,
  NUMEROS_NO_DISCO_DO_COFRE,
  RODADA_MAX,
  TRAVA_RODADAS_MAX,
  TRAVA_S_MAX,
  DICA_MAX,
  DIFICULDADES_DA_FECHADURA,
  ERROS_MAX,
  ID_DA_BATALHA_MAX,
  ID_DO_ITEM_DA_PECA_MAX,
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
  if (peca !== undefined) {
    lida.peca = peca
    // O item e a imagem da peça só valem junto do nome: sem `peca`, não falta peça nenhuma.
    const pecaItemId = textoLido(value.pecaItemId, ID_DO_ITEM_DA_PECA_MAX)
    if (pecaItemId !== undefined) lida.pecaItemId = pecaItemId
    if (ehRefDeMidia(value.pecaImagem)) lida.pecaImagem = value.pecaImagem
  }
  const onde = textoLido(value.ondeEstaAPeca, ONDE_ESTA_A_PECA_MAX)
  if (onde !== undefined) lida.ondeEstaAPeca = onde
  if (value.barulho === false) lida.barulho = false
  const cansaS = inteiroLido(value.cansaS, 1, CANSA_S_MAX)
  if (cansaS !== undefined) lida.cansaS = cansaS
  const atributo = value.atributo === false ? false : textoLido(value.atributo, ATRIBUTO_MAX)
  if (atributo !== undefined) lida.atributo = atributo
  const travaS = inteiroLido(value.travaS, 1, TRAVA_S_MAX)
  if (travaS !== undefined) lida.travaS = travaS
  const travadaAte = inteiroLido(value.travadaAte, 0, Number.MAX_SAFE_INTEGER)
  if (travadaAte !== undefined) lida.travadaAte = travadaAte
  // A trava por rodadas não anda junto com a por tempo: com as duas (arquivo à mão), vale o tempo.
  const travaRodadas = travaS === undefined ? inteiroLido(value.travaRodadas, 1, TRAVA_RODADAS_MAX) : undefined
  if (travaRodadas !== undefined) {
    lida.travaRodadas = travaRodadas
    const travadaNaRodada = inteiroLido(value.travadaNaRodada, 1, RODADA_MAX)
    if (travadaNaRodada !== undefined) lida.travadaNaRodada = travadaNaRodada
    // G5: o id da batalha só tem o que dizer junto da rodada em que a trava pegou.
    const travadaNaBatalha = travadaNaRodada === undefined ? undefined : textoLido(value.travadaNaBatalha, ID_DA_BATALHA_MAX)
    if (travadaNaBatalha !== undefined) lida.travadaNaBatalha = travadaNaBatalha
  }
  const combinacao = numerosDoCofre(value.combinacao)
  if (combinacao !== null) {
    lida.combinacao = combinacao
    // Sem a combinação do mestre o "sem clique" não vale (a sorteada muda a cada tentativa): a porta volta a clicar.
    if (value.clique === false) lida.clique = false
  }
  const quantos = NUMEROS_DO_COFRE_ESCOLHIDOS.find((n) => n === value.numerosDoCofre)
  if (quantos !== undefined) lida.numerosDoCofre = quantos
  if (value.chamaAoEncostar === true) lida.chamaAoEncostar = true
  return lida
}

/** De 2 a 6 números do disco (0 a 39); o resto é `null`. */
function numerosDoCofre(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length < COMBINACAO_MIN || value.length > COMBINACAO_MAX) return null
  const numeros = value.map((n) => inteiroLido(n, 0, NUMEROS_NO_DISCO_DO_COFRE - 1))
  return numeros.every((n) => n !== undefined) ? numeros.filter((n) => n !== undefined) : null
}

/** A combinação que o mestre escreve ("5-17-30", "5 17 30", "5, 17, 30"); `null` = fora da forma. */
export function combinacaoLida(texto: string): number[] | null {
  const partes = texto.trim().split(/[\s\-./,_]+/).filter((parte) => parte !== '')
  if (!partes.every((parte) => /^[0-9]{1,2}$/.test(parte))) return null
  return numerosDoCofre(partes.map(Number))
}

/** A fechadura como o jogador a recebe: sem a senha, a trava, os erros e o lugar da peça. */
export function fechaduraParaOJogador(fechadura: Fechadura): Fechadura {
  const { senha: _senha, travaApos: _trava, erros: _erros, travaS: _travaS, travadaAte: _ate, travaRodadas: _rodadas, travadaNaRodada: _naRodada, travadaNaBatalha: _naBatalha, ondeEstaAPeca: _onde, ...publica } = fechadura
  return publica
}

/** A porta com outra fechadura; `null` tira o campo (a porta volta a ser só do mestre). */
export function portaComFechadura(door: DoorState, fechadura: Fechadura | null): DoorState {
  const { fechadura: _antes, ...semFechadura } = door
  return fechadura === null ? semFechadura : { ...semFechadura, fechadura }
}

/**
 * A Senha está travada? Pelos erros; com a trava por tempo (`travaS`), só até
 * `travadaAte` no relógio do host (`agora`); com a trava por rodadas, só nas
 * `travaRodadas` rodadas da batalha desde `travadaNaRodada` (`rodada`; a
 * batalha que acabou já destravou em `fechaduraEmDia`). Sem `agora` ou sem
 * `rodada` (o robô, o editor), a trava conta como de pé. `batalha` (G5) é o id
 * que o host deu à batalha de agora.
 */
export function senhaTravada(fechadura: Fechadura, agora?: number, rodada?: number, batalha?: string): boolean {
  if (fechadura.travaApos === undefined || (fechadura.erros ?? 0) < fechadura.travaApos) return false
  if (fechadura.travaRodadas !== undefined && fechadura.travadaNaRodada !== undefined && rodada !== undefined) return !rodadasDaTravaPassaram(fechadura, rodada, batalha)
  if (fechadura.travaS === undefined || fechadura.travadaAte === undefined || agora === undefined) return true
  return agora < fechadura.travadaAte
}

/**
 * A trava por rodadas já passou na rodada `agora` da batalha `batalha`? Outra
 * batalha (G5: id diferente do gravado; sem id, a rodada menor, que começou do
 * 1) não herda a trava; na mesma, passam `travaRodadas` desde `travadaNaRodada`.
 */
function rodadasDaTravaPassaram(fechadura: Fechadura, agora: number, batalha: string | undefined): boolean {
  const na = fechadura.travadaNaRodada
  if (na === undefined || fechadura.travaRodadas === undefined) return true
  const outraBatalha = fechadura.travadaNaBatalha !== undefined && batalha !== undefined && batalha !== fechadura.travadaNaBatalha
  return outraBatalha || agora < na || agora >= na + fechadura.travaRodadas
}

/** "1 rodada", "2 rodadas": como a trava por rodadas se diz (host e editor). */
export function rodadasFaladas(rodadas: number): string {
  return rodadas === 1 ? '1 rodada' : `${rodadas} rodadas`
}

/** "30 s", "5 min", "1 min 30 s": como a trava por tempo se diz (host, editor e tela). */
export function duracaoFalada(segundos: number): string {
  if (segundos < 60) return `${segundos} s`
  const resto = segundos % 60
  return resto === 0 ? `${segundos / 60} min` : `${Math.floor(segundos / 60)} min ${resto} s`
}

/**
 * A trava por tempo ou por rodadas que já passou: as tentativas voltam
 * cheias. A trava por rodadas também passa quando a batalha que a contava
 * acabou (`rodada` ausente) ou outra começou (G5: o id `batalha` não é o
 * gravado; sem id, a rodada menor que a da trava). A que vale, e a do mestre,
 * ficam iguais.
 */
export function fechaduraEmDia(fechadura: Fechadura, agora: number, rodada?: number, batalha?: string): Fechadura {
  if (fechadura.travaRodadas !== undefined && fechadura.travadaNaRodada !== undefined) {
    return rodada === undefined || rodadasDaTravaPassaram(fechadura, rodada, batalha) ? destravada(fechadura) : fechadura
  }
  if (fechadura.travaS === undefined || fechadura.travadaAte === undefined || agora < fechadura.travadaAte) return fechadura
  return destravada(fechadura)
}

/**
 * A tentativa abre? A mesma conferência da fechadura do pino
 * (`combinacaoConfere`: sem caixa, sem espaço, traço ou ponto); Senha sem
 * senha gravada nunca abre.
 */
export function senhaConfere(fechadura: Fechadura, tentativa: string): boolean {
  return fechadura.senha !== undefined && combinacaoConfere(fechadura.senha, tentativa)
}

/**
 * Mais um erro de senha (no teto, fica no teto). O erro que trava marca até
 * quando (com `agora` e a trava por tempo) ou em que rodada (com `rodada`, a
 * da batalha, e a trava por rodadas; com `batalha`, o id dela, G5; fora da
 * batalha não marca nada).
 */
export function comMaisUmErro(fechadura: Fechadura, agora?: number, rodada?: number, batalha?: string): Fechadura {
  const nova: Fechadura = { ...fechadura, erros: Math.min(ERROS_MAX, (fechadura.erros ?? 0) + 1) }
  if (nova.travaApos === undefined || (nova.erros ?? 0) < nova.travaApos) return nova
  if (rodada !== undefined && nova.travaRodadas !== undefined) {
    const { travadaNaBatalha: _antes, ...semBatalha } = nova
    return batalha === undefined ? { ...semBatalha, travadaNaRodada: rodada } : { ...semBatalha, travadaNaRodada: rodada, travadaNaBatalha: batalha }
  }
  if (agora === undefined || nova.travaS === undefined) return nova
  return { ...nova, travadaAte: agora + nova.travaS * 1000 }
}

/** "Destravar" do mestre: os erros voltam a zero, e a trava por tempo ou por rodadas acaba. */
export function destravada(fechadura: Fechadura): Fechadura {
  const { erros: _erros, travadaAte: _ate, travadaNaRodada: _naRodada, travadaNaBatalha: _naBatalha, ...semErros } = fechadura
  return semErros
}

/**
 * O erro do jogador gravado em `atual`: só a conta dele (os erros e a trava) vem de `tentada`; o tipo, a senha, a
 * combinação, a dica e a dificuldade são do mestre e ficam. É assim que ele entra em todo passo do desfazer: a senha que o
 * mestre trocou volta no Ctrl+Z. A fechadura que não conta erros (as de jogo) fica como está.
 */
export function comOErroDe(atual: Fechadura, tentada: Fechadura): Fechadura {
  if (atual.tipo !== 'senha' && atual.tipo !== 'cofre') return atual
  const { erros, travadaAte, travadaNaRodada, travadaNaBatalha } = tentada
  return {
    ...destravada(atual),
    ...(erros === undefined ? {} : { erros }),
    ...(travadaAte === undefined ? {} : { travadaAte }),
    ...(travadaNaRodada === undefined ? {} : { travadaNaRodada }),
    ...(travadaNaBatalha === undefined ? {} : { travadaNaBatalha }),
  }
}

/** Quantas tentativas sobram antes de travar; `null` = nunca trava. */
export function tentativasQueSobram(fechadura: Fechadura): number | null {
  return fechadura.travaApos === undefined ? null : Math.max(0, fechadura.travaApos - (fechadura.erros ?? 0))
}

/** A jogada que chega do fio: só as três formas, e a senha bem formada. */
export function jogadaLida(value: unknown): JogadaNaFechadura | null {
  if (!isRecord(value)) return null
  switch (value.resultado) {
    case 'venceu': {
      // O alargar torto (texto, NaN, negativo) não vira nada: o host confere o que sobra com a ficha.
      const alargar = typeof value.alargar === 'number' && Number.isFinite(value.alargar) && value.alargar > 0 ? value.alargar : null
      return alargar === null ? { resultado: 'venceu' } : { resultado: 'venceu', alargar }
    }
    case 'falhou':
      return { resultado: 'falhou' }
    case 'senha': {
      // A tentativa errada de forma é só uma tentativa errada: volta vazia, e o host a nega.
      // O teto é o do campo do pino (`PlayerLockPad`), que a tela da Senha também usa.
      const senha = typeof value.senha === 'string' && value.senha.length <= LOCK_ANSWER_MAX_LENGTH ? value.senha : null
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
