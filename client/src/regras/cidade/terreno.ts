/**
 * O TERRENO DE UM BAIRRO (P30): a malha com tudo o que já existe riscado nela, e a pergunta "este lote serve?". Puro.
 */
import type { DoConstrutor } from '../construtor/quintal'
import type { FloorPiece } from '../../types/map'
import type { BairroDoMapa, CasaLeve, MuralhaDoMapa } from '../../types/mapa/cidade'
import type { MarDaCidade, ObraDaRua } from '../../types/mapa/cidadeDoMar'
import type { EstiloBranco, MoinhosDaCidade } from '../../types/mapa/estiloDaCidade'
import type { AquedutoDoMapa, EscolhasDoImperio, MonumentoDoMapa } from '../../types/mapa/imperio'
import type { TerrenoDaCidade } from '../../types/mapa/terrenoDaCidade'
import type { TiradoDaCidade } from '../../types/mapa/tiradoDaCidade'
import {
  BARRADO, Blocos, CASA, FORA, LIVRE, RUA,
  caixaDosPontos, caixasSeTocam, cantosDoRetangulo, dentroDoContorno, distanciaDoRetangulo, mistura, naMalha, novaMalha, retangulosSeTocam, varrerContorno, varrerLinha,
  type Caixa, type Cantos, type Malha, type Ponto,
} from './contas'
import type { LargoDaCidade } from '../../types/mapa/formatoDaCidade'
import { barradoDoImperio, riscarOImperio } from './imperio/obstaculos'
import type { MarEmCasas } from './mar/aneisDoMar'
import { aguaEm, molhaNaMalha, type CampoDoMar, type FormaDoMar } from './mar/campo'
import { campoDaCena } from './mar/campoDaCena'
import { medidaDoModelo, TORRE, X, Y, cantosDaCasa } from './modelos'

/** Uma rua ou beco, já com a curva amostrada, em casas da grade da cidade. */
export interface RuaDaCena {
  readonly id: string
  /** Semeia as casas da beira dela. */
  readonly chave: number
  readonly linha: readonly Ponto[]
  readonly largura: number
  /** O bairro que a criou; ausente = é do mestre. */
  readonly bairro?: number
  /** O mestre não mexeu nela desde que o bairro a criou: some com ele. */
  readonly intacta: boolean
  /** Beco intacto: o único que se refaz com o bairro. */
  readonly beco: boolean
  /** Um Caminho comum, que não nasceu na cidade: gesto nenhum o tira nem muda o traçado dele. */
  readonly doMestre?: true
  /** Onde ela é ponte, píer ou cais. Ausente = chão inteiro. */
  readonly obra?: ObraDaRua
  /** A volta de uma praça ou do parque grande. */
  readonly largo?: LargoDaCidade
}

/** O mar do térreo, na medida da cidade, com o tamanho do mapa. */
export interface MarDaCena extends MarEmCasas {
  readonly largura: number
  readonly altura: number
  /** Quantos armazéns o mestre pediu. Ausente = o tamanho do cais decide. */
  readonly armazens?: number
  /** O que enfeita o porto e a beira (`mar/porto.ts`). Ausente = o mar não é de uma cidade, e nada nasce nele. */
  readonly enfeites?: Omit<MarDaCidade, 'agua'>
}

/** Casa dá a frente para esta rua? Para o píer, o quebra-mar e as pedras do penhasco, não. */
export const daFrente = ({ obra }: Pick<RuaDaCena, 'obra'>): boolean => obra?.feitio === undefined || obra.feitio === 'cais'

/** O que não é rua nem casa e não pode ficar debaixo de uma: parede, trilho, sala, água, abismo, objeto, ficha. */
export interface Barrado {
  /** Linha com meia largura `r`, já com a folga. `passageiro` = ficha ou pino: segura a casa, mas não mexe no quintal. */
  readonly linhas: readonly { readonly p: readonly Ponto[]; readonly r: number; readonly passageiro?: true }[]
  /** Área fechada. `chao` = sala: a que contém o bairro inteiro é o chão dele, e não segura nada. */
  readonly areas: readonly { readonly p: readonly Ponto[]; readonly chao?: true }[]
}

const caixasDasRuas = new WeakMap<RuaDaCena, Caixa>()

