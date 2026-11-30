import { useEffect, useRef } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { guardarMidia, urlDaMidiaNoMestre } from '../../lib/midiaNoDisco'
import { descricaoDaPecaQueFalta, deslizantesDoPuzzle, idDoItemDaPecaQueFalta, nomeDaPecaQueFalta, pecaForaAtiva } from '../../puzzles/deslizantes/deslizantes'
import { pngDaPecaQueFalta } from '../../puzzles/deslizantes/raster'
import { descricaoDoEspelhoQueFalta, espelhoQueFalta, espelhosDoPuzzle, idDoItemDoEspelhoQueFalta, nomeDoEspelhoQueFalta } from '../../puzzles/espelhos/espelhos'
import { descricaoDoFusivelQueFalta, fiosDoPuzzle, fusivelQueFalta, idDoItemDoFusivelQueFalta, nomeDoFusivelQueFalta } from '../../puzzles/fios/fios'
import { pngDoSvg, svgDoEspelhoQueFalta, svgDoFusivelDeRosca, svgDoFusivelQueFalta } from '../../puzzles/pecaQueFaltaEmPng'
import { interruptoresDoPuzzle } from '../../puzzles/interruptores/interruptores'
import { descricaoDoFusivelDoPainel, encaixeDoFusivelDoPainel, idDoItemDoFusivelDoPainel, nomeDoFusivelDoPainel } from '../../puzzles/interruptores/fusivel'
import { CATEGORIA_DA_PECA_DE_PUZZLE, type Puzzle } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { naPastaDasPecas } from './relevoNoEditor'

/**
 * A PEÇA QUE FALTA NO EDITOR (29/11): com "Está fora: vira um item", a peça que
 * falta vira um item do acervo (categoria "Peça de puzzle", na pasta dela):
 * - nas deslizantes, a peça de baixo à direita da figura, com o PNG do mesmo
 *   pedaço e a moldura do material (`puzzles/deslizantes/raster.ts`);
 * - nos espelhos, o espelho de bronze ou de prata velha;
 * - nos fios (modo girar), o fusível de latão ou de ferro
 *   (`puzzles/pecaQueFaltaEmPng.ts`).
 * O id é fixo pelo que distingue a peça (`idDoItem...`): pôr de novo cai no
 * mesmo item, e o mestre o esconde no mapa como qualquer item (baú, chão, NPC).
 */

/** O item que a peça que falta vira: o id, o nome, a descrição e o PNG (feito só quando precisa). */
interface PecaParaOAcervo {
  itemId: string
  nome: string
  descricao: string
  png: () => Promise<Uint8Array>
}

/** A peça que falta do puzzle, se ela está fora; `null` = nada a pôr no acervo. */
function pecaQueFaltaDoPuzzle(puzzle: Puzzle): PecaParaOAcervo | null {
  const deslizantes = deslizantesDoPuzzle(puzzle)
  if (deslizantes !== null) {
    const itemId = pecaForaAtiva(deslizantes) ? idDoItemDaPecaQueFalta(deslizantes) : null
    if (itemId === null) return null
    const png = async () => pngDaPecaQueFalta(deslizantes, deslizantes.figura === 'imagem' && deslizantes.imagem !== null ? await urlDaMidiaNoMestre(deslizantes.imagem) : null)
    return { itemId, nome: nomeDaPecaQueFalta(deslizantes), descricao: descricaoDaPecaQueFalta(deslizantes), png }
  }
  const espelhos = espelhosDoPuzzle(puzzle)
  if (espelhos !== null) {
    if (espelhoQueFalta(espelhos) === null) return null
    return { itemId: idDoItemDoEspelhoQueFalta(espelhos), nome: nomeDoEspelhoQueFalta(espelhos), descricao: descricaoDoEspelhoQueFalta(espelhos), png: () => pngDoSvg(svgDoEspelhoQueFalta(espelhos.material)) }
  }
  const fios = fiosDoPuzzle(puzzle)
  if (fios !== null) {
    if (fusivelQueFalta(fios) === null) return null
    return { itemId: idDoItemDoFusivelQueFalta(fios), nome: nomeDoFusivelQueFalta(fios), descricao: descricaoDoFusivelQueFalta(fios), png: () => pngDoSvg(svgDoFusivelQueFalta(fios.material)) }
  }
  // O fusível de rosca do painel de lampiões (29/11).
  const interruptores = interruptoresDoPuzzle(puzzle)
  if (interruptores !== null) {
    if (encaixeDoFusivelDoPainel(interruptores) === null) return null
    return { itemId: idDoItemDoFusivelDoPainel(interruptores), nome: nomeDoFusivelDoPainel(interruptores), descricao: descricaoDoFusivelDoPainel(interruptores), png: () => pngDoSvg(svgDoFusivelDeRosca(interruptores.material)) }
  }
  return null
}

/** O id e o nome do item da peça que falta (o "Testar como jogador" a põe na mochila); `null` = nada está fora. */
export function itemDaPecaQueFalta(puzzle: Puzzle): { itemId: string; nome: string } | null {
  const falta = pecaQueFaltaDoPuzzle(puzzle)
  return falta === null ? null : { itemId: falta.itemId, nome: falta.nome }
}

/** Põe no acervo a peça que falta, se ainda não está lá. Devolve o nome dela se entrou (`null` = já estava); lança com a frase pronta. */
export async function garantirPecaQueFaltaNoAcervo(puzzle: Puzzle): Promise<string | null> {
  const falta = pecaQueFaltaDoPuzzle(puzzle)
  const noAcervo = () => useAcervoDeItensStore.getState().itens.some((item) => item.id === falta?.itemId)
  if (falta === null || noAcervo()) return null
  const imagem = await guardarMidia(await falta.png())
  // Outra gravação pode ter posto o mesmo item enquanto o PNG saía.
  if (noAcervo()) return null
  const base: ItemDoCatalogo = { id: falta.itemId, nome: falta.nome, imagem, descricao: falta.descricao, categoria: CATEGORIA_DA_PECA_DE_PUZZLE, preco: null, empilhavel: false }
  const lugar = naPastaDasPecas(base, useAcervoDeItensStore.getState().pastas)
  await useAcervoDeItensStore.getState().salvarItem(lugar.item, lugar.pastas)
  return falta.nome
}

/**
 * Sempre que a peça que falta muda (ligou "Está fora", outra figura, metal,
 * grade, modo ou imagem, o Desfazer, o puzzle aberto noutro computador), ela
 * entra no acervo se ainda não estiver. Espera o acervo poder gravar; o aviso
 * diz onde ela foi.
 */
export function useGarantirPecaQueFaltaNoAcervo(puzzle: Puzzle | null, avisar: (texto: string, tipo?: 'info' | 'error') => void): void {
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const atual = useRef({ puzzle, avisar })
  useEffect(() => {
    atual.current = { puzzle, avisar }
  })
  const chave = puzzle === null ? '' : (pecaQueFaltaDoPuzzle(puzzle)?.itemId ?? '')
  useEffect(() => {
    if (chave === '' || !podeGravar) return
    let vivo = true
    const agora = atual.current.puzzle
    if (agora === null) return
    garantirPecaQueFaltaNoAcervo(agora).then(
      (nome) => {
        if (vivo && nome !== null) atual.current.avisar(`"${nome}" foi para o acervo, na pasta Peça de puzzle. Esconda num baú, no chão ou com um NPC.`)
      },
      (erro: unknown) => {
        if (vivo) atual.current.avisar(`A peça que falta não entrou no acervo: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
      },
    )
    return () => {
      vivo = false
    }
  }, [chave, podeGravar])
}
