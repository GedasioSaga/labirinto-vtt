/**
 * O QUE A RUA VIRA NA ÁGUA (P46): ponte, balsa ou píer saem de onde a linha dela cruza o mar; o cais, o píer e o quebra-mar são
 * ruas com feitio. A rua continua uma peça só, e guarda os trechos. Medida em casas da grade da cidade. Pura.
 */
import type { CasaLeve } from '../../../types/mapa/cidade'
import type { FeitioDaObra, ObraDaRua, TipoDaObra, TravessiaDaRua, TrechoDaObra } from '../../../types/mapa/cidadeDoMar'
import { cantosDoRetangulo, comprimento, curto, enxugar, medirLinha, milesimo, retangulosSeTocam, sorte, type Cantos, type Ponto } from '../contas'
import { MARCA_DA_PONTE } from '../modelos'
import type { ChaoDaRua } from '../ruas'
import { aguaEm, ladoDaAgua, type CampoDoMar } from './campo'
import { amostrar } from './curvas'
import { noNivel, pelaMargem, trechosNaAgua } from './margem'

/** Até aqui, ponte de madeira (se a rua não é larga); até ali, de pedra; mais que isso, balsa. */
const PONTE_DE_MADEIRA = 14
const PONTE_DE_PEDRA = 60
const LARGA_PARA_MADEIRA = 3
/** Quanto a ponte entra na terra de cada lado. */
const ENCONTRO = 1.2
const RAMPA_DA_BALSA = 3.5
/** O píer de cada margem de onde sai o barco. */
const PIER_DO_BARCO = 7
/** Fundo das casas em cima da ponte. */
const CASA_DA_PONTE = 5
/** O que a ponte com casas soma de cada lado da rua. */
export const LADO_DAS_CASAS = CASA_DA_PONTE + 0.7

export const NOMES_DAS_TRAVESSIAS: readonly { readonly id: TravessiaDaRua | 'auto'; readonly nome: string }[] = [
  { id: 'auto', nome: 'Automática' }, { id: 'madeira', nome: 'Madeira' }, { id: 'pedra', nome: 'Pedra' }, { id: 'casas', nome: 'Com casas' }, { id: 'balsa', nome: 'Balsa' }, { id: 'barco', nome: 'Barco' }, { id: 'nada', nome: 'Nada' },
]
export const FEITIOS_DO_CAIS: Readonly<Record<Exclude<FeitioDaObra, 'costao'>, { readonly nome: string; readonly largura: number; readonly chao: ChaoDaRua }>> = {
  cais: { nome: 'Cais de pedra', largura: 5, chao: 'lajotas' },
  pier: { nome: 'Píer de madeira', largura: 2.5, chao: 'terra-batida' },
  quebramar: { nome: 'Quebra-mar', largura: 4, chao: 'cascalho' },
}

/** O que esta conta precisa saber da rua. */
export interface RuaNaAgua {
  readonly linha: readonly Ponto[]
  readonly largura: number
  readonly feitio?: FeitioDaObra
  readonly travessia?: TravessiaDaRua
}

/** A obra da rua neste mar, com os trechos em px andados na linha; `undefined` = chão inteiro. */
export function obraNoMar(campo: CampoDoMar, { linha, largura, feitio, travessia }: RuaNaAgua, grade: number): ObraDaRua | undefined {
  const emPx = (tipo: TipoDaObra, s0: number, s1: number): TrechoDaObra => [tipo, Math.round(s0 * grade * 10) / 10, Math.round(s1 * grade * 10) / 10]
  const doMestre = { ...(feitio === undefined ? {} : { feitio }), ...(travessia === undefined ? {} : { travessia }) }
  const total = medirLinha(linha).total
  if (feitio === 'cais') return { feitio, trechos: [emPx('cais', 0, total)], mar: ladoDaAgua((x, y) => aguaEm(campo, x, y) > 0, linha, largura) }
  if (feitio === 'quebramar' || feitio === 'costao') return { feitio, trechos: [emPx(feitio, 0, total)] }
  const trechos: TrechoDaObra[] = []
  const por = (tipo: TipoDaObra, s0: number, s1: number): void => { if (s1 - s0 > 0.05) trechos.push(emPx(tipo, s0, s1)) }
  for (const t of trechosNaAgua(campo, linha)) {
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

const ATRAVESSAM: ReadonlySet<TipoDaObra> = new Set(['madeira', 'pedra', 'casas', 'balsa', 'barco', 'nada'])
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
export function casasDaPonte(campo: CampoDoMar, rua: Pick<RuaNaAgua, 'linha' | 'largura'>, chave: number, de: number, ate: number): CasaLeve[] {
  const medida = medirLinha(rua.linha)
  const casas: CasaLeve[] = []
  const afasta = rua.largura / 2 + 0.25 + CASA_DA_PONTE / 2
  for (const lado of [1, -1]) {
    let s = de + ENCONTRO + 0.6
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
    for (let k = 0; s + 5 < ate - ENCONTRO; k += 1) {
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
      while (antes !== null && retangulosSeTocam(lugar.P, antes) && s + w < ate) {
        s += 0.3
        lugar = lugarEm(s, w)
      }
      antes = lugar.P
      s += w + 0.15
      const { x, y, giro } = lugar
      // Casa que ficaria com o pé na terra disputaria o lugar com as do bairro.
      const naAgua = cantosDoRetangulo(x, y, giro, w, CASA_DA_PONTE).every(([px, py]) => aguaEm(campo, px, py) > 0.4)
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
