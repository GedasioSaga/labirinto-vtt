import { expect, it } from 'vitest'
import { mulberry32 } from '../../../lib/dados3d/acaso'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { ehModeloDaRegua } from '../regua/comodos'
import { conferirSala } from '../regua/faltas'
import { casaPlanejada, type CasaPlanejada, type PortaDaRua } from './casaPlanejada.fixture'
import { casasComMovel, REGUA_DA_DENSIDADE } from './mobiliaDoComodo'
import { salaDoComodo } from './salaDoComodo'

/*
 * 24/12/2026: o cômodo passou a sair do Mobiliar (`salaDoComodo.ts`), e a régua daqui é a que o dono aprovou lá
 * (`regua/faltas.ts`), em todos os usos. A de densidade de antes (25% a 45%) media o recorte, que hoje só arruma o cômodo
 * que não é um retângulo. Medido em 70 casas: de 55% para 98% dos cômodos sem falta. O texto seguinte é da régua antiga.
 *
 * A RÉGUA DO CÔMODO COM AS ARRUMAÇÕES (20/12/2026). As arrumações das referências (`arrumacoes.ts`: a sala, o quarto,
 * a cozinha...) não leem as peças de apoio nem a quantidade Pouca que `mobiliarOComodo` usa para trazer o cômodo à
 * régua de densidade, e o robô dos móveis da planta (`planta.moveis.robo.test.ts`, 200 sementes) caiu de 96,6% para
 * 92,3% dos cômodos na régua (894 de 11.567 fora; 209 quartos `catreNoCanto` medievais pobres de 8x5 e 9x5 com 18% a
 * 20%, 101 cozinhas `fogoLargo` ricas e 82 jantares `conversa` modernos acima de 45%). Aqui, as casas das 8 primeiras
 * sementes do robô (a mesma porta, as 10 casas de cada): sala, quarto, cozinha e jantar na régua em 95% ou mais.
 */

const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const SEMENTES = 8
/** A meta do robô (P5.1). */
const DENTRO_DA_REGUA = 0.95

/** As 10 casas do robô dos móveis na semente `s` (a mesma ordem de sorteio da porta). */
function casasDoRobo(s: number): (CasaPlanejada | null)[] {
  const sorte = mulberry32(s * 3571)
  const epoca: Epoca = s % 2 === 0 ? 'medieval' : 'moderno'
  const porta = (W: number, H: number): PortaDaRua => {
    const aresta = Math.floor(sorte() * 4)
    const comprimento = aresta % 2 === 0 ? W : H
    return { aresta, casa: 1 + Math.floor(sorte() * (comprimento - 2)) }
  }
  const casas: (CasaPlanejada | null)[] = []
  for (const p of RIQUEZAS) {
    casas.push(casaPlanejada('10x8', 10, 8, porta(10, 8), epoca, p, s))
    casas.push(casaPlanejada('18x12', 18, 12, porta(18, 12), epoca, p, s))
    casas.push(casaPlanejada('31x15', 31, 15, { aresta: 2, casa: 15 }, 'medieval', p, s))
  }
  casas.push(casaPlanejada('31x15 pobre moderno', 31, 15, { aresta: 2, casa: 15 }, 'moderno', 'pobre', s))
  return casas
}

/** A época da casa `i` de `casasDoRobo`: a 31x15 é sempre medieval, e a última, moderna. */
const epocaDaCasa = (s: number, i: number): Epoca => (i === 9 ? 'moderno' : i % 3 === 2 || s % 2 === 0 ? 'medieval' : 'moderno')

/** Os cômodos medidos e os com alguma falta na régua do Mobiliar. */
function medir(casa: CasaPlanejada, epoca: Epoca, fora: string[]): number {
  let n = 0
  for (const cm of casa.aplicada.comodos) {
    const c = casa.planta.comodos[cm.indice]
    const sala = salaDoComodo(casa.aplicada.sala, casa.grade, casa.planta, cm.indice)
    if (sala === null || c.comodo.modelo === null || !ehModeloDaRegua(c.comodo.modelo)) continue
    const dele = new Set(cm.moveis)
    const mapa = { ...casa.mapa, regions: [sala], props: casa.aplicada.moveis.filter((p) => dele.has(p.id)) }
    const faltas = conferirSala({ mapa, salaId: sala.id, modelo: c.comodo.modelo, epoca })
    if (faltas === null) continue
    n += 1
    if (faltas.length > 0) fora.push(`${casa.nome} ${c.comodo.uso}/${cm.arranjo.variante ?? ''} ${c.casas.length} casas: ${faltas.map((f) => f.regra).join('+')}`)
  }
  return n
}

