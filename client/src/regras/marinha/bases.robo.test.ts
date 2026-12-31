import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { obstaculosDeObjeto } from '../../lib/obstaculosDeObjeto'
import type { MapData, TipoMobilia } from '../../types/map'
import { ESTADOS_DA_BASE, JEITOS_DA_BASE, TAMANHOS_DA_BASE, TIPOS_DE_BASE, type EntradaDaBase, type EscolhasDaBase, type JeitoDaBase, type TipoDeBase } from '../../types/mapa/marinha'
import { caixasSeTocam, dentroDoContorno, type Caixa, type Ponto } from '../cidade/contas'
import { ESCOLHAS_DE_FABRICA } from './escolhas'
import { baseMexida } from './marca'
import { comABase } from './montar'
import { plantaDaBase } from './planta'
import { semABase } from './tirar'
import { semCaminho } from './vistoria'

/**
 * O ROBÔ DAS BASES DA MARINHA: 60 sementes de cada tipo, passando por todos os jeitos, tamanhos, estados e lados do portão. Do portão se chega a pé
 * a cada porta e a cada escada; todo prédio tem saída para fora; nenhum prédio nasce por cima de outro, e nada que barra, dentro de outra coisa que
 * barra. A terra e o cais não passam da beira do terreno. Uma de cada jeito também sobe ao mapa em que o mestre já tem coisa: o que é dele fica igual, e Tirar devolve o mapa de antes.
 */

const SEMENTES = 60
const GRADE = 50
/** O que é feito para encostar ou ficar por cima: a muralha entra na torre, o canhão fica na plataforma, e o pórtico, sobre o caminho. */
const ENCAIXAM: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['muralhaReta', 'muralhaQuina', 'muralhaTorre', 'muralhaPortao', 'portaoDaBase', 'bateriaEmArco', 'porticoDeEntrada', 'ponteLevadica'])

const daPlanta = (contorno: readonly { readonly x: number; readonly y: number }[]): Ponto[] => contorno.map(({ x, y }) => [x, y])

function escolhasDa(tipo: TipoDeBase, i: number): EscolhasDaBase {
  const jeitos: readonly JeitoDaBase[] = JEITOS_DA_BASE[tipo]
  return {
    ...ESCOLHAS_DE_FABRICA, tipo, jeito: jeitos[i % jeitos.length], semente: 1000 + i * 37, tamanho: TAMANHOS_DA_BASE[Math.floor(i / jeitos.length) % TAMANHOS_DA_BASE.length], estado: ESTADOS_DA_BASE[i % ESTADOS_DA_BASE.length],
    entorno: i % 4 === 3 ? 'terra' : 'mar', entrada: (i % 4) as EntradaDaBase, // as: o resto por 4 é um dos quatro lados
  }
}

function defeitos(escolhas: EscolhasDaBase): string[] {
  const planta = plantaDaBase(escolhas)
  const erros = semCaminho(planta).map((p) => `sem caminho até ${p.map((n) => n.toFixed(1)).join(', ')}`)
  if (planta.terra?.flat().some(([x, y]) => x < 0 || y < 0 || x > planta.largura || y > planta.altura) === true) erros.push('terra ou cais para fora do terreno')
  const noChao = planta.predios.filter((p) => p.andar === undefined)
  for (const [i, p] of noChao.entries()) {
    const [[x0, y0], [x1, y1]] = [p.de, p.ate]
    if (!p.portas.some(({ em: [x, y] }) => Math.min(Math.abs(x - x0), Math.abs(x - x1), Math.abs(y - y0), Math.abs(y - y1)) < 0.05)) erros.push(`${p.tipo} sem porta para fora`)
    const caixa: Caixa = [x0, y0, x1, y1]
    if (noChao.slice(i + 1).some((q) => caixasSeTocam(caixa, [q.de[0], q.de[1], q.ate[0], q.ate[1]]))) erros.push(`${p.tipo} por cima de outro prédio`)
  }
  const props = planta.objetos.filter((o) => o.andar === undefined && !ENCAIXAM.has(o.tipo))
    .map((o, i) => ({ ...criarMovel(o.tipo, { x: o.em[0] * GRADE, y: o.em[1] * GRADE }, GRADE, `o${i}`), width: o.lados[0] * GRADE, height: o.lados[1] * GRADE, rotation: o.giro, ...(o.versao === undefined ? {} : { mobiliaVersao: o.versao }) }))
  const solidos = obstaculosDeObjeto(props, GRADE, 0)
  for (const [i, a] of solidos.entries()) {
    for (const b of solidos.slice(i + 1)) {
      if (a.contorno.some((p) => dentroDoContorno(daPlanta(b.contorno), p.x, p.y)) || dentroDoContorno(daPlanta(a.contorno), b.prop.x, b.prop.y)) erros.push(`${a.prop.mobilia} em cima de ${b.prop.mobilia}`)
    }
  }
  return erros
}

/** Um mapa em que o mestre já tem um armário, uma árvore e um lago. */
const doMestre: MapData = {
  ...createEmptyMap('ocupado', 'Ocupado', 200, 170, GRADE),
  props: [criarMovel('armario', { x: 5000, y: 4200 }, GRADE, 'armario')],
  carimbos: [{ id: 'arvore', tipo: 'copa-redonda', x: 5300, y: 4500, tamanho: 150, giro: 0 }],
}

describe('as bases da Marinha', () => {
  it.each(TIPOS_DE_BASE)('%s: 60 sementes sem porta presa, sem prédio fechado e sem nada em cima de nada; no mapa, não toca no que é do mestre e sai inteira', (tipo) => {
    const ruins = Array.from({ length: SEMENTES }, (_, i) => escolhasDa(tipo, i)).flatMap((e) => defeitos(e).map((erro) => `${e.jeito} ${e.tamanho} ${e.estado} ${e.semente}: ${erro}`))
    expect(ruins).toEqual([])

    for (const jeito of JEITOS_DA_BASE[tipo] as readonly JeitoDaBase[]) { // as: a lista de cada tipo é um pedaço da de todos
      const escolhas: EscolhasDaBase = { ...ESCOLHAS_DE_FABRICA, tipo, jeito, semente: 77 }
      let n = 0
      const posta = comABase(doMestre, 0, escolhas, plantaDaBase(escolhas), { x: 5000, y: 4200 }, () => `id-${(n += 1)}`)
      if (posta === null) throw new Error(`${jeito} não coube`)
      expect(posta.map.props[0], jeito).toBe(doMestre.props[0])
      expect(posta.map.carimbos?.[0], jeito).toBe(doMestre.carimbos?.[0])
      expect(baseMexida(posta.map, posta.base), jeito).toBe(false)
      const depois = semABase(posta.map, posta.base)
      expect([depois.props, depois.carimbos, depois.walls, depois.regions, depois.basesDaMarinha ?? []], jeito).toEqual([doMestre.props, doMestre.carimbos, [], [], []])
    }
  }, 300_000)
})
