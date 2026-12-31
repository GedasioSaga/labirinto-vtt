/**
 * O PINO DE INTENÇÃO no DISCO (31/12/2026): a leitura tolerante de `Pin.estilo`, `Pin.regra`, `Pin.mesa`, das camadas dos pinos e dos caminhos.
 * Pino sem os campos abre e grava igual. Campo torto sai e o resto fica. Na dúvida o segredo ganha: o escondido torto continua escondido, e o
 * "só para" torto fica só para ninguém, porque virar "para todos" contaria o que o mestre guardou.
 */
import { isRecord } from '../fio/validar'
import type { MapData, Pin } from '../../types/map'
import type { EstiloDoPino, FraseDoPino, GrupoDePinos, MostrarATrilha, PinoNaMesa, PinosDoMapa, QuandoDoPino, RegraDoPino, TrilhaDePinos } from '../../types/mapa/pinosDeIntencao'
import { ehForma, ehMaterial } from '../../regras/pinos/formas'
import { ehIcone } from '../../regras/pinos/icones'
import { ehGrupoDePinos, ehIntencao, GRUPOS_DE_PINOS, INTENCOES } from '../../regras/pinos/intencoes'
import { CASAS_DO_PINO, FRASES_DO_PINO_MAX, LEMBRETE_DO_PINO_MAX, MINUTOS_DO_PINO, NOTA_DO_PINO_MAX } from '../../regras/pinos/limites'
import { limitarNaFaixa, type Faixa } from '../../regras/faixa'
import { ID_DA_AUTOMACAO_MAX } from '../../regras/automacao/limites'
import { cleanItemName } from '../leituraDoItem'
import { normalizarCorDoPino, cleanPinName } from '../pins'
import { lerAutomacaoDoArquivo } from './automacaoDoArquivo'

const LIGADO: true = true
const FICHAS_MAX = 60
const TRILHAS_MAX = 40
const PASSOS_MAX = 300
const COR_DE_TRILHA = '#b4473d'

const texto = (valor: unknown, teto: number): string => (typeof valor === 'string' ? valor.trim().slice(0, teto) : '')
const ehId = (valor: unknown): valor is string => typeof valor === 'string' && valor !== '' && valor.length <= ID_DA_AUTOMACAO_MAX
const inteiro = (valor: unknown, faixa: Faixa): number => (typeof valor === 'number' && Number.isFinite(valor) ? Math.round(limitarNaFaixa(valor, faixa)) : faixa.padrao)
const lista = (valor: unknown): readonly unknown[] => (Array.isArray(valor) ? valor : [])
const ids = (valor: unknown, teto: number): string[] => [...new Set(lista(valor).filter(ehId))].slice(0, teto)

function lerEstilo(bruto: unknown): EstiloDoPino | undefined {
  if (!isRecord(bruto)) return undefined
  const intencao = ehIntencao(bruto.intencao) ? bruto.intencao : 'algo'
  const daIntencao = INTENCOES[intencao]
  return {
    intencao,
    forma: ehForma(bruto.forma) ? bruto.forma : daIntencao.forma,
    material: ehMaterial(bruto.material) ? bruto.material : daIntencao.material,
    icone: ehIcone(bruto.icone) ? bruto.icone : daIntencao.icone,
    ...(bruto.fotoNaCabeca === true ? { fotoNaCabeca: LIGADO } : {}),
    ...(bruto.semNome === true ? { semNome: LIGADO } : {}),
    ...(bruto.semSombra === true ? { semSombra: LIGADO } : {}),
    ...(bruto.parado === true ? { parado: LIGADO } : {}),
  }
}

function lerQuando(bruto: unknown): QuandoDoPino | undefined {
  if (!isRecord(bruto)) return undefined
  switch (bruto.tipo) {
    case 'clicar':
    case 'ver':
    case 'mestre':
      return { tipo: bruto.tipo }
    case 'perto':
      return { tipo: 'perto', casas: inteiro(bruto.casas, CASAS_DO_PINO) }
    case 'entrar':
      return { tipo: 'entrar', area: ehId(bruto.area) ? bruto.area : '' }
    case 'depois':
      return { tipo: 'depois', pino: ehId(bruto.pino) ? bruto.pino : '' }
    case 'minutos':
      return { tipo: 'minutos', minutos: inteiro(bruto.minutos, MINUTOS_DO_PINO) }
    default:
      return undefined
  }
}

function lerFrases(bruto: unknown): FraseDoPino[] {
  const vistos = new Set<string>()
  return lista(bruto).flatMap((cru): FraseDoPino[] => {
    if (!isRecord(cru) || !ehId(cru.id) || vistos.has(cru.id)) return []
    const [quando, automacao] = [lerQuando(cru.quando), lerAutomacaoDoArquivo(cru.lista, true)]
    if (quando === undefined || automacao === undefined) return []
    vistos.add(cru.id)
    return [{ id: cru.id, ligada: cru.ligada !== false, quando, ...(cru.paraTodos === true ? { paraTodos: LIGADO } : {}), lista: automacao }]
  }).slice(0, FRASES_DO_PINO_MAX)
}

