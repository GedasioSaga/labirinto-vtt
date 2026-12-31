/**
 * O MAPA ATÉ A BORDA (29/12/2026): o mapa acaba na borda para todos. O corte é feito UMA vez, aqui, no molde da zona oculta
 * (`zonaComoChao.ts`): o que está do lado de fora sai do mapa antes da primeira conta do recorte, e o resto das fases roda como
 * se a mesa não tivesse nada ali (`net/hostSession.bordaDoMapa.test.ts` compara as duas mesas).
 *
 * O que já sai ponto a ponto do que ela conhece (trilho, trem, estação, água, poça, gás, plataforma, penhasco, barranco, neblina,
 * ambiente, abismo, pincel) não é cortado aqui: para esses, o lado de fora é lugar escondido (`faseDosComodos.ts`). A linha do trem
 * acaba na borda em `trilhosAteABorda`, e o trem segue na linha inteira do mestre.
 *
 * Mapa sem nada do lado de fora: o MESMO mapa, e nada é refeito.
 */
import { type BordaDoMapa, bordaDoMapa, dentroDaBorda } from '../../regras/bordaDoMapa'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { paredesDaCasaDeFora } from '../foraDoMapa/casasNaBorda'
import { DESCONHECIDA } from '../../regras/caverna/malha'
import { lugarDaVista } from '../../regras/cidade/modelos'
import { blocosAteABorda, cavernasAteABorda } from './cavernaEscondida'
import { blocoSemOEscondido, casaMora, cidadeSemOQueMora, moraPelaMaioria } from './cidadeEscondida'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { semPortaSecretaNaCurva } from './curvaDaPortaSecreta'
import {
  chaoNaBorda,
  desenhosNaBorda,
  escadasNaBorda,
  linhasNaBorda,
  marcadoresNaBorda,
  objetosNaBorda,
  papeisNaBorda,
  paredesNaBorda,
  pontosNaBorda,
  salasNaBorda,
  selosNaBorda,
  soAsDeDentro,
  texturasNaBorda,
} from './pecasNaBorda'
import { gradeDaCidade } from './estiloParaJogador'
import type { PlanMemory } from './tiposDaVista'

const NINGUEM: ReadonlySet<string> = new Set()

const chaoCortado = cortesPorLista<MapData['floor'][number]>()
const salasCortadas = cortesPorLista<MapData['regions'][number]>()
const salasDeFora = cortesPorLista<MapData['regions'][number], ReadonlySet<string>>()
const paredesCortadas = cortesPorLista<Wall>()
const desenhosCortados = cortesPorLista<MapData['drawings'][number]>()
const linhasCortadas = cortesPorLista<MapData['lines'][number]>()
const marcadoresCortados = cortesPorLista<MapData['markers'][number]>()
const escadasCortadas = cortesPorLista<MapData['stairs'][number]>()
const objetosCortados = cortesPorLista<MapData['props'][number]>()
const texturasCortadas = cortesPorLista<NonNullable<MapData['texturas']>[number]>()
const carimbosCortados = cortesPorLista<NonNullable<MapData['carimbos']>[number]>()
const bilhetesCortados = cortesPorLista<NonNullable<MapData['marcas']>[number]>()
const papeisCortados = cortesPorLista<NonNullable<MapData['documentos']>[number]>()
const selosCortados = cortesPorLista<NonNullable<MapData['desafios']>[number]>()

/** Lista opcional que o corte esvaziou sai do mapa: vazia, ela diria que havia algo ali. */
const semSobra = <T>(antes: T[], depois: T[]): T[] | undefined => (depois !== antes && depois.length === 0 ? undefined : depois)

const chaveDaBorda = ({ largura, altura }: BordaDoMapa): string => `borda:${largura}x${altura}`

