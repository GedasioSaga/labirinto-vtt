import { describe, expect, it } from 'vitest'
import { lerParamsDoMovel, rgbDoHex } from '../movel'

/**
 * CARACTERIZAÇÃO da leitura do `textura.json` do móvel desenhado (Fase 3 da arrumação, 11/12/2026), gravada antes
 * de tirar a leitura de `movel.ts`: o que sai de cada pacote de móvel exportado no repo e o que é recusado quando um
 * campo vem errado.
 */

const PACOTES = import.meta.glob<unknown>('../../../../../godot/desenhado/exportado/movel-*/textura.json', { eager: true, import: 'default' })

const FNV_BASE = 0x811c9dc5
const FNV_PRIMO = 0x01000193

function digitalDoTexto(texto: string): number {
  let h = FNV_BASE
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), FNV_PRIMO)
  return h >>> 0
}

function nomeDoPacote(caminho: string): string {
  const partes = caminho.split('/')
  return partes[partes.length - 2]
}

/** O pacote com um campo trocado (ou tirado, com `undefined`), no 1º nível ou dentro de `sombra`. */
function trocado(bruto: unknown, campo: string, valor: unknown, dentroDe?: string): unknown {
  if (typeof bruto !== 'object' || bruto === null) return bruto
  const copia: Record<string, unknown> = { ...Object.fromEntries(Object.entries(bruto)) }
  if (dentroDe === undefined) {
    copia[campo] = valor
    return copia
  }
  const dentro = copia[dentroDe]
  if (typeof dentro !== 'object' || dentro === null) return copia
  copia[dentroDe] = { ...Object.fromEntries(Object.entries(dentro)), [campo]: valor }
  return copia
}

describe('caracterização da leitura do móvel desenhado', () => {
  const caminhos = Object.keys(PACOTES).sort()

  it('cada pacote de móvel do repo é lido do mesmo jeito', () => {
    const lidos = caminhos.map((c) => `${nomeDoPacote(c)}:${JSON.stringify(lerParamsDoMovel(PACOTES[c]))}`)
    expect({
      pacotes: caminhos.length,
      recusados: caminhos.filter((c) => lerParamsDoMovel(PACOTES[c]) === null).map(nomeDoPacote),
      digital: digitalDoTexto(lidos.join(';')),
    }).toMatchInlineSnapshot(`
      {
        "digital": 2085214804,
        "pacotes": 40,
        "recusados": [],
      }
    `)
  })

  it('campo errado é recusado do mesmo jeito', () => {
    const base = PACOTES[caminhos[0]]
    const casos: readonly [string, unknown][] = [
      ['nada', null],
      ['texto', 'x'],
      ['vazio', {}],
      ['sem id', trocado(base, 'id', undefined)],
      ['margem texto', trocado(base, 'margemCasas', 'a')],
      ['sem formas', trocado(base, 'formas', undefined)],
      ['formas vazias', trocado(base, 'formas', [])],
      ['sem vistas', trocado(base, 'vistas', undefined)],
      ['sem variantes', trocado(base, 'variantes', undefined)],
      ['sem tingir', trocado(base, 'tingir', undefined)],
      ['sombra sem cor', trocado(base, 'cor', undefined, 'sombra')],
      ['sombra cor ruim', trocado(base, 'cor', '#12345', 'sombra')],
      ['sombra alfa 2', trocado(base, 'alfa', 2, 'sombra')],
      ['sombra deslocada demais', trocado(base, 'deslocamentoCasas', 0.6, 'sombra')],
      ['campo que não existe (nada muda)', trocado(base, 'tetoPorVista', 'x')],
    ]
    const lidos = casos.map(([nome, bruto]) => {
      const p = lerParamsDoMovel(bruto)
      return `${nome}: ${p === null ? 'recusado' : digitalDoTexto(JSON.stringify(p))}`
    })
    expect({ base: nomeDoPacote(caminhos[0]), lidos, hex: [rgbDoHex('#a0b1c2'), rgbDoHex('#000000'), rgbDoHex('#FFfF0a')] }).toMatchInlineSnapshot(`
      {
        "base": "movel-aparador",
        "hex": [
          [
            160,
            177,
            194,
          ],
          [
            0,
            0,
            0,
          ],
          [
            255,
            255,
            10,
          ],
        ],
        "lidos": [
          "nada: recusado",
          "texto: recusado",
          "vazio: recusado",
          "sem id: recusado",
          "margem texto: recusado",
          "sem formas: recusado",
          "formas vazias: recusado",
          "sem vistas: recusado",
          "sem variantes: recusado",
          "sem tingir: recusado",
          "sombra sem cor: recusado",
          "sombra cor ruim: recusado",
          "sombra alfa 2: recusado",
          "sombra deslocada demais: recusado",
          "campo que não existe (nada muda): 2625379829",
        ],
      }
    `)
  })
})
