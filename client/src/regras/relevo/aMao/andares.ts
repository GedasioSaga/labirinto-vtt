/** OS ANDARES DA MONTANHA, um por um: subir, descer, pôr mais um em cima, tirar, levar para o lado e voltar ao sorteio. Puro. */
import type { AndarDaMao, MontanhaDoRelevo } from '../../../types/mapa/relevo'
import { entre } from '../../cidade/contas'
import { encherVoltas, quantasCelulas, voltasExatas } from '../../formaDoTraco/voltas'
import type { CenaDoRelevo, FeitoNoRelevo } from '../gestos'
import { ANDARES_MAX, TETO } from '../medidas'
import { emContorno, paraDentro, recuoDoAndar } from '../montanha'
import { comAndares, semCratera } from './contorno'
import { formaDoId, nadaMudou, porAMudada, semOAndar } from './editar'

const SEM_BOCA = 'Assim a cratera não caberia mais no topo.'
/** Menos que isto de chão, em células, e o andar de cima é só uma ponta de pedra. */
const MENOR_TOPO = 40

const montanhaDoId = (cena: CenaDoRelevo, id: string): MontanhaDoRelevo | null => {
  const f = formaDoId(cena.piso, id)
  return f?.tipo === 'montanha' ? f : null
}
export const andaresDa = (m: MontanhaDoRelevo): readonly AndarDaMao[] => emContorno(m).andaresDaMao ?? []

const porAndares = (cena: CenaDoRelevo, m: MontanhaDoRelevo, lista: AndarDaMao[]): FeitoNoRelevo => {
  const nova = comAndares(m, lista)
  return porAMudada(cena, m, semCratera(m, nova) ? null : nova, SEM_BOCA)
}

/** Até onde a altura de um andar vai: acima do de baixo, e com os de cima (que vão junto) ainda abaixo do teto. */
export function limitesDoAndar(m: MontanhaDoRelevo, n: number): readonly [number, number] {
  const lista = andaresDa(m)
  const [baixo, topo] = [lista[n - 1]?.altura ?? 0, lista[lista.length - 1].altura]
  return [baixo + 1, TETO - (topo - lista[n].altura)]
}

/** A altura de um andar. Os de cima sobem e descem junto: o degrau entre eles não muda. */
export function alturaDoAndar(cena: CenaDoRelevo, id: string, n: number, altura: number): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  const antes = m === null ? undefined : andaresDa(m)[n]
  if (m === null || antes === undefined) return nadaMudou(cena)
  const passo = entre(Math.round(altura), ...limitesDoAndar(m, n)) - antes.altura
  return passo === 0 ? nadaMudou(cena) : porAndares(cena, m, andaresDa(m).map((a, k) => (k < n ? a : { ...a, altura: a.altura + passo, daMao: true })))
}

/** Mais um andar em cima: o topo encolhido o bastante para caber a face e sobrar chão em volta. */
export function andarEmCima(cena: CenaDoRelevo, id: string): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  if (m === null) return nadaMudou(cena)
  const lista = andaresDa(m)
  const topo = lista[lista.length - 1]
  if (lista.length >= ANDARES_MAX) return nadaMudou(cena, `A montanha já tem ${ANDARES_MAX} andares, que é o máximo.`)
  const sobe = Math.min(TETO - topo.altura, topo.altura - (lista[lista.length - 2]?.altura ?? 0))
  if (sobe < 1) return nadaMudou(cena, `O topo já está no mais alto (+${TETO}).`)
  const chao = encherVoltas(topo.voltas)
  const longe = paraDentro(chao.dentro, chao.L, chao.A)
  const recuo = recuoDoAndar(sobe, m.beira)
  const cima = { ...chao, dentro: chao.dentro.map((_, q) => (longe[q] >= recuo ? 1 : 0)) }
  if (quantasCelulas(cima) < MENOR_TOPO) return nadaMudou(cena, 'O topo é pequeno demais para mais um andar: puxe o contorno dele para fora.')
  return porAndares(cena, m, [...lista, { voltas: voltasExatas(cima), altura: topo.altura + sobe, daMao: true }])
}

export function tirarAndar(cena: CenaDoRelevo, id: string, n: number): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  if (m === null || andaresDa(m)[n] === undefined) return nadaMudou(cena)
  if (andaresDa(m).length < 2) return nadaMudou(cena, 'É o único andar. Para tirar a montanha, use Apagar.')
  const nova = semOAndar(m, n)
  return porAMudada(cena, m, semCratera(m, nova) ? null : nova, SEM_BOCA)
}

/** Esquece o que a mão fez: os andares voltam a sair do sorteio, com a altura e quantos andares ela tem agora. */
export function voltarAoSorteio(cena: CenaDoRelevo, id: string): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  if (m === null) return nadaMudou(cena)
  const { andaresDaMao: _daMao, ...solta } = m
  if (solta.vulcao === undefined) return porAMudada(cena, m, solta)
  const { bocaDaMao: _boca, ...vulcao } = solta.vulcao
  return porAMudada(cena, m, { ...solta, vulcao })
}
