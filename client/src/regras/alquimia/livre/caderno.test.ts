import { expect, it } from 'vitest'
import { lerCadernoNaTela } from '../../../net/protocoloDaMisturaLivre'
import { AGUA, feitaDaMistura, GESTOS_DA_PLANTA, paginaDaMistura, type IngredienteNaMesa } from '../bancadaLivre'
import { alquimiaDoArquivo, type AlquimiaDoGrupo } from '../grupo'
import { anotarNoCaderno, cadernoDoMestre, cadernoNaTela, comAjustes, devolverPagina, tirarPagina } from './caderno'
import { falhaDaMistura, misturar } from './misturar'
import { POR_DENTRO } from './porDentro'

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

it('a mesa lembra toda mistura que o grupo já fez: a que deu em nada, a que passou do ponto e a que saiu outra coisa', () => {
  const gosma = [planta('vitalis', 'moer'), agua]
  const meiaErrada = [planta('purifica', 'moer'), planta('amarelo', 'moer'), agua]
  let grupo = faz(faz(undefined, gosma, 'Ana'), meiaErrada, 'Ana')
  grupo = anotarNoCaderno(grupo, falhaDaMistura('cheiro', FOCO), 'Ana', FOCO).grupo
  const lembra = (mesa: IngredienteNaMesa[]) => feitaDaMistura(naBia(reaberto(grupo)), mesa)
  expect(lembra([...gosma].reverse())).toEqual({ nome: 'Gosma Teimosa', falhou: 'nada' })
  expect(lembra(FOCO)).toEqual({ nome: 'Cheiro Terrível', falhou: 'mao' })
  expect(lembra(meiaErrada)?.nome).toBe('Purga da Raiz')
  // Outro gesto é outra mistura, e desta ninguém sabe nada.
  expect(lembra([planta('vitalis', 'ferver'), agua])).toBeNull()
  // Deu certo: a falha sai da memória.
  grupo = faz(grupo, FOCO, 'Bia')
  expect(lembra(FOCO)).toEqual({ nome: 'Foco Azul' })
  // Fazer a mesma coisa outra vez não muda o caderno: ninguém o recebe de novo.
  expect(faz(grupo, gosma, 'Bia')).toBe(grupo)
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

/** O que a bancada diz desta mistura: a página que ela promete, ou o que lembra dela. */
const naBancada = (grupo: AlquimiaDoGrupo, mesa: IngredienteNaMesa[]) => {
  const caderno = naBia(grupo)
  return { promete: paginaDaMistura(caderno, mesa)?.nome ?? null, lembra: feitaDaMistura(caderno, mesa) }
}
const SEM_GESTO = { desligados: ['regra.gesto'] }
const MOIDA = [planta('vitalis', 'moer'), agua]
const FORMULA = 'Fórmula de Recuperação'

it('regra religada: a bancada para de prometer a poção que não sai mais, e o acerto novo troca a receita velha da página', () => {
  const achou = faz(comAjustes({ paginas: [] }, SEM_GESTO), MOIDA, 'Ana')
  expect(naBancada(achou, MOIDA).promete).toBe(FORMULA)
  const religou = reaberto(comAjustes(achou, undefined)) ?? achou
  expect(naBancada(religou, MOIDA)).toEqual({ promete: null, lembra: { nome: FORMULA, mudou: true } })
  const falhou = faz(religou, MOIDA, 'Ana')
  expect(naBancada(falhou, MOIDA)).toEqual({ promete: null, lembra: { nome: 'Gosma Teimosa', falhou: 'nada' } })
  // A página fica: é o que o grupo descobriu. A receita dela só muda quando alguém acerta de novo.
  const daFormula = (grupo: AlquimiaDoGrupo) => naBia(grupo).paginas.find(({ nome }) => nome === FORMULA)
  expect(daFormula(falhou)?.receita).toEqual(MOIDA)
  const certa = [planta('vitalis', 'extrair'), agua]
  const acertou = faz(falhou, certa, 'Bia')
  expect(daFormula(acertou)).toMatchObject({ receita: certa, quem: 'Ana' })
  expect(naBancada(acertou, certa).promete).toBe(FORMULA)
  // Número mudado também: a página ainda diz 90, e a bancada não promete 90.
  const maisForte = comAjustes(faz(undefined, BALSAMO, 'Ana'), { numeros: { 'aquatica.hp': 500 } })
  expect(naBancada(maisForte, BALSAMO)).toEqual({ promete: null, lembra: { nome: 'Bálsamo de Orvalho', mudou: true } })
  expect(naBancada(faz(maisForte, BALSAMO, 'Ana'), BALSAMO).promete).toBe('Bálsamo de Orvalho')
})

it('regra desligada: a mesa não dá por perdida a mistura que falhou com a regra velha', () => {
  const opostas = [planta('solar', 'moer'), planta('lunar', 'ferver'), agua]
  const falhou = faz(faz(undefined, MOIDA, 'Ana'), opostas, 'Ana')
  const desligou = comAjustes(falhou, SEM_GESTO)
  expect(naBancada(desligou, MOIDA)).toEqual({ promete: null, lembra: { nome: 'Gosma Teimosa', falhou: 'nada', mudou: true } })
  // O que esta regra não muda segue valendo, e religar devolve a certeza.
  expect(naBancada(desligou, opostas).lembra).toEqual({ nome: 'Fumaça Presa', falhou: 'nada' })
  expect(naBancada(comAjustes(desligou, undefined), MOIDA).lembra).toEqual({ nome: 'Gosma Teimosa', falhou: 'nada' })
})

it('toda mistura de uma e de duas plantas, com cada regra indo e voltando: o que a bancada diz é o que sai', () => {
  const uma = POR_DENTRO.flatMap(({ id }) => GESTOS_DA_PLANTA.map((gesto) => planta(id, gesto)))
  const mesas = uma.flatMap((a, i) => [[a, agua], ...uma.slice(i + 1).filter(({ id }) => id !== a.id).map((b) => [a, b, agua])])
  const mentiras: string[] = []
  for (const regra of ['regra.gesto', 'regra.opostas', 'regra.estranham']) {
    for (const [antes, depois] of [[{ desligados: [regra] }, undefined], [undefined, { desligados: [regra] }]]) {
      for (const mesa of mesas) {
        const grupo = comAjustes(faz(comAjustes({ paginas: [] }, antes), mesa, 'Ana'), depois)
        const saia = misturar(mesa, antes), sai = misturar(mesa, depois), caderno = naBia(grupo)
        const igual = saia.nome === sai.nome && saia.faz === sai.faz
        const promete = paginaDaMistura(caderno, mesa), lembra = feitaDaMistura(caderno, mesa)
        const certo = promete !== null ? promete.nome === sai.nome && promete.faz === sai.faz : lembra !== null && (lembra.mudou === true ? !igual : lembra.nome === sai.nome)
        if (!certo) mentiras.push(`${regra} ${JSON.stringify(mesa)}: ${promete?.nome ?? lembra?.nome ?? 'nada'}, e sai ${sai.nome}`)
      }
    }
  }
  expect(mentiras).toEqual([])
}, 60_000)
