import { buildTokenSharedPhotoFromBlob, importTokenImageFromBlob } from '../../lib/imageImport'
import { mapDirFor } from '../../lib/mapFileIO'
import { imagemDaForma } from '../../lib/preparo/doVerbeteParaOMapa'
import { fichasDoBoneco, verbeteDoBoneco } from '../../lib/preparo/fichaDoVerbete'
import type { Verbete } from '../../lib/preparo/tipos'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { pastaQueManda } from '../../stores/donoDasFichas'
import { useMapStore } from '../../stores/mapStore'
import { usePreludio } from '../estado/preludio'
import { useMapaNaTela } from '../mesa/mapaNaTela'
import type { VerbeteParaOMapa } from './protocolo'
import { blobDaMidia, verbeteDoDisco } from './verbeteNaMesa'

/**
 * "USAR TAMBÉM NO BONECO" (28/12/2026), do lado da janela do mapa: o retrato
 * que o mestre acabou de pôr na página vira a imagem dos bonecos daquela pessoa
 * na cena aberta. É o caminho do "Trocar imagem" do token: grava na pasta do
 * mapa, faz a cópia que viaja, vence o retrato da ficha e chega a cada jogador
 * pelo recorte de sempre. O boneco nunca troca sozinho.
 */

const SEM_MAPA = 'Nenhum mapa aberto na janela principal.'
const SEM_BONECO = 'O boneco não está mais na cena aberta.'
const NAO_ABRIU = 'A imagem do retrato não abriu na janela do mapa. O boneco ficou como estava.'
const OUTRO_MAPA = 'O mapa aberto mudou antes de a imagem ficar pronta. O boneco ficou como estava.'

/** Os bonecos deste verbete na cena aberta, em todos os pisos. */
function bonecosDoVerbete(verbeteId: string, verbetes: ReadonlyMap<string, Verbete>): string[] {
  const aventura = useAdventureStore.getState()
  const pastaId = pastaQueManda(aventura)?.pastaId ?? null
  const personagens = personagensAtivos(aventura)
  return useMapStore
    .getState()
    .map.tokens.filter((token) => verbeteDoBoneco({ nomeDoVerbete: token.nomeDoVerbete, pagina: token.paginaDoPreludio, pastaId, fichas: fichasDoBoneco(token.characterId, personagens) }, verbetes) === verbeteId)
    .map((token) => token.id)
}

/** Há boneco deste verbete para oferecer a troca? `null` = há. Não relê o disco: quem pergunta pode ter mudança por gravar. */
export async function haBonecoNaTela({ verbeteId }: VerbeteParaOMapa): Promise<string | null> {
  if (!useMapaNaTela.getState().editor) return SEM_MAPA
  if (usePreludio.getState().carga.t !== 'pronta') await usePreludio.getState().carregar()
  return bonecosDoVerbete(verbeteId, usePreludio.getState().verbetes).length > 0 ? null : SEM_BONECO
}

/** Troca a imagem de todos eles, num Ctrl+Z só. `null` = trocou; senão, o motivo, e nada mudou. */
export async function usarRetratoNoBoneco({ verbeteId, formaId }: VerbeteParaOMapa): Promise<string | null> {
  if (!useMapaNaTela.getState().editor) return SEM_MAPA
  const lido = await verbeteDoDisco(verbeteId)
  if (!lido.ok) return lido.motivo
  const mapaId = useMapStore.getState().map.id
  const [primeiro] = bonecosDoVerbete(verbeteId, lido.verbetes)
  if (primeiro === undefined) return SEM_BONECO
  const forma = lido.verbete.formas.find((uma) => uma.id === formaId)
  const blob = forma === undefined ? null : await blobDaMidia(imagemDaForma(forma))
  if (blob === null) return NAO_ABRIU
  try {
    const [{ destPath }, paraOsJogadores] = await Promise.all([importTokenImageFromBlob(blob, await mapDirFor(mapaId), primeiro), buildTokenSharedPhotoFromBlob(blob)])
    if (useMapStore.getState().map.id !== mapaId) return OUTRO_MAPA
    // Quem saiu ou chegou enquanto a imagem ficava pronta conta como está agora.
    const ids = bonecosDoVerbete(verbeteId, lido.verbetes)
    if (ids.length === 0) return SEM_BONECO
    useMapStore.getState().porImagemNosTokens(ids, destPath, paraOsJogadores)
    return null
  } catch {
    return NAO_ABRIU
  }
}
