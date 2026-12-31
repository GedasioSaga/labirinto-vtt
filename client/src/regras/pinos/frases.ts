/**
 * O QUE ACONTECE: cada pino tem frases "assim que tal coisa, faça tal e tal". Aqui mora a conta do mestre: o que a frase diz em português, o que
 * falta escolher nela e o que nasce de um bloco novo. Quem roda a lista é o motor da automação (`regras/automacao/`): não há um segundo.
 */
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData, Pin } from '../../types/map'
import type { FraseDoPino, QuandoDoPino } from '../../types/mapa/pinosDeIntencao'
import { fraseDoEfeito, juntarNaFrase, tempoNaFrase, type NomeNaFrase } from '../automacao/frases'
import { SONS_DO_PINO } from '../automacao/limites'
import { nomeDoAlvo, type NomesDeFora } from '../automacao/nomes'
import { nomeDoLugarEscondido } from '../automacao/lugarEscondido'

export type TipoDeQuando = QuandoDoPino['tipo']
/** Um bloco do botão "E também": o nome, o ícone e o efeito que nasce. */
export type Fazer = 'cartao' | 'foto' | 'texto' | 'som' | 'item' | 'porta' | 'area' | 'cena' | 'batalha' | 'diario' | 'aparecer' | 'aviso'

export const QUANDOS: Readonly<Record<TipoDeQuando, { nome: string; icone: string; novo: QuandoDoPino }>> = {
  clicar: { nome: 'alguém tocar nele', icone: 'mao', novo: { tipo: 'clicar' } },
  perto: { nome: 'alguém chegar perto', icone: 'pegadas', novo: { tipo: 'perto', casas: 3 } },
  entrar: { nome: 'alguém entrar na área', icone: 'porta', novo: { tipo: 'entrar', area: '' } },
  ver: { nome: 'alguém vir o pino', icone: 'olho', novo: { tipo: 'ver' } },
  depois: { nome: 'outro pino for usado', icone: 'passagem', novo: { tipo: 'depois', pino: '' } },
  minutos: { nome: 'passar um tempo', icone: 'relogio', novo: { tipo: 'minutos', minutos: 10 } },
  mestre: { nome: 'eu mandar', icone: 'bandeira', novo: { tipo: 'mestre' } },
}
export const IDS_DE_QUANDO: readonly TipoDeQuando[] = ['clicar', 'perto', 'entrar', 'ver', 'depois', 'minutos', 'mestre']

const base = { ligado: true, alvo: '' } as const
export const FAZERES: Readonly<Record<Fazer, { nome: string; icone: string; novo: EfeitoDaAutomacao }>> = {
  cartao: { nome: 'mostrar o cartão', icone: 'carta', novo: { ...base, tipo: 'mostrar', valor: 'cartao' } },
  foto: { nome: 'mostrar a foto na tela toda', icone: 'olho', novo: { ...base, tipo: 'mostrar', valor: 'foto' } },
  texto: { nome: 'contar o texto por partes', icone: 'pergaminho', novo: { ...base, tipo: 'mostrar', valor: 'partes' } },
  som: { nome: 'tocar um som', icone: 'sino', novo: { ...base, tipo: 'som', valor: 'sino' } },
  item: { nome: 'dar um item', icone: 'item', novo: { ...base, tipo: 'darItem', valor: '' } },
  porta: { nome: 'abrir uma porta', icone: 'porta', novo: { ...base, tipo: 'porta', valor: 'abrir' } },
  area: { nome: 'revelar uma área', icone: 'lua', novo: { ...base, tipo: 'revelar', valor: 'revelar' } },
  cena: { nome: 'levar para outra cena', icone: 'passagem', novo: { ...base, tipo: 'levar', valor: 'levar' } },
  batalha: { nome: 'começar uma batalha', icone: 'espadas', novo: { ...base, tipo: 'batalha', valor: 'comecar' } },
  diario: { nome: 'guardar no diário', icone: 'livro', novo: { ...base, tipo: 'guardar', valor: 'diario' } },
  aparecer: { nome: 'fazer este pino aparecer', icone: 'estrela', novo: { ...base, tipo: 'aparecer', valor: 'aparecer' } },
  aviso: { nome: 'avisar só a mim', icone: 'exclamacao', novo: { ...base, tipo: 'avisarMestre', valor: 'avisar' } },
}
export const IDS_DE_FAZER: readonly Fazer[] = ['cartao', 'foto', 'texto', 'som', 'item', 'porta', 'area', 'cena', 'batalha', 'diario', 'aparecer', 'aviso']

