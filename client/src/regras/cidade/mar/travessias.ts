/**
 * O QUE A RUA VIRA NA ÁGUA (P46): ponte, balsa ou píer saem de onde a linha dela cruza o mar; o cais, o píer e o quebra-mar são
 * ruas com feitio. A rua continua uma peça só, e guarda os trechos. Medida em casas da grade da cidade. Pura.
 */
import type { CasaLeve } from '../../../types/mapa/cidade'
import type { FeitioDaObra, FeitioDoMestre, ObraDaRua, TipoDaObra, TravessiaDaRua, TrechoDaObra } from '../../../types/mapa/cidadeDoMar'
import { caixaDosPontos, cantosDoRetangulo, comprimento, curto, distanciaDaLinha, distanciaDoRetangulo, enxugar, medirLinha, milesimo, retangulosSeTocam, sorte, type Cantos, type Ponto } from '../contas'
import { MARCAS, MARCA_DA_PONTE, X, Y, cantosDaCasa, naPonte } from '../modelos'
import type { ChaoDaRua } from '../ruas'
import { trechosDasRuas, type CenaDaCidade } from '../terreno'
import { funduraDeDentro, type Fundura } from './aguasDeDentro'
import { aguaEm, ladoDaAgua, type CampoDoMar } from './campo'
import { campoDaCena } from './campoDaCena'
import { amostrar } from './curvas'
import { CASA_DA_PONTE, pedacosEmCasas } from './linhaPorTipo'
import { noNivel, pelaMargem, trechosNaAgua } from './margem'
import { ehBeira } from './obraDaRua'

/** Até aqui, ponte de madeira (se a rua não é larga); até ali, de pedra; mais que isso, balsa. */
const PONTE_DE_MADEIRA = 14
const PONTE_DE_PEDRA = 60
const LARGA_PARA_MADEIRA = 3
/** Quanto a ponte entra na terra de cada lado. */
const ENCONTRO = 1.2
const RAMPA_DA_BALSA = 3.5
/** O píer de cada margem de onde sai o barco. */
const PIER_DO_BARCO = 7

export const NOMES_DAS_TRAVESSIAS: readonly { readonly id: TravessiaDaRua | 'auto'; readonly nome: string }[] = [
  { id: 'auto', nome: 'Automática' }, { id: 'madeira', nome: 'Madeira' }, { id: 'pedra', nome: 'Pedra' }, { id: 'casas', nome: 'Com casas' }, { id: 'torres', nome: 'Com torres' }, { id: 'balsa', nome: 'Balsa' }, { id: 'barco', nome: 'Barco' }, { id: 'nada', nome: 'Nada' },
]
export const FEITIOS_DO_CAIS: Readonly<Record<FeitioDoMestre, { readonly nome: string; readonly largura: number; readonly chao: ChaoDaRua }>> = {
  cais: { nome: 'Cais de pedra', largura: 5, chao: 'lajotas' },
  pier: { nome: 'Píer de madeira', largura: 2.5, chao: 'terra-batida' },
  quebramar: { nome: 'Quebra-mar', largura: 4, chao: 'cascalho' },
}
export type FeitioDoCais = keyof typeof FEITIOS_DO_CAIS
/** A menor e a maior largura de cada um, em casas. */
export const LARGURAS_DO_CAIS: Readonly<Record<FeitioDoCais, readonly [minimo: number, maximo: number]>> = { cais: [3, 10], pier: [1.5, 6], quebramar: [2, 8] }

/** O que esta conta precisa saber da rua. */
export interface RuaNaAgua {
  readonly linha: readonly Ponto[]
  readonly largura: number
  readonly feitio?: FeitioDaObra
  readonly travessia?: TravessiaDaRua
}

const funduraDe = (agua: CampoDoMar | Fundura): Fundura => (typeof agua === 'function' ? agua : (x, y) => aguaEm(agua, x, y))

