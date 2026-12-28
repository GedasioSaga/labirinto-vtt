import type { QualMoldura } from '../../lib/preparo/mapaDaMoldura'
import { mesmaCena } from '../../lib/preparo/sessaoDoMapa'
import type { LigaCena } from '../../lib/preparo/tipos'
import { guardarMapaDaMoldura } from '../estado/mapasDasMolduras'
import { usePreludio } from '../estado/preludio'
import { raizDoMapa, useCatalogoDaMesa } from '../mesa/catalogo'
import { ligarCena } from '../mesa/jogarNaMesa'

/**
 * A MOLDURA USA UM MAPA QUE JÁ EXISTE (28/12/2026): o elo com a cena escolhida,
 * a lista "Para posicionar" e a cena na sessão do quadro. Nada é escrito no
 * mapa: quem já está nele some da lista porque está lá (`jaNoMapa`).
 */

export interface UsoDoMapa extends QualMoldura {
  /** O nome da moldura agora: a lista do mapa diz de onde veio. */
  readonly moldura: string
  readonly itens: readonly string[]
  readonly sessaoId: string | null
  readonly alvo: LigaCena
}

export type FimDoUso = { readonly ok: true; readonly nomeDoMapa: string } | { readonly ok: false; readonly motivo: string }

export async function usarMapaNaMoldura({ quadroId, molduraId, moldura, itens, sessaoId, alvo: { chave, sceneId } }: UsoDoMapa): Promise<FimDoUso> {
  // A lista de mapas acabou de ser lida: foi nela que o mestre escolheu.
  const { mapas } = useCatalogoDaMesa.getState()
  const mapa = mapas?.t === 'lido' ? mapas.valor.get(chave) : undefined
  if (mapa === undefined) return { ok: false, motivo: 'Este mapa não está mais em Carregar mapa. Escolha outro.' }
  const raiz = raizDoMapa(mapa)
  const naoLigou = await guardarMapaDaMoldura({ chave, quadroId, molduraId, moldura, itens: [...itens], sceneId }, sessaoId, raiz)
  if (naoLigou !== null) return { ok: false, motivo: naoLigou }
  if (sessaoId !== null) {
    const ligadas = usePreludio.getState().verbetes.get(sessaoId)?.liga?.cenas ?? []
    const jaNaSessao = ligadas.some((cena) => cena.chave === chave && cena.pinoId === undefined && mesmaCena(cena.sceneId, sceneId, raiz))
    if (!jaNaSessao) ligarCena(sessaoId, { chave, sceneId })
  }
  const cena = mapa.cenas !== null && mapa.cenas.length > 1 ? mapa.cenas.find(({ id }) => id === sceneId) : undefined
  return { ok: true, nomeDoMapa: cena === undefined ? mapa.nome : `${mapa.nome} › ${cena.trilha}` }
}
