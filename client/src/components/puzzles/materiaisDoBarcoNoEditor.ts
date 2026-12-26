import { useEffect, useRef } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { guardarMidia } from '../../lib/midiaNoDisco'
import { barcoDoPuzzle, DESCRICAO_DO_MATERIAL, itemDoMaterial, materiaisDoPuzzle, materialDoItem } from '../../puzzles/barco/barco'
import { urlDoMaterial } from '../../puzzles/barco/imagens'
import { CATEGORIA_DA_PECA_DE_PUZZLE, type MaterialDoBarco, type Puzzle } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { naPastaDasPecas } from './relevoNoEditor'

/**
 * OS MATERIAIS DO ESTALEIRO NO ACERVO (25/12/2026): a tábua, o prego e os outros que o puzzle do barco pede viram itens do
 * acervo, que empilham. O id é fixo por material: outro puzzle usa os mesmos, e o mestre os esconde no mapa como qualquer
 * item. O que o mestre trocou por um item dele já está lá.
 */

/** Os materiais desenhados que este puzzle pede, sem repetir, com o nome que ele guarda. */
function materiaisDesenhados(puzzle: Puzzle): { material: MaterialDoBarco; nome: string }[] {
  const barco = barcoDoPuzzle(puzzle)
  if (barco === null) return []
  return materiaisDoPuzzle(barco).flatMap(({ itemId, nome }) => {
    const material = materialDoItem(itemId)
    return material === null ? [] : [{ material, nome }]
  })
}

const LUZ_EM_VOLTA = 'rgb(255 238 205 / 75%)'

async function pngDoMaterial(material: MaterialDoBarco): Promise<Uint8Array> {
  const imagem = new Image()
  imagem.src = urlDoMaterial(material)
  await imagem.decode()
  const canvas = document.createElement('canvas')
  canvas.width = imagem.naturalWidth
  canvas.height = imagem.naturalHeight
  const lapis = canvas.getContext('2d')
  if (lapis === null) throw new Error('não foi possível desenhar o material')
  // Uma luz fina em volta: o prego e a chapa são de ferro escuro, e a mochila também é escura.
  lapis.shadowColor = LUZ_EM_VOLTA
  lapis.shadowBlur = canvas.width * 0.05
  lapis.drawImage(imagem, 0, 0)
  lapis.shadowBlur = 0
  lapis.drawImage(imagem, 0, 0)
  const blob = await new Promise<Blob | null>((pronto) => canvas.toBlob(pronto, 'image/png'))
  if (blob === null) throw new Error('não foi possível desenhar o material')
  return new Uint8Array(await blob.arrayBuffer())
}

const noAcervo = (material: MaterialDoBarco): boolean => useAcervoDeItensStore.getState().itens.some((item) => item.id === itemDoMaterial(material))

/** Um por vez: cada gravação do acervo parte da anterior. Devolve os nomes dos que entraram. */
export async function garantirMateriaisNoAcervo(puzzle: Puzzle): Promise<string[]> {
  const entraram: string[] = []
  for (const { material, nome } of materiaisDesenhados(puzzle)) {
    if (noAcervo(material)) continue
    const imagem = await guardarMidia(await pngDoMaterial(material))
    // Outra gravação pode ter posto o mesmo item enquanto a imagem saía.
    if (noAcervo(material)) continue
    const base: ItemDoCatalogo = { id: itemDoMaterial(material), nome, imagem, descricao: DESCRICAO_DO_MATERIAL[material], categoria: CATEGORIA_DA_PECA_DE_PUZZLE, preco: null, empilhavel: true }
    const lugar = naPastaDasPecas(base, useAcervoDeItensStore.getState().pastas)
    await useAcervoDeItensStore.getState().salvarItem(lugar.item, lugar.pastas)
    entraram.push(nome)
  }
  return entraram
}

/** Sempre que a lista de materiais muda, os que faltam entram no acervo; o aviso diz onde foram. */
export function useGarantirMateriaisDoBarco(puzzle: Puzzle | null, avisar: (texto: string, tipo?: 'info' | 'error') => void): void {
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const atual = useRef({ puzzle, avisar })
  const fila = useRef<Promise<void>>(Promise.resolve())
  useEffect(() => {
    atual.current = { puzzle, avisar }
  })
  const chave = puzzle === null ? '' : materiaisDesenhados(puzzle).map(({ material }) => material).join(',')
  useEffect(() => {
    if (chave === '' || !podeGravar) return
    let vivo = true
    fila.current = fila.current.then(async () => {
      const agora = atual.current.puzzle
      if (!vivo || agora === null) return
      try {
        const nomes = await garantirMateriaisNoAcervo(agora)
        if (vivo && nomes.length > 0) atual.current.avisar(`No acervo, na pasta Peça de puzzle: ${nomes.join(', ')}. Espalhe pelo mapa: no chão, num baú ou com um NPC.`)
      } catch (erro) {
        if (vivo) atual.current.avisar(`Os materiais não entraram no acervo: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
      }
    })
    return () => {
      vivo = false
    }
  }, [chave, podeGravar])
}
