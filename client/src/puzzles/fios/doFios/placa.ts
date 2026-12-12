/**
 * A placa dos fios (tirada de `fios.ts` na Fase 3 da arrumação): a de fábrica,
 * a gerada pela semente (em cache) ou a montada pelo mestre, e o fusível que
 * falta cravado no giro do resolvido. A placa gerada nasce resolvida: no modo
 * girar, pelos fios de custo sorteado; no de pares, pela serpentina embaralhada.
 *
 * Puro: sem React, sem rede.
 */
import { sorteio } from '../../giratorias/giratorias'
import { FONTES_DOS_FIOS_MAX, GIROS_DO_FIO, PARES_DOS_FIOS_MIN } from '../../tipos'
import type { FiosDoPuzzle, FormaDoFio, ModoDosFios, PecaDeFio } from '../../tipos'
import { PLACAS } from '../placas'
import { energiaDaPlaca, todasAcesas } from './corrente'
import { distancia, embaralhar, ladoEntre, lampadasMaxDoLado, LEMBRADAS_MAX, paresMaxDoLado, periodoDaForma, saidasDaPeca, vizinho } from './grade'

export interface PlacaDosFios {
  modo: ModoDosFios
  lado: number
  /** Girar: as peças no giro do resolvido. Pares: os terminais. */
  pecas: PecaDeFio[]
  /** Pares: o fio de cada par numa solução conhecida (a gerada e a de fábrica); `null` na montada (a busca acha). */
  solucao: number[][] | null
  /** O fusível que falta (29/11): o índice da peça que virou fusível, cravada no giro certo. Ausente = sem fusível. */
  fusivel?: number
}

const placas = new Map<string, PlacaDosFios>()

/**
 * O fusível de uma placa do modo girar: o primeiro cano reto que a corrente
 * atravessa no resolvido, na ordem em que ela sai das fontes; sem reto no
 * caminho, a primeira curva ou tê. `null` = a corrente não passa por cano nenhum.
 */
function acharFusivel(placa: PlacaDosFios): number | null {
  const energia = energiaDaPlaca(placa.lado, placa.pecas, false)
  const naCasa = new Map(placa.pecas.map((peca, i) => [peca.casa, i]))
  const noCaminho = [...energia.corrente.keys()].flatMap((casa) => {
    const i = naCasa.get(casa)
    return i === undefined ? [] : [i]
  })
  const reta = noCaminho.find((i) => placa.pecas[i]?.forma === 'reta')
  if (reta !== undefined) return reta
  return noCaminho.find((i) => placa.pecas[i]?.forma === 'curva' || placa.pecas[i]?.forma === 'te') ?? null
}

/** A placa com o fusível que falta: a peça dele cravada no giro do resolvido (o começo não a embaralha). Sem fusível possível, a placa como era. */
function comFusivel(placa: PlacaDosFios): PlacaDosFios {
  if (placa.modo !== 'girar') return placa
  const fusivel = acharFusivel(placa)
  if (fusivel === null) return placa
  return { ...placa, pecas: placa.pecas.map((peca, i) => (i === fusivel ? { ...peca, fixa: true } : peca)), fusivel }
}

/** A placa do puzzle: a de fábrica, a gerada (em cache pela semente) ou a montada pelo mestre; com `pecaFora`, com o fusível. */
export function placaDosFios(fios: Pick<FiosDoPuzzle, 'modo' | 'desenho' | 'fabrica' | 'lado' | 'quantos' | 'fontes' | 'semente' | 'pecas'> & Partial<Pick<FiosDoPuzzle, 'pecaFora'>>): PlacaDosFios {
  const placa = placaSemFusivel(fios)
  if (fios.pecaFora !== true || placa.modo !== 'girar') return placa
  if (fios.desenho === 'montado') return comFusivel(placa)
  const chave = `fusivel:${placa.lado}:${fios.desenho}:${fios.fabrica}:${fios.quantos}:${fios.fontes}:${fios.semente}`
  const guardada = placas.get(chave)
  if (guardada !== undefined) return guardada
  const comEle = comFusivel(placa)
  if (placas.size >= LEMBRADAS_MAX) placas.delete(placas.keys().next().value ?? '')
  placas.set(chave, comEle)
  return comEle
}

