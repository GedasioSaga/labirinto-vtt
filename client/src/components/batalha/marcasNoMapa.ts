import { useRef } from 'react'
import { aparenciaDaForma } from '../../lib/batalha/transformacao'
import { selosEmPilulas, type SeloDeUmaPilula } from '../../lib/batalha/selosDaMesmaPilula'
import type { TurnosDaCena } from '../../lib/batalha/turnos'
import type { EstadoParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { ResolverDeImagem } from '../../lib/midia'
import type { Personagem } from '../../lib/personagem'
import type { FormasVisiveis } from '../../lib/mudarFicha'
import type { FotosDaForma, SeloNaFicha, SelosNasFichas } from '../../pixi/tokenPhotoSprite'
import type { Token } from '../../types/map'

/**
 * BATALHA F3 (fatia T): o que a batalha pinta no MAPA, por ficha: a imagem da
 * forma no lugar da foto e os selos acima do disco (tipos de habilidade F2:
 * com a natureza, que pinta a linha). Puro, menos o gancho do
 * fim: quem monta (App do mestre, Session do jogador) chama e passa ao canvas.
 *
 * O canvas repinta quando a referência muda, e a batalha troca `turnos` a cada
 * ação (HP, vez, carga). Por isso o `useMapaEstavel`: devolve o MESMO mapa
 * enquanto o conteúdo não mudar.
 */

/** Mestre: por tokenId, a imagem da forma ligada (a ficha manda), já resolvida para `src`. */
export function fotosDaFormaDoMestre(turnos: TurnosDaCena | undefined, personagens: readonly Personagem[], resolver: ResolverDeImagem): FotosDaForma | null {
  if (turnos?.formas === undefined) return null
  const fotos = new Map<string, string>()
  for (const carta of turnos.cartas) {
    if (carta.personagemId === null || fotos.has(carta.tokenId)) continue
    const personagem = personagens.find((candidato) => candidato.id === carta.personagemId)
    const src = resolver(aparenciaDaForma(turnos.formas[carta.personagemId], personagem))
    if (src !== null) fotos.set(carta.tokenId, src)
  }
  return fotos.size === 0 ? null : fotos
}

/**
 * Dragon Ball Tales (análise 18/11/2026, 2.3): por tokenId, a imagem da forma ativa na batalha, já em `src`.
 * Mestre passa os combatentes (`transformacao.imagem`); jogador, as cartas da vista (`fotoDaForma`, só as que ele vê).
 * Uma cena nunca está nas duas batalhas, então quem chama usa a do One Piece OU esta.
 */
export function fotosDaFormaDBT(formas: Iterable<{ tokenId: string; imagem: string | undefined }>, resolver: ResolverDeImagem): FotosDaForma | null {
  const fotos = new Map<string, string>()
  for (const { tokenId, imagem } of formas) {
    if (imagem === undefined || fotos.has(tokenId)) continue
    const src = resolver(imagem)
    if (src !== null) fotos.set(tokenId, src)
  }
  return fotos.size === 0 ? null : fotos
}

/** Jogador: o host já mandou só as imagens que ele pode ver (`aparencias`); aqui só vira `src`. */
export function fotosDaFormaDoJogador(estado: EstadoParaJogador | null | undefined, resolver: ResolverDeImagem): FotosDaForma | null {
  const aparencias = estado?.aparencias
  if (aparencias === undefined) return null
  const fotos = new Map<string, string>()
  for (const [tokenId, imagem] of Object.entries(aparencias)) {
    const src = resolver(imagem)
    if (src !== null) fotos.set(tokenId, src)
  }
  return fotos.size === 0 ? null : fotos
}

/**
 * MUDAR FICHA: às fotos da batalha somam-se as imagens de forma que os tokens
 * mostram FORA dela (`formas`: do mestre, `formasVisiveisDoMapa`; do jogador,
 * `formasDoRecorte`). A da batalha vence no mesmo token. Nada a somar devolve
 * o MESMO mapa da batalha (ou `null`).
 */
export function fotosComAFormaVisivel(daBatalha: FotosDaForma | null, formas: FormasVisiveis | undefined, resolver: ResolverDeImagem): FotosDaForma | null {
  if (formas === undefined) return daBatalha
  let fotos: Map<string, string> | null = null
  for (const [tokenId, imagem] of formas) {
    if (daBatalha !== null && daBatalha.has(tokenId)) continue
    const src = resolver(imagem)
    if (src === null) continue
    fotos ??= new Map(daBatalha ?? [])
    fotos.set(tokenId, src)
  }
  return fotos ?? daBatalha
}

/** Jogador: as imagens de forma que o recorte pendurou nos tokens que ele vê (`Token.fotoDaForma`). */
export function formasDoRecorte(tokens: readonly Token[] | undefined): FormasVisiveis | undefined {
  let formas: Map<string, string> | undefined
  for (const token of tokens ?? []) {
    if (typeof token.fotoDaForma !== 'string') continue
    formas ??= new Map()
    formas.set(token.id, token.fotoDaForma)
  }
  return formas
}

/** Os selos de uma ficha como o mapa os desenha: uma marca por efeito (D33: as partes do Cansaço do Overload são uma). */
const marcasDosSelos = (selos: readonly SeloDeUmaPilula[]): SeloNaFicha[] =>
  selosEmPilulas(selos).map(({ nome, turnos, natureza }) => (natureza === undefined ? { nome, turnos } : { nome, turnos, natureza }))

/** Mestre: os selos de cada ficha da ordem, na ordem em que foram postos. */
export function selosNasFichasDoMestre(turnos: TurnosDaCena | undefined): SelosNasFichas | null {
  const selos = turnos?.selos
  if (selos === undefined || selos.length === 0) return null
  const porFicha = new Map<string, SeloDeUmaPilula[]>()
  for (const selo of selos) porFicha.set(selo.tokenId, [...(porFicha.get(selo.tokenId) ?? []), selo])
  return new Map([...porFicha].map(([tokenId, dela]) => [tokenId, marcasDosSelos(dela)]))
}

/** Jogador: os selos que vieram nas cartas (Q5: também de NPC); a carta extra repete os do token, conta uma vez. */
export function selosNasFichasDoJogador(estado: EstadoParaJogador | null | undefined): SelosNasFichas | null {
  if (estado === null || estado === undefined) return null
  const porFicha = new Map<string, SeloNaFicha[]>()
  for (const carta of estado.cartas) {
    if (carta.selos === undefined || carta.selos.length === 0 || porFicha.has(carta.tokenId)) continue
    porFicha.set(carta.tokenId, marcasDosSelos(carta.selos))
  }
  return porFicha.size === 0 ? null : porFicha
}

function mesmasFotos(a: FotosDaForma | null, b: FotosDaForma | null): boolean {
  if (a === b) return true
  if (a === null || b === null || a.size !== b.size) return false
  for (const [tokenId, src] of a) if (b.get(tokenId) !== src) return false
  return true
}

function mesmosSelos(a: SelosNasFichas | null, b: SelosNasFichas | null): boolean {
  if (a === b) return true
  if (a === null || b === null || a.size !== b.size) return false
  for (const [tokenId, lista] of a) {
    const outra = b.get(tokenId)
    if (outra === undefined || outra.length !== lista.length) return false
    if (lista.some((selo, i) => selo.nome !== outra[i].nome || selo.turnos !== outra[i].turnos || selo.natureza !== outra[i].natureza)) return false
  }
  return true
}

/** Guarda o último mapa e o devolve enquanto o novo tiver o mesmo conteúdo. */
function useEstavel<T>(valor: T, igual: (a: T, b: T) => boolean): T {
  const guardado = useRef(valor)
  if (!igual(guardado.current, valor)) guardado.current = valor
  return guardado.current
}

/** As fotos da forma com referência estável (o canvas só repinta quando alguma imagem muda). */
export function useFotosEstaveis(fotos: FotosDaForma | null): FotosDaForma | null {
  return useEstavel(fotos, mesmasFotos)
}

/** Os selos com referência estável (o canvas só reescreve quando algum selo muda). */
export function useSelosEstaveis(selos: SelosNasFichas | null): SelosNasFichas | null {
  return useEstavel(selos, mesmosSelos)
}
