export type Envio = { t: 'enviando' } | { t: 'falhou'; mensagem: string }

/** O que a linha do jogador diz: a pastilha mostra o estado, o texto ao lado diz o porquê. */
export type Situacao = 'sem-email' | 'repetido' | 'enviando' | 'falhou' | 'convidado' | 'guardado'

// Nenhum texto promete a entrada: até a W4, quem libera o e-mail no Access é o mestre, à mão.
export const TEXTO_DA_SITUACAO: Readonly<Record<Situacao, { marca: string; mais: string | null }>> = {
  'sem-email': { marca: 'Sem e-mail', mais: 'não entra no site' },
  repetido: { marca: 'E-mail repetido', mais: 'não entra até trocar' },
  enviando: { marca: 'Enviando ao Lobby…', mais: null },
  falhou: { marca: 'Não deu: tente de novo', mais: null },
  convidado: { marca: 'Convite feito', mais: 'aguardando o primeiro acesso' },
  guardado: { marca: 'E-mail guardado', mais: 'vai junto quando a pasta for publicada' },
}
