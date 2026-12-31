/**
 * O QUE O MESTRE MUDA NUM MONUMENTO DE PÉ (P57): girar, levar, trocar, tamanho, nome e apagar. O lugar novo tem de caber entre as ruas,
 * os muros, a água, o aqueduto e os outros; a casa que estava ali abre espaço. Levado ou girado, ele leva o que é do
 * mestre dentro dele (`levarJunto.ts`); trocado ou apagado, deixa no chão. Pura.
 */
import type { MonumentoDoMapa, TipoDoMonumento } from '../../../types/mapa/imperio'
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaDoRetangulo, pontoMaisPerto, retangulosSeTocam, type Cantos, type Ponto } from '../contas'
import { campoDaCena } from '../mar/campoDaCena'
import { aguaEm } from '../mar/campo'
import { cantosDaCasa } from '../modelos'
import { semMudar, type ResultadoDoGesto } from '../resultado'
import type { CenaDaCidade } from '../terreno'
import { ESCALAS, MONUMENTOS, temAguaNaFrente } from './monumentos'
import { MEIO_AQUEDUTO, cantosDoMonumento } from './obstaculos'

export interface MudancaDoMonumento {
  readonly tipo?: TipoDoMonumento
  readonly x?: number
  readonly y?: number
  readonly giro?: number
  /** Os dois botões do cartão pedem a partir de como ele estiver na hora da conta: o segundo clique soma ao primeiro, que ainda pode estar no worker. */
  readonly gira?: number
  readonly anda?: Ponto
  /** Em vezes o tamanho de catálogo. */
  readonly tamanho?: number
  /** Vazio = sem nome. */
  readonly nome?: string
  readonly nomeEscondido?: boolean
}

export type GestoDoMonumento =
  | { readonly tipo: 'mudarMonumento'; readonly id: number; readonly muda: MudancaDoMonumento; readonly naoGira?: true }
  | { readonly tipo: 'apagarMonumento'; readonly id: number }

/** Um novo, no clique do mestre. */
export interface PorMonumento {
  readonly tipo: 'porMonumento'
  readonly qual: TipoDoMonumento
  readonly em: Ponto
}

export const MONUMENTO_NAO_GIRA = 'Há uma sala, parede ou outro desenho seu dentro dele que só anda reto: ele não gira. Nada mudou.'
export const NAO_CABE = 'Não cabe assim: há rua, muro, água ou outra obra no caminho. Nada mudou.'
const NAO_HA_LUGAR = 'Aqui ele não cabe: há rua, muro, água ou outra obra perto demais. Clique num lugar mais largo.'
const PARADO: Ponto = [0, 0]
/** O clique não precisa ser exato: ele procura o lugar até tão longe, em casas. */
const PROCURA = 8
/** A rua fica a no máximo tanto da frente do monumento. */
const ATE_A_RUA = 2
const TAMANHOS = { menor: 0.7, maior: 1.3 } as const // as const: são os dois limites da régua do cartão

export const tamanhoDoMonumento = ({ tipo, w }: Pick<MonumentoDoMapa, 'tipo' | 'w'>): number => Math.round((w / MONUMENTOS[tipo].w) * 100) / 100
/** O palácio não encolhe: abaixo do tamanho dele as salas somem. */
export const limitesDoMonumento = (tipo: TipoDoMonumento): readonly [menor: number, maior: number] => [tipo === 'palacio' ? 1 : TAMANHOS.menor, TAMANHOS.maior]

function semANotaDoNome({ nome, nomeEscondido }: MudancaDoMonumento, m: MonumentoDoMapa): MonumentoDoMapa {
  const { nome: nomeDeAntes, nomeEscondido: escondidoAntes, ...resto } = m
  const novo = nome === undefined ? nomeDeAntes : nome.trim()
  const escondido = nomeEscondido ?? escondidoAntes === true
  return { ...resto, ...(novo === undefined || novo === '' ? {} : { nome: novo }), ...(escondido ? { nomeEscondido: true } : {}) }
}

const noTamanho = (m: MonumentoDoMapa, vezes: number): MonumentoDoMapa => ({ ...m, w: MONUMENTOS[m.tipo].w * vezes, d: MONUMENTOS[m.tipo].d * vezes })

function passaNaLinha(P: Cantos, p: readonly Ponto[], raio: number, fechada = false): boolean {
  return p.some((a, i) => {
    const b = i + 1 < p.length ? p[i + 1] : fechada ? p[0] : undefined
    return b !== undefined && distanciaDoRetangulo(P, a, b) < raio
  })
}

