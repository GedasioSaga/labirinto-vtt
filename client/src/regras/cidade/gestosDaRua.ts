/**
 * A RUA VIVA (P31): a rua puxada por cima das casas abre espaço e enche a beira dela. Mudar a largura, mover um ponto e
 * apagar refazem só em volta do traço: o quarteirão que ele não toca fica igual. A casa aberta, com nome ou mudada à mão
 * não sai do lugar. Puro.
 */
import type { FloorPiece } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { LigacaoDasIlhas, ObraDaRua, TravessiaDaRua } from '../../types/mapa/cidadeDoMar'
import { ALCANCE_DA_ROCA, LARGURA_DO_CAMPO, temCampo } from './campo'
import {
  caixaDosPontos, caixasSeTocam, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDaLinha, distanciaDoRetangulo, enxugar, medirLinha, pontoMaisPerto,
  type Caixa, type Cantos, type Ponto,
} from './contas'
import { comArmazens, encher, type ZonaDoGesto } from './encher'
import { campoDaCena, campoSemCais } from './mar/campoDaCena'
import { DITOS_DA_LIGACAO, travessiaDaRua, trocarALigacao } from './mar/ilhas/ligacao'
import { FEITIOS_DO_CAIS, comAsObras, dizerDaTravessia, linhaDoCais, linhaDoPier, obraNoMar, type FeitioDoCais } from './mar/travessias'
import { BAIRRO, MARCAS, MARCA_ABERTA, MARCA_DA_PONTE, X, Y, cantosDaCasa } from './modelos'
import { AVISO_DO_TETO, semMudar, type ResultadoDoGesto } from './resultado'
import { pecaDaRua, ruaDoMestre } from './ruas'
import type { LargoDaCidade } from '../../types/mapa/formatoDaCidade'
import { FOLGA_DA_RUA, trechosDasRuas, type CenaDaCidade, type RuaDaCena } from './terreno'

/** Até onde do traço o gesto pode trocar casa, em casas da grade. */
export const ALCANCE_DO_GESTO = 14
/** A ponta que chega a isto da beira de outra rua gruda no meio dela: o cruzamento emenda sozinho. */
const GRUDA_NA_RUA = 2
const MENOR_RUA = 4
const MENOR_CAIS = 5
/** Desvio que o traço da mão perde, em casas. */
const TOLERANCIA_DO_TRACO = 0.6
/** A frente da casa a mais que isto da beira já não dá para a rua. */
const FRENTE_NA_RUA = 1.2
/** A metade do maior telhado, com folga: quem está mais longe que isto nem entra na conta. */
const MAIOR_CASA = 8

/** O que o cartão pede: só o que mudou. O resto da rua é o do mapa na hora da conta: dois cliques seguidos somam. */
export interface MudancaDaRua {
  readonly tipo: 'mudarRua'
  readonly id: string
  readonly largura?: number
  readonly chao?: string
  /** `auto` = a largura da água decide. */
  readonly travessia?: TravessiaDaRua | 'auto'
}

export type GestoDaRua =
  | { readonly tipo: 'puxarRua'; readonly id: string; readonly traco: readonly Ponto[]; readonly largura: number; readonly chao: string; readonly feitio?: FeitioDoCais; readonly travessia?: TravessiaDaRua; /** De ponto a ponto: sem curva, e sem grudar as pontas. */ readonly reta?: true; readonly largo?: LargoDaCidade }
  /** Como se vai de uma ilha à outra, em todas as ruas que cruzam a água. */
  | { readonly tipo: 'mudarLigacao'; readonly ligacao: LigacaoDasIlhas }
  /** `peca` = o Caminho como está no mapa em que a conta corre (`gestoNoMapa`). */
  | (MudancaDaRua & { readonly peca: FloorPiece })
  | { readonly tipo: 'apagarRua'; readonly id: string }
  /** O mestre mexeu nas ruas com as ferramentas de sempre: o chão já está pronto, faltam as casas. */
  | { readonly tipo: 'ruasMudaram'; readonly antes: readonly TracoDaRua[]; readonly agora: readonly string[] }

