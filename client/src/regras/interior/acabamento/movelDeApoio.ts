import type { TipoMobilia } from '../../../types/map'
import type { Epoca } from '../../../types/mapa/epoca'
import { epocaDoObjeto } from '../../../lib/mobilia/epocaDoObjeto'
import { posicaoValida, type RetanguloGirado } from '../../posicaoValida'
import { blocoDaPegada, casasDoBloco, contextoDaGrade, giroPara, pecaNoMundo, type Colocada, type PecaPosta } from '../colocacao'
import { faixaLivre } from '../faixaLivre'
import { BIT_DO_LADO, LADOS, OPOSTO, type GradeDaSala, type Lado } from '../gradeDaSala'
import { semChegadaNoMundo } from '../salaNoMundo'
import { ehMovelDeApoio } from './superficies'

/*
 * O MÓVEL DE APOIO (22/12/2026, item 15; decisão do contrato): o estábulo, o paiol, o quintal e a cela muitas vezes saem
 * sem mesa nem estante nenhuma, e aí não há onde pôr nada. A sala sem apoio ganha UM, encostado na parede, fora da
 * frente das portas e sem tapar o caminho. Não coube: a sala fica como estava.
 */

/** O que cada modelo ganha, na ordem de tentar. */
const APOIO_DO_MODELO: Readonly<Partial<Record<string, readonly TipoMobilia[]>>> = {
  estabulo: ['prateleiraDeDeposito', 'mesaDeCaixote', 'barrilMesa'],
  paiol: ['prateleiraDeDeposito', 'mesaDeCaixote', 'barrilMesa'],
  quintal: ['mesaDePatio', 'mesa', 'mesaDeCaixote', 'barrilMesa'],
  cela: ['mesinhaDeCela', 'mesaDeCaixote'],
  banheiro: ['armarioDeBanheiro', 'armario', 'criadoMudo'],
}
/** Estas ficam no meio do chão, e não de costas para a parede: senta-se dos dois lados. */
const SOLTAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['mesaDePatio', 'barrilMesa'])
const APOIO_DE_TODOS: readonly TipoMobilia[] = ['aparador', 'mesaQuadrada', 'mesaDeCaixote', 'criadoMudo']

/** O bloco da peça encostada no lado `lado`, a partir de `ao` ao longo da parede e de `fundo` a partir dela. */
function encostada(g: GradeDaSala, tipo: TipoMobilia, lado: Lado, c: number, l: number): Colocada {
  const giro = giroPara('norte', lado)
  const { cw, ch } = blocoDaPegada(tipo, giro)
  return { peca: 'apoio', tipo, pos: { c: lado === 'leste' ? c - cw + 1 : c, l: lado === 'sul' ? l - ch + 1 : l, cw, ch, giro, abraca: lado }, chao: false, chegada: [OPOSTO[lado]], costas: lado }
}

/** O bloco da peça solta, com o canto de cima à esquerda na casa. */
function solta(tipo: TipoMobilia, giro: 0 | 90, c: number, l: number): Colocada {
  return { peca: 'apoio', tipo, pos: { c, l, ...blocoDaPegada(tipo, giro), giro }, chao: false, chegada: LADOS }
}

/** Todas as casas da beira do bloco têm parede lisa naquele lado. */
function comParedeAtras(g: GradeDaSala, col: Colocada, lado: Lado): boolean {
  const { c, l, cw, ch } = col.pos
  const deitada = lado === 'norte' || lado === 'sul'
  for (let k = 0; k < (deitada ? cw : ch); k += 1) {
    const cc = deitada ? c + k : lado === 'oeste' ? c : c + cw - 1
    const ll = deitada ? (lado === 'norte' ? l : l + ch - 1) : l + k
    if ((g.encosto[ll * g.colunas + cc] & BIT_DO_LADO[lado]) === 0) return false
  }
  return true
}

/** As peças, mais o móvel de apoio quando a sala não tem nenhum. */
export function comMovelDeApoio(g: GradeDaSala, pecas: readonly PecaPosta[], o: { readonly modeloId: string; readonly epoca: Epoca; readonly fixos: readonly RetanguloGirado[]; readonly sorte: () => number }): PecaPosta[] {
  if (pecas.length === 0 || pecas.some((q) => ehMovelDeApoio(q.tipo))) return [...pecas]
  const cx = contextoDaGrade(g)
  if (cx === null) return [...pecas]
  const { reservada } = faixaLivre(g)
  // Também o que mora no chão: a mesa não vai para cima da horta nem fica com meio pé no tapete.
  const outras: RetanguloGirado[] = [...pecas, ...o.fixos]
  const antes = semChegadaNoMundo(g, pecas)
  const tipos = (APOIO_DO_MODELO[o.modeloId] ?? APOIO_DE_TODOS).filter((tipo) => epocaDoObjeto(tipo) === 'ambas' || epocaDoObjeto(tipo) === o.epoca)
  for (const tipo of tipos) {
    const lugares: { readonly peca: PecaPosta; readonly nota: number }[] = []
    const candidatos: Colocada[] = []
    for (let l = 0; l < g.linhas; l += 1)
      for (let c = 0; c < g.colunas; c += 1) {
        const i = l * g.colunas + c
        if (g.dentro[i] === 0) continue
        if (SOLTAS.has(tipo)) candidatos.push(solta(tipo, 0, c, l), solta(tipo, 90, c, l))
        else for (const lado of LADOS) if ((g.encosto[i] & BIT_DO_LADO[lado]) !== 0) candidatos.push(encostada(g, tipo, lado, c, l))
      }
    for (const col of candidatos) {
      const casas = casasDoBloco(g, col.pos)
      if (casas === null || casas.some((i) => g.dentro[i] === 0 || reservada[i] === 1 || g.ocupada[i] === 1) || (col.costas !== undefined && !comParedeAtras(g, col, col.costas))) continue
      const peca = pecaNoMundo(g, col)
      if (posicaoValida(peca, { ...cx, outras }).ok) lugares.push({ peca, nota: o.sorte() })
    }
    lugares.sort((a, b) => a.nota - b.nota)
    for (const { peca } of lugares) if (semChegadaNoMundo(g, [...pecas, peca]) <= antes) return [...pecas, peca]
  }
  return [...pecas]
}