/** A caixa da rua com uma largura inteira de folga. Guardada: a cidade grande tem duas mil. */
export function caixaDaRua(rua: RuaDaCena): Caixa {
  let caixa = caixasDasRuas.get(rua)
  if (caixa === undefined) {
    caixa = caixaDosPontos(rua.linha, rua.largura)
    caixasDasRuas.set(rua, caixa)
  }
  return caixa
}

export const NADA_BARRADO: Barrado = { linhas: [], areas: [] }

/** O mapa em que o campo em volta pode nascer. `chao` = as peças de chão do térreo que não são rua, na ordem delas. */
export interface TerrenoDoCampo {
  readonly largura: number
  readonly altura: number
  readonly chao: readonly FloorPiece[]
  /** O que o campo respeita além do que já segura a casa (`obstaculosDoCampo`). */
  readonly barrado: Barrado
}

/** A parede com a porta de um portão, em px de mundo. */
export interface ParedeDoPortao {
  readonly id: string
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export interface CenaDaCidade {
  /** Ausente = nenhum campo em volta nasce. */
  readonly terreno?: TerrenoDoCampo
  readonly grade: number
  readonly proximo: number
  readonly bairros: readonly BairroDoMapa[]
  readonly casas: readonly CasaLeve[]
  readonly ruas: readonly RuaDaCena[]
  readonly barrado: Barrado
  /** Ausente = mapa sem mar com terra (`Agua.ilhas`); a água comum está em `barrado`. */
  readonly mar?: MarDaCena
  /** O rio, o canal e o lago do térreo, para a ponte e para o muro. Ausente = o Construtor nunca mexeu nesta cidade, e eles não contam. */
  readonly aguasDeDentro?: readonly FormaDoMar[]
  readonly muralhas?: readonly MuralhaDoMapa[]
  /** Os portões que estão no mapa: a parede que o mestre apagou não vem. */
  readonly portas?: readonly ParedeDoPortao[]
  /** Ausente = as casas de telha. Só o quintal e o pintor o leem. */
  readonly estilo?: EstiloBranco
  /** Ausente = nenhum. Eles seguram casa e quintal, como a muralha. */
  readonly moinhos?: MoinhosDaCidade
  /** Só na capital: o que o mestre escolheu para ela. */
  readonly imperio?: EscolhasDoImperio
  readonly monumentos?: readonly MonumentoDoMapa[]
  readonly aquedutos?: readonly AquedutoDoMapa[]
  /** O que há em volta da cidade. Ausente = grama. */
  readonly emVolta?: TerrenoDaCidade
  /** A do botão: é dela que sai o lugar do que há no terreno. Ausente = a cidade foi feita à mão. */
  readonly sementeDaCidade?: number
  /** Onde a festa abriu lugar na praça (`populacao/enfeites/chaoLimpo.ts`), em casas. Ausente = em lugar nenhum. */
  readonly limpas?: readonly Caixa[]
  /** O que o mestre desenhou no Construtor e o quintal das casas dele. Ausente = nada. */
  readonly doConstrutor?: DoConstrutor
  /** O que ele tirou do lugar. Aqui só importa onde a planta fica mesmo com o chão pintado: o resto se decide na hora de ver. */
  readonly tirado?: TiradoDaCidade
  /** Na obra da cidade pronta, quem divide o teto de casas pelos bairros é ela (`pronta/obra.ts`): o bairro enche inteiro. */
  readonly semTeto?: true
}

/** O chão que o moinho de tamanho 1 toma em volta da torre, em casas. */
export const RAIO_DO_MOINHO = 7

/** Da pedra ao telhado, em casas. A torre passa do muro em até 1,05 e também cabe. */
export const FOLGA_DO_MURO = 1.1
/** Da pedra à horta e à copa. */
const FOLGA_DO_MURO_NO_QUINTAL = 0.6
const EM_VOLTA_DA_TORRE = 0.4

/** A linha da muralha; a fechada repete a primeira quina no fim. */
export const linhaDaMuralha = ({ p, fechada }: Pick<MuralhaDoMapa, 'p' | 'fechada'>): readonly Ponto[] => (fechada ? [...p, p[0]] : p)

type OQueBarra = Pick<CenaDaCidade, 'barrado' | 'muralhas' | 'moinhos' | 'monumentos' | 'aquedutos'>

/** O que barra, mais o muro com esta folga e os moinhos. */
function comOMuro({ barrado, muralhas = [], moinhos }: OQueBarra, folga: number): Barrado {
  if (muralhas.length === 0 && moinhos === undefined) return barrado
  const doMoinho = (moinhos?.lugares ?? []).map(([, x, y, tam]) => ({ p: [[x, y]] as const, r: RAIO_DO_MOINHO * tam })) // as const: o ponto como tupla
  return { ...barrado, linhas: [...barrado.linhas, ...muralhas.map((m) => ({ p: linhaDaMuralha(m), r: m.largura / 2 + folga })), ...doMoinho] }
}

/** O que barra o quintal e o campo: o muro com folga menor, e as torres dele. */
export function barradoDoQuintal(cena: OQueBarra): Barrado {
  const { muralhas = [] } = cena
  const comMuro = comOMuro(cena, FOLGA_DO_MURO_NO_QUINTAL)
  const torres = muralhas.flatMap((m) => m.pecas.filter(([tipo]) => tipo === TORRE).map(([, x, y, , lado]) => ({ p: [[x, y]] as const, r: lado / 2 + EM_VOLTA_DA_TORRE }))) // as const: o ponto como tupla
  const obras = barradoDoImperio(cena)
  if (torres.length + obras.linhas.length + obras.areas.length === 0) return comMuro
  return { linhas: [...comMuro.linhas, ...torres, ...obras.linhas], areas: [...comMuro.areas, ...obras.areas] }
}

export const FOLGA_DA_RUA = 0.15
/** A beira de sala, água e abismo barra como linha fina, para a conta exata pegar o que a malha de meia casa deixa passar. */
const BEIRA_DA_AREA = 0.1

export interface TrechoDeRua {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
}

export function trechosDasRuas(ruas: readonly RuaDaCena[]): Blocos<TrechoDeRua> {
  const trechos = new Blocos<TrechoDeRua>()
  for (const { linha, largura } of ruas) {
    for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], largura / 2 + 1), { a: linha[i - 1], b: linha[i], r: largura / 2 })
  }
  return trechos
}

