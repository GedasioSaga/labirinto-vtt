/**
 * O que ficou fora do mapa, em CONJUNTOS: as peças do mesmo piso que se tocam, com o que as paredes cercam, viram uma
 * linha só. A casa feita de paredes soltas com os móveis dentro é "uma coisa" para o mestre; em linhas soltas seriam
 * duzentas, e trazer uma parede de cada vez desmancharia a casa.
 */
import type { Bounds } from '../../pixi/world'
import type { MapData, Prop } from '../../types/map'
import { ROTULO_MOBILIA } from '../doMobilia/catalogo'
import { chaveDoItem } from '../gruposSalvos'
import { pinSummary } from '../pins'
import type { SelectionItem } from '../selectionModel'
import { juntarCaixas } from './caixas'
import type { PecaDeFora } from './fora'
import { contaDasPecas, nomeDoTipo } from './textos'

export interface ConjuntoDeFora {
  /** Estável enquanto o conjunto tiver as mesmas peças: vira a `key` da linha. */
  readonly chave: string
  readonly itens: readonly SelectionItem[]
  readonly caixa: Bounds
  readonly piso: number
  /** "Cozinha", "Lírio", "Cama" ou, sem nome nenhum, "12 móveis". */
  readonly nome: string
  /** O resto: "1 ficha, 12 móveis (Lírio)". Vazio quando o nome já diz tudo. */
  readonly detalhe: string
}

/** Quantos nomes de ficha e pino o detalhe cita: mais que isso a linha não se lê de relance. */
const NOMES_NO_DETALHE = 3
/** Quantas letras de um nome: a descrição de um pino pode ser um parágrafo. */
const LETRAS_DO_NOME = 40
/** Folga para "encostado", em px: a parede e a mesa colada nela. */
const FOLGA = 1

const umaLinha = (texto: string): string => {
  const limpo = texto.replace(/\s+/g, ' ').trim()
  return limpo.length <= LETRAS_DO_NOME ? limpo : `${limpo.slice(0, LETRAS_DO_NOME - 1).trimEnd()}…`
}

/** O rótulo que o mestre deu ou, sem ele, o nome do catálogo ("Cama"). A imagem solta não tem nenhum. */
const nomeDoMovel = ({ playerLabel = '', mobilia }: Prop): string => {
  if (playerLabel.trim() !== '') return playerLabel
  return mobilia === undefined ? '' : ROTULO_MOBILIA[mobilia]
}

/** O nome de cada sala, ficha, pino e móvel que ficou fora, numa passada por lista. */
function nomesDasPecas(map: MapData, pecas: readonly PecaDeFora[]): ReadonlyMap<string, string> {
  const fora = new Set(pecas.map((peca) => chaveDoItem(peca.item)))
  const nomes = new Map<string, string>()
  const guardar = (chave: string, nome: () => string): void => {
    if (!fora.has(chave)) return
    const limpo = umaLinha(nome())
    if (limpo !== '') nomes.set(chave, limpo)
  }
  for (const sala of map.regions) guardar(`region:${sala.id}`, () => sala.name)
  for (const ficha of map.tokens) guardar(`token:${ficha.id}`, () => ficha.name)
  for (const pino of map.pins) guardar(`pin:${pino.id}`, () => pinSummary(pino))
  for (const movel of map.props) guardar(`prop:${movel.id}`, () => nomeDoMovel(movel))
  return nomes
}

/** As peças em grupos que se tocam (varredura da esquerda para a direita, em vez de comparar todas com todas). */
function gruposQueSeTocam(pecas: readonly PecaDeFora[]): PecaDeFora[][] {
  const emOrdem = pecas.map((peca, lugar) => ({ peca, lugar })).sort((a, b) => a.peca.caixa.minX - b.peca.caixa.minX)
  const dono = pecas.map((_, lugar) => lugar)
  const raiz = (lugar: number): number => {
    let i = lugar
    while (dono[i] !== i) {
      dono[i] = dono[dono[i]]
      i = dono[i]
    }
    return i
  }
  let abertas: typeof emOrdem = []
  for (const atual of emOrdem) {
    const { caixa, piso } = atual.peca
    abertas = abertas.filter(({ peca }) => peca.caixa.maxX + FOLGA >= caixa.minX)
    for (const { peca, lugar } of abertas) {
      if (peca.piso === piso && peca.caixa.minY <= caixa.maxY + FOLGA && peca.caixa.maxY + FOLGA >= caixa.minY) dono[raiz(atual.lugar)] = raiz(lugar)
    }
    abertas.push(atual)
  }
  const grupos = new Map<number, PecaDeFora[]>()
  pecas.forEach((peca, lugar) => {
    const chave = raiz(lugar)
    const grupo = grupos.get(chave)
    if (grupo === undefined) grupos.set(chave, [peca])
    else grupo.push(peca)
  })
  return [...grupos.values()]
}

