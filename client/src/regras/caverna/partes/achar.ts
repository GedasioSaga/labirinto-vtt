/**
 * QUE PARTE DA CAVERNA ESTÁ NESTE PONTO: a guardada, ou a que se vê no desenho. A pronta e a gravada antes das partes não têm lista nenhuma: o
 * nível é a mancha do mesmo código, o salão é onde cabe uma roda larga, e o túnel é o que sobra entre um salão e outro. Achar não muda nada. Pura.
 */
import type { CavernaDoMapa, ParteDaCaverna } from '../../../types/mapa/caverna'
import type { Ponto } from '../../cidade/contas'
import type { CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { ABISMO, CELULAS, CHAO, LADO_DO_BLOCO, celulaEm, ehAberta, janelaEmVolta, lerBlocos, malhaDaJanela, manchas, type JanelaDaMalha } from '../malha'
import { distanciaAte } from '../rochaEmVolta'
import { celulasDe, ehEspaco, manchaDaCaixa, tem } from './celulas'

/** Metade da largura a partir da qual um lugar aberto é um salão, em quadrados. */
const RAIO_DO_SALAO = 2.5
/** O canto do salão até onde a roda não chega, e o começo do túnel que sai dele. */
const PASSO_DO_CANTO = Math.round((RAIO_DO_SALAO + 1) * CELULAS)
/** Menos células que isto entre um salão e a parede é canto dele, e não túnel. */
const CANTO = 24
/** A primeira olhada em volta do clique, em células, e até onde ela dobra. */
const JANELA = 192
const JANELA_MAX = JANELA * 4

type DoAndar = Pick<CavernaDoMapa, 'blocos' | 'partes'>

/** `grande`: há uma parte, mas ela não acaba perto daqui. */
export type ParteAchada = ParteDaCaverna | 'grande' | null

/** O que a conta diz de um ponto, antes de a janela dobrar: `aberta` = a mancha encostou na beira dela. */
type NaJanela = CelulasNaCaixa | 'aberta' | null

const comoCaixa = ({ coluna, linha, L, A }: JanelaDaMalha, dentro: Uint8Array): CelulasNaCaixa => ({ i0: coluna * LADO_DO_BLOCO, j0: linha * LADO_DO_BLOCO, L, A, dentro })

/** Encosta num lado da janela que não é a beira do mapa? */
function encosta({ coluna, linha, L, A }: JanelaDaMalha, dentro: Uint8Array): boolean {
  for (let i = 0; i < L; i += 1) if ((linha > 0 && dentro[i] === 1) || dentro[(A - 1) * L + i] === 1) return true
  for (let j = 0; j < A; j += 1) if ((coluna > 0 && dentro[j * L] === 1) || dentro[j * L + L - 1] === 1) return true
  return false
}

function dobrando(i: number, j: number, olhar: (janela: JanelaDaMalha, q: number) => NaJanela): CelulasNaCaixa | 'grande' | null {
  for (let lado = JANELA; lado <= JANELA_MAX; lado *= 2) {
    const janela = janelaEmVolta([i - lado / 2, j - lado / 2, i + lado / 2, j + lado / 2])
    if (janela === null) return null
    const achou = olhar(janela, (j - janela.linha * LADO_DO_BLOCO) * janela.L + i - janela.coluna * LADO_DO_BLOCO)
    if (achou !== 'aberta') return achou
  }
  return 'grande'
}

/** A mancha ligada a esta célula em que `vale` diz sim. */
function ligadas({ L, A }: JanelaDaMalha, comeco: number, vale: (q: number) => boolean): Uint8Array {
  const dentro = new Uint8Array(L * A)
  const fila = [comeco]
  dentro[comeco] = 1
  const entrar = (q: number): void => {
    if (dentro[q] === 1 || !vale(q)) return
    dentro[q] = 1
    fila.push(q)
  }
  for (let k = 0; k < fila.length; k += 1) {
    const q = fila[k]
    const i = q % L
    if (i > 0) entrar(q - 1)
    if (i < L - 1) entrar(q + 1)
    if (q >= L) entrar(q - L)
    if (q < L * (A - 1)) entrar(q + L)
  }
  return dentro
}

/** As células da janela que alguma destas partes já cobre. */
function cobertas(janela: JanelaDaMalha, partes: readonly ParteDaCaverna[]): Uint8Array {
  const bits = new Uint8Array(janela.L * janela.A)
  const [i0, j0] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  for (const p of partes) {
    const c = celulasDe(p)
    for (let j = Math.max(c.j0, j0); j < Math.min(c.j0 + c.A, j0 + janela.A); j += 1) {
      for (let i = Math.max(c.i0, i0); i < Math.min(c.i0 + c.L, i0 + janela.L); i += 1) if (c.dentro[(j - c.j0) * c.L + i - c.i0] === 1) bits[(j - j0) * janela.L + i - i0] = 1
    }
  }
  return bits
}

function doMesmoNivel(caverna: DoAndar, janela: JanelaDaMalha, comeco: number): NaJanela {
  const malha = malhaDaJanela(lerBlocos(caverna.blocos), janela)
  const deOutra = cobertas(janela, (caverna.partes ?? []).filter((p) => !ehEspaco(p)))
  const dentro = ligadas(janela, comeco, (q) => malha[q] === malha[comeco] && deOutra[q] === 0)
  return encosta(janela, dentro) ? 'aberta' : comoCaixa(janela, dentro)
}

/** De que salão é cada célula da janela (de 1 em diante; 0 = de nenhum), e quais estão abertas sem parte guardada. */
function saloesDaJanela(caverna: DoAndar, janela: JanelaDaMalha): { readonly dono: Int32Array; readonly livre: (q: number) => boolean } {
  const { L, A } = janela
  const malha = malhaDaJanela(lerBlocos(caverna.blocos), janela)
  const deOutra = cobertas(janela, (caverna.partes ?? []).filter(ehEspaco))
  const livre = (q: number): boolean => ehAberta(malha[q]) && deOutra[q] === 0
  const ateAParede = distanciaAte(janela, (q) => !ehAberta(malha[q]), [0, 0, L / CELULAS, A / CELULAS])
  const dono = manchas(janela, (q) => livre(q) && ateAParede(q) >= RAIO_DO_SALAO)
  // Do miolo de cada salão até os cantos dele, em roda.
  let roda: number[] = []
  for (let q = 0; q < dono.length; q += 1) if (dono[q] > 0) roda.push(q)
  for (let passo = 0; passo < PASSO_DO_CANTO && roda.length > 0; passo += 1) {
    const proxima: number[] = []
    for (const q of roda) {
      const i = q % L
      for (let v = -1; v <= 1; v += 1) {
        for (let u = -1; u <= 1; u += 1) {
          const p = q + v * L + u
          if (i + u < 0 || i + u >= L || p < 0 || p >= dono.length || dono[p] > 0 || !livre(p)) continue
          dono[p] = dono[q]
          proxima.push(p)
        }
      }
    }
    roda = proxima
  }
  // A lasca que sobra num canto é do salão em que encosta.
  const sobras = manchas(janela, (q) => dono[q] === 0 && livre(q))
  const tamanho = new Map<number, number>()
  const vizinho = new Map<number, number>()
  for (let q = 0; q < sobras.length; q += 1) {
    const s = sobras[q]
    if (s === 0) continue
    tamanho.set(s, (tamanho.get(s) ?? 0) + 1)
    for (const p of [q - 1, q + 1, q - L, q + L]) if (dono[p] > 0) vizinho.set(s, dono[p])
  }
  for (let q = 0; q < sobras.length; q += 1) if (sobras[q] > 0 && (tamanho.get(sobras[q]) ?? 0) < CANTO) dono[q] = vizinho.get(sobras[q]) ?? 0
  return { dono, livre }
}

/** A guardada que está por cima neste lugar. */
function guardada(partes: readonly ParteDaCaverna[], i: number, j: number, espaco: boolean): ParteDaCaverna | null {
  for (let k = partes.length - 1; k >= 0; k -= 1) if (ehEspaco(partes[k]) === espaco && tem(celulasDe(partes[k]), i, j)) return partes[k]
  return null
}

/** A parte deste ponto, em quadrados. Sem id, ela ainda não está guardada. */
export function parteNoPonto(caverna: DoAndar, [x, y]: Ponto): ParteAchada {
  const [i, j] = [Math.floor(x * CELULAS), Math.floor(y * CELULAS)]
  const aqui = celulaEm(lerBlocos(caverna.blocos), i, j)
  if (!ehAberta(aqui)) return null
  const partes = caverna.partes ?? []
  const nivel = guardada(partes, i, j, false)
  if (nivel !== null) return nivel
  if (aqui !== CHAO) return comCelulas(aqui === ABISMO ? { id: '', que: 'abismo' } : { id: '', que: 'nivel', nivel: aqui }, dobrando(i, j, (janela, q) => doMesmoNivel(caverna, janela, q)))
  const espaco = guardada(partes, i, j, true)
  if (espaco !== null) return espaco
  let que: 'salao' | 'tunel' = 'salao'
  const achou = dobrando(i, j, (janela, q) => {
    const { dono, livre } = saloesDaJanela(caverna, janela)
    que = dono[q] > 0 ? 'salao' : 'tunel'
    const dentro = dono[q] > 0 ? Uint8Array.from(dono, (d) => (d === dono[q] ? 1 : 0)) : ligadas(janela, q, (p) => dono[p] === 0 && livre(p))
    return encosta(janela, dentro) ? 'aberta' : comoCaixa(janela, dentro)
  })
  return comCelulas({ id: '', que }, achou)
}

function comCelulas(parte: Omit<ParteDaCaverna, 'celulas'>, achou: CelulasNaCaixa | 'grande' | null): ParteAchada {
  if (achou === null || achou === 'grande') return achou
  const celulas = manchaDaCaixa(achou)
  return celulas === null ? null : { ...parte, celulas }
}

/** Os níveis e abismos que estão dentro deste espaço: os guardados com a maior parte nele, e os que só se veem no desenho. */
export function niveisDentro(caverna: DoAndar, espaco: CelulasNaCaixa): ParteDaCaverna[] {
  const partes = (caverna.partes ?? []).filter((p) => !ehEspaco(p))
  const guardados = partes.filter((p) => {
    const c = celulasDe(p)
    let [dentro, total] = [0, 0]
    for (let q = 0; q < c.dentro.length; q += 1) {
      if (c.dentro[q] === 0) continue
      total += 1
      if (tem(espaco, c.i0 + (q % c.L), c.j0 + Math.floor(q / c.L))) dentro += 1
    }
    return dentro * 2 > total
  })
  const janela = janelaEmVolta([espaco.i0, espaco.j0, espaco.i0 + espaco.L, espaco.j0 + espaco.A])
  if (janela === null) return guardados
  const malha = malhaDaJanela(lerBlocos(caverna.blocos), janela)
  const deOutra = cobertas(janela, partes)
  const [i0, j0] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  const solto = (q: number): boolean => ehAberta(malha[q]) && malha[q] !== CHAO && deOutra[q] === 0 && tem(espaco, i0 + (q % janela.L), j0 + Math.floor(q / janela.L))
  const vistas = new Uint8Array(malha.length)
  const soltos: ParteDaCaverna[] = []
  for (let q = 0; q < malha.length; q += 1) {
    if (vistas[q] === 1 || !solto(q)) continue
    const dentro = ligadas(janela, q, (p) => malha[p] === malha[q] && solto(p))
    for (let p = q; p < dentro.length; p += 1) if (dentro[p] === 1) vistas[p] = 1
    const celulas = manchaDaCaixa(comoCaixa(janela, dentro))
    if (celulas !== null) soltos.push(malha[q] === ABISMO ? { id: '', que: 'abismo', celulas } : { id: '', que: 'nivel', nivel: malha[q], celulas })
  }
  return [...guardados, ...soltos]
}

