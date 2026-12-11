/**
 * O gatilho da passiva de texto (o que a faz lembrar: início do combate, rodada N, vida abaixo de N%,
 * requisito, sempre), as chaves dele em `lembradas` e o texto da tira. M2: a montada que liga à mão
 * lembra pela peça. Saiu de `passivas.ts` no corte da Fase 3; a fachada reexporta tudo, então importe
 * de lá, como sempre.
 */

import type { CartaoDaFicha } from '../../personagem'
import { normalizar } from '../formula'
import { CAMPO_DA_ACAO, CAMPO_DO_EFEITO, CAMPO_DO_TEMPO } from '../leituraDaFicha'
import { ligadaDoCartao } from '../mecanica/leitura'
import type { PecaLigada } from '../mecanica/pecas'

/**
 * O que faz a passiva lembrar. "vida" = abaixo de `abaixoDe`% do HP (o único
 * requisito que o app confere sozinho). "requisito" = texto que o app NÃO
 * confere (só mostra). "sempre" = vale sempre: nunca lembra, só aparece na tira.
 */
export type GatilhoDaPassiva =
  | { tipo: 'inicio' }
  | { tipo: 'rodada'; rodada: number }
  | { tipo: 'vida'; abaixoDe: number }
  | { tipo: 'requisito'; texto: string }
  | { tipo: 'sempre' }

/** O extra que diz o gatilho à mão ("Gatilho: início da 3ª rodada"); vence a leitura dos campos. */
const NOME_DO_EXTRA_DO_GATILHO = 'gatilho'
/** O extra "Requisito" (Orquídea: Florescer): o texto que o app não confere. */
const NOME_DO_EXTRA_DO_REQUISITO = 'requisito'
/** Teto do texto do requisito na tira (a ficha guarda o inteiro). */
export const TEXTO_DO_REQUISITO_MAX = 160
/** A maior rodada que o gatilho aceita (número maior é texto torto). */
const RODADA_DO_GATILHO_MAX = 999

/** "3", "3º", "3ª", "3o": o ordinal depois do número (º e ª não se desfazem no `normalizar`). */
const ORDINAL = String.raw`\s*(?:º|ª|o|a)?`
/** "início da 3º rodada", "a partir do 3 turno", "na 3ª rodada", "a partir da rodada 3". */
const SINAIS_DA_RODADA: readonly RegExp[] = [
  new RegExp(String.raw`\b(?:inicio|comeco|partir) d[ao]s? (\d{1,3})${ORDINAL} (?:rodada|turno)`),
  new RegExp(String.raw`\b(?:inicio|comeco|partir) d[ao] (?:rodada|turno) (\d{1,3})\b`),
  new RegExp(String.raw`\b(?:na|no) (\d{1,3})${ORDINAL} (?:rodada|turno)`),
  new RegExp(String.raw`\b(?:na|no) (?:rodada|turno) (\d{1,3})\b`),
]
/** "abaixo de 50% de HP", "menos de 30% da vida", "vida abaixo de 50%". */
const SINAIS_DA_VIDA: readonly RegExp[] = [
  /\b(?:abaixo|menos) d[ae] (\d{1,3}) ?% ?(?:(?:de|da|do|de sua|da sua|do seu) )?(?:hp|vida|pv)\b/,
  /\b(?:hp|vida|pv) (?:abaixo|menor que|menos) d[ae] (\d{1,3}) ?%/,
]
/** "abaixo da metade da vida" = 50%. */
const SINAL_DA_METADE = /\b(?:abaixo|menos) d[ae] metade d[aeo] (?:sua |seu )?(?:hp|vida|pv)\b/
const METADE = 50
/** "início do combate", "ao iniciar a batalha", "automaticamente em combate". */
const SINAL_DO_INICIO = /\b(?:inicio|comeco) d[ao] (?:combate|batalha|luta)\b|\bao (?:iniciar|comecar|entrar em) (?:o |a )?(?:combate|batalha|luta)\b|\bautomaticamente em (?:combate|batalha|luta)\b/
/** Texto que é condição ("Ao atingir inimigos...", "Quando..."): requisito. Sem isso, a passiva vale sempre. */
const SINAL_DO_REQUISITO = /^(?:ao|quando|se|caso|apos|depois|sempre que|enquanto)\b|\b(?:requisito|so pode|somente se|apenas se|desde que)\b/

function extraDe(cartao: Pick<CartaoDaFicha, 'extras'>, nome: string): string {
  return cartao.extras.find((extra) => normalizar(extra.nome) === nome)?.valor ?? ''
}

/** Texto que não diz nada para o gatilho: vazio, "-" ou só "Passiva". */
function semGatilho(normal: string): boolean {
  return normal.length === 0 || normal === '-' || /^passiva\.?$/.test(normal)
}

function rodadaDoTexto(normal: string): number | null {
  for (const sinal of SINAIS_DA_RODADA) {
    const numero = Number.parseInt(sinal.exec(normal)?.[1] ?? '', 10)
    if (numero >= 1 && numero <= RODADA_DO_GATILHO_MAX) return numero
  }
  return null
}

function vidaDoTexto(normal: string): number | null {
  if (SINAL_DA_METADE.test(normal)) return METADE
  for (const sinal of SINAIS_DA_VIDA) {
    const numero = Number.parseInt(sinal.exec(normal)?.[1] ?? '', 10)
    if (numero >= 1 && numero <= 100) return numero
  }
  return null
}

