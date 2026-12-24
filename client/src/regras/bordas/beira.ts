/**
 * A BEIRA VIVA (22/12/2026, item 6): capim, pedra e folha que nascem sozinhos na beira da trilha e da água.
 *
 * Como nasce: o mundo é dividido em células miúdas, e cada uma sorteia um lugar e uma vez na fila, só pela posição dela e
 * pela semente. Um ruído largo diz onde há TRECHO vivo, e outro, por família, o que nasce nele: a grande no meio, as miúdas
 * em volta; fora do trecho, nada. A sorteada anda até perto da beira, para o mato acompanhar a trilha. A força do mestre
 * alarga os trechos e os enche. Quem fica perto demais de outra com a vez na frente sai. Nada depende da ordem do mapa:
 * mexer numa ponta não troca o mato da outra.
 *
 * Cada água e cada trilha pode ter a sua receita (24/12/2026): as candidatas de cada receita só ficam na beira que a pede, e
 * todas disputam o espaço juntas, para a de uma não nascer em cima da de outra.
 *
 * A peça só fica se o disco dela inteiro está fora da trilha e da água. Pura.
 */
import { valueNoise } from '../../lib/floorSdf'
import { hashDaCelula, RAIO_DA_MENOR_PEDRA } from '../../lib/terrenoDoChao'
import type { RegionPoint } from '../../types/map'
import type { BeiraViva, MatoDaBeira } from '../../types/mapa/bordas'
import { CASAS_DO_BLOCO, escalaGuardada, ESCALA_DA_PECA, PASSO_DO_GIRO, PASSOS_DO_GIRO, PECAS_POR_BLOCO, posicaoGuardada } from './bloco'
import { PESO_NA_AGUA, PLANTIO, raioDaPeca, type FamiliaDaBeira, type OpcaoDePeca } from './tabelas'
import type { Medida } from './formas'
import type { PecaDaBorda } from './tipos'
import type { QualBeira, Vizinhanca } from './vizinhanca'

/** Em casas. */
export const NUMEROS_DA_BEIRA = {
  /** Lado da célula: uma candidata em cada. */
  celula: 0.32,
  /** Até onde da beira a peça ainda nasce (medido da borda dela). */
  alcance: 0.85,
  /** A faixa colada na beira, onde a chance é cheia. */
  colada: 0.16,
  /** Quanto do caminho até a beira a peça anda depois de sorteada: é isso que faz o mato acompanhar a trilha. */
  puxao: [0.6, 1],
  /** Sobra entre a peça e a trilha. */
  folgaDaTrilha: 0.04,
  /** O barro e o tufo pintados da margem passam do contorno do rio e do lago. */
  folgaDaAgua: 0.16,
  /** A onda do mar sobe na areia. */
  folgaDoMar: 0.45,
  /** A praia que o mar pinta para fora dele: ali o chão é areia, e o mato começa depois. */
  praia: 0.95,
  folgaSemBeira: 0.45,
  folgaDaBarreira: 0.1,
  folgaDaParede: 0.12,
  /** Tamanho do trecho vivo, o da mancha de cada família dentro dele, e o da mancha de uma espécie só. */
  trecho: 3.4,
  familia: 2.4,
  especie: 4.5,
} as const

/** Quanto do raio de cada uma conta na distância entre vizinhas: o mato se mistura (mais, com mais força), a pedra não monta na outra. */
const APERTO = { mato: { semForca: 0.5, comForca: 0.2 }, pedra: 0.85 } as const
/**
 * Do ruído (-1 a 1, quase sempre entre -0,6 e 0,6) até quão cheio está ali: onde começa, sem e com a força toda, e em quanto
 * enche. O trecho vale para tudo: sem ele, uma família tapava o vão da outra, e a beira virava uma faixa contínua.
 */
const TRECHO = { semForca: 0.36, comForca: -0.5, subida: 0.14 } as const
const FAMILIA = { semForca: 0.05, comForca: -0.6, subida: 0.2 } as const
/** A chance de uma célula do miolo do trecho, com a força no mínimo e no máximo. */
const CHANCE = { minima: 0.7, maxima: 1.5 } as const
/** A peça grande só nasce onde o trecho está cheio. */
const MIOLO = 0.7
/**
 * De quanto em quanto a peça é conferida contra a trilha e a água, em casas: tão junto que a menor pedra solta da trilha,
 * com a folga, não cabe entre quatro pontos vizinhos. A peça grande ganha mais pontos, e a pequena não paga por eles.
 */
