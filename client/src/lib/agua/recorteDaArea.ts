import type { Agua, RecorteDaAgua, RegionPoint } from '../../types/map'
import { caixaDosPontos, caixasDosTrechos, PONTOS_POR_TRECHO } from '../conhecidoPorCaixa'
import type { Box } from '../nevoa/caixas'
import { areaComSinal, caixaDosAneis, indiceGuardado, indiceDosAneis, invertido } from './aneis'
import { anelAdensado, beirasDaAgua, RASO_DO_FUNDO_EM_CASAS } from './bancos'
import { emFaixas, emTextos, numeroDaCelula } from './celulasDoRecorte'
import { AMOSTRA_DA_CURVA, curvaGuardada, noFioDaAgua as arred } from './forma'

/**
 * ÁGUA NO RECORTE DO JOGADOR, a parte do lago e do mar (`recorte.ts` conta a história): as células conhecidas e os
 * trechos conhecidos da margem. Com AREIA PINTADA (`Agua.bancos`, 28/12/2026) a margem é a de verdade, contornando a
 * ilha, e a areia vai do mesmo jeito que a água: as células e a borda que ele conhece, nunca o anel inteiro.
 */

/** Pontos de prova por célula (o centro e quatro em volta): célula pequena com pouca água ainda entra. */
const PROVAS = [
  [0.5, 0.5],
  [0.2, 0.2],
  [0.8, 0.2],
  [0.2, 0.8],
  [0.8, 0.8],
] as const
/** Todas as provas na água: a célula cheia. */
const CHEIA = (1 << PROVAS.length) - 1
const CANTOS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const // as const: a coluna e a linha de cada canto

/** `escondido` ou `livre` com o índice do ponto de prova (o mesmo índice é sempre o mesmo ponto da mesma curva). */
export type PorProva = (indice: number, p: RegionPoint) => boolean

/** Lado do bloco de células que a recusa por caixa junta. */
const CELULAS_POR_BLOCO = 8

/** As células com água de um pedaço do lago ou do mar, e a caixa delas. */
interface BlocoDeAgua {
  caixa: Box
  /** Três números por célula: a coluna, a linha e quais `PROVAS` dela caem na água (o bit k é a prova k). */
  celulas: number[]
}

/** Uma linha da margem, com o lado de dentro (a água, ou a areia) no lado positivo (`campo.ts`). */
interface LinhaDaMargem {
  xy: readonly number[]
  fechada: boolean
}

interface AreaGuardada {
  linhas: (LinhaDaMargem & {
    /** As caixas de `caixasDosTrechos` da linha. */
    trechos: Box[]
    /** O índice de prova do primeiro ponto. */
    base: number
  })[]
  blocos: BlocoDeAgua[]
  /** Para o índice de cada ponto de prova (`PorProva`): as provas das células vêm depois dos pontos das linhas. */
  baseDasCelulas: number
  lin0: number
  col0: number
  colunas: number
}

/** As áreas de uma água prontas para o recorte: a água e, com areia pintada, a areia. */
interface AreasDaAgua {
  grid: number
  agua: AreaGuardada
  areia: AreaGuardada | null
}

/**
 * O lago e o mar prontos para o recorte: só da forma, guardado pela curva. Água editada tem curva nova
 * (`curvaGuardada`), e o guardado de antes some com a dela. Ocupa 3 números por célula com água.
 */
const areasGuardadas = new WeakMap<readonly number[], AreasDaAgua>()

function areasDaAgua(agua: Agua, xy: readonly number[], grid: number): AreasDaAgua {
  const ja = areasGuardadas.get(xy)
  if (ja !== undefined && ja.grid === grid) return ja
  const nova = montarAreas(agua, xy, grid)
  areasGuardadas.set(xy, nova)
  return nova
}