export interface TracoDaRua {
  readonly linha: readonly Ponto[]
  readonly largura: number
  /** Do traço à casa mais perto. Ausente = a da rua. Só a muralha tem, e casa nenhuma dá a frente para ela. */
  readonly folga?: number
}

/** As casas que uma rua com este traço tocaria. `perto` = as candidatas da caixa, de um índice ou da lista inteira. */
export function casasNoCaminho(perto: (caixa: Caixa) => readonly CasaLeve[], { linha, largura, folga = FOLGA_DA_RUA }: TracoDaRua): CasaLeve[] {
  const margem = largura / 2 + folga
  const caixa = caixaDosPontos(linha, margem + MAIOR_CASA)
  return perto(caixa).filter((c) => {
    if (c[X] < caixa[0] || c[X] > caixa[2] || c[Y] < caixa[1] || c[Y] > caixa[3]) return false
    const P = cantosDaCasa(c)
    return linha.some((b, i) => i > 0 && distanciaDoRetangulo(P, linha[i - 1], b) < margem)
  })
}

const meioDaFrente = (P: Cantos): Ponto => [(P[2][0] + P[3][0]) / 2, (P[2][1] + P[3][1]) / 2]

/** As casas que só davam a frente para um traço que saiu: sem ele, ficariam sem rua. */
function semFrente(cena: CenaDaCidade, sairam: readonly TracoDaRua[]): CasaLeve[] {
  if (sairam.length === 0) return []
  const trechos = trechosDasRuas(cena.ruas)
  const caixas = sairam.map(({ linha, largura }) => caixaDosPontos(linha, largura / 2 + MAIOR_CASA))
  return cena.casas.filter((c) => {
    const [x, y] = meioDaFrente(cantosDaCasa(c))
    const eraDele = sairam.some(({ linha, largura }, i) => x > caixas[i][0] && x < caixas[i][2] && y > caixas[i][1] && y < caixas[i][3] && distanciaDaLinha(linha, x, y) - largura / 2 <= FRENTE_NA_RUA)
    return eraDele && !trechos.perto([x - 2, y - 2, x + 2, y + 2]).some((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r <= FRENTE_NA_RUA)
  })
}

/** A parte mexida: os lotes que saíram e a faixa em volta de cada traço. */
function zonaDoGesto(sairam: readonly CasaLeve[], tracos: readonly TracoDaRua[]): ZonaDoGesto {
  const contornos = sairam.map((c) => ({ P: cantosDaCasa(c, 1), x: c[X], y: c[Y] }))
  const faixas = tracos.map(({ linha }) => ({ linha, caixa: caixaDosPontos(linha, ALCANCE_DO_GESTO + MAIOR_CASA) }))
  const noTraco = (x: number, y: number, limite: number): boolean =>
    faixas.some(({ linha, caixa }) => x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3] && distanciaDaLinha(linha, x, y) <= limite)
  return {
    lotes: [],
    aceita: (x, y) => noTraco(x, y, ALCANCE_DO_GESTO) || contornos.some((c) => dentroDoContorno(c.P, x, y)),
    perto: (x, y) => noTraco(x, y, ALCANCE_DO_GESTO + 4) || contornos.some((c) => comprimento(c.x - x, c.y - y) < 9),
  }
}

/** Até onde o gesto pode ter mudado alguma coisa: fora daqui o quintal também fica como era. */
function caixaMexida(bairros: CenaDaCidade['bairros'], sairam: readonly CasaLeve[], tracos: readonly TracoDaRua[]): Caixa {
  const alcance = bairros.some(temCampo) ? ALCANCE_DA_ROCA : ALCANCE_DO_GESTO + MAIOR_CASA
  return caixaDosPontos([...tracos.flatMap(({ linha }) => caixaEmPontos(caixaDosPontos(linha, alcance))), ...sairam.flatMap((c) => caixaEmPontos(caixaDosPontos(cantosDaCasa(c), 9)))])
}
const caixaEmPontos = ([x0, y0, x1, y1]: Caixa): Ponto[] => [[x0, y0], [x1, y1]]

