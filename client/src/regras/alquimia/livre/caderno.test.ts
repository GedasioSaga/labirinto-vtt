import { expect, it } from 'vitest'
import { lerCadernoNaTela } from '../../../net/protocoloDaMisturaLivre'
import { AGUA, feitaDaMistura, type IngredienteNaMesa } from '../bancadaLivre'
import { alquimiaDoArquivo, type AlquimiaDoGrupo } from '../grupo'
import { anotarNoCaderno, cadernoDoMestre, cadernoNaTela, comAjustes, devolverPagina, tirarPagina } from './caderno'
import { falhaDaMistura, misturar } from './misturar'

/** O CADERNO DO GRUPO guarda o que foi descoberto, e lembra o que já se tentou. */

const planta = (id: string, gesto: IngredienteNaMesa['gesto']): IngredienteNaMesa => ({ id, gesto })
const agua: IngredienteNaMesa = { id: AGUA, gesto: null }
const FOCO = [planta('azul', 'extrair'), agua]
const BALSAMO = [planta('aquatica', 'extrair'), agua]
const faz = (grupo: AlquimiaDoGrupo | undefined, mesa: IngredienteNaMesa[], quem: string): AlquimiaDoGrupo => anotarNoCaderno(grupo, misturar(mesa, grupo?.ajustes), quem, mesa).grupo
/** Salva, fecha e abre a campanha. */
const reaberto = (grupo: AlquimiaDoGrupo): AlquimiaDoGrupo | undefined => alquimiaDoArquivo(JSON.parse(JSON.stringify(grupo)))
const naBia = (grupo: AlquimiaDoGrupo | undefined) => lerCadernoNaTela(JSON.parse(JSON.stringify(cadernoNaTela(grupo))))

it('devolver a página que o mestre tirou não mexe no que o grupo achou depois', () => {
  const { grupo: sem, tirada } = tirarPagina(faz(undefined, BALSAMO, 'Caio'), 'c:aquatica')
  expect(feitaDaMistura(naBia(sem), BALSAMO)).toBeNull()
  const comOutra = comAjustes(faz(sem, FOCO, 'Bia'), { numeros: { 'azul.turnos': 5 } })
  const voltou = devolverPagina(comOutra, tirada)
  expect(voltou.paginas.map(({ chave, quem }) => [chave, quem]).sort()).toEqual([['c:aquatica', 'Caio'], ['c:azul', 'Bia']])
  expect(voltou.ajustes).toEqual({ numeros: { 'azul.turnos': 5 } })
  // O grupo a achou de novo antes do Desfazer: fica a do grupo.
  const deNovo = faz(sem, BALSAMO, 'Bia')
  expect(devolverPagina(deNovo, tirada).paginas.map(({ quem }) => quem)).toEqual(['Bia'])
})
