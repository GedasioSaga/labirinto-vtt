/**
 * MAR OU TERRA À MÃO (P58): o traço faz mar ou terra, e a cidade se acerta com a costa nova. O cais vai atrás da margem, o píer que ficou
 * em terra sai, a casa que a água alcança sai, a praça muda de lugar, o muro acaba na água, e a rua que a cruza ganha ponte. Também põe
 * o farol. Porte de `docs/design/cidades/fonte/gestosDaAgua.js`. Pura.
 */
import type { CasaLeve, MuralhaDoMapa } from '../../../types/mapa/cidade'
import type { TerraDoMar } from '../../../types/mapa/cidadeDoMar'
import { caixaDosPontos, caixasSeTocam, comprimento, curto, distanciaDaLinha, enxugar, type Caixa, type Ponto } from '../contas'
import { casasEmTexto } from '../emTexto'
import { comArmazens, encher, type ZonaDoGesto } from '../encher'
import { abrirEEncher, casasNoCaminho } from '../gestosDaRua'
import { MARCAS, X, Y, cantosDaCasa, naPonte } from '../modelos'
import { mudarAPracaDeLugar } from '../praca'
import { pedrasDoPenhasco } from '../pronta/marDaObra'
import type { MarcoDaPlanta } from '../pronta/plano'
import { AVISO_DO_TETO, semMudar, type ResultadoDoGesto } from '../resultado'
import { MATERIAL_DA_RUA, pecaDaRua, ruaDoMestre } from '../ruas'
import { linhaDaMuralha, type CenaDaCidade, type RuaDaCena } from '../terreno'
import { pares } from './aneisDoMar'
import { aguaEm, medidorDaForma, molhaACasa, tracoDaForma, type CampoDoMar, type FormaDoMar } from './campo'
import { campoDaCena, campoSemCais } from './campoDaCena'
import { caminhosNaAgua, comAsTerras } from './ilhas/gestosDasIlhas'
import type { IlhaMexida } from './ilhas/mexida'
import { anotacaoDaIlha, terrasDoMar } from './ilhas/terras'
import { aneisNovos, comOsAneis, trocarTerra } from './ilhas/trocarTerra'
import { murosEmTerra } from './muroNaAgua'
import { FEITIOS_DO_CAIS, comAsObras, linhaDoCais } from './travessias'

/** O pincel do mar, em casas de ponta a ponta. */
export const PINCEL_DO_MAR = { minimo: 4, maximo: 40, passo: 2, padrao: 12 } as const // as const: os quatro números exatos
/** O menor lado de um contorno, em casas. */
const MENOR_CONTORNO = 4
/** Até onde do traço a costa nova pode alcançar uma casa: a areia inteira e o tamanho da maior delas. */
const ALCANCE_DA_COSTA = 12
/** Até onde do traço nasce casa na terra nova, e até onde se olha a rua dela. */
const [CASA_NA_TERRA_NOVA, RUA_DA_TERRA_NOVA] = [3, 12]
const MARGEM_DO_TRACO = 1.5
const MARGEM_PARADA = `A margem quase não andou. Puxe o ponto pelo menos ${MARGEM_DO_TRACO * 2} quadrados para dentro ou para fora da água.`
/** Com este tanto de água a mais debaixo, a casa que já nasceu na areia molhada também sai. */
const AGUA_A_MAIS = 0.25
/** Com mais água que isto debaixo, a rua e o píer não estão mais em terra. */
const MOLHADO = 0.5
/** Quanto chão a praça e o moinho guardam até a água. */
const [MARGEM_DA_PRACA, MARGEM_DO_MOINHO] = [2, 1]
/** Em volta do farol fica aberto. */
const FOLGA_DO_FAROL = 2.8
/** Dois faróis mais perto que isto são o mesmo lugar. */
const LONGE_DO_OUTRO_FAROL = 3.2

export interface PuxarABeira {
  readonly tipo: 'puxarABeira'
  readonly traco: readonly Ponto[]
  readonly faz: 'agua' | 'terra'
  /** `margem` = o pedaço entre a beira velha e a que ele puxou pelo ponto: pode ser fino. */
  readonly jeito: 'pincel' | 'contorno' | 'margem'
  /** O pincel, de ponta a ponta. */
  readonly tamanho: number
  readonly beira: FormaDoMar['beira']
}

