/**
 * OS NÍVEIS DA CAVERNA NA MALHA DO RELEVO: o fundo, o alto e o abismo que o mestre cavou viram altura de verdade, pela mesma conta das
 * montanhas. Passo, olhar, luz, queda e batalha leem daqui sem saber que é caverna. O que o relevo do mestre já tinha fica embaixo:
 * cada nível soma à altura dele, e só o abismo vai direto ao fundo. Debaixo de uma Sala não há nível. Pura.
 */
import type { LigacaoDaCaverna } from '../../types/mapa/caverna'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { ligacaoNaMalha, medirLigacao } from '../caverna/apoio'
import { ABISMO, CELULAS, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, blocoLiso, celulaEm, chaveDoBloco, ehAberta, type LeituraDaCaverna, type MedidaDaMalha } from '../caverna/malha'
import { naSala, type SalaEmCelulas } from '../caverna/salas'
import { entre } from '../cidade/contas'
import { descerDaBeira, vivosDe, type CavernaNaMalha, type MalhaDoRelevo } from './malha'
import { BEIRAS, FUNDO, TETO } from './medidas'
import { marcarPassagem, marcarPonte } from './passagens'
import { LADO_VIVO, acender, blocosEm, blocosVivos, cadaPedaco, comOsVizinhos, copiaDosVivos, nosDois } from './vivos'

/** Quanto vale um nível, em alturas, enquanto o mestre não escolhe. */
export const DEGRAU_DE_FABRICA = 2

/** A caverna de um andar, pronta para entrar na malha. */
export interface CavernaDeNiveis {
  readonly leitura: LeituraDaCaverna
  readonly salas: readonly SalaEmCelulas[]
  readonly grade: number
  readonly degrau: number
  /** As do mestre: só entra a que ainda tem chão nas duas pontas. */
  readonly ligacoes: readonly LigacaoDaCaverna[]
  /** Os pedaços que a jogadora já viu, com as alturas que ela viu. */
  readonly passagens: readonly TrechoDePassagem[]
}

const comNivel = new WeakMap<Uint8Array, boolean>()
/** Há fundo, alto ou abismo nesta caverna? Sem nenhum, a malha é a de sempre. */
export function temNivel({ blocos }: LeituraDaCaverna): boolean {
  for (const { celulas } of blocos.values()) {
    if (blocoComNivel(celulas)) return true
  }
  return false
}
function blocoComNivel(celulas: Uint8Array): boolean {
  let tem = comNivel.get(celulas)
  if (tem === undefined) comNivel.set(celulas, (tem = celulas.some((c) => ehAberta(c) && c !== CHAO)))
  return tem
}

/** O bloco da caverna que cai certo num bloco da malha e que nenhuma Sala toca: dele se sabe tudo sem ler célula por célula. `null` = leia as células. */
type BlocoInteiro = (b: number) => Uint8Array | null

/** O código da caverna em cada célula de uma malha de quadriculado `grade`. */
function codigosNaMalha({ L, A }: MedidaDaMalha, grade: number, { leitura, salas, grade: dela }: CavernaDeNiveis): { readonly codigo: Uint8Array; readonly inteiro: BlocoInteiro } {
  const codigo = new Uint8Array(L * A)
  if (dela !== grade) {
    for (let j = 0; j < A; j += 1) {
      for (let i = 0; i < L; i += 1) {
        const [u, v] = [Math.floor(((i + 0.5) * grade) / dela), Math.floor(((j + 0.5) * grade) / dela)]
        const c = celulaEm(leitura, u, v)
        codigo[j * L + i] = c !== leitura.falta && salas.length > 0 && naSala(salas, u, v) ? SEM : c
      }
    }
    return { codigo, inteiro: () => null }
  }
  const colunas = Math.ceil(L / LADO_VIVO)
  const daSala = blocosVivos({ L, A })
  for (const { i0, j0, w, h } of salas) acender(daSala, [i0 / CELULAS, j0 / CELULAS, (i0 + w) / CELULAS, (j0 + h) / CELULAS])
  const inteiro: BlocoInteiro = (b) => (daSala.vivo[b] === 1 ? null : (leitura.blocos.get(chaveDoBloco(b % colunas, Math.floor(b / colunas)))?.celulas ?? blocoLiso(leitura.falta)))
  // Num mapa enorme quase tudo é rocha: ela já vem posta, e só o resto se escreve.
  codigo.fill(ROCHA)
  for (let b = 0; b < daSala.vivo.length; b += 1) {
    const [coluna, linha] = [b % colunas, Math.floor(b / colunas)]
    const celulas = leitura.blocos.get(chaveDoBloco(coluna, linha))?.celulas ?? blocoLiso(leitura.falta)
    if (celulas === blocoLiso(ROCHA)) continue
    const [i0, j0] = [coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO]
    const n = Math.min(LADO_DO_BLOCO, L - i0)
    for (let j = 0; j < LADO_DO_BLOCO && j0 + j < A; j += 1) codigo.set(celulas.subarray(j * LADO_DO_BLOCO, j * LADO_DO_BLOCO + n), (j0 + j) * L + i0)
  }
  for (const s of salas) {
    for (let j = s.j0; j < Math.min(A, s.j0 + s.h); j += 1) for (let i = s.i0; i < Math.min(L, s.i0 + s.w); i += 1) if (s.bits[(j - s.j0) * s.w + i - s.i0] === 1 && codigo[j * L + i] !== leitura.falta) codigo[j * L + i] = SEM
  }
  return { codigo, inteiro }
}