function montarAreas(agua: Agua, xy: readonly number[], grid: number): AreasDaAgua {
  const { bancos, ilhas } = agua
  // A água do lado em que o produto vetorial é positivo (`campo.ts`): o contorno no sentido da área positiva.
  const orientado = areaComSinal(xy) >= 0 ? xy : invertido(xy)
  const doContorno = indiceDosAneis([xy], grid)
  if (bancos === undefined && ilhas === undefined) return { grid, agua: montarArea([{ xy: orientado, fechada: true }], [xy], doContorno.cruzamentos, [], grid, 0), areia: null }
  const daAreia = indiceGuardado(bancos ?? [], grid)
  const daTerra = indiceGuardado(ilhas ?? [], grid)
  const beiras = beirasDaAgua(agua, grid)
  const abertas = [...beiras.naturais, ...beiras.daAreia].map((linha): LinhaDaMargem => ({ xy: linha, fechada: false }))
  const daAgua = montarArea(abertas, [xy], doContorno.cruzamentos, [daAreia.cruzamentos, daTerra.cruzamentos], grid, 0)
  if (bancos === undefined) return { grid, agua: daAgua, areia: null }
  const linhas = bancos.map((anel): LinhaDaMargem => ({ xy: anelAdensado(anel, grid * AMOSTRA_DA_CURVA), fechada: true }))
  const depois = daAgua.baseDasCelulas + provasDasCelulas(daAgua)
  return { grid, agua: daAgua, areia: montarArea(linhas, bancos, daAreia.cruzamentos, [], grid, depois) }
}

/** Quantos índices de prova as células da área ocupam. */
function provasDasCelulas(area: AreaGuardada): number {
  let ultima = -1
  for (const { celulas } of area.blocos) for (let i = 0; i < celulas.length; i += 3) ultima = Math.max(ultima, (celulas[i + 1] - area.lin0) * area.colunas + (celulas[i] - area.col0))
  return (ultima + 1) * PROVAS.length
}

/**
 * A área com a margem `linhas`, dentro dos `aneis` (`com`: onde cada linha de altura y os cruza) e fora dos de `sem`. Um
 * ponto da linha está dentro com um número ímpar de cruzamentos à direita dele: a conta de `dentroDoContorno`, feita uma
 * vez para a linha inteira de células.
 */
function montarArea(linhas: readonly LinhaDaMargem[], aneis: readonly (readonly number[])[], com: (y: number) => number[], sem: readonly ((y: number) => number[])[], grid: number, base: number): AreaGuardada {
  const { x0, y0, x1, y1 } = caixaDosAneis(aneis) ?? { x0: 0, y0: 0, x1: -1, y1: -1 }
  const lin0 = Math.floor(y0 / grid)
  const col0 = Math.floor(x0 / grid)
  const col1 = Math.floor(x1 / grid)
  const porBloco = new Map<string, number[]>()
  for (let lin = lin0; lin <= Math.floor(y1 / grid); lin += 1) {
    // Cada prova anda pela linha dela da esquerda para a direita, contando os cruzamentos que já ficaram para trás.
    const provasDaLinha = PROVAS.map(([fx, fy]) => ({ fx, xs: com((lin + fy) * grid), passou: 0, foras: sem.map((qual) => ({ xs: qual((lin + fy) * grid), passou: 0 })) }))
    for (let col = col0; col <= col1; col += 1) {
      let provas = 0
      provasDaLinha.forEach((linha, k) => {
        const x = (col + linha.fx) * grid
        while (linha.passou < linha.xs.length && linha.xs[linha.passou] <= x) linha.passou += 1
        for (const fora of linha.foras) while (fora.passou < fora.xs.length && fora.xs[fora.passou] <= x) fora.passou += 1
        if ((linha.xs.length - linha.passou) % 2 === 1 && linha.foras.every((fora) => (fora.xs.length - fora.passou) % 2 === 0)) provas |= 1 << k
      })
      if (provas === 0) continue
      const chave = `${Math.floor((col - col0) / CELULAS_POR_BLOCO)},${Math.floor((lin - lin0) / CELULAS_POR_BLOCO)}`
      const bloco = porBloco.get(chave)
      if (bloco === undefined) porBloco.set(chave, [col, lin, provas])
      else bloco.push(col, lin, provas)
    }
  }
  const blocos = [...porBloco.values()].map((celulas): BlocoDeAgua => {
    const cantos: RegionPoint[] = []
    for (let i = 0; i < celulas.length; i += 3) cantos.push({ x: celulas[i] * grid, y: celulas[i + 1] * grid }, { x: (celulas[i] + 1) * grid, y: (celulas[i + 1] + 1) * grid })
    return { caixa: caixaDosPontos(cantos), celulas }
  })
  let proxima = base
  const guardadas = linhas.map((linha) => {
    const margem: RegionPoint[] = []
    for (let i = 0; i + 1 < linha.xy.length; i += 2) margem.push({ x: linha.xy[i], y: linha.xy[i + 1] })
    const comeca = proxima
    proxima += margem.length
    return { ...linha, trechos: caixasDosTrechos(margem), base: comeca }
  })
  return { linhas: guardadas, blocos, baseDasCelulas: proxima, lin0, col0, colunas: col1 - col0 + 1 }
}

