/**
 * FOLHAS BOIANDO (22/12/2026): as folhas que a mata solta no rio, para mostrar a corrente e juntar as árvores com a água.
 * Como lê a 25% de zoom: um punhado de pingos claros que se espalha rio abaixo.
 *
 * É a água que faz a cena, não a folha: metade delas boia, nítida, com um fio claro de água em volta aos pedaços, e a outra
 * metade já desceu, sem beira nenhuma e puxada para o azul do fundo. Com todas por cima, o punhado lia como folha varrida no
 * chão. A folha é a mesma do chão da mata (`_folhaCaida.ts`), no mesmo ocre, para as duas conversarem.
 *
 * TEM RUMO: sem giro, a corrente vai para a direita, o mesmo lado do rio do programa, e o leque é cheio atrás e ralo na
 * frente; no Traço, elas descem o rio junto com a mão. A presa na margem TEM LADO CERTO: a terra fica no alto do quadro e a
 * água embaixo, com a beira no meio (o mesmo do capim da margem). É rente: o vulto na água é pintado aqui, o programa não faz
 * outra sombra.
 */
import type { TracoDoCarimbo } from '../../lib/carimbos'
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { corDaFolha, LENHO, porFolhaCaida, type CorDaFolha, type Feitio, type FolhaCaida } from './_folhaCaida'
import { sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASA = 56

const OCRE = corDaFolha('#cea256', '#a87c42', '#835c36')
const PALHA = corDaFolha('#d8c283', '#bd9d5a', '#8f733e')
const VERDE = corDaFolha('#76964e', '#587c3a', '#40602f')
const TINTAS: readonly CorDaFolha[] = [OCRE, PALHA, OCRE, VERDE, PALHA]
/** O graveto que segura as folhas na margem. */
const GRAVETO: Rgb = rgb('#7a5a40')

/** O azul em que a folha afundada se perde, o vulto da que boia e o fio de água em volta dela: os dois últimos, os do capim da margem. */
const FUNDO: Rgb = rgb('#40707e')
const AFUNDADO: Rgb = rgb('#1f4a56')
const FIO_DA_AGUA: Rgb = rgb('#d3e2de')

/** A folha na água: por cima dela, ou a uma fundura de 0 a 1. */
interface NaAgua extends FolhaCaida {
  readonly cor: CorDaFolha
  readonly fundura?: number
}

/** O quanto o ponto está na água, de 0 a 1: só a folha da margem tem uma parte fora dela. */
type Onde = (x: number, y: number) => number

/** A linha a `longe` px da beira da forma. */
function emVolta(forma: Forma, longe: number, meia: number): Forma {
  const folga = longe + meia + 1
  const [x0, y0, x1, y1] = forma.b
  return { b: [x0 - folga, y0 - folga, x1 + folga, y1 + folga], d: (x, y) => Math.abs(forma.d(x, y) - longe) - meia }
}

/** A água encosta na folha aos pedaços: um anel inteiro lia como adesivo. */
function texturaDoFio(onde: Onde): Textura {
  return (_u, _v, x, y, p, s) => {
    s[5] = passoSuave(-0.16, 0.2, ruido(x * 0.12 + p.su, y * 0.12 + p.sv)) * onde(x, y)
  }
}

/** A mesma pintura, coberta de água: puxada para o azul. */
function coberta(textura: Textura | null, quanto: number): Textura {
  return (u, v, x, y, p, s, escala) => {
    textura?.(u, v, x, y, p, s, escala)
    for (let c = 0; c < 3; c += 1) s[c] += (FUNDO[c] - s[c]) * quanto
  }
}

const TODA_NA_AGUA: Onde = () => 1

function porNaAgua(c: ContextoDoCarimbo, cena: Cena, f: NaAgua, onde: Onde = TODA_NA_AGUA): void {
  const solta: Cena = { partes: [], sombras: [] }
  porFolhaCaida(c, solta, f, f.cor, { alto: 0, talo: f.comprimento > 6 ? 0.3 : 0 })
  if (f.fundura !== undefined) {
    const { fundura } = f
    cena.partes.push(...solta.partes.map((p) => ({ ...p, bisel: 0, contorno: 0, projeta: undefined, suave: 0.7 + fundura, alfa: 0.74 - 0.38 * fundura, tex: coberta(p.tex, 0.32 + 0.34 * fundura) })))
    return
  }
  const { forma } = solta.partes[solta.partes.length - 1]
  const semente = f.semente * 4
  const longe = Math.min(0.9, 0.35 + f.comprimento * 0.06)
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 1.7, alfa: 0.5, dx: 1.5, dy: 1.4, semente }))
  cena.partes.push(c.peca(emVolta(forma, longe, 0.32), { classe: 'liso', rgb: FIO_DA_AGUA }, { bisel: 0, contorno: 0, suave: 0.5, alfa: 0.46, semente: semente + 1, textura: texturaDoFio(onde) }))
  cena.partes.push(...solta.partes)
}