/** As peças que saem com a casa: a Sala inteira do lado de fora leva as paredes dela, mesmo a que corre em cima da borda. */
function asQueSaemComACasa(map: MapData, borda: BordaDoMapa, regions: MapData['regions']): { readonly chave: string; readonly salas: ReadonlySet<string>; readonly paredes: ReadonlySet<string> } {
  const paredes = paredesDaCasaDeFora(map)
  if (regions === map.regions && paredes.size === 0) return { chave: chaveDaBorda(borda), salas: NINGUEM, paredes }
  const salas = salasDeFora(map.regions, chaveDaBorda(borda), (lista) => {
    const ficaram = new Set(regions.map((sala) => sala.id))
    return new Set(lista.flatMap((sala) => (ficaram.has(sala.id) ? [] : [sala.id])))
  })
  return { chave: `${chaveDaBorda(borda)}|${chaveDosObjetos([map.regions, paredes])}`, salas, paredes }
}

const guardados = new WeakMap<MapData, Map<string, MapData>>()

/**
 * `ficam`: as fichas que seguem no mapa mesmo do lado de fora (a dela, e quem vai com ela). A ficha vale pelo centro, inteira ou
 * nada, e o pino e a luz presos a uma ficha seguem a ficha.
 */
export function mapaAteABorda(map: MapData, ficam: ReadonlySet<string> = NINGUEM): MapData {
  const borda = bordaDoMapa(map)
  const alem = map.tokens.filter((t) => !dentroDaBorda(borda, t))
  const tokens = soAsDeDentro(map.tokens, (t) => ficam.has(t.id) || dentroDaBorda(borda, t))
  const chave = alem.flatMap((t) => (ficam.has(t.id) ? [t.id] : [])).join(' ')
  const pronto = guardados.get(map)?.get(chave)
  if (pronto !== undefined) return pronto
  // A porta secreta numa parede curva sai daqui também: nenhuma fase sabe que ela existe (`curvaDaPortaSecreta.ts`).
  const cortado = cortar(semPortaSecretaNaCurva(map), borda, tokens)
  const doMapa = guardados.get(map) ?? new Map<string, MapData>()
  doMapa.set(chave, cortado)
  guardados.set(map, doMapa)
  return cortado
}

function cortar(map: MapData, borda: BordaDoMapa, tokens: MapData['tokens']): MapData {
  const chave = chaveDaBorda(borda)
  const naMesa = new Set(map.tokens.map((t) => t.id))
  const ficaram = tokens === map.tokens ? naMesa : new Set(tokens.map((t) => t.id))
  const presoFica = (ficha: string | undefined, lugar: RegionPoint): boolean => (ficha !== undefined && naMesa.has(ficha) ? ficaram.has(ficha) : dentroDaBorda(borda, lugar))
  const alem = (p: RegionPoint): boolean => !dentroDaBorda(borda, p)

  const regions = salasCortadas(map.regions, chave, (lista) => salasNaBorda(lista, borda))
  const comACasa = asQueSaemComACasa(map, borda, regions)
  const partes: Partial<MapData> = {
    tokens,
    regions,
    walls: paredesCortadas(map.walls, comACasa.chave, (lista) => paredesNaBorda(lista, borda, comACasa)),
    floor: chaoCortado(map.floor, chave, (lista) => chaoNaBorda(lista, borda)),
    drawings: desenhosCortados(map.drawings, chave, (lista) => desenhosNaBorda(lista, borda)),
    lines: linhasCortadas(map.lines, chave, (lista) => linhasNaBorda(lista, borda)),
    markers: marcadoresCortados(map.markers, chave, (lista) => marcadoresNaBorda(lista, borda)),
    stairs: escadasCortadas(map.stairs, chave, (lista) => escadasNaBorda(lista, borda)),
    props: objetosCortados(map.props, chave, (lista) => objetosNaBorda(lista, borda)),
    lights: soAsDeDentro(map.lights, (luz) => presoFica(luz.attachedTokenId, luz)),
    // O mapa de antes dos pinos abre sem a lista, e campo ausente continua ausente.
    ...(map.pins === undefined ? {} : { pins: soAsDeDentro(map.pins, (pino) => presoFica(pino.presoA, pino)) }),
    ...(map.texturas === undefined ? {} : { texturas: semSobra(map.texturas, texturasCortadas(map.texturas, chave, (lista) => texturasNaBorda(lista, borda))) }),
    ...(map.carimbos === undefined ? {} : { carimbos: semSobra(map.carimbos, carimbosCortados(map.carimbos, chave, (lista) => pontosNaBorda(lista, borda))) }),
    ...(map.marcas === undefined ? {} : { marcas: semSobra(map.marcas, bilhetesCortados(map.marcas, chave, (lista) => pontosNaBorda(lista, borda))) }),
    ...(map.documentos === undefined ? {} : { documentos: semSobra(map.documentos, papeisCortados(map.documentos, chave, (lista) => papeisNaBorda(lista, borda))) }),
    ...(map.desafios === undefined ? {} : { desafios: semSobra(map.desafios, selosCortados(map.desafios, chave, (lista) => selosNaBorda(lista, borda))) }),
    ...(map.cidade === undefined ? {} : { cidade: cidadeSemOQueMora(map.cidade, chave, moraPelaMaioria(alem), alem) }),
    ...(map.cavernas === undefined ? {} : { cavernas: cavernasAteABorda(map) }),
  }
  const nadaSaiu =
    partes.tokens === map.tokens &&
    partes.regions === map.regions &&
    partes.walls === map.walls &&
    partes.floor === map.floor &&
    partes.drawings === map.drawings &&
    partes.lines === map.lines &&
    partes.markers === map.markers &&
    partes.stairs === map.stairs &&
    partes.props === map.props &&
    partes.lights === map.lights &&
    (partes.pins === undefined || partes.pins === map.pins) &&
    partes.texturas === map.texturas &&
    partes.carimbos === map.carimbos &&
    partes.marcas === map.marcas &&
    partes.documentos === map.documentos &&
    partes.desafios === map.desafios &&
    partes.cidade === map.cidade &&
    partes.cavernas === map.cavernas
  return nadaSaiu ? map : { ...map, ...partes }
}