/** Os trechos (fechado: dá a volta) em que todos os pontos são conhecidos. */
function trechosConhecidos(xy: readonly number[], fechado: boolean, conhecido: (i: number) => boolean): number[][] {
  const n = xy.length / 2
  const marca = Array.from({ length: n }, (_, i) => conhecido(i))
  if (marca.every(Boolean)) return [fechado ? [...xy.map(arred), arred(xy[0]), arred(xy[1])] : xy.map(arred)]
  // Fechado: começa logo depois de um ponto desconhecido, para o trecho que passa pelo índice 0 não partir ao meio.
  const inicio = fechado ? marca.indexOf(false) : -1
  const saida: number[][] = []
  let atual: number[] = []
  const fechar = (): void => {
    if (atual.length >= 4) saida.push(atual)
    atual = []
  }
  for (let k = 1; k <= n; k += 1) {
    const i = fechado ? (inicio + k) % n : k - 1
    if (marca[i]) atual.push(arred(xy[i * 2]), arred(xy[i * 2 + 1]))
    else fechar()
  }
  fechar()
  return saida
}

/** De um ponto da margem ao seguinte, em células, a que o trecho corta entre a de um e a do outro, vizinhas pela quina. `null` = nenhuma. */
function celulaDoCanto(x0: number, y0: number, x1: number, y1: number): number | null {
  const [col0, lin0, col1, lin1] = [Math.floor(x0), Math.floor(y0), Math.floor(x1), Math.floor(y1)]
  if (Math.abs(col1 - col0) !== 1 || Math.abs(lin1 - lin0) !== 1) return null
  // Quanto do trecho até trocar de coluna e até trocar de linha: a que vem antes diz por qual das duas ele passa.
  const naColuna = (Math.max(col0, col1) - x0) / (x1 - x0)
  const naLinha = (Math.max(lin0, lin1) - y0) / (y1 - y0)
  if (naColuna === naLinha) return null
  return naColuna < naLinha ? numeroDaCelula(col1, lin0) : numeroDaCelula(col0, lin1)
}

/** Uma de várias versões da mesma área: onde ela vale, e que linhas são as mesmas em todas. */
interface UmaDasVersoes {
  readonly vale: (p: RegionPoint) => boolean
  readonly comuns: ReadonlySet<string>
  /** Outra versão antes desta já respondeu pelas linhas comuns. */
  readonly repetida: boolean
}

const nomes = new WeakMap<readonly number[], string>()
/** Duas linhas com os mesmos números são a mesma margem, em qualquer versão do mar. */
function nomeDaLinha({ xy }: LinhaDaMargem): string {
  let nome = nomes.get(xy)
  if (nome === undefined) {
    nome = xy.join()
    nomes.set(xy, nome)
  }
  return nome
}