/** A obra da rua nesta água, com os trechos em px andados na linha; `undefined` = chão inteiro. */
export function obraNoMar(agua: CampoDoMar | Fundura, { linha, largura, feitio, travessia }: RuaNaAgua, grade: number): ObraDaRua | undefined {
  const fundura = funduraDe(agua)
  const emPx = (tipo: TipoDaObra, s0: number, s1: number): TrechoDaObra => [tipo, Math.round(s0 * grade * 10) / 10, Math.round(s1 * grade * 10) / 10]
  const doMestre = { ...(feitio === undefined ? {} : { feitio }), ...(travessia === undefined ? {} : { travessia }) }
  const total = medirLinha(linha).total
  if (feitio === 'cais') return { feitio, trechos: [emPx('cais', 0, total)], mar: ladoDaAgua((x, y) => fundura(x, y) > 0, linha, largura) }
  if (feitio === 'quebramar' || ehBeira(feitio)) return { feitio, trechos: [emPx(feitio, 0, total)] }
  const trechos: TrechoDaObra[] = []
  const por = (tipo: TipoDaObra, s0: number, s1: number): void => { if (s1 - s0 > 0.05) trechos.push(emPx(tipo, s0, s1)) }
  for (const t of trechosNaAgua(fundura, linha)) {
    const [s0, s1] = [Math.max(0, t.s0 - ENCONTRO), Math.min(total, t.s1 + ENCONTRO)]
    // Linha que começa ou acaba na água não leva a lugar nenhum: é um píer.
    if (t.abre || t.fecha) {
      por('pier', feitio === 'pier' && !t.abre ? Math.max(0, t.s0 - 4) : s0, s1)
      continue
    }
    const comprida = t.s1 - t.s0
    const qual = travessia ?? (comprida <= PONTE_DE_MADEIRA && largura <= LARGA_PARA_MADEIRA ? 'madeira' : comprida <= PONTE_DE_PEDRA ? 'pedra' : 'balsa')
    if (qual === 'balsa' || qual === 'barco') {
      const rampa = qual === 'barco' ? Math.min(PIER_DO_BARCO, comprida * 0.3) : Math.min(RAMPA_DA_BALSA, comprida / 3)
      por('pier', s0, t.s0 + rampa)
      por(qual, t.s0 + rampa, t.s1 - rampa)
      por('pier', t.s1 - rampa, s1)
    } else if (qual === 'nada') por('nada', t.s0, t.s1)
    else por(qual, s0, s1)
  }
  return trechos.length === 0 && feitio === undefined && travessia === undefined ? undefined : { ...doMestre, trechos }
}

const mesmaObra = (a: ObraDaRua | undefined, b: ObraDaRua | undefined): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

export interface ObrasDaCena {
  readonly cena: CenaDaCidade
  /** As ruas em que a obra mudou desde `antes`. */
  readonly obras: readonly (readonly [id: string, obra: ObraDaRua | null])[]
  /** Casas em cima de ponte. */
  readonly nasceram: number
  readonly sairam: number
}

const NENHUMA_MEXIDA: ReadonlySet<string> = new Set()
/** O cais, o píer e o quebra-mar. Sem medir o rio, o píer posto nele ficava embaixo da água, e ninguém andava em cima. */
const ehDaMargem = (obra: ObraDaRua | undefined): boolean => obra?.feitio !== undefined && !ehBeira(obra.feitio)
/**
 * Mede de novo o que cada rua é na água e põe as casas em cima das pontes. A rua que não mudou continua a mesma. Mapa sem água: nada.
 * O rio, o canal e o lago (`aguasDeDentro`) só contam para a rua `mexidas`, para a que já tem ponte e para o cais, o píer e o quebra-mar, que
 * o mestre põe na água que quiser: abrir o mapa não muda rua nenhuma.
 */
