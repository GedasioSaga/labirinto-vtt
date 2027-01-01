import { parteDe, type BibliotecaDeSons, type EfeitoDeSom, type ParteDosSons, type PastaDeSons } from '../../../lib/sons/biblioteca'
import { SONS_AINDA_LENDO, SONS_NAO_GRAVAVEIS, useBibliotecaDeSonsStore } from '../../../stores/bibliotecaDeSonsStore'

/*
 * A biblioteca de sons como a página Sons a mostra: o nome de cada parte, as
 * categorias de uma parte com a busca e os Favoritos, e a frase de quando a
 * loja não aceita mudança. Saiu do `PaginaSons.tsx` (Fase 3 da arrumação).
 */

/** A busca aparece na parte com mais sons que isto: com poucos, a lista inteira já cabe numa olhada. */
export const BUSCA_A_PARTIR_DE = 6
const CHAVE_SEM_CATEGORIA = 'sem-categoria'

export const NOME_DA_PARTE: Record<ParteDosSons, string> = { musicas: 'Músicas', efeitos: 'Efeitos sonoros' }

/** Uma categoria na tela: a pasta (ou nenhuma, "Sem categoria") e os sons dela que passam pela busca e pelos Favoritos. */
export interface GrupoDeSons {
  chave: string
  pasta: PastaDeSons | null
  efeitos: EfeitoDeSom[]
}

/** Para comparar na busca: sem acento, sem caixa, aparado ("taverna" acha "Tavérna"). */
function textoDeBusca(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim()
}

/** Esta categoria, se ela ainda existe e é desta parte; senão, nenhuma. */
export function categoriaQueServe({ pastas }: BibliotecaDeSons, pastaId: string | null, parte: ParteDosSons): PastaDeSons | null {
  return pastas.find((pasta) => pasta.id === pastaId && parteDe(pasta) === parte) ?? null
}

/** Quantos sons e favoritos cada parte tem (as abas e o filtro). */
export function contagemDasPartes(biblioteca: BibliotecaDeSons): Record<ParteDosSons, { sons: number; favoritos: number }> {
  const contagem = { musicas: { sons: 0, favoritos: 0 }, efeitos: { sons: 0, favoritos: 0 } }
  for (const efeito of biblioteca.efeitos) {
    const daParte = contagem[parteDe(efeito)]
    daParte.sons += 1
    if (efeito.favorito === true) daParte.favoritos += 1
  }
  return contagem
}

/**
 * As categorias de uma parte, na ordem: Sem categoria primeiro (é onde cai o
 * que acabou de entrar), depois as pastas pela ordem delas. Sem filtro, toda
 * categoria aparece, vazia ou não (as sugeridas ainda sem som incluídas), e
 * Sem categoria só com som. Com busca ou Favoritos, só as que têm o que
 * mostrar; a categoria cujo NOME casa com a busca mostra todos os sons dela.
 */
export function gruposDaParte(biblioteca: BibliotecaDeSons, parte: ParteDosSons, busca: string, soFavoritos: boolean): GrupoDeSons[] {
  const termo = textoDeBusca(busca)
  const filtrando = termo !== '' || soFavoritos
  const pastas = biblioteca.pastas.filter((pasta) => parteDe(pasta) === parte).sort((a, b) => a.ordem - b.ordem)
  const pastaCasa = new Set(termo === '' ? [] : pastas.filter((pasta) => textoDeBusca(pasta.nome).includes(termo)).map((pasta) => pasta.id))
  const efeitos = biblioteca.efeitos
    .filter((efeito) => {
      if (parteDe(efeito) !== parte || (soFavoritos && efeito.favorito !== true)) return false
      return termo === '' || textoDeBusca(efeito.nome).includes(termo) || (efeito.pastaId !== null && pastaCasa.has(efeito.pastaId))
    })
    .sort((a, b) => a.ordem - b.ordem)
  const grupos: GrupoDeSons[] = [
    { chave: CHAVE_SEM_CATEGORIA, pasta: null, efeitos: efeitos.filter((efeito) => efeito.pastaId === null) },
    ...pastas.map((pasta) => ({ chave: pasta.id, pasta, efeitos: efeitos.filter((efeito) => efeito.pastaId === pasta.id) })),
  ]
  return grupos.filter((grupo) => grupo.efeitos.length > 0 || (!filtrando && grupo.pasta !== null))
}

/**
 * Por que a loja não aceita mudança agora, na frase dela; `null` = aceita (a
 * recusa, então, foi do valor). O lápis diz isto DENTRO do diálogo: o aviso da
 * página fica atrás do modal.
 */
export function impedimentoDaLoja(): string | null {
  const { carregando, podeGravar } = useBibliotecaDeSonsStore.getState()
  if (carregando) return SONS_AINDA_LENDO
  return podeGravar ? null : SONS_NAO_GRAVAVEIS
}
