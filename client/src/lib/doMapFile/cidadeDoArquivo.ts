/** A leitura tolerante da CIDADE (`types/mapa/cidade.ts`) do `map.json`: a casa ou o bairro torto sai, e o resto fica. */
import { lugarDoBloco } from '../../regras/cidade/blocoDoQuintal'
import { TETO_DE_CASAS } from '../../regras/cidade/encher'
import { lerEstilo, lerLuzes, lerMoinhos, lerRuasAcesas } from '../../regras/cidade/estilo'
import { lerCorDaHora } from '../../regras/luz/corDaHora'
import { ESCOLHAS_PADRAO, TETO_DO_NOME } from '../../regras/cidade/gestos'
import { lerChaoDeAntes } from '../../regras/cidade/emVolta/chaoEmVolta'
import { lerTerrenoDaCidade } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { lerObras } from '../../regras/cidade/imperio/corpos'
import { lerAquedutos, lerClasse, lerImperio, lerMonumentos } from '../../regras/cidade/imperio/escolhas'
import { PALETAS_DO_IMPERIO } from '../../regras/cidade/imperio/estilos'
import { PALETAS, PORTAO, serveDeCor, serveDeModelo } from '../../regras/cidade/modelos'
import { temMoinhoDaMao } from '../../regras/cidade/moinho'
import { ehPecaDoQuintal } from '../../regras/cidade/pecasDaPraca'
import { lerMar, lerTerras } from '../../regras/cidade/mar/escolhas'
import { LIMITES_DA_MURALHA, MURALHA_PADRAO, type MedidasDaMuralha } from '../../regras/cidade/muralha'
import { escolhasLidas } from '../../regras/cidade/pronta/escolhas'
import { lerConstrutor } from '../../regras/construtor/guardado'
import { serveDePintura } from '../../regras/construtor/roupaDeHoje'
import type { MapData } from '../../types/map'
import type { BairroDoMapa, BlocoDoQuintal, CasaAberta, CasaLeve, CidadeDoMapa, CidadePronta, EscolhasDoBairro, LoteVazio, MuralhaDoMapa, PecaDoMuro, PortaoDaMuralha, PracaDoBairro, RuaDoBairro } from '../../types/mapa/cidade'
import type { ManchaDaCidade } from '../../types/mapa/formatoDaCidade'
import { TETO_DE_MORADORES_POR_CASA } from '../../types/populacao'
import { leitorTolerante } from '../fio/leitorTolerante'
import { isRecord } from '../fio/validar'
import { lerTirado } from './tiradoDoArquivo'