export function comAsObras(cena: CenaDaCidade, antes: CenaDaCidade = cena, mexidas = NENHUMA_MEXIDA): ObrasDaCena {
  const [campo, deDentro] = [campoDaCena(cena), funduraDeDentro(cena)]
  const noMar = campo === null ? null : funduraDe(campo)
  const emTodas = deDentro === null ? noMar : noMar === null ? deDentro : (x: number, y: number): number => Math.max(noMar(x, y), deDentro(x, y))
  if (emTodas === null) return { cena, obras: [], nasceram: 0, sairam: 0 }
  const eram = new Map(antes.ruas.map((r) => [r.id, r.obra]))
  const obras: (readonly [string, ObraDaRua | null])[] = []
  const ruas = cena.ruas.map((r) => {
    // O Caminho comum do mestre não guarda ponte no arquivo.
    const agua = r.doMestre !== true && (mexidas.has(r.id) || ehDaMargem(r.obra) || travessiasDa(r.obra).length > 0) ? emTodas : noMar
    if (agua === null) return r
    const medida = obraNoMar(agua, { linha: r.linha, largura: r.largura, feitio: r.obra?.feitio, travessia: r.obra?.travessia }, cena.grade)
    const obra = medida === undefined || r.obra?.deAntes === undefined ? medida : { ...medida, deAntes: r.obra.deAntes }
    if (!mesmaObra(obra, eram.get(r.id))) obras.push([r.id, obra ?? null])
    if (mesmaObra(obra, r.obra)) return r
    const { obra: _velha, ...resto } = r
    return obra === undefined ? resto : { ...resto, obra }
  })
  return { obras, ...comAsCasasDasPontes({ ...cena, ruas }, emTodas) }
}

/** As casas em cima de cada ponte com casas, do bairro mais perto. A que já estava no lugar continua a mesma, e a que o mestre apagou não volta. */
function comAsCasasDasPontes(cena: CenaDaCidade, agua: Fundura): Omit<ObrasDaCena, 'obras'> {
  const velhas = new Map(cena.casas.filter(naPonte).map((c) => [`${c[X]}|${c[Y]}`, c]))
  const pontes = cena.ruas.flatMap((r) => (r.obra === undefined || !r.obra.trechos.some(([tipo]) => tipo === 'casas') ? [] : pedacosEmCasas(r.linha, r.obra.trechos, cena.grade).flatMap(({ tipo, linha }) => (tipo === 'casas' ? [{ r, linha }] : []))))
  if ((velhas.size === 0 && pontes.length === 0) || cena.bairros.length === 0) return { cena, nasceram: 0, sairam: 0 }
  let proximo = cena.proximo
  const vazios = new Set(cena.bairros.flatMap((b) => b.vazios.map(([x, y]) => `${x}|${y}`)))
  const daPonte = pontes.flatMap(({ r, linha }) => {
    // Onde outra rua, um píer ou o quebra-mar passa por ali, a casa não nasce.
    const vizinhas = trechosDasRuas(cena.ruas.filter((outra) => outra !== r))
    const livre = (c: CasaLeve): boolean => {
      if (vazios.has(`${c[X]}|${c[Y]}`)) return false
      const P = cantosDaCasa(c)
      return !vizinhas.perto(caixaDosPontos(P, 0.2)).some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r)
    }
    return casasDaPonte(agua, linha, r.largura, r.chave).filter(livre)
  }).map((c): CasaLeve => {
    const velha = velhas.get(`${c[X]}|${c[Y]}`)
    if (velha !== undefined) return velha
    proximo += 1
    return [proximo - 1, c[1], c[2], c[3], c[4], c[5], c[6], bairroMaisPerto(cena.bairros, c[X], c[Y]), c[8]]
  })
  const ficaram = daPonte.filter((c) => velhas.get(`${c[X]}|${c[Y]}`) === c).length
  if (ficaram === velhas.size && ficaram === daPonte.length) return { cena, nasceram: 0, sairam: 0 }
  // Uma casa da beira que ficaria debaixo da casa da ponte dá o lugar.
  const cantos = daPonte.map((c) => ({ x: c[X], y: c[Y], P: cantosDaCasa(c) }))
  const emTerra = cena.casas.filter((c) => !naPonte(c) && (c[MARCAS] !== 0 || !cantos.some((o) => Math.abs(o.x - c[X]) < PERTO_DA_CASA && Math.abs(o.y - c[Y]) < PERTO_DA_CASA && retangulosSeTocam(cantosDaCasa(c), o.P, 0.1))))
  return { cena: { ...cena, proximo, casas: [...emTerra, ...daPonte] }, nasceram: daPonte.length - ficaram, sairam: cena.casas.length - emTerra.length - ficaram }
}
/** A metade dos dois maiores telhados, com folga. */
const PERTO_DA_CASA = 16

