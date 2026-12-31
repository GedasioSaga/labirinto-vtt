/** OS ACERTOS LEVES DO RELEVO (31/12/2026): a mata na beira do que a jogadora viu, a água pintada por cima de lava e a cor da chama na ficha da luz. */
import { describe, expect, it } from 'vitest'
import { campoDasAguas } from '../../lib/agua/corpos'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { luzDoObjeto } from '../../lib/luzDoFogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { luzEmVigor } from '../../lib/mobilia/luzDaPeca'
import type { RelevoParaPintar } from '../../texturas/relevo/cenaDaPintura'
import { BLOCO_DE_ENFEITES, enfeitesDoBloco } from '../../texturas/relevo/enfeites'
import type { Agua } from '../../types/map'
import { CARA_PADRAO, numeroDoMaterial } from './medidas'

describe('os acertos leves do relevo', () => {
  it('a mata acaba copa por copa na beira do que ela viu, nunca passa dela e não diz se há mais mata adiante', () => {
    const [L, A] = [96, 160]
    /** Tudo grama; ela viu só as primeiras 48 células de cada fileira. `alem`: o que há do outro lado. */
    const cena = (alem: number): RelevoParaPintar => {
      const [conhecido, mato] = [new Uint8Array(L * A), new Uint8Array(L * A)]
      for (let q = 0; q < L * A; q += 1) {
        conhecido[q] = q % L < 48 ? 1 : 0
        mato[q] = conhecido[q] === 1 ? numeroDoMaterial('grama') : alem
      }
      const nada = (): Uint8Array => new Uint8Array(L * A)
      const { sombra, beiraClara } = CARA_PADRAO
      return { L, A, grade: 64, H: new Int8Array(L * A), tinta: nada(), rocha: nada(), beira: nada(), face: nada(), agua: nada(), parada: nada(), pass: new Int16Array(L * A), mato, conhecido, lances: [], pontes: [], cara: { sombra, beiraClara, mato: 1, nevoa: 0 }, nevoaDe: 0 }
    }
    const tudo = (r: RelevoParaPintar) => Array.from({ length: A / 2 / BLOCO_DE_ENFEITES }, (_, j) => [0, 1, 2].flatMap((i) => enfeitesDoBloco(r, i, j))).flat()
    const mata = tudo(cena(0))
    expect(tudo(cena(numeroDoMaterial('grama')))).toEqual(mata)
    const beira = 48 / 2
    expect(mata.filter((e) => e.x + e.raio > beira + 0.3)).toEqual([])
    // Antes, nada nascia a menos de 3,1 quadrados da beira: uma linha reta de grama pelada.
    expect(mata.filter((e) => e.x > beira - 3).length).toBeGreaterThan(20)
    const copas = mata.filter((e) => e.nome.startsWith('copa') && e.x > beira - 3).map((e) => Math.round(e.x * 4))
    expect(new Set(copas).size).toBeGreaterThan(3)
  })

  it('a água pintada depois cobre a lava no desenho e na regra, a lava volta fora dela, e a ficha mostra a cor da chama azul', () => {
    const quadro = (de: number, ate: number): Agua['pontos'] => [{ x: de, y: de }, { x: ate, y: de }, { x: ate, y: ate }, { x: de, y: ate }]
    const lava: Agua = { id: 'lava', tipo: 'lago', liquido: 'lava', cor: '#d9541e', reto: true, barra: true, pontos: quadro(40, 1000) }
    const agua: Agua = { id: 'agua', tipo: 'lago', cor: '#4b87a8', reto: true, pontos: quadro(400, 640) }
    const map = { ...createEmptyMap('m', 'M', 30, 30, 40), aguas: [lava, agua] }
    const barra = (aguas: Agua[], x: number) => aguaQueBarraNoPonto({ ...map, aguas }, 0)({ x, y: 520 })?.id
    expect([barra([lava, agua], 520), barra([lava, agua], 200), barra([agua, lava], 520)]).toEqual([undefined, 'lava', 'lava'])
    const pesoDaLava = (aguas: Agua[], x: number): number | undefined => {
      const campo = campoDasAguas(aguas, 40)
      if (campo === null) return undefined
      const [col, lin] = [x, 520].map((px) => Math.round(px / campo.texel))
      return campo.f3[((lin - campo.y0) * campo.w + (col - campo.x0)) * 4 + 3]
    }
    expect([pesoDaLava([lava, agua], 520), pesoDaLava([lava, agua], 200)]).toEqual([0, 255])

    const tocha = { id: 'tocha', mobilia: 'tochaDeParede', mobiliaVersao: 'azul', x: 0, y: 0, width: 40, height: 40 } as const
    const noMapa = luzDoObjeto(tocha)
    expect(luzEmVigor(tocha)?.cor).toBe(`#${(noMapa?.cor ?? 0).toString(16).padStart(6, '0')}`)
    expect(luzEmVigor(tocha)?.cor).not.toBe(luzEmVigor({ ...tocha, mobiliaVersao: undefined })?.cor)
  })
})
