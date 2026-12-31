import { useEffect, useLayoutEffect, useReducer, useRef, useState, type RefObject } from 'react'
import type { ResolverDeImagem } from '../lib/midia'
import { movimentoReduzido } from '../lib/movimento'
import { misturar } from '../regras/loja/sorteio'
import { criarFotos } from './palco/fotos'
import { criarPalco, type Palco, type TelaDoPalco } from './palco/palco'
import { criarSom } from './palco/som'

/** Onde fica guardado que ela desligou o som da loja. */
export const SEM_SOM = 'loja.semSom'

interface ComoVive {
  tela: TelaDoPalco
  /** O endereço de uma imagem da mesa nesta página. */
  resolver: ResolverDeImagem
  /** O mesmo nas duas telas, para o lugar sair igual: o id do ponto. */
  pinId: string
  mudo: boolean
}

/**
 * Monta o palco dentro de `host` e o desmonta com a tela. `versao` cresce quando ele precisa ser mostrado de novo (a janela mudou de tamanho,
 * ela virou a página): quem usa põe `versao` nas dependências do efeito que o preenche.
 */
export function usePalco(host: RefObject<HTMLDivElement | null>, { tela, resolver, pinId, mudo }: ComoVive): { palco: Palco | null; versao: number } {
  const [palco, setPalco] = useState<Palco | null>(null)
  const [versao, refazer] = useReducer((n: number) => n + 1, 0)
  const mudoAgora = useRef(mudo)
  useEffect(() => {
    mudoAgora.current = mudo
  }, [mudo])
  useLayoutEffect(() => {
    const onde = host.current
    if (onde === null) return
    const fotos = criarFotos(resolver)
    const som = criarSom(fotos, () => mudoAgora.current)
    const novo = criarPalco({ tela, semente: misturar(pinId, 'loja'), fotos, som, calmo: movimentoReduzido, aoMudar: refazer })
    onde.append(novo.no)
    setPalco(novo)
    return () => {
      novo.fechar()
      som.fechar()
      fotos.fechar()
      novo.no.remove()
      setPalco(null)
    }
  }, [host, tela, resolver, pinId])
  return { palco, versao }
}
