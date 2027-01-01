/**
 * OS GESTOS DO BAIRRO (P30): contornar, mudar as escolhas, sortear de novo, trocar a cor, encher os vazios e apagar. Cada
 * um devolve a cena nova, as ruas que nasceram e as que saem. A casa que o gesto não toca continua a MESMA tupla. Puro.
 */
import type { FloorPiece } from '../../types/map'
import type { BairroDoMapa, EscolhasDoBairro, LoteVazio, PaletaDoBairro, RuaDoBairro } from '../../types/mapa/cidade'
import type { EstiloBranco } from '../../types/mapa/estiloDaCidade'
import type { ClasseDoBairro, EnfeitesDoImperio } from '../../types/mapa/imperio'
import type { TerrenoDaCidade } from '../../types/mapa/terrenoDaCidade'
import { arredoresMudaram, type GestoDosArredores } from './arredores'
import { JEITO_DA_CLASSE, paletaDaClasse } from './imperio/estilos'
import { avisoDosMonumentos, mudarMonumento, porMonumento, type GestoDoMonumento, type PorMonumento } from './imperio/gestosDoImperio'
import { tracarBecos, type FazerRua } from './becos'
import { longeDeTudo } from './campo'
import { RUA, caixaDosPontos, cantosDoRetangulo, comprimento, curto, dentroDoContorno, enxugar, type Ponto } from './contas'
import { comArmazens, encher, type ZonaDoGesto } from './encher'
import { apagarMuralha, fazerGestoDaMuralha, type GestoDaMuralha } from './gestosDaMuralha'
import { fazerGestoDaRua, type GestoDaRua, type MudancaDaRua } from './gestosDaRua'
import { fazerGestoDoMoinho, type GestoDoMoinho } from './gestoDoMoinho'
import { mudarMoinhos, type GestoDosMoinhos } from './gestosDosMoinhos'
import { ehIlhaNova, fazerGestoNaIlha, type GestoNaIlha, type PedidoNaIlha } from './mar/ilhas/gestosDasIlhas'
import { ilhaNova } from './mar/ilhas/ilhaNova'
import { fazerGestoNoMar, type GestoNoMar, type PedidoNoMar } from './mar/acomodar'
import { comAsObras } from './mar/travessias'
import { loteDaCasa } from './casasSeguidas'
import { BAIRRO, MARCAS, N } from './modelos'
import { mexerNaPraca, type GestoNaPraca } from './pecasDaPraca'
import { acertarAPraca, acertarAsPracas } from './praca'
import { AVISO_DO_TETO, semMudar, type ResultadoDoGesto } from './resultado'
import { MATERIAL_DA_RUA, MATERIAL_DO_BECO, assinaturaDaRua, idDaRuaDoBairro, pecaDaRua, ruaDoBairro } from './ruas'
import { terrenoDoBairro, type CenaDaCidade, type RuaDaCena } from './terreno'

export const ESCOLHAS_PADRAO: Readonly<EscolhasDoBairro> = { aperto: 0.8, torto: 0.35, tamanho: 0.5, becos: true, patio: true }
export const PALETA_PADRAO: PaletaDoBairro = 'barro'
/** Letras no nome de um bairro: o cartão e a leitura do arquivo usam a mesma conta. */
export const TETO_DO_NOME = 60
/** O menor lado de um bairro, em casas da grade. */
export const LADO_MINIMO = 8
/** Desvio que o traço da mão perde, em casas. */
const TOLERANCIA_DO_CONTORNO = 0.6

export type GestoDoBairro =
  /** `estilo` = o do cartão, quando este bairro é o começo da cidade: no mapa que já tem uma, vale o dela. */
  | { readonly tipo: 'contornar'; readonly contorno: readonly Ponto[]; readonly semente: number; readonly escolhas: EscolhasDoBairro; readonly paleta: PaletaDoBairro; readonly estilo?: EstiloBranco; readonly classe?: ClasseDoBairro }
  | { readonly tipo: 'escolhas'; readonly bairro: number; readonly muda: Partial<EscolhasDoBairro> }
  | { readonly tipo: 'paleta'; readonly bairro: number; readonly paleta: PaletaDoBairro }
  /** Só na capital: quem mora ali. O telhado, o tamanho e o aperto das casas vão juntos. */
  | { readonly tipo: 'classe'; readonly bairro: number; readonly classe: ClasseDoBairro }
  | { readonly tipo: 'sortear'; readonly bairro: number; readonly semente: number }
  | { readonly tipo: 'encher'; readonly bairro: number }
  /** `muralhas` = as que a borracha pegou na mesma passada. */
  | { readonly tipo: 'apagarCasas'; readonly casas: readonly number[]; readonly muralhas?: readonly number[] }
  | { readonly tipo: 'apagarBairro'; readonly bairro: number }
  | GestoNaPraca

