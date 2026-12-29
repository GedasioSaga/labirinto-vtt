import { describe, expect, it } from 'vitest'
import type { Prop, TipoMobilia } from '../../../../types/map'
import { criarMovel } from '../../../../lib/mobilia'
import { TIPOS_MOBILIA } from '../../../../lib/mobilia/tipos'
import { ehMovelDaArteNova } from '../../../../lib/mobilia/doMovelDaArteNova/moveis'
import { ehMovelDeImagem, TIPOS_DE_IMAGEM } from '../../../../lib/mobilia/moveisDeImagem'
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

/**
 * Os móveis de imagem (20/12/2026, `lib/mobilia/moveisDeImagem.ts`) ficam fora: o desenho deles é o PNG do estúdio,
 * a linha do montador e do perfil deles só existe porque as tabelas cobrem todo tipo. Sem eles, as digitais são as de antes.
 * Os da arte nova (22/12/2026) também: a digital prova que nenhum desenho de antes mudou com a chegada deles.
 */
const TIPOS_DO_CODIGO = TIPOS_MOBILIA.filter((t) => !ehMovelDeImagem(t) && !ehMovelDaArteNova(t))
const PERFIS_DO_CODIGO = Object.fromEntries(Object.entries(PERFIS).filter(([t]) => !TIPOS_DE_IMAGEM.some((i) => i === t) && !ehMovelDaArteNova(t)))
const COM_TEXTURA_DE_ANTES = TIPOS_COM_TEXTURA.filter((t) => !ehMovelDaArteNova(t))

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
  const linhas = TIPOS_DO_CODIGO.map((tipo) => {
    const d = desenho(tipo, vista, rotation)
    if (d === null) return `${tipo}:-`
    if (preparoDaCena(d) !== null) comPreparo.push(tipo)
    return `${tipo}:${digitalDoTexto(textoDaCena(montarCena(d)))}`
  })
  return { digital: digitalDoTexto(linhas.join(';')), comPreparo }
}

describe('caracterização do catálogo de móveis com textura', () => {
  it('a lista dos tipos com textura e os perfis da 3/4 ficam iguais', () => {
    const perfisPorLado = TIPOS_DO_CODIGO.map((t) =>
      JSON.stringify([perfilDoTresQuartos(t, 'frente'), perfilDoTresQuartos(t, 'lado'), pintaOGiroNaTresQuartos(t, 'frente'), pintaOGiroNaTresQuartos(t, 'lado')]),
    )
    expect({
      tipos: COM_TEXTURA_DE_ANTES.length,
      digitalDosTipos: digitalDoTexto(COM_TEXTURA_DE_ANTES.join(',')),
      semTextura: TIPOS_DO_CODIGO.filter((t) => !temTextura(t)),
      perfis: Object.keys(PERFIS_DO_CODIGO).length,
      digitalDosPerfis: digitalDoTexto(JSON.stringify(PERFIS_DO_CODIGO)),
      digitalDosPerfisPorLado: digitalDoTexto(perfisPorLado.join(';')),
    }).toMatchInlineSnapshot(`
      {
        "digitalDosPerfis": 2429544560,
        "digitalDosPerfisPorLado": 956076754,
        "digitalDosTipos": 180868720,
        "perfis": 526,
        "semTextura": [],
        "tipos": 526,
      }
    `)
  })

  it('as cenas de todo tipo, de cima e na 3/4, com e sem o quarto de volta, ficam iguais', () => {
    // 27/12/2026 (a chave `GRADES_QUE_ABREM` ligada), comparado tipo a tipo: `jaulaDeChao` nas quatro digitais, porque a jaula nova
    // nasce vazia, e `gaiolaSuspensa` só em `deCimaGirada`, onde ela saía picada (as faixas da 3/4 empilhadas no chão). Com a jaula de
    // partida e a gaiola de antes, voltam as de sempre: 2810885910, 3495312546, 2186907538 e 2406908355.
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
          "digital": 3467789570,
        },
        "deCimaGirada": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 3241714946,
        },
        "tresQuartos": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 970294416,
        },
        "tresQuartosGirada": {
          "comPreparo": [
            "montanhaPequena",
            "montanhaMedia",
            "montanhaGrande",
          ],
          "digital": 4044617538,
        },
      }
    `)
  }, 120_000)
})