/** De que bloco é o efeito; `null` = um dos da alavanca (a luz, a comporta), que a frase diz com as palavras de lá. */
export function fazerDo(efeito: EfeitoDaAutomacao): Fazer | null {
  switch (efeito.tipo) {
    case 'mostrar':
      return efeito.valor === 'partes' ? 'texto' : efeito.valor
    case 'som':
      return 'som'
    case 'darItem':
      return 'item'
    case 'porta':
      return efeito.valor === 'abrir' ? 'porta' : null
    case 'revelar':
      return 'area'
    case 'levar':
      return 'cena'
    case 'batalha':
      return 'batalha'
    case 'guardar':
      return 'diario'
    case 'aparecer':
      return 'aparecer'
    case 'avisarMestre':
      return 'aviso'
    default:
      return null
  }
}

/** A lista de uma frase nova: o jogador sozinho, sem exigir distância e sem trava (quem confere é a sessão). */
export const listaDaFrase = (efeitos: EfeitoDaAutomacao[], soUmaVez = false): AutomacaoDoAcionavel => ({ quem: 'sozinho', soDePerto: false, deNovo: soUmaVez ? 'nada' : 'repete', travaS: 0, efeitos })
export const soUmaVez = (frase: FraseDoPino): boolean => frase.lista.deNovo === 'nada'

/** O id livre seguinte: a frase guarda o seu a vida toda, para o motor achar a lista certa. */
export function idDeFraseLivre(frases: readonly Pick<FraseDoPino, 'id'>[]): string {
  let n = frases.length + 1
  while (frases.some(({ id }) => id === `f${n}`)) n += 1
  return `f${n}`
}

/** O que a frase precisa saber do que está fora do pino. */
export interface NomesDaFrase extends NomesDeFora {
  /** Os nomes das coisas do Acervo, pelo id. */
  itens?: readonly { id: string; nome: string }[]
  sons?: readonly { id: string; nome: string }[]
}

const comArtigo = ({ artigo, nome }: NomeNaFrase): string => `${artigo} ${nome}`
const plural = (n: number, um: string): string => `${n} ${um}${n === 1 ? '' : 's'}`

function nomeDoOutroPino(pins: readonly Pin[], id: string): string {
  const pino = pins.find((p) => p.id === id)
  return pino === undefined ? 'outro pino' : `“${pino.nome?.trim() || 'pino sem nome'}”`
}

export function fraseDoQuando(quando: QuandoDoPino, map: MapData): string {
  switch (quando.tipo) {
    case 'clicar':
      return 'Quando alguém tocar no pino'
    case 'perto':
      return quando.casas === 0 ? 'Assim que alguém pisar nele' : `Assim que alguém chegar a ${plural(quando.casas, 'casa')}`
    case 'entrar': {
      const lugar = nomeDoLugarEscondido(map, quando.area)
      return `Assim que alguém entrar em ${lugar === null ? 'uma área' : comArtigo(lugar)}`
    }
    case 'ver':
      return 'Assim que alguém vir o pino'
    case 'depois':
      return `Depois que usarem ${nomeDoOutroPino(map.pins, quando.pino)}`
    case 'minutos':
      return `Depois de ${plural(quando.minutos, 'minuto')} de jogo`
    case 'mestre':
      return 'Quando eu mandar'
  }
}

