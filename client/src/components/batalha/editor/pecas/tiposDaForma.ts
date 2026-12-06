import type { MecanicaV1 } from '../../../../lib/batalha/mecanica/modelo'
import type { RequisitosGuardados } from '../../../../lib/personagem'
import { trocarUso } from '../../../../lib/batalha/mecanica/modelos'
import { frasesDosRequisitos } from '../../../../lib/batalha/requisitos/frases'
import { lerRequisitos } from '../../../../lib/batalha/requisitos/ler'
import { NOME_CURTO_MAX, type LigaSozinha, type PecaTransformacao } from '../../../../lib/batalha/mecanica/pecas'
import { fraseDaPeca, type FichaDaPrevia } from '../../../../lib/batalha/mecanica/resumo'
import { mecanicaNaCategoria } from '../acaoNaTela'
import { pedeAForma, tecnicasDaFicha, trancaAForma } from './ligacoes'
import { CARGAS_DA_CARREGADA, paraLigarDe, requisitosComParaLigar } from './paraLigarDaForma'
import type { ArredoresDaPeca } from './registro'

/**
 * T2 (docs/design/transformacoes/PLANO.md): o editor da forma em 3 eixos. Os 8 tipos do protótipo são PONTOS DE PARTIDA:
 * o clique preenche os campos que a peça já tem (decisão do Claude: os do jeito de ligar, de acabar e de quem controla; os
 * atributos, o dano recebido e o resto ficam como o dono deixou). Nenhum tipo é guardado: o que vale são os campos.
 */

/** Os 8 tipos de forma do protótipo (`TIPOS` de prototipo.html). */
export type TipoDaForma = 'overload' | 'manter' | 'gatilho' | 'grupo' | 'niveis' | 'carregada' | 'despertar' | 'descontrole'

/** A forma como o editor a vê: a peça e a mecânica que a leva (a peça já no lugar dela, dentro da mecânica). */
export interface FormaNoEditor {
  peca: PecaTransformacao
  mecanica: MecanicaV1
  /**
   * M3b (pendência 20): os requisitos do cartão da forma (o "Para ligar"), quando o editor tem o cartão em volta. A Carregada
   * mora aqui (o A5 que gasta); sem eles (o catálogo, a prévia), o tipo mexe só na peça.
   */
  requisitos?: RequisitosGuardados
}

export interface TipoNaTela {
  tipo: TipoDaForma
  nome: string
  /** A frase curta do tipo, embaixo dos botões. */
  faz: string
  /** Por que o tipo ainda não preenche nada (o botão fica apagado, com o motivo na tela); ausente = funciona. */
  motivo?: string
}

export const TIPOS_DA_FORMA: readonly TipoNaTela[] = [
  { tipo: 'overload', nome: 'Overload', faz: 'Um estouro de poder, 1 vez por batalha: ligar não erra, ninguém desvia, e no fim vem a Fadiga.' },
  { tipo: 'manter', nome: 'Ligar e manter', faz: 'Liga quando quiser e fica até desligar (ou alguns turnos). O custo fica nas linhas Ação e Custo.' },
  { tipo: 'gatilho', nome: 'Por gatilho', faz: 'Liga sozinha quando algo acontece, sem gastar ação. De partida: ao ser atingido, antes do dano.' },
  { tipo: 'grupo', nome: 'Troca no grupo', faz: 'Formas do mesmo grupo trocam uma pela outra: ligar a fera desliga a híbrida.' },
  { tipo: 'niveis', nome: 'Em níveis', faz: 'Cada nível é uma forma do grupo. Sem recurso para manter a vez, desce um nível e paga o custo do de baixo.' },
  {
    tipo: 'carregada',
    nome: 'Carregada',
    faz: 'Concentra antes de ligar: cada Concentrar guarda 1 carga, e a forma pede algumas e as gasta ao ligar.',
  },
  { tipo: 'despertar', nome: 'Despertar', faz: 'Liga sozinha uma vez, num momento extremo (vida abaixo de 30%), e fica até o fim da batalha, sem desligar.' },
  { tipo: 'descontrole', nome: 'Descontrole', faz: 'Muito forte, mas quem decide as ações é o robô: ataca o mais perto, aliado ou não.' },
]

/** M3 (D6): o de partida do "liga sozinha" (o Despertar da mesa: vida abaixo de 30%, 1 vez por batalha). */
export const LIGA_SOZINHA_DE_PARTIDA: LigaSozinha = { quando: 'vidaAbaixo', n: 30, vezes: 'umaPorBatalha', pergunta: false }
/** T2: o gatilho do tipo "Por gatilho" (a Pele de Pedra do protótipo); o "ao ser atingido" dispara sempre e sem pergunta. */
const GATILHO_DE_PARTIDA: LigaSozinha = { quando: 'aoSerAtingido', n: 30, vezes: 'sempre', pergunta: false }
/** Os turnos que o tipo põe quando a forma estava "até desligar" (o Pistoleiro: 5; a Pele de Pedra e a Fúria: 3). */
const TURNOS_DA_OVERLOAD = 5
const TURNOS_DE_PARTIDA = 3
/** O grupo quando a forma ainda não tem nome. */
const GRUPO_SEM_NOME = 'Níveis'

