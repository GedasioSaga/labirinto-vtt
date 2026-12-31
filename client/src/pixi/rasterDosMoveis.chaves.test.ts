import { describe, expect, it } from 'vitest'
import type { TipoMobilia } from '../types/map'
import { LUGARES_DE_MATERIAL } from '../texturas/meioTermo/materiais'
import { ehMovelDaArteNova } from '../lib/mobilia/doMovelDaArteNova/moveis'
import { ehMovelDeImagem, TIPOS_DE_IMAGEM } from '../lib/mobilia/moveisDeImagem'
import {
  chaveDaPlanta,
  chaveDesenhada,
  chaveDoMovel,
  desvioDaSombraDaPeca,
  giroDaImagem,
  LADO_MAXIMO_DA_IMAGEM,
  NIVEL_MAXIMO,
  nivelDeResolucao,
  parteParadaDoMovel,
  PASSO_DA_CURVA,
  PASSO_DA_FLECHA,
  PASSO_DAS_CASAS,
  PIXELS_MAXIMOS_EM_LADRILHOS,
  SEMENTES,
  subidaDoVaporNaTresQuartos,
  textoDaChave,
  type MovelParaImagem,
} from './rasterDosMoveis'

/**
 * Caracterização (Fase 3, 11/12/2026): as chaves das imagens dos móveis, para
 * todo tipo com desenho, nas duas vistas e em dois níveis, gravadas no código
 * de antes do corte (o hash do resultado inteiro). As chaves saíram para
 * `moveis/chaveDoMovel.ts` e `moveis/chaveDesenhada.ts`.
 */