export interface Terreno {
  readonly M: Malha
  readonly bairro: BairroDoMapa
  readonly ruas: readonly RuaDaCena[]
  readonly trechos: Blocos<TrechoDeRua>
  readonly barras: Blocos<TrechoDeRua>
  readonly lotes: Blocos<{ readonly P: Cantos; readonly folga: number }>
  readonly campo: CampoDoMar | null
}

/** Canto de casa mais perto da água que isto não serve, mesmo no calçamento do cais. */
const CANTO_NA_AGUA = -0.6

/** Risca na malha onde a água, a areia ou a borda do penhasco não deixam nada nascer. */
export function riscarAAgua(M: Malha, campo: CampoDoMar | null): void {
  if (campo === null) return
  const por = riscar(M, BARRADO)
  for (let j = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1) if (M.m[j * M.L + i] !== FORA && molhaNaMalha(campo, M.x0 + (i + 0.5) / 2, M.y0 + (j + 0.5) / 2)) por(j * M.L + i)
  }
}

/** Escreve o código na malha, sem sair do contorno do bairro. */
export const riscar = (M: Malha, codigo: number) => (q: number): void => {
  if (M.m[q] !== FORA) M.m[q] = codigo
}

/** A rua na malha. A volta da praça e a do parque levam junto o que cercam: ali não nasce casa nem beco. */
export function riscarARua(M: Malha, { linha, largura, largo }: Pick<RuaDaCena, 'linha' | 'largura' | 'largo'>, folga: number, codigo: number): void {
  varrerLinha(M, linha, largura / 2 + folga, riscar(M, codigo))
  if (largo === 'praca' || largo === 'parque') varrerContorno(M, linha, riscar(M, codigo))
}

/** As áreas que seguram casa neste bairro: a sala que o contém inteiro é o chão dele. */
export function areasNoBairro(barrado: Barrado, bairro: Pick<BairroDoMapa, 'contorno'>): Barrado['areas'] {
  return barrado.areas.filter(({ p, chao }) => p.length > 2 && !(chao === true && bairro.contorno.every(([x, y]) => dentroDoContorno(p, x, y))))
}

