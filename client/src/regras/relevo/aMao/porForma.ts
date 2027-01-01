/** AS FORMAS QUE NASCEM DE UMA ÁREA: o pincel, o retângulo, o círculo, o polígono ou o traço à mão viram o pé da montanha, o alto do penhasco ou o lago. Puro. */
import type { AndarDaMao } from '../../../types/mapa/relevo'
import { caixaDasVoltas, quantasCelulas, voltasExatas, type CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { cadaCelulaDaArea, celulasDaArea, type AreaDoTraco } from '../../formaDoTraco/formaDoTraco'
import type { Ponto } from '../../cidade/contas'
import { celula, gravarMancha } from '../celulas'
import { chaoSeco, juntar, LAGO_SEM_CHAO, MENOR_LAGO, montanhaDe, nada, type AguaDoGesto, type CenaDoRelevo, type EscolhasDaMontanha, type EscolhasDoPenhasco, type FeitoNoRelevo } from '../gestos'
import { malhaDoPiso } from '../malha'
import { PENHASCO_PADRAO, RAIO_DA_MONTANHA } from '../medidas'
import { alturasDosAndares, paraDentro, recuoDoAndar } from '../montanha'
import { MENOR_FORMA } from './contorno'
import { areaCabe, contornoCabe, GRANDE_DEMAIS } from './tetos'

const PEQUENA = 'Ficou pequeno demais: puxe uma área maior.'
/** Menos que isto de chão, em células, e o andar de cima seria só uma ponta de pedra. */
const MENOR_TOPO = 40

/** Os andares que cabem nesta área: cada um recua do de baixo o que a face pede, e o chão que sobra até o meio é repartido entre eles. */
function andaresNaArea(pe: CelulasNaCaixa, alturas: readonly number[], beira: Parameters<typeof recuoDoAndar>[1]): AndarDaMao[] {
  const andares: AndarDaMao[] = []
  let atual = pe
  for (const [n, altura] of alturas.entries()) {
    if (n > 0) {
      const longe = paraDentro(atual.dentro, atual.L, atual.A)
      const recuo = recuoDoAndar(altura - alturas[n - 1], beira)
      const fundo = longe.reduce((a, b) => Math.max(a, b), 0)
      const faltam = alturas.length - n
      const folga = Math.max(0, fundo - recuo * faltam) / (faltam + 1)
      atual = { ...atual, dentro: atual.dentro.map((_, q) => (longe[q] >= recuo + folga ? 1 : 0)) }
      if (quantasCelulas(atual) < MENOR_TOPO) break
    }
    andares.push({ voltas: voltasExatas(atual), altura, daMao: true })
  }
  return andares
}

/** A área vira o pé, e os andares sobem recuando dela. */
export function porMontanhaNaArea(cena: CenaDoRelevo, area: AreaDoTraco, escolhas: Omit<EscolhasDaMontanha, 'x' | 'y' | 'raio' | 'semente'>, semente: number): FeitoNoRelevo {
  if (!areaCabe(area)) return nada(cena, GRANDE_DEMAIS)
  const pe = celulasDaArea(area)
  const contorno = voltasExatas(pe)
  const caixa = caixaDasVoltas(contorno)
  if (caixa === null || quantasCelulas(pe) < MENOR_TOPO) return nada(cena, PEQUENA)
  if (!contornoCabe(contorno)) return nada(cena, GRANDE_DEMAIS)
  const [x0, y0, x1, y1] = caixa
  const pedida = montanhaDe({ ...escolhas, x: (x0 + x1) / 2, y: (y0 + y1) / 2, raio: Math.min(RAIO_DA_MONTANHA[1], Math.max(x1 - x0, y1 - y0) / 2), semente })
  const alturas = alturasDosAndares(pedida)
  const andaresDaMao = andaresNaArea(pe, alturas, pedida.beira)
  const forma = { ...pedida, andares: andaresDaMao.length, altura: andaresDaMao[andaresDaMao.length - 1].altura, andaresDaMao }
  const recado = andaresDaMao.length === alturas.length ? null : `Só ${andaresDaMao.length === 1 ? 'coube 1 andar' : `couberam ${andaresDaMao.length} andares`} dos ${alturas.length}: faça a área maior.`
  return { ...juntar(cena, forma), avisos: recado === null ? [] : [recado] }
}

/** De onde o penhasco sobe: o chão mais comum logo fora da área. A conta dele lê o chão no lado de baixo de uma linha, e é essa linha que sai daqui. */
function linhaDaBase({ piso, medida }: CenaDoRelevo, { i0, j0, L, A, dentro }: CelulasNaCaixa): [Ponto, Ponto] {
  const M = malhaDoPiso(piso, medida)
  const vezes = new Map<number, { n: number; onde: Ponto }>()
  const daArea = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1
  for (let j = -1; j <= A; j += 1) {
    for (let i = -1; i <= L; i += 1) {
      const [mi, mj] = [i + i0, j + j0]
      if (daArea(i, j) || mi < 0 || mj < 0 || mi >= M.L || mj >= M.A || !(daArea(i - 1, j) || daArea(i + 1, j) || daArea(i, j - 1) || daArea(i, j + 1))) continue
      const h = M.H[mj * M.L + mi]
      const conta = vezes.get(h) ?? { n: 0, onde: [(mi + 0.5) / 2, (mj + 0.5) / 2] }
      conta.n += 1
      vezes.set(h, conta)
    }
  }
  const [x, y] = [...vezes.values()].reduce<{ readonly n: number; readonly onde: Ponto }>((a, b) => (b.n > a.n ? b : a), { n: 0, onde: [i0 / 2, j0 / 2] }).onde
  return [[x - 1, y - 1], [x, y - 1]]
}

/** A área inteira fica alta, a pique em toda a volta. */
export function porPenhascoNaArea(cena: CenaDoRelevo, area: AreaDoTraco, escolhas: Omit<EscolhasDoPenhasco, 'lado' | 'area'>): FeitoNoRelevo {
  if (!areaCabe(area)) return nada(cena, GRANDE_DEMAIS)
  const celulas = celulasDaArea(area)
  if (quantasCelulas(celulas) < MENOR_FORMA) return nada(cena, PEQUENA)
  const contorno = voltasExatas(celulas)
  if (!contornoCabe(contorno)) return nada(cena, GRANDE_DEMAIS)
  return juntar(cena, { tipo: 'penhasco', ...PENHASCO_PADRAO, ...escolhas, linha: linhaDaBase(cena, celulas), lado: 1, area: contorno })
}

/** A água fica no andar mais comum da área: não sobe parede nem cai na beira. */
export function porLagoNaArea(cena: CenaDoRelevo, area: AreaDoTraco, agua: AguaDoGesto): FeitoNoRelevo {
  if (!areaCabe(area)) return nada(cena, GRANDE_DEMAIS)
  const M = malhaDoPiso(cena.piso, cena.medida)
  const porAltura = new Map<number, number[]>()
  cadaCelulaDaArea(cena.medida, area, (q) => {
    if (!chaoSeco(M, q)) return
    const nela = porAltura.get(M.H[q])
    if (nela === undefined) porAltura.set(M.H[q], [q])
    else nela.push(q)
  })
  const dele = [...porAltura.values()].reduce<number[]>((a, b) => (b.length > a.length ? b : a), [])
  const celulas = dele.length < MENOR_LAGO ? null : gravarMancha(dele.map((q) => celula(q % M.L, Math.floor(q / M.L))))
  return celulas === null ? nada(cena, LAGO_SEM_CHAO) : { ...juntar(cena, { tipo: 'lago', agua: agua.id, celulas }), aguas: [agua] }
}
