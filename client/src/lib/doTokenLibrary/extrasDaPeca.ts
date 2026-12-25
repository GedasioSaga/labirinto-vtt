import type { CarriedItem, FormaDaLuz, Light, Periodo, RitmoDaLuz, Token } from '../../types/map'
import { nomeDaFonte, readIdDoVerbete } from '../fonteNoPreludio'
import { readCarriedItems } from '../items'
import { comFormaOuNada } from '../luzViva'
import { lerAcesaEm } from '../periodo'
import { comRitmoOuNada } from '../ritmoDaLuz'
import { novoIdDePersonagem, personagemDoArquivo, type Personagem } from '../personagem'
import { readMoedas } from '../troca'

/*
 * EXTRAS DA PEÇA do acervo de tokens (saíram de `lib/tokenLibrary.ts` na
 * Fase 3 da arrumação): a ficha, a mochila, a bolsa e as tochas que a peça
 * leva, como o `acervo.json` as lê e como voltam ao mapa. Puro: nada de disco.
 * `tokenLibrary.ts` continua exportando tudo o que exportava daqui.
 */

/**
 * A TOCHA PRESA na peça (`Light.attachedTokenId`), guardada sem lugar e sem
 * id: ela nasce no centro da peça, no mapa onde a peça for posta. O alcance vai
 * em CASAS, e não em px: o mapa de destino pode ter outra grade, e a tocha de 4
 * casas continua de 4 casas lá. Fica de fora o que é de uma aventura só
 * (`porEstado`, preso a um estado dela) e o que é arrumação do editor
 * (`locked`, `hidden`, piso, camada).
 */
export interface LuzDaPeca {
  alcanceEmCasas: number
  /** `#rrggbb` (ou `#rgb`), como `Light.color`. */
  cor: string
  /** De 0 a 1, como `Light.intensity`. */
  intensidade: number
  apagada?: true
  vistaDeLonge?: true
  acesaEm?: Periodo[]
  crepita?: true
  ritmo?: RitmoDaLuz
  /** O raio claro e o cone (22/12/2026, item 11), como `Light.forma`: já em % e graus, vale em qualquer grade. */
  forma?: FormaDaLuz
}

/**
 * A FICHA de personagem da peça, com o id do sistema de RPG em que ela foi
 * feita: recursos, atributos e abas são chaves daquele sistema, e numa aventura
 * de outro sistema a ficha abriria com tudo no lugar errado. Guardada sem o que
 * é de uma mesa só (dono, nome do jogador, histórico, modelo da variação).
 */
export interface FichaDaPeca {
  sistemaId: string
  personagem: Personagem
}

/**
 * O que a peça leva além de foto e tamanho (análise de 18/11/2026, §2.4: "a
 * estante de tokens não guarda ficha, mochila nem luz"). Tudo opcional: o item
 * de antes abre igual, e a peça sem nada disso grava igual a antes.
 *
 * A mochila e a bolsa ficam AQUI, fora da ficha, mesmo quando há ficha. Na
 * mesa a dona delas é a ficha (`lib/mochila/espelho.ts`), mas a peça posta numa
 * aventura de outro sistema entra sem ficha, e a mochila não pode sumir junto.
 * Quem põe a peça decide onde a mochila mora (`stores/criarToken.ts`).
 */
export interface ExtrasDaPeca {
  ficha?: FichaDaPeca
  mochila?: CarriedItem[]
  moedas?: number
  luzes?: LuzDaPeca[]
  /**
   * O verbete do Prelúdio dono do nome da peça, e o título de onde ele saiu (24/12/2026). Sem isto, a peça guardada
   * voltava ao mapa com o nome aberto, ainda que o verbete estivesse oculto.
   */
  doVerbete?: { verbeteId: string; titulo: string }
}

