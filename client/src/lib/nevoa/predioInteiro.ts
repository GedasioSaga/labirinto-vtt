/**
 * O PRÉDIO DO MONUMENTO É UM SÓ para quem olha: as partes dele chegam juntas quando ela vê uma, e saem juntas quando ela vê o lugar
 * vazio. São do mesmo prédio os corpos que se encostam, o degrau em que só ele está, o que fica em cima deles, como as colunas em
 * volta, a escada encostada, e o pórtico: as colunas entre as alas e os degraus na frente delas. A peça perto de dois prédios não é de
 * nenhum, o pátio não junta um com o outro, e o aqueduto segue peça por peça, como a muralha. Pura.
 */
import { Blocos, caixaDosPontos, cantosDoRetangulo, dentroDoContorno, type Ponto } from '../../regras/cidade/contas'
import { doNumeros } from '../../regras/cidade/imperio/corpos'
import { contornoDoCorpo, gruposDePredios, partesDePe } from '../../regras/cidade/imperio/obrasDePe'
import type { CorpoDoMonumento } from '../../regras/cidade/imperio/tiposDasObras'
import { envoltoria } from '../../regras/olharParaBaixo'
import type { CasaVista, ObraDaCapital } from '../../types/mapa/cidade'

/** Pelo id de cada parte, todas as do prédio dela. A que está sozinha não entra. */
export type PartesDoPredio = ReadonlyMap<string, readonly CasaVista[]>

const NENHUM: PartesDoPredio = new Map()
const LADO_DO_BLOCO = 16
const prontas = new WeakMap<ReadonlyMap<string, CasaVista>, PartesDoPredio>()

interface Parte {
  readonly casa: CasaVista
  readonly meio: Ponto
  readonly contorno: readonly Ponto[]
  /** O meio de cada lado, um pouco para fora: por onde a escada encosta no degrau. */
  readonly lados: readonly Ponto[]
  /** O contorno, um pouco para fora, com o meio de cada lado: por onde a peça encosta num prédio. */
  readonly beirada: readonly Ponto[]
}

/** Em casas da cidade. */
const ENCOSTA = 0.3
const beiradaDe = (corpo: CorpoDoMonumento): Ponto[] => contornoDoCorpo({ ...corpo, w: corpo.w + 2 * ENCOSTA, d: corpo.d + 2 * ENCOSTA }).flatMap(([ax, ay], i, P): Ponto[] => [[ax, ay], [(ax + P[(i + 1) % P.length][0]) / 2, (ay + P[(i + 1) % P.length][1]) / 2]])
const ladosDaEscada = ({ x, y, giro, w, d }: CorpoDoMonumento): Ponto[] => cantosDoRetangulo(x, y, giro, w, d, ENCOSTA).map(([ax, ay], i, cantos): Ponto => [(ax + cantos[(i + 1) % 4][0]) / 2, (ay + cantos[(i + 1) % 4][1]) / 2])

function partesDe(casas: Iterable<CasaVista>): Map<ObraDaCapital, Parte> {
  const partes = new Map<ObraDaCapital, Parte>()
  for (const casa of casas) {
    const corpo = casa.o === undefined ? undefined : doNumeros(casa.o[0])
    if (casa.o !== undefined && corpo !== undefined && corpo.topo !== 'aqueduto') partes.set(casa.o, { casa, meio: [corpo.x, corpo.y], contorno: contornoDoCorpo(corpo), lados: corpo.topo === 'escada' ? ladosDaEscada(corpo) : [], beirada: beiradaDe(corpo) })
  }
  return partes
}

/** As colunas do pórtico, e depois os degraus e o que está na frente delas: mais longe que isso, já é outra peça do pátio. */
const VOLTAS_DO_PORTICO = 2

/** Junta a cada prédio as soltas que encostam no lugar dele inteiro, com o vão entre as alas. */
function juntarOPortico(predios: readonly Set<Parte>[], soltas: readonly Parte[]): void {
  let faltam = soltas
  for (let volta = 0; volta < VOLTAS_DO_PORTICO && faltam.length > 0; volta += 1) {
    const lugares = new Blocos<{ readonly lugar: readonly Ponto[]; readonly predio: Set<Parte> }>(LADO_DO_BLOCO)
    for (const predio of predios) {
      const lugar = envoltoria([...predio].flatMap(({ contorno }) => contorno.map(([x, y]) => ({ x, y })))).map(({ x, y }): Ponto => [x, y])
      lugares.por(caixaDosPontos(lugar, ENCOSTA), { lugar, predio })
    }
    faltam = faltam.filter((solta) => {
      const pontos = [solta.meio, ...solta.beirada]
      const [unico, ...outros] = lugares.perto(caixaDosPontos(solta.contorno, ENCOSTA)).filter(({ lugar }) => pontos.some(([x, y]) => dentroDoContorno(lugar, x, y)))
      if (unico === undefined || outros.length > 0) return true
      unico.predio.add(solta)
      return false
    })
  }
}

function montar(casas: Iterable<CasaVista>): PartesDoPredio {
  const partes = partesDe(casas)
  if (partes.size === 0) return NENHUM
  const predios = gruposDePredios(partesDePe([...partes.keys()], [])).map((grupo) => new Set(grupo.flatMap(({ pilha }) => partes.get(pilha) ?? [])))
  const comPredio = new Set(predios.flatMap((predio) => [...predio]))
  const soltas = [...partes.values()].filter((parte) => !comPredio.has(parte))
  const dentroDe = ({ contorno }: Parte, { meio: [x, y] }: Parte): boolean => dentroDoContorno(contorno, x, y)
  const meios = new Blocos<{ readonly parte: Parte; readonly predio: number }>(LADO_DO_BLOCO)
  predios.forEach((predio, i) => { for (const parte of predio) meios.por([...parte.meio, ...parte.meio], { parte, predio: i }) })
  // O degrau: a parte solta com um prédio só em cima dela.
  for (const solta of soltas) {
    const emCima = new Set(meios.perto(caixaDosPontos(solta.contorno, 0)).filter(({ parte }) => dentroDe(solta, parte)).map(({ predio }) => predio))
    const [unico] = emCima
    if (emCima.size === 1) predios[unico].add(solta)
  }
  const chao = new Blocos<{ readonly parte: Parte; readonly predio: number }>(LADO_DO_BLOCO)
  predios.forEach((predio, i) => { for (const parte of predio) chao.por(caixaDosPontos(parte.contorno, 0), { parte, predio: i }) })
  for (const solta of soltas) {
    const embaixo = [solta.meio, ...solta.lados].flatMap((p) => chao.perto([...p, ...p]).filter(({ parte }) => parte !== solta && dentroDoContorno(parte.contorno, p[0], p[1])))
    if (embaixo.length > 0) predios[embaixo[0].predio].add(solta)
  }
  const juntas = new Set(predios.flatMap((predio) => [...predio]))
  juntarOPortico(predios, soltas.filter((solta) => !juntas.has(solta)))
  return new Map(predios.filter((predio) => predio.size > 1).flatMap((predio) => {
    const juntas = [...predio].map(({ casa }) => casa)
    return juntas.map((casa): [string, readonly CasaVista[]] => [casa.id, juntas])
  }))
}

/** Os prédios desta lista. A mesma lista volta na mesma resposta. */
export function partesDoPredio(casas: ReadonlyMap<string, CasaVista>): PartesDoPredio {
  const antes = prontas.get(casas)
  if (antes !== undefined) return antes
  const novas = montar(casas.values())
  prontas.set(casas, novas)
  return novas
}
