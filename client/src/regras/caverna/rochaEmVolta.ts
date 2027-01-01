/**
 * A ROCHA EM VOLTA DO QUE SE CAVOU: no mapa todo, ou só até uma largura. Troca de uma para a outra, nos dois sentidos, e muda a largura
 * depois. O que está aberto nunca muda, e a rocha que o mestre pôs à mão longe do que cavou fica onde está. Pura.
 */
import type { BlocoDaCaverna } from '../../types/mapa/caverna'
import type { Caixa } from '../cidade/contas'
import { ROCHA_EM_VOLTA, nada, naoEscreve, pisoNasClareiras, refazer, vivo, type CenaDaCaverna, type GestoFeito } from './gestos'
import { CELULAS, LADO_DO_BLOCO, ROCHA, SEM, blocoLiso, cadaCelula, chaveDoBloco, ehAberta, gravarBloco, lerBloco, lerBlocos, lugarDoBloco, type MedidaDaMalha } from './malha'
import { alargar } from './ruido'

/** A distância anda de célula em célula: 5 de lado, 7 na diagonal, 11 no passo do cavalo. Erra menos de 2%. */
const [DE_LADO, NA_DIAGONAL, DO_CAVALO] = [5, 7, 11]
const LONGE = 60_000

/** A caixa do que está aberto, em quadrados; `null` = nada cavado. */
function caixaDoAberto({ L, A, celulas }: CenaDaCaverna): Caixa | null {
  let [i0, j0, i1, j1] = [Infinity, Infinity, -1, -1]
  for (let j = 0; j < A; j += 1) {
    for (let q = j * L, fim = q + L; q < fim; q += 1) {
      if (!ehAberta(celulas[q])) continue
      const i = q - j * L
      if (i < i0) i0 = i
      if (i > i1) i1 = i
      if (j < j0) j0 = j
      j1 = j
    }
  }
  return i1 < 0 ? null : [i0 / CELULAS, j0 / CELULAS, (i1 + 1) / CELULAS, (j1 + 1) / CELULAS]
}

/** Quantos quadrados cada célula da caixa está da mais perto em que `vale` diz sim. */
export function distanciaAte({ L, A }: MedidaDaMalha, vale: (q: number) => boolean, [x0, y0, x1, y1]: Caixa): (q: number) => number {
  const [i0, j0] = [Math.max(0, Math.floor(x0 * CELULAS)), Math.max(0, Math.floor(y0 * CELULAS))]
  const [w, h] = [Math.min(L, Math.ceil(x1 * CELULAS)) - i0, Math.min(A, Math.ceil(y1 * CELULAS)) - j0]
  // Duas células de folga em cada lado: ninguém pergunta se o vizinho existe.
  const W = w + 4
  const D = new Uint16Array(W * (h + 4)).fill(LONGE)
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (vale((j0 + j) * L + i0 + i)) D[(j + 2) * W + i + 2] = 0
  // Duas passadas: a de ida olha para trás e para cima, e a de volta para a frente e para baixo. Escrita por extenso: numa caverna do tamanho do mapa são milhões de células.
  for (const s of [1, -1]) {
    const cima = W * s
    for (let j = s === 1 ? 2 : h + 1; j >= 2 && j < h + 2; j += s) {
      for (let i = s === 1 ? 2 : w + 1; i >= 2 && i < w + 2; i += s) {
        const q = j * W + i
        let m = D[q]
        if (m === 0) continue
        m = Math.min(m, D[q - s] + DE_LADO, D[q - cima] + DE_LADO)
        m = Math.min(m, D[q - cima - s] + NA_DIAGONAL, D[q - cima + s] + NA_DIAGONAL)
        m = Math.min(m, D[q - cima - 2 * s] + DO_CAVALO, D[q - cima + 2 * s] + DO_CAVALO)
        D[q] = Math.min(m, D[q - 2 * cima - s] + DO_CAVALO, D[q - 2 * cima + s] + DO_CAVALO)
      }
    }
  }
  return (q) => D[(Math.floor(q / L) - j0 + 2) * W + (q % L) - i0 + 2] / DE_LADO / CELULAS
}

/** Quanto de rocha a caverna que não guardou a largura tem em volta: até onde, quadrado a quadrado, há mais rocha do que nada. */
function larguraMedida(cena: CenaDaCaverna, volta: Caixa, distancia: (q: number) => number): number {
  const [rochas, nadas] = [new Uint32Array(ROCHA_EM_VOLTA.max + 2), new Uint32Array(ROCHA_EM_VOLTA.max + 2)]
  cadaCelula(cena, volta, (q) => {
    const faixa = Math.min(ROCHA_EM_VOLTA.max + 1, Math.ceil(distancia(q)))
    if (cena.celulas[q] === ROCHA) rochas[faixa] += 1
    else if (cena.celulas[q] === SEM && cena.reservas[q] === 0) nadas[faixa] += 1
  })
  let largura = 0
  while (largura < ROCHA_EM_VOLTA.max && rochas[largura + 1] > nadas[largura + 1]) largura += 1
  return largura
}

/** A largura que se vê na caverna que não a guardou: é a que vale para a rocha que ainda vai nascer e para a que vai sair. */
export function larguraDesenhada(cena: CenaDaCaverna): number {
  const aberta = caixaDoAberto(cena)
  if (aberta === null) return ROCHA_EM_VOLTA.min
  const volta = alargar(aberta, ROCHA_EM_VOLTA.max + 1.5)
  return Math.max(ROCHA_EM_VOLTA.min, larguraMedida(cena, volta, distanciaAte(cena, (q) => ehAberta(cena.celulas[q]), volta)))
}

