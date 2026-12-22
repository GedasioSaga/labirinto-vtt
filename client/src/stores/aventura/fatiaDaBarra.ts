/** Fatia da store da aventura: a BARRA DE ATALHOS do mestre (`lib/barraDoMestre/tipos.ts`). Muda o `adventure.json` (`structureDirty`), fora do Ctrl+Z da cena. */
import { lerBarra, lerCasaDaBarra } from '../../lib/barraDoMestre/leitor'
import type { CasaDaBarra, LugarNaBarra } from '../../lib/barraDoMestre/tipos'
import type { ContextoDaAventura } from './contexto'

export interface AcoesDaBarra {
  /** Põe na casa, trocando o que estava nela. O mapa sem aventura vira uma. `false` = casa torta, e nada mudou. */
  porNaBarra: (casa: CasaDaBarra) => boolean
  /** Devolve o que saiu, para o "Desfazer" do aviso; `null` = a casa já estava vazia. */
  tirarDaBarra: (pagina: number, casa: number) => CasaDaBarra | null
  /** Leva o atalho de uma casa para outra; o que estava lá vem para a de saída. */
  trocarNaBarra: (de: LugarNaBarra, para: LugarNaBarra) => void
}

const noLugar = (lugar: LugarNaBarra) => (casa: LugarNaBarra): boolean => casa.pagina === lugar.pagina && casa.casa === lugar.casa

export function criarFatiaDaBarra({ set, get }: ContextoDaAventura): AcoesDaBarra {
  const gravar = (casas: readonly CasaDaBarra[]): void => {
    const { adventure } = get()
    if (adventure === null) return
    // A leitura do arquivo põe as casas na ordem da barra e tira a vazia.
    const barra = lerBarra(casas)
    const { barra: _antes, ...semBarra } = adventure
    set({ adventure: barra === undefined ? semBarra : { ...adventure, barra }, structureDirty: true })
  }
  const casas = (): readonly CasaDaBarra[] => get().adventure?.barra ?? []

  return {
    porNaBarra: (casa) => {
      const lida = lerCasaDaBarra(casa)
      if (lida === null) return false
      if (get().adventure === null) get().virarAventura(null)
      if (get().adventure === null) return false
      gravar([...casas().filter((c) => !noLugar(lida)(c)), lida])
      return true
    },
    tirarDaBarra: (pagina, casa) => {
      const saiu = casas().find(noLugar({ pagina, casa }))
      if (saiu === undefined) return null
      gravar(casas().filter((c) => c !== saiu))
      return saiu
    },
    trocarNaBarra: (de, para) => {
      const levada = casas().find(noLugar(de))
      const trazida = casas().find(noLugar(para))
      const chegada = levada === undefined ? null : lerCasaDaBarra({ ...levada, pagina: para.pagina, casa: para.casa })
      if (levada === undefined || chegada === null || levada === trazida) return
      const volta = trazida === undefined ? [] : [{ ...trazida, pagina: levada.pagina, casa: levada.casa }]
      gravar([...casas().filter((c) => c !== levada && c !== trazida), chegada, ...volta])
    },
  }
}
