/**
 * A REAÇÃO, OS EFEITOS E OS TESTES EM TEXTO DE TELA: o que cada saída diz no botão e no selo do d20, as saídas na tela, a
 * palavra grande do dano, os efeitos que a tela sabe tocar e anunciar e a conta, o contra e o texto do teste. Saiu de
 * `dadosDoMenu.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { EfeitoDaBatalha, OrigemDoTeste, RolagemDaReacao, RolagemDoTeste, SaidaDaReacao, TesteNaTela } from '../../../lib/batalha/combate'
import { palavraDoTeste } from '../../../lib/batalha/palavraDoTeste'
import { danoFinal, saidasDaRolagem } from '../../../lib/batalha/reacao'
import { formatarNumero } from './textos'

/** O que cada saída diz no botão da caixa REAÇÃO e no selo do d20. */
export const TEXTO_DA_SAIDA: Record<SaidaDaReacao, { botao: string; selo: string }> = {
  critico: { botao: 'Receber o golpe', selo: 'Falha crítica · ×1,5' },
  cheio: { botao: 'Receber o golpe', selo: 'Acertou' },
  metade: { botao: 'Defender', selo: 'Defendeu · metade' },
  esquiva: { botao: 'Esquivar', selo: 'Esquivou' },
  contra: { botao: 'Contra-atacar', selo: 'Contra-ataque!' },
  naoReagiu: { botao: 'Não reagir', selo: 'Não reagiu' },
  passou: { botao: 'Passar', selo: 'Passou' },
  semReacao: { botao: 'Receber o golpe', selo: 'Sem reação' },
}

export interface SaidaNaTela {
  saida: SaidaDaReacao
  rotulo: string
  /** O dano que cai com esta saída; `null` = golpe sem dano. */
  dano: number | null
}

/**
 * As saídas que o d20 liberou (a melhor primeiro), com o dano de cada uma.
 * `tiradas` (F2, fatia A) = as que os selos de quem reage tiram (Aéreo). F2
 * (revisão da fatia E): o Marcado só esquiva se o dado da esquiva também deixa (`saidasDaRolagem`).
 */
export function saidasNaTela(rolagem: Pick<RolagemDaReacao, 'd20' | 'modificador' | 'total' | 'd20DaEsquiva' | 'critaAte' | 'critico'>, dano: number | null, tiradas: readonly SaidaDaReacao[] = []): SaidaNaTela[] {
  // L10 (CRI): a faixa e o multiplicador do crítico desta rolagem (a Marca, o Ataca com).
  return saidasDaRolagem(rolagem).filter((saida) => !tiradas.includes(saida)).map((saida) => ({ saida, rotulo: TEXTO_DA_SAIDA[saida].botao, dano: dano === null ? null : danoFinal(dano, saida, rolagem.critico) }))
}

/** A palavra grande sobre o número do dano; `null` = só o número. */
export function palavraDoDano(saida: SaidaDaReacao | 'direto'): string | null {
  switch (saida) {
    case 'critico':
      return 'CRÍTICO'
    case 'esquiva':
      return 'ESQUIVOU'
    case 'contra':
      return 'CONTRA-ATAQUE'
    case 'metade':
      return 'DEFENDEU'
    default:
      return null
  }
}

/**
 * Dados 3D, E0: um efeito de versão mais nova do motor, com um tipo que esta tela não conhece. O leitor da LAN já o pula
 * (`parseBatalhaEfeitos`), mas o fio do site não confere os efeitos (o site com cache velho e o DO novo): só `seq` e `tipo`
 * são certos.
 */
export interface EfeitoDeOutraVersao {
  readonly seq: number
  readonly tipo: string
}

/**
 * Os tipos que esta tela sabe tocar e anunciar. O tipo novo do motor entra aqui junto com o desenho dele; até lá, não entra
 * na fila (sem "NaN" no fim do `tocar`) nem no anúncio. O `satisfies` recusa nome que não é tipo da união.
 */
const TIPOS_TOCAVEIS = { golpe: true, reacao: true, dano: true, cura: true, judge: true, transformacao: true, forma: true, selo: true, teste: true } satisfies Partial<Record<EfeitoDaBatalha['tipo'], true>>

/** Um efeito que esta tela sabe tocar. */
export type EfeitoTocavel = Extract<EfeitoDaBatalha, { tipo: keyof typeof TIPOS_TOCAVEIS }>

/**
 * O efeito é de um tipo que esta tela sabe tocar. O predicado olha só o `tipo` (o discriminante da união): os outros campos
 * do tipo conhecido quem confere é o leitor do fio (`lerEfeito`, estrito para tipo conhecido na LAN; no site, o motor do DO).
 */