export interface PorFarol {
  readonly tipo: 'porFarol'
  readonly em: Ponto
}

export type PedidoNoMar = PuxarABeira | PorFarol
/** `marcos` = os faróis e as ruínas que estão no mapa em que a conta corre (`gestoNoMapa`). */
export type GestoNoMar = PedidoNoMar & { readonly marcos: readonly MarcoDaPlanta[] }

const porFarol = (cena: CenaDaCidade, { em: [x, y], marcos }: Extract<GestoNoMar, { tipo: 'porFarol' }>): ResultadoDoGesto => {
  if (marcos.some((m) => m.tipo === 'farol' && comprimento(m.x - x, m.y - y) < LONGE_DO_OUTRO_FAROL)) return semMudar(cena, 'Já há um farol aqui.')
  const noLugar = casasNoCaminho(() => cena.casas, { linha: [[x, y], [x + 0.01, y]], largura: 0, folga: FOLGA_DO_FAROL })
  if (noLugar.some((c) => c[MARCAS] !== 0)) return semMudar(cena, 'Há uma casa sua aqui. Escolha outro lugar para o farol, ou apague a casa.')
  const saem = new Set(noLugar)
  return { ...semMudar({ ...cena, casas: cena.casas.filter((c) => !saem.has(c)) }), sairam: saem.size, marcos: [{ tipo: 'farol', x: curto(x), y: curto(y) }] }
}

/** O traço da mão como forma do mar, ou o recado de por que ele não serve. */
function formaDoTraco({ traco, faz, jeito, tamanho, beira }: PuxarABeira): FormaDoMar | string {
  const enxuto = enxugar(traco, 0.5).map(([x, y]): Ponto => [curto(x), curto(y)])
  if (jeito === 'pincel') {
    const [primeiro] = enxuto
    return { faz, beira, raio: tamanho / 2, p: enxuto.length > 1 ? enxuto : [primeiro, [curto(primeiro[0] + 0.1), primeiro[1]]] }
  }
  const [x0, y0, x1, y1] = enxuto.length < 3 ? [0, 0, 0, 0] : caixaDosPontos(enxuto)
  if (jeito === 'margem' ? enxuto.length < 3 : x1 - x0 < MENOR_CONTORNO || y1 - y0 < MENOR_CONTORNO) return `O contorno ficou pequeno demais: precisa de pelo menos ${MENOR_CONTORNO} x ${MENOR_CONTORNO} quadrados.`
  return { faz, beira, p: enxuto }
}

/** Há algum ponto bem dentro do traço que ainda não é o que ele faz? A margem nova nasce um pouco para dentro dele. */
function mudaAlgo(campo: CampoDoMar, forma: FormaDoMar, [x0, y0, x1, y1]: Caixa, { largura, altura }: { readonly largura: number; readonly altura: number }): boolean {
  const medir = medidorDaForma(forma)
  for (let y = Math.max(0.5, y0); y < Math.min(altura, y1); y += 1) {
    for (let x = Math.max(0.5, x0); x < Math.min(largura, x1); x += 1) {
      if (medir(x, y) > MARGEM_DO_TRACO && aguaEm(campo, x, y) > 0 !== (forma.faz === 'agua')) return true
    }
  }
  return false
}

const tocaNaCaixa = (linha: readonly Ponto[], caixa: Caixa): boolean => caixasSeTocam(caixaDosPontos(linha), caixa)

interface RuasAcertadas {
  readonly ruas: readonly RuaDaCena[]
  /** O cais no traçado novo. */
  readonly andaram: readonly (readonly [id: string, pontos: readonly Ponto[]])[]
  readonly saem: readonly RuaDaCena[]
  readonly avisos: readonly string[]
}