function avisoDasPresas(quem: QuemPassa, presas: readonly CasaLeve[]): string[] {
  if (presas.length === 0) return []
  const soAbertas = presas.every((c) => (c[MARCAS] & MARCA_ABERTA) !== 0)
  if (presas.length === 1) return [`${quem} passa por cima de uma casa ${soAbertas ? 'aberta' : 'mudada à mão'}, que ficou no lugar. Se quiser o espaço dela, apague a casa.`]
  return [`${quem} passa por cima de ${presas.length} casas ${soAbertas ? 'abertas' : 'abertas ou mudadas à mão'}, que ficaram no lugar. Se quiser o espaço delas, apague as casas.`]
}

/** Quem abre espaço, como o aviso diz. */
export type QuemPassa = 'A rua' | 'A muralha' | 'A praça' | 'O moinho'

/**
 * `cena` já vem com as ruas e as muralhas de depois. Tira quem está no caminho ou ficou sem rua, e enche só a zona do gesto.
 * `daFrente` = as casas que também dão o lote, sem estar no caminho: a que o mestre mexeu fica, e sem aviso.
 */
export function abrirEEncher(cena: CenaDaCidade, sairam: readonly TracoDaRua[], entraram: readonly TracoDaRua[], quem: QuemPassa = 'A rua', daFrente: readonly CasaLeve[] = []): Pick<ResultadoDoGesto, 'cena' | 'nasceram' | 'sairam' | 'avisos' | 'mexida'> {
  const noCaminho = new Set(entraram.flatMap((traco) => casasNoCaminho(() => cena.casas, traco)))
  const presas = [...noCaminho].filter((c) => (c[MARCAS] & ~MARCA_DA_PONTE) !== 0)
  const saem = new Set([...noCaminho, ...daFrente, ...semFrente(cena, sairam.filter((t) => t.folga === undefined))].filter((c) => c[MARCAS] === 0))
  const lotes = [...saem]
  const tracos = [...sairam, ...entraram]
  const zona = zonaDoGesto(lotes, tracos)
  const caixas = tracos.map(({ linha }) => caixaDosPontos(linha, ALCANCE_DO_GESTO + 6))
  let nova: CenaDaCidade = { ...cena, casas: cena.casas.filter((c) => !saem.has(c)) }
  let nasceram = 0
  let noTeto = false
  for (const bairro of cena.bairros) {
    const caixa = caixaDosPontos(bairro.contorno)
    if (!caixas.some((outra) => caixasSeTocam(caixa, outra)) && !lotes.some((c) => c[BAIRRO] === bairro.id)) continue
    const doCais = comArmazens(nova, bairro, zona)
    if (doCais.casas.length > 0) nova = { ...nova, casas: [...nova.casas, ...doCais.casas], proximo: doCais.proximo }
    const r = encher(nova, bairro, zona)
    nasceram += doCais.casas.length + r.casas.length
    noTeto ||= r.noTeto
    nova = { ...nova, casas: [...nova.casas, ...r.casas], proximo: r.proximo }
  }
  return { cena: nova, nasceram, sairam: saem.size, avisos: [...avisoDasPresas(quem, presas), ...(noTeto ? [AVISO_DO_TETO] : [])], mexida: caixaMexida(cena.bairros, lotes, tracos) }
}

/** A ponta perto de outra rua vai para o meio dela. Beco não conta: ele se refaz com o bairro. */
function grudar(cena: CenaDaCidade, [x, y]: Ponto): Ponto {
  let melhor: { readonly x: number; readonly y: number; readonly d: number } | null = null
  for (const r of cena.ruas) {
    if (r.beco || r.obra?.feitio === 'quebramar') continue
    const p = pontoMaisPerto(r.linha, x, y)
    if (p.d <= r.largura / 2 + GRUDA_NA_RUA && (melhor === null || p.d < melhor.d)) melhor = p
  }
  return melhor === null ? [curto(x), curto(y)] : [curto(melhor.x), curto(melhor.y)]
}