interface Grupo {
  readonly pecas: readonly PecaDeFora[]
  readonly caixa: Bounds
}

const contem = (fora: Bounds, dentro: Bounds): boolean =>
  fora.minX <= dentro.minX && fora.minY <= dentro.minY && fora.maxX >= dentro.maxX && fora.maxY >= dentro.maxY

/**
 * A cama no meio do quarto não encosta em parede nenhuma: o grupo que cai inteiro na caixa de um grupo COM PAREDE é da
 * casa. Só com parede: a caixa de um rio ou de uma cerca comprida engoliria o que está longe dela.
 */
function comOQueAsParedesCercam(grupos: readonly PecaDeFora[][]): readonly Grupo[] {
  const medidos = grupos.map((pecas): Grupo => ({ pecas, caixa: pecas.map((peca) => peca.caixa).reduce(juntarCaixas) }))
  const casas = medidos.filter(({ pecas }) => pecas.some((peca) => peca.item.kind === 'wall'))
  if (casas.length === 0) return medidos
  const donaDe = (grupo: Grupo): Grupo | undefined => casas.find((casa) => casa !== grupo && casa.pecas[0].piso === grupo.pecas[0].piso && contem(casa.caixa, grupo.caixa))
  const daCasa = new Map<Grupo, PecaDeFora[]>()
  for (const grupo of medidos) {
    // O cômodo dentro da casa dentro do muro: sobe até a de fora. Duas caixas iguais não ficam se procurando.
    let casa = grupo
    for (let acima = donaDe(casa); acima !== undefined && !contem(casa.caixa, acima.caixa); acima = donaDe(casa)) casa = acima
    const juntas = daCasa.get(casa)
    if (juntas === undefined) daCasa.set(casa, [...grupo.pecas])
    else for (const peca of grupo.pecas) juntas.push(peca)
  }
  return [...daCasa].map(([{ caixa }, pecas]) => ({ pecas, caixa }))
}

/** A peça que dá nome ao conjunto: a sala, senão a ficha, senão o pino, senão o móvel sozinho. */
function quemDaNome(itens: readonly SelectionItem[], nomes: ReadonlyMap<string, string>): SelectionItem | undefined {
  const comNome = (tipo: SelectionItem['kind']) => itens.find((item) => item.kind === tipo && nomes.has(chaveDoItem(item)))
  return comNome('region') ?? comNome('token') ?? comNome('pin') ?? (itens.length === 1 ? comNome('prop') : undefined)
}

function descrever(itens: readonly SelectionItem[], nomes: ReadonlyMap<string, string>): Pick<ConjuntoDeFora, 'nome' | 'detalhe'> {
  const dono = quemDaNome(itens, nomes)
  const nome = dono === undefined ? undefined : nomes.get(chaveDoItem(dono))
  if (dono === undefined || nome === undefined) return { nome: contaDasPecas(itens.map((item) => item.kind)), detalhe: '' }
  const resto = itens.filter((item) => item !== dono)
  if (resto.length === 0) return { nome, detalhe: nomeDoTipo(dono.kind) }
  const citados = resto.flatMap((item) => (item.kind === 'token' || item.kind === 'pin' ? (nomes.get(chaveDoItem(item)) ?? []) : []))
  const quem = citados.length === 0 ? '' : ` (${citados.slice(0, NOMES_NO_DETALHE).join(', ')}${citados.length > NOMES_NO_DETALHE ? '…' : ''})`
  return { nome, detalhe: `e mais ${contaDasPecas(resto.map((item) => item.kind))}${quem}` }
}

/** As peças em linhas para a lista, na ordem de leitura do mapa: por piso, de cima para baixo e da esquerda para a direita. */
export function conjuntosDeFora(map: MapData, pecas: readonly PecaDeFora[]): readonly ConjuntoDeFora[] {
  if (pecas.length === 0) return []
  const nomes = nomesDasPecas(map, pecas)
  return comOQueAsParedesCercam(gruposQueSeTocam(pecas))
    .map(({ pecas: doGrupo, caixa }): ConjuntoDeFora => {
      const itens = doGrupo.map((peca) => peca.item)
      const [{ item, piso }] = doGrupo
      return { chave: `${piso}:${chaveDoItem(item)}`, itens, caixa, piso, ...descrever(itens, nomes) }
    })
    .sort((a, b) => a.piso - b.piso || a.caixa.minY - b.caixa.minY || a.caixa.minX - b.caixa.minX)
}