const PASSO_DA_CONFERENCIA = (RAIO_DA_MENOR_PEDRA + NUMEROS_DA_BEIRA.folgaDaTrilha) * Math.SQRT2
/** Onde o chão debaixo dela é conferido, que é mancha larga (parte do raio, quantos pontos). */
const ANEIS_DO_CHAO = [[0, 1], [1, 8], [0.5, 4]] as const
/** Do puxão inteiro para o menor: fica no primeiro lugar em que a peça cabe. */
const PASSOS_DO_PUXAO = [1, 0.7, 0.4, 0] as const
const SEMENTES = { x: 21, y: 22, vez: 23, familia: 24, especie: 25, escala: 26, giro: 27, desenho: 28, capim: 31, pedras: 32, folhas: 33, mancha: 34, puxao: 35, trecho: 36 } as const
/** Nenhuma família passa disto (`PlantioDoChao.quanto` vezes `PESO_NA_AGUA`). */
const PESO_MAXIMO = Math.max(...Object.values(PESO_NA_AGUA))
const FAMILIAS: readonly FamiliaDaBeira[] = ['capim', 'pedras', 'folhas']

/** O que muda o plantio, já lido do mapa. */
export interface ReceitaDaBeira {
  readonly semente: number
  /** 0 a 1. */
  readonly forca: number
  readonly familias: readonly FamiliaDaBeira[]
}

export function receitaDaBeira(beira: BeiraViva | undefined, forca: number, semente: number): ReceitaDaBeira | null {
  const familias = FAMILIAS.filter((f) => beira?.[f] !== false)
  return forca <= 0 || familias.length === 0 ? null : { semente, forca, familias }
}

/** A peça com o ponto da beira que a chamou: quem não recebe a beira não pode receber a peça. */
export interface PecaPlantada {
  readonly peca: PecaDaBorda
  readonly beira: RegionPoint
}

interface Candidata extends PecaDaBorda {
  readonly beira: RegionPoint
  /** O bloco em que ela acabou, depois de puxada. */
  readonly coluna: number
  readonly linha: number
  readonly raio: number
  readonly vez: number
  readonly pedra: boolean
  /** A força da receita dela. */
  readonly forca: number
}

/** A folga em volta do bloco que a conta olha, em casas: o alcance da peça mais longe da beira, com o disco dela. */
export const ALCANCE_DO_BLOCO = 3

/** A mais longe que o CENTRO de uma peça pode estar da beira, em casas (a praia mais o alcance mais meia peça). */
const CENTRO_MAIS_LONGE = NUMEROS_DA_BEIRA.praia + NUMEROS_DA_BEIRA.alcance + 0.9

function roleta<T extends { readonly peso: number }>(opcoes: readonly T[], sorte: number): T | undefined {
  let resta = sorte * opcoes.reduce((soma, o) => soma + o.peso, 0)
  for (const opcao of opcoes) {
    resta -= opcao.peso
    if (resta < 0) return opcao
  }
  return opcoes.at(-1)
}

const parteDeUm = (v: number): number => v - Math.floor(v)
const entre0e1 = (v: number): number => Math.min(1, Math.max(0, v))

export interface LugarDoBloco {
  readonly coluna: number
  readonly linha: number
  readonly grid: number
  /** O mapa, em px: fora dele nada nasce. */
  readonly largura: number
  readonly altura: number
}

/** A receita da escolha de uma beira (`undefined` = a da cena); `null` = ali nada nasce. Escolhas iguais dão a MESMA receita. */
export type ReceitaDaEscolha = (escolha: MatoDaBeira | undefined) => ReceitaDaBeira | null