const comObra = (peca: FloorPiece, obra: ObraDaRua | undefined): FloorPiece => {
  const { obra: _antes, ...resto } = peca
  return obra === undefined ? resto : { ...resto, obra }
}

/** O traço do cais, do píer ou do quebra-mar arrumado na margem, ou o recado de por que ele não cabe. */
function tracoNaAgua(cena: CenaDaCidade, traco: readonly Ponto[], feitio: FeitioDoCais, largura: number): readonly Ponto[] | string {
  const { nome } = FEITIOS_DO_CAIS[feitio]
  const campo = campoDaCena(cena)
  const semCais = campoSemCais(cena)
  const p = enxugar(traco, 0.5).map(([x, y]): Ponto => [curto(x), curto(y)])
  if (campo === null || semCais === null) return 'Não há mar neste mapa. Faça uma cidade costeira ou um arquipélago.'
  if (p.length < 2 || medirLinha(p).total < MENOR_CAIS) return `${nome} curto demais: puxe pelo menos ${MENOR_CAIS} quadrados.`
  if (feitio === 'quebramar') return p
  if (feitio === 'cais') return linhaDoCais(semCais, p, largura) ?? 'O cais precisa ficar na margem: puxe o traço ao longo da beira da água.'
  const linha = linhaDoPier(campo, p)
  return linha === null ? 'O píer vai da terra para o mar: comece o traço na margem e solte na água.' : [grudar(cena, linha[0]), ...linha.slice(1)]
}

/** Cais, píer e quebra-mar são Caminhos com feitio. O cais novo muda a margem: as outras obras se acertam com ela. */
function puxarCais(cena: CenaDaCidade, { id, traco, feitio, largura }: { readonly id: string; readonly traco: readonly Ponto[]; readonly feitio: FeitioDoCais; readonly largura: number }): ResultadoDoGesto {
  const { chao } = FEITIOS_DO_CAIS[feitio]
  const pontos = tracoNaAgua(cena, traco, feitio, largura)
  if (typeof pontos === 'string') return semMudar(cena, pontos)
  const crua = pecaDaRua(id, pontos, largura, chao, cena.grade, feitio === 'cais')
  const campo = campoDaCena(cena)
  const rua = crua === null ? null : ruaDoMestre(crua, cena.grade)
  if (crua === null || rua === null || campo === null) return semMudar(cena, `${FEITIOS_DO_CAIS[feitio].nome} curto demais: puxe pelo menos ${MENOR_CAIS} quadrados.`)
  const obra = obraNoMar(campo, { linha: rua.linha, largura, feitio }, cena.grade)
  const comEla = comAsObras({ ...cena, ruas: [...cena.ruas, { ...rua, ...(obra === undefined ? {} : { obra }) }] })
  const cheio = abrirEEncher(comEla.cena, [], [rua])
  return { ...semMudar(cena), ...cheio, ruasTrocadas: [comObra(crua, obra)], obras: comEla.obras.filter(([qual]) => qual !== id) }
}