function bairroMaisPerto(bairros: CenaDaCidade['bairros'], x: number, y: number): number {
  return bairros.map((b) => ({ id: b.id, d: distanciaDaLinha([...b.contorno, b.contorno[0]], x, y) })).reduce((a, b) => (b.d < a.d ? b : a)).id
}

const ATRAVESSAM: ReadonlySet<TipoDaObra> = new Set(['madeira', 'pedra', 'casas', 'torres', 'balsa', 'barco', 'nada'])
export const travessiasDa = (obra: ObraDaRua | undefined): readonly TrechoDaObra[] => (obra === undefined || obra.feitio !== undefined ? [] : obra.trechos.filter(([tipo]) => ATRAVESSAM.has(tipo)))

/** A frase que conta o que a rua virou na água, ou `null`. */
export function dizerDaTravessia(obra: ObraDaRua | undefined, grade: number): string | null {
  if (obra === undefined || obra.feitio !== undefined) return null
  const travessias = travessiasDa(obra)
  const balsa = travessias.find(([tipo]) => tipo === 'balsa')
  if (balsa !== undefined && obra.travessia === undefined) return `Largo demais para uma ponte (${Math.round((balsa[2] - balsa[1]) / grade + RAMPA_DA_BALSA * 2)} quadrados): virou balsa. No cartão da rua você troca.`
  if (travessias.length > 0) return travessias.length === 1 ? 'A rua cruzou a água e ganhou uma ponte.' : `A rua cruzou a água e ganhou ${travessias.length} travessias.`
  return obra.trechos.length > 0 ? 'A rua acaba na água: a ponta virou um píer.' : null
}

/** A casa em cima da ponte é uma casa leve comum, com a marca dela: conta na cidade e não abre. `n` e bairro são de quem chama. */
export function casasDaPonte(agua: CampoDoMar | Fundura, linha: readonly Ponto[], largura: number, chave: number): CasaLeve[] {
  const medida = medirLinha(linha)
  const fundura = funduraDe(agua)
  const casas: CasaLeve[] = []
  const afasta = largura / 2 + 0.25 + CASA_DA_PONTE / 2
  for (const lado of [1, -1]) {
    let s = ENCONTRO + 0.6
    let daVizinha = -1
    let antes: Cantos | null = null
    const lugarEm = (onde: number, w: number): { x: number; y: number; giro: number; P: Cantos } => {
      const a = medida.em(onde)
      const b = medida.em(onde + w)
      const giro = Math.atan2(b[1] - a[1], b[0] - a[0])
      const x = curto((a[0] + b[0]) / 2 - Math.sin(giro) * lado * afasta)
      const y = curto((a[1] + b[1]) / 2 + Math.cos(giro) * lado * afasta)
      return { x, y, giro, P: cantosDoRetangulo(x, y, giro, w, CASA_DA_PONTE) }
    }
    for (let k = 0; s + 5 < medida.total - ENCONTRO; k += 1) {
      const q = (v: number): number => sorte(chave, 97, lado, k, v)
      // De tantas em tantas casas, um vão: dali quem atravessa vê a água.
      if (k % 4 === 3) {
        s += 4.5
        continue
      }
      const modelo = q(0) < 0.55 ? 0 : 2
      const w = modelo === 2 ? 5 : 4
      // Do lado de dentro da curva os fundos se apertam: a casa anda até não encostar na de antes.
      let lugar = lugarEm(s, w)
      while (antes !== null && retangulosSeTocam(lugar.P, antes) && s + w < medida.total) {
        s += 0.3
        lugar = lugarEm(s, w)
      }
      antes = lugar.P
      s += w + 0.15
      const { x, y, giro } = lugar
      // Casa que ficaria com o pé na terra disputaria o lugar com as do bairro.
      const naAgua = cantosDoRetangulo(x, y, giro, w, CASA_DA_PONTE).every(([px, py]) => fundura(px, py) > 0.4)
      const sorteada = Math.floor(q(2) * 6)
      const cor = sorteada === daVizinha ? (sorteada + 1) % 6 : sorteada
      daVizinha = cor
      if (naAgua) casas.push([0, x, y, milesimo(giro + (lado > 0 ? Math.PI : 0)), modelo, 1 + (q(1) < 0.4 ? 6 : 0), cor, 0, MARCA_DA_PONTE])
    }
  }
  return casas
}