/** As peças da beira que moram no bloco. */
export function plantarBeira(lugar: LugarDoBloco, receitaDe: ReceitaDaEscolha, perto: Vizinhanca): PecaPlantada[] {
  if (!perto.temBeira) return []
  const { coluna, linha } = lugar
  const n = NUMEROS_DA_BEIRA
  const porBloco = Math.round(CASAS_DO_BLOCO / n.celula)
  const deX = coluna * porBloco
  const deY = linha * porBloco
  // As vizinhas de fora entram na disputa por espaço (e só nela): o bloco do lado faz a mesma conta e chega ao mesmo fim.
  const volta = Math.ceil(1.2 / n.celula)
  const candidatas: Candidata[] = []
  const daqui: boolean[] = []
  const receitas = new Set([...perto.escolhas].map(receitaDe))
  for (const receita of receitas) {
    if (receita === null) continue
    // Uma receita só no bloco: ninguém precisa perguntar de quem é a beira.
    const daReceita = receitas.size === 1 ? null : (qual: QualBeira, x: number, y: number): boolean => receitaDe(perto.escolhaDaBeira(qual, x, y)) === receita
    for (let iy = deY - volta; iy < deY + porBloco + volta; iy += 1) {
      for (let ix = deX - volta; ix < deX + porBloco + volta; ix += 1) {
        const nova = candidata(ix, iy, lugar, receita, perto, daReceita)
        if (nova === null) continue
        candidatas.push(nova)
        daqui.push(nova.coluna === coluna && nova.linha === linha)
      }
    }
  }
  const ficam = candidatas.filter((a, i) => daqui[i] && !candidatas.some((b) => b !== a && b.vez > a.vez && juntas(a, b)))
  return ficam
    .sort((a, b) => b.vez - a.vez)
    .slice(0, PECAS_POR_BLOCO)
    .sort((a, b) => a.y - b.y)
    .map(({ tipo, x, y, giro, escala, variante, beira }) => ({ peca: { tipo, x, y, giro, escala, variante }, beira }))
}

function juntas(a: Candidata, b: Candidata): boolean {
  // De receitas diferentes, a mais fraca manda: ela pede mais espaço entre uma e outra.
  const forca = Math.min(a.forca, b.forca)
  const aperto = a.pedra || b.pedra ? APERTO.pedra : APERTO.mato.semForca + (APERTO.mato.comForca - APERTO.mato.semForca) * forca
  return Math.hypot(a.x - b.x, a.y - b.y) < (a.raio + b.raio) * aperto
}

const noMapa = (x: number, y: number, { largura, altura }: LugarDoBloco): boolean => x >= 0 && y >= 0 && x <= largura && y <= altura

