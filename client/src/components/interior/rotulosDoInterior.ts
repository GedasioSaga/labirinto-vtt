/**
 * Os TEXTOS DOS INTERIORES PRONTOS (Cidade viva, parte 4, I3): a ficha Interior da sala, a escolha do modelo e o aviso
 * dos citados. Arquivo próprio, fora do `labels.ts`.
 */
import { ROTULO_MOBILIA } from '../../lib/mobilia'
import type { FaltaDoArranjo } from '../../regras/interior/arranjo'
import type { Citacao, CitadoQueFicou } from '../../regras/interior/citados'
import type { ModeloDeInterior } from '../../regras/interior/modelos'
import type { ModoDoInterior } from '../../regras/interior/aplicar'
import type { RecusaDoInterior } from '../../regras/interior/aplicar'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { NOME_DA_HORA } from '../vida/rotulosDaVida'

export const TITULO = 'Interior'
export const MOBILIAR = 'Mobiliar'
export const OUTRO = 'Outro'
export const FECHAR = 'Fechar'
export const DESFAZER = 'Desfazer'
export const ROTULO_DA_EPOCA = 'Época'
export const ROTULO_DO_PADRAO = 'Padrão'
export const ROTULO_DOS_MODELOS = 'Modelos'
export const ROTULO_DO_MODO = 'A sala já tem móveis'
export const DICA_FECHADA = 'Escolha um modelo e a sala se enche de móveis. Outro sorteia outro arranjo; Ctrl+Z volta à sala de antes.'
export const DICA_ABERTA = 'Clique num modelo. Os móveis são objetos normais: depois, mova, gire ou apague um a um.'
export const MOBILIAR_A_CASA = 'Mobiliar a casa'
export const DICA_DA_CASA = 'Um modelo por cômodo, todos num passo só do Ctrl+Z.'
export const MOBILIAR_OS_PISOS = 'Mobiliar todos os pisos'
export const DICA_DOS_PISOS = 'Esta sala e as salas dos outros pisos que ficam sobre ela, num passo só do Ctrl+Z.'

export const NOME_DA_EPOCA: Readonly<Record<Epoca, string>> = { medieval: 'Medieval', moderno: 'Moderno' }
export const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
export const NOME_DO_PADRAO: Readonly<Record<PadraoDaZona, string>> = { rico: 'Rico', medio: 'Médio', pobre: 'Pobre' }
export const PADROES: readonly PadraoDaZona[] = ['rico', 'medio', 'pobre']
export const NOME_DO_MODO: Readonly<Record<ModoDoInterior, string>> = { trocar: 'Trocar os móveis', somar: 'Somar aos que estão' }
export const MODOS: readonly ModoDoInterior[] = ['trocar', 'somar']

export const TEXTO_DA_RECUSA: Readonly<Record<RecusaDoInterior, string>> = {
  'sem-sala': 'Esta sala não existe mais.',
  'sem-modelo': 'Este modelo não existe.',
  'sem-casa': 'A sala não tem uma casa inteira livre para mobiliar.',
}

/** O nome do móvel, como o painel Objeto o mostra. */
export function nomeDoMovel(tipo: CitadoQueFicou['tipo']): string {
  return tipo === null ? 'Objeto' : ROTULO_MOBILIA[tipo]
}

/** Quem cita, do jeito do aviso: "no dia de Bruna (Dia)", "no desafio Cofre". */
export function textoDaCitacao(c: Citacao): string {
  switch (c.tipo) {
    case 'dia':
      return `no dia de ${c.ficha} (${NOME_DA_HORA[c.periodo]})`
    case 'desafio':
      return `no desafio ${c.desafio}`
    case 'estatua':
      return c.papel === 'estatua' ? `estátua do puzzle ${c.desafio}` : `marca do puzzle ${c.desafio}`
    case 'jogoDeMesa':
      return `na partida de ${c.jogo} aberta`
    case 'assento':
      return `com ${c.quem} sentado`
  }
}

/** "Ficou 1" ou "Ficaram 3", a cabeça do aviso. */
export function cabecaDoAviso(quantos: number): string {
  return quantos === 1 ? 'Ficou 1 móvel que outra coisa usa:' : `Ficaram ${quantos} móveis que outra coisa usa:`
}

/** Uma linha do aviso: "Cadeira, no dia de Bruna (Dia); no desafio Cofre". */
export function linhaDoCitado(citado: CitadoQueFicou): string {
  return `${nomeDoMovel(citado.tipo)}, ${citado.citacoes.map(textoDaCitacao).join('; ')}`
}

/** O que faltou, pelo nome do primeiro candidato da peça: "Faltou: Guarda-roupa (não coube)". */
export function textoDoQueFaltou(modelo: ModeloDeInterior, faltou: readonly FaltaDoArranjo[]): string | null {
  if (faltou.length === 0) return null
  const nomes = faltou.map((f) => {
    const tipo = modelo.pecas.find((p) => p.id === f.peca)?.candidatos[0]?.tipo
    const nome = tipo === undefined ? f.peca : ROTULO_MOBILIA[tipo]
    return `${nome} (${f.motivo === 'nao-coube' ? 'não coube' : 'sem peça nesta época'})`
  })
  return `Faltou: ${nomes.join(', ')}.`
}