/** A ligação da peça com o Prelúdio, do `acervo.json`: torta sai sozinha, e o nome da peça passa a ser do mestre. */
function doVerbeteLido(valor: unknown): ExtrasDaPeca['doVerbete'] {
  const verbeteId = ehRegistro(valor) ? readIdDoVerbete(valor.verbeteId) : undefined
  return verbeteId === undefined || !ehRegistro(valor) ? undefined : { verbeteId, titulo: nomeDaFonte(valor.titulo) }
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

const FORMA_DA_COR = /^#([0-9a-f]{3}){1,2}$/i
/** Guarda contra arquivo torto: nenhuma tocha de verdade passa de 200 casas. */
const ALCANCE_DA_LUZ_MAX = 200

/** Uma tocha do `acervo.json`; forma torta volta `null` e só aquela tocha sai. */
function luzDaPecaLida(valor: unknown): LuzDaPeca | null {
  if (!ehRegistro(valor)) return null
  const { alcanceEmCasas, cor, intensidade } = valor
  if (typeof alcanceEmCasas !== 'number' || !Number.isFinite(alcanceEmCasas) || alcanceEmCasas <= 0) return null
  if (typeof cor !== 'string' || !FORMA_DA_COR.test(cor)) return null
  if (typeof intensidade !== 'number' || !Number.isFinite(intensidade)) return null
  const acesaEm = lerAcesaEm(valor.acesaEm)
  return {
    alcanceEmCasas: Math.min(alcanceEmCasas, ALCANCE_DA_LUZ_MAX),
    cor,
    intensidade: Math.min(Math.max(intensidade, 0), 1),
    ...(valor.apagada === true ? { apagada: true } : {}),
    ...(valor.vistaDeLonge === true ? { vistaDeLonge: true } : {}),
    ...(acesaEm !== undefined ? { acesaEm } : {}),
    ...(valor.crepita === true ? { crepita: true } : {}),
    ...comRitmoOuNada(valor.ritmo),
    ...comFormaOuNada(valor.forma),
  }
}

/**
 * O personagem como a estante o guarda: tipo NPC (a estante é a de NPCs
 * prontos, e a peça nasce marcada como NPC), sem o que é de uma mesa só — dono
 * e nome do jogador (entregariam a ficha nova a quem tinha a antiga), histórico
 * (o registro das mudanças daquela mesa), modelo da variação e invocação (ids
 * de outros personagens, que lá não existem), cartões ocultos (só a cópia do
 * jogador tem) — e sem mochila e bolsa, que moram em `ExtrasDaPeca`.
 */
function fichaSemAMesa(personagem: Personagem): Personagem {
  const { dono: _dono, nomeDoJogador: _jogador, ocultas: _ocultas, mochila: _mochila, moedas: _moedas, combate, ...resto } = personagem
  return { ...resto, tipo: 'npc', historico: [], ...(combate !== undefined ? { combate: { forca: combate.forca } } : {}) }
}

/** A ficha do `acervo.json`: sem sistema ou com personagem ilegível, a peça fica sem ficha. */
function fichaDaPecaLida(valor: unknown): FichaDaPeca | undefined {
  if (!ehRegistro(valor) || typeof valor.sistemaId !== 'string' || valor.sistemaId.length === 0) return undefined
  const personagem = personagemDoArquivo(valor.personagem)
  return personagem === null ? undefined : { sistemaId: valor.sistemaId, personagem: fichaSemAMesa(personagem) }
}

/**
 * Os extras do item, cada um pela leitura que a mesa já usa para o mesmo dado
 * (a mochila por `readCarriedItems`, a bolsa por `readMoedas`, o personagem
 * por `personagemDoArquivo`). Campo torto sai sozinho; a peça continua.
 */
export function extrasLidos(valor: Partial<Record<keyof ExtrasDaPeca, unknown>>): ExtrasDaPeca {
  const ficha = fichaDaPecaLida(valor.ficha)
  const mochila = readCarriedItems(valor.mochila)
  const moedas = readMoedas(valor.moedas)
  const luzes = Array.isArray(valor.luzes) ? valor.luzes.flatMap((bruta) => luzDaPecaLida(bruta) ?? []) : []
  const doVerbete = doVerbeteLido(valor.doVerbete)
  return {
    ...(ficha !== undefined ? { ficha } : {}),
    ...(mochila !== undefined ? { mochila } : {}),
    ...(moedas !== undefined ? { moedas } : {}),
    ...(luzes.length > 0 ? { luzes } : {}),
    ...(doVerbete !== undefined ? { doVerbete } : {}),
  }
}

/** Os extras de um item, sem os campos de tela — para regravar o item inteiro. */
export function extrasDoItem({ ficha, mochila, moedas, luzes, doVerbete }: ExtrasDaPeca): ExtrasDaPeca {
  return {
    ...(ficha !== undefined ? { ficha } : {}),
    ...(mochila !== undefined ? { mochila } : {}),
    ...(moedas !== undefined ? { moedas } : {}),
    ...(luzes !== undefined ? { luzes } : {}),
    ...(doVerbete !== undefined ? { doVerbete } : {}),
  }
}

/** O que `extrasDaPeca` precisa saber da mesa aberta. */
export interface MesaDaPeca {
  /** As luzes do mapa aberto; as presas na peça vão junto. */
  luzes: readonly Light[]
  /** Px por casa no mapa aberto: o alcance da tocha vira casas. */
  grade: number
  /** Os personagens em uso (`personagensAtivos`). */
  personagens: readonly Personagem[]
  /** A aventura já passou a mochila para a ficha (`mochilaMoraNaFicha`): a dona é a ficha; falso, o boneco. */
  mochilaNaFicha: boolean
  /** O sistema de RPG em uso (`sistemaAtivo`); ausente = mapa solto, a ficha não vai. */
  sistemaId: string | undefined
}

/**
 * O que a peça leva para a estante: a ficha ligada (se a mesa tem sistema), a
 * mochila e a bolsa da DONA delas e as tochas presas nela. As vagas acesas vão
 * acesas: guardar não é dar nem trocar (`CarriedItem.acesa`), e o guarda salvo
 * com a lanterna acesa volta com ela acesa. Puro: quem chama lê a mesa.
 *
 * A dona (Nº 23 do levantamento de 25/11/2026): com a mochila na ficha, a
 * ficha, também vazia — o boneco só mostra, e a cópia dele pode ser velha (a
 * ficha esvaziada levava a mochila velha do boneco para a estante). Antes da
 * migração fica a regra de sempre: a ficha que tem mochila ou bolsa, senão o
 * boneco.
 */
export function extrasDaPeca(token: Pick<Token, 'id' | 'characterId' | 'mochila' | 'moedas' | 'nomeDoVerbete' | 'tituloCopiado'>, mesa: MesaDaPeca): ExtrasDaPeca {
  const personagem = token.characterId === null ? undefined : mesa.personagens.find((candidato) => candidato.id === token.characterId)
  const ficha = personagem !== undefined && mesa.sistemaId !== undefined ? { sistemaId: mesa.sistemaId, personagem: fichaSemAMesa(personagem) } : undefined
  const fichaEDona = personagem !== undefined && (mesa.mochilaNaFicha || personagem.mochila !== undefined || personagem.moedas !== undefined)
  const dono = fichaEDona ? personagem : token
  const mochila = dono.mochila !== undefined && dono.mochila.length > 0 ? dono.mochila.map((vaga) => ({ ...vaga })) : undefined
  const moedas = readMoedas(dono.moedas)
  const grade = Number.isFinite(mesa.grade) && mesa.grade > 0 ? mesa.grade : 1
  // A peça não guarda o veículo nem as melhorias dele: a lanterna do puzzle do barco também fica, senão ligar a peça a um puzzle poria outra.
  const luzes = mesa.luzes.filter((luz) => luz.attachedTokenId === token.id && luz.daMelhoria === undefined).map((luz) => luzGuardada(luz, grade))
  const doVerbete = token.nomeDoVerbete === undefined ? undefined : { verbeteId: token.nomeDoVerbete, titulo: token.tituloCopiado ?? '' }
  return extrasDoItem({ ficha, mochila, moedas, luzes: luzes.length > 0 ? luzes : undefined, doVerbete })
}

function luzGuardada(luz: Light, grade: number): LuzDaPeca {
  return {
    alcanceEmCasas: Math.min(Math.max(luz.radius / grade, 0.1), ALCANCE_DA_LUZ_MAX),
    cor: luz.color,
    intensidade: Math.min(Math.max(luz.intensity, 0), 1),
    ...(luz.apagada === true ? { apagada: true } : {}),
    ...(luz.vistaDeLonge === true ? { vistaDeLonge: true } : {}),
    ...(luz.acesaEm !== undefined ? { acesaEm: [...luz.acesaEm] } : {}),
    ...(luz.crepita === true ? { crepita: true } : {}),
    ...comRitmoOuNada(luz.ritmo),
    ...comFormaOuNada(luz.forma),
  }
}

/** A mochila da peça com vagas novas: a vaga é única no mapa, e a mesma peça posta duas vezes não pode repetir. */
export function mochilaComVagasNovas(mochila: readonly CarriedItem[]): CarriedItem[] {
  return mochila.map((vaga) => ({ ...vaga, id: `item_${crypto.randomUUID()}` }))
}

/**
 * A ficha que entra na aventura com a peça: id novo (a mesma peça posta duas
 * vezes são dois goblins, cada um com a sua vida), com a mochila e a bolsa da
 * peça, que na mesa moram na ficha. `null` quando a peça não tem ficha ou ela
 * é de outro sistema — a peça entra sem ficha.
 */
export function fichaQueEntra(
  extras: Pick<ExtrasDaPeca, 'ficha'>,
  sistemaId: string | undefined,
  bolso: { mochila: readonly CarriedItem[]; moedas: number | undefined },
): Personagem | null {
  if (extras.ficha === undefined || sistemaId === undefined || extras.ficha.sistemaId !== sistemaId) return null
  return {
    ...fichaSemAMesa(extras.ficha.personagem),
    id: novoIdDePersonagem(),
    ...(bolso.mochila.length > 0 ? { mochila: [...bolso.mochila] } : {}),
    ...(bolso.moedas !== undefined ? { moedas: bolso.moedas } : {}),
  }
}

/**
 * As tochas da peça no mapa: no centro dela, no piso dela, presas nela, com o
 * alcance de volta em px da grade DESTE mapa.
 */
export function luzesDaPecaNoMapa(
  luzes: readonly LuzDaPeca[],
  peca: Pick<Token, 'id' | 'x' | 'y' | 'piso'>,
  grade: number,
): Light[] {
  return luzes.map((luz) => ({
    id: crypto.randomUUID(),
    x: peca.x,
    y: peca.y,
    radius: luz.alcanceEmCasas * grade,
    color: luz.cor,
    intensity: luz.intensidade,
    attachedTokenId: peca.id,
    ...(peca.piso !== undefined && peca.piso !== 0 ? { piso: peca.piso } : {}),
    ...(luz.apagada === true ? { apagada: true } : {}),
    ...(luz.vistaDeLonge === true ? { vistaDeLonge: true } : {}),
    ...(luz.acesaEm !== undefined ? { acesaEm: [...luz.acesaEm] } : {}),
    ...(luz.crepita === true ? { crepita: true } : {}),
    ...comRitmoOuNada(luz.ritmo),
    ...comFormaOuNada(luz.forma),
  }))
}

/** "ficha · 3 itens · 12 moedas · luz": o que a peça leva, numa linha, para a estante mostrar. Vazio = só foto e tamanho. */
export function resumoDosExtras(extras: ExtrasDaPeca): string {
  const partes: string[] = []
  if (extras.ficha !== undefined) partes.push('ficha')
  const itens = extras.mochila?.length ?? 0
  if (itens > 0) partes.push(itens === 1 ? '1 item' : `${itens} itens`)
  if (extras.moedas !== undefined) partes.push(extras.moedas === 1 ? '1 moeda' : `${extras.moedas} moedas`)
  const luzes = extras.luzes?.length ?? 0
  if (luzes > 0) partes.push(luzes === 1 ? 'luz' : `${luzes} luzes`)
  return partes.join(' · ')
}