const TETO_DE_PONTOS = 2000
const TETO_DE_BLOCOS = 20_000
/** Cabem umas 600 peças: num quadrado de 16 x 16 casas o quintal cheio não passa de 160. */
const TETO_DO_BLOCO = 8192
/** O que cabe em cima de um telhado não chega perto disto. */
const TETO_DO_QUE_JA_ESTAVA = 1000
const TETO_DE_MURALHAS = 200
const TETO_DE_PECAS = 5000
const TETO_DE_MANCHAS = 60
/** Maior lado de uma peça de muralha e maior raio de praça, em casas: o portão mais largo não chega perto disto. */
const TETO_DA_MEDIDA = 100
/** O degrau mais alto dos formatos fica perto da metade disto, em casas. */
const MAIOR_DEGRAU = 40

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const inteiro = (v: unknown, teto = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < teto
const numeros = (v: unknown, quantos: number): v is number[] => Array.isArray(v) && v.length === quantos && v.every(numero)
const fracao = (v: unknown, padrao: number): number => (numero(v) ? Math.min(1, Math.max(0, v)) : padrao)
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

/** A medida, a forma e a cor que o mestre escolheu à mão vêm em números acima dos da lista, e cada um se confere. */
export function lerCasa(v: unknown): CasaLeve | null {
  if (!numeros(v, 9)) return null
  const [n, x, y, giro, modelo, pintura, cor, bairro, marcas] = v
  if (!inteiro(n) || !inteiro(modelo) || !serveDeModelo(modelo) || !inteiro(pintura) || !serveDePintura(pintura) || !inteiro(cor) || !serveDeCor(cor) || !inteiro(bairro) || !inteiro(marcas)) return null
  return [n, x, y, giro, modelo, pintura, cor, bairro, marcas]
}

function lerEscolhas(v: unknown): EscolhasDoBairro {
  const e = isRecord(v) ? v : {}
  return {
    aperto: fracao(e.aperto, ESCOLHAS_PADRAO.aperto),
    torto: fracao(e.torto, ESCOLHAS_PADRAO.torto),
    tamanho: fracao(e.tamanho, ESCOLHAS_PADRAO.tamanho),
    becos: e.becos !== false,
    patio: e.patio !== false,
    ...(typeof e.campo === 'boolean' ? { campo: e.campo } : {}),
    ...(typeof e.praca === 'boolean' ? { praca: e.praca } : {}),
  }
}

const medida = (v: unknown): v is number => numero(v) && v > 0 && v <= TETO_DA_MEDIDA

/** Muito mais do que cabe numa praça. */
const TETO_DE_PECAS_DA_PRACA = 80
const [MENOR_PECA, MAIOR_PECA] = [0.1, 2.5]

/** A peça torta sai sozinha; a lista ausente deixa a praça como ela nasce. */
function lerPecasDaPraca(v: unknown, raio: number): Pick<PracaDoBairro, 'pecas'> {
  if (!Array.isArray(v)) return {}
  const perto = (n: unknown): n is number => numero(n) && Math.abs(n) <= raio
  return {
    pecas: v.slice(0, TETO_DE_PECAS_DA_PRACA).flatMap((p: unknown) =>
      isRecord(p) && ehPecaDoQuintal(p.peca) && perto(p.x) && perto(p.y) && numero(p.giro) && numero(p.tam) && p.tam >= MENOR_PECA && p.tam <= MAIOR_PECA ? [{ peca: p.peca, x: p.x, y: p.y, giro: p.giro, tam: p.tam }] : [],
    ),
  }
}

function lerPraca(v: unknown): Pick<BairroDoMapa, 'praca'> {
  return isRecord(v) && numero(v.x) && numero(v.y) && medida(v.raio) ? { praca: { x: v.x, y: v.y, raio: v.raio, ...lerPecasDaPraca(v.pecas, v.raio) } } : {}
}

function lerQuemMora(v: unknown): Pick<BairroDoMapa, 'quemMora'> {
  return isRecord(v) && typeof v.zona === 'string' && v.zona !== '' && inteiro(v.porCasa, TETO_DE_MORADORES_POR_CASA + 1) && v.porCasa > 0 ? { quemMora: { zona: v.zona, porCasa: v.porCasa } } : {}
}

function lerMuralha(v: unknown): MuralhaDoMapa | null {
  if (!isRecord(v) || !inteiro(v.id)) return null
  const p = lista(v.p).slice(0, TETO_DE_PONTOS).flatMap((q) => (numeros(q, 2) ? [[q[0], q[1]] as const] : [])) // as const: o ponto como par
  const fechada = v.fechada === true
  if (p.length < (fechada ? 3 : 2)) return null
  const daRegua = (qual: keyof MedidasDaMuralha): number => {
    const [minimo, maximo] = LIMITES_DA_MURALHA[qual]
    const valor = v[qual]
    return numero(valor) ? Math.min(maximo, Math.max(minimo, valor)) : MURALHA_PADRAO[qual]
  }
  const pecas = lista(v.pecas).slice(0, TETO_DE_PECAS).flatMap((q): PecaDoMuro[] => {
    // A do muro que divide um terraço traz um número a mais: quanto o chão cai do lado de fora.
    if (numeros(q, 7) && inteiro(q[0], PORTAO + 1) && medida(q[4]) && medida(q[5]) && Math.abs(q[6]) <= MAIOR_DEGRAU) return [[q[0], q[1], q[2], q[3], q[4], q[5], q[6]]]
    return numeros(q, 6) && inteiro(q[0], PORTAO + 1) && medida(q[4]) && medida(q[5]) ? [[q[0], q[1], q[2], q[3], q[4], q[5]]] : []
  })
  const portoes = lista(v.portoes).slice(0, TETO_DE_PECAS).flatMap((q): PortaoDaMuralha[] => {
    if (!Array.isArray(q) || q.length !== 5) return []
    const [parede, x, y, s, vao]: unknown[] = q
    return typeof parede === 'string' && parede !== '' && numero(x) && numero(y) && numero(s) && numero(vao) ? [[parede, x, y, s, vao]] : []
  })
  const naAgua = Array.isArray(v.naAgua) ? { naAgua: lista(v.naAgua).slice(0, TETO_DE_PONTOS).flatMap((q) => (numeros(q, 2) && q[1] > q[0] ? [[q[0], q[1]] as const] : [])) } : {} // as const: o pedaço como par
  return {
    id: v.id, p, fechada, largura: daRegua('largura'), cadaTorre: daRegua('cadaTorre'), quina: daRegua('quina'), ...(numero(v.degrau) && v.degrau > 0 ? { degrau: Math.min(MAIOR_DEGRAU, v.degrau) } : {}),
    ...lerNoMuro('tiradas', v.tiradas), ...lerNoMuro('postas', v.postas), ...lerNoMuro('portoesPostos', v.portoesPostos), ...naAgua, pecas, portoes,
  }
}
/** O que o mestre pôs ou tirou à mão: cada um pelo lado do muro e por onde ele fica nesse lado. */
function lerNoMuro(campo: 'tiradas' | 'postas' | 'portoesPostos', v: unknown): Partial<Pick<MuralhaDoMapa, typeof campo>> {
  const lugares = lista(v).slice(0, TETO_DE_PONTOS).flatMap((q) => (numeros(q, 2) && inteiro(q[0]) && q[1] >= 0 && q[1] <= 1 ? [[q[0], q[1]] as const] : [])) // as const: o lugar como par
  return lugares.length === 0 ? {} : { [campo]: lugares }
}

function lerBairro(v: unknown): BairroDoMapa | null {
  if (!isRecord(v) || !inteiro(v.id)) return null
  const contorno = lista(v.contorno).slice(0, TETO_DE_PONTOS).flatMap((p) => (numeros(p, 2) ? [[p[0], p[1]] as const] : []))
  if (contorno.length < 3) return null
  const nome = typeof v.nome === 'string' ? v.nome.slice(0, TETO_DO_NOME) : ''
  const classe = lerClasse(v.classe)
  return {
    id: v.id,
    ...(nome === '' ? {} : { nome }),
    ...(classe === undefined ? {} : { classe }),
    contorno,
    semente: numero(v.semente) ? Math.trunc(v.semente) : 1,
    escolhas: lerEscolhas(v.escolhas),
    paleta: [...PALETAS, ...PALETAS_DO_IMPERIO].find((p) => p.id === v.paleta)?.id ?? PALETAS[0].id,
    vazios: lista(v.vazios).flatMap((l): LoteVazio[] => (numeros(l, 5) ? [[l[0], l[1], l[2], l[3], l[4]]] : [])),
    ruasDele: lista(v.ruasDele).flatMap((r): RuaDoBairro[] => {
      if (!Array.isArray(r) || r.length !== 3) return []
      const [id, chave, assinatura]: unknown[] = r
      return typeof id === 'string' && inteiro(chave) && typeof assinatura === 'string' ? [[id, chave, assinatura]] : []
    }),
    ...lerPraca(v.praca),
    ...lerQuemMora(v.quemMora),
  }
}

function lerAberta(v: unknown): CasaAberta | null {
  if (!isRecord(v) || typeof v.sala !== 'string' || v.sala === '') return null
  const c = lerCasa(v.c)
  const jaEstavam = lista(v.jaEstavam).filter((id): id is string => typeof id === 'string').slice(0, TETO_DO_QUE_JA_ESTAVA)
  return c === null ? null : { c, sala: v.sala, ...(jaEstavam.length === 0 ? {} : { jaEstavam }), ...(v.telhado === 'fechado' ? { telhado: 'fechado' } : {}), ...(v.mostrada === true ? { mostrada: true } : {}) }
}

function lerBloco(v: unknown): BlocoDoQuintal | null {
  if (!isRecord(v) || typeof v.id !== 'string' || typeof v.p !== 'string' || v.p.length > TETO_DO_BLOCO || lugarDoBloco(v.id) === null) return null
  return { id: v.id, p: v.p }
}

/** O meio e a cor de cada bairro do formato. */
function lerManchas(v: unknown): Pick<CidadePronta, 'manchas'> {
  const manchas = lista(v).slice(0, TETO_DE_MANCHAS).flatMap((m): ManchaDaCidade[] => {
    if (!Array.isArray(m) || m.length !== 3) return []
    const [x, y, cor]: unknown[] = m
    const paleta = [...PALETAS, ...PALETAS_DO_IMPERIO].find((p) => p.id === cor)?.id
    return numero(x) && numero(y) && paleta !== undefined ? [[x, y, paleta]] : []
  })
  return manchas.length === 0 ? {} : { manchas }
}

/** De que botão a cidade nasceu; torto, ela conta como feita à mão. */
function lerPronta(v: unknown): Pick<CidadeDoMapa, 'pronta'> {
  if (!isRecord(v) || !inteiro(v.semente) || typeof v.marca !== 'string' || !numeros(v.origem, 2) || !numeros(v.lados, 2)) return {}
  const escolhas = escolhasLidas(v.escolhas)
  const botao = v.botao === 'encher' ? 'encher' : 'pronta'
  const ruas = lista(v.ruas).filter((id): id is string => typeof id === 'string')
  const objetos = lista(v.objetos).filter((id): id is string => typeof id === 'string')
  return {
    pronta: {
      semente: v.semente, escolhas, botao, ruas,
      casas: inteiro(v.casas, TETO_DE_CASAS + 1) ? v.casas : botao === 'encher' ? escolhas.casas : escolhas.tamanhoDaPronta,
      origem: [v.origem[0], v.origem[1]], lados: [v.lados[0], v.lados[1]],
      grama: typeof v.grama === 'string' ? v.grama : '',
      ...(objetos.length === 0 ? {} : { objetos }),
      ...lerManchas(v.manchas),
      // Sem as ruas dela, trocar a cidade levaria as do mestre junto: ela passa a ser dele.
      marca: Array.isArray(v.ruas) ? v.marca : '',
    },
  }
}

/** O mar da cidade. Sem a água dele no mapa, ele não vale: quem usa confere o id. */
const lerMarDaCidade = (v: unknown): Pick<CidadeDoMapa, 'mar'> => (isRecord(v) && typeof v.agua === 'string' && v.agua !== '' ? { mar: { agua: v.agua, ...lerMar(v), navio: v.navio === true, ...lerTerras(v.terras), ...(v.canal === true ? { canal: v.canal } : {}), ...(v.doce === true ? { doce: v.doce } : {}), ...(v.abismo === true ? { abismo: v.abismo } : {}) } } : {})

/** O estilo das casas, os moinhos, as luzes e a cor da hora. O torto sai: as casas voltam às telhas, as luzes se apagam, e a tinta é a de sempre. */
function lerAparencia(v: Record<string, unknown>): Pick<CidadeDoMapa, 'estilo' | 'moinhos' | 'luzes' | 'ruasAcesas' | 'corDaHora'> {
  const [estilo, moinhos] = [lerEstilo(v.estilo), lerMoinhos(v.moinhos)]
  return { ...(estilo === undefined ? {} : { estilo }), ...(moinhos === undefined ? {} : { moinhos }), ...lerLuzes(v.luzes), ...lerRuasAcesas(v.ruasAcesas), ...lerCorDaHora(v.corDaHora) }
}

/** A capital: as escolhas dela, os monumentos, o que está de pé neles e os aquedutos. Fora dela só há o castelo. */
function lerCapital(v: Record<string, unknown>): Pick<CidadeDoMapa, 'imperio' | 'monumentos' | 'obras' | 'aquedutos'> {
  const [monumentos, aquedutos, obras] = [lerMonumentos(v.monumentos), lerAquedutos(v.aquedutos), lerObras(v.obras)]
  if (!isRecord(v.imperio)) {
    const castelos = monumentos.filter((m) => m.tipo === 'castelo')
    return castelos.length === 0 ? {} : { monumentos: castelos, ...(obras.length === 0 ? {} : { obras }) }
  }
  return { imperio: lerImperio(v.imperio), ...(monumentos.length === 0 ? {} : { monumentos }), ...(obras.length === 0 ? {} : { obras }), ...(aquedutos.length === 0 ? {} : { aquedutos }) }
}

/** Sem repetir a chave; o que não se leu já saiu. */
function semRepetir<T>(valores: readonly (T | null)[], chave: (v: T) => number | string): T[] {
  const vistas = new Set<number | string>()
  return valores.flatMap((v) => {
    if (v === null || vistas.has(chave(v))) return []
    vistas.add(chave(v))
    return [v]
  })
}

const opcionalDoMapa = leitorTolerante('arquivo:mapa')

export function cidadeDoArquivo(valor: unknown): Pick<MapData, 'cidade'> {
  if (!isRecord(valor) || !numero(valor.grade) || valor.grade <= 0) return {}
  const bairros = semRepetir(lista(valor.bairros).map(lerBairro), (b) => b.id)
  const muralhas = semRepetir(lista(valor.muralhas).slice(0, TETO_DE_MURALHAS).map(lerMuralha), (m) => m.id)
  const capital = lerCapital(valor)
  const construtor = opcionalDoMapa('cidade.construtor', valor.construtor, lerConstrutor)
  const tirado = opcionalDoMapa('cidade.tirado', valor.tirado, lerTirado)
  const aparencia = lerAparencia(valor)
  // Só com monumentos ou aquedutos ela ainda é uma cidade: o mestre tirou os bairros e o muro, e não o templo. Só com o que ele desenhou no Construtor, ou com o moinho que pôs, também.
  if (!temMoinhoDaMao(aparencia) && bairros.length === 0 && muralhas.length === 0 && capital.monumentos === undefined && capital.aquedutos === undefined && construtor === undefined) return {}
  // A casa da beira só pintada é de uma zona sem contorno, que só o Construtor guarda.
  const donos = new Set([...bairros.map((b) => b.id), ...(construtor?.dados.tabelas.zonas ?? []).map((z) => z.id)])
  // A aberta entra primeiro: ela já é sala no mapa, e o telhado repetido por cima dela é que sobra.
  const abertas = semRepetir(semRepetir(lista(valor.abertas).map(lerAberta), (a) => a.sala), (a) => a.c[0]).filter((a) => donos.has(a.c[7])).slice(0, TETO_DE_CASAS)
  const jaAbertas = new Set(abertas.map((a) => a.c[0]))
  const casas = semRepetir(lista(valor.casas).map(lerCasa), (c) => c[0]).filter((c) => donos.has(c[7]) && !jaAbertas.has(c[0])).slice(0, TETO_DE_CASAS - abertas.length)
  const maior = [...bairros.map((b) => b.id), ...(capital.monumentos ?? []).map((m) => m.id), ...(capital.aquedutos ?? []).map((a) => a.id), ...(aparencia.moinhos?.lugares ?? []).map(([id]) => id), ...muralhas.map((m) => m.id), ...casas.map((c) => c[0]), ...jaAbertas].reduce((a, b) => Math.max(a, b), 0)
  return {
    cidade: {
      grade: valor.grade,
      // O número gravado vale enquanto for maior: ele também conta as ruas que o bairro já criou.
      proximo: Math.max(maior + 1, inteiro(valor.proximo) ? valor.proximo : 1),
      bairros,
      casas,
      quintal: semRepetir(lista(valor.quintal).slice(0, TETO_DE_BLOCOS).map(lerBloco), (b) => b.id),
      ...(abertas.length === 0 ? {} : { abertas }),
      ...(muralhas.length === 0 ? {} : { muralhas }),
      ...lerPronta(valor.pronta),
      ...lerMarDaCidade(valor.mar),
      ...aparencia,
      ...capital,
      ...lerTerrenoDaCidade(valor.terreno),
      ...lerChaoDeAntes(valor.chaoDeAntes),
      ...(construtor === undefined ? {} : { construtor }),
      ...(tirado === undefined ? {} : { tirado }),
    },
  }
}