export function placaSemFusivel(fios: Pick<FiosDoPuzzle, 'modo' | 'desenho' | 'fabrica' | 'lado' | 'quantos' | 'fontes' | 'semente' | 'pecas'>): PlacaDosFios {
  if (fios.desenho === 'montado') return { modo: fios.modo, lado: fios.lado, pecas: fios.pecas, solucao: null }
  const pronta = fios.desenho === 'fabrica' ? PLACAS[fios.fabrica] : null
  const modo = pronta?.modo ?? fios.modo
  const lado = pronta?.lado ?? fios.lado
  const quantos = pronta?.quantos ?? fios.quantos
  const fontes = pronta?.fontes ?? fios.fontes
  const semente = pronta?.semente ?? fios.semente
  const chave = `${modo}:${lado}:${quantos}:${fontes}:${semente}`
  const guardada = placas.get(chave)
  if (guardada !== undefined) return guardada
  const placa = modo === 'pares' ? gerarPares(lado, quantos, semente) : gerarGirar(lado, fontes, quantos, semente)
  if (placas.size >= LEMBRADAS_MAX) placas.delete(placas.keys().next().value ?? '')
  placas.set(chave, placa)
  return placa
}

/** A forma e o giro de uma peça com estas saídas. */
function pecaDasSaidas(bits: number): { forma: FormaDoFio; giro: number } | null {
  for (const forma of ['reta', 'curva', 'te', 'cruz'] as const) {
    for (let giro = 0; giro < periodoDaForma(forma); giro++) if (saidasDaPeca({ forma, giro }) === bits) return { forma, giro }
  }
  return null
}

/** O caminho mais barato de `de` até uma casa de `alvo`, só por casas livres (custo sorteado por casa: o fio não sai reto). */
function caminhoMaisBarato(lado: number, de: number, livre: (casa: number) => boolean, alvo: (casa: number) => boolean, custo: readonly number[]): number[] | null {
  const total = lado * lado
  const dist = new Array<number>(total).fill(Infinity)
  const antes = new Array<number>(total).fill(-1)
  const feito = new Array<boolean>(total).fill(false)
  dist[de] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < total; i++) if (!feito[i] && (dist[i] ?? Infinity) < Infinity && (u < 0 || (dist[i] ?? Infinity) < (dist[u] ?? Infinity))) u = i
    if (u < 0) return null
    feito[u] = true
    if (u !== de && alvo(u)) {
      const caminho = [u]
      for (let c = antes[u] ?? -1; c !== -1; c = antes[c] ?? -1) caminho.push(c)
      return caminho.reverse()
    }
    for (let direcao = 0; direcao < 4; direcao++) {
      const v = vizinho(u, lado, direcao)
      if (v === null || feito[v] || !(alvo(v) || livre(v))) continue
      const nova = (dist[u] ?? 0) + (alvo(v) ? 0 : (custo[v] ?? 1))
      if (nova < (dist[v] ?? Infinity)) {
        dist[v] = nova
        antes[v] = u
      }
    }
  }
}

/** A placa mínima (uma fonte, uma reta, uma lâmpada): cabe em toda grade. */
function placaMinima(): PecaDeFio[] {
  return [
    { forma: 'fonte', casa: 0, giro: 1, fixa: true, cor: 0 },
    { forma: 'reta', casa: 1, giro: 1, fixa: false, cor: 0 },
    { forma: 'destino', casa: 2, giro: 3, fixa: true, cor: 0 },
  ]
}

/**
 * Uma placa de girar nasce resolvida: as fontes e as lâmpadas (cada lâmpada da
 * fonte dela, nunca encostadas), um fio de custo sorteado de cada lâmpada até a
 * rede da fonte dela (sem tocar nas outras redes), as peças que esses fios pedem e,
 * nas casas que sobram, peças soltas. Confere com as cores ligadas (as soltas não
 * podem juntar duas redes), então vale com as cores ligadas ou desligadas.
 */
