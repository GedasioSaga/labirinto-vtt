/** O COFRE no contrato dos jogos de abrir: sem partida (`semPartida`), só a porta que abre e o que tinha dentro. */
import { COR } from '../abrir/desenho'
import { SEM_ENTRADA, type JogoDeAbrir } from '../abrir/tipos'
import { BOCA, desenhar } from './arte'
import { abertura, amostra, criar, eventos, fim, passo, progresso, tempo, type Estado } from './sim'
import { DURACAO_SEQUENCIA, GANHO, SEQUENCIA, tocar } from './som'

export const JOGO_COFRE: JogoDeAbrir<Estado> = {
  id: 'cofre',
  nome: 'Cofre',
  semPartida: true,
  instrucao: 'A porta do cofre se abre.',
  objetivo: 'A porta do cofre se abre sozinha.',
  // Parede à esquerda do cofre, longe do vão.
  areaDaDica: [4, 4, 68, 40],
  teclas: {},
  grafico: [{ chave: 'abertura', rotulo: 'Porta', min: 0, max: 1, cor: COR.latao }],
  ganho: GANHO,
  boca: BOCA,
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