/** O cais vai atrás da margem. O píer que ficou em terra e a rua da cidade que ficou inteira na água saem. */
function acertarAsRuas(cena: CenaDaCidade, seco: CampoDoMar, antes: CampoDoMar, caixa: Caixa): RuasAcertadas {
  const andaram: (readonly [string, readonly Ponto[]])[] = []
  const saem: RuaDaCena[] = []
  const avisos: string[] = []
  const molhada = ([x, y]: Ponto): boolean => aguaEm(seco, x, y) > MOLHADO
  const ruas = cena.ruas.flatMap((r): RuaDaCena[] => {
    if (!tocaNaCaixa(r.linha, caixa)) return [r]
    const feitio = r.obra?.feitio
    if (feitio === 'cais') {
      const pontos = linhaDoCais(seco, r.linha, r.largura)
      const peca = pontos === null ? null : pecaDaRua(r.id, pontos, r.largura, MATERIAL_DA_RUA, cena.grade, true)
      const nova = peca === null ? null : ruaDoMestre(peca, cena.grade)
      if (pontos === null || nova === null) {
        saem.push(r)
        avisos.push('Um cais ficou sem margem e saiu.')
        return []
      }
      andaram.push([r.id, pontos])
      return [{ ...r, linha: nova.linha }]
    }
    if (feitio === 'pier' || feitio === 'quebramar') {
      if (molhada(r.linha[0]) || molhada(r.linha[r.linha.length - 1])) return [r]
      saem.push(r)
      avisos.push(`${FEITIOS_DO_CAIS[feitio].nome} ficou em terra e saiu.`)
      return []
    }
    if (r.doMestre === true || !r.linha.every(molhada) || r.linha.every(([x, y]) => aguaEm(antes, x, y) > MOLHADO)) return [r]
    saem.push(r)
    return []
  })
  return { ruas, andaram, saem, avisos }
}

/** As casas em que a água entrou mais do que já entrava. A casa aberta, com nome ou mudada à mão fica, e o mestre fica sabendo. */
function casasMolhadas({ casas }: CenaDaCidade, agora: CampoDoMar, antes: CampoDoMar, [x0, y0, x1, y1]: Caixa): { readonly saem: ReadonlySet<CasaLeve>; readonly presas: number } {
  const pontos = (c: CasaLeve): readonly Ponto[] => [...cantosDaCasa(c), [c[X], c[Y]]]
  const fundo = (campo: CampoDoMar, c: CasaLeve): number => Math.max(...pontos(c).map(([x, y]) => aguaEm(campo, x, y)))
  const molhadas = casas.filter((c) => c[X] >= x0 && c[Y] >= y0 && c[X] <= x1 && c[Y] <= y1 && !naPonte(c) && pontos(c).some(([x, y]) => molhaACasa(agora, x, y)) && fundo(agora, c) > fundo(antes, c) + AGUA_A_MAIS)
  return { saem: new Set(molhadas.filter((c) => c[MARCAS] === 0)), presas: molhadas.filter((c) => c[MARCAS] !== 0 && aguaEm(agora, c[X], c[Y]) > 0 && aguaEm(antes, c[X], c[Y]) <= 0).length }
}

/** O muro que a água cortou fica com os pedaços em terra. Cada portão segue com o pedaço em que está. */
function cortarOsMuros(cena: CenaDaCidade, campo: CampoDoMar, caixa: Caixa): { readonly cena: CenaDaCidade; readonly avisos: readonly string[] } {
  const avisos: string[] = []
  let { proximo } = cena
  const muralhas = cena.muralhas?.flatMap((m): MuralhaDoMapa[] => {
    const linha = linhaDaMuralha(m)
    if (!tocaNaCaixa(linha, caixa)) return [m]
    const pedacos = murosEmTerra(campo, linha, m.largura, 'torre')
    if (pedacos.length === 1 && pedacos[0] === linha) return [m]
    if (pedacos.length === 0) avisos.push('Uma muralha ficou toda no mar e saiu.')
    const donoDoPortao = ([, x, y]: MuralhaDoMapa['portoes'][number]): number => pedacos.map((p, k) => ({ k, d: distanciaDaLinha(p, x, y) })).reduce((a, b) => (b.d < a.d ? b : a)).k
    return pedacos.map((p, k): MuralhaDoMapa => {
      if (k > 0) proximo += 1
      return { ...m, id: k === 0 ? m.id : proximo - 1, p, fechada: false, portoes: m.portoes.filter((portao) => donoDoPortao(portao) === k) }
    })
  })
  if (muralhas === undefined || muralhas.every((m, i) => m === cena.muralhas?.[i])) return { cena, avisos }
  const { muralhas: _antes, ...semMuro } = cena
  return { cena: { ...semMuro, proximo, ...(muralhas.length === 0 ? {} : { muralhas }) }, avisos }
}

