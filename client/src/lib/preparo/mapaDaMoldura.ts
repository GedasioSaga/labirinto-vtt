import type { MapData } from '../../types/map'
import { LUGAR_INTEIRO } from '../../regras/reveladoNoPino'
import { semAcento } from './enciclopedia'
import { registrosDaFoto } from './quadros'
import { comSessaoDoMapa } from './sessaoDoMapa'
import type { IndiceDoPreparo, Quadro, Verbete } from './tipos'

/**
 * A MOLDURA VIRA MAPA (24/12/2026, plano P6): a sessão nasce num quadro grande,
 * em molduras, e cada moldura vira um mapa quando o mestre pede, ou usa um que
 * ele já tem (28/12/2026): aí o elo guarda também a cena, e duas molduras podem
 * usar cenas diferentes do mesmo mapa. O elo mora no índice do Prelúdio, e não
 * na forma do tldraw nem no arquivo do mapa:
 * - a moldura copiada nasce sem mapa, e o Ctrl+Z de apagar devolve o elo;
 * - a lista "Para posicionar" diz de verbetes que os jogadores ainda não
 *   conhecem: fora do mapa, ela não vai a jogador, à imagem exportada nem à
 *   pasta que o mestre passa a outro.
 */
export type MapaDaMoldura = NonNullable<IndiceDoPreparo['mapasDasMolduras']>[number]

export function mapasDasMoldurasDe(indice: IndiceDoPreparo | null): readonly MapaDaMoldura[] {
  return indice?.mapasDasMolduras ?? []
}

/** Uma moldura entre todas: o id dela só é único dentro do quadro. */
export type QualMoldura = Pick<MapaDaMoldura, 'quadroId' | 'molduraId'>

export function mesmaMoldura(a: QualMoldura, b: QualMoldura): boolean {
  return a.quadroId === b.quadroId && a.molduraId === b.molduraId
}

export function mapaDaMoldura(registros: readonly MapaDaMoldura[], quadroId: string, molduraId: string): MapaDaMoldura | undefined {
  return registros.find((um) => mesmaMoldura(um, { quadroId, molduraId }))
}

/**
 * São a mesma cena do mesmo mapa? `''` (ou nada) e o id da cena que mora no
 * map.json da raiz apontam para a mesma: o mapa solto que ganha cenas dá a ela
 * um id. `raiz` = esse id; `null` = o mapa não tem cenas, ou não se sabe.
 */
export function mesmaCena(a: string | null | undefined, b: string | null | undefined, raiz: string | null): boolean {
  return (a || raiz || '') === (b || raiz || '')
}

/** A outra moldura que já usa esta cena; `undefined` = a cena está livre, ou já é desta. */
export function donoDaCena(registros: readonly MapaDaMoldura[], chave: string, sceneId: string, raiz: string | null, fora: QualMoldura): MapaDaMoldura | undefined {
  return registros.find((um) => um.chave === chave && mesmaCena(um.sceneId, sceneId, raiz) && !mesmaMoldura(um, fora))
}

/** O mapa aberto na mesa, com a cena que está na tela. */
export interface OndeNoMapa {
  readonly chave: string
  /** `null` = o mapa sem cenas. */
  readonly cena: string | null
  /** O id da cena que mora no map.json da raiz; `null` = não há. */
  readonly raiz: string | null
}

/** A moldura da cena aberta: a que é dela, senão a do elo de antes das cenas, que vale no mapa inteiro. */
export function mapaDaMolduraNaCena(registros: readonly MapaDaMoldura[], { chave, cena, raiz }: OndeNoMapa): MapaDaMoldura | undefined {
  const doMapa = registros.filter((um) => um.chave === chave)
  return doMapa.find((um) => um.sceneId !== undefined && mesmaCena(um.sceneId, cena, raiz)) ?? doMapa.find((um) => um.sceneId === undefined)
}

/**
 * O índice com o mapa desta moldura, ligado também à sessão dela: um mapa por
 * moldura (o apagado dá lugar ao novo) e uma moldura por cena (a que usava esta
 * cena fica sem mapa; quem pergunta antes é a tela).
 */