/** O porto de rio encosta na água: dele só os cantos e o meio têm de estar no seco. */
const cantosEMeio = ({ x, y }: MonumentoDoMapa, P: Cantos): Ponto[] => [...P, [x, y]]
/** O canal é mais estreito que um monumento e passa entre os cantos dele: o chão todo é conferido, de tantas em tantas casas. */
const MALHA_DA_AGUA = 2
function pontosDentro({ x, y, giro, w, d }: MonumentoDoMapa): Ponto[] {
  const [co, si, m, n] = [Math.cos(giro), Math.sin(giro), Math.ceil(w / MALHA_DA_AGUA), Math.ceil(d / MALHA_DA_AGUA)]
  return Array.from({ length: (m + 1) * (n + 1) }, (_, k): Ponto => {
    const [u, v] = [((k % (m + 1)) / m - 0.5) * w, (Math.floor(k / (m + 1)) / n - 0.5) * d]
    return [x + u * co - v * si, y + u * si + v * co]
  })
}

/** `antes` = como ele está hoje: o que já o toca (o aqueduto que chega à cisterna dele) não o impede de mudar. */
export function cabeOMonumento(cena: CenaDaCidade, m: MonumentoDoMapa, antes: MonumentoDoMapa): boolean {
  const campo = campoDaCena(cena)
  const naAgua = (x: number, y: number): boolean => campo !== null && aguaEm(campo, x, y) > 0
  const [P, deAntes] = [cantosDoMonumento(m), cantosDoMonumento(antes)]
  const [x0, y0, x1, y1] = caixaDosPontos(P, 0)
  const { largura, altura } = cena.terreno ?? { largura: Infinity, altura: Infinity }
  if (x0 < 0 || y0 < 0 || x1 > largura || y1 > altura) return false
  const barra = (p: readonly Ponto[], raio: number, fechada?: boolean): boolean => passaNaLinha(P, p, raio, fechada) && !passaNaLinha(deAntes, p, raio, fechada)
  if (cena.ruas.some((r) => barra(r.linha, r.largura / 2))) return false
  if ((cena.muralhas ?? []).some((r) => barra(r.p, r.largura / 2, r.fechada))) return false
  if ((cena.aquedutos ?? []).some((a) => barra(a.p, MEIO_AQUEDUTO))) return false
  if ((cena.monumentos ?? []).some((o) => o.id !== m.id && retangulosSeTocam(P, cantosDoMonumento(o)))) return false
  if ((temAguaNaFrente(m.tipo) ? cantosEMeio(m, P) : pontosDentro(m)).some(([x, y]) => naAgua(x, y))) return false
  if (cena.barrado.linhas.some((l) => l.passageiro !== true && barra(l.p, l.r))) return false
  const toca = (Q: Cantos, p: readonly Ponto[]): boolean => p.some(([x, y]) => dentroDoContorno(Q, x, y)) || Q.some(([x, y]) => dentroDoContorno(p, x, y))
  return !cena.barrado.areas.some(({ p }) => toca(P, p) && !toca(deAntes, p))
}

/** Com ele neste lugar: a casa debaixo dele sai. */
function assentar(cena: CenaDaCidade, novo: MonumentoDoMapa): ResultadoDoGesto {
  const P = cantosDoMonumento(novo)
  const casas = cena.casas.filter((c) => !retangulosSeTocam(P, cantosDaCasa(c)))
  return { ...semMudar({ ...cena, casas, monumentos: (cena.monumentos ?? []).map((m) => (m.id === novo.id ? novo : m)) }), sairam: cena.casas.length - casas.length }
}