/** O corte de um tipo de lembrança, guardado pela própria lembrança: enquanto ela não aprende nada novo, volta a mesma. */
function lembrancaCortada<T extends { id: string }>(): (lembrado: ReadonlyMap<string, T>, chave: string, cortar: (lista: T[]) => T[]) => ReadonlyMap<string, T> {
  const cortes = new WeakMap<ReadonlyMap<string, T>, { readonly chave: string; readonly saida: ReadonlyMap<string, T> }>()
  return (lembrado, chave, cortar) => {
    const antes = cortes.get(lembrado)
    if (antes?.chave === chave) return antes.saida
    const lista = [...lembrado.values()]
    const depois = cortar(lista)
    const saida = depois === lista ? lembrado : new Map(depois.map((item) => [item.id, item]))
    cortes.set(lembrado, { chave, saida })
    return saida
  }
}

const paredesLembradas = lembrancaCortada<Wall>()
const chaoLembrado = lembrancaCortada<MapData['floor'][number]>()
const salasLembradas = lembrancaCortada<MapData['regions'][number]>()
const desenhosLembrados = lembrancaCortada<MapData['drawings'][number]>()
const marcadoresLembrados = lembrancaCortada<MapData['markers'][number]>()
const linhasLembradas = lembrancaCortada<MapData['lines'][number]>()
const escadasLembradas = lembrancaCortada<MapData['stairs'][number]>()
const pinosLembrados = lembrancaCortada<MapData['pins'][number]>()
const construcoesLembradas = lembrancaCortada<MapData['props'][number]>()
const casasLembradas = lembrancaCortada<NonNullable<MapData['casasVistas']>[number]>()
const quintalLembrado = lembrancaCortada<NonNullable<MapData['quintalVisto']>[number]>()

function cavernaLembradaAteABorda(lembrada: NonNullable<PlanMemory['caverna']>, map: MapData): NonNullable<PlanMemory['caverna']> {
  const blocos = blocosAteABorda(lembrada.blocos, map, lembrada.cara.grade, DESCONHECIDA)
  return blocos === lembrada.blocos ? lembrada : { ...lembrada, blocos }
}