/** O jeito de ligar (a 1ª linha de "Condições para ativar"). */
export type JeitoDaForma = 'quando' | 'overload' | 'gatilho'

export function jeitoDaForma({ peca, mecanica }: FormaNoEditor): JeitoDaForma {
  if (mecanica.limite.overload === true) return 'overload'
  return peca.ligaSozinha === undefined ? 'quando' : 'gatilho'
}

/**
 * A Overload liga e desliga pelo MESMO caminho da linha Ação (`mecanicaNaHabilidade` de LinhaDaAcao.tsx): a forma
 * Overload é "ativa" com a Overload no limite; a "Ligar e manter" é o uso `manter`. Um lugar só: o limite da mecânica.
 */
function comOverload(mecanica: MecanicaV1, liga: boolean): MecanicaV1 {
  if ((mecanica.limite.overload === true) === liga) return mecanica
  if (!liga) return trocarUso(mecanica, 'manter')
  const naVez = mecanica.uso === 'manter' || mecanica.uso === 'passiva' ? trocarUso(mecanica, 'ativa') : mecanica
  return mecanicaNaCategoria(naVez, 'overload', mecanica.teste)
}

/** A mecânica com a peça nova no lugar da de antes (a mesma posição). */
function comAPeca(mecanica: MecanicaV1, antes: PecaTransformacao, depois: PecaTransformacao): MecanicaV1 {
  return { ...mecanica, pecas: (mecanica.pecas ?? []).map((peca) => (peca === antes ? depois : peca)) }
}

/** A forma com a peça e a Overload trocadas, numa mecânica só (o editor grava de uma vez). */
function forma(atual: FormaNoEditor, peca: PecaTransformacao, overload: boolean): FormaNoEditor {
  return { peca, mecanica: comAPeca(comOverload(atual.mecanica, overload), atual.peca, peca) }
}

/** O Jeito escolhido: "Sozinha, por gatilho" põe o gatilho de partida (ou mantém o que havia). */
export function formaNoJeito(jeito: JeitoDaForma, atual: FormaNoEditor): FormaNoEditor {
  const { ligaSozinha, ...semGatilho } = atual.peca
  if (jeito === 'gatilho') return forma(atual, { ...atual.peca, ligaSozinha: ligaSozinha ?? LIGA_SOZINHA_DE_PARTIDA }, false)
  return forma(atual, semGatilho, jeito === 'overload')
}

/** A peça sem os campos que definem o tipo (o gatilho, a trava, quem controla, o "desce e cobra"): o tipo novo os repõe. */
function semOTipo(peca: PecaTransformacao): PecaTransformacao {
  const { ligaSozinha: _gatilho, travada: _travada, controle: _controle, atacaAliados: _aliados, semRecurso: _semRecurso, ...sem } = peca
  return sem
}

function turnosOu(peca: PecaTransformacao, turnos: number): number {
  return peca.dura > 0 ? peca.dura : turnos
}

function grupoOu(peca: PecaTransformacao, nome: string): string {
  const grupo = peca.grupo.trim() || nome.trim() || GRUPO_SEM_NOME
  return grupo.slice(0, NOME_CURTO_MAX)
}

/**
 * M3b (pendência 20): a Concentração que gasta é o campo que define a Carregada. Ela entra pelo tipo Carregada (mantém o N que
 * já havia) e sai quando outro tipo é escolhido; os outros jeitos de ligar ("Nível anterior", "Vida abaixo de") ficam.
 */
function comAConcentracao(atual: FormaNoEditor, forma: FormaNoEditor, liga: boolean): FormaNoEditor {
  const agora = paraLigarDe(atual.requisitos)
  if (liga) {
    const n = agora.tipo === 'concentracao' ? agora.n : CARGAS_DA_CARREGADA
    return { ...forma, requisitos: requisitosComParaLigar(atual.requisitos, { tipo: 'concentracao', n }) }
  }
  if (agora.tipo !== 'concentracao') return forma
  return { ...forma, requisitos: requisitosComParaLigar(atual.requisitos, { tipo: 'nada' }) }
}

/** O tipo clicado preenche a forma (`nome` = o nome da forma, para o grupo novo). */
export function formaDoTipo(tipo: TipoDaForma, atual: FormaNoEditor, nome: string): FormaNoEditor {
  const preenchida = camposDoTipo(tipo, atual, nome)
  const comRequisitos = atual.requisitos === undefined ? preenchida : { ...preenchida, requisitos: atual.requisitos }
  return comAConcentracao(atual, comRequisitos, tipo === 'carregada')
}

