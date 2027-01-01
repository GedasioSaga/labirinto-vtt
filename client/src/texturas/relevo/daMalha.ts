/**
 * DA MALHA À CENA DO PINTOR: que chão, que rocha e que mato vão em cada célula. O Automático não pinta chão nenhum e tira a cor da
 * pedra do que o mestre já pintou ali. O material escolhido pinta por cima, menos em sala, cômodo, Caminho e piso feito por gente. Pura.
 */
import { consultaDoChaoPintado } from '../../lib/chaoPintado'
import { classeDoChao } from '../../regras/bordas/tabelas'
import { DE_OUTRO } from '../../regras/caverna/gestos'
import { vivosDe, type MalhaDoRelevo, type PonteNaMalha } from '../../regras/relevo/malha'
import { AUTOMATICO, numeroDoMaterial } from '../../regras/relevo/medidas'
import { comOEmVolta, temPosta } from '../../regras/relevo/plantasNaMalha'
import { LADO_VIVO, cadaPedaco, type BlocosVivos } from '../../regras/relevo/vivos'
import type { MapData } from '../../types/map'
import type { AlturasDoPiso, MaterialDoRelevo, TrechoDePassagem } from '../../types/mapa/relevo'
import { NA_SALA, PAROU_AQUI, type LanceParaPintar, type PonteParaPintar, type RelevoParaPintar } from './cenaDaPintura'
import { NA_BASE, NO_CHAO, tintaDe } from './medidas'

const DA_CLASSE: Readonly<Record<string, MaterialDoRelevo | undefined>> = { grama: 'grama', mata: 'grama', seca: 'grama', pantano: 'grama', terra: 'terra', areia: 'areia', neve: 'neve', cinzas: 'vulcanica', rocha: 'pedra' }
/** A rocha de cada quarteirão de 2 x 2 quadrados: a tinta do mapa não muda mais miúdo que isso na cor da pedra. */
const QUARTEIRAO = 4

/** O material de cada chão que o mestre já pintou, pelo lugar em px de mundo; grama onde não há tinta. */
export function materialDoChaoPintado({ texturas, regions, drawings }: Pick<MapData, 'texturas' | 'regions' | 'drawings'>): (x: number, y: number) => number {
  const grama = numeroDoMaterial('grama')
  if (texturas === undefined || texturas.length === 0) return () => grama
  const consulta = consultaDoChaoPintado(texturas, regions, drawings)
  return (x, y) => {
    const id = consulta({ x, y })
    if (id === null) return grama
    if (id === 'gelo') return numeroDoMaterial('gelo')
    const classe = classeDoChao(id)
    // Piso feito por gente: a pedra embaixo dele é pedra mesmo.
    return numeroDoMaterial(classe === null ? 'pedra' : DA_CLASSE[classe] ?? 'grama')
  }
}

export interface EmVoltaDaMalha {
  readonly grade: number
  readonly base: AlturasDoPiso['base']
  readonly cara: RelevoParaPintar['cara']
  readonly nevoaDe: number
  /** `reservasDoMapa`: o que já é de outro. */
  readonly reservas: Uint8Array
  readonly chaoPintado: (x: number, y: number) => number
  /** Na jogadora: os pedaços vistos. Ausente = os da malha, inteiros. */
  readonly trechos?: readonly TrechoDePassagem[]
}

