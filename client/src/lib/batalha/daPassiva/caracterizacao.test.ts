// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `passivas.ts` (Fase 3 do plano de arrumação). Prende, antes de mover
 * código para esta pasta, o que a fachada exporta em tempo de execução (nome, tipo e valor de cada
 * constante) e o que o gatilho, o selo, o "a cada turno", as opções do Ativar e a tira devolvem para
 * cartões de texto (com e sem os campos) e para a passiva montada que liga à mão (M2).
 * Mudou a digital = mudou constante, função ou export: o corte não pode mudar nada.
 */
import { describe, expect, it } from 'vitest'
import { tecnica } from '../../laboratorio/personas.testkit'
import type { CartaoDaFicha } from '../../personagem'
import { SISTEMA_DO_TESTE } from '../../treino/fichasDeTreino.testkit'
import { variantesDe, type VarianteDaHabilidade } from '../escolhaEEvolucao'
import { ficha } from '../fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../mecanica/modelo'
import type { PecaLigada } from '../mecanica/pecas'
import * as P from '../passivas'

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function cartao(id: string, nome: string, campos: Record<string, string>, extras: { nome: string; valor: string }[] = []): CartaoDaFicha {
  return { id, nome, campos, extras, atributos: [], imagem: null, modificadores: [], subcartoes: [] }
}

const LONGO = 'Ao entrar na área de combate o personagem precisa estar com a arma em mãos, sem nenhum selo de lentidão, sem ter usado o Overload, com o aliado mais próximo a até três casas e sem ter recuado na rodada anterior.'

/** Os cartões de texto: as fichas reais de 31/10 e os casos de borda de cada leitura. */
const DE_TEXTO: CartaoDaFicha[] = [
  cartao('carac_melodia', 'Melodia de todas as coisas (Passiva)', { tempo: 'início da 3º rodada', efeito: 'Escolhendo um oponente, ele recebe -5 de agilidade por 2 turnos', custo: '15', acao: 'Passiva' }, [{ nome: 'Opção', valor: 'Forte: o oponente recebe -10 de força por 1 turno' }]),
  cartao('carac_fortaleza', 'Fortaleza', { acao: 'Passiva', efeito: 'Passiva', tempo: '-' }, [{ nome: 'Efeito', valor: 'Ao ficar abaixo de 50% de HP recupera 30 de HP no início de cada turno e vai ganhando 10 de força a cada turno' }]),
  cartao('carac_gerais', 'Mecânicas gerais', { acao: 'Passiva', efeito: 'Passiva', tempo: 'Passiva', custo: '-' }),
  cartao('carac_olhar', 'Olhar artístico', { acao: 'Passiva', efeito: 'Ao atingir inimigos com disparos, marca o alvo; +5 de percepção' }),
  cartao('carac_gatilho', 'Do gatilho', { acao: 'Passiva', tempo: 'na rodada 2' }, [{ nome: 'Gatilho', valor: 'início do combate' }, { nome: 'Requisito', valor: 'nunca lido' }]),
  cartao('carac_requisito', 'Do requisito', { acao: 'Passiva', efeito: 'Passiva' }, [{ nome: 'Requisito', valor: `  ${LONGO}\n  ${LONGO}  ` }]),
  cartao('carac_metade', 'Metade', { acao: 'Passiva', efeito: 'abaixo da metade da sua vida ganha +20 de força' }),
  cartao('carac_vida', 'Vida em cima', { acao: 'Passiva', efeito: 'vida abaixo de 30% perde 10 de SP por turno; gasta 5 de HP a cada rodada' }),
  cartao('carac_rodada', 'Rodada torta', { acao: 'Passiva', tempo: 'a partir da rodada 1000', efeito: 'a partir do 4 turno: +3 de resistência' }),
  cartao('carac_inicio', 'Início', { acao: 'Passiva', efeito: 'Automaticamente em combate ganha +2 de agilidade e recupera 9999999 de SP por turno' }),
  cartao('carac_turno', 'Turno', { acao: 'Passiva', efeito: 'cura 12 de vida toda rodada. ganha 7 de SP a cada turno. +4 de força por turno' }),
  cartao('carac_curto', 'Supercalifragilisticexpialidocious de todas as coisas', { acao: 'Passiva', efeito: 'Enquanto tiver escudo, +3 de força por 4 turnos' }),
  cartao('carac_vazio', '', {}),
  cartao('carac_parenteses', '(Passiva)', { acao: 'Passiva' }),
]