/** O gatilho que UM texto diz, nesta ordem: rodada, vida, início. `null` = não diz. */
function gatilhoDoTexto(texto: string): GatilhoDaPassiva | null {
  const normal = normalizar(texto)
  if (semGatilho(normal)) return null
  const rodada = rodadaDoTexto(normal)
  if (rodada !== null) return { tipo: 'rodada', rodada }
  const vida = vidaDoTexto(normal)
  if (vida !== null) return { tipo: 'vida', abaixoDe: vida }
  return SINAL_DO_INICIO.test(normal) ? { tipo: 'inicio' } : null
}

function textoDoRequisito(texto: string): string {
  const limpo = texto.replace(/\s+/g, ' ').trim()
  return limpo.length <= TEXTO_DO_REQUISITO_MAX ? limpo : `${limpo.slice(0, TEXTO_DO_REQUISITO_MAX - 1)}…`
}

/**
 * O gatilho da passiva. Lido do extra "Gatilho", senão do Tempo, do Efeito,
 * da Ação e dos outros extras (o primeiro texto que diz algo vence). Nada
 * disso: o extra "Requisito", ou Efeito/Tempo com cara de condição ("Ao
 * atingir..."), é "requisito"; o resto, "sempre".
 * Ex. (ficha real de 31/10): Melodia (Tempo "início da 3º rodada") = rodada
 * 3; Fortaleza (extra "Ao ficar abaixo de 50% de HP...") = vida 50;
 * Mecânicas gerais (tudo "Passiva") = sempre; Olhar artístico (Efeito "Ao
 * atingir inimigos com disparos...") = requisito.
 */
export function gatilhoDaPassiva(cartao: Pick<CartaoDaFicha, 'campos' | 'extras'> & Partial<Pick<CartaoDaFicha, 'mecanica'>>): GatilhoDaPassiva {
  // M2 (migração das habilidades): a montada que liga à mão lembra pela peça, nunca pelo texto.
  const ligada = ligadaDoCartao(cartao)
  if (ligada !== null) return gatilhoDaLigada(ligada.peca)
  const outrosExtras = cartao.extras.filter((extra) => {
    const nome = normalizar(extra.nome)
    return nome !== NOME_DO_EXTRA_DO_GATILHO && nome !== NOME_DO_EXTRA_DO_REQUISITO
  })
  const textos = [
    extraDe(cartao, NOME_DO_EXTRA_DO_GATILHO),
    cartao.campos[CAMPO_DO_TEMPO] ?? '',
    cartao.campos[CAMPO_DO_EFEITO] ?? '',
    cartao.campos[CAMPO_DA_ACAO] ?? '',
    ...outrosExtras.map((extra) => extra.valor),
  ]
  for (const texto of textos) {
    const gatilho = gatilhoDoTexto(texto)
    if (gatilho !== null) return gatilho
  }
  const requisito = extraDe(cartao, NOME_DO_EXTRA_DO_REQUISITO)
  if (requisito.trim().length > 0) return { tipo: 'requisito', texto: textoDoRequisito(requisito) }
  for (const texto of [cartao.campos[CAMPO_DO_EFEITO] ?? '', cartao.campos[CAMPO_DO_TEMPO] ?? '']) {
    if (SINAL_DO_REQUISITO.test(normalizar(texto))) return { tipo: 'requisito', texto: textoDoRequisito(texto) }
  }
  return { tipo: 'sempre' }
}

/**
 * A chave de `lembradas` do gatilho: "cartaoId:inicio", "cartaoId:rodada3",
 * "cartaoId:vida50". `null` = gatilho que nunca lembra (requisito, sempre).
 */
export function chaveDoGatilho(cartaoId: string, gatilho: GatilhoDaPassiva): string | null {
  switch (gatilho.tipo) {
    case 'inicio':
      return `${cartaoId}:inicio`
    case 'rodada':
      return `${cartaoId}:rodada${gatilho.rodada}`
    case 'vida':
      return `${cartaoId}:vida${gatilho.abaixoDe}`
    case 'requisito':
    case 'sempre':
      return null
  }
}

/** A chave do lembrete "a cada turno" (não entra em `lembradas`: volta a cada vez do dono). */
export function chaveDoPorTurno(cartaoId: string): string {
  return `${cartaoId}:turno`
}

/** "Início do combate", "Rodada 3", "Vida abaixo de 50%", o texto do requisito, "Sempre". */
export function textoDoGatilho(gatilho: GatilhoDaPassiva): string {
  switch (gatilho.tipo) {
    case 'inicio':
      return 'Início do combate'
    case 'rodada':
      return `Rodada ${gatilho.rodada}`
    case 'vida':
      return `Vida abaixo de ${gatilho.abaixoDe}%`
    case 'requisito':
      return gatilho.texto
    case 'sempre':
      return 'Sempre'
  }
}

/** M2: o lembrete do Ativar sem a parte "lembra" da peça: nunca lembra (como o requisito da de texto); o Ativar vale sempre. */
const TEXTO_DO_SO_A_MAO = 'Ativar à mão'

/** M2: o gatilho do lembrete do Liga à mão ("a partir da rodada N", "vida abaixo de N%"), o mesmo da passiva de texto. */
function gatilhoDaLigada(peca: PecaLigada): GatilhoDaPassiva {
  if (peca.lembra === undefined) return { tipo: 'requisito', texto: TEXTO_DO_SO_A_MAO }
  return peca.lembra.quando === 'rodada' ? { tipo: 'rodada', rodada: peca.lembra.n } : { tipo: 'vida', abaixoDe: peca.lembra.n }
}