function puxarRua(cena: CenaDaCidade, { id, traco, largura, chao, feitio, travessia, reta, largo }: Extract<GestoDaRua, { tipo: 'puxarRua' }>): ResultadoDoGesto {
  if (feitio !== undefined) return puxarCais(cena, { id, traco, feitio, largura })
  const enxuto = enxugar(traco, TOLERANCIA_DO_TRACO)
  if (enxuto.length < 2 || medirLinha(enxuto).total < MENOR_RUA) return semMudar(cena, 'A rua ficou curta demais: puxe pelo menos 4 quadrados.')
  const pontos = enxuto.map(([x, y], i): Ponto => (reta !== true && (i === 0 || i === enxuto.length - 1) ? grudar(cena, [x, y]) : [curto(x), curto(y)]))
  const crua = pecaDaRua(id, pontos, largura, chao, cena.grade, reta)
  const peca = crua === null || largo === undefined ? crua : { ...crua, largo }
  const rua = peca === null ? null : ruaDoMestre(peca, cena.grade)
  if (peca === null || rua === null) return semMudar(cena, 'A rua ficou curta demais: puxe pelo menos 4 quadrados.')
  const campo = campoDaCena(cena)
  if (campo === null) return { ...semMudar(cena), ...abrirEEncher({ ...cena, ruas: [...cena.ruas, rua] }, [], [rua]), ruasTrocadas: [peca] }
  const obra = obraNoMar(campo, { linha: rua.linha, largura, travessia }, cena.grade)
  const comRua: CenaDaCidade = { ...cena, ruas: [...cena.ruas, { ...rua, ...(obra === undefined ? {} : { obra }) }] }
  const cheio = abrirEEncher(comRua, [], [rua])
  // Só a ponte com casas tem mais o que pôr no lugar.
  const naPonte = obra?.trechos.some(([tipo]) => tipo === 'casas') === true ? comAsObras(cheio.cena) : { cena: cheio.cena, nasceram: 0, sairam: 0 }
  const dito = dizerDaTravessia(obra, cena.grade)
  return { ...semMudar(cena), ...cheio, cena: naPonte.cena, nasceram: cheio.nasceram + naPonte.nasceram, sairam: cheio.sairam + naPonte.sairam, avisos: [...cheio.avisos, ...(dito === null ? [] : [dito])], ruasTrocadas: [comObra(peca, obra)] }
}

/** A forma da rua com outra largura. O cais alarga para dentro da terra: a borda dele não anda, e quem está encostado continua encostado. */
function comALargura(cena: CenaDaCidade, peca: FloorPiece, shape: Extract<FloorPiece['shape'], { kind: 'corridor' }>, { linha, obra }: Pick<RuaDaCena, 'linha' | 'obra'>, largura: number): FloorPiece['shape'] {
  const margem = obra?.feitio === 'cais' ? campoSemCais(cena) : null
  const naMargem = margem === null ? null : linhaDoCais(margem, linha, largura)
  const doCais = naMargem === null ? null : pecaDaRua(peca.id, naMargem, largura, peca.material ?? FEITIOS_DO_CAIS.cais.chao, cena.grade, true)
  return doCais?.shape ?? { ...shape, points: shape.points.map((p) => ({ ...p, width: largura * cena.grade })) }
}

/** Só a largura mexe em casa. O beco mudado à mão deixa de se refazer com o bairro: perderia o que o mestre escolheu. */
function mudarRua(cena: CenaDaCidade, { peca, largura, chao, travessia }: Extract<GestoDaRua, { tipo: 'mudarRua' }>): ResultadoDoGesto {
  if (travessia !== undefined) return trocarTravessias(cena, [{ rua: peca.id, travessia: travessia === 'auto' ? undefined : travessia, deAntes: undefined }])
  const antes = cena.ruas.find((r) => r.id === peca.id)
  if (antes === undefined || peca.shape.kind !== 'corridor') return semMudar(cena)
  const alargou = largura !== undefined && Math.abs(largura - antes.largura) > 0.01
  const shape = alargou ? comALargura(cena, peca, peca.shape, antes, largura) : peca.shape
  const nova: FloorPiece = { ...peca, shape, ...(chao === undefined ? {} : { material: chao }) }
  const rua = ruaDoMestre(nova, cena.grade)
  if (rua === null || (!alargou && nova.material === peca.material)) return semMudar(cena)
  const comRua: CenaDaCidade = { ...cena, ruas: cena.ruas.map((r) => (r === antes ? { ...rua, chave: antes.chave, bairro: antes.bairro } : r)) }
  // A ponte de madeira que alargou pode virar de pedra: a obra se mede de novo.
  const comAgua = comAsObras(comRua)
  const daRua = comAgua.cena.ruas.find((r) => r.id === peca.id)?.obra
  return { ...semMudar(comAgua.cena), ...(alargou ? abrirEEncher(comAgua.cena, [antes], [rua]) : {}), ruasTrocadas: [comObra(nova, daRua)], obras: comAgua.obras.filter(([qual]) => qual !== peca.id) }
}

