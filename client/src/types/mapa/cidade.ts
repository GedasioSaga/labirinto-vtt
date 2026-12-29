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

export interface CidadeDoMapa {
  /** Tamanho da casa da grade, em px, quando a cidade nasceu. */
  grade: number
  /** O próximo número livre, de casa ou de bairro. */
  proximo: number
  bairros: readonly BairroDoMapa[]
  casas: readonly CasaLeve[]
  quintal: readonly BlocoDoQuintal[]
}

/**
 * SÓ NO RECORTE DO JOGADOR: uma casa que ele conhece. `id` = o lugar dela no mapa. `c` = `[x, y, giro, modelo, pintura,
 * tinta]`: o que o telhado mostra, e nada além disso.
 */
export interface CasaVista {
  id: string
  c: readonly [x: number, y: number, giro: number, modelo: number, pintura: number, tinta: number]
}
