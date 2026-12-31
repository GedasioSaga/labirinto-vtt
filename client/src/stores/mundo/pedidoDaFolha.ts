/** O que o corte da folha da jogadora lê da cena. A ponte da sala e o "Ver como a jogadora" pedem igual, para nunca mostrarem coisas diferentes. */
import { receitaDaCena } from '../../mundo/erguidos'
import type { PedidoDaFolha } from '../../mundo/trabalho'
import { ligasDe } from '../../regras/mundo/escolhas'
import type { MundoDaCena } from '../../types/mapa/mundo'

export const pedidoDaFolha = (c: MundoDaCena): PedidoDaFolha => ({ receita: receitaDaCena(c), conhecido: c.conhecido, segredos: c.segredos ?? {}, pele: c.pele, estilo: c.estilo, ligas: ligasDe(c.ligas), brasoes: c.brasoes, pecas: c.pecas })