function gerarGirar(lado: number, fontesPedidas: number, lampadasPedidas: number, semente: number): PlacaDosFios {
  const lampadas = Math.max(1, Math.min(lampadasPedidas, lampadasMaxDoLado(lado)))
  const fontes = Math.max(1, Math.min(fontesPedidas, FONTES_DOS_FIOS_MAX, lampadas))
  for (let tentativa = 0; tentativa < 40; tentativa++) {
    const pecas = tentarGirar(lado, fontes, lampadas, sorteio(((semente + tentativa * 0x9e3779b1) >>> 0) || 1))
    if (pecas !== null) return { modo: 'girar', lado, pecas, solucao: null }
  }
  return { modo: 'girar', lado, pecas: placaMinima(), solucao: null }
}

function tentarGirar(lado: number, fontes: number, lampadas: number, sortear: () => number): PecaDeFio[] | null {
  const total = lado * lado
  const casas = embaralhar(Array.from({ length: total }, (_, casa) => casa), sortear)
  const terminais = new Map<number, { forma: 'fonte' | 'destino'; cor: number }>()
  const encosta = (casa: number) => [...terminais.keys()].some((outra) => distancia(outra, casa, lado) <= 1)
  const listaDasFontes: number[] = []
  for (const casa of casas) {
    if (listaDasFontes.length >= fontes) break
    if (encosta(casa)) continue
    terminais.set(casa, { forma: 'fonte', cor: listaDasFontes.length })
    listaDasFontes.push(casa)
  }
  if (listaDasFontes.length < fontes) return null
  const listaDasLampadas: number[] = []
  for (let i = 0; i < lampadas; i++) {
    const fonte = listaDasFontes[i % fontes] ?? 0
    // A lâmpada longe da fonte dela (com um pouco de sorte no meio), sem encostar em nada.
    const livres = casas.filter((casa) => !terminais.has(casa) && !encosta(casa))
    if (livres.length === 0) return null
    const nota = (casa: number) => distancia(casa, fonte, lado) + sortear() * 2
    const casa = livres.reduce((melhor, c) => (nota(c) > nota(melhor) ? c : melhor), livres[0] ?? 0)
    terminais.set(casa, { forma: 'destino', cor: i % fontes })
    listaDasLampadas.push(casa)
  }
  const custo = Array.from({ length: total }, () => 1 + Math.floor(sortear() * 4))
  const dono = new Array<number>(total).fill(-1)
  const bits = new Array<number>(total).fill(0)
  const ligar = (a: number, b: number) => {
    const direcao = ladoEntre(a, b, lado)
    bits[a] = (bits[a] ?? 0) | (1 << direcao)
    bits[b] = (bits[b] ?? 0) | (1 << ((direcao + 2) % 4))
  }
  const ramos = listaDasFontes.map(() => 0)
  for (let i = 0; i < listaDasLampadas.length; i++) {
    const f = i % fontes
    const fonte = listaDasFontes[f] ?? 0
    const lampada = listaDasLampadas[i] ?? 0
    // A primeira lâmpada da fonte vai até ela; as outras, até o meio da rede dela (a fonte fica com uma saída só).
    const alvo = ramos[f] === 0 ? (casa: number) => casa === fonte : (casa: number) => dono[casa] === f
    const caminho = caminhoMaisBarato(lado, lampada, (casa) => dono[casa] === -1 && !terminais.has(casa), alvo, custo)
    if (caminho === null) return null
    for (let k = 1; k < caminho.length; k++) ligar(caminho[k - 1] ?? 0, caminho[k] ?? 0)
    for (const casa of caminho.slice(1, -1)) dono[casa] = f
    ramos[f] = (ramos[f] ?? 0) + 1
  }
  const pecas: PecaDeFio[] = []
  for (let casa = 0; casa < total; casa++) {
    const terminal = terminais.get(casa)
    const b = bits[casa] ?? 0
    if (terminal !== undefined) {
      const direcao = [0, 1, 2, 3].find((d) => (b & (1 << d)) !== 0)
      if (direcao === undefined || (b & ~(1 << direcao)) !== 0) return null
      pecas.push({ forma: terminal.forma, casa, giro: direcao, fixa: true, cor: terminal.cor })
    } else if (b !== 0) {
      const forma = pecaDasSaidas(b)
      if (forma === null) return null
      pecas.push({ forma: forma.forma, casa, giro: forma.giro, fixa: forma.forma === 'cruz', cor: 0 })
    }
  }
  // As peças soltas nas casas que sobram: a placa cheia, para o caminho não se entregar.
  const soltas = Array.from({ length: total }, (_, casa) => casa).filter((casa) => !terminais.has(casa) && (bits[casa] ?? 0) === 0)
  const formas: readonly FormaDoFio[] = ['curva', 'curva', 'curva', 'reta', 'reta', 'te']
  const comSoltas = (giros: number[]) => [
    ...pecas,
    ...soltas.flatMap((casa, k): PecaDeFio[] => {
      const forma = formas[(casa * 7 + k * 3) % formas.length] ?? 'curva'
      return (casa * 13 + k) % 7 === 0 ? [] : [{ forma, casa, giro: giros[k] ?? 0, fixa: false, cor: 0 }]
    }),
  ]
  for (let volta = 0; volta < 12; volta++) {
    const giros = soltas.map(() => Math.floor(sortear() * GIROS_DO_FIO))
    const lista = comSoltas(giros)
    if (todasAcesas(energiaDaPlaca(lado, lista, true))) return lista
  }
  return todasAcesas(energiaDaPlaca(lado, pecas, true)) ? pecas : null
}