export function relevoParaPintar(M: MalhaDoRelevo, { grade, base, cara, nevoaDe, reservas, chaoPintado, trechos }: EmVoltaDaMalha): RelevoParaPintar {
  const { L, A, H, mat, beira, face, pass, agua, conhecido = null } = M
  const daBase = numeroDoMaterial(base)
  const n = L * A
  const [tinta, rocha, mato] = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)]
  const automatica = new Map<number, number>()
  const pedraDoLugar = (i: number, j: number): number => {
    const [a, b] = [Math.floor(i / QUARTEIRAO), Math.floor(j / QUARTEIRAO)]
    const chave = b * 10_000 + a
    const pronta = automatica.get(chave)
    if (pronta !== undefined) return pronta
    const material = chaoPintado(((a + 0.5) * QUARTEIRAO * grade) / 2, ((b + 0.5) * QUARTEIRAO * grade) / 2)
    automatica.set(chave, material)
    return material
  }
  const daMalha = vivosDe(M)
  // A sala em que o relevo do mestre entra tem pedra dela mesma: ali a do vizinho não some. Longe de toda pedra ninguém pergunta.
  let parada = M.parada
  if (parada.includes(1)) {
    const marcada = new Uint8Array(n)
    cadaPedaco(daMalha, (de, ate) => {
      for (let q = de; q < ate; q += 1) marcada[q] = face[q] === 1 ? 0 : M.parada[q] === 1 ? PAROU_AQUI : reservas[q] === DE_OUTRO ? NA_SALA : 0
    })
    parada = marcada
  }
  const perto = pertoDaPedra(M, daMalha)
  const plantas = comOEmVolta(M)
  const pintar = (q: number): void => {
    const m = mat[q]
    const deOutro = reservas[q] === DE_OUTRO
    if (m !== AUTOMATICO) tinta[q] = m === daBase ? tintaDe(NA_BASE, m) : deOutro ? 0 : tintaDe(NO_CHAO, m)
    if (m === AUTOMATICO && H[q] === 0 && perto[q] === 0) {
      // Longe da pedra nada nasce sozinho, e o que o mestre pôs ali nasce do chão que já está pintado.
      if (plantas !== undefined && temPosta(plantas[q]) && reservas[q] === 0 && agua[q] === 0) mato[q] = pedraDoLugar(q % L, Math.floor(q / L))
      return
    }
    const material = m === AUTOMATICO ? pedraDoLugar(q % L, Math.floor(q / L)) : m
    rocha[q] = material
    if (reservas[q] === 0 && agua[q] === 0) mato[q] = material
  }
  cadaPedaco(daMalha, (de, ate) => {
    for (let q = de; q < ate; q += 1) pintar(q)
  })
  const inteiras = (t: PonteNaMalha | TrechoDePassagem): { comeca: boolean; acaba: boolean } => ('comeca' in t ? { comeca: t.comeca, acaba: t.acaba } : { comeca: true, acaba: true })
  const lances = (trechos?.filter((t) => t.que === 'escada' || t.que === 'rampa') ?? M.passagens).map(({ que, a, b, largura, za, zb }): LanceParaPintar => ({ que: que === 'rampa' ? 'rampa' : 'escada', a, b, largura, za, zb }))
  const pontes = (trechos?.filter((t) => t.que === 'pedra' || t.que === 'corda') ?? M.pontes).map((p): PonteParaPintar => ({ id: p.id, que: p.que === 'corda' ? 'corda' : 'pedra', a: p.a, b: p.b, largura: p.largura, za: p.za, zb: p.zb, ...inteiras(p) }))
  return { L, A, grade, H, tinta, rocha, beira, face, agua, parada, pass, mato, ...(plantas === undefined ? {} : { plantas }), conhecido, lances, pontes, cara, nevoaDe, vivos: daMalha }
}

/** Até onde da pedra em pé a cor dela ainda se vê no chão, em células. */
const DA_PEDRA = 8

/** As células com face por perto: é só nelas, e no que tem altura, que a cor da rocha aparece. */
function pertoDaPedra({ L, A, face }: MalhaDoRelevo, vivos: BlocosVivos): Uint8Array {
  const [linha, tudo] = [new Uint8Array(L * A), new Uint8Array(L * A)]
  const espalhar = (de: Uint8Array, para: Uint8Array, inicio: number, passo: number, n: number): void => {
    let ultima = -Infinity
    for (let k = 0; k < n; k += 1) {
      if (de[inicio + k * passo] === 1) ultima = k
      if (k - ultima <= DA_PEDRA) para[inicio + k * passo] = 1
    }
    ultima = Infinity
    for (let k = n - 1; k >= 0; k -= 1) {
      if (de[inicio + k * passo] === 1) ultima = k
      if (ultima - k <= DA_PEDRA) para[inicio + k * passo] = 1
    }
  }
  cadaPedaco(vivos, (de, ate) => espalhar(face, linha, de, 1, ate - de))
  // De cima para baixo, coluna por coluna de cada bloco vivo com os que emendam embaixo dele.
  const { colunas, linhas, vivo } = vivos
  for (let c = 0; c < colunas; c += 1) {
    for (let l = 0; l < linhas; l += 1) {
      if (vivo[l * colunas + c] === 0) continue
      const comeco = l
      while (l + 1 < linhas && vivo[(l + 1) * colunas + c] === 1) l += 1
      const [j0, j1] = [comeco * LADO_VIVO, Math.min(A, (l + 1) * LADO_VIVO)]
      for (let i = c * LADO_VIVO; i < Math.min(L, (c + 1) * LADO_VIVO); i += 1) espalhar(linha, tudo, j0 * L + i, L, j1 - j0)
    }
  }
  return tudo
}