export function comMapaDaMoldura(indice: IndiceDoPreparo, novo: MapaDaMoldura, sessaoId: string | null, raiz: string | null = null): IndiceDoPreparo {
  const outros = mapasDasMoldurasDe(indice).filter((um) => !mesmaMoldura(um, novo) && !(um.chave === novo.chave && mesmaCena(um.sceneId, novo.sceneId, raiz)))
  const comMapa = { ...indice, mapasDasMolduras: [...outros, novo] }
  return sessaoId === null ? comMapa : comSessaoDoMapa(comMapa, novo.chave, sessaoId)
}

/** O índice com esta moldura sem mapa. O mapa e a sessão dele ficam como estão. */
export function semMapaDaMoldura(indice: IndiceDoPreparo, qual: QualMoldura): IndiceDoPreparo {
  return { ...indice, mapasDasMolduras: mapasDasMoldurasDe(indice).filter((um) => !mesmaMoldura(um, qual)) }
}

/** `mais`: cartões que entraram na moldura depois do mapa. `tirar`: o mestre não quer este no mapa. */
export type MudancaNaLista = { readonly mais: readonly string[] } | { readonly tirar: string }

/** O que a moldura tem agora e a lista ainda não: o que o mestre tirou dela não volta. */
export function novosNaLista({ itens, foraDaLista = [] }: MapaDaMoldura, daMoldura: readonly string[]): string[] {
  return daMoldura.filter((id) => !itens.includes(id) && !foraDaLista.includes(id))
}

/** O índice com a lista "Para posicionar" desta moldura mudada. */
export function comAListaMudada(indice: IndiceDoPreparo, qual: QualMoldura, mudanca: MudancaNaLista): IndiceDoPreparo {
  const mudada = (um: MapaDaMoldura): MapaDaMoldura =>
    'tirar' in mudanca
      ? { ...um, itens: um.itens.filter((id) => id !== mudanca.tirar), foraDaLista: [...(um.foraDaLista ?? []), mudanca.tirar] }
      : { ...um, itens: [...um.itens, ...novosNaLista(um, mudanca.mais)] }
  return { ...indice, mapasDasMolduras: mapasDasMoldurasDe(indice).map((um) => (mesmaMoldura(um, qual) ? mudada(um) : um)) }
}

// ─── O que ainda falta pôr ───────────────────────────────────────────────────

/** O que já saiu do Prelúdio para o mapa aberto, e as fichas que já têm boneco. */
export interface JaNoMapa {
  readonly verbetes: ReadonlySet<string>
  readonly fichas: ReadonlySet<string>
  /** Os nomes dos bonecos sem elo com verbete nenhum: no mapa que o mestre já tinha, é o que diz quem é quem. */
  readonly nomes: ReadonlySet<string>
}

const nomeParaComparar = (nome: string): string => semAcento(nome).trim()

type MapaComCoisas = Pick<MapData, 'tokens' | 'pins' | 'props'>
type ComItens = { readonly mochila?: readonly { readonly doVerbete?: { readonly verbeteId: string } }[] }

/**
 * Lido do próprio mapa, e não marcado ao pôr: o Ctrl+Z e o mapa fechado sem
 * salvar devolvem a coisa à lista. O item que um jogador pegou está na mochila dele.
 */
export function jaNoMapa(mapas: Iterable<MapaComCoisas>, fichas: readonly ComItens[] = []): JaNoMapa {
  const verbetes = new Set<string>()
  const comBoneco = new Set<string>()
  const nomes = new Set<string>()
  const guardar = (id: string | undefined) => {
    if (id !== undefined) verbetes.add(id)
  }
  for (const { tokens, pins, props } of mapas) {
    for (const token of tokens) {
      guardar(token.nomeDoVerbete)
      const nome = nomeParaComparar(token.name)
      if (token.nomeDoVerbete === undefined && nome !== '') nomes.add(nome)
      if (token.characterId !== null) comBoneco.add(token.characterId)
    }
    for (const pin of pins) {
      // Só o "!" do lugar inteiro: uma seção solta do lugar no mapa não é o lugar posto.
      if (pin.fonte?.secaoId === LUGAR_INTEIRO) guardar(pin.fonte.verbeteId)
      guardar(pin.item?.doVerbete?.verbeteId)
    }
    for (const prop of props) guardar(prop.item?.doVerbete?.verbeteId)
  }
  for (const ficha of fichas) for (const vaga of ficha.mochila ?? []) guardar(vaga.doVerbete?.verbeteId)
  return { verbetes, fichas: comBoneco, nomes }
}

