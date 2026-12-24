/** A IMAGEM DOS JOGADORES E O PRELÚDIO (24/12/2026): o nome de um verbete oculto não sai pintado no PNG. */
import { expect, it } from 'vitest'
import type { LeitorDoPreludio } from '../regras/reveladoNoPino'
import type { Pin } from '../types/map'
import { createEmptyMap } from './mapFactory'
import { mapForImageExport } from './mapImageExport'

const fonte = (verbeteId: string) => ({ verbeteId, formaId: 'f', secaoId: 's', verbete: `ISCA ${verbeteId}`, secao: '' })
const pino = (id: string, resto: Partial<Pin>): Pin => ({ id, x: 100, y: 100, kind: 'exclamacao', description: '', image: null, nome: `ISCA ${id}`, ...resto })
const MAPA = {
  ...createEmptyMap('m', 'M', 10, 10, 50),
  pins: [
    pino('aberto', { fonte: fonte('aberto') }),
    pino('oculto', { fonte: fonte('oculto'), description: 'ISCA texto' }),
    pino('fala', { kind: 'interrogacao', falas: [{ id: 'f1', etiqueta: 'Pista', texto: 'ISCA texto', livre: true, fonte: fonte('fala') }] }),
    pino('comum', { nome: 'Poço' }),
  ],
}
const leitor: LeitorDoPreludio = ({ verbeteId }) => ({ nome: verbeteId === 'aberto', texto: verbeteId === 'aberto', imagem: verbeteId === 'aberto' })
const nomes = (opcoes: Parameters<typeof mapForImageExport>[1]) => mapForImageExport(MAPA, opcoes).pins.map((um) => um.nome)

it('na imagem dos jogadores só o nome revelado a todos; sem o Prelúdio lido, nenhum; na do mestre, todos', () => {
  expect(nomes({ grid: false, masterOnly: false, preludio: leitor })).toEqual(['ISCA aberto', undefined, undefined, 'Poço'])
  expect(nomes({ grid: false, masterOnly: false })).toEqual([undefined, undefined, undefined, 'Poço'])
  expect(nomes({ grid: false, masterOnly: true })).toEqual(['ISCA aberto', 'ISCA oculto', 'ISCA fala', 'Poço'])
})