/** A opção que a passiva não tem: o selo da opção cai no nome, sem mods. */
const FORA_DAS_OPCOES: VarianteDaHabilidade = { chave: 'Opção que não existe', rotulo: 'Não existe', texto: 'nada', principal: false }

const BASE = ficha('Inventada', { forca: 10 }, { hp: 500, sp: 100, escudo: 0 }, {})

/** A montada com id fixo (o `tecnica` sorteia o id, e a digital tem de ser a mesma a cada rodada). */
function montada(nome: string, peca: PecaLigada, efeitos: MecanicaV1['efeitos'], alvo: MecanicaV1['alvo']): CartaoDaFicha {
  const montado = tecnica(nome, BASE, (g): MecanicaV1 => ({
    ...g,
    uso: 'passiva',
    acao: 'livre',
    custos: [{ recurso: 'sp', quanto: { fixo: 12 }, quando: 'aoUsar' }],
    limite: { usosPorBatalha: 2 },
    dano: undefined,
    alvo,
    teste: { tipo: 'naoErra' },
    efeitos,
    pecas: [peca],
  }))
  return { ...montado, id: `carac_${nome.slice(0, 6)}` }
}

/** M2: a passiva montada que liga à mão (com e sem as partes opcionais da peça). */
function ligadas(): CartaoDaFicha[] {
  return [
    montada(
      'Canção Inventada',
      { tipo: 'ligada', lembra: { quando: 'rodada', n: 4 }, aCadaVez: { hp: 20, sp: -3, mods: [{ atributo: 'forca', valor: 7 }] }, opcoes: [{ nome: 'Opção Eco', mods: [{ atributo: 'reacao', valor: 2 }] }] },
      [{ tipo: 'selo', nome: 'Canção', duracao: 'ateTirar', natureza: 'debuff' }],
      { quem: 'inimigos', forma: { tipo: 'um' } },
    ),
    montada('Guarda Inventada de todas as eras (Passiva)', { tipo: 'ligada', lembra: { quando: 'vidaAbaixo', n: 40 }, opcoes: [{ nome: 'Opção Seca', mods: [{ atributo: 'forca', valor: 3 }] }] }, [], { quem: 'si', forma: { tipo: 'um' } }),
    montada('Sem Lembrar', { tipo: 'ligada', aCadaVez: { hp: 0, sp: 5, mods: [] } }, [], { quem: 'si', forma: { tipo: 'um' } }),
  ]
}