/** As casas todas com outro estilo. `null` = de volta às telhas. Só a pintura e os enfeites mudam. */
export interface GestoDoEstilo {
  readonly tipo: 'mudarEstilo'
  readonly estilo: EstiloBranco | null
}

/** O verde, a riqueza e as bandeiras da capital: nenhuma pedra sai do lugar. */
export interface GestoDosEnfeites {
  readonly tipo: 'mudarImperio'
  readonly muda: Partial<EnfeitesDoImperio>
}

/** O que há em volta da cidade. `null` = a grama de sempre. */
export interface GestoDoTerreno {
  readonly tipo: 'mudarTerreno'
  readonly terreno: TerrenoDaCidade | null
}

export type GestoDaCidade = GestoDoMonumento | PorMonumento | GestoDoBairro | GestoDaRua | GestoDaMuralha | GestoDosArredores | GestoDoEstilo | GestoDosMoinhos | GestoDoMoinho | GestoDosEnfeites | GestoDoTerreno | GestoNaIlha | GestoNoMar
/** O gesto como a tela o pede, antes de saber em que mapa a conta vai correr. */
export type GestoPedido = Exclude<GestoDaCidade, { tipo: 'mudarRua' | 'moverIlha' | 'refazerIlha' | 'apagarIlha' | GestoNoMar['tipo'] }> | MudancaDaRua | PedidoNaIlha | PedidoNoMar

const comBairro = (cena: CenaDaCidade, novo: BairroDoMapa): readonly BairroDoMapa[] => cena.bairros.map((b) => (b.id === novo.id ? novo : b))

/** Bairro que terminou sem casa: só conta a rua que passa por dentro dele, não a que existe noutro canto do mapa. */
function avisoSemCasa(cena: CenaDaCidade, bairro: BairroDoMapa): string {
  return terrenoDoBairro(cena, bairro, []).M.m.includes(RUA)
    ? 'Nenhuma casa coube neste bairro: falta lugar livre na beira da rua.'
    : 'Este bairro não tem rua. Puxe uma rua por dentro dele ou ligue Becos.'
}

/** Refaz o bairro inteiro com a semente dele. Casa marcada e rua que o mestre mexeu ficam; lote apagado continua vazio. */
function refazer(cena: CenaDaCidade, bairro: BairroDoMapa): ResultadoDoGesto {
  const ficam = cena.casas.filter((c) => c[BAIRRO] !== bairro.id || c[MARCAS] !== 0)
  const becosDeAntes = cena.ruas.filter((r) => r.bairro === bairro.id && r.beco)
  const semBecos: CenaDaCidade = { ...cena, bairros: comBairro(cena, bairro), casas: ficam, ruas: cena.ruas.filter((r) => !becosDeAntes.includes(r)) }
  const doCais = comArmazens(semBecos, bairro)
  const base: CenaDaCidade = { ...semBecos, casas: [...ficam, ...doCais.casas], proximo: doCais.proximo }
  const ocupados = new Set(cena.ruas.map((r) => r.id))
  const pecas: FloorPiece[] = []
  let proximo = base.proximo
  const fazerRua: FazerRua = (pontos, largura, chave, beco) => {
    const { id, numero } = idDaRuaDoBairro(bairro.semente, proximo, ocupados)
    proximo = numero
    const peca = pecaDaRua(id, pontos, largura, beco ? MATERIAL_DO_BECO : MATERIAL_DA_RUA, cena.grade)
    const rua = peca === null ? null : ruaDoBairro(peca, chave, bairro.id, cena.grade)
    if (peca === null || rua === null) return null
    proximo += 1
    pecas.push(peca)
    return rua
  }
  const novas = tracarBecos(base, bairro, base.casas, fazerRua)
  // O beco que a conta recusou depois de desenhado (pisava em casa) não vai para o chão.
  const usadas = new Set(novas.map((r) => r.id))
  const ruasNovas = pecas.filter((p) => usadas.has(p.id))
  const deAntes = bairro.ruasDele.filter(([id]) => base.ruas.some((r) => r.id === id))
  const ruasDele: RuaDoBairro[] = [...deAntes, ...ruasNovas.flatMap((p) => novas.filter((r) => r.id === p.id).map((r): RuaDoBairro => [r.id, r.chave, assinaturaDaRua(p)]))]
  const pronto: BairroDoMapa = { ...bairro, ruasDele }
  const comRuas: CenaDaCidade = { ...base, bairros: comBairro(base, pronto), ruas: [...base.ruas, ...novas], proximo }
  const r = encher(comRuas, pronto)
  const nasceram = doCais.casas.length + r.casas.length
  const avisos = [...(nasceram === 0 && !r.noTeto ? [avisoSemCasa(comRuas, pronto)] : []), ...(r.noTeto ? [AVISO_DO_TETO] : [])]
  return {
    cena: { ...comRuas, casas: [...base.casas, ...r.casas], proximo: r.proximo },
    ruasNovas,
    ruasTrocadas: [],
    ruasQueSaem: becosDeAntes.map((b) => b.id),
    nasceram,
    sairam: cena.casas.length - ficam.length,
    avisos,
    bairro: bairro.id,
  }
}

