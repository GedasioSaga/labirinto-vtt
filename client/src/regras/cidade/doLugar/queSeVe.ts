/**
 * O QUINTAL QUE SE VÊ: o da cidade, sem a planta que o mestre tirou dali (`marcas.ts`) e sem as plantas em volta, se ele as tirou. Só some o
 * que nasceu sozinho: a planta que ele pôs à mão fica, mesmo em cima da marca. O bloco que nada perdeu é o MESMO objeto, e o desenho só
 * refaz os outros. Pura.
 */
import type { BlocoDaCaverna } from '../../../types/mapa/caverna'
import type { BlocoDoQuintal, CidadeDoMapa } from '../../../types/mapa/cidade'
import type { TiradoDaCidade } from '../../../types/mapa/tiradoDaCidade'
import { doConstrutor, MAIOR_TAMANHO, nomeNoMapa } from '../../construtor/quintal'
import type { ConstrutorNoMapa } from '../../construtor/tiposDoArquivo'
import { blocoCom, lerBlocoDoQuintal, type PecaDoQuintal } from '../blocoDoQuintal'
import { LARGURA_DO_CAMPO } from '../campo'
import { caixaDosPontos, dentroDoContorno, pontoMaisPerto, type Caixa, type Ponto } from '../contas'
import { GRUPOS_DO_LUGAR, grupoDaPeca, PLANTAS_EM_VOLTA } from './grupos'
import { codigoEm, FICA, TIRADA } from './marcas'

export type CidadeQueSeVe = Pick<CidadeDoMapa, 'quintal' | 'bairros' | 'tirado' | 'construtor'>
type NoLugar = (x: number, y: number) => boolean

const VOLTA = Math.PI * 2
const MAIOR_BYTE = 255
/** A peça como o bloco a guarda: o lugar e o tamanho em centésimos, o giro em 256 partes da volta. */
export const chaveDaPeca = (peca: string, { x, y, giro, tam }: { readonly x: number; readonly y: number; readonly giro: number; readonly tam: number }): string =>
  [peca, Math.round(x * 100), Math.round(y * 100), Math.round(((((giro % VOLTA) + VOLTA) % VOLTA) / VOLTA) * (MAIOR_BYTE + 1)) % (MAIOR_BYTE + 1), Math.min(MAIOR_BYTE, Math.round(tam * 100))].join('|')

const SEM_MAO: ReadonlyMap<string, number> = new Map()
const dele = new WeakMap<ConstrutorNoMapa, ReadonlyMap<string, number>>()
/** As plantas e as peças que o mestre pôs, e quantas de cada: nenhuma marca do lugar as leva. */
export function daMao({ construtor }: Pick<CidadeQueSeVe, 'construtor'>): ReadonlyMap<string, number> {
  if (construtor === undefined) return SEM_MAO
  let quantas = dele.get(construtor)
  if (quantas === undefined) {
    const conta = new Map<string, number>()
    for (const p of doConstrutor(construtor).plantas) {
      const nome = nomeNoMapa(p.peca)
      const chave = nome === null ? '' : chaveDaPeca(nome, { ...p, tam: Math.min(MAIOR_TAMANHO, p.tam) })
      conta.set(chave, (conta.get(chave) ?? 0) + 1)
    }
    quantas = conta
    dele.set(construtor, quantas)
  }
  return quantas
}

const noEntorno = (p: readonly Ponto[], caixa: Caixa) => (x: number, y: number, folga: number): boolean => x >= caixa[0] - folga && y >= caixa[1] - folga && x <= caixa[2] + folga && y <= caixa[3] + folga && (folga === 0 ? dentroDoContorno(p, x, y) : dentroDoContorno(p, x, y) || pontoMaisPerto([...p, p[0]], x, y).d <= folga)
/** Onde as plantas em volta saíram: fora de todo bairro e, no botão de um bairro só, até onde vai o campo dele. `null` = em lugar nenhum. */
function emVoltaDe({ bairros, tirado }: CidadeQueSeVe): NoLugar | null {
  const de = tirado?.emVolta
  if (de === undefined) return null
  const todos = bairros.map((b) => ({ id: b.id, perto: noEntorno(b.contorno, caixaDosPontos(b.contorno)) }))
  const estes = de === 'cidade' ? null : todos.filter(({ id }) => de.includes(id))
  return (x, y) => !todos.some(({ perto }) => perto(x, y, 0)) && (estes === null || estes.some(({ perto }) => perto(x, y, LARGURA_DO_CAMPO)))
}
const entornos = new WeakMap<CidadeDoMapa['bairros'], { readonly de: TiradoDaCidade['emVolta']; readonly onde: NoLugar | null }>()
function emVoltaGuardado(cidade: CidadeQueSeVe): NoLugar | null {
  const de = cidade.tirado?.emVolta
  let pronto = entornos.get(cidade.bairros)
  if (pronto === undefined || pronto.de !== de) {
    pronto = { de, onde: emVoltaDe(cidade) }
    entornos.set(cidade.bairros, pronto)
  }
  return pronto.onde
}