function candidata(ix: number, iy: number, lugar: LugarDoBloco, { semente, forca, familias }: ReceitaDaBeira, perto: Vizinhanca, daReceita: ((qual: QualBeira, x: number, y: number) => boolean) | null): Candidata | null {
  const { grid } = lugar
  const n = NUMEROS_DA_BEIRA
  const sorte = (qual: number): number => hashDaCelula(ix, iy, semente + qual * 7919)
  const x = (ix + sorte(SEMENTES.x)) * n.celula * grid
  const y = (iy + sorte(SEMENTES.y)) * n.celula * grid
  if (!noMapa(x, y, lugar)) return null

  // O trecho e a mancha de cada família: ruídos largos do mundo, com o corte que a força desce. É a conta barata, e a maioria
  // das células para aqui, antes de medir trilha e água.
  const empurrao = semente % 100_000
  const cheioEm = (tamanho: number, qual: number, regua: { readonly semForca: number; readonly comForca: number; readonly subida: number }): number => {
    const corte = regua.semForca + (regua.comForca - regua.semForca) * forca
    return entre0e1((valueNoise(x / (tamanho * grid) + empurrao * 0.37, y / (tamanho * grid) - empurrao * 0.61, qual) - corte) / regua.subida)
  }
  const vezDeNascer = sorte(SEMENTES.vez) / (CHANCE.minima + (CHANCE.maxima - CHANCE.minima) * forca)
  const vivo = cheioEm(n.trecho, SEMENTES.trecho, TRECHO)
  if (vezDeNascer > vivo * PESO_MAXIMO) return null
  const cheios = familias.map((familia) => Math.min(vivo, cheioEm(n.familia, SEMENTES[familia], FAMILIA)))
  if (!cheios.some((cheio) => cheio > 0 && vezDeNascer <= cheio * PESO_MAXIMO)) return null

  const trilha = perto.trilha(x, y) - n.folgaDaTrilha * grid
  const agua = perto.agua(x, y) - n.folgaDaAgua * grid
  const contornoDoMar = perto.mar(x, y)
  const mar = contornoDoMar - n.folgaDoMar * grid
  const beira = Math.min(trilha, agua, mar)
  if (!(beira > 0) || beira > CENTRO_MAIS_LONGE * grid) return null
  const qual: QualBeira = trilha === beira ? 'trilha' : mar === beira ? 'mar' : 'agua'
  if (daReceita !== null && !daReceita(qual, x, y)) return null

  const naPraia = contornoDoMar < n.praia * grid
  const chao = naPraia ? 'areia' : perto.chao(x, y)
  if (chao === null) return null
  const naAgua = Math.min(agua, mar) < trilha
  if (!naAgua && perto.emSala(x, y)) return null

  const plantio = PLANTIO[chao]
  const trechos = familias.map((familia, i) => ({ familia, cheio: cheios[i], peso: cheios[i] * plantio.quanto[familia] * (naAgua ? PESO_NA_AGUA[familia] : 1) }))
  const daVez = roleta(trechos, sorte(SEMENTES.familia))
  if (daVez === undefined || daVez.peso <= 0) return null

  // A mesma espécie anda junta: quem escolhe é uma mancha larga, com um pouco de sorte em cima.
  const mancha = valueNoise(x / (n.especie * grid) + 40, y / (n.especie * grid) + semente % 977, SEMENTES.mancha)
  const opcoes = plantio[daVez.familia].filter((o) => o.miolo !== true || daVez.cheio > MIOLO)
  const opcao: OpcaoDePeca | undefined = roleta(opcoes, parteDeUm(mancha * 2.2 + 3 + sorte(SEMENTES.especie) * 0.45))
  if (opcao === undefined) return null

  const [menor, maior] = opcao.escala
  const escala = escalaGuardada(Math.min(ESCALA_DA_PECA.maxima, menor + (maior - menor) * (0.35 * sorte(SEMENTES.escala) + 0.65 * daVez.cheio)))
  const raio = raioDaPeca(opcao.tipo, opcao.variante) * escala * grid
  const sobra = beira - raio
  // Na praia do mar, a areia inteira é beira; no resto, a chance cai para longe dela.
  const daPraia = naAgua && mar < agua
  const longe = entre0e1((sobra / grid - n.colada - (daPraia ? n.praia - n.folgaDoMar : 0)) / n.alcance)
  if (raio <= 0 || sobra < 0 || longe >= 1) return null
  if (vezDeNascer > Math.min(1, daVez.peso) * (1 - longe)) return null

  const medida = perto[qual]
  const rumo = rumoDaBeira(medida, x, y, grid)
  if (rumo === null) return null
  const anda = daPraia ? 0 : Math.max(0, sobra - n.colada * grid * sorte(SEMENTES.x)) * (n.puxao[0] + (n.puxao[1] - n.puxao[0]) * sorte(SEMENTES.puxao))
  // A faixa inteira, do centro da peça até o contorno: a folga, o raio dela e até onde a chance chega.
  const folgaDela = qual === 'trilha' ? n.folgaDaTrilha : qual === 'mar' ? n.folgaDoMar : n.folgaDaAgua
  const faixa = raio + (folgaDela + n.colada + n.alcance + (daPraia ? n.praia - n.folgaDoMar : 0)) * grid
  const daPeca = { raio, naPraia, medida, rumo, faixa, grid }
  // A onda da trilha avança entre um ponto e outro, e a beira pode estar fora do mapa: se ali não cabe, a peça para antes.
  const passos: readonly number[] = anda > 0 ? PASSOS_DO_PUXAO : [0]
  let onde: LugarGuardado | null = null
  let ate: number | null = null
  for (const parte of passos) {
    onde = lugarGuardado(x + rumo.x * anda * parte, y + rumo.y * anda * parte, grid)
    ate = noMapa(onde.x, onde.y, lugar) ? cabe(onde.x, onde.y, daPeca, perto) : null
    if (ate !== null) break
  }
  if (onde === null || ate === null) return null
  const giro = Math.floor(sorte(SEMENTES.giro) * PASSOS_DO_GIRO) * PASSO_DO_GIRO
  // A grande tem a vez: a miúda é que sai de perto dela.
  const daBeira = { x: onde.x + rumo.x * ate, y: onde.y + rumo.y * ate }
  // No meio de duas beiras, o puxão pode levá-la à outra: quem vale é a dona da beira em que ela parou.
  if (daReceita !== null && !daReceita(qual, daBeira.x, daBeira.y)) return null
  return { tipo: opcao.tipo, variante: opcao.variante, ...onde, beira: daBeira, giro, escala, raio, vez: raio / grid + sorte(SEMENTES.desenho) * 0.35, pedra: daVez.familia === 'pedras', forca }
}

interface LugarGuardado {
  readonly x: number
  readonly y: number
  readonly coluna: number
  readonly linha: number
}

/** O lugar que o bloco guarda, e não o da conta: é nele que a peça é desenhada. */
function lugarGuardado(x: number, y: number, grid: number): LugarGuardado {
  const lado = CASAS_DO_BLOCO * grid
  const coluna = Math.floor(x / lado)
  const linha = Math.floor(y / lado)
  return { x: posicaoGuardada(x, coluna, grid), y: posicaoGuardada(y, linha, grid), coluna, linha }
}