function semMoinhosNaAgua(cena: CenaDaCidade, campo: CampoDoMar): { readonly cena: CenaDaCidade; readonly avisos: readonly string[] } {
  const lugares = cena.moinhos?.lugares.filter(([, x, y]) => aguaEm(campo, x, y) < -MARGEM_DO_MOINHO) ?? []
  const n = (cena.moinhos?.lugares.length ?? 0) - lugares.length
  if (cena.moinhos === undefined || n === 0) return { cena, avisos: [] }
  const { moinhos, ...resto } = cena
  return { cena: { ...resto, ...(lugares.length === 0 ? {} : { moinhos: { ...moinhos, lugares } }) }, avisos: [n === 1 ? '1 moinho ficou na água e saiu.' : `${n} moinhos ficaram na água e saíram.`] }
}

/** A terra nova dentro de um bairro, com rua por perto, ganha casas. */
function encherATerra(cena: CenaDaCidade, forma: FormaDoMar): Pick<ResultadoDoGesto, 'cena' | 'nasceram' | 'avisos'> {
  const medir = medidorDaForma(forma)
  const [x0, y0, x1, y1] = caixaDosPontos(tracoDaForma(forma), (forma.raio ?? 0) + RUA_DA_TERRA_NOVA)
  const zona: ZonaDoGesto = { lotes: [], aceita: (x, y) => medir(x, y) > -CASA_NA_TERRA_NOVA, perto: (x, y) => x > x0 && y > y0 && x < x1 && y < y1 }
  return cena.bairros.filter((b) => tocaNaCaixa(b.contorno, [x0, y0, x1, y1])).reduce<Pick<ResultadoDoGesto, 'cena' | 'nasceram' | 'avisos'>>((soma, bairro) => {
    const doCais = comArmazens(soma.cena, bairro, zona)
    const comArmazem: CenaDaCidade = { ...soma.cena, casas: [...soma.cena.casas, ...doCais.casas], proximo: doCais.proximo }
    const r = encher(comArmazem, bairro, zona)
    return { cena: { ...comArmazem, casas: [...comArmazem.casas, ...r.casas], proximo: r.proximo }, nasceram: soma.nasceram + doCais.casas.length + r.casas.length, avisos: r.noTeto ? [AVISO_DO_TETO] : soma.avisos }
  }, { cena, nasceram: 0, avisos: [] })
}

/** A anotação da ilha que a água comeu inteira, ou que virou continente, não fica no arquivo. */
function notasQueFicam({ ilhas, bancos, contorno, largura, altura }: NonNullable<CenaDaCidade['mar']>, notas: readonly TerraDoMar[]): readonly TerraDoMar[] {
  const terras = terrasDoMar({ ilhas, bancos, contorno, largura, altura })
  const donas = new Set(terras.todas.filter((t) => t.ehIlha).map((t) => anotacaoDaIlha(terras, t, notas)))
  return notas.filter((n) => donas.has(n))
}

