/** O que o corte da folha da jogadora lê da cena. A ponte da sala e o "Ver como a jogadora" pedem igual, para nunca mostrarem coisas diferentes. */
import { partesDoErguido, receitaDaCena } from '../../mundo/erguidos'
import type { PedidoDaFolha } from '../../mundo/trabalho'
import { ligasDe } from '../../regras/mundo/escolhas'
import type { MundoDaCena } from '../../types/mapa/mundo'

export const pedidoDaFolha = (c: MundoDaCena): PedidoDaFolha => ({ receita: receitaDaCena(c), conhecido: c.conhecido, segredos: c.segredos ?? {}, pele: c.pele, estilo: c.estilo, ligas: ligasDe(c.ligas), brasoes: c.brasoes, pecas: c.pecas })
/** As partes da cena de que a folha e a bandeira saem. A cena nunca muda por dentro: com as mesmas partes, a folha é a mesma. */
export const partesDaFolha = (c: MundoDaCena): readonly unknown[] => [...partesDoErguido(c), c.conhecido, c.segredos, c.pele, c.estilo, c.ligas, c.brasoes, c.grupo]
