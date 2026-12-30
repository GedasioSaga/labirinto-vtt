/**
 * A PLANTA DA CIDADE GRANDE EM LINHAS (P35): em grade, ou torta, com as linhas inclinadas para um lado e para o outro. Tem o mesmo
 * tamanho, a mesma beira e os mesmos muros da redonda; o bairro é o quarteirão entre quatro linhas, cortado pela beira. Pura.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { comprimento, dentroDoContorno, mistura, sorte, type Ponto } from '../contas'
import { MURO_DA_CIDADE_GRANDE, VOLTA, VOLTA_DA_MURALHA, ateABorda, beiraDaCidade, corDoBairro, escolhasDoBairro, lugaresDosLargos, noTerreno, planoDaCidade, type BairroDaPlanta, type PlantaDaCidade, type RuaDaPlanta, type Terreno } from './plano'

/** Uma linha que atravessa a cidade: `x = em + desvio * (y - meio) / raio` na em pé, e o contrário na deitada. */
interface Linha {
  readonly em: number
  readonly desvio: number
}

/** Do vão entre duas linhas, quanto a torta se inclina e quanto a reta foge do lugar. */
const INCLINA = 0.2
const TREME = 0.06
/** Dos quarteirões do quadrado, a parte que cai dentro da beira arredondada. */
const PARTE_CHEIA = 0.88
/** O pedaço de quarteirão menor que isto, na beira, não vira bairro. */
const MENOR_PEDACO = 0.12
const PONTOS_DA_BEIRA = 96
const ALEM_DA_BEIRA = 1.15
/** Onde se procura lugar para a muralha de dentro, em parte do raio. */
const MURO_DE_DENTRO = 0.5

const area = (p: readonly Ponto[]): number => Math.abs(p.reduce((soma, [x, y], i) => soma + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2

/** A parte do contorno que cai dentro do quarteirão, lado por lado dele (Sutherland-Hodgman). */
function cortar(contorno: readonly Ponto[], quarteirao: readonly Ponto[]): Ponto[] {
  let resto = [...contorno]
  for (const [i, a] of quarteirao.entries()) {
    const b = quarteirao[(i + 1) % quarteirao.length]
    const lado = ([x, y]: Ponto): number => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])
    resto = resto.flatMap((p, k) => {
      const antes = resto[(k + resto.length - 1) % resto.length]
      const [da, dp] = [lado(antes), lado(p)]
      const corte: Ponto[] = da >= 0 !== dp >= 0 ? [[mistura(antes[0], p[0], da / (da - dp)), mistura(antes[1], p[1], da / (da - dp))]] : []
      return dp >= 0 ? [...corte, p] : corte
    })
  }
  return resto
}

