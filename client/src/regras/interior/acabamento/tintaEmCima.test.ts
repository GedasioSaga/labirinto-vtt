import { describe, expect, it } from 'vitest'
import { criarMovel } from '../../../lib/mobilia'
import { ehMovelDeImagem } from '../../../lib/mobilia/moveisDeImagem'
import { TIPOS_MOBILIA } from '../../../lib/mobilia/tipos'
import { chaveDoMovel } from '../../../pixi/moveis/chaveDoMovel'
import { G } from '../../../texturas/meioTermo/moveis/contexto'
import { GRADE_DE_REFERENCIA, montarCena } from '../../../texturas/meioTermo/moveis'
import { pintarCena } from '../../../texturas/meioTermo/moveis/motor'
import type { Prop, TipoMobilia } from '../../../types/map'
import { tamanhosDaMiudeza } from './emCima'
import { MIUDEZAS, type PecaDaMiudeza } from './miudos'
import { nadaEmCima } from './nadaEmCima'
import { pousaNoTampo } from './penduradas'

/*
 * A TINTA DO QUE VAI EM CIMA DOS MÓVEIS (23/12/2026, item 15). A regra encaixa a CAIXA da peça no tampo; quem pende para
 * fora do balcão é o DESENHO. A balança de mercador girada saía 0,31 casa da caixa, e nenhum teste de caixa via.
 */

const GRADE = 64
/** As outras casas de mapa: o desenho mede a peça em px, e na casa pequena ela é menor que tudo o que ele já desenhou. */
const GRADES = [GRADE, 40, 20] as const
/** Px pintados por px do desenho. */
const NITIDEZ = 2
const GIROS = [0, 90, 180, 270] as const
/** Daqui para cima o ponto é da peça; a sombra dela no tampo fica bem abaixo. */
const TINTA = 128
/** O que a tinta pode passar da caixa, em casas (a asa do pires da vela passa 0,036): o tampo já fica recuado da beira do móvel. */
const SOBRA = 0.04

/** Vêm com as coisas no próprio desenho: girados, o cutelo da mesa de corte e os potes da prateleira saíam 0,22 casa da caixa. */
const CHEIOS_DA_COZINHA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['mesaDeCorte', 'prateleiraDePotes'])

const comoNoMapa = (tipo: TipoMobilia, x: number, y: number, resto: Partial<Prop> = {}, grade: number = GRADE): Prop => ({ ...criarMovel(tipo, { x: x * grade, y: y * grade }, grade, `${tipo}-${x}-${y}`), ...resto })

/** Quanto a tinta passa da caixa, em casas, na vista de cima. */
function tintaParaFora(prop: Prop, grade: number): number {
  // Quantos px do desenho tem uma casa do mapa.
  const casa = (grade / GRADE_DE_REFERENCIA) * G
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error(`${prop.mobilia} perdeu o desenho`)
  const { limites, pixels } = pintarCena(montarCena(chave.desenho), NITIDEZ)
  // O quarto de volta já vem pintado na imagem: a caixa deita junto.
  const deitada = ((chave.desenho.giro ?? 0) / 90) % 2 === 1
  const [largura, altura] = deitada ? [prop.height, prop.width] : [prop.width, prop.height]
  let fora = 0
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < TINTA) continue
    const n = (i - 3) / 4
    const x = Math.abs(limites.x0 + ((n % limites.W) + 0.5) / NITIDEZ) / casa
    const y = Math.abs(limites.y0 + (Math.floor(n / limites.W) + 0.5) / NITIDEZ) / casa
    fora = Math.max(fora, x - largura / grade / 2, y - altura / grade / 2)
  }
  return fora
}

describe('o desenho do que vai em cima dos móveis (item 15)', () => {
  it.each(GRADES)('na casa de %i px, nos 4 giros e em todo tamanho que a regra usa, a tinta fica dentro da caixa da peça', (grade) => {
    const porId = new Map<string, Prop>()
    const juntar = (prop: Prop): void => void porId.set([prop.mobilia, prop.mobiliaVersao, prop.mobiliaForma, prop.width, prop.height].join(' '), prop)
    const miudezas: readonly PecaDaMiudeza[] = Object.values(MIUDEZAS).flat()
    for (const m of miudezas)
      for (const { largura, altura } of tamanhosDaMiudeza(m))
        for (const versao of m.versoes ?? [''])
          for (const forma of m.formas ?? [undefined])
            juntar(comoNoMapa(m.id, 0, 0, { width: largura * grade, height: altura * grade, ...(versao === '' ? {} : { mobiliaVersao: versao }), ...(forma === undefined || forma === 'cheio' ? {} : { mobiliaForma: forma }) }, grade))
    // As que a própria arrumação põe na mesa, no tamanho do catálogo, e os dois móveis de cozinha que já vêm cheios.
    for (const tipo of TIPOS_MOBILIA) if (pousaNoTampo({ tipo }) || CHEIOS_DA_COZINHA.has(tipo)) juntar(comoNoMapa(tipo, 0, 0, {}, grade))
    // A peça de imagem gira inteira na tela (`planejarMovelDeImagem` não pinta giro): nela o giro não tira nada da caixa.
    const desenhadas = [...porId].filter(([, prop]) => !ehMovelDeImagem(prop.mobilia))
    expect(desenhadas.length).toBeGreaterThan(100)
    const paraFora = desenhadas.flatMap(([id, prop]) =>
      GIROS.flatMap((giro) => {
        const fora = tintaParaFora({ ...prop, rotation: giro }, grade)
        return fora > SOBRA ? [`${id} a ${giro} graus: ${fora.toFixed(2)} casa`] : []
      }),
    )
    expect(paraFora).toEqual([])
  }, 60_000)

  it('a vela que ficou no chão do templo não cala o aviso de que a chave não muda nada', () => {
    const altar = comoNoMapa('altar', 5, 2)
    const mesa = comoNoMapa('mesa', 5, 2)
    expect(nadaEmCima([altar, comoNoMapa('velaNoPires', 1, 8)])).toBe('jaVem')
    expect(nadaEmCima([comoNoMapa('bancoCorrido', 5, 5), comoNoMapa('velaNoPires', 1, 8)])).toBe('semMovel')
    // O que está mesmo num móvel (o da arrumação na mesa, o do acabamento numa caixa) sai com a chave: sem aviso.
    expect(nadaEmCima([mesa, comoNoMapa('velaNoPires', 5, 2)])).toBeNull()
    expect(nadaEmCima([altar, comoNoMapa('caixa', 1, 8), comoNoMapa('garrafas', 1, 8, { emCima: true })])).toBeNull()
  })
})