function puxarABeira(cena: CenaDaCidade, gesto: PuxarABeira & Pick<GestoNoMar, 'marcos'>): ResultadoDoGesto {
  const { mar } = cena
  const antes = campoDaCena(cena)
  if (mar === undefined || antes === null) return semMudar(cena, 'Não há mar neste mapa. Faça uma cidade costeira ou um arquipélago.')
  const forma = formaDoTraco(gesto)
  if (typeof forma === 'string') return semMudar(cena, forma)
  const doTraco = caixaDosPontos(tracoDaForma(forma), forma.raio ?? 0)
  if (!mudaAlgo(antes, forma, doTraco, mar)) return semMudar(cena, gesto.jeito === 'margem' ? MARGEM_PARADA : forma.faz === 'agua' ? 'Ali já é mar.' : 'Ali já é terra.')
  const caixa = caixaDosPontos([[doTraco[0], doTraco[1]], [doTraco[2], doTraco[3]]], ALCANCE_DA_COSTA)

  const aneis = trocarTerra(mar, new Set(), [forma])
  const trocado = comOsAneis(mar, aneis)
  const notas = notasQueFicam(trocado, mar.enfeites?.terras ?? [])
  const comMar: CenaDaCidade = { ...cena, mar: notas.length === (mar.enfeites?.terras ?? []).length ? trocado : comAsTerras(trocado, notas) }
  const seco = campoSemCais(comMar)
  if (seco === null) return semMudar(cena)
  const acertadas = acertarAsRuas(comMar, seco, antes, caixa)
  const comRuas = comAsObras({ ...comMar, ruas: acertadas.ruas }, cena)
  const campo = campoDaCena(comRuas.cena) ?? seco
  const molhadas = casasMolhadas(comRuas.cena, campo, antes, caixa)
  const muros = cortarOsMuros({ ...comRuas.cena, casas: comRuas.cena.casas.filter((c) => !molhadas.saem.has(c)) }, campo, caixa)
  const moinhos = semMoinhosNaAgua(muros.cena, campo)
  const doCais = new Set(acertadas.andaram.map(([id]) => id))
  const aberta = abrirEEncher(moinhos.cena, acertadas.saem, moinhos.cena.ruas.filter((r) => doCais.has(r.id)))
  const cheia = forma.faz === 'terra' ? encherATerra(aberta.cena, forma) : { cena: aberta.cena, nasceram: 0, avisos: [] }

  const sairam = molhadas.saem.size + aberta.sairam
  const nasceram = aberta.nasceram + cheia.nasceram
  const [terrasDeAntes, terrasDeAgora] = [terrasDoMar(mar), terrasDoMar(trocado)]
  const margensDeAntes = mar.ilhas.flatMap((xy, k) => (aneis.ilhas.includes(k) ? [] : [pares(xy)]))
  const casas = [...(sairam === 0 ? [] : [`${casasEmTexto(sairam)} ${sairam === 1 ? 'saiu' : 'saíram'}`]), ...(nasceram === 0 ? [] : [`${casasEmTexto(nasceram)} ${nasceram === 1 ? 'nasceu' : 'nasceram'}`])].join(' e ')
  const ilha: IlhaMexida = {
    ...aneis, terras: notas, eram: margensDeAntes, pedras: pedrasDoPenhasco(campo, aneisNovos(aneis.ilhas), cena.grade, [0, 0], new Set(cena.ruas.map((r) => r.id))), ruas: [], ligam: acertadas.andaram,
    saem: gesto.marcos.filter((m) => terrasDeAntes.donoDe(m.x, m.y) !== null && terrasDeAgora.donoDe(m.x, m.y, 1) === null), marcos: [],
    nota: `${forma.faz === 'agua' ? 'O mar avançou.' : 'Terra nova no mar.'}${casas === '' ? '' : ` ${casas}.`}`,
  }
  const avisos = [
    ...acertadas.avisos, ...muros.avisos, ...moinhos.avisos, ...(ilha.saem.length === 0 ? [] : [ilha.saem.length === 1 ? 'O farol ou a ruína dali ficou na água e saiu.' : 'Os faróis e as ruínas dali ficaram na água e saíram.']),
    ...(molhadas.presas === 0 ? [] : [molhadas.presas === 1 ? '1 casa sua ficou na água: apague-a se não quiser mais.' : `${molhadas.presas} casas suas ficaram na água: apague-as se não quiser mais.`]),
    ...aberta.avisos, ...cheia.avisos, ...caminhosNaAgua(cena, cheia.cena),
  ]
  const feito: ResultadoDoGesto = {
    ...semMudar(cheia.cena, ...(avisos.length === 0 ? [] : [avisos.join(' ')])), obras: comRuas.obras.filter(([id]) => !acertadas.saem.some((r) => r.id === id)),
    ruasQueSaem: acertadas.saem.map((r) => r.id), nasceram: nasceram + comRuas.nasceram, sairam: sairam + comRuas.sairam, ilha,
  }
  const naAgua = ({ praca }: CenaDaCidade['bairros'][number]): boolean => praca !== undefined && caixasSeTocam([praca.x - praca.raio, praca.y - praca.raio, praca.x + praca.raio, praca.y + praca.raio], caixa) && aguaEm(campo, praca.x, praca.y) > -(praca.raio + MARGEM_DA_PRACA)
  return cena.bairros.filter(naAgua).reduce((r, b) => mudarAPracaDeLugar(r, b.id), feito)
}

export const fazerGestoNoMar = (cena: CenaDaCidade, gesto: GestoNoMar): ResultadoDoGesto => (gesto.tipo === 'porFarol' ? porFarol(cena, gesto) : puxarABeira(cena, gesto))