export function plantaEmLinhas(casas: number, escolhas: EscolhasDaCidade, semente: number, torta: boolean, terreno: Terreno): PlantaDaCidade {
  const plano = planoDaCidade(casas, escolhas)
  const { raio } = plano
  const [largura, altura] = terreno
  const [mx, my] = [largura / 2, altura / 2]
  const q = (k: number): number => sorte(semente, 12, k) - 0.5
  const em = beiraDaCidade(semente, plano, [mx, my])
  const volta = (f: number, n: number): Ponto[] => Array.from({ length: n }, (_, k) => em((k / n) * VOLTA, f))

  const quantas = Math.max(2, Math.round(Math.sqrt(plano.setores.reduce((a, b) => a + b, 0) / PARTE_CHEIA)))
  const vao = (raio * 2.1) / quantas
  const linhas = (dono: number, meio: number): Linha[] => Array.from({ length: quantas + 1 }, (_, k) => ({
    // As duas de fora passam da beira, onde ela mais avança: lá não há rua, só o fim dos bairros.
    em: k === 0 ? meio - raio * ALEM_DA_BEIRA : k === quantas ? meio + raio * ALEM_DA_BEIRA : meio + (k - quantas / 2) * vao + q(dono + k) * vao * TREME * 2,
    desvio: torta ? (k % 2 === 0 ? 1 : -1) * vao * INCLINA : q(dono + 30 + k) * vao * TREME,
  }))
  const emPe = linhas(100, mx)
  const deitadas = linhas(200, my)
  const cruzam = (v: Linha, h: Linha): Ponto => {
    const [a, b] = [v.desvio / raio, h.desvio / raio]
    const dx = (v.em - mx + a * (h.em - my)) / (1 - a * b)
    return [mx + dx, h.em + b * dx]
  }
  const entreDuas = (a: Linha, b: Linha): Linha => ({ em: (a.em + b.em) / 2, desvio: (a.desvio + b.desvio) / 2 })

  /** O pedaço da linha dentro da parte `f` da cidade; a que sai continua até a borda do mapa. */
  const traco = (linha: Linha, deitada: boolean, f: number, sai: boolean): Ponto[] => {
    const contorno = volta(f, PONTOS_DA_BEIRA)
    const ponto = (t: number): Ponto => (deitada ? [mx + t, linha.em + (linha.desvio * t) / raio] : [linha.em + (linha.desvio * t) / raio, my + t])
    const naCidade = (p: Ponto): boolean => dentroDoContorno(contorno, ...p) && noTerreno(p, terreno)
    let [de, ate] = [0, 0]
    while (naCidade(ponto(de - 1))) de -= 1
    while (naCidade(ponto(ate + 1))) ate += 1
    if (ate - de < vao) return []
    const dentro = [ponto(de), ponto(0), ponto(ate)]
    if (!sai) return dentro
    const fora = (p: Ponto, sinal: 1 | -1): Ponto => ateABorda(p, deitada ? [sinal, (sinal * linha.desvio) / raio] : [(sinal * linha.desvio) / raio, sinal], terreno)
    return [fora(dentro[0], -1), ...dentro, fora(dentro[2], 1)]
  }

  // Cada linha grande sai pelos dois lados da cidade: são duas ruas grandes.
  const grandes = Math.max(1, Math.round(plano.avenidas / 2))
  const ehGrande = (quantasAqui: number, k: number): boolean => quantasAqui > 0 && Array.from({ length: quantasAqui }, (_, i) => Math.round(((i + 1) * quantas) / (quantasAqui + 1))).includes(k)
  const ruas: RuaDaPlanta[] = []
  let ruasGrandes = 0
  const porRuas = (daVez: readonly Linha[], deitada: boolean, quantasGrandes: number): void => {
    for (let k = 1; k < quantas; k += 1) {
      const grande = ehGrande(quantasGrandes, k)
      if (grande) ruasGrandes += 2
      ruas.push({ traco: traco(daVez[k], deitada, grande ? 1.06 : 0.95, grande), largura: grande ? 4 : 3.5, chao: 'paralelepipedo' })
    }
    for (let k = 0; k < quantas; k += 1) ruas.push({ traco: traco(entreDuas(daVez[k], daVez[k + 1]), deitada, 0.95, false), largura: 2.5, chao: 'cascalho' })
  }
  porRuas(emPe, false, Math.ceil(grandes / 2))
  porRuas(deitadas, true, Math.floor(grandes / 2))

  const beira = volta(1, PONTOS_DA_BEIRA)
  const quarteiroes = Array.from({ length: quantas * quantas }, (_, i) => {
    const [c, l] = [i % quantas, Math.floor(i / quantas)]
    const cantos = [cruzam(emPe[c], deitadas[l]), cruzam(emPe[c + 1], deitadas[l]), cruzam(emPe[c + 1], deitadas[l + 1]), cruzam(emPe[c], deitadas[l + 1])]
    return { contorno: cortar(beira, cantos), centro: cruzam(entreDuas(emPe[c], emPe[c + 1]), entreDuas(deitadas[l], deitadas[l + 1])), cheio: area(cantos) }
  }).filter(({ contorno, cheio }) => contorno.length > 2 && area(contorno) > cheio * MENOR_PEDACO)
  // Do meio para fora, como na redonda: a praça grande nasce primeiro.
  const doMeio = ([x, y]: Ponto): number => comprimento(x - mx, y - my)
  quarteiroes.sort((a, b) => doMeio(a.centro) - doMeio(b.centro))
  const largos = lugaresDosLargos(semente, plano, em)
  const bairros = quarteiroes.map(({ contorno }, k): BairroDaPlanta => ({
    contorno, semente: semente + k, paleta: corDoBairro(escolhas, k),
    escolhas: escolhasDoBairro(escolhas, { aperto: escolhas.juntas, tamanho: k > 0 ? 0.1 : 0.5, praca: escolhas.praca && (k === 0 || largos.some(([x, y]) => dentroDoContorno(contorno, x, y))) }),
  }))

  const quinas = Math.round(26 * plano.pontos)
  // Há uma rua a cada meio vão: a de dentro passa entre duas delas.
  const deDentro = ((Math.round((MURO_DE_DENTRO * raio * 2) / vao - 0.5) + 0.5) * vao) / 2 / raio
  const muros = [VOLTA_DA_MURALHA, deDentro].slice(0, escolhas.muralhas).map((f) => volta(f, f < 1 ? Math.round(quinas * 0.7) : quinas))
  return { largura, altura, ruasGrandes, ruas: ruas.filter((r) => r.traco.length > 1), bairros, muralhas: muros.map((p) => ({ traco: [...p, p[0]], medidas: MURO_DA_CIDADE_GRANDE })) }
}