/** O que ele conhece de uma área. `talvez`: a recusa por caixa. O bloco e o trecho da margem longe de tudo o que ele conhece não são perguntados. */
function conhecidoDaArea(area: AreaGuardada, grid: number, livre: PorProva, talvez: (caixa: Box) => boolean, versao?: UmaDasVersoes): { celulas: ReadonlySet<number>; margens: number[][] } {
  // Índices de prova: os pontos de cada linha, uma linha depois da outra; as provas das células vêm depois deles.
  const margens = area.linhas.flatMap((linha) => {
    const { xy, fechada, trechos, base } = linha
    // A margem que não mudou vai inteira: partida onde uma versão acaba, ela contaria que algo mudou em outro lugar.
    const vale = versao === undefined || versao.comuns.has(nomeDaLinha(linha)) ? null : versao.vale
    if (vale === null && versao?.repetida === true) return []
    const perto = trechos.map(talvez)
    if (!perto.some(Boolean)) return []
    return trechosConhecidos(xy, fechada, (i) => {
      const p = { x: xy[i * 2], y: xy[i * 2 + 1] }
      return perto[Math.floor(i / PONTOS_POR_TRECHO)] && (vale === null || vale(p)) && livre(base + i, p)
    })
  })
  const celulas = new Set<number>()
  // A célula cheia de que só um canto é conhecido, na beira da vista: sem ela, ali aparecia o chão que está debaixo da água.
  const umCanto = (col: number, lin: number): boolean => CANTOS.some(([c, l]) => livre(-1 - numeroDaCelula(col + c, lin + l), { x: (col + c) * grid, y: (lin + l) * grid }))
  for (const bloco of area.blocos) {
    if (!talvez(bloco.caixa)) continue
    for (let i = 0; i < bloco.celulas.length; i += 3) {
      const col = bloco.celulas[i]
      const lin = bloco.celulas[i + 1]
      const provas = bloco.celulas[i + 2]
      if (versao !== undefined && !versao.vale({ x: (col + 0.5) * grid, y: (lin + 0.5) * grid })) continue
      const base = area.baseDasCelulas + ((lin - area.lin0) * area.colunas + (col - area.col0)) * PROVAS.length
      if (PROVAS.some(([fx, fy], k) => (provas & (1 << k)) !== 0 && livre(base + k, { x: (col + fx) * grid, y: (lin + fy) * grid })) || (provas === CHEIA && umCanto(col, lin))) celulas.add(numeroDaCelula(col, lin))
    }
  }
  // A célula da margem conhecida também entra (a água dela pode não ter pego nenhum ponto de prova), e a que a margem só corta
  // no canto, entre um ponto e o seguinte: sem ela, a página achava seco um canto que é água no mestre.
  for (const m of margens) {
    for (let i = 0; i + 1 < m.length; i += 2) {
      celulas.add(numeroDaCelula(Math.floor(m[i] / grid), Math.floor(m[i + 1] / grid)))
      const canto = i + 3 < m.length ? celulaDoCanto(m[i] / grid, m[i + 1] / grid, m[i + 2] / grid, m[i + 3] / grid) : null
      if (canto !== null) celulas.add(canto)
    }
  }
  return { celulas, margens }
}

/** As células a até `RASO_DO_FUNDO_EM_CASAS` da borda, para cada lado: até onde o raso da areia do fundo se desenha. */
function celulasEmVolta(margens: readonly (readonly number[])[], grid: number): ReadonlySet<string> {
  const saida = new Set<string>()
  const vistas = new Set<string>()
  for (const m of margens) {
    for (let i = 0; i + 1 < m.length; i += 2) {
      const [col, lin] = [Math.floor(m[i] / grid), Math.floor(m[i + 1] / grid)]
      if (vistas.has(`${col},${lin}`)) continue
      vistas.add(`${col},${lin}`)
      for (let dl = -RASO_DO_FUNDO_EM_CASAS; dl <= RASO_DO_FUNDO_EM_CASAS; dl += 1) {
        for (let dc = -RASO_DO_FUNDO_EM_CASAS; dc <= RASO_DO_FUNDO_EM_CASAS; dc += 1) saida.add(`${col + dc},${lin + dl}`)
      }
    }
  }
  return saida
}

/** Até onde um ponto se afasta da reta entre os vizinhos e ainda sai do fio: o dobro do arredondamento, em px. */
const FOLGA_DA_RETA_PX = 0.2
/** Sem os pontos do meio de cada reta. A costa do mar com terra é longa, e com eles o pacote de cada passo pesaria seis vezes mais. */
function semOMeioDasRetas(xy: readonly number[]): number[] {
  const saida = xy.slice(0, 2)
  for (let i = 2; i + 3 < xy.length; i += 2) {
    const [ax, ay] = [saida[saida.length - 2], saida[saida.length - 1]]
    const [vx, vy] = [xy[i + 2] - ax, xy[i + 3] - ay]
    const [px, py] = [xy[i] - ax, xy[i + 1] - ay]
    // Volta para trás ou sai da reta: é canto, e fica.
    if (px * vx + py * vy <= 0 || Math.abs(px * vy - py * vx) > FOLGA_DA_RETA_PX * Math.hypot(vx, vy)) saida.push(xy[i], xy[i + 1])
  }
  saida.push(...xy.slice(-2))
  return saida
}

