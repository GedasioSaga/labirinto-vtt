/**
 * A GAVETA E O ARMÁRIO no contrato dos jogos de abrir (29/12/2026): os móveis de escritório com "Guarda itens". Sem partida
 * (`semPartida`), como o cofre, e com o tempo e o som dele: só muda o que se abre.
 */
import { SEM_ENTRADA, type JogoDeAbrir, type OpcoesDeDesenho } from '../abrir/tipos'
import { COR } from '../abrir/desenho'
import { abertura, amostra, criar, eventos, fim, passo, progresso, tempo, type Estado } from '../cofre/sim'
import { DURACAO_SEQUENCIA, GANHO, SEQUENCIA, tocar } from '../cofre/som'
import { BOCA_DA_GAVETA, BOCA_DO_ARMARIO, desenharArmario, desenharGaveta } from './arte'

interface Movel {
  id: 'gaveta' | 'armario'
  nome: string
  instrucao: string
  objetivo: string
  boca: readonly [number, number]
  desenhar: (g: CanvasRenderingContext2D, e: Readonly<Estado>, op: OpcoesDeDesenho) => void
}

function movel({ id, nome, instrucao, objetivo, boca, desenhar }: Movel): JogoDeAbrir<Estado> {
  return {
    id,
    nome,
    semPartida: true,
    instrucao,
    objetivo,
    // Parede à esquerda do móvel, longe do vão.
    areaDaDica: [4, 4, 68, 40],
    teclas: {},
    grafico: [{ chave: 'abertura', rotulo: nome, min: 0, max: 1, cor: COR.latao }],
    ganho: GANHO,
    boca,
    sequencia: SEQUENCIA,
    duracaoSequencia: DURACAO_SEQUENCIA,
    criar,
    passo,
    eventos,
    tempo,
    fim,
    progresso,
    abertura,
    amostra,
    desenhar,
    alvoEm: () => -1,
    tocar,
    roboHumano: () => () => SEM_ENTRADA,
    roboRuim: () => () => SEM_ENTRADA,
  }
}

export const JOGO_GAVETA = movel({ id: 'gaveta', nome: 'Gaveta', instrucao: 'A gaveta se abre.', objetivo: 'A gaveta se abre sozinha.', boca: BOCA_DA_GAVETA, desenhar: desenharGaveta })
export const JOGO_ARMARIO = movel({ id: 'armario', nome: 'Armário', instrucao: 'O armário se abre.', objetivo: 'O armário se abre sozinho.', boca: BOCA_DO_ARMARIO, desenhar: desenharArmario })
