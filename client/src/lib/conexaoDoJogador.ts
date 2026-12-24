/**
 * A CONEXÃO DO JOGADOR em palavras (22/12/2026, item 38): a faixa e o texto da ida e volta, em ms, que a tela do mestre
 * mostra ao lado do nome.
 */
export type FaixaDaConexao = 'boa' | 'media' | 'ruim'

/** Até aqui o jogador não sente a demora: arrasta a ficha e a mesa responde na hora. */
export const CONEXAO_BOA_ATE_MS = 100
/** Até aqui sente, mas joga. Daí em diante a resposta chega atrasada. */
export const CONEXAO_MEDIA_ATE_MS = 250

export function faixaDaConexao(ms: number): FaixaDaConexao {
  if (ms <= CONEXAO_BOA_ATE_MS) return 'boa'
  return ms <= CONEXAO_MEDIA_ATE_MS ? 'media' : 'ruim'
}

/** "42 ms"; de um segundo em diante, "1,2 s". */
export function textoDaConexao(ms: number): string {
  if (ms < 1_000) return `${ms} ms`
  return `${(ms / 1_000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
}

const NOME_DA_FAIXA: Record<FaixaDaConexao, string> = { boa: 'boa', media: 'média', ruim: 'ruim' }

/** A frase inteira: "Conexão boa: 42 ms de ida e volta." */
export function fraseDaConexao(ms: number): string {
  const faixa = faixaDaConexao(ms)
  const frase = `Conexão ${NOME_DA_FAIXA[faixa]}: ${textoDaConexao(ms)} de ida e volta.`
  return faixa === 'ruim' ? `${frase} O que muda na mesa demora a chegar.` : frase
}
