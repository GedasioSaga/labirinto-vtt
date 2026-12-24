import type { LigaCena } from '../../lib/preparo/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMesaNaJanela } from '../janela/mesaNaJanela'
import { cenaDoLink, pedirLeitura, useCatalogoDaMesa, useMapaNaMemoria, type MapaNoCatalogo } from './catalogo'
import { temEndereco, useMapaNaTela, type MapaNaTela } from './mapaNaTela'

/** Uma cena de um mapa, no formato do link, com o nome de mostrar. */
export interface CenaDaMesa {
  readonly alvo: LigaCena
  readonly nome: string
}

/** O que há na mesa agora, visto do Prelúdio: cada botão que depende de um mapa escolhe por aqui o que oferecer. */
export type MesaAgora =
  | { readonly t: 'sem-mapa' }
  /** Um mapa na tela que ainda não mora na pasta dos mapas (novo, ou arquivo de fora): não há endereço para ligar. */
  | { readonly t: 'sem-salvar'; readonly nome: string }
  /** Ninguém está na tela do editor, mas este foi o último (o Prelúdio de tela cheia, aberto pelo menu). */
  | { readonly t: 'ultimo'; readonly cena: CenaDaMesa }
  | { readonly t: 'aberto'; readonly cena: CenaDaMesa }

const SEM_MAPA: MesaAgora = { t: 'sem-mapa' }

/** `cena` = a das lojas do editor, que existe mesmo sem mapa nenhum: quem decide se ela vale é a tela. */
export function mesaDaTela(tela: MapaNaTela, cena: CenaDaMesa | null): MesaAgora {
  if (cena === null) return SEM_MAPA
  const endereco = temEndereco(tela.caminho, cena.alvo.chave)
  if (tela.editor) return endereco ? { t: 'aberto', cena } : { t: 'sem-salvar', nome: cena.nome }
  return endereco ? { t: 'ultimo', cena } : SEM_MAPA
}

/**
 * O último mapa como o arquivo dele está AGORA: no menu o mestre pode ter
 * renomeado ou apagado, e a cena em que parou pode nunca ter sido salva.
 */
export function ultimoNoDisco({ alvo }: CenaDaMesa, mapas: ReadonlyMap<string, MapaNoCatalogo>): MesaAgora {
  const mapa = mapas.get(alvo.chave)
  if (mapa === undefined || !mapa.abriu) return SEM_MAPA
  const cena = cenaDoLink(mapa.cenas, alvo.sceneId) ?? mapa.cenas?.find((uma) => uma.raiz) ?? mapa.cenas?.[0]
  return { t: 'ultimo', cena: { alvo: { chave: alvo.chave, sceneId: cena?.id ?? '' }, nome: cena === undefined ? mapa.nome : `${mapa.nome} › ${cena.nome}` } }
}

/** Na janela do Prelúdio, pelo que a mesa contou; na tela cheia, pelas lojas do editor e pela tela de agora. */
export function useMesaAgora(): MesaAgora {
  const ligada = useMesaNaJanela((estado) => estado.ligada)
  const estado = useMesaNaJanela((mesa) => mesa.estado)
  const tela = useMapaNaTela()
  const naMemoria = useMapaNaMemoria()
  const activeSceneId = useAdventureStore((aventura) => aventura.activeSceneId)
  const adventure = useAdventureStore((aventura) => aventura.adventure)
  const mapas = useCatalogoDaMesa((catalogo) => catalogo.mapas)
  if (ligada) {
    const mapa = estado?.mapa ?? null
    if (mapa === null) return SEM_MAPA
    const cena = estado?.cena ?? null
    if (mapa.chave === null) return { t: 'sem-salvar', nome: mapa.nome }
    return { t: 'aberto', cena: { alvo: { chave: mapa.chave, sceneId: cena?.id ?? '' }, nome: cena === null ? mapa.nome : `${mapa.nome} › ${cena.nome}` } }
  }
  if (naMemoria === null) return SEM_MAPA
  const cena = adventure === null ? undefined : adventure.scenes.find((uma) => uma.id === activeSceneId)
  if (adventure !== null && cena === undefined) return SEM_MAPA
  const mesa = mesaDaTela(tela, { alvo: { chave: naMemoria.chave, sceneId: cena?.id ?? '' }, nome: cena === undefined ? naMemoria.nome : `${naMemoria.nome} › ${cena.name}` })
  if (mesa.t !== 'ultimo') return mesa
  if (mapas === null) pedirLeitura({ tipo: 'cena', ...mesa.cena.alvo })
  return mapas?.t === 'lido' ? ultimoNoDisco(mesa.cena, mapas.valor) : mesa
}

/** O mesmo lugar: mesmo mapa e mesma cena (o pino não conta). */
export function mesmaCena(a: LigaCena, b: LigaCena): boolean {
  return a.chave === b.chave && a.sceneId === b.sceneId
}