/** A beira cavada cai a pique: é estreita, para um corredor de caverna continuar tendo chão. */
const A_PIQUE = BEIRAS.indexOf('aPique')

/** Uma malha nova com a caverna por cima da do relevo `R` (que não muda). `vista` = a da jogadora, que só sabe o que já viu. */
export function comACaverna(R: MalhaDoRelevo, grade: number, caverna: CavernaDeNiveis, vista: boolean, sozinha: boolean): MalhaDoRelevo {
  const { L, A } = R
  const n = L * A
  const { codigo, inteiro } = codigosNaMalha(R, grade, caverna)
  const { degrau } = caverna
  // Sem relevo do mestre a malha de baixo é nova e só daqui: escreve-se nela. Com ele, copia-se só onde ele tem alguma coisa.
  const doRelevo = sozinha ? blocosVivos({ L, A }) : vivosDe(R)
  const [H, Z] = sozinha ? [R.H, R.Z] : [copiaDosVivos(R.H, new Int8Array(n), doRelevo), copiaDosVivos(R.Z, new Float32Array(n), doRelevo)]
  const abismo = new Uint8Array(n)
  const conhecido = vista ? (R.conhecido?.slice() ?? new Uint8Array(n)) : undefined
  // O chão antes da caverna: onde a jogadora viu a caverna e o relevo não disse nada, ele é o de sempre.
  const antes = copiaDosVivos(R.H, new Int8Array(n), doRelevo)
  // No mestre só o nível muda a malha; na jogadora, tudo o que ela viu.
  const mexe = blocosEm({ L, A }, (q) => (conhecido === undefined ? ehAberta(codigo[q]) && codigo[q] !== CHAO : codigo[q] !== DESCONHECIDA), (b) => {
    const celulas = inteiro(b)
    return celulas === null ? null : conhecido === undefined ? blocoComNivel(celulas) : celulas !== blocoLiso(DESCONHECIDA)
  })
  cadaPedaco(mexe, (de, ate) => {
    for (let q = de; q < ate; q += 1) nivelar(q)
  })
  function nivelar(q: number): void {
    const c = codigo[q]
    if (c === DESCONHECIDA) return
    if (conhecido !== undefined && conhecido[q] === 0) {
      conhecido[q] = 1
      antes[q] = H[q] = Z[q] = 0
    }
    if (!ehAberta(c) || c === CHAO) return
    H[q] = c === ABISMO ? FUNDO : entre(antes[q] + (c - CHAO) * degrau, FUNDO, TETO)
    Z[q] = c === ABISMO ? FUNDO : Z[q] + H[q] - antes[q]
    if (c === ABISMO) abismo[q] = 1
  }
  const rocha = entrarNaRocha({ L, A }, codigo, inteiro, H, Z, abismo)
  const daCaverna: CavernaNaMalha = { codigo, rocha, abismo, degrau, sozinha }
  const M: MalhaDoRelevo = {
    ...R, H, Z, ...(sozinha ? {} : { face: copiaDosVivos(R.face, new Uint8Array(n), doRelevo), origem: copiaDosVivos(R.origem, new Int32Array(n), doRelevo), pass: copiaDosVivos(R.pass, new Int16Array(n), doRelevo), sob: copiaDosVivos(R.sob, new Uint8Array(n), doRelevo) }),
    passagens: [...R.passagens], pontes: [...R.pontes], semApoio: [...R.semApoio],
    ...(conhecido === undefined ? {} : { conhecido }),
    caverna: daCaverna,
  }
  porAsFacesDaCaverna(M, daCaverna, antes)
  const escala = caverna.grade / grade
  for (const l of caverna.ligacoes) {
    const f = ligacaoNaMalha(l, escala)
    const medida = medirLigacao(M, f)
    if (typeof medida === 'string') M.semApoio.push(l.id)
    else ligar(M, { ...f, ...medida })
  }
  for (const t of caverna.passagens) ligar(M, ligacaoNaMalha(t, escala))
  return M
}