/** Primeiro as que afundaram, das mais fundas às mais rasas; as que boiam passam por cima. */
function porFolhas(c: ContextoDoCarimbo, cena: Cena, folhas: readonly NaAgua[]): void {
  const fundas = folhas.filter((f) => f.fundura !== undefined).sort((a, b) => (b.fundura ?? 0) - (a.fundura ?? 0))
  for (const f of [...fundas, ...folhas.filter((q) => q.fundura === undefined)]) porNaAgua(c, cena, f)
}

type Sorte = (i: number, k: number) => number

/** Uma folha no desenho sem giro, em px: o rumo dela acompanha a água, com a ponta ora na frente, ora atrás. */
function folhaEm(c: ContextoDoCarimbo, i: number, [u, v]: Ponto, comprimento: number, daAgua: number, sorte: Sorte): NaAgua {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const feitio: Feitio = comprimento < 6.5 || sorte(i, 1) < 0.45 ? 'gota' : sorte(i, 1) < 0.8 ? 'cinco' : 'tres'
  return {
    feitio,
    x: u * co - v * si,
    y: u * si + v * co,
    rumo: c.giro + daAgua + (sorte(i, 2) - 0.5) * 1.5 + (sorte(i, 3) < 0.4 ? Math.PI : 0),
    comprimento,
    largura: comprimento * (feitio === 'gota' ? 0.5 + 0.2 * sorte(i, 4) : 1),
    curva: (sorte(i, 5) - 0.5) * 0.24,
    tomba: (sorte(i, 6) - 0.5) * 0.5,
    semente: 10 + c.semente * 24 + i,
    cor: TINTAS[Math.floor(sorte(i, 7) * TINTAS.length)],
  }
}

interface Bando {
  readonly quantos: number
  /** O comprimento da menor e da maior folha (px). */
  readonly menor: number
  readonly maior: number
  /** Do começo ao fim do leque (px), e o quanto ele abre, em frações disso. */
  readonly comprido: number
  readonly abre: number
  /** Ninguém passa deste raio (px). */
  readonly limite: number
  /** O sorteio de cada um dos oito desenhos, escolhidos a olho: os que abrem de verdade, com o cheio atrás. */
  readonly sorteios: readonly number[]
}

/** Cada folha desce na faixa dela, e as faixas se abrem rio abaixo; de vez em quando uma alcança a da frente e as duas seguem encostadas. */
function leque(c: ContextoDoCarimbo, cena: Cena, o: Bando): void {
  const sorte = sorteioDaPeca(c.semente, o.sorteios[c.semente % o.sorteios.length])
  const inicio = sorte(0, 20)
  const folhas: NaAgua[] = []
  let antes = { u: 0, v: 0, comprimento: 0 }
  for (let i = 0; i < o.quantos; i += 1) {
    const t = ((i + 0.1 + 0.8 * sorte(i, 21)) / o.quantos) ** 1.15
    const tamanho = sorte(i, 22) ** 1.2 * (1 - 0.3 * t)
    const comprimento = o.menor + (o.maior - o.menor) * tamanho
    let u = (t - 0.5) * o.comprido
    let v = (((inicio + i * 0.618) % 1) - 0.5) * (0.08 + o.abre * t) * o.comprido
    if (i > 0 && sorte(i, 23) < 0.36) {
      const lado = sorte(i, 24) * VOLTA
      const junto = (antes.comprimento + comprimento) * 0.42
      u = antes.u + Math.cos(lado) * junto
      v = antes.v + Math.sin(lado) * junto
    }
    const aperta = Math.min(1, (o.limite - comprimento * 0.7) / Math.hypot(u, v))
    u *= aperta
    v *= aperta
    antes = { u, v, comprimento }
    // A folha pesada é a que mais boia: a miúda encharca e desce primeiro.
    const fundura = sorte(i, 25) < 0.6 - 0.45 * tamanho ? sorte(i, 26) : undefined
    folhas.push({ ...folhaEm(c, i, [u, v], comprimento, Math.atan2(v, u + o.comprido * 0.8), sorte), fundura })
  }
  porFolhas(c, cena, folhas)
}

/** Cinco em fila, na linha de água de um rio: a fila serpenteia e o passo é desigual. */
function trilha(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 6800)
  const fase = sorte(0, 20) * VOLTA
  const folhas = [-0.52, -0.24, 0.04, 0.27, 0.52].map((lugar, i) => {
    const u = lugar + (sorte(i, 21) - 0.5) * 0.13
    const v = 0.1 * Math.sin(lugar * 5 + fase) + (sorte(i, 22) - 0.5) * 0.07
    const folha = folhaEm(c, i, [u * CASA, v * CASA], 6.8 + 4.8 * sorte(i, 23), 0.5 * Math.cos(lugar * 5 + fase), sorte)
    return { ...folha, fundura: i === 1 + (c.semente % 3) ? 0.3 : undefined }
  })
  porFolhas(c, cena, folhas)
}