it(`as casas das ${SEMENTES} primeiras sementes do robô dos móveis: os cômodos sem falta na régua do Mobiliar em 95% ou mais`, () => {
  const fora: string[] = []
  let n = 0
  for (let s = 1; s <= SEMENTES; s += 1) for (const [i, casa] of casasDoRobo(s).entries()) if (casa !== null) n += medir(casa, epocaDaCasa(s, i), fora)
  expect(1 - fora.length / Math.max(1, n), `${fora.length} de ${n} fora: ${fora.slice(0, 12).join(' | ')}`).toBeGreaterThanOrEqual(DENTRO_DA_REGUA)
}, 120_000)

/*
 * O JANTAR SEM A SALA DE ESTAR (20/12/2026). O jantar da planta usa o modelo da sala de estar, e o `mesaNoMeio` trocava
 * só as peças: a arrumação da sala (`arrumacaoSala.ts`) rodava no jantar e punha o sofá, o banco de encosto, as
 * poltronas, a lareira do grupo e a esteira (medido em 60 sementes: 389 de 416 jantares com a arrumação da sala,
 * `solar` 164, `modernaPobre` 90, `fogoPobre` 88, `conversa` 47; 11 dos 88 `fogoPobre` e 16 dos 47 `conversa` acima de
 * 45%). Aqui: nenhum jantar com a arrumação da sala nem com peça do grupo da sala; a mesa com as cadeiras fica.
 * `SEMENTES_DO_JANTAR` no ambiente troca as 20 sementes (a medida de 60 é a do relatório).
 */

/** A arrumação da sala de estar e as peças do grupo dela (o assento de frente para o fogo, o fogo e a esteira). */
const ARRUMACOES_DA_SALA = new Set<string>(['fogoPobre', 'solar', 'modernaPobre', 'conversa'])
const DO_GRUPO_DA_SALA = new Set<string>(['sofa', 'poltrona', 'bancoDeEncosto', 'bancoDeTronco', 'lareira', 'lareiraDeCoifa', 'fogueira', 'esteira', 'esteiraDePalha'])
const SEMENTES_PEDIDAS: unknown = import.meta.env.SEMENTES_DO_JANTAR
const SEMENTES_DO_JANTAR = Number(SEMENTES_PEDIDAS ?? 20)

/** A riqueza da casa `i` de `casasDoRobo` (3 por riqueza, na ordem de `RIQUEZAS`, e a 31x15 pobre moderna no fim). */
const riquezaDaCasa = (i: number): PadraoDaZona => RIQUEZAS[Math.floor(i / 3)] ?? 'pobre'

it(`o jantar não herda a sala de estar: mesa e cadeiras, sem sofá, lareira de grupo nem esteira (${SEMENTES_DO_JANTAR} sementes)`, () => {
  const R = REGUA_DA_DENSIDADE
  let jantares = 0
  const semMesa: string[] = []
  const comSala: string[] = []
  const foraDaRegua: string[] = []
  let catres = 0
  const catreFora: string[] = []
  for (let s = 1; s <= SEMENTES_DO_JANTAR; s += 1)
    casasDoRobo(s).forEach((casa, i) => {
      if (casa === null) return
      for (const cm of casa.aplicada.comodos) {
        const c = casa.planta.comodos[cm.indice]
        const d = casasComMovel(cm.recorte, cm.arranjo.pecas).size / c.casas.length
        const fora = d < R.minima || (d > R.maxima && c.casas.length > R.pequenoAte)
        const rotulo = `${casa.nome} ${riquezaDaCasa(i)} s${s} ${c.comodo.uso}/${cm.arranjo.variante ?? ''}/${cm.arranjo.arrumacao ?? 'peca a peca'} ${c.casas.length} casas ${(d * 100).toFixed(0)}%`
        // A medida pedida junto (sem conserto): os quartos `catreEBau` pobres fora da régua.
        if (c.comodo.uso === 'quarto' && cm.arranjo.variante === 'catreEBau' && riquezaDaCasa(i) === 'pobre') {
          catres += 1
          if (fora) catreFora.push(rotulo)
        }
        if (c.comodo.uso !== 'jantar') continue
        jantares += 1
        if (!cm.arranjo.pecas.some((p) => usoDoObjeto(p.tipo)?.papel === 'mesa')) semMesa.push(`${rotulo} faltou ${cm.arranjo.faltou.map((f) => f.tipo ?? f.peca).join('+')}`)
        if (ARRUMACOES_DA_SALA.has(cm.arranjo.arrumacao ?? '') || cm.arranjo.pecas.some((p) => DO_GRUPO_DA_SALA.has(p.tipo))) comSala.push(rotulo)
        if (fora) foraDaRegua.push(rotulo)
      }
    })
  const medida = { jantares, semMesa: semMesa.length, comSala: comSala.length, foraDaRegua: foraDaRegua.length, catres, catreFora: catreFora.length }
  expect({ ...medida, exemplos: comSala.slice(0, 6) }, `${JSON.stringify(medida)} | ${semMesa.slice(0, 8).join(' | ')}`).toMatchObject({ semMesa: 0, comSala: 0, exemplos: [] })
}, 600_000)
