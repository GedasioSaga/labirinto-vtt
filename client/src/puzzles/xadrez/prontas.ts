import type { MarcaDoXadrez, ObjetivoDoXadrez, PecaDoXadrez, RegrasDoXadrez } from '../tipos'

/**
 * AS POSIÇÕES PRONTAS DO XADREZ (29/11, 4ª leva): problemas nossos, achados
 * por busca e conferidos pelo teste (o mínimo de cada uma e que só um primeiro
 * lance resolve no mínimo). O mestre parte de uma delas e mexe à mão; a
 * primeira de cada objetivo é a reserva quando a posição montada não presta.
 */
export interface PosicaoPronta {
  id: string
  nome: string
  objetivo: ObjetivoDoXadrez
  lado: number
  pecas: readonly PecaDoXadrez[]
  marcas: readonly MarcaDoXadrez[]
  /** As regras com que a busca a conferiu; ausente = as recomendadas (passo duplo, en passant, roque e promoção à escolha). */
  regras?: RegrasDoXadrez
  /** O mate mais longo da busca (ausente = 3). */
  mateAte?: number
}

type Atalho = readonly [casa: number, cor: 'b' | 'p', tipo: PecaDoXadrez['tipo']]

function pecas(lista: readonly Atalho[]): PecaDoXadrez[] {
  return lista.map(([casa, cor, tipo]) => ({ casa, cor: cor === 'b' ? 'branca' : 'preta', tipo }))
}

export const POSICOES_PRONTAS: readonly PosicaoPronta[] = [
  // Mate em 2 (6 x 6): o primeiro lance é do rei, quieto; as torres fecham a escada depois.
  { id: 'escada', nome: 'Escada de torres', objetivo: 'mate', lado: 6, pecas: pecas([[7, 'p', 'peao'], [15, 'b', 'torre'], [18, 'b', 'rei'], [26, 'p', 'rei'], [35, 'b', 'torre']]), marcas: [] },
  // Mate em 1 (5 x 5): para aprender a mesa.
  { id: 'canto', nome: 'O canto', objetivo: 'mate', lado: 5, pecas: pecas([[0, 'b', 'bispo'], [6, 'b', 'torre'], [9, 'p', 'cavalo'], [17, 'b', 'rei'], [20, 'p', 'rei']]), marcas: [] },
  // Mate em 2 (6 x 6): o rei abre caminho; o bispo, o cavalo e o peão fazem a rede.
  { id: 'ponte', nome: 'A ponte do bispo', objetivo: 'mate', lado: 6, pecas: pecas([[2, 'p', 'peao'], [3, 'p', 'rei'], [6, 'b', 'rei'], [14, 'b', 'bispo'], [15, 'b', 'cavalo'], [17, 'b', 'peao']]), marcas: [] },
  // Mate em 2 (8 x 8): o rei se aproxima em silêncio e a dama com o cavalo fecham.
  { id: 'cerco', nome: 'Cerco da dama', objetivo: 'mate', lado: 8, pecas: pecas([[5, 'p', 'rei'], [9, 'b', 'dama'], [24, 'b', 'cavalo'], [30, 'b', 'rei'], [40, 'p', 'torre'], [41, 'p', 'peao']]), marcas: [] },
  // Mate em 3 (5 x 5): dama e rei contra o rei e um peão.
  // A promoção à escolha fica desligada aqui: com ela, o peão preto vira cavalo no fim e o mate em 3 some.
  { id: 'emboscada', nome: 'Emboscada', objetivo: 'mate', lado: 5, pecas: pecas([[10, 'p', 'rei'], [14, 'p', 'peao'], [17, 'b', 'dama'], [22, 'b', 'rei']]), marcas: [], regras: { passoDuplo: true, enPassant: true, roque: true } },
  // As regras de 30/11, achadas pela busca (cada uma com uma chave só):
  // Mate em 3 (6 x 6): a chave é o roque pequeno; sem o roque não há mate em 3.
  { id: 'roque', nome: 'O rei que se esconde', objetivo: 'mate', lado: 6, pecas: pecas([[8, 'b', 'cavalo'], [23, 'p', 'rei'], [29, 'b', 'peao'], [32, 'b', 'rei'], [35, 'b', 'torre']]), marcas: [] },
  // Mate em 2 (5 x 5): o peão chega ao fim e vira torre (como dama, o mate leva 3).
  { id: 'promocao', nome: 'A escolha do peão', objetivo: 'mate', lado: 5, pecas: pecas([[6, 'p', 'rei'], [8, 'b', 'peao'], [13, 'b', 'rei'], [20, 'b', 'torre']]), marcas: [] },
  // Mate em 4 (5 x 5): torre, cavalo e rei, com a busca funda.
  { id: 'quatro', nome: 'Quatro passos', objetivo: 'mate', lado: 5, pecas: pecas([[1, 'b', 'cavalo'], [7, 'b', 'torre'], [16, 'p', 'rei'], [19, 'b', 'rei']]), marcas: [], mateAte: 4 },
  // Marcas (5 x 5, 5 lances): o cavalo atravessa entre duas sentinelas.
  { id: 'travessia', nome: 'Travessia do cavalo', objetivo: 'marcas', lado: 5, pecas: pecas([[3, 'p', 'torre'], [9, 'b', 'cavalo'], [19, 'p', 'bispo']]), marcas: [{ casa: 14, tipo: 'cavalo' }] },
  // Marcas (6 x 6, 7 lances): a torre e o cavalo trocam de lado sob a guarda da torre e do bispo pretos.
  { id: 'ronda', nome: 'Ronda', objetivo: 'marcas', lado: 6, pecas: pecas([[5, 'p', 'torre'], [10, 'b', 'cavalo'], [17, 'b', 'torre'], [35, 'p', 'bispo']]), marcas: [{ casa: 8, tipo: 'torre' }, { casa: 29, tipo: 'cavalo' }] },
  // Marcas (6 x 6, 11 lances): três peças, cada uma para a sua marca.
  { id: 'guarda', nome: 'Guarda tripla', objetivo: 'marcas', lado: 6, pecas: pecas([[2, 'b', 'bispo'], [5, 'b', 'rei'], [12, 'b', 'cavalo'], [16, 'p', 'cavalo'], [18, 'p', 'torre']]), marcas: [{ casa: 0, tipo: 'rei' }, { casa: 13, tipo: 'cavalo' }, { casa: 33, tipo: 'bispo' }] },
  // Marcas com as sentinelas andando (5 x 5, 6 lances): paradas, os bispos fecham a marca para sempre; é preciso atraí-los para longe.
  { id: 'patrulha', nome: 'Patrulha', objetivo: 'marcas', lado: 5, pecas: pecas([[1, 'p', 'bispo'], [18, 'p', 'bispo'], [23, 'b', 'cavalo']]), marcas: [{ casa: 13, tipo: 'cavalo' }], regras: { passoDuplo: true, enPassant: true, roque: true, promocao: 'escolha', sentinelasAndam: true } },
]

/** O mínimo de cada pronta, como a busca deu (o teste confere). */
export const MINIMO_DAS_PRONTAS: Readonly<Record<string, number>> = { escada: 2, canto: 1, ponte: 2, cerco: 2, emboscada: 3, roque: 3, promocao: 2, quatro: 4, travessia: 5, ronda: 7, guarda: 11, patrulha: 6 }
