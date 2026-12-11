import { describe, expect, it } from 'vitest'
import type { Prop, TipoMobilia } from '../../../../types/map'
import { criarMovel } from '../../../../lib/mobilia'
import { TIPOS_MOBILIA } from '../../../../lib/mobilia/tipos'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import type { Forma } from '../formas'
import { GRADE_DE_REFERENCIA, montarCena, preparoDaCena, temTextura, TIPOS_COM_TEXTURA, type DesenhoDoMovel } from '../index'
import type { Cena } from '../motor'
import { PERFIS, perfilDoTresQuartos, pintaOGiroNaTresQuartos } from '../tresQuartos'

/**
 * CARACTERIZAÇÃO do catálogo (Fase 3 da arrumação, 11/12/2026): prende o que `index.ts` e `tresQuartos.ts` montam
 * hoje, antes de partir os dois. Cada tipo vira a digital da cena (peças, sombras, caixas, materiais e a distância
 * da forma em dois pontos), de cima e na 3/4, com e sem o quarto de volta. Trocar um montador de tipo, perder um
 * perfil da 3/4 ou mudar a ordem da lista muda a digital. As texturas (funções) não entram: quem as prende é a
 * digital dos pixels nos testes de cada desenho.
 */

const FNV_BASE = 0x811c9dc5
const FNV_PRIMO = 0x01000193

function digitalDoTexto(texto: string): number {
  let h = FNV_BASE
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), FNV_PRIMO)
  return h >>> 0
}

function textoDaForma(f: Forma): string {
  const [x0, y0, x1, y1] = f.b
  return `${f.b.join(',')}:${f.d(0, 0)}:${f.d((x0 + x1) / 2, (y0 + y1) / 2)}`
}

function textoDaCena(c: Cena): string {
  const partes = c.partes.map((p) => [textoDaForma(p.forma), p.mat.classe, p.mat.rgb.join(','), p.dx, p.dy, p.bisel, p.eixo, p.tabua, p.semente, p.contorno, p.luz, p.alfa, p.suave, p.ruga].join('|'))
  const sombras = c.sombras.map((s) => [textoDaForma(s.forma), s.z, s.suave, s.forca, s.solta].join('|'))
  const piso = c.corDoPiso === undefined ? '' : c.corDoPiso.join(',')
  return `${partes.join(';')}#${sombras.join(';')}#${piso}`
}

function desenho(tipo: TipoMobilia, vista: 'tres-quartos' | undefined, rotation: number): DesenhoDoMovel | null {
  const prop: Prop = { ...criarMovel(tipo, { x: 0, y: 0 }, GRADE_DE_REFERENCIA, `c-${tipo}`), rotation }
  const chave = chaveDoMovel(prop, 1, 1, vista)
  return chave === null ? null : chave.desenho
}

/** A digital de todas as cenas do catálogo numa vista e num giro, e os tipos que têm preparo. */
function digitalDoCatalogo(vista: 'tres-quartos' | undefined, rotation: number): { digital: number; comPreparo: string[] } {
  const comPreparo: string[] = []
  const linhas = TIPOS_MOBILIA.map((tipo) => {
    const d = desenho(tipo, vista, rotation)
    if (d === null) return `${tipo}:-`
    if (preparoDaCena(d) !== null) comPreparo.push(tipo)
    return `${tipo}:${digitalDoTexto(textoDaCena(montarCena(d)))}`
  })
  return { digital: digitalDoTexto(linhas.join(';')), comPreparo }
}

describe('caracterização do catálogo de móveis com textura', () => {
  it('a lista dos tipos com textura e os perfis da 3/4 ficam iguais', () => {
    const perfisPorLado = TIPOS_MOBILIA.map((t) =>
      JSON.stringify([perfilDoTresQuartos(t, 'frente'), perfilDoTresQuartos(t, 'lado'), pintaOGiroNaTresQuartos(t, 'frente'), pintaOGiroNaTresQuartos(t, 'lado')]),
    )
    expect({
      tipos: TIPOS_COM_TEXTURA.length,
      digitalDosTipos: digitalDoTexto(TIPOS_COM_TEXTURA.join(',')),
      semTextura: TIPOS_MOBILIA.filter((t) => !temTextura(t)),
      perfis: Object.keys(PERFIS).length,
      digitalDosPerfis: digitalDoTexto(JSON.stringify(PERFIS)),
      digitalDosPerfisPorLado: digitalDoTexto(perfisPorLado.join(';')),
    }).toMatchInlineSnapshot(`
      {
        "digitalDosPerfis": 3718376831,
        "digitalDosPerfisPorLado": 3273663410,
        "digitalDosTipos": 1280453285,
        "perfis": 479,
        "semTextura": [],
        "tipos": 479,
      }
    `)
  })

  it('as cenas de todo tipo, de cima e na 3/4, com e sem o quarto de volta, ficam iguais', () => {
    expect({
      deCima: digitalDoCatalogo(undefined, 0),
      deCimaGirada: digitalDoCatalogo(undefined, 90),
      tresQuartos: digitalDoCatalogo('tres-quartos', 0),
      tresQuartosGirada: digitalDoCatalogo('tres-quartos', 90),
    }).toMatchInlineSnapshot(`
      {
        "deCima": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 4194649646,
        },
        "deCimaGirada": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 2100097927,
        },
        "tresQuartos": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 3406291963,
        },
        "tresQuartosGirada": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 1341636980,
        },
      }
    `)
  }, 120_000)
})
