/**
 * A MALHA DA JOGADORA: o relevo refeito só com as células que ela já viu, pela mesma conta do mestre. O que ela não conhece
 * copia o vizinho conhecido mais perto, para a beira do que ela sabe não virar um penhasco que não existe. Só até onde a pintura do que ela
 * vê ainda alcança: dali em diante o chão é liso, e o resto do mapa não pesa a cada passo dela. Pura.
 */
import type { BlocoDoRelevo, CaraDasAlturas } from '../../types/mapa/relevo'
import { LADO_DO_BLOCO, lugarDoBloco, type MedidaDaMalha } from '../caverna/malha'
import { DA_AGUA, DO_OITAVO_MATERIAL, lerBlocoVisto, semAAgua, SOMA_DA_ALTURA } from './celulas'
import { malhaVazia, porAsFaces, type MalhaDoRelevo } from './malha'
import { marcarPassagem } from './passagens'
import { blocosVivos, cadaPedaco, comOsVizinhos, type BlocosVivos } from './vivos'

export const DA_BEIRA = 3
const DO_MATERIAL = 7
export const DA_FACE = 32
export const DA_PASSAGEM = 64
export const DO_VAO_BAIXO = 128

/** Material, beira, face, passagem e vão baixo de uma célula num byte. */
export const restoDaCelula = (M: MalhaDoRelevo, q: number): number =>
  (M.mat[q] & DO_MATERIAL) | (M.beira[q] << DA_BEIRA) | (M.face[q] === 1 ? DA_FACE : 0) | (M.pass[q] !== 0 ? DA_PASSAGEM : 0) | (M.sob[q] === 1 ? DO_VAO_BAIXO : 0)

/** A altura de uma célula, se há água nela e o bit de material que não coube no resto, no outro byte. */
export const alturaDaCelula = (M: MalhaDoRelevo, q: number): number => (M.H[q] + SOMA_DA_ALTURA) | (M.agua[q] === 1 ? DA_AGUA : 0) | (M.mat[q] > DO_MATERIAL ? DO_OITAVO_MATERIAL : 0)

export function malhaVista(blocos: readonly BlocoDoRelevo[], { passagens }: Pick<CaraDasAlturas, 'passagens'>, medida: MedidaDaMalha): MalhaDoRelevo {
  const { L, A } = medida
  const conhecido = new Uint8Array(L * A)
  const M: MalhaDoRelevo = { ...malhaVazia(medida), conhecido }
  const naPedra = new Uint8Array(L * A)
  const naPassagem = new Uint8Array(L * A)
  const fila: number[] = []
  const lidos = blocos.map(lerBlocoVisto)
  const plantas = lidos.some((celulas) => celulas?.plantas !== undefined) ? new Uint16Array(L * A) : undefined
  if (plantas !== undefined) M.plantas = plantas
  const dela = blocosVivos(medida)
  for (const [n, bloco] of blocos.entries()) {
    const [lugar, celulas] = [lugarDoBloco(bloco.id), lidos[n]]
    if (lugar === null || celulas === null) continue
    if (lugar[0] < dela.colunas && lugar[1] < dela.linhas) dela.vivo[lugar[1] * dela.colunas + lugar[0]] = 1
    const [i0, j0] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
    for (let j = 0; j < LADO_DO_BLOCO && j0 + j < A; j += 1) {
      for (let i = 0; i < LADO_DO_BLOCO && i0 + i < L; i += 1) {
        const c = j * LADO_DO_BLOCO + i
        if (celulas.alturas[c] === 0) continue
        const q = (j0 + j) * L + i0 + i
        const resto = celulas.resto[c]
        conhecido[q] = 1
        M.H[q] = semAAgua(celulas.alturas[c]) - SOMA_DA_ALTURA
        M.agua[q] = celulas.alturas[c] & DA_AGUA ? 1 : 0
        M.mat[q] = (resto & DO_MATERIAL) | (celulas.alturas[c] & DO_OITAVO_MATERIAL ? DO_MATERIAL + 1 : 0)
        M.beira[q] = (resto >> DA_BEIRA) & 3
        naPedra[q] = resto & DA_FACE ? 1 : 0
        naPassagem[q] = resto & DA_PASSAGEM ? 1 : 0
        M.sob[q] = resto & DO_VAO_BAIXO ? 1 : 0
        if (plantas !== undefined && celulas.plantas !== undefined) plantas[q] = celulas.plantas[c]
        fila.push(q)
      }
    }
  }
  // Dois blocos em volta são 32 quadrados: a sombra mais comprida (14) e a margem de quem a mede (8) cabem com folga.
  const perto = comOsVizinhos(comOsVizinhos(dela))
  copiarOVizinho(M, conhecido, fila, perto)
  porAsFaces(M, undefined, perto)
  const conferir = (q: number): void => {
    if (conhecido[q] === 0 || naPedra[q] === M.face[q]) return
    // O que ela viu manda: a conta com o desconhecido copiado pode errar na beira do que ela sabe.
    M.face[q] = naPedra[q]
    M.Z[q] = M.H[q] + (naPedra[q] === 1 ? 0.5 : 0)
    if (naPedra[q] === 1) return
    M.origem[q] = 0
    // Chão que ela viu onde a conta daria pedra: a parede de uma sala a segurou, e a pintura para ali como na tela do mestre.
    if (naPassagem[q] === 0) M.parada[q] = 1
  }
  cadaPedaco(dela, (de, ate) => {
    for (let q = de; q < ate; q += 1) conferir(q)
  })
  for (const p of passagens) {
    const { id, que, a, b, largura, za, zb } = p
    if (que === 'escada' || que === 'rampa') marcarPassagem(M, { id, que, a, b, largura, za, zb })
    else M.pontes.push({ id, que, a, b, largura, za, zb })
  }
  return M
}

/** Do conhecido para fora, de vizinho em vizinho, sem sair de `perto`. */
function copiarOVizinho({ L, A, H, mat, beira }: MalhaDoRelevo, conhecido: Uint8Array, fila: number[], perto: BlocosVivos): void {
  const feito = new Uint8Array(L * A).fill(1)
  cadaPedaco(perto, (de, ate) => feito.set(conhecido.subarray(de, ate), de))
  const por = (de: number, para: number): void => {
    feito[para] = 1
    H[para] = H[de]
    mat[para] = mat[de]
    beira[para] = beira[de]
    fila.push(para)
  }
  for (let k = 0; k < fila.length; k += 1) {
    const q = fila[k]
    const i = q % L
    if (i > 0 && feito[q - 1] === 0) por(q, q - 1)
    if (i < L - 1 && feito[q + 1] === 0) por(q, q + 1)
    if (q >= L && feito[q - L] === 0) por(q, q - L)
    if (q < L * (A - 1) && feito[q + L] === 0) por(q, q + L)
  }
}
