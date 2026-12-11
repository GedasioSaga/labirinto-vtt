/** As props do acervo de tokens (Fase 3: saíram do TokenLibraryPanel.tsx, que as reexporta). */
import type { ItemDoAcervoNaTela, PastaDoAcervo } from '../../lib/tokenLibrary'
import type { LugaresDasFichas } from '../../lib/fichasNoAcervo'
import type { Personagem } from '../../lib/personagem'
import type { VidaDaFicha } from '../../lib/vidaDaFicha'
import type { AcoesDaFicha, ContagemNoMapa } from '../LinhaDaFichaNoAcervo'
import type { ArrastoDaLinha } from '../useArrastoDaLinha'

/**
 * NPCs NO ACERVO (21/11/2026): as fichas de NPC da aventura aberta, que o
 * acervo MOSTRA ao lado dos tokens do app (`lib/fichasNoAcervo.ts`). Ausente =
 * mapa sem aventura ou sem sistema: o acervo é só o dos tokens, como antes.
 */
export interface FichasDoAcervo {
  personagens: readonly Personagem[]
  lugares: LugaresDasFichas
  contagem: ContagemNoMapa
  /** A vida da ficha (atual e máximo efetivo); `null` = o sistema não tem vida com máximo. */
  vidaDe: (personagem: Personagem) => VidaDaFicha | null
  acoes: AcoesDaFicha
  arrasto: Pick<ArrastoDaLinha, 'casaNaTela' | 'tokenNaTela' | 'onSoltarNoMapa'>
  /** "+ NPC"; ausente = o sistema da aventura não está neste computador. */
  onNovoNpc?: () => void
  /** O aviso de uma vez só da migração; `null` = nada. */
  avisoDaMigracao: string | null
  onEntendi: () => void
  /** Cresce a cada "Mostrar no Acervo": abre e destaca a pasta NPCs. */
  pedidosDeMostrar: number
  /** O sistema da aventura: a ficha guardada numa peça só serve aqui se for dele. */
  sistemaId: string
  /** A ficha que a peça do acervo tem nesta aventura (decisão 9, ou o "Criar ficha"); `null` = nenhuma. */
  fichaDaPeca: (pecaId: string) => Personagem | null
  /** Clique na peça: abre a ficha dela; `false` = não tem ficha que sirva aqui (o painel oferece "Criar ficha"). */
  abrirFichaDaPeca: (item: ItemDoAcervoNaTela) => boolean
  /** "Criar ficha" da peça sem ficha; ausente = o sistema da aventura não está neste computador. */
  criarFichaDaPeca?: (item: ItemDoAcervoNaTela) => void
}

export interface TokenLibraryPanelProps {
  itens: readonly ItemDoAcervoNaTela[]
  /** Pastas da estante, na ordem do índice. */
  pastas: readonly PastaDoAcervo[]
  /** Frase de `listarAcervo` quando o acervo não pôde ser lido; `null` = tudo certo. */
  aviso: string | null
  /**
   * Há disco onde gravar as pastas? `false` no app aberto no navegador: lá o
   * acervo nem é oferecido, e um "+ Pasta" que só devolve erro seria uma
   * promessa falsa.
   */
  podeOrganizar: boolean
  /** Coloca uma cópia do item no mapa aberto, com o nome e a foto dele. */
  onPlace: (item: ItemDoAcervoNaTela) => void
  /**
   * O item foi ARRASTADO e solto neste ponto da tela (px de janela). Quem
   * monta a tela decide se ali é o mapa: devolve `true` quando pôs a ficha,
   * `false` quando o ponto não aceita (painel, barra) e nada acontece.
   */
  onDropOnMap: (item: ItemDoAcervoNaTela, clientX: number, clientY: number) => boolean
  /** Apaga do disco. O componente só chama depois da confirmação. */
  onDelete: (item: ItemDoAcervoNaTela) => void
  /** Cria a pasta com o nome digitado; vazio vira "Pasta nova" na gravação. */
  onCriarPasta: (nome: string) => void
  /** Põe o token na pasta `pasta`, ou fora de pasta com `null`. */
  onMover: (item: ItemDoAcervoNaTela, pasta: string | null) => void
  onRecolherPasta: (pasta: PastaDoAcervo, recolhida: boolean) => void
  /** Apaga só a pasta; o que está nela sobe um nível. Com conteúdo, só depois da confirmação. */
  onApagarPasta: (pasta: PastaDoAcervo) => void
  /** "Nova subpasta" no cabeçalho de uma pasta de cima. Ausente = sem o botão. */
  onCriarSubpasta?: (nome: string, dentroDe: string) => void
  fichas?: FichasDoAcervo
}