export function estaPosto(verbete: Pick<Verbete, 'id' | 'liga' | 'tipo' | 'titulo'>, { verbetes, fichas, nomes }: JaNoMapa): boolean {
  if (verbetes.has(verbete.id) || (verbete.liga?.fichas ?? []).some((ficha) => fichas.has(ficha.personagemId))) return true
  return verbete.tipo === 'personagem' && nomes.has(nomeParaComparar(verbete.titulo))
}

/** A moldura ainda está no quadro? Apagá-la não mexe no mapa nem na lista: a tela só diz. */
export function molduraNoQuadro(quadro: Pick<Quadro, 'tldraw' | 'lixeira'>, molduraId: string): boolean {
  return quadro.lixeira === undefined && registrosDaFoto(quadro.tldraw).some((registro) => registro.id === molduraId)
}

// ─── O mapa que nasce ────────────────────────────────────────────────────────

/** O tamanho do "Novo mapa" (`screens/NewDungeonMap.tsx`). */
const LARGURA_EM_CASAS = 30
const ALTURA_EM_CASAS = 20
export const CASA_DO_MAPA_NOVO = 64
/** O lado maior de um mapa feito de imagem: uma planta grande ganha mais casas, e não perde definição, até aqui. */
const LADO_MAXIMO = 60

/**
 * Sem imagem, o tamanho de sempre. Com ela, o editor a desenha no tamanho que
 * ela tem: `ladoMaior` é o que ela precisa ter para cobrir o mapa, e a altura
 * e a largura seguem a proporção dela, para o desenho não esticar.
 */
export function medidasDoMapaNovo(imagem: { readonly width: number; readonly height: number } | null): { readonly largura: number; readonly altura: number; readonly ladoMaior: number } {
  if (imagem === null || imagem.width <= 0 || imagem.height <= 0) return { largura: LARGURA_EM_CASAS, altura: ALTURA_EM_CASAS, ladoMaior: 0 }
  const maior = Math.max(imagem.width, imagem.height)
  const casas = Math.min(LADO_MAXIMO, Math.max(LARGURA_EM_CASAS, Math.round(maior / CASA_DO_MAPA_NOVO)))
  const doLado = (lado: number) => Math.max(1, Math.ceil((casas * lado) / maior))
  return { largura: doLado(imagem.width), altura: doLado(imagem.height), ladoMaior: casas * CASA_DO_MAPA_NOVO }
}

/** Uma imagem da moldura: quanto dela ocupa e o tamanho de verdade do arquivo. */
export interface ImagemDaMoldura {
  readonly midia: string
  readonly nome: string
  readonly largura: number
  readonly altura: number
  /** Parte da moldura que a imagem ocupa (0 a 1). */
  readonly parte: number
}

const PARTE_GRANDE = 0.3
const LADO_DE_PLANTA = 600
const NOME_DE_PLANTA = /\b(planta|mapa|map|battle ?map|floor ?plan|masmorra|dungeon)/i

/**
 * A imagem que pode ser o chão do mapa: a maior, se ocupa boa parte da moldura
 * e tem definição para isso. Quem sabe se é planta é o mestre: `parecePlanta`
 * (pelo nome do arquivo) só escolhe o que vem marcado na pergunta.
 */
export function imagemParaOFundo(imagens: readonly ImagemDaMoldura[]): (ImagemDaMoldura & { readonly parecePlanta: boolean }) | null {
  const grandes = imagens.filter((uma) => uma.parte >= PARTE_GRANDE && Math.max(uma.largura, uma.altura) >= LADO_DE_PLANTA)
  const maior = grandes.reduce<ImagemDaMoldura | null>((melhor, uma) => (melhor === null || uma.parte > melhor.parte ? uma : melhor), null)
  return maior === null ? null : { ...maior, parecePlanta: NOME_DE_PLANTA.test(maior.nome.replace(/[-_.]+/g, ' ')) }
}
