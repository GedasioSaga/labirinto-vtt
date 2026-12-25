/** O desafio do mapa: o lugar, quem o chama e os dados dele (saíram do `types/map.ts`, Fase 3). */

import type { MinigameDoPino } from '../../minigames/tipos'
import type { ProgressoDoPuzzle } from '../../puzzles/tipos'
import type { Pin } from './pinos'
import type { NoPiso } from './pisos'

/**
 * DESAFIO (minigame fora do pino, pedido de 15/11/2026): onde ele fica. Num
 * PONTO do mapa (o selo de latão fica ali), num OBJETO (o selo vai com ele, e
 * o alcance é o contorno do objeto, como o do pino posto em cima dele) ou em
 * lugar NENHUM (não aparece no mapa: só começa quando o mestre convida).
 */
export type LugarDoDesafio = { tipo: 'ponto'; x: number; y: number } | { tipo: 'objeto'; propId: string } | { tipo: 'nenhum' }

export type TipoDoLugarDoDesafio = LugarDoDesafio['tipo']

/** Um dos outros pontos do puzzle de cooperação (`Desafio.outrosLugares`): o lugar e, num ponto, o piso dele. */
export interface OutroLugarDoDesafio {
  lugar: LugarDoDesafio
  piso?: number
}

/** A ficha de quem chama para o desafio (`Desafio.quem`). */
export interface QuemChamaODesafio {
  nome: string
  tokenId?: string
  acervoId?: string
}

/**
 * DESAFIO: um minigame com lugar próprio, independente dos pinos (a página
 * Jogos do livro do mestre). No mapa é um selo de latão em losango. Nada
 * daqui vai ao jogador como está: o recorte (`lib/fogFilter.ts`) manda só o
 * selo, como o pino de minigame de antes (`lib/desafios.ts` → `pinoDoDesafio`).
 */
export interface Desafio extends NoPiso {
  id: string
  /**
   * O nome do mestre ("Pesca no cais"): lista, ficha e rótulo do selo. Nunca vai ao jogador.
   * Sem `nomeProprio`, é o NOME AUTOMÁTICO (`nomeAutomatico` em `lib/desafios.ts`), refeito a
   * cada mudança do jogo, da cena ou de quem chama; continua gravado por extenso, e o app de antes lê igual.
   */
  nome: string
  /**
   * O mestre escreveu o nome (editor de desafio aprovado em 21/11/2026): ele fica, troque o jogo
   * ou quem chama. Ausente = o nome segue o jogo. Campo novo e opcional; a versão do arquivo não muda.
   */
  nomeProprio?: true
  /**
   * QUEM CHAMA, escolhido de uma ficha (editor de 21/11/2026, decisão 6): o boneco desta cena
   * (`tokenId`) ou a ficha do acervo (`acervoId`), com o nome dela. Ausente = vale o `minigame.npc`,
   * como "só um nome" (o mapa de antes). O `npc` continua gravado igual, e o app de antes abre o mapa.
   * Nunca vai ao jogador: ele recebe só o nome, pelo `npc` do convite e do cartão.
   */
  quem?: QuemChamaODesafio
  lugar: LugarDoDesafio
  /** O jogo e os campos dele (quem desafia, fala, música, dificuldade...), como o pino gravava. */
  minigame: MinigameDoPino
  /**
   * Da dança e do puzzle: a parede-porta deste mapa que abre quando todos
   * passam (dança) ou quando o puzzle é resolvido. Nunca vai ao jogador.
   */
  portaLigada?: string
  /**
   * Só no PUZZLE DO BARCO em Melhorar (25/12/2026): a ficha deste mapa que é o barco. A melhoria pronta vale nela
   * (`puzzles/barco/noMapa.ts`). Ausente = só o desenho e o desfecho. Nunca vai ao jogador.
   */
  barcoLigado?: string
  /**
   * Só no puzzle de COOPERAÇÃO EM DOIS LUGARES (28/11/2026): os outros pontos
   * do mapa ligados a este mesmo puzzle, em ordem (o ponto 2 e o ponto 3); o
   * ponto 1 é o `lugar`. Cada um ganha um selo próprio (`pinosDosDesafios`, id
   * `idDoSeloDoPonto` em `lib/desafios.ts`) e só obedece a quem o alcança.
   * Moram aqui, e não no puzzle, porque são do mapa (a cópia que volta do
   * modelo não os apaga). Ausente = nenhum marcado. Nunca vai ao jogador.
   */
  outrosLugares?: OutroLugarDoDesafio[]
  /**
   * O TAMANHO DO SELO no mapa (pedido de 21/11/2026: "aumentar e diminuir de
   * tamanho"), em vezes o padrão, na faixa do tamanho do pino (`Pin.escala`):
   * o selo é o pino derivado. Ausente = o de antes, e o mapa velho abre igual
   * (`tamanhoDoSelo` em `lib/desafios.ts`).
   */
  tamanho?: number
  /**
   * O GIRO DO SELO no mapa, em graus (pedido de 21/11/2026: "e até o ângulo"),
   * na faixa (−180°, 180°]. Ausente = 0: o mapa velho abre igual. O pino
   * derivado o leva em `Pin.anguloDoSelo`.
   */
  angulo?: number
  /**
   * Só com `minigame.jogo === 'puzzle'`: o que os jogadores já puseram, de
   * todos (plano dos puzzles, §1.2). Fica FORA da configuração para que editar
   * a cópia ou o Ctrl+Z do mestre não o apaguem: o patch do desafio não o toca
   * (`lib/desafios.ts`), e quem o grava é o caminho do jogador
   * (`mapaComProgressoDoPuzzle`), em todo passo do desfazer. Ausente = ninguém
   * mexeu. Nunca vai ao jogador como está: ele recebe a `VistaDoPuzzle`.
   */
  progressoDoPuzzle?: ProgressoDoPuzzle
  /**
   * Veio de um pino ▷ (migração de `lib/mapFile.ts`): o pino inteiro de antes,
   * menos o desafio, que mora em `minigame`. Guarda o que o pino tinha e o
   * desafio não tem (descrição, imagem, só de perto, marco, oculto, segredo,
   * camada...), para nada se perder e o jogador ver o mesmo cartão. O id do
   * desafio é o do pino: "Quem vê" e o que o jogador lembra seguem valendo.
   */
  eraPino?: Pin
}