const porLugar = new WeakMap<readonly BlocoDaCaverna[], ReadonlyMap<string, BlocoDaCaverna>>()
function blocosDaMarca(lista: readonly BlocoDaCaverna[] | undefined): ReadonlyMap<string, BlocoDaCaverna> | undefined {
  if (lista === undefined) return undefined
  let mapa = porLugar.get(lista)
  if (mapa === undefined) {
    mapa = new Map(lista.map((b) => [b.id, b]))
    porLugar.set(lista, mapa)
  }
  return mapa
}

interface Filtrado {
  readonly marcas: readonly (BlocoDaCaverna | undefined)[]
  readonly emVolta: NoLugar | null
  /** `null` = não sobrou peça nenhuma. */
  readonly bloco: BlocoDoQuintal | null
}
const doBloco = new WeakMap<BlocoDoQuintal, Filtrado>()

function semOsTirados(bloco: BlocoDoQuintal, sai: (p: PecaDoQuintal) => boolean): BlocoDoQuintal | null {
  const pecas = lerBlocoDoQuintal(bloco)
  const ficam = pecas.filter((p) => !sai(p))
  if (ficam.length === pecas.length) return bloco
  return ficam.length === 0 ? null : blocoCom(bloco.id, ficam)
}

function filtrar(cidade: CidadeQueSeVe, tirado: TiradoDaCidade, sempre: NoLugar | undefined): readonly BlocoDoQuintal[] {
  const emVolta = emVoltaGuardado(cidade)
  // A que ele mudou só de tamanho tem uma irmã do lugar no mesmo ponto: fica uma para cada que ele pôs.
  const ficam = new Map(daMao(cidade))
  const listas = GRUPOS_DO_LUGAR.map((g) => blocosDaMarca(tirado[g]))
  const sai = (p: PecaDoQuintal): boolean => {
    const grupo = grupoDaPeca(p)
    if (grupo === null || sempre?.(p.x, p.y) === true) return false
    const codigo = codigoEm(tirado, grupo, p.x, p.y)
    if (codigo !== TIRADA && (codigo === FICA || emVolta === null || !PLANTAS_EM_VOLTA.has(grupo) || !emVolta(p.x, p.y))) return false
    if (p.tipo !== 'objeto') return true
    const chave = chaveDaPeca(p.peca, p)
    const quantas = ficam.get(chave) ?? 0
    if (quantas > 0) ficam.set(chave, quantas - 1)
    return quantas === 0
  }
  let mudou = false
  const blocos = cidade.quintal.flatMap((bloco) => {
    // O bloco da marca tem o lado e o nome do bloco do quintal.
    const marcas = listas.map((l) => l?.get(bloco.id))
    if (emVolta === null && marcas.every((m) => m === undefined)) return [bloco]
    const antes = doBloco.get(bloco)
    let depois = antes?.bloco
    if (sempre !== undefined) depois = semOsTirados(bloco, sai)
    else if (antes === undefined || depois === undefined || antes.emVolta !== emVolta || antes.marcas.some((m, k) => m !== marcas[k])) {
      const novo = semOsTirados(bloco, sai)
      // A marca andou, mas aqui saem as mesmas peças: o bloco continua o de antes.
      depois = novo !== null && antes?.bloco?.p === novo.p ? antes.bloco : novo
      doBloco.set(bloco, { marcas, emVolta, bloco: depois })
    }
    if (depois !== bloco) mudou = true
    return depois === null ? [] : [depois]
  })
  return mudou ? blocos : cidade.quintal
}

const daCidade = new WeakMap<CidadeQueSeVe, readonly BlocoDoQuintal[]>()
/** `sempre` = os lugares em que a planta continua, mesmo tirada: é como a mesa vê a zona oculta (`lib/nevoa/semOsTirados.ts`). */
export function quintalQueSeVe(cidade: CidadeQueSeVe, sempre?: NoLugar): readonly BlocoDoQuintal[] {
  const { tirado } = cidade
  if (tirado === undefined) return cidade.quintal
  if (sempre !== undefined) return filtrar(cidade, tirado, sempre)
  let pronto = daCidade.get(cidade)
  if (pronto === undefined) {
    pronto = filtrar(cidade, tirado, undefined)
    daCidade.set(cidade, pronto)
  }
  return pronto
}
