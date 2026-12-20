/**
 * AS PEÇAS DA T1b (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seções 3 e 6): o estado Esgoto, a lista
 * de efeitos de uma válvula (a automação dos acionáveis) e os puzzles de tela e de encaixe, montados por script. Só
 * peças que o app já tem: `novoDesafio`, `puzzleDoModelo`, `combinacaoPadrao`, `giratoriasPadrao` e o tipo
 * `AutomacaoDoAcionavel`. Coordenadas em casas. Sem texto de história: os puzzles saem sem inscrição nem desfecho.
 */
import { adicionarDesafio, novoDesafio } from '../../src/lib/desafios'
import { combinacaoPadrao } from '../../src/puzzles/combinacao'
import { giratoriasPadrao } from '../../src/puzzles/giratorias/giratorias'
import { puzzleDoModelo } from '../../src/puzzles/padroes'
import type { EncaixeDoPuzzle, Puzzle } from '../../src/puzzles/tipos'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData } from '../../src/types/map'
import { px } from './geometria'

export const ESTADO_ESGOTO = 'estado-esgoto'
export const ESGOTO_PARADO = 'Parado'
export const ESGOTO_FUNCIONANDO = 'Funcionando'
export const ESTADO_DO_ESGOTO = { id: ESTADO_ESGOTO, nome: 'Esgoto', valores: [ESGOTO_PARADO, ESGOTO_FUNCIONANDO], atual: ESGOTO_PARADO }

/** A frase que a jogadora lê ao tocar a válvula com o esgoto parado (a pista de que falta o eixo). */
export const FRASE_EMPERRADA = 'Emperrada. O eixo-mestre está parado.'

/** Quantas engrenagens o eixo pede (plano 10, seção 3: 6). */
export const ENGRENAGENS = 6
/** O id do item de cada engrenagem: o encaixe do eixo compara a vaga da mochila por ele (`puzzles/doMotor/encaixes.ts`). */
export const itemDaEngrenagem = (n: number): string => `engrenagem-do-eixo-${n}`

export const efeitoNivel = (alvo: string, valor: 'alta' | 'baixa'): EfeitoDaAutomacao => ({ tipo: 'nivel', ligado: true, alvo, valor })
export const efeitoEstado = (alvo: string, valor: string): EfeitoDaAutomacao => ({ tipo: 'estado', ligado: true, alvo, valor })
export const efeitoPorta = (alvo: string, valor: 'abrir' | 'fechar' | 'trancar' | 'destrancar'): EfeitoDaAutomacao => ({ tipo: 'porta', ligado: true, alvo, valor })

/**
 * A lista de uma válvula do esgoto: a jogadora toca sozinha (`perguntar: false` do plano), de perto, e puxar de novo
 * volta tudo. Com `travadaNoParado`, emperra enquanto o Esgoto estiver Parado e diz por quê a quem tocou.
 */
export function automacaoDaValvula(efeitos: EfeitoDaAutomacao[], travadaNoParado = true): AutomacaoDoAcionavel {
  const emperrada = { ligada: true, quando: { tipo: 'estado' as const, estadoId: ESTADO_ESGOTO, valor: ESGOTO_PARADO }, frase: FRASE_EMPERRADA, fraseAoJogador: true }
  return { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, ...(travadaNoParado ? { emperrada } : {}), efeitos }
}

/** O puzzle sem texto e com a moldura Porta: só com ela o resolvido abre a porta ligada (`visualEhPorta`). */
function semTextoEComPorta(puzzle: Puzzle, nome: string): Puzzle {
  if (puzzle.visual.tipo !== 'modelo') throw new Error('o puzzle de base não é de modelo')
  return {
    ...puzzle,
    nome,
    nomePublico: '',
    visual: { ...puzzle.visual, inscricao: '', moldura: 'porta' },
    dica: { tipo: 'texto', texto: '' },
    desfecho: { ...puzzle.desfecho, texto: '', abrePorta: true },
  }
}

/** O EIXO-MESTRE: 6 encaixes em fila, cada um só aceita a engrenagem do número dele (regra Lugar certo). */
export function puzzleDoEixo(): Puzzle {
  const base = puzzleDoModelo('altar')
  const encaixes: EncaixeDoPuzzle[] = Array.from({ length: ENGRENAGENS }, (_, i) => ({
    id: `e${i + 1}`,
    x: 20 + i * 12,
    y: 45,
    t: 7.5,
    forma: 'redondo',
    jeito: 'peca',
    itemId: itemDaEngrenagem(i + 1),
  }))
  return { ...semTextoEComPorta(base, 'Eixo-mestre'), regra: 'lugarCerto', encaixes }
}

/** Puzzle de tela de rodas de números (a Combinação do app), com a resposta dada. */
export function puzzleDeNumeros(nome: string, resposta: number[]): Puzzle {
  const base = puzzleDoModelo('cofre')
  const combinacao = combinacaoPadrao('numeros')
  if (combinacao.forma !== 'numeros') throw new Error('combinação de números')
  return { ...semTextoEComPorta(base, nome), futuro: { ...combinacao, resposta: [...resposta] } }
}

/** Puzzle de tela de anéis giratórios (os canos que giram), com o embaralho fixo (mesma semente = mesmo puzzle). */
export function puzzleDeAneis(nome: string, embaralho: number): Puzzle {
  return { ...semTextoEComPorta(puzzleDoModelo('cofre'), nome), futuro: giratoriasPadrao(embaralho) }
}

/** Puzzle de tela de qualquer mecânica do app (`futuro`), sem texto e com a moldura Porta (T2: fusíveis e fios). */
export function puzzleComFuturo(nome: string, futuro: NonNullable<Puzzle['futuro']>): Puzzle {
  return { ...semTextoEComPorta(puzzleDoModelo('cofre'), nome), futuro }
}

/** Um desafio de puzzle num ponto do mapa (o selo), que abre `portaLigada` quando resolvido. */
export function comDesafioDePuzzle(mapa: MapData, id: string, puzzle: Puzzle, x: number, y: number, portaLigada: string): MapData {
  const base = novoDesafio(id, 'puzzle', { tipo: 'ponto', x: px(x), y: px(y) })
  if (base.minigame.jogo !== 'puzzle') throw new Error('o desafio novo não é de puzzle')
  if (!mapa.walls.some((w) => w.id === portaLigada && w.door)) throw new Error(`porta ${portaLigada} não existe`)
  return adicionarDesafio(mapa, { ...base, nome: puzzle.nome, nomeProprio: true, minigame: { ...base.minigame, puzzle }, portaLigada })
}