/** O que está guardado embaixo das partes, com uma coisa no lugar de outra onde `vale`: a rocha do andar trocou, e embaixo delas também. */
export function trocarEmbaixo(embaixo: readonly BlocoDaCaverna[], { L, A }: MedidaDaMalha, de: number, para: number, vale: (q: number) => boolean): readonly BlocoDaCaverna[] {
  return embaixo.map((bloco) => {
    const [lugar, celulas] = [lugarDoBloco(bloco.id), lerBloco(bloco)]
    if (lugar === null || celulas === null || !celulas.includes(de)) return bloco
    const [i0, j0] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
    return gravarBloco(bloco.id, celulas.map((v, q) => {
      const [i, j] = [i0 + (q % LADO_DO_BLOCO), j0 + Math.floor(q / LADO_DO_BLOCO)]
      return v === de && i < L && j < A && vale(j * L + i) ? para : v
    }))
  })
}

/** Quanto a borda de fora da rocha treme, como na que nasce com o traço. */
export const TREME = 0.45

/**
 * A rocha passa a ir só até `ate` quadrados do que se cavou. `tinha` = a largura de antes, e só essa faixa muda; `antiga` = ela não foi
 * guardada, e sai do que está desenhado; `null` = a rocha está no mapa todo, e tudo o que passa da largura sai.
 */
export function recolher(cena: CenaDaCaverna, tinha: number | 'antiga' | null, ate: number): GestoFeito {
  const aberta = caixaDoAberto(cena)
  if (aberta === null) return nada(cena)
  const inteira: Caixa = [0, 0, cena.L / CELULAS, cena.A / CELULAS]
  const volta = alargar(aberta, (tinha === 'antiga' ? ROCHA_EM_VOLTA.max : Math.max(tinha ?? 0, ate)) + 1.5)
  return refazer(cena, (celulas) => {
    const distancia = distanciaAte(cena, (q) => ehAberta(cena.celulas[q]), volta)
    const de = tinha === 'antiga' ? larguraMedida(cena, volta, distancia) : tinha
    if (de === null) {
      // As mesmas células que o laço de baixo cobre: uma a menos deixava um fio de pedra em toda a volta.
      const [i0, j0, i1, j1] = [Math.floor(volta[0] * CELULAS), Math.floor(volta[1] * CELULAS), Math.ceil(volta[2] * CELULAS), Math.ceil(volta[3] * CELULAS)]
      for (let j = 0; j < cena.A; j += 1) for (let i = 0, q = j * cena.L; i < cena.L; i += 1, q += 1) if (celulas[q] === ROCHA && (i < i0 || i >= i1 || j < j0 || j >= j1)) celulas[q] = SEM
    }
    cadaCelula(cena, volta, (q, x, y) => {
      if ((celulas[q] !== ROCHA && celulas[q] !== SEM) || naoEscreve(cena.reservas[q])) return
      const longe = distancia(q)
      const cabe = longe <= ate + TREME * cena.irregular * vivo(x, y)
      if (celulas[q] === ROCHA) {
        if (!cabe && (de === null || longe <= de + TREME)) celulas[q] = SEM
      } else if (cabe && de !== null && longe > de - TREME && cena.reservas[q] === 0) celulas[q] = ROCHA
    })
    return pisoNasClareiras(cena, celulas, tinha === null ? inteira : volta)
  })
}

/** Com até um lugar livre a cada tantos de rocha, ela está no mapa todo: o mestre só apagou um canto. */
const UM_LIVRE_A_CADA = 10
const doMapaTodo = new WeakMap<readonly BlocoDaCaverna[], boolean>()

/** A caverna que não guardou a largura tem a rocha no mapa todo? É o caso das de antes desta escolha. Só olha os blocos que não são lisos. */
export function rochaNoMapaTodo(blocos: readonly BlocoDaCaverna[], { L, A }: MedidaDaMalha, asReservas: () => Uint8Array): boolean {
  const pronta = doMapaTodo.get(blocos)
  if (pronta !== undefined) return pronta
  const [leitura, reservas] = [lerBlocos(blocos), asReservas()]
  let [rochas, livres] = [0, 0]
  for (let linha = 0; linha * LADO_DO_BLOCO < A; linha += 1) {
    for (let coluna = 0; coluna * LADO_DO_BLOCO < L; coluna += 1) {
      const celulas = leitura.blocos.get(chaveDoBloco(coluna, linha))?.celulas
      if (celulas === blocoLiso(ROCHA)) {
        rochas += LADO_DO_BLOCO * LADO_DO_BLOCO
        continue
      }
      for (let j = linha * LADO_DO_BLOCO; j < Math.min(A, (linha + 1) * LADO_DO_BLOCO); j += 1) {
        for (let i = coluna * LADO_DO_BLOCO; i < Math.min(L, (coluna + 1) * LADO_DO_BLOCO); i += 1) {
          const c = celulas === undefined ? SEM : celulas[(j & 31) * LADO_DO_BLOCO + (i & 31)]
          if (c === ROCHA) rochas += 1
          else if (c === SEM && reservas[j * L + i] === 0) livres += 1
        }
      }
    }
  }
  const tem = livres * UM_LIVRE_A_CADA <= rochas
  doMapaTodo.set(blocos, tem)
  return tem
}