/**
 * Uma placa de pares nasce de um caminho que passa por todas as casas (a
 * serpentina, embaralhada por "mordidas": a ponta se liga a uma vizinha e o
 * trecho depois dela se inverte), cortado em pedaços de pelo menos 3 casas. Cada
 * pedaço é o fio de um par, e as pontas dele são os terminais: há sempre solução,
 * e ela cobre a placa toda.
 */
function gerarPares(lado: number, paresPedidos: number, semente: number): PlacaDosFios {
  const total = lado * lado
  const pares = Math.max(PARES_DOS_FIOS_MIN, Math.min(paresPedidos, paresMaxDoLado(lado)))
  const sortear = sorteio(semente || 1)
  const caminho: number[] = []
  for (let y = 0; y < lado; y++) for (let i = 0; i < lado; i++) caminho.push(y * lado + (y % 2 === 0 ? i : lado - 1 - i))
  const posicao = new Array<number>(total).fill(0)
  const reindexar = (de: number) => {
    for (let i = de; i < total; i++) posicao[caminho[i] ?? 0] = i
  }
  reindexar(0)
  for (let k = 0; k < 30 * total; k++) {
    if (sortear() < 0.5) {
      caminho.reverse()
      reindexar(0)
    }
    const fim = caminho[total - 1] ?? 0
    const antes = caminho[total - 2] ?? -1
    const vizinhas = [0, 1, 2, 3].map((d) => vizinho(fim, lado, d)).filter((v): v is number => v !== null && v !== antes)
    if (vizinhas.length === 0) continue
    const q = vizinhas[Math.floor(sortear() * vizinhas.length)] ?? 0
    const i = posicao[q] ?? 0
    let a = i + 1
    let b = total - 1
    while (a < b) {
      const t = caminho[a] ?? 0
      caminho[a] = caminho[b] ?? 0
      caminho[b] = t
      a++
      b--
    }
    reindexar(i + 1)
  }
  // Os cortes: pedaços de pelo menos 3 casas, de tamanhos parecidos (com sorte).
  const minimo = 3
  let cortes: number[] = []
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    const lista = Array.from({ length: pares - 1 }, (_, j) => Math.round(((j + 1) * total) / pares + (sortear() - 0.5) * (total / pares) * 0.6)).sort((x, y) => x - y)
    const bordas = [0, ...lista, total]
    if (bordas.every((borda, j) => j === 0 || borda - (bordas[j - 1] ?? 0) >= minimo)) {
      cortes = lista
      break
    }
  }
  if (cortes.length !== pares - 1) cortes = Array.from({ length: pares - 1 }, (_, j) => Math.floor(((j + 1) * total) / pares))
  const bordas = [0, ...cortes, total]
  const solucao = bordas.slice(1).map((fim, j) => caminho.slice(bordas[j] ?? 0, fim))
  const pecas = solucao.flatMap((fio, cor): PecaDeFio[] => [
    { forma: 'terminal', casa: fio[0] ?? 0, giro: 0, fixa: true, cor },
    { forma: 'terminal', casa: fio[fio.length - 1] ?? 0, giro: 0, fixa: true, cor },
  ])
  // A solução na ordem dos pares (pela cor) e de terminal a terminal.
  return { modo: 'pares', lado, pecas, solucao }
}
