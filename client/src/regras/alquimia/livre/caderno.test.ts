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

it('página achada fica como foi descoberta: mudar regra ou número não troca o nome nem o que ela faz', () => {
  // Com "o gesto certo" desligado, moer a Vitalis também cura: o grupo achou assim.
  const semGesto = comAjustes({ paginas: [] }, { desligados: ['regra.gesto'] })
  const achou = faz(faz(semGesto, [planta('vitalis', 'moer'), agua], 'Ana'), BALSAMO, 'Caio')
  const antes = naBia(achou).paginas.map(({ nome, faz: oQue }) => [nome, oQue])
  expect(antes.map(([nome]) => nome).sort()).toEqual(['Bálsamo de Orvalho', 'Fórmula de Recuperação'])
  const mudou = comAjustes(achou, { numeros: { 'aquatica.hp': 500 } })
  expect(naBia(reaberto(mudou)).paginas.map(({ nome, faz: oQue }) => [nome, oQue])).toEqual(antes)
  // O mestre vê a página do grupo e, ao lado, o que a mistura dá com as regras de agora.
  const doMestre = cadernoDoMestre(mudou).find(({ chave }) => chave === 'c:aquatica')
  expect(doMestre).toMatchObject({ faz: 'Cura 90 de vida e tira a condição Queimando.', agora: 'Bálsamo de Orvalho. Cura 500 de vida e tira a condição Queimando.' })
  // Fizeram de novo com o número novo: descobriram o novo.
  expect(naBia(faz(mudou, BALSAMO, 'Bia')).paginas.find(({ nome }) => nome === 'Bálsamo de Orvalho')).toMatchObject({ faz: 'Cura 500 de vida e tira a condição Queimando.', quem: 'Caio' })
})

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