/** O bairro refeito, com a praça no lugar dela. */
const refazerComAPraca = (cena: CenaDaCidade, bairro: BairroDoMapa): ResultadoDoGesto => acertarAPraca(refazer(cena, bairro), bairro.id, bairro.praca === undefined)

function contornar(cena: CenaDaCidade, gesto: Extract<GestoDoBairro, { tipo: 'contornar' }>): ResultadoDoGesto {
  const contorno = enxugar(gesto.contorno, TOLERANCIA_DO_CONTORNO).map(([x, y]): Ponto => [curto(x), curto(y)])
  const [x0, y0, x1, y1] = contorno.length > 2 ? caixaDosPontos(contorno) : [0, 0, 0, 0]
  if (x1 - x0 < LADO_MINIMO || y1 - y0 < LADO_MINIMO) return semMudar(cena, 'O bairro ficou pequeno demais: precisa de pelo menos 8 x 8 quadrados.')
  const escolhas: EscolhasDoBairro = { ...gesto.escolhas, campo: gesto.escolhas.campo ?? longeDeTudo(cena, contorno) }
  const bairro: BairroDoMapa = { id: cena.proximo, contorno, semente: gesto.semente, escolhas, paleta: gesto.paleta, vazios: [], ruasDele: [], ...(gesto.classe === undefined ? {} : { classe: gesto.classe }) }
  const r = refazerComAPraca({ ...cena, bairros: [...cena.bairros, bairro], proximo: cena.proximo + 1 }, bairro)
  // A casa que a praça tirou nem chegou a aparecer: nasceram as que ficaram, as mesmas que o cartão conta.
  const ficaram = r.cena.casas.filter((c) => c[BAIRRO] === bairro.id).length
  return { ...r, nasceram: ficaram, sairam: r.sairam - (r.nasceram - ficaram) }
}

function mudarEscolhas(cena: CenaDaCidade, bairro: BairroDoMapa, muda: Partial<EscolhasDoBairro>): ResultadoDoGesto {
  const escolhas: EscolhasDoBairro = { ...bairro.escolhas, ...muda }
  const antes = bairro.escolhas
  const mudouACasa = antes.aperto !== escolhas.aperto || antes.torto !== escolhas.torto || antes.tamanho !== escolhas.tamanho || antes.becos !== escolhas.becos
  const mudouAPraca = (antes.praca === true) !== (escolhas.praca === true)
  if (!mudouACasa && !mudouAPraca && antes.patio === escolhas.patio && (antes.campo === true) === (escolhas.campo === true)) return semMudar(cena)
  const novo: BairroDoMapa = { ...bairro, escolhas }
  if (mudouACasa) return refazerComAPraca(cena, novo)
  // O pátio e o campo em volta são só do quintal, e a praça abre o espaço dela: refazer o bairro por eles tirava quase todas as casas do lugar.
  const comEscolhas: ResultadoDoGesto = { ...semMudar({ ...cena, bairros: comBairro(cena, novo) }), bairro: bairro.id }
  return mudouAPraca ? acertarAPraca(comEscolhas, bairro.id, true) : comEscolhas
}

