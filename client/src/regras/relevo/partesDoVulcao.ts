/** O QUE NASCEU COM O VULCÃO (a cinza, os rios e o lago de lava) e anda e sai junto dele, e o cadeado que vale para tudo isso. Puro. */
import type { AlturasDoPiso, FormaDoRelevo, LagoDoRelevo, ManchaDeCelulas, MontanhaDoRelevo } from '../../types/mapa/relevo'
import type { MedidaDaMalha } from '../caverna/malha'
import { ruido } from '../caverna/ruido'
import { comprimento, entre, sorte, type Ponto } from '../cidade/contas'
import { celula, gravarMancha } from './celulas'
import { degrausDaMontanha } from './montanha'

/** As formas dele que ainda estão no andar: o mestre pode ter apagado um rio à mão. */
export function partesNoAndar({ formas }: Pick<AlturasDoPiso, 'formas'>, { vulcao }: Pick<MontanhaDoRelevo, 'vulcao'>): FormaDoRelevo[] {
  return vulcao === undefined ? [] : formas.filter((f) => vulcao.partes.includes(f.id))
}

/** As águas do mapa que são a lava dele. */
export const aguasDoVulcao = (piso: Pick<AlturasDoPiso, 'formas'>, m: Pick<MontanhaDoRelevo, 'vulcao'>): string[] =>
  partesNoAndar(piso, m).flatMap((f) => (f.tipo === 'rio' || f.tipo === 'lago' ? [f.agua] : []))

/** As manchas são de meio em meio quadrado: o vulcão anda nesse passo, para a lava não sair do lugar dela. */
export const passoDoVulcao = (v: number): number => Math.round(v * 2) / 2

/** O vulcão de que esta forma é parte; `undefined` = ela é solta. */
export const vulcaoDaParte = ({ formas }: Pick<AlturasDoPiso, 'formas'>, id: string): MontanhaDoRelevo | undefined =>
  formas.find((f): f is MontanhaDoRelevo => f.tipo === 'montanha' && f.vulcao?.partes.includes(id) === true)

/** O mestre mexeu nesta parte à mão: refazer o vulcão não a troca. */
export const daMaoNoVulcao = ({ vulcao }: Pick<MontanhaDoRelevo, 'vulcao'>, id: string): boolean => vulcao?.partesDaMao?.includes(id) === true

/** O cadeado do vulcão vale para o que nasceu com ele. */
export const estaTrancada = (piso: Pick<AlturasDoPiso, 'formas'>, id: string): boolean => piso.formas.some((f) => f.id === id && f.trancada === true) || vulcaoDaParte(piso, id)?.trancada === true
export const RECADO_DO_CADEADO = 'Esta forma está trancada. Destranque para mudar.'
export const PARTE_TRANCADA = 'Uma parte deste vulcão está trancada. Destranque a parte para mudar o vulcão inteiro.'

/** Por que esta forma não sai do lugar nem do mapa; `null` = ela sai. A parte trancada segura o vulcão inteiro: sem ela, ele se partiria. */
export function oQueSegura(piso: Pick<AlturasDoPiso, 'formas'>, id: string): string | null {
  if (estaTrancada(piso, id)) return RECADO_DO_CADEADO
  const f = piso.formas.find((v) => v.id === id)
  return f?.tipo === 'montanha' && partesNoAndar(piso, f).some((parte) => parte.trancada === true) ? PARTE_TRANCADA : null
}

// ---------------------------------------------------------------- a cinza

const NO_MAXIMO = 1.45

/**
 * O campo de cinza: borda torta, uma língua comprida para onde o vento levou, e manchas soltas depois dela. Cai em tudo: na Sala, na casa e na
 * água a tinta do relevo não aparece, e um buraco com a forma delas contaria o que há ali. O desenho é preso à montanha, e anda com ela.
 */
export function campoDeCinza({ x, y, raio, semente, vulcao }: MontanhaDoRelevo, { L, A }: MedidaDaMalha): ManchaDeCelulas | null {
  const alcance = (vulcao?.cinza ?? 0) * raio
  if (alcance <= 0) return null
  const vento = sorte(semente, 71) * Math.PI * 2
  const longe = alcance * NO_MAXIMO
  const celulas: number[] = []
  for (let j = Math.max(0, Math.floor((y - longe) * 2)); j < Math.min(A, (y + longe) * 2); j += 1) {
    for (let i = Math.max(0, Math.floor((x - longe) * 2)); i < Math.min(L, (x + longe) * 2); i += 1) {
      const [dx, dy] = [(i + 0.5) / 2 - x, (j + 0.5) / 2 - y]
      const lingua = Math.max(0, Math.cos(Math.atan2(dy, dx) - vento)) ** 4 * 0.24
      const d = comprimento(dx, dy) / alcance - lingua
      const torta = ruido(dx * 0.16 + semente, dy * 0.16) * 0.2 + ruido(dx * 0.6, dy * 0.6 + semente) * 0.06
      if (d < 0.86 + torta || (d < 1.12 && ruido(dx * 0.34 + 50, dy * 0.34 + semente) > 0.46)) celulas.push(celula(i, j))
    }
  }
  return gravarMancha(celulas)
}

/** A boca inteira: o lago fica só com o chão dela, e a pedra da borda aparece em volta. */
export function bocaEmCelulas(m: MontanhaDoRelevo, { L, A }: MedidaDaMalha): ManchaDeCelulas | null {
  const d = degrausDaMontanha(m)
  if (d.boca === undefined) return null
  const celulas: number[] = []
  for (let j = 0; j < d.A; j += 1) for (let i = 0; i < d.L; i += 1) if (d.boca[j * d.L + i] === 1 && d.i0 + i >= 0 && d.j0 + j >= 0 && d.i0 + i < L && d.j0 + j < A) celulas.push(celula(d.i0 + i, d.j0 + j))
  return gravarMancha(celulas)
}

/** O lago de volta à boca inteira: quem corta de novo o que uma Sala cobre é a conta do mapa. */
export function lagoNaBoca({ pintado: _antes, ...lago }: LagoDoRelevo, m: MontanhaDoRelevo, medida: MedidaDaMalha): LagoDoRelevo {
  const boca = bocaEmCelulas(m, medida)
  return boca === null ? lago : { ...lago, celulas: boca }
}

// ---------------------------------------------------------------- levar de lugar

/** O passo pedido, até a cratera encostar na borda do mapa: fora dele a lava não tem onde ficar. */
export function passoQueCabe(m: MontanhaDoRelevo, { L, A }: MedidaDaMalha, dx: number, dy: number): Ponto {
  const { boca = new Uint8Array(0), i0, j0, L: largo } = degrausDaMontanha(m)
  const [colunas, linhas]: [number[], number[]] = [[], []]
  for (let q = 0; q < boca.length; q += 1) {
    if (boca[q] === 0) continue
    colunas.push(i0 + (q % largo))
    linhas.push(j0 + Math.floor(q / largo))
  }
  const cabe = (passo: number, dela: readonly number[], lado: number): number => {
    const [primeira, ultima] = dela.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity])
    return entre(passoDoVulcao(passo), Math.min(0, -primeira / 2), Math.max(0, (lado - 1 - ultima) / 2))
  }
  return [cabe(dx, colunas, L), cabe(dy, linhas, A)]
}