export function mudarMonumento(cena: CenaDaCidade, gesto: GestoDoMonumento): ResultadoDoGesto {
  const antes = (cena.monumentos ?? []).find((m) => m.id === gesto.id)
  if (antes === undefined) return semMudar(cena)
  if (gesto.tipo === 'apagarMonumento') return semMudar({ ...cena, monumentos: (cena.monumentos ?? []).filter((m) => m.id !== gesto.id) })
  const { anda: [dx, dy] = PARADO, gira = 0 } = gesto.muda
  const { tipo = antes.tipo, x = antes.x + dx, y = antes.y + dy, tamanho } = gesto.muda
  const giro = (gesto.muda.giro ?? antes.giro + gira) % (Math.PI * 2)
  if (gesto.naoGira === true && giro !== antes.giro) return semMudar(cena, MONUMENTO_NAO_GIRA)
  const comNome = semANotaDoNome(gesto.muda, antes)
  if (tipo === antes.tipo && x === antes.x && y === antes.y && giro === antes.giro && tamanho === undefined) {
    return JSON.stringify(comNome) === JSON.stringify(antes) ? semMudar(cena) : assentar(cena, comNome)
  }
  const [menor, maior] = limitesDoMonumento(tipo)
  const nele: MonumentoDoMapa = { ...comNome, tipo, x, y, giro }
  // Trocado, ele entra no maior tamanho que cabe no lugar do outro.
  // Virado, ele raramente cabe no mesmo vão: vai para o lugar livre mais perto, e só encolhe se nenhum servir.
  if (giro !== antes.giro) {
    const ficou = tamanhoDoMonumento(nele)
    for (const escala of [ficou, ...ESCALAS.filter((e) => e >= menor && e < ficou)]) for (const [dx, dy] of emVolta) {
      const m = { ...noTamanho(nele, escala), x: x + dx, y: y + dy }
      if (cabeOMonumento(cena, m, antes)) return assentar(cena, m)
    }
    return semMudar(cena, NAO_CABE)
  }
  const tentativas = tipo !== antes.tipo ? ESCALAS.filter((e) => e >= menor).map((e) => noTamanho(nele, e)) : [tamanho === undefined ? nele : noTamanho(nele, Math.min(maior, Math.max(menor, tamanho)))]
  const cabida = tentativas.find((m) => cabeOMonumento(cena, m, antes))
  return cabida === undefined ? semMudar(cena, NAO_CABE) : assentar(cena, cabida)
}

/** `d` crescente em volta do clique, de duas em duas casas. */
const emVolta: readonly Ponto[] = Array.from({ length: (PROCURA + 1) ** 2 }, (_, k): Ponto => [(k % (PROCURA + 1)) * 2 - PROCURA, Math.floor(k / (PROCURA + 1)) * 2 - PROCURA])
  .filter(([x, y]) => comprimento(x, y) <= PROCURA).sort((a, b) => comprimento(...a) - comprimento(...b))

/** Um monumento novo, com a frente para a rua mais perto, no maior tamanho que cabe. */
export function porMonumento(cena: CenaDaCidade, { qual, em: [x, y] }: PorMonumento): ResultadoDoGesto {
  const daRua = cena.ruas.map(({ linha }) => pontoMaisPerto(linha, x, y)).reduce<ReturnType<typeof pontoMaisPerto> | null>((perto, p) => (perto === null || p.d < perto.d ? p : perto), null)
  const frente = daRua === null || daRua.d === 0 ? 0 : Math.atan2(x - daRua.x, daRua.y - y)
  const [menor] = limitesDoMonumento(qual)
  const novo: MonumentoDoMapa = { id: cena.proximo, tipo: qual, x, y, giro: frente, w: 0, d: 0 }
  // Nada dele está no chão ainda: um ponto no canto do mapa não toca em nada.
  const nenhum: MonumentoDoMapa = { ...novo, x: -99, y: -99 }
  for (const escala of ESCALAS.filter((e) => e >= menor)) for (const [dx, dy] of emVolta) for (const volta of [0, 2, 1, 3]) {
    const m = noTamanho({ ...novo, x: x + dx, y: y + dy, giro: frente + (volta * Math.PI) / 2 }, escala)
    if (cabeOMonumento(cena, m, nenhum)) return assentar({ ...cena, proximo: cena.proximo + 1, monumentos: [...(cena.monumentos ?? []), m] }, m)
  }
  return semMudar(cena, NAO_HA_LUGAR)
}

const temRua = ({ ruas }: Pick<CenaDaCidade, 'ruas'>, m: MonumentoDoMapa): boolean => {
  const P = cantosDoMonumento(m)
  return ruas.some((r) => passaNaLinha(P, r.linha, r.largura / 2 + ATE_A_RUA))
}

/** O que a rua apagada fez com os monumentos: o que ficou sem nenhuma é dito. */
export function avisoDosMonumentos(antes: CenaDaCidade, depois: CenaDaCidade): readonly string[] {
  const ficaram = (depois.monumentos ?? []).filter((m) => temRua(antes, m) && !temRua(depois, m))
  if (ficaram.length === 0) return []
  const quais = ficaram.map((m) => m.nome ?? MONUMENTOS[m.tipo].nome).join(', ')
  return [`Ficou sem rua na frente: ${quais}. Ctrl+Z traz a rua de volta.`]
}