/** O lote que volta a ter casa, e um pouco em volta dele. */
function zonaDosVazios(vazios: readonly LoteVazio[]): ZonaDoGesto {
  const lotes = vazios.map(([x, y, giro, w, d]) => ({ x, y, P: cantosDoRetangulo(x, y, giro, w, d, 1) }))
  return {
    lotes: vazios,
    aceita: (x, y) => lotes.some((l) => dentroDoContorno(l.P, x, y)),
    perto: (x, y) => lotes.some((l) => comprimento(l.x - x, l.y - y) < 9),
  }
}

function encherVazios(cena: CenaDaCidade, bairro: BairroDoMapa): ResultadoDoGesto {
  if (bairro.vazios.length === 0) return semMudar(cena)
  const novo: BairroDoMapa = { ...bairro, vazios: [] }
  const base: CenaDaCidade = { ...cena, bairros: comBairro(cena, novo) }
  const r = encher(base, novo, zonaDosVazios(bairro.vazios))
  // A casa apagada de cima de uma ponte volta com a conta das pontes: ali não há beira de rua para encher.
  const comPontes = comAsObras({ ...base, casas: [...cena.casas, ...r.casas], proximo: r.proximo })
  return { ...semMudar(comPontes.cena, ...(r.noTeto ? [AVISO_DO_TETO] : [])), nasceram: r.casas.length + comPontes.nasceram, bairro: bairro.id }
}

/** As casas e, por cima delas, as muralhas: a passada da borracha é um passo só no desfazer. */
function apagarCasasEMuralhas(cena: CenaDaCidade, casas: readonly number[], muralhas: readonly number[]): ResultadoDoGesto {
  return muralhas.reduce((r, id): ResultadoDoGesto => {
    const depois = apagarMuralha(r.cena, id)
    return { ...r, cena: depois.cena, nasceram: r.nasceram + depois.nasceram, sairam: r.sairam + depois.sairam, avisos: [...r.avisos, ...depois.avisos] }
  }, apagarCasas(cena, casas))
}

function apagarCasas(cena: CenaDaCidade, numeros: readonly number[]): ResultadoDoGesto {
  const pedidas = new Set(numeros)
  const saem = cena.casas.filter((c) => pedidas.has(c[N]))
  if (saem.length === 0) return semMudar(cena)
  const bairros = cena.bairros.map((b) => {
    const dele = saem.filter((c) => c[BAIRRO] === b.id)
    return dele.length === 0 ? b : { ...b, vazios: [...b.vazios, ...dele.map(loteDaCasa)] }
  })
  return { ...semMudar({ ...cena, bairros, casas: cena.casas.filter((c) => !pedidas.has(c[N])) }), sairam: saem.length, bairro: saem[0][BAIRRO] }
}

/** O bairro sai com as casas e com as ruas que ele criou; a que o mestre mexeu fica no chão. */
function apagarBairro(cena: CenaDaCidade, bairro: BairroDoMapa): ResultadoDoGesto {
  const saem = cena.ruas.filter((r: RuaDaCena) => r.bairro === bairro.id && r.intacta)
  const casas = cena.casas.filter((c) => c[BAIRRO] !== bairro.id)
  return {
    ...semMudar({ ...cena, bairros: cena.bairros.filter((b) => b !== bairro), casas, ruas: cena.ruas.filter((r) => !saem.includes(r)) }),
    ruasQueSaem: saem.map((r) => r.id),
    sairam: cena.casas.length - casas.length,
  }
}

function mudarEstilo(cena: CenaDaCidade, { estilo }: GestoDoEstilo): ResultadoDoGesto {
  const { estilo: antes, ...resto } = cena
  if (JSON.stringify(antes ?? null) === JSON.stringify(estilo)) return semMudar(cena)
  return semMudar(estilo === null ? resto : { ...resto, estilo })
}