/** As margens do mar com terra vão por lugar: na ordem dos anéis, elas contariam a ordem das ilhas. */
const noFioComTerra = ({ celulas, margens }: ReturnType<typeof conhecidoDaArea>) => ({ faixas: emFaixas(celulas), margens: margens.map(semOMeioDasRetas).sort((a, b) => a[1] - b[1] || a[0] - b[0]) })

/** Uma das versões da água que ela conhece (`lib/nevoa/aguaLembrada.ts`): a de agora, ou a de antes nas casas que mudaram sem ela ver. */
export interface VersaoDoMar {
  readonly agua: Agua
  readonly livre: PorProva
  readonly vale: (p: RegionPoint) => boolean
}

/** O lago ou o mar como ela o conhece, com um pedaço de cada versão. No fio é uma água só: nada diz onde uma acaba e outra começa. */
export function recorteDasVersoes(versoes: readonly VersaoDoMar[], grid: number, talvez: (caixa: Box) => boolean): RecorteDaAgua | null {
  const prontas = versoes.map((v) => ({ ...v, areas: areasDaAgua(v.agua, curvaGuardada(v.agua, grid), grid) }))
  const juntar = (qual: (areas: AreasDaAgua) => AreaGuardada | null): ReturnType<typeof conhecidoDaArea> => {
    const [primeira, ...resto] = prontas.map(({ areas }) => new Set(qual(areas)?.linhas.map(nomeDaLinha)))
    const comuns = new Set([...primeira].filter((nome) => resto.every((nomesDela) => nomesDela.has(nome))))
    const partes = prontas.flatMap(({ areas, livre, vale }, k) => {
      const area = qual(areas)
      return area === null ? [] : [conhecidoDaArea(area, grid, livre, talvez, { vale, comuns, repetida: k > 0 })]
    })
    return { celulas: new Set(partes.flatMap(({ celulas }) => [...celulas])), margens: partes.flatMap(({ margens }) => margens) }
  }
  const [daAgua, daAreia] = [juntar((areas) => areas.agua), juntar((areas) => areas.areia)]
  const temAreia = daAreia.celulas.size > 0
  if (daAgua.celulas.size === 0 && !temAreia) return null
  if (versoes.every(({ agua }) => agua.ilhas === undefined)) {
    const noFio = ({ celulas, margens }: ReturnType<typeof conhecidoDaArea>) => ({ celulas: emTextos(celulas), margens })
    return { celula: grid, ...noFio(daAgua), ...(temAreia ? { areia: noFio(daAreia) } : {}) }
  }
  return { celula: grid, ...noFioComTerra(daAgua), semPraia: true, ...(temAreia ? { areia: noFioComTerra(daAreia) } : {}) }
}

/** O lago ou o mar cortado ao que ele conhece, ou `null` (nada dele à vista, nem a areia). */
export function recorteDaArea(agua: Agua, grid: number, livre: PorProva, talvez: (caixa: Box) => boolean): RecorteDaAgua | null {
  const xy = curvaGuardada(agua, grid)
  if (xy.length < 6) return null
  const areas = areasDaAgua(agua, xy, grid)
  const daAgua = conhecidoDaArea(areas.agua, grid, livre, talvez)
  const daAreia = areas.areia === null ? null : conhecidoDaArea(areas.areia, grid, livre, talvez)
  const temAreia = daAreia !== null && daAreia.celulas.size > 0
  if (agua.doFundo === true) {
    // O mar do fundo não acaba: as células dele só vão perto da borda que ela conhece. O retângulo inteiro do mar de
    // mentira contaria até onde vai a areia que ela não viu.
    if (!temAreia) return null
    const perto = celulasEmVolta(daAreia.margens, grid)
    return { celula: grid, celulas: emTextos(daAgua.celulas).filter((c) => perto.has(c)), margens: daAgua.margens, areia: { celulas: emTextos(daAreia.celulas), margens: daAreia.margens } }
  }
  if (daAgua.celulas.size === 0 && !temAreia) return null
  const comTerra = agua.ilhas !== undefined
  const noFio = ({ celulas, margens }: ReturnType<typeof conhecidoDaArea>) => (comTerra ? noFioComTerra({ celulas, margens }) : { celulas: emTextos(celulas), margens })
  return { celula: grid, ...noFio(daAgua), ...(comTerra ? { semPraia: true } : {}), ...(temAreia ? { areia: noFio(daAreia) } : {}) }
}