describe('corte de passivas.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo e com o mesmo valor', () => {
    const superficie = Object.entries(P)
      .map(([k, v]) => `${k}:${typeof v}:${typeof v === 'function' ? v.length : JSON.stringify(v)}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "c5229c7a",
        "quantos": 42,
      }
    `)
  })

  it('o gatilho, o selo, o "a cada turno" e as opções do Ativar devolvem o mesmo', () => {
    const saidas = [...DE_TEXTO, ...ligadas()].map((c) => {
      const gatilho = P.gatilhoDaPassiva(c)
      const porTurno = P.efeitoPorTurno(c, SISTEMA_DO_TESTE)
      return {
        id: c.id,
        gatilho,
        chave: P.chaveDoGatilho(c.id, gatilho),
        porTurnoChave: P.chaveDoPorTurno(c.id),
        texto: P.textoDoGatilho(gatilho),
        alvo: P.alvoDaPassiva(c),
        selo: P.seloDaPassiva(c, SISTEMA_DO_TESTE),
        porTurno,
        textoDoPorTurno: porTurno === null ? null : [P.textoDoPorTurno(porTurno, SISTEMA_DO_TESTE), P.textoDoPorTurno(porTurno, null)],
        ajustes: porTurno === null ? null : P.ajustesDoPorTurno(BASE, SISTEMA_DO_TESTE, porTurno),
        tempo: P.tempoDaPassiva(c),
        custo: P.custoDaPassiva(c, BASE, null),
        opcoes: [null, ...variantesDe(c), FORA_DAS_OPCOES].map((v) => P.seloDaOpcaoDaPassiva(c, v, SISTEMA_DO_TESTE)),
      }
    })
    const somados = [
      P.modsSomados(undefined, []),
      P.modsSomados([{ alvo: 'forca', delta: 10 }], [{ alvo: 'forca', delta: 10 }, { alvo: 'agilidade', delta: -3 }]),
      P.modsSomados([{ alvo: 'forca', delta: 5 }], [{ alvo: 'forca', delta: -5 }]),
      P.modsSomados([{ alvo: 'forca', delta: 999999999 }], [{ alvo: 'a', delta: 1 }, { alvo: 'b', delta: 1 }, { alvo: 'c', delta: 1 }, { alvo: 'd', delta: 1 }, { alvo: 'e', delta: 1 }, { alvo: 'f', delta: 1 }, { alvo: 'g', delta: 1 }]),
    ]
    const texto = JSON.stringify({ saidas, somados })
    expect({ tamanho: texto.length, digital: digital(texto) }).toMatchInlineSnapshot(`
      {
        "digital": "af68b516",
        "tamanho": 10027,
      }
    `)
    expect(saidas.slice(0, 2)).toMatchInlineSnapshot(`
      [
        {
          "ajustes": null,
          "alvo": "oponente",
          "chave": "carac_melodia:rodada3",
          "custo": {
            "porTurno": false,
            "recurso": "sp",
            "tipo": "valor",
            "valor": 15,
          },
          "gatilho": {
            "rodada": 3,
            "tipo": "rodada",
          },
          "id": "carac_melodia",
          "opcoes": [
            {
              "mods": [
                {
                  "alvo": "agilidade",
                  "delta": -5,
                },
              ],
              "nome": "Melodia de todas",
              "turnos": 2,
            },
            {
              "mods": [
                {
                  "alvo": "agilidade",
                  "delta": -5,
                },
              ],
              "nome": "Melodia de todas",
              "turnos": 2,
            },
            {
              "mods": [
                {
                  "alvo": "forca",
                  "delta": -10,
                },
              ],
              "nome": "Melodia de todas",
              "turnos": 1,
            },
            {
              "nome": "Melodia de todas",
              "turnos": null,
            },
          ],
          "porTurno": null,
          "porTurnoChave": "carac_melodia:turno",
          "selo": {
            "mods": [
              {
                "alvo": "agilidade",
                "delta": -5,
              },
            ],
            "nome": "Melodia de todas",
            "turnos": 2,
          },
          "tempo": {
            "texto": "início da 3º rodada",
            "tipo": "texto",
          },
          "texto": "Rodada 3",
          "textoDoPorTurno": null,
        },
        {
          "ajustes": [
            {
              "chave": "hp",
              "parte": "recurso",
              "valor": 530,
            },
          ],
          "alvo": "dono",
          "chave": "carac_fortaleza:vida50",
          "custo": {
            "tipo": "nada",
          },
          "gatilho": {
            "abaixoDe": 50,
            "tipo": "vida",
          },
          "id": "carac_fortaleza",
          "opcoes": [
            {
              "nome": "Fortaleza",
              "turnos": null,
            },
            {
              "nome": "Fortaleza",
              "turnos": null,
            },
            {
              "nome": "Fortaleza",
              "turnos": null,
            },
          ],
          "porTurno": {
            "mods": [
              {
                "alvo": "forca",
                "delta": 10,
              },
            ],
            "recursos": [
              {
                "delta": 30,
                "recurso": "hp",
              },
            ],
          },
          "porTurnoChave": "carac_fortaleza:turno",
          "selo": {
            "nome": "Fortaleza",
            "turnos": null,
          },
          "tempo": {
            "tipo": "livre",
          },
          "texto": "Vida abaixo de 50%",
          "textoDoPorTurno": [
            "HP +30, FOR +10",
            "HP +30, forca +10",
          ],
        },
      ]
    `)
  })

  it('a tira (passivasDe) mostra o mesmo, com e sem os campos opcionais da cena', () => {
    const dono = ficha('Dono', { forca: 10 }, { hp: 100, sp: 30, escudo: 0 }, { habilidades: [...DE_TEXTO, ...ligadas()] })
    const tiras = [
      P.passivasDe(dono, SISTEMA_DO_TESTE, { rodada: 1, ativas: new Set(), combate: undefined }),
      P.passivasDe(dono, SISTEMA_DO_TESTE, { rodada: 3, ativas: new Set(['carac_melodia', 'carac_turno']), combate: { recargas: {}, usos: {}, overload: false }, selosNoDono: 99 }),
    ]
    const texto = JSON.stringify(tiras)
    expect({ quantas: tiras[0]?.length, tamanho: texto.length, digital: digital(texto) }).toMatchInlineSnapshot(`
      {
        "digital": "7892da79",
        "quantas": 16,
        "tamanho": 23459,
      }
    `)
  })
})