interface PecaQueQuerNascer {
  readonly raio: number
  readonly naPraia: boolean
  /** A beira que a chamou, e para que lado ela fica. */
  readonly medida: Medida
  readonly rumo: { readonly x: number; readonly y: number }
  /** Até onde a beira pode estar, em px do centro. */
  readonly faixa: number
  readonly grid: number
}

/** A beira macia do pincel e a onda da trilha: a esta distância, em casas, já é ela. */
const CHEGOU_NA_BEIRA = 0.03
const PASSOS_ATE_A_BEIRA = 12

/**
 * Anda até a beira que chamou a peça e devolve quantos px andou; `null` = não há beira nenhuma ali. A medida pode dizer
 * menos que a distância (a trilha que a borracha apagou, o buraco no Chão, a forma que só mede de perto), e o mato nascia
 * em volta do que não está mais lá.
 */
function ateABeira(x: number, y: number, { medida, rumo, faixa, grid }: PecaQueQuerNascer): number | null {
  let andou = 0
  for (let i = 0; i < PASSOS_ATE_A_BEIRA && andou <= faixa; i += 1) {
    const falta = medida(x + rumo.x * andou, y + rumo.y * andou)
    if (falta < CHEGOU_NA_BEIRA * grid) return andou
    andou += falta
  }
  return null
}

/** Quantos px a peça posta ali fica da beira que a chamou; `null` = ali ela não cabe. */
function cabe(x: number, y: number, peca: PecaQueQuerNascer, perto: Vizinhanca): number | null {
  const { raio, naPraia, rumo, grid } = peca
  const n = NUMEROS_DA_BEIRA
  if (perto.semBeira(x, y) < raio + n.folgaSemBeira * grid || perto.barreira(x, y) < raio + n.folgaDaBarreira * grid) return null
  if (perto.parede(x, y) < raio + n.folgaDaParede * grid) return null
  const beira = ateABeira(x, y, peca)
  if (beira === null || !pecaLivre(x, y, raio, naPraia, grid, perto)) return null
  // O mato de fora não nasce por causa do rio de dentro. Um pouco além da beira: a parede em cima dela também separa.
  const ate = beira + grid * 0.5
  return perto.parede(x, y) >= ate || !perto.paredeEntre(x, y, x + rumo.x * ate, y + rumo.y * ate) ? beira : null
}

/**
 * A peça inteira, ponto a ponto: fora da trilha e da água, e sobre chão de plantar. Só a distância do centro não basta: a
 * beira ondulada avança entre um ponto e outro, e a pedrinha solta da trilha cabe debaixo da peça sem tocar o contorno.
 */
function pecaLivre(x: number, y: number, raio: number, naPraia: boolean, grid: number, perto: Vizinhanca): boolean {
  const folga = NUMEROS_DA_BEIRA.folgaDaTrilha * grid
  if (perto.naPedraSolta(x, y, raio + folga)) return false
  const passo = PASSO_DA_CONFERENCIA * grid
  const aneis = Math.ceil(raio / passo)
  // Do contorno para o meio: é pela borda que a peça costuma tocar, e a recusa sai cedo.
  for (let anel = aneis; anel >= 0; anel -= 1) {
    const r = (raio * anel) / aneis
    const pontos = Math.max(1, Math.ceil((2 * Math.PI * r) / passo))
    for (let i = 0; i < pontos; i += 1) {
      const a = (i / pontos) * Math.PI * 2
      const px = x + Math.cos(a) * r
      const py = y + Math.sin(a) * r
      if (perto.trilha(px, py) < folga || perto.agua(px, py) < folga || perto.mar(px, py) < folga) return false
    }
  }
  if (naPraia) return true
  return ANEIS_DO_CHAO.every(([parte, pontos]) => {
    for (let i = 0; i < pontos; i += 1) {
      const a = (i / pontos) * Math.PI * 2
      if (perto.chao(x + Math.cos(a) * raio * parte, y + Math.sin(a) * raio * parte) === null) return false
    }
    return true
  })
}

/** Para que lado a beira fica mais perto (comprimento 1); `null` = bem no meio de duas. */
function rumoDaBeira(medida: Medida, x: number, y: number, grid: number): { readonly x: number; readonly y: number } | null {
  // Mais largo que a onda da trilha: o rumo é o da beira, e não o de uma pedrinha dela.
  const passo = grid * 0.3
  const dx = medida(x - passo, y) - medida(x + passo, y)
  const dy = medida(x, y - passo) - medida(x, y + passo)
  const l = Math.hypot(dx, dy)
  return l > 0 ? { x: dx / l, y: dy / l } : null
}
