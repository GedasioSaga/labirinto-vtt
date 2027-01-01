/** A MINIATURA de uma cena de mundo na lista de cenas: o continente no estilo dele, sem nomes, brasões, peças da folha nem viagem. */
import { pedirUmaVez } from '../../mundo/operarios'
import { receitaDaCena } from '../../mundo/erguidos'
import { ligasDe } from '../../regras/mundo/escolhas'
import type { MundoDaCena } from '../../types/mapa/mundo'

/** Num trabalhador só dela, que fecha no fim: o da conta atende o mapa aberto e não pode esperar, e o mundo pintado aqui não fica na memória. */
export const miniaturaDoMundo = (c: MundoDaCena): Promise<Blob> => pedirUmaVez('miniatura', { receita: receitaDaCena(c), estilo: c.estilo, ligas: { ...ligasDe(c.ligas), nomes: false, brasoes: false, semPecas: true } })
