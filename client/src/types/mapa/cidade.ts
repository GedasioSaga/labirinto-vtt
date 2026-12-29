/**
 * A CIDADE DE CASAS LEVES (P30): bairros contornados na tela, cada um com centenas de telhados. A casa leve não é região
 * nem parede: é uma tupla curta, e quem a transforma em parede, em telhado ou em recusa são as contas de `regras/cidade/`.
 * Medida em casas da grade em que a cidade nasceu (`grade`), para mudar o quadriculado do mapa não encolher casa nenhuma.
 */

/** As escolhas do cartão do bairro. `aperto`, `torto` e `tamanho` vão de 0 a 1. */
export interface EscolhasDoBairro {
  aperto: number
  torto: number
  tamanho: number
  /** Caminhos de terra pelo meio do quarteirão. */
  becos: boolean
  /** Largo calçado onde sobra espaço; sem ele, vira pomar. */
  patio: boolean
  /** Roças, capões e uma linha de árvores no capim livre em volta. Ausente = desligado; no gesto que cria o bairro, ausente = o bairro longe de tudo liga. */
  campo?: boolean
}

export type PaletaDoBairro = 'barro' | 'vinho' | 'ardosia' | 'musgo' | 'palha'

/**
 * `[n, x, y, giro, modelo, pintura, cor, bairro, marcas]`. `n` nunca se repete na cena. A frente é o lado +y da casa sem
 * giro. `marcas` diferente de zero = casa mexida à mão: o bairro que se refaz nunca a tira do lugar.
 */
export type CasaLeve = readonly [n: number, x: number, y: number, giro: number, modelo: number, pintura: number, cor: number, bairro: number, marcas: number]

/** O lote de uma casa apagada: `[x, y, giro, frente, fundo]`. Fica vazio até o mestre encher os vazios. */
export type LoteVazio = readonly [x: number, y: number, giro: number, frente: number, fundo: number]

/** Uma rua que o bairro criou: `[id da peça de chão, chave do sorteio, assinatura]`. Mudou a assinatura, o mestre mexeu: a rua é dele. */
export type RuaDoBairro = readonly [id: string, chave: number, assinatura: string]

export interface BairroDoMapa {
  id: number
  /** Só o mestre vê. */
  nome?: string
  /** Em casas da grade da cidade. */
  contorno: readonly (readonly [number, number])[]
  semente: number
  escolhas: EscolhasDoBairro
  paleta: PaletaDoBairro
  vazios: readonly LoteVazio[]
  ruasDele: readonly RuaDoBairro[]
}

/** Os fundos das casas (pátio, puxado, horta, copa) de um quadrado de 16 x 16 casas. `id` = `coluna,linha`; `p` = as peças em base64 (`regras/cidade/blocoDoQuintal.ts`). */
export interface BlocoDoQuintal {
  id: string
  p: string
}

/**
 * A casa que o mestre abriu: virou sala de verdade no mapa (região, paredes e móveis) e saiu de `casas`. `c` é o telhado
 * que ela era: com ele `regras/cidade/abertas.ts` a fecha de volta para a mesa e para as contas do bairro.
 */
export interface CasaAberta {
  readonly c: CasaLeve
  /** O id da sala (`Region`) que ela virou. */
  readonly sala: string
  /** Os ids do que já estava em cima do telhado quando ele a abriu. É da rua, não da casa: a mesa segue vendo como via. */
  readonly jaEstavam?: readonly string[]
  /** O mestre cobriu os cômodos com o telhado de novo. Só muda o desenho dele. */
  readonly telhado?: 'fechado'
  /** A mesa já viu por dentro: não volta a ser só telhado para ela. */
  readonly mostrada?: true
}

export interface CidadeDoMapa {
  /** Tamanho da casa da grade, em px, quando a cidade nasceu. */
  grade: number
  /** O próximo número livre, de casa ou de bairro. */
  proximo: number
  bairros: readonly BairroDoMapa[]
  casas: readonly CasaLeve[]
  quintal: readonly BlocoDoQuintal[]
  /** Ausente = nenhuma casa aberta. Nunca vai à mesa: `mapaDaMesa` troca cada uma pelo telhado ou pela sala. */
  abertas?: readonly CasaAberta[]
}

/**
 * SÓ NO RECORTE DO JOGADOR: uma casa que ele conhece. `id` = o lugar dela no mapa. `c` = `[x, y, giro, modelo, pintura,
 * tinta]`: o que o telhado mostra, e nada além disso.
 */
export interface CasaVista {
  id: string
  c: readonly [x: number, y: number, giro: number, modelo: number, pintura: number, tinta: number]
}