function ligar(M: MalhaDoRelevo, { id, que, a, b, largura, za, zb, cor }: Pick<TrechoDePassagem, 'id' | 'que' | 'a' | 'b' | 'largura' | 'za' | 'zb' | 'cor'>): void {
  const comum = { id, a, b, largura, za, zb, ...(cor === undefined ? {} : { cor }) }
  if (que === 'escada' || que === 'rampa') marcarPassagem(M, { ...comum, que })
  else marcarPonte(M, { ...comum, que })
}

/** A rocha junto do que se cavou copia a altura do chão ao lado, até 2 células para dentro: a linha do degrau entra na pedra, e não sobra fresta. */
function entrarNaRocha({ L, A }: { readonly L: number; readonly A: number }, codigo: Uint8Array, inteiro: BlocoInteiro, H: Int8Array, Z: Float32Array, abismo: Uint8Array): Uint8Array {
  const rocha = new Uint8Array(L * A)
  const comRocha = blocosVivos({ L, A })
  const fora = blocosVivos({ L, A })
  // O bloco de uma coisa só se resolve inteiro, sem ler célula por célula: num mapa enorme é quase tudo.
  for (let b = 0; b < fora.vivo.length; b += 1) {
    const celulas = inteiro(b)
    const [i0, j0] = [(b % fora.colunas) * LADO_VIVO, Math.floor(b / fora.colunas) * LADO_VIVO]
    const [i1, j1] = [Math.min(L, i0 + LADO_VIVO), Math.min(A, j0 + LADO_VIVO)]
    if (celulas === blocoLiso(ROCHA)) {
      comRocha.vivo[b] = 1
      for (let j = j0; j < j1; j += 1) rocha.fill(2, j * L + i0, j * L + i1)
      continue
    }
    fora.vivo[b] = 1
    if (celulas !== null && celulas === blocoLiso(celulas[0])) continue
    comRocha.vivo[b] = 1
    for (let j = j0; j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (codigo[q] === ROCHA) rocha[q] = 2
  }
  const perto = nosDois(comRocha, comOsVizinhos(fora))
  // De quem a rocha pode copiar nesta volta: primeiro o que não é rocha, depois só a rocha que acabou de copiar.
  const sabida = (q: number): boolean => codigo[q] !== ROCHA && codigo[q] !== DESCONHECIDA
  const copiada = (q: number): boolean => rocha[q] === 1
  for (const deFora of [sabida, copiada]) {
    const novas: number[] = []
    cadaPedaco(perto, (de0, ate) => {
      const j = Math.floor(de0 / L)
      for (let q = de0; q < ate; q += 1) {
        const i = q - j * L
        if (rocha[q] !== 2) continue
        let de = -1
        // Entre um alto e um buraco ela é do alto: a linha da rocha corta os cantos, e quem pisa na sobra não pode estar no buraco.
        if (j > 0 && deFora(q - L)) de = q - L
        if (i > 0 && deFora(q - 1) && (de < 0 || H[q - 1] > H[de])) de = q - 1
        if (i < L - 1 && deFora(q + 1) && (de < 0 || H[q + 1] > H[de])) de = q + 1
        if (j < A - 1 && deFora(q + L) && (de < 0 || H[q + L] > H[de])) de = q + L
        if (de < 0) continue
        H[q] = H[de]
        Z[q] = H[de]
        abismo[q] = abismo[de]
        novas.push(q)
      }
    })
    for (const q of novas) rocha[q] = 1
  }
  return rocha
}

/** A pedra em pé dos degraus que a caverna fez. As do relevo já estão na malha. */
function porAsFacesDaCaverna(M: MalhaDoRelevo, { rocha }: CavernaNaMalha, antes: Int8Array): void {
  const { L, A, H, pass, conhecido } = M
  const sabe = (q: number): boolean => rocha[q] === 0 && (conhecido === undefined || conhecido[q] === 1)
  const barra = (_c: number, t: number): boolean => pass[t] !== 0 || rocha[t] === 2 || (conhecido !== undefined && conhecido[t] === 0)
  const desce = (c: number, t: number): boolean => H[t] < H[c] && H[c] - H[t] !== antes[c] - antes[t] && sabe(t)
  const descerDe = (c: number): void => {
    const i = c % L
    const h = H[c]
    // O meio de um plano, que é quase o mapa todo, sai daqui sem mais pergunta.
    if (!(i > 0 && H[c - 1] < h) && !(i < L - 1 && H[c + 1] < h) && !(c >= L && H[c - L] < h) && !(c < L * (A - 1) && H[c + L] < h)) return
    if (!sabe(c)) return
    if ((i > 0 && desce(c, c - 1)) || (i < L - 1 && desce(c, c + 1)) || (c >= L && desce(c, c - L)) || (c < L * (A - 1) && desce(c, c + L))) descerDaBeira(M, c, A_PIQUE, FUNDO, barra)
  }
  cadaPedaco(comOsVizinhos(blocosVivos({ L, A }, H)), (de, ate) => {
    for (let c = de; c < ate; c += 1) descerDe(c)
  })
}
