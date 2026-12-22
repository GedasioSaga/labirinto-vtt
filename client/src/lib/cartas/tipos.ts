/** BARALHOS E MESAS DE CARTAS (22/12/2026, item 43). Os baralhos moram na aventura; as mesas, na mesa da sala. Lidos em `lib/cartas/leitor.ts`. */

export type NaipeDeCarta = 'copas' | 'ouros' | 'espadas' | 'paus'

export type FiguraDaCarta =
  | { tipo: 'naipe'; naipe: NaipeDeCarta; /** "A", "10", "Q". */ valor: string }
  | { tipo: 'curinga' }
  /** `midia:<id>`, o mesmo caminho das outras imagens. */
  | { tipo: 'imagem'; imagem: string }
  | { tipo: 'texto'; texto: string }

export interface CartaDoBaralho {
  id: string
  nome: string
  figura: FiguraDaCarta
  /** Quantas iguais no monte, 2 a 20. Ausente = 1. */
  copias?: number
}

export interface Baralho {
  id: string
  nome: string
  /** O verso: cor `#rrggbb` ou `midia:<id>`. */
  verso: string
  cartas: CartaDoBaralho[]
}

/** Cada regra liga e desliga sozinha. Ausente no arquivo = o valor de `REGRAS_DE_FABRICA`. */
export interface RegrasDasCartas {
  jogadorCompra: boolean
  jogadorJoga: boolean
  jogadorDescarta: boolean
  jogadorPassa: boolean
  /** Os outros veem quantas cartas cada um tem. */
  mostraQuantas: boolean
  /** Monte vazio: o descarte volta embaralhado. */
  reembaralhaSozinho: boolean
  /** 0 = sem teto; senão 1 a 60. */
  maximoNaMao: number
}

export const REGRAS_DE_FABRICA: RegrasDasCartas = {
  jogadorCompra: true,
  jogadorJoga: true,
  jogadorDescarta: true,
  jogadorPassa: true,
  mostraQuantas: true,
  reembaralhaSozinho: true,
  maximoNaMao: 0,
}

/** Uma carta em jogo. `n` = número de sorteio NOVO sempre que ela volta a ficar escondida: não dá para segui-la. */
export interface CartaEmJogo {
  n: string
  /** O id da carta no baralho. */
  carta: string
}

export interface CartaNaMesa extends CartaEmJogo {
  aberta: boolean
  /** `playerId` de quem jogou; `null` = o mestre. */
  de: string | null
}

export interface MaoDeCartas {
  /** `playerId` da sessão. */
  dono: string
  /** O nome na hora, para religar depois de reabrir a sala. */
  nome: string
  cartas: CartaEmJogo[]
}

export interface MesaDeCartas {
  id: string
  /** Id de `Adventure.baralhos` ou de um baralho pronto (`pronto:52`, `pronto:54`, `pronto:40`). */
  baralhoId: string
  nome: string
  aberta: boolean
  monte: CartaEmJogo[]
  maos: MaoDeCartas[]
  /** A mão do mestre: nunca vai pela rede, nem a quantidade. */
  maoDoMestre: CartaEmJogo[]
  mesa: CartaNaMesa[]
  descarte: CartaEmJogo[]
  regras: RegrasDasCartas
}
