import { create } from 'zustand'

/**
 * LIVRO DO MESTRE (fatia 2 do design consolidado, docs/design/consolidado/PLANO.md):
 * qual página está aberta (Ficha, Cena, Aventura, Acervo), se a página está
 * recolhida para dentro da lombada e se o campo do "+ Token" está aberto. Vale
 * enquanto o app está aberto, como no protótipo; nada disso vai para o disco.
 */

/**
 * `roteiro` só existe com a chave do Prelúdio ligada (`preludio/roteiro/RoteiroNoLivro.tsx`).
 * `jogos` é a página dos desafios (minigames fora do pino, `components/livro/PaginaJogos.tsx`).
 * `documentos` é a biblioteca "Documentos" (`components/livro/PaginaDocumentos.tsx`).
 * `populacao` é a aba População da campanha (Cidade viva B3, `components/populacao/PaginaPopulacao.tsx`).
 */
export type PaginaDoMestre = 'ficha' | 'cena' | 'aventura' | 'acervo' | 'jogos' | 'documentos' | 'populacao' | 'roteiro'

/** As partes do Acervo a que o botão de uma frase leva (`components/livro/irPara.ts`). */
export type ParteQueSePede = 'itens' | 'jeitos'

/**
 * A preferência "Categorias do painel" (esconder Aventura e Esta cena com uma
 * ferramenta na mão) se aposentou: cada grupo tem a sua página agora. Quem a
 * tinha salva não quebra nada (ninguém mais lê a chave); ela só sai do aparelho.
 */
export const CHAVE_APOSENTADA_CATEGORIAS = 'lb-categorias-so-sem-selecao'

export function esquecerPreferenciaAposentada(armazem: Pick<Storage, 'removeItem'> | null): void {
  if (armazem === null) return
  try {
    armazem.removeItem(CHAVE_APOSENTADA_CATEGORIAS)
  } catch {
    // Storage bloqueado: a chave fica lá, sem efeito nenhum.
  }
}

function armazemDoNavegador(): Pick<Storage, 'removeItem'> | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

esquecerPreferenciaAposentada(armazemDoNavegador())

interface LivroDoMestreState {
  pagina: PaginaDoMestre
  recolhido: boolean
  novoTokenAberto: boolean
  /**
   * A última troca de página veio do ponteiro num marcador: só ela anima (a
   * fita desliza, a folha assenta). Pelo teclado ou puxada pela ferramenta e
   * pela seleção, a troca é na hora.
   */
  trocaAnimada: boolean
  /**
   * O cartão aberto em ficha própria na página Ficha (fatia 9): de qual item
   * e qual cartão ("anda", "luzes"). Como o `E.sub` do protótipo, cai a
   * cada gesto que puxa a página (selecionar, armar, trocar de página, "+ Token").
   */
  subFicha: { item: string; cartao: string } | null
  /**
   * A zona que a aba População deve abrir (Cidade viva, parte 6, fatia c): o "Abrir na População" da sala grava o id; a
   * aba escolhe a cidade dela, abre a zona e limpa (`zonaAtendida`). `null` = nada pedido.
   */
  zonaPedida: string | null
  /** Abre a página pedida e tira a página de dentro da lombada, se estava recolhida. */
  abrirPagina: (pagina: PaginaDoMestre, animada?: boolean) => void
  /** A ficha recolhível (`FichaDaPagina`, pelo id) a que um botão de outro lugar leva: ela abre, vem à vista e limpa (`fichaAtendida`). */
  fichaPedida: string | null
  abrirNaPagina: (pagina: PaginaDoMestre, ficha: string) => void
  fichaAtendida: () => void
  /** "Abrir na População": a página População, aberta, com a zona pedida. */
  abrirZonaNaPopulacao: (zonaId: string) => void
  zonaAtendida: () => void
  /** "Abrir na População" do cartão da sala que é casa: a página População com a casa desta Sala aberta. */
  casaPedida: string | null
  abrirCasaNaPopulacao: (salaId: string) => void
  casaAtendida: () => void
  /** "Abrir os Itens" e "Abrir os Jeitos": a parte que a página Acervo deve mostrar; ela a mostra e limpa (`parteAtendida`). */
  parteDoAcervo: ParteQueSePede | null
  abrirNoAcervo: (parte: ParteQueSePede, animada?: boolean) => void
  parteAtendida: () => void
  setRecolhido: (recolhido: boolean) => void
  /** O "+ Token": a página Ficha, aberta, com o campo do nome. */
  abrirNovoToken: () => void
  fecharNovoToken: () => void
  abrirSubFicha: (item: string, cartao: string) => void
  fecharSubFicha: () => void
}

export const useLivroDoMestreStore = create<LivroDoMestreState>((set) => ({
  pagina: 'ficha',
  recolhido: false,
  novoTokenAberto: false,
  trocaAnimada: false,
  subFicha: null,
  zonaPedida: null,
  abrirPagina: (pagina, animada = false) => set({ pagina, recolhido: false, trocaAnimada: animada, subFicha: null }),
  fichaPedida: null,
  abrirNaPagina: (pagina, ficha) => set({ pagina, recolhido: false, trocaAnimada: false, subFicha: null, fichaPedida: ficha }),
  fichaAtendida: () => set({ fichaPedida: null }),
  abrirZonaNaPopulacao: (zonaId) => set({ pagina: 'populacao', recolhido: false, trocaAnimada: false, subFicha: null, zonaPedida: zonaId }),
  zonaAtendida: () => set({ zonaPedida: null }),
  casaPedida: null,
  abrirCasaNaPopulacao: (salaId) => set({ pagina: 'populacao', recolhido: false, trocaAnimada: false, subFicha: null, casaPedida: salaId }),
  casaAtendida: () => set({ casaPedida: null }),
  parteDoAcervo: null,
  abrirNoAcervo: (parte, animada = false) => set({ pagina: 'acervo', recolhido: false, trocaAnimada: animada, subFicha: null, parteDoAcervo: parte }),
  parteAtendida: () => set({ parteDoAcervo: null }),
  setRecolhido: (recolhido) => set({ recolhido }),
  abrirNovoToken: () => set({ pagina: 'ficha', recolhido: false, novoTokenAberto: true, trocaAnimada: false, subFicha: null }),
  fecharNovoToken: () => set({ novoTokenAberto: false }),
  abrirSubFicha: (item, cartao) => set({ subFicha: { item, cartao } }),
  fecharSubFicha: () => set({ subFicha: null }),
}))