/** Um bloco da frase: "tocar o sino", "dar “Bolsa de moedas”", "abrir a porta do salão". */
export function fraseDoFazer(efeito: EfeitoDaAutomacao, map: MapData, fora: NomesDaFrase = {}): string {
  const atraso = (efeito.atrasoS ?? 0) > 0 ? ` depois de ${tempoNaFrase(efeito.atrasoS ?? 0)}` : ''
  switch (efeito.tipo) {
    case 'som': {
      const daBiblioteca = efeito.daBiblioteca === true ? fora.sons?.find(({ id }) => id === efeito.valor)?.nome : undefined
      return `tocar ${daBiblioteca === undefined ? (SONS_DO_PINO[efeito.valor] ?? 'um som') : `“${daBiblioteca}”`}${atraso}`
    }
    case 'darItem': {
      const nome = (efeito.itemId === undefined ? undefined : fora.itens?.find(({ id }) => id === efeito.itemId)?.nome) ?? efeito.valor
      return `dar ${nome.trim() === '' ? 'um item' : `“${nome.trim()}”`}${atraso}`
    }
    case 'porta':
    case 'revelar': {
      const alvo = nomeDoAlvo(map, efeito, fora)
      const verbo = efeito.valor
      if (alvo !== null) return `${verbo} ${comArtigo(alvo)}${atraso}`
      return `${verbo} ${efeito.tipo === 'porta' ? 'uma porta' : 'uma área'}${atraso}`
    }
    default: {
      const fazer = fazerDo(efeito)
      return `${fazer === null ? fraseDoEfeito(efeito, nomeDoAlvo(map, efeito, fora)) : FAZERES[fazer].nome}${atraso}`
    }
  }
}

/** A frase inteira. Bloco desligado não entra. */
export function fraseDoPino(frase: FraseDoPino, map: MapData, fora: NomesDaFrase = {}): string {
  const faz = frase.lista.efeitos.filter(({ ligado }) => ligado).map((efeito) => fraseDoFazer(efeito, map, fora))
  const fim = `${frase.paraTodos === true ? ', para todos' : ''}${soUmaVez(frase) ? ', só uma vez' : ''}.`
  return `${fraseDoQuando(frase.quando, map)}, ${faz.length === 0 ? 'nada ainda' : juntarNaFrase(faz)}${fim}`
}

/** O que falta escolher para a frase valer. `null`: está inteira. */
export function oQueFalta(frase: FraseDoPino, pin: Pick<Pin, 'destino'>, map: MapData): string | null {
  const { quando } = frase
  if (quando.tipo === 'entrar' && nomeDoLugarEscondido(map, quando.area) === null) return 'Escolha a área.'
  if (quando.tipo === 'depois' && !map.pins.some(({ id }) => id === quando.pino)) return 'Escolha o outro pino.'
  for (const efeito of frase.lista.efeitos) {
    if (!efeito.ligado) continue
    if (efeito.tipo === 'porta' && nomeDoAlvo(map, efeito) === null) return map.walls.some(({ door }) => door !== null) ? 'Escolha a porta.' : 'Esta cena não tem porta.'
    if (efeito.tipo === 'revelar' && nomeDoAlvo(map, efeito) === null) return 'Escolha a área que se revela.'
    if (efeito.tipo === 'darItem' && efeito.valor.trim() === '' && efeito.itemId === undefined) return 'Escreva o nome do item.'
    if (efeito.tipo === 'levar' && pin.destino === undefined) return 'Escolha para onde leva.'
  }
  return null
}

/** As partes do texto: cada linha em branco separa uma da outra. */
export function partesDoTexto(texto: string): string[] {
  const partes: string[] = []
  let atual: string[] = []
  const fechar = (): void => {
    const parte = atual.join('\n').trim()
    if (parte !== '') partes.push(parte)
    atual = []
  }
  for (const linha of texto.split('\n')) {
    if (linha.trim() === '') fechar()
    else atual.push(linha)
  }
  fechar()
  return partes
}

/** O que gasta o pino: depois disto ele conta como usado. A frase "só uma vez" também gasta. */
const GASTAM: ReadonlySet<EfeitoDaAutomacao['tipo']> = new Set<EfeitoDaAutomacao['tipo']>(['darItem', 'porta', 'revelar', 'batalha'])
export const fraseGasta = (frase: FraseDoPino): boolean => soUmaVez(frase) || frase.lista.efeitos.some(({ tipo, ligado }) => ligado && GASTAM.has(tipo))