const curtos = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]): Ponto => [curto(x), curto(y)])

/** O traço do mestre colado na margem: a linha do cais, ou `null` se ele ficou longe da água. */
export function linhaDoCais(campo: CampoDoMar, traco: readonly Ponto[], largura: number): Ponto[] | null {
  const pontas = [traco[0], traco[traco.length - 1]] as const // as const: as duas pontas como par
  if (pontas.some(([x, y]) => Math.abs(aguaEm(campo, x, y)) > 14)) return null
  const linha = pelaMargem(campo, pontas[0], pontas[1], 0.6 - largura / 2, amostrar(traco, 1))
  if (linha === null || medirLinha(linha).total < 5 || !temMargemDeVerdade(campo, linha, largura)) return null
  // Cais é obra de pedreiro: trechos retos, com quina onde a costa vira.
  return curtos(enxugar(linha, 0.9))
}

/** Mar na frente e terra atrás, no traço quase todo: num canal estreito, ou numa língua de areia, navio nenhum encosta. */
function temMargemDeVerdade(campo: CampoDoMar, linha: readonly Ponto[], largura: number): boolean {
  const medida = medirLinha(linha)
  const f = largura / 2 + 2.2
  let [bons, todos] = [0, 0]
  for (let s = 1; s < medida.total - 0.5; s += 1) {
    const a = medida.em(s - 0.5)
    const b = medida.em(s + 0.5)
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, ny] = [(-(b[1] - a[1]) / l) * f, ((b[0] - a[0]) / l) * f]
    const [de, ate] = [aguaEm(campo, a[0] + nx, a[1] + ny), aguaEm(campo, a[0] - nx, a[1] - ny)]
    todos += 1
    if (Math.max(de, ate) > 0.4 && Math.min(de, ate) < -0.4) bons += 1
  }
  return bons >= todos * 0.92
}

/** O píer começa na terra e vai para o mar: arruma o sentido e leva o pé até a margem. */
export function linhaDoPier(campo: CampoDoMar, traco: readonly Ponto[]): Ponto[] | null {
  const d = ([x, y]: Ponto): number => aguaEm(campo, x, y)
  const p = [...traco]
  if (d(p[0]) > d(p[p.length - 1])) p.reverse()
  if (d(p[p.length - 1]) < 1) return null
  if (d(p[0]) > 0) {
    if (d(p[0]) > 10) return null
    const pe = noNivel(campo, p[0][0], p[0][1], -1.5)
    if (pe === null) return null
    p.unshift(pe)
  }
  return curtos(p)
}