export function efeitoTocavel(efeito: EfeitoDaBatalha | EfeitoDeOutraVersao): efeito is EfeitoTocavel {
  return Object.hasOwn(TIPOS_TOCAVEIS, efeito.tipo)
}

/** O efeito como texto para a região viva (leitor de tela); o tipo que esta tela não conhece não diz nada. */
export function anuncioDoEfeito(efeito: EfeitoDaBatalha | EfeitoDeOutraVersao, nomeDe: (tokenId: string) => string): string {
  if (!efeitoTocavel(efeito)) return ''
  switch (efeito.tipo) {
    case 'golpe':
      return `${nomeDe(efeito.atacanteTokenId)} usa ${efeito.nome}${efeito.surpresa ? ', Surpresa' : ''}`
    case 'reacao':
      return `${nomeDe(efeito.tokenId)} rolou ${efeito.d20}${efeito.modificador === 0 ? '' : ` ${efeito.modificador > 0 ? '+' : '−'} ${Math.abs(efeito.modificador)}`} = ${efeito.total}`
    case 'dano': {
      const palavra = palavraDoDano(efeito.saida)
      return `${nomeDe(efeito.tokenId)}: ${palavra === null ? '' : `${palavra.toLowerCase()}, `}${formatarNumero(efeito.valor)} de dano`
    }
    case 'cura':
      return `${nomeDe(efeito.tokenId)}: recuperou ${formatarNumero(efeito.valor)} de vida`
    case 'judge':
      return 'O Judge ergue a carta: jogada desfeita'
    // F3 (fatia T): o texto da região viva (a animação toca em `EfeitosDaBatalha`).
    case 'transformacao':
      return `${nomeDe(efeito.tokenId)} ativa ${efeito.forma}`
    case 'forma':
      return `${nomeDe(efeito.tokenId)} desfaz ${efeito.forma}`
    case 'selo':
      return `${efeito.nome} acabou em ${nomeDe(efeito.tokenId)}`
    // Dados 3D, E4: quem rolou, o atributo, o 20/1 natural (só dito: quem decide é o total), a conta e a palavra.
    case 'teste':
      return efeito.testes.map((teste) => `${quemRolaOTeste(teste, nomeDe)}: ${teste.lados === undefined ? naturalDoTeste(teste.d20) : ''}${textoDoTeste(teste, efeito.origem, nomeDe)}`).join('; ')
    default:
      return ''
  }
}

/** Dados 3D, E4: "13 + 2 = 15", "9 − 2 = 7" e, sem modificador, só "9"; com vantagem, o d20 descartado entre parênteses. */
export function contaDoTeste(rolagem: RolagemDoTeste): string {
  const d20 = rolagem.outro === undefined ? String(rolagem.d20) : `${rolagem.d20} (e ${rolagem.outro})`
  if (rolagem.modificador === 0) return d20
  return `${d20} ${rolagem.modificador > 0 ? '+' : '−'} ${formatarNumero(Math.abs(rolagem.modificador))} = ${formatarNumero(rolagem.total)}`
}

/** Dados 3D, E4: contra o quê ("CD 15", "contra Força de Juggernaut 12"); quem resiste fora da tela fica sem nome. */
export function contraDoTeste(teste: TesteNaTela, nomeDe: (tokenId: string) => string): string {
  const { contra } = teste
  if (contra.tipo === 'cd') return `CD ${formatarNumero(contra.cd)}`
  const atributo = contra.atributo === '' ? 'd20' : contra.atributo
  const deQuem = contra.tokenId === null ? '' : ` de ${nomeDe(contra.tokenId)}`
  return `contra ${atributo}${deQuem} ${formatarNumero(contra.total)}`
}

/**
 * Dados 3D, E4 (o conserto do "Esquivou"): a linha do teste na tela e no anúncio, "13 + 2 = 15 · CD 15 · Marcado". A palavra
 * é a do teste (`palavraDoTeste`), nunca a da reação.
 */
export function textoDoTeste(teste: TesteNaTela, origem: OrigemDoTeste, nomeDe: (tokenId: string) => string): string {
  return `${contaDoTeste(teste)} · ${contraDoTeste(teste, nomeDe)} · ${palavraDoTeste(origem, teste.lado, teste.passou)}`
}

/** Dados 3D, E4: "Vincent, Percepção"; o d20 puro (atributo '') fica só com o nome. */
export function quemRolaOTeste(teste: TesteNaTela, nomeDe: (tokenId: string) => string): string {
  return teste.atributo === '' ? nomeDe(teste.tokenId) : `${nomeDe(teste.tokenId)}, ${teste.atributo}`
}

/** O 20 e o 1 natural só são ditos (o total decide). */
function naturalDoTeste(d20: number): string {
  if (d20 === 20) return '20 natural, '
  if (d20 === 1) return '1 natural, '
  return ''
}