/**
 * A memória da planta com o mesmo corte: do mapa que diminuiu, ela esquece o que ficou do lado de fora. `map` é o do mestre, antes
 * do corte: é ele que diz que Sala e que casa ficaram para fora.
 */
export function lembrancaAteABorda(plan: PlanMemory, map: MapData): PlanMemory {
  const borda = bordaDoMapa(map)
  const chave = chaveDaBorda(borda)
  const comACasa = asQueSaemComACasa(map, borda, salasCortadas(map.regions, chave, (lista) => salasNaBorda(lista, borda)))
  const alem = (p: RegionPoint): boolean => !dentroDaBorda(borda, p)
  const grade = gradeDaCidade(map, plan)
  const corte: PlanMemory = {
    walls: paredesLembradas(plan.walls, comACasa.chave, (lista) => paredesNaBorda(lista, borda, comACasa)),
    floor: chaoLembrado(plan.floor, chave, (lista) => chaoNaBorda(lista, borda)),
    regions: salasLembradas(plan.regions, chave, (lista) => salasNaBorda(lista, borda)),
    drawings: desenhosLembrados(plan.drawings, chave, (lista) => desenhosNaBorda(lista, borda)),
    markers: marcadoresLembrados(plan.markers, chave, (lista) => marcadoresNaBorda(lista, borda)),
    lines: linhasLembradas(plan.lines, chave, (lista) => linhasNaBorda(lista, borda)),
    stairs: escadasLembradas(plan.stairs, chave, (lista) => escadasNaBorda(lista, borda)),
    pins: pinosLembrados(plan.pins, chave, (lista) => pontosNaBorda(lista, borda)),
    ...(plan.construcoes === undefined ? {} : { construcoes: construcoesLembradas(plan.construcoes, chave, (lista) => objetosNaBorda(lista, borda)) }),
    ...(plan.casas === undefined
      ? {}
      : { casas: casasLembradas(plan.casas, `${chave}|${grade}`, (lista) => soAsDeDentro(lista, (casa) => !casaMora(lugarDaVista(casa), grade, moraPelaMaioria(alem)))) }),
    ...(plan.quintal === undefined
      ? {}
      : {
          quintal: quintalLembrado(plan.quintal, `${chave}|${grade}`, (lista) => {
            const saida = lista.flatMap((bloco) => blocoSemOEscondido(bloco, grade, alem) ?? [])
            return saida.length === lista.length && saida.every((bloco, i) => bloco === lista[i]) ? lista : saida
          }),
        }),
    ...(plan.caverna === undefined ? {} : { caverna: cavernaLembradaAteABorda(plan.caverna, map) }),
    // RELEVO: a lembrança dele se corta na borda a cada recorte (`relevoParaJogador.ts`).
    ...(plan.relevo === undefined ? {} : { relevo: plan.relevo }),
    // ÁGUA: guarda a água inteira, e é o recorte dela que para na borda.
    ...(plan.aguas === undefined ? {} : { aguas: plan.aguas }),
    // TERRENO: guarda as listas do mapa já cortado na borda.
    ...(plan.terreno === undefined ? {} : { terreno: plan.terreno }),
    // CIDADE: a rua lembrada sai casa por casa do que ela conhece, e fora da borda não há casa conhecida.
    ...(plan.ruas === undefined ? {} : { ruas: plan.ruas }),
    ...(plan.estilo === undefined ? {} : { estilo: plan.estilo }),
  }
  const nadaSaiu =
    corte.walls === plan.walls &&
    corte.floor === plan.floor &&
    corte.regions === plan.regions &&
    corte.drawings === plan.drawings &&
    corte.markers === plan.markers &&
    corte.lines === plan.lines &&
    corte.stairs === plan.stairs &&
    corte.pins === plan.pins &&
    corte.construcoes === plan.construcoes &&
    corte.casas === plan.casas &&
    corte.quintal === plan.quintal &&
    corte.caverna === plan.caverna
  return nadaSaiu ? plan : corte
}
