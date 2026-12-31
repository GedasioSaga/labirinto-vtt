import { describe, expect, it } from 'vitest'
import { RECEITAS } from '../../regras/atmosfera/receitas'
import type { MapData, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { criarCalculoDoAlcance } from './alcanceNoCampo'
import type { Casa } from './blocos'
import type { MuralhaDaZona } from './combate'

/**
 * L7 (MUR): o alcance de andar desenhado na batalha (mestre e jogador) conta a Muralha de pé como a prévia do passo e o
 * host: a casa de pedra não entra, e a casa atrás dela só se o desvio couber no que sobra. Dados inventados; 20 x 20
 * casas de 50 px, a Ana no centro da casa (4,4), a Muralha na coluna 6, das linhas 2 a 6.
 */

const GRADE = 50

function token(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: id, x, y, size: 1, image: null }
}

function mapaDaAventura(): MapData {
  return { ...createEmptyMap('mapa-alcance', 'Pátio', 20, 20, GRADE), tokens: [token('ana', 225, 225)] }
}

const COLUNA_6: readonly Casa[] = [2, 3, 4, 5, 6].map((row) => ({ col: 6, row }))
const MURALHA: readonly MuralhaDaZona[] = [{ casas: COLUNA_6, visao: false }]

function tem(casas: readonly Casa[] | null, col: number, row: number): boolean {
  return (casas ?? []).some((casa) => casa.col === col && casa.row === row)
}

describe('alcance de andar com a Muralha (L7, MUR)', () => {
  it('a casa da Muralha não entra; a casa atrás dela só quando o desvio cabe na sobra', () => {
    const calcular = criarCalculoDoAlcance()
    const map = mapaDaAventura()
    const curto = calcular(map, 'ana', 4, MURALHA)
    expect(tem(curto, 5, 4), 'a casa antes da Muralha continua ao alcance').toBe(true)
    expect(tem(curto, 6, 4), 'a casa de pedra não é alcançável').toBe(false)
    expect(tem(curto, 8, 4), 'reto seriam 4 blocos, mas o desvio pela ponta da Muralha passa de 4').toBe(false)
    const longo = calcular(map, 'ana', 10, MURALHA)
    expect(tem(longo, 6, 4), 'a casa de pedra continua fora com sobra grande').toBe(false)
    expect(tem(longo, 8, 4), 'com 10 blocos o desvio cabe').toBe(true)
  })

  it('a Muralha que acaba devolve as casas (o cache não guarda o alcance velho)', () => {
    const calcular = criarCalculoDoAlcance()
    const map = mapaDaAventura()
    expect(tem(calcular(map, 'ana', 4, MURALHA), 6, 4)).toBe(false)
    const depois = calcular(map, 'ana', 4, [])
    expect(tem(depois, 6, 4), 'acabou a Muralha: a casa dela volta ao alcance').toBe(true)
    expect(tem(depois, 8, 4), 'e a casa atrás, a 4 blocos em linha reta').toBe(true)
  })

  it('a neve da atmosfera que dobra o passo encurta as casas, e ligá-la no meio da vez refaz a conta', () => {
    const calcular = criarCalculoDoAlcance()
    const map = mapaDaAventura()
    expect(tem(calcular(map, 'ana', 4, []), 8, 4)).toBe(true)
    const naNeve = calcular({ ...map, atmosferaNaTela: { n: RECEITAS.nevasca.numeros, passo: 2 } }, 'ana', 4, [])
    expect(tem(naNeve, 6, 4), 'duas casas na neve comem os 4 blocos').toBe(true)
    expect(tem(naNeve, 7, 4)).toBe(false)
    expect(tem(calcular(map, 'ana', 4, []), 8, 4), 'passou a neve: volta tudo').toBe(true)
  })
})
