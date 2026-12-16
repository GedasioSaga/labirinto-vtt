/**
 * Os textos do CANHÃO QUE ATIRA (ideia 18), num lugar só, com as palavras do protótipo aprovado
 * (`docs/design/imersao/canhao/`). A ficha do objeto, a barra do canhão pego e a carta do tiro leem daqui.
 */

export const SECAO_DO_CANHAO = 'Canhão que atira'
export const ESTE_ATIRA = 'Canhão que atira'
export const DICA_DO_CANHAO = 'Pegue o canhão, mire e atire. A bala cai, a tela treme e você decide se o dano vale.'
export const ESPECIALIDADE = 'Especialidade'
export const ALCANCE = 'Alcance'
export const DANO_POR_BALA = 'Dano de cada bala'
export const TREMOR = 'Tremor na queda'
export const NIVEIS_DO_TREMOR = ['Nada', 'Leve', 'Médio', 'Andar inteiro'] as const
export const LADO = 'De que lado'
export const LADO_GRUPO = 'Canhão do grupo'
export const LADO_INIMIGO = 'Canhão inimigo'
export const QUEM_USA = 'Quem usa'
export const QUEM_TODOS = 'O mestre e as jogadoras perto'
export const QUEM_MESTRE = 'Só o mestre'
export const DICA_DO_INIMIGO = 'A jogadora só vê este canhão e o aviso do tiro onde a luz dela alcança.'
export const PEGAR = 'Pegar o canhão'
export const LARGAR = 'Largar'
export const TECLA_LARGAR = 'Esc'
export const VOLTAR_AO_PADRAO = 'Voltar ao padrão'

export const GUIA_DA_MIRA = 'Pare o mouse, sem apertar. Quando a mira fechar, clique para atirar.'
export const GUIA_DO_JATO = 'O jato segue a mira. Clique para soltar o fogo.'

/** O que a jogadora lê junto da faixa do canhão inimigo, antes da queda (`regras.js:823` do protótipo). */
export const VAI_CAIR_CORRA = 'Vai cair aqui. Corra!'

export const TIRO_DO_MESTRE = 'Seu tiro'
/** PENDÊNCIA (morteiro inimigo, na fila do PEDIDOS): os dois rótulos abaixo ainda não têm quem chame; ficam para a carta dele. */
export const TIRO_INIMIGO = 'Tiro do canhão inimigo'
export const tiroDe = (nome: string) => `Tiro de ${nome}`
export const VALE = ': vale?'
export const APLICAR = 'Aplicar'
export const NAO_VALE = 'Não vale'
export const DESFAZER_O_TIRO = 'Desfazer o tiro'
export const NAO_PEGOU_NINGUEM = 'Não pegou ninguém.'
export const SEM_BARRA = 'sem barra de vida'
export const NAO_VALEU = 'Não valeu.'
export const APLICADO = 'Aplicado.'
export const FECHAR = 'Fechar'

export function resumoDoCanhao(ligado: boolean, nome: string, alcance: number): string {
  return ligado ? `${nome} · ${alcance} casas` : 'Desligado'
}

export function casas(n: number): string {
  const v = Math.round(n * 10) / 10
  return `${String(v).replace('.', ',')} ${v === 1 ? 'casa' : 'casas'}`
}