function lerRegra(bruto: unknown): RegraDoPino | undefined {
  if (!isRecord(bruto)) return undefined
  const lembrete = texto(bruto.lembrete, LEMBRETE_DO_PINO_MAX)
  // Vazio também é regra: "Quem tem…" e "Pede um item" sem nome seguram o pino até o mestre escrever. Sumir com o campo o abriria a todos.
  const pedeTer = typeof bruto.pedeTer === 'string' ? cleanItemName(bruto.pedeTer) : undefined
  const pedeItem = typeof bruto.pedeItem === 'string' ? cleanItemName(bruto.pedeItem) : undefined
  const depois = bruto.depois === 'some' || bruto.depois === 'lembranca' ? bruto.depois : undefined
  return {
    ...(lembrete === '' ? {} : { lembrete }),
    ...(ehGrupoDePinos(bruto.grupo) ? { grupo: bruto.grupo } : {}),
    ...(bruto.soPara === undefined ? {} : { soPara: ids(bruto.soPara, FICHAS_MAX) }),
    ...(pedeTer === undefined ? {} : { pedeTer }),
    ...(bruto.escondido === undefined ? {} : { escondido: { casas: inteiro(isRecord(bruto.escondido) ? bruto.escondido.casas : undefined, CASAS_DO_PINO) } }),
    ...(depois === undefined ? {} : { depois }),
    ...(pedeItem === undefined ? {} : { pedeItem }),
    ...(bruto.frases === undefined ? {} : { frases: lerFrases(bruto.frases) }),
  }
}

function lerMesa(bruto: unknown): PinoNaMesa | undefined {
  if (!isRecord(bruto)) return undefined
  const [acharam, abriram] = [ids(bruto.acharam, FICHAS_MAX), ids(bruto.abriram, FICHAS_MAX)]
  const notas = isRecord(bruto.notas) ? Object.entries(bruto.notas).flatMap(([ficha, cru]): [string, string][] => {
    const nota = texto(cru, NOTA_DO_PINO_MAX)
    return ehId(ficha) && nota !== '' ? [[ficha, nota]] : []
  }).slice(0, FICHAS_MAX) : []
  const mesa: PinoNaMesa = {
    ...(acharam.length === 0 ? {} : { acharam }),
    ...(abriram.length === 0 ? {} : { abriram }),
    ...(bruto.usado === true ? { usado: LIGADO } : {}),
    ...(bruto.destrancado === true ? { destrancado: LIGADO } : {}),
    ...(bruto.resolvido === true ? { resolvido: LIGADO } : {}),
    ...(notas.length === 0 ? {} : { notas: Object.fromEntries(notas) }),
  }
  return Object.keys(mesa).length === 0 ? undefined : mesa
}

/** Os três campos de um pino lido do disco. `naMesa` e `podem` são de memória: arquivo que os traga não os põe no mapa. */
export function pinoDeIntencaoDoArquivo(pino: Pin): Pin {
  if (pino.estilo === undefined && pino.regra === undefined && pino.mesa === undefined && pino.naMesa === undefined) return pino
  const { estilo, regra, mesa, naMesa: _naMesa, ...resto } = pino
  const cara = lerEstilo(estilo)
  if (cara === undefined) return resto
  const [aRegra, aMesa] = [lerRegra(regra), lerMesa(mesa)]
  return { ...resto, estilo: cara, ...(aRegra === undefined ? {} : { regra: aRegra }), ...(aMesa === undefined ? {} : { mesa: aMesa }) }
}

function lerPinosDoMapa(bruto: unknown): PinosDoMapa | undefined {
  if (!isRecord(bruto)) return undefined
  const crus = isRecord(bruto.grupos) ? bruto.grupos : {}
  const grupos: Partial<Record<GrupoDePinos, { oculto?: true; semEles?: true }>> = {}
  for (const { id } of GRUPOS_DE_PINOS) {
    const cru = crus[id]
    if (!isRecord(cru) || (cru.oculto !== true && cru.semEles !== true)) continue
    grupos[id] = { ...(cru.oculto === true ? { oculto: LIGADO } : {}), ...(cru.semEles === true ? { semEles: LIGADO } : {}) }
  }
  const temGrupo = Object.keys(grupos).length > 0
  if (!temGrupo && bruto.semMontes !== true) return undefined
  return { ...(temGrupo ? { grupos } : {}), ...(bruto.semMontes === true ? { semMontes: LIGADO } : {}) }
}

const ehMostrar = (valor: unknown): valor is MostrarATrilha => valor === 'mestre' || valor === 'fio' || valor === 'conta'

function lerTrilha(bruto: unknown): TrilhaDePinos[] {
  if (!isRecord(bruto) || !ehId(bruto.id)) return []
  const passos = lista(bruto.passos).flatMap((cru): { pinId: string; n: number }[] => (isRecord(cru) && ehId(cru.pinId) && typeof cru.n === 'number' && Number.isInteger(cru.n) && cru.n > 0 ? [{ pinId: cru.pinId, n: cru.n }] : []))
  return [{ id: bruto.id, nome: cleanPinName(bruto.nome), cor: normalizarCorDoPino(bruto.cor) ?? COR_DE_TRILHA, mostrar: ehMostrar(bruto.mostrar) ? bruto.mostrar : 'mestre', passos: passos.slice(0, PASSOS_MAX) }]
}

/** Os dois campos do mapa; torto ou vazio abre sem o campo. */
export function pinosDoMapaDoArquivo(doMapa: unknown, trilhas: unknown): Pick<MapData, 'pinosDoMapa' | 'trilhasDePinos'> {
  const pinosDoMapa = lerPinosDoMapa(doMapa)
  const trilhasDePinos = lista(trilhas).flatMap(lerTrilha).slice(0, TRILHAS_MAX)
  return { ...(pinosDoMapa === undefined ? {} : { pinosDoMapa }), ...(trilhasDePinos.length === 0 ? {} : { trilhasDePinos }) }
}