/** Risca na malha o que barra e devolve os trechos da conta exata. */
export function riscarOBarrado(M: Malha, barrado: Barrado, bairro: Pick<BairroDoMapa, 'contorno'>, comPassageiros: boolean): Blocos<TrechoDeRua> {
  const caixa = caixaDosPontos(bairro.contorno, 2)
  const barras = new Blocos<TrechoDeRua>()
  const porLinha = (p: readonly Ponto[], r: number): void => {
    // Ficha e pino chegam com um ponto só: o trecho de tamanho zero é o círculo deles.
    const linha = p.length === 1 ? [p[0], p[0]] : p
    if (!caixasSeTocam(caixaDosPontos(linha, r + 1), caixa)) return
    varrerLinha(M, linha, r, riscar(M, BARRADO))
    for (let i = 1; i < linha.length; i += 1) barras.por(caixaDosPontos([linha[i - 1], linha[i]], r + 1), { a: linha[i - 1], b: linha[i], r })
  }
  for (const { p, r, passageiro } of barrado.linhas) if (comPassageiros || passageiro !== true) porLinha(p, r)
  for (const { p } of areasNoBairro(barrado, bairro)) {
    varrerContorno(M, p, riscar(M, BARRADO))
    porLinha([...p, p[0]], BEIRA_DA_AREA)
  }
  return barras
}

/** A malha do bairro com tudo o que já existe riscado nela, mais os índices da conta exata. */
export function terrenoDoBairro(cena: CenaDaCidade, bairro: BairroDoMapa, casas: readonly CasaLeve[]): Terreno {
  const caixa = caixaDosPontos(bairro.contorno, 2)
  const M = novaMalha(caixa)
  varrerContorno(M, bairro.contorno, (q) => { M.m[q] = LIVRE })
  const campo = campoDaCena(cena)
  riscarAAgua(M, campo)
  const barras = riscarOBarrado(M, comOMuro(cena, FOLGA_DO_MURO), bairro, true)
  const ruas = cena.ruas.filter((r) => r.linha.length > 1 && caixasSeTocam(caixaDaRua(r), caixa))
  for (const r of ruas) riscarARua(M, r, 0, RUA)
  const T: Terreno = { M, bairro, ruas, trechos: trechosDasRuas(ruas), barras, lotes: new Blocos(16), campo }
  riscarOImperio(cena, T, caixa)
  for (const [x, y, giro, w, d] of bairro.vazios) {
    const P = cantosDoRetangulo(x, y, giro, w, d)
    T.lotes.por(caixaDosPontos(P), { P, folga: 0 })
  }
  for (const c of casas) if (c[X] > caixa[0] - 8 && c[X] < caixa[2] + 8 && c[Y] > caixa[1] - 8 && c[Y] < caixa[3] + 8) guardarCasa(T, c)
  return T
}

export function guardarCasa(T: Terreno, casa: CasaLeve): void {
  const P = cantosDaCasa(casa)
  T.lotes.por(caixaDosPontos(P), { P, folga: 0.05 })
  varrerContorno(T.M, P, riscar(T.M, CASA))
}

/** O lote serve? Primeiro a malha (barato, recusa quase tudo), depois a conta exata. */
export function cabe(T: Terreno, x: number, y: number, giro: number, modelo: number, folgaDaRua = FOLGA_DA_RUA): boolean {
  const [w, d] = medidaDoModelo(modelo)
  const P = cantosDoRetangulo(x, y, giro, w, d)
  for (let e = 0; e < 4; e += 1) {
    const p = P[e]
    const q = P[(e + 1) % 4]
    for (let k = 0; k < 6; k += 1) {
      const px = mistura(p[0], q[0], k / 6)
      const py = mistura(p[1], q[1], k / 6)
      if (naMalha(T.M, mistura(px, x, 0.12), mistura(py, y, 0.12)) !== LIVRE) return false
    }
  }
  for (const [px, py] of P) if (!dentroDoContorno(T.bairro.contorno, px, py) || (T.campo !== null && aguaEm(T.campo, px, py) > CANTO_NA_AGUA)) return false
  const caixa = caixaDosPontos(P, 0.2)
  for (const o of T.lotes.perto(caixa)) if (retangulosSeTocam(P, o.P, o.folga)) return false
  for (const s of T.trechos.perto(caixa)) if (distanciaDoRetangulo(P, s.a, s.b) < s.r + folgaDaRua) return false
  for (const s of T.barras.perto(caixa)) if (distanciaDoRetangulo(P, s.a, s.b) < s.r) return false
  return true
}