async function hash(texto: string): Promise<string> {
  const resumo = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** O resultado, ou a mensagem do erro (o erro também é comportamento). */
function tentar<T>(conta: () => T): T | string {
  try {
    return conta()
  } catch (e) {
    return `erro: ${e instanceof Error ? e.message : String(e)}`
  }
}

// Os móveis de imagem (20/12/2026, `moveis/chaveDeImagem.ts`) ficam fora do hash: a chave do Atual os recusa (o teste
// abaixo prende isso), e sem eles o hash é o de antes. Os da arte nova (22/12/2026) também: o hash prova que a chave de
// nenhum móvel de antes mudou.
const TIPOS = Object.keys(LUGARES_DE_MATERIAL)
  .filter((t): t is TipoMobilia => t in LUGARES_DE_MATERIAL)
  .filter((t) => !ehMovelDeImagem(t) && !ehMovelDaArteNova(t))

function moveisDoTipo(tipo: TipoMobilia): MovelParaImagem[] {
  return [
    { width: 50, height: 50, mobilia: tipo },
    { id: 'p1', width: 120, height: 45, rotation: 90, mobilia: tipo, mobiliaCurva: 30, mobiliaCor: '#5f4532' },
    { id: 'p2', width: 37, height: 260, rotation: 200, mobilia: tipo, mobiliaCurva: -2, mobiliaVista: 'lado' },
  ]
}

describe('rasterDosMoveis: as chaves de antes do corte', () => {
  it('as constantes da chave não mudam', () => {
    expect([NIVEL_MAXIMO, PASSO_DAS_CASAS, PASSO_DA_CURVA, PASSO_DA_FLECHA, SEMENTES, LADO_MAXIMO_DA_IMAGEM, PIXELS_MAXIMOS_EM_LADRILHOS]).toEqual([3, 0.1, 5, 0.02, 1000, 1024, 1048576])
  })

  it('a chave de cada tipo, nas duas vistas e em dois níveis, é a mesma de antes', async () => {
    expect(TIPOS.length).toBeGreaterThan(20)
    const linhas: string[] = []
    const contagem = { chaves: 0, erros: 0 }
    for (const tipo of TIPOS) {
      for (const [i, movel] of moveisDoTipo(tipo).entries()) {
        for (const vista of [undefined, 'tres-quartos'] as const) {
          for (const [escala, densidade] of [[1, 1], [2, 1.5]]) {
            const chave = tentar(() => chaveDoMovel(movel, escala, densidade, vista))
            const texto = chave === null || typeof chave === 'string' ? chave : textoDaChave(chave)
            if (typeof texto === 'string') contagem[texto.startsWith('erro') ? 'erros' : 'chaves'] += 1
            linhas.push(JSON.stringify([tipo, i, vista ?? 'de-cima', escala, texto, tentar(() => chaveDesenhada(movel, escala, densidade, vista)), tentar(() => chaveDaPlanta(movel, escala, densidade, vista))]))
          }
        }
        linhas.push(JSON.stringify([tipo, i, tentar(() => giroDaImagem(movel)), tentar(() => desvioDaSombraDaPeca(movel, 0)), tentar(() => desvioDaSombraDaPeca(movel, 1)), tentar(() => subidaDoVaporNaTresQuartos(movel)), tentar(() => parteParadaDoMovel(movel) ?? 'nada'), tentar(() => parteParadaDoMovel(movel, 'tres-quartos') ?? 'nada')]))
      }
    }
    linhas.push(JSON.stringify([0.3, 1, 1.2, 2.5, 4].map((e) => nivelDeResolucao(e, 1.25))))
    expect(linhas.length).toBe(TIPOS.length * 3 * 5 + 1)
    // A leva de 14/12/2026 entrou no fim da tabela: sem ela a conta dá as 5748 chaves e o hash de antes (494b9b6c…8852e6).
    // A leva de 15/12/2026 entrou no meio da tabela, cada tipo no grupo dele: sem as duas levas (as 47 peças), a conta dá
    // as 5748 chaves e o hash de antes (494b9b6c…8852e6), conferido com a tabela filtrada.
    expect(contagem).toEqual({ chaves: 6312, erros: 0 })
    // 23/12/2026 (`ae19e9cf0`): só a sombra da `prateleiraDePotes` girada mudou de lugar (duas linhas em 7891, comparadas uma a
    // uma com 04e2145cc), porque girada e vista de cima ela saía com o desenho da 3/4. O hash de antes era d545641d…31e8f.
    // 26/12/2026 (`ba5f02bad`): só `portaoComGradeLevadica`, 3 das 7891 linhas (`desvioDaSombraDaPeca` da folha da grade, que
    // passou a ser peça própria). A imagem dele e a de todos os outros tipos saiu igual, comparada ponto a ponto com a 0.6.63.
    // 27/12/2026 (a chave `GRADES_QUE_ABREM` ligada): só `celaComGrade`, 3 das 7891 linhas, pelo mesmo motivo (a porta da cela
    // passou a ser peça própria, e não projeta sombra). Comparadas uma a uma com as do hash de antes, 2e186d8f…a0b5.
    // 31/12/2026 (dieselpunk): só arame farpado, armário de ferro, barreira de concreto, gerador e ouriço, 12 linhas de cada, que
    // ganharam cor livre e com ela mais um material na chave. A imagem sem cor escolhida é a mesma, ponto a ponto (`pinturaDoMotor.test.ts`).
    // O hash de antes era 3966fe3d…d9716.
    expect(await hash(linhas.join('\n'))).toBe('185be37d81a3026a8f78c9bebcb0d3f5c8a6831ed2a8e3c3829ea50898d60f5e')
    // Com as 6312 chaves, a máquina ocupada passou dos 5 s do padrão (15/12/2026).
  }, 60_000)

  it('o móvel de imagem não tem chave do Atual, do Desenhado nem da planta (o PNG vai pela chave dele)', () => {
    for (const tipo of TIPOS_DE_IMAGEM) {
      for (const movel of moveisDoTipo(tipo)) {
        for (const vista of [undefined, 'tres-quartos'] as const) {
          expect([chaveDoMovel(movel, 1, 1, vista), chaveDesenhada(movel, 1, 1, vista), chaveDaPlanta(movel, 1, 1, vista)], tipo).toEqual([null, null, null])
        }
      }
    }
  })
})
