import { join } from '@tauri-apps/api/path'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { exists } from '../../lib/fsDaJanela'
import { importBackgroundBytes } from '../../lib/imageImport'
import { comMapaNovo } from '../../lib/mapaNovo'
import { createEmptyMap } from '../../lib/mapFactory'
import { listSavedMaps, mapDirFor, sanitizeMapName, saveMapToAppData, uniqueMapName } from '../../lib/mapFileIO'
import { comForaDoChaoDeCenaNova } from '../../lib/offFloor'
import { criarPasta, moverMapa, mudarIndiceDasPastas } from '../../lib/pastasDeMapas'
import { CASA_DO_MAPA_NOVO, medidasDoMapaNovo } from '../../lib/preparo/mapaDaMoldura'
import type { PedidoDeMapa } from './protocolo'
import { blobDaMidia } from './verbeteNaMesa'

/**
 * "FAZER UM MAPA DAQUI", do lado da mesa (24/12/2026, plano P6): o mapa de uma
 * moldura do Prelúdio nasce JÁ SALVO, na pasta da campanha, sem passar pelo
 * editor. As lojas do mapa aberto não são tocadas: o mestre continua na cena em
 * que está. Quem grava em `maps/` é sempre a janela principal; o Prelúdio em
 * janela própria pede pelo fio, e o de tela cheia chama daqui.
 *
 * O arquivo do mapa não diz nada do Prelúdio: a ligação com a moldura e a lista
 * do que falta posicionar ficam no índice dele (`lib/preparo/mapaDaMoldura.ts`).
 */

const FUNDO_NAO_ABRIU = 'A imagem da moldura não abriu, e o mapa não nasceu. Faça o mapa sem ela, ou importe a imagem de novo.'
const QUALIDADE_DO_FUNDO = 0.92

interface FundoDoMapa {
  readonly bytes: Uint8Array
  readonly extensao: string
  readonly largura: number
  readonly altura: number
  readonly ladoMaior: number
}

/** A imagem pequena cresce até cobrir o mapa: o editor desenha o fundo no tamanho do arquivo. */
async function ampliada(imagem: ImageBitmap, ladoMaior: number): Promise<Blob> {
  const escala = ladoMaior / Math.max(imagem.width, imagem.height)
  const tela = document.createElement('canvas')
  tela.width = Math.round(imagem.width * escala)
  tela.height = Math.round(imagem.height * escala)
  const lapis = tela.getContext('2d')
  if (lapis === null) throw new Error('o desenho 2D não está disponível')
  lapis.imageSmoothingQuality = 'high'
  lapis.drawImage(imagem, 0, 0, tela.width, tela.height)
  return new Promise((resolver, recusar) => {
    tela.toBlob((feito) => (feito === null ? recusar(new Error('a imagem não virou WebP')) : resolver(feito)), 'image/webp', QUALIDADE_DO_FUNDO)
  })
}

/** `null` = a imagem não abriu. */
async function fundoDaMidia(midia: string): Promise<FundoDoMapa | null> {
  const original = await blobDaMidia(midia)
  const imagem = original === null ? null : await createImageBitmap(original).catch(() => null)
  if (original === null || imagem === null) return null
  const { largura, altura, ladoMaior } = medidasDoMapaNovo(imagem)
  const pequena = Math.max(imagem.width, imagem.height) < ladoMaior
  const blob = pequena ? await ampliada(imagem, ladoMaior) : original
  imagem.close()
  const extensao = pequena ? 'webp' : midia.slice(midia.lastIndexOf('.') + 1).toLowerCase()
  return { bytes: new Uint8Array(await blob.arrayBuffer()), extensao, largura, altura, ladoMaior }
}

/** Põe o mapa na pasta pedida (`null` = fora das pastas, ou seja, nada a fazer). */
async function porNaPasta(chave: string, pasta: PedidoDeMapa['pasta']): Promise<void> {
  if (pasta === null) return
  await mudarIndiceDasPastas((indice) => {
    if ('id' in pasta) return moverMapa(indice, chave, pasta.id)
    const nova = criarPasta(indice, pasta.nova)
    return moverMapa(nova.indice, chave, nova.pasta.id)
  })
}

/** Cria e salva o mapa. Devolve o motivo quando não deu; `null` = o mapa está no disco (também o que um pedido repetido já tinha feito). */
export async function fazerMapa({ chave, nome, pasta, fundo }: PedidoDeMapa): Promise<string | null> {
  try {
    const pastaDoMapa = await mapDirFor(chave)
    if (await exists(await join(pastaDoMapa, 'map.json'))) return null
    const imagem = fundo === null ? null : await fundoDaMidia(fundo)
    if (fundo !== null && imagem === null) return FUNDO_NAO_ABRIU
    const nomes = (await listSavedMaps()).map((mapa) => mapa.name)
    const { largura, altura } = imagem ?? medidasDoMapaNovo(null)
    const vazio = comMapaNovo(comForaDoChaoDeCenaNova(createEmptyMap(chave, uniqueMapName(sanitizeMapName(nome), nomes), largura, altura, CASA_DO_MAPA_NOVO)))
    const src = imagem === null ? null : (await importBackgroundBytes(imagem.bytes, imagem.extensao, pastaDoMapa, imagem.ladoMaior)).destPath
    // A pasta antes do mapa: se ela não gravar, não fica um mapa perdido fora do lugar, e o clique de novo recomeça.
    await porNaPasta(chave, pasta)
    await saveMapToAppData(src === null ? vazio : { ...vazio, background: { type: 'image', src } })
    return null
  } catch (erro) {
    return `Não deu para criar o mapa: ${motivoDaFalhaDeDisco(erro)}.`
  }
}