function apagarRua(cena: CenaDaCidade, id: string): ResultadoDoGesto {
  const rua = cena.ruas.find((r) => r.id === id)
  if (rua === undefined) return semMudar(cena)
  const semEla = comAsObras({ ...cena, ruas: cena.ruas.filter((r) => r !== rua) })
  return { ...semMudar(cena), ...abrirEEncher(semEla.cena, [rua], []), obras: semEla.obras, ruasQueSaem: [id] }
}

/** Troca só o que há em cima da água: nenhuma casa em terra sai do lugar. */
function trocarTravessias(cena: CenaDaCidade, trocas: readonly { readonly rua: string; readonly travessia: TravessiaDaRua | undefined; readonly deAntes: ObraDaRua['deAntes'] }[]): ResultadoDoGesto {
  const porId = new Map(trocas.map((t) => [t.rua, t]))
  const ruas = cena.ruas.map((r) => {
    const troca = porId.get(r.id)
    if (troca === undefined) return r
    const { travessia: _travessia, deAntes: _deAntes, ...fica } = r.obra ?? { trechos: [] }
    return { ...r, obra: { ...fica, ...(troca.travessia === undefined ? {} : { travessia: troca.travessia }), ...(troca.deAntes === undefined ? {} : { deAntes: troca.deAntes }) } }
  })
  const r = comAsObras({ ...cena, ruas }, cena)
  const linhas = r.obras.flatMap(([id]) => r.cena.ruas.filter((rua) => rua.id === id).flatMap((rua) => rua.linha))
  if (r.obras.length === 0) return semMudar(cena)
  return { ...semMudar(r.cena), obras: r.obras, nasceram: r.nasceram, sairam: r.sairam, mexida: caixaDosPontos(linhas, ALCANCE_DO_GESTO) }
}

function mudarLigacao(cena: CenaDaCidade, ligacao: LigacaoDasIlhas): ResultadoDoGesto {
  const trocas = trocarALigacao(cena.ruas.flatMap((r) => travessiaDaRua(r.id, r.largura, r.obra)), ligacao, cena.grade)
  if (typeof trocas === 'string') return semMudar(cena, trocas)
  const r = trocarTravessias(cena, trocas)
  return r.cena === cena ? r : { ...r, avisos: [...r.avisos, DITOS_DA_LIGACAO[ligacao]] }
}

/** O chão já mudou. A rua longe de todo bairro, e do campo em volta dele, não mexe em nada. */
function ruasMudaram(cena: CenaDaCidade, antes: readonly TracoDaRua[], agora: readonly string[]): ResultadoDoGesto {
  const novas = cena.ruas.filter((r) => agora.includes(r.id))
  const caixas = [...antes, ...novas].map(({ linha }) => caixaDosPontos(linha, ALCANCE_DO_GESTO + 6))
  if (!cena.bairros.some((b) => caixas.some((caixa) => caixasSeTocam(caixaDosPontos(b.contorno, temCampo(b) ? LARGURA_DO_CAMPO : 0), caixa)))) return semMudar(cena)
  const comAgua = comAsObras(cena)
  const r = abrirEEncher(comAgua.cena, antes, novas)
  return { ...semMudar(cena, ...r.avisos), ...r, obras: comAgua.obras }
}

export function fazerGestoDaRua(cena: CenaDaCidade, gesto: GestoDaRua): ResultadoDoGesto {
  switch (gesto.tipo) {
    case 'puxarRua': return puxarRua(cena, gesto)
    case 'mudarRua': return mudarRua(cena, gesto)
    case 'apagarRua': return apagarRua(cena, gesto.id)
    case 'mudarLigacao': return mudarLigacao(cena, gesto.ligacao)
    case 'ruasMudaram': return ruasMudaram(cena, gesto.antes, gesto.agora)
  }
}
