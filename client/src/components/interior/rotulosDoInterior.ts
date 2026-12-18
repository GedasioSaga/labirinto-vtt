/**
 * Os TEXTOS DOS INTERIORES PRONTOS (Cidade viva, parte 4, I3): a ficha Interior da sala, a escolha do modelo e o aviso
 * dos citados. Arquivo próprio, fora do `labels.ts`.
 */
import { ROTULO_MOBILIA } from '../../lib/mobilia'
import type { FaltaDoArranjo, QuantidadeDoInterior } from '../../regras/interior/arranjo'
import type { Citacao, CitadoQueFicou } from '../../regras/interior/citados'
import type { ModeloDeInterior } from '../../regras/interior/modelos'
import { varianteDoModelo } from '../../regras/interior/variantes'
import type { ModoDoInterior } from '../../regras/interior/aplicar'
import type { RecusaDoInterior } from '../../regras/interior/aplicar'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { NOME_DA_HORA } from '../vida/rotulosDaVida'
import { AJUSTES_PADRAO, type AjustesDoArranjo } from './escolhaLembrada'

export const TITULO = 'Interior'
// "Mobiliar" e "Outro" são o nome exato que a jornada (`e2e/interior-jornada.spec.ts`) clica: não mude sem ela.
export const MOBILIAR = 'Mobiliar'
export const OUTRO = 'Outro'
export const FECHAR = 'Fechar'
export const DESFAZER = 'Desfazer'
export const ROTULO_DA_EPOCA = 'Época'
export const ROTULO_DO_PADRAO = 'Padrão'
export const ROTULO_DOS_MODELOS = 'Modelos'
export const ROTULO_DO_MODO = 'A sala já tem móveis'
export const DICA_DO_MODO = 'Trocar tira só os móveis soltos. O que outra coisa usa (o dia de um NPC, um desafio, uma partida) fica no lugar.'
export const DICA_FECHADA = 'Escolha um modelo pronto (Quarto, Taverna, Templo...) e a sala se enche de móveis. Dá para ir trocando até gostar.'
export const DICA_ABERTA = 'Clique num modelo para encher a sala. A miniatura mostra como fica.'
export const DICA_DEPOIS = 'Os móveis são objetos normais: mova, gire ou apague um a um.'
export const DICA_DAS_ACOES = 'Outro: um arranjo diferente do mesmo modelo a cada clique. Desfazer: a sala volta a como estava. Fechar: os móveis ficam.'
export const SUGERIDO = 'Sugerido para esta sala'
export const LEGENDA_DO_SUGERIDO = 'sugerido'
export const MOBILIAR_A_CASA = 'Mobiliar a casa'
export const MOBILIAR_OS_PISOS = 'Mobiliar todos os pisos'
export const DICA_DOS_PISOS = 'Esta sala e as que ficam em cima ou embaixo dela, nos outros pisos. Um Ctrl+Z desfaz tudo.'
export const COMODO_SEM_NOME = 'Cômodo sem nome'

export const AJUSTES = 'Ajustes do arranjo'
export const AJUSTES_DE_FABRICA = 'padrão'
export const NAO_CABE = 'não cabe'
export const FAIXA_LIVRE = 'Deixar as portas livres'
export const DICA_DA_FAIXA = 'Nenhum móvel na frente das portas nem no caminho entre elas.'
export const LARGURA_DA_FAIXA = 'Livre na frente da porta'
export const ROTULO_DA_QUANTIDADE = 'Quantidade de móveis'
export const ENFEITES = 'Enfeites'
export const DICA_DOS_ENFEITES = 'Tapete, quadro e vaso.'
export const TETO = 'Máximo de peças'
// "Normal" e não "Média": o Padrão logo acima já tem "Médio" (a regra chama de `media`).
export const NOME_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, string>> = { pouca: 'Pouca', media: 'Normal', cheia: 'Cheia' }
export const QUANTIDADES: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']

export const casas = (n: number): string => (n === 1 ? '1 casa' : `${n} casas`)
export const pecas = (n: number): string => (n === 1 ? '1 peça' : `${n} peças`)

/** A sala no topo da escolha: "Sala de 6 × 5 casas." */
export function tamanhoDaSala(colunas: number, linhas: number): string {
  return `Sala de ${colunas} × ${linhas} casas.`
}

/** A seção de ajustes fechada diz só o que difere da fábrica: "Cheia, sem enfeites". */
export function resumoDosAjustes(a: AjustesDoArranjo): string {
  const partes: string[] = []
  if (a.quantidade !== AJUSTES_PADRAO.quantidade) partes.push(NOME_DA_QUANTIDADE[a.quantidade])
  if (a.enfeites !== AJUSTES_PADRAO.enfeites) partes.push(a.enfeites ? 'com enfeites' : 'sem enfeites')
  if (!a.faixaLigada) partes.push('portas sem faixa livre')
  else if (a.faixaCasas !== AJUSTES_PADRAO.faixaCasas) partes.push(`porta livre ${casas(a.faixaCasas)}`)
  if (a.teto !== AJUSTES_PADRAO.teto) partes.push(`até ${pecas(a.teto)}`)
  return partes.join(', ')
}

/** "Mobiliar a casa": quantos cômodos e o que o botão faz. */
export function dicaDaCasa(comodos: number): string {
  return `Esta sala tem divisões: ${comodos} cômodos ao todo. Escolha o modelo de cada um e mobilie todos de uma vez. Um Ctrl+Z desfaz tudo.`
}

export const botaoDosVarios = (comodos: number): string => `Mobiliar os ${comodos} cômodos`
export const feitoDosVarios = (comodos: number): string => `Pronto: ${comodos} cômodos mobiliados.`

/** A linha do que está posto: "Quarto posto." ou, com a variante, "Quarto: Estalagem com lareira." */
export function textoDoPosto(modelo: string, variante: string | null): string {
  return variante === null ? `${modelo} posto.` : `${modelo}: ${variante}.`
}

/** O clique que não pôs nada (a sala é pequena demais para o modelo). */
export const nadaCoube = (modelo: string): string => `${modelo}: nenhum móvel coube nesta sala.`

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

/**
 * O que faltou, pelo nome do móvel: "Faltou: Guarda-roupa (não coube)". O tipo vem da falta (o sorteado, ou o primeiro
 * candidato); sem ele, o primeiro candidato da peça na variante usada (`variante`, o id), porque as peças de uma
 * variante não estão em `modelo.pecas` e o nome sairia cru ("banquinhos").
 */
export function textoDoQueFaltou(modelo: ModeloDeInterior, faltou: readonly FaltaDoArranjo[], variante?: string): string | null {
  if (faltou.length === 0) return null
  const pecas = varianteDoModelo(modelo, variante).pecas
  const nomes = faltou.map((f) => {
    const tipo = f.tipo ?? pecas.find((p) => p.id === f.peca)?.candidatos[0]?.tipo
    const nome = tipo === undefined ? f.peca : ROTULO_MOBILIA[tipo]
    return `${nome} (${f.motivo === 'nao-coube' ? 'não coube' : 'sem peça nesta época'})`
  })
  return `Faltou: ${nomes.join(', ')}.`
}