/** Duas grandes que encalharam num graveto. Sem giro, a margem fica no alto e a água embaixo. */
function naMargem(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 6955)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const lado = c.semente % 2 === 0 ? 1 : -1
  const noChao = (u: number, v: number): Ponto => [u * co - v * si, u * si + v * co]
  const onde: Onde = (x, y) => passoSuave(-4, 3, -x * si + y * co + 3 * Math.sin((x * co + y * si) * 0.16 + c.semente))
  // O graveto sai da margem e entra na água.
  const vara = [[-20, -11], [-7, -4.5 + 2 * sorte(0, 30)], [6, 1], [19, 8 + 3 * sorte(0, 31)]].map(([u, v]) => noChao(u * lado, v))
  const galho = [[2, -0.6], [9, -5 - 2 * sorte(0, 32)]].map(([u, v]) => noChao(u * lado, v))
  for (const [pontos, raio, semente] of [[vara, 1.15, 200], [galho, 0.8, 202]] as const) {
    const forma = cadeia(pontos, raio)
    const [[x0, y0], [x1, y1]] = [pontos[0], pontos[pontos.length - 1]]
    cena.sombras.push({ forma, z: 2.6, suave: 1, forca: 0.3 })
    cena.partes.push(c.peca(forma, { classe: 'casca', rgb: GRAVETO }, { bisel: 0.9, contorno: 0.18, eixo: Math.atan2(y1 - y0, x1 - x0), semente }))
  }
  const grandes: readonly (readonly [Feitio, number, number, number, number])[] = [
    [c.semente % 4 === 1 ? 'tres' : 'cinco', -5, 1, 18.5, 2.3],
    [c.semente % 4 === 3 ? 'tres' : 'gota', 6, 4.5, 17.5, 0.7],
  ]
  const miudas = [0, 1, 2].map((i) => {
    const comprimento = 5 + 3 * sorte(i, 33)
    const folha = folhaEm(c, 4 + i, [(-15 + 13 * i + 6 * sorte(i, 34)) * lado, 10 + 6 * sorte(i, 35)], comprimento, 0, sorte)
    return { ...folha, fundura: i === c.semente % 3 ? 0.4 : undefined }
  })
  porFolhas(c, cena, miudas)
  grandes.forEach(([feitio, u, v, comprimento, rumo], i) => {
    const folha = folhaEm(c, i, [(u + 3 * (sorte(i, 36) - 0.5)) * lado, v], comprimento, 0, sorte)
    const doLado = lado > 0 ? rumo : Math.PI - rumo
    porNaAgua(c, cena, { ...folha, feitio, largura: comprimento * (feitio === 'gota' ? 0.62 : 1), rumo: c.giro + doLado + (sorte(i, 37) - 0.5) * 1.5, cor: [OCRE, PALHA, VERDE][(c.semente + i) % 3] }, onde)
  })
}

type Montar = (c: ContextoDoCarimbo, cena: Cena) => void

function folhas(id: string, nome: string, casas: number, montar: Montar): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

/** No Traço, o giro delas é o rumo do caminho; no clique, é sorteado, como o das outras peças. */
const DESCE_O_RIO: TracoDoCarimbo = { espaco: 1.2, rumo: true }
export type FolhasNaCorrente = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

function naCorrente(id: string, nome: string, casas: number, montar: Montar): FolhasNaCorrente {
  return { ...folhas(id, nome, casas, montar), traco: DESCE_O_RIO }
}

export const carimbo = naCorrente('folhas-boiando', 'Folhas boiando', 2, (c, cena) => leque(c, cena, { quantos: 16, menor: 5.6, maior: 12.6, comprido: 92, abre: 0.64, limite: 53, sorteios: [6777, 6722, 6744, 6788, 6766, 6744, 6711, 6755] }))
export const miudas = naCorrente('folhas-boiando-miudas', 'Folhinhas boiando', 1.6, (c, cena) => leque(c, cena, { quantos: 20, menor: 3.6, maior: 6.8, comprido: 72, abre: 0.6, limite: 42, sorteios: [5825, 5880, 5814, 5869, 5803, 5847, 5836, 5858] }))
export const emTrilha = naCorrente('folhas-boiando-trilha', 'Folhas em fila na corrente', 1.44, trilha)
export const presas = folhas('folhas-boiando-na-margem', 'Folhas presas na margem', 1.1, naMargem)

export const paleta: readonly Rgb[] = [...[OCRE, PALHA, VERDE].flatMap((t) => [t.claro, t.escuro, t.beira]), LENHO, GRAVETO, FUNDO, AFUNDADO, FIO_DA_AGUA]