function camposDoTipo(tipo: TipoDaForma, atual: FormaNoEditor, nome: string): FormaNoEditor {
  const base = semOTipo(atual.peca)
  switch (tipo) {
    case 'overload':
      return forma(atual, { ...base, dura: turnosOu(atual.peca, TURNOS_DA_OVERLOAD), naoErra: true, fadiga: true }, true)
    case 'manter':
      return forma(atual, { ...base, grupo: '', dura: 0 }, false)
    case 'gatilho':
      return forma(atual, { ...base, ligaSozinha: atual.peca.ligaSozinha ?? GATILHO_DE_PARTIDA, dura: turnosOu(atual.peca, TURNOS_DE_PARTIDA) }, false)
    case 'grupo':
      return forma(atual, { ...base, grupo: grupoOu(atual.peca, nome), dura: 0 }, false)
    case 'niveis':
      return forma(atual, { ...base, grupo: grupoOu(atual.peca, nome), semRecurso: 'desceECobra', dura: 0 }, false)
    case 'carregada':
      // Decisão do Claude (M3b): a Carregada muda só o jeito de ligar (quando eu quiser + Concentração); a duração fica.
      return forma(atual, base, false)
    case 'despertar':
      return forma(atual, { ...base, ligaSozinha: LIGA_SOZINHA_DE_PARTIDA, dura: 0, travada: true }, false)
    case 'descontrole':
      return forma(atual, { ...base, controle: 'robo', atacaAliados: true, dura: turnosOu(atual.peca, TURNOS_DE_PARTIDA) }, false)
  }
}

/** O tipo que os campos de agora formam (o botão aceso). A Carregada acende pelo "Para ligar: Concentração N" que gasta. */
export function tipoDaFormaAgora({ peca, mecanica, requisitos }: FormaNoEditor): TipoDaForma {
  if (peca.controle !== undefined) return 'descontrole'
  if (peca.ligaSozinha !== undefined) return peca.dura === 0 && peca.travada === true ? 'despertar' : 'gatilho'
  if (mecanica.limite.overload === true) return 'overload'
  if (paraLigarDe(requisitos).tipo === 'concentracao') return 'carregada'
  if (peca.grupo.trim() === '') return 'manter'
  return peca.semRecurso === 'desceECobra' ? 'niveis' : 'grupo'
}

function listaComE(nomes: readonly string[]): string {
  return nomes.length < 2 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1) ?? ''}`
}

/**
 * A frase do topo do editor ("O que o app vai fazer"): a da peça, a mesma do quadro MECÂNICA (`fraseDaPeca`), mais o que a
 * forma libera e tranca na ficha (as ligações moram nos Requisitos das técnicas; sem a ficha em volta, só a da peça).
 */
export function fraseDaForma(peca: PecaTransformacao, mecanica: MecanicaV1, arredores?: ArredoresDaPeca, ficha?: FichaDaPrevia): string[] {
  const frases = [fraseDaPeca(peca, mecanica, ficha)]
  if (arredores === undefined) return frases
  const esta = arredores.cartao
  const tecnicas = tecnicasDaFicha(arredores.personagem, esta.id)
  const libera = tecnicas.filter((cartao) => pedeAForma(cartao, esta)).map((cartao) => cartao.nome.trim())
  const tranca = tecnicas.filter((cartao) => !pedeAForma(cartao, esta) && trancaAForma(cartao, esta)).map((cartao) => cartao.nome.trim())
  if (libera.length > 0) frases.push(`Libera ${listaComE(libera)} (só enquanto durar).`)
  if (tranca.length > 0) frases.push(`Enquanto dura, fica sem ${listaComE(tranca)}.`)
  // Rodada 2 (pendência 26): o "Para ligar" do cartão (a Concentração da Carregada, a vida abaixo de N%, o nível anterior).
  const paraLigar = fraseDoParaLigar(arredores.requisitosDoCartao)
  if (paraLigar !== null) frases.push(paraLigar)
  return frases
}

/** "Para ligar: concentração 2 ou mais, gasta 2." — a seção "Para ligar" dos requisitos numa frase só; `null` = nada pedido. */
function fraseDoParaLigar(requisitos: RequisitosGuardados | undefined): string | null {
  if (requisitos === undefined) return null
  const { bloco } = lerRequisitos(requisitos)
  if (bloco === null) return null
  const linhas = frasesDosRequisitos(bloco, true, true).flatMap((secao) => (secao.titulo === 'Para ligar' || secao.titulo === 'Forma' ? secao.linhas : []))
  return linhas.length === 0 ? null : `Para ligar: ${linhas.join('; ')}.`
}