function mudarImperio(cena: CenaDaCidade, { muda }: GestoDosEnfeites): ResultadoDoGesto {
  if (cena.imperio === undefined) return semMudar(cena)
  const imperio = { ...cena.imperio, ...muda }
  return JSON.stringify(imperio) === JSON.stringify(cena.imperio) ? semMudar(cena) : semMudar({ ...cena, imperio })
}

function mudarTerreno(cena: CenaDaCidade, { terreno }: GestoDoTerreno): ResultadoDoGesto {
  const { emVolta: antes, ...resto } = cena
  if (JSON.stringify(antes ?? null) === JSON.stringify(terreno)) return semMudar(cena)
  return semMudar(terreno === null ? resto : { ...resto, emVolta: terreno })
}

export function fazerGesto(cena: CenaDaCidade, gesto: GestoDaCidade): ResultadoDoGesto {
  switch (gesto.tipo) {
    case 'mudarImperio': return mudarImperio(cena, gesto)
    case 'mudarMonumento':
    case 'apagarMonumento': return mudarMonumento(cena, gesto)
    case 'porMonumento': return porMonumento(cena, gesto)
    case 'mudarTerreno': return mudarTerreno(cena, gesto)
    case 'mudarEstilo': return mudarEstilo(cena, gesto)
    case 'mudarMoinhos': return mudarMoinhos(cena, gesto)
    case 'porMoinho': case 'mudarMoinho': case 'copiarMoinho': case 'tirarMoinho': return fazerGestoDoMoinho(cena, gesto)
    case 'contornar': {
      const comEstilo = gesto.estilo === undefined ? cena : { ...cena, estilo: gesto.estilo }
      return ehIlhaNova(cena, gesto.contorno) ? ilhaNova(comEstilo, gesto.contorno, (comTerra) => contornar(comTerra, gesto)) : contornar(comEstilo, gesto)
    }
    case 'moverIlha':
    case 'refazerIlha':
    case 'apagarIlha': return fazerGestoNaIlha(cena, gesto)
    case 'puxarABeira':
    case 'porFarol': return fazerGestoNoMar(cena, gesto)
    case 'apagarCasas': return apagarCasasEMuralhas(cena, gesto.casas, gesto.muralhas ?? [])
    case 'arredoresMudaram': return arredoresMudaram(cena, gesto)
    case 'puxarRua':
    case 'mudarLigacao':
    case 'mudarRua':
    case 'apagarRua': {
      const r = acertarAsPracas(fazerGestoDaRua(cena, gesto))
      return { ...r, avisos: [...r.avisos, ...avisoDosMonumentos(cena, r.cena)] }
    }
    case 'ruasMudaram': return acertarAsPracas(fazerGestoDaRua(cena, gesto))
    case 'puxarMuralha':
    case 'muralhaEmVolta':
    case 'mudarMuralha':
    case 'apagarMuralha': return fazerGestoDaMuralha(cena, gesto)
    default: return noBairro(cena, gesto)
  }
}

function noBairro(cena: CenaDaCidade, gesto: Exclude<GestoDoBairro, { tipo: 'contornar' | 'apagarCasas' }>): ResultadoDoGesto {
  const bairro = cena.bairros.find((b) => b.id === gesto.bairro)
  if (bairro === undefined) return semMudar(cena)
  switch (gesto.tipo) {
    case 'escolhas': return mudarEscolhas(cena, bairro, gesto.muda)
    case 'paleta': return gesto.paleta === bairro.paleta ? semMudar(cena) : { ...semMudar({ ...cena, bairros: comBairro(cena, { ...bairro, paleta: gesto.paleta }) }), bairro: bairro.id }
    case 'classe': return cena.imperio === undefined || gesto.classe === bairro.classe ? semMudar(cena) : refazerComAPraca(cena, { ...bairro, classe: gesto.classe, paleta: paletaDaClasse(cena.imperio.estilo, gesto.classe), escolhas: { ...bairro.escolhas, ...JEITO_DA_CLASSE[gesto.classe] } })
    case 'sortear': return refazerComAPraca(cena, { ...bairro, semente: gesto.semente })
    case 'encher': return encherVazios(cena, bairro)
    case 'apagarBairro': return apagarBairro(cena, bairro)
    case 'mexerNaPraca':
    case 'limparAPraca': return mexerNaPraca(cena, bairro, gesto)
  }
}
