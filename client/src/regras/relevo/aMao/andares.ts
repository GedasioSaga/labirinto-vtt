/** OS ANDARES DA MONTANHA, um por um: subir, descer, pôr mais um em cima, tirar, levar para o lado e voltar ao sorteio. Puro. */
import type { AndarDaMao, MontanhaDoRelevo } from '../../../types/mapa/relevo'
import { entre } from '../../cidade/contas'
import { caixaDasDuas, encherVoltas, naCaixa, quantasCelulas, voltasExatas, type CelulasNaCaixa } from '../../formaDoTraco/voltas'
import type { CenaDoRelevo, FeitoNoRelevo } from '../gestos'
import { malhaDoPiso } from '../malha'
import { ANDARES_MAX, metrosDe, TETO } from '../medidas'
import { emContorno, paraDentro, recuoDoAndar } from '../montanha'
import { celulasDaParte, comAndares, semCratera } from './contorno'
import { formaDoId, nadaMudou, porAMudada, semOAndar } from './editar'

const SEM_BOCA = 'Assim a cratera não caberia mais no topo.'
/** Menos que isto de chão, em células, e o andar de cima é só uma ponta de pedra. */
const MENOR_TOPO = 40
/** Quanto o topo estreito se abre, em quadrados, até o andar novo caber em cima dele: o menor que bastar. */
const ABERTURAS = [0, 1, 2, 3, 4, 6, 8, 10] as const
/** Quanto do chão que sobra em volta de cada andar, em quadrados, a montanha pequena cede. Primeiro nada: é nele que a escada pousa. */
const APERTOS = [0, 1, 2] as const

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

/** O topo aberto por igual para os lados, sem passar do chão que o andar de baixo segura. O 1º andar não tem quem o segure: fica como está. */
function topoAberto(m: MontanhaDoRelevo, topo: AndarDaMao, baixo: AndarDaMao | undefined, aperto: number): (quanto: number) => CelulasNaCaixa {
  const dele = encherVoltas(topo.voltas)
  if (baixo === undefined) return () => dele
  const chao = encherVoltas(baixo.voltas)
  const caixa = caixaDasDuas(dele, chao)
  const { dentro } = naCaixa(dele, caixa)
  const ateEle = paraDentro(dentro.map((v) => 1 - v), caixa.L, caixa.A)
  const ateABeira = paraDentro(naCaixa(chao, caixa).dentro, caixa.L, caixa.A)
  const recuo = recuoDoAndar(topo.altura - baixo.altura, m.beira) - aperto
  return (quanto) => (quanto === 0 ? dele : { ...caixa, dentro: dentro.map((v, q) => (v === 1 || (ateEle[q] <= quanto && ateABeira[q] >= recuo) ? 1 : 0)) })
}

/** Mais um andar em cima: o topo encolhido o bastante para caber a face e sobrar chão em volta. No topo estreito, ele se abre ou o andar novo sai mais baixo. */
export function andarEmCima(cena: CenaDoRelevo, id: string): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  if (m === null) return nadaMudou(cena)
  const lista = andaresDa(m)
  const topo = lista[lista.length - 1]
  if (lista.length >= ANDARES_MAX) return nadaMudou(cena, `A montanha já tem ${ANDARES_MAX} andares, que é o máximo.`)
  const debaixo = lista[lista.length - 2]
  const igual = Math.min(TETO - topo.altura, topo.altura - (debaixo?.altura ?? 0))
  if (igual < 1) return nadaMudou(cena, `O topo já está no mais alto (+${TETO}).`)
  for (const aperto of APERTOS) {
    const aberto = topoAberto(m, topo, debaixo, aperto)
    const topos = ABERTURAS.map((quanto) => {
      const chao = aberto(quanto)
      return { quanto, chao, longe: paraDentro(chao.dentro, chao.L, chao.A) }
    })
    // Quanto mais alto o degrau, mais larga a pedra dele: quando nem o topo aberto chega, o andar novo sai mais baixo.
    for (let sobe = igual; sobe >= 1; sobe -= 1) {
      const recuo = recuoDoAndar(sobe, m.beira) - aperto
      for (const { quanto, chao, longe } of topos) {
        const cima = { ...chao, dentro: chao.dentro.map((_, q) => (longe[q] >= recuo ? 1 : 0)) }
        if (quantasCelulas(cima) < MENOR_TOPO) continue
        const deBaixo: readonly AndarDaMao[] = quanto === 0 ? lista : [...lista.slice(0, -1), { ...topo, voltas: voltasExatas(chao), daMao: true }]
        const feito = porAndares(cena, m, [...deBaixo, { voltas: voltasExatas(cima), altura: topo.altura + sobe, daMao: true }])
        if (feito.piso === cena.piso) return feito
        const [antes, agora] = [cena.piso, feito.piso].map((piso) => malhaDoPiso(piso, cena.medida).passagens.length)
        const avisos = [
          ...(quanto > 0 ? ['O topo era estreito e se abriu para o andar novo caber.'] : []),
          ...(sobe < igual ? [`Coube um andar mais baixo, de ${metrosDe(sobe)}.`] : []),
          ...(agora <= antes ? ['Não sobrou chão para a escada dele: abra o andar de baixo, ou puxe uma em Passagem.'] : []),
        ]
        return { ...feito, avisos }
      }
    }
  }
  return nadaMudou(cena, 'O topo é pequeno demais para mais um andar: puxe o contorno dele para fora, ou some chão nele com o pincel.')
}

/** O andar mais alto que cobre este ponto: é ele que o clique põe na mão. Na pedra em pé, é o de baixo dela. */
export function andarNoPonto(m: MontanhaDoRelevo, x: number, y: number): number {
  const lista = andaresDa(m)
  for (let n = lista.length - 1; n > 0; n -= 1) {
    const { i0, j0, L, A, dentro } = celulasDaParte(m, n) ?? { i0: 0, j0: 0, L: 0, A: 0, dentro: new Uint8Array(0) }
    const [i, j] = [Math.floor(x * 2) - i0, Math.floor(y * 2) - j0]
    if (i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1) return n
  }
  return 0
}

export function tirarAndar(cena: CenaDoRelevo, id: string, n: number): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  if (m === null || andaresDa(m)[n] === undefined) return nadaMudou(cena)
  if (andaresDa(m).length < 2) return nadaMudou(cena, 'É o único andar. Para tirar a montanha, use Apagar.')
  const nova = semOAndar(m, n)
  return porAMudada(cena, m, semCratera(m, nova) ? null : nova, SEM_BOCA)
}

/** Esquece o que a mão fez: os andares voltam a sair do sorteio, com a altura e quantos andares ela tem agora. O vulcão volta por `vulcaoAoSorteio`, que refaz a lava e a cinza. */
export function voltarAoSorteio(cena: CenaDoRelevo, id: string): FeitoNoRelevo {
  const m = montanhaDoId(cena, id)
  if (m === null) return nadaMudou(cena)
  const { andaresDaMao: _daMao, ...solta } = m
  if (solta.vulcao === undefined) return porAMudada(cena, m, solta)
  const { bocaDaMao: _boca, partesDaMao: _partes, ...vulcao } = solta.vulcao
  return porAMudada(cena, m, { ...solta, vulcao })
}
