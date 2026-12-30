import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAPA_SEM_PAREDES } from '../../../lib/batalha/alcance/quemEntra'
import type { PegadaNaGrade } from '../../../lib/batalha/area'
import { comAs, comDano, presa, SISTEMA_DO_LABORATORIO, tecnica } from '../../../lib/laboratorio/personas.testkit'
import { useMiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import { golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from '../dadosDoMenu'
import * as Mira from '../MiraDoGolpe'

/**
 * CARACTERIZAÇÃO DO CORTE de `MiraDoGolpe.tsx` (Fase 3 do plano de arrumação). Prende, antes de mover código para esta
 * pasta, o que o arquivo exporta e o que a mira desenha (a digital do HTML) e manda (o pedido e as recusas) em três
 * golpes: a linha com a área virada e os ajustes abertos, o golpe com selo, bala e vida nos alvos, e o golpe que
 * pergunta o custo e a ação, sem nenhum campo opcional. Mudou a digital = mudou o que a tela mostra: o corte não pode.
 */

const GRADE = 50
const QUEM_USA: PegadaNaGrade = { col: 5, row: 5, tamanho: 1 }
const DO_LESTE: PegadaNaGrade = { col: 6, row: 5, tamanho: 1 }

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${h.toString(16)}/${texto.length}`
}

function linhaDeTeste(): GolpeNaTela {
  const nome = 'Linha de Teste'
  const ficha = comAs(presa.ficha, [tecnica(nome, presa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'linha', casas: 1, diagonal: true } }, dano: comDano(golpe, 10) }))])
  const achado = golpesDeHabilidade(ficha, SISTEMA_DO_LABORATORIO, undefined, null, null).find((golpe) => golpe.nome === nome)
  if (achado === undefined) throw new Error(`o menu não trouxe ${nome}`)
  // O id do cartão sai de `randomUUID` e a chave do golpe semeia o rasgo do papel: a chave fixa deixa a digital estável.
  return { ...achado, chave: 'tecnica:linha-de-teste' }
}

/** A área longe (o raio em volta de uma casa ou de uma ficha escolhida): o centro vai ao chão e ao fio. */
function areaLongeDeTeste(centro: 'ponto' | 'alvo'): GolpeNaTela {
  const nome = `Área Longe de Teste (${centro})`
  const ficha = comAs(presa.ficha, [tecnica(nome, presa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1, centro }, alcance: 6 }, dano: comDano(golpe, 10) }))])
  const achado = golpesDeHabilidade(ficha, SISTEMA_DO_LABORATORIO, undefined, null, null).find((golpe) => golpe.nome === nome)
  if (achado === undefined) throw new Error(`o menu não trouxe ${nome}`)
  return { ...achado, chave: `tecnica:area-longe-${centro}` }
}

/** A mira que a tela pôs no chão; o id do cartão sai de `randomUUID` e vira um nome fixo. */
function noChao(): unknown {
  const local = useMiraNoMapa.getState().local
  return local === null ? null : JSON.parse(JSON.stringify(local).replace(/"cartaoId":"[^"]+"/g, '"cartaoId":"cartao"'))
}

const naGrade = (ficha: PegadaNaGrade) => ({ ficha, deQuemAge: QUEM_USA, frente: null, mapa: { ...MAPA_SEM_PAREDES, grade: GRADE } })
const ALVOS: readonly AlvoNaMira[] = [
  { tokenId: 'tok_presa', nome: 'Presa', lado: 'eu', caiu: false, naGrade: naGrade(QUEM_USA) },
  { tokenId: 'tok_judge', nome: 'Judge', lado: 'outro', caiu: false, naGrade: naGrade(DO_LESTE) },
]
const ALVOS_COM_VIDA: readonly AlvoNaMira[] = [
  { tokenId: 'tok_presa', nome: 'Presa', lado: 'eu', caiu: false, vida: { atual: 40, maximo: 100 } },
  { tokenId: 'tok_judge', nome: 'Judge', lado: 'outro', caiu: false, vida: { atual: 100, maximo: 100 } },
  { tokenId: 'tok_caido', nome: 'Caído', lado: 'outro', caiu: true },
]

let raiz: HTMLDivElement
let root: Root
let pedidos: Mira.EscolhaDaMira[]

function abrir(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): void {
  act(() => {
    root.render(
      <Mira.MiraDoGolpe
        golpe={golpe}
        carga={0}
        alvos={alvos}
        onLancar={(pedido) => {
          pedidos.push(pedido)
          return true
        }}
        onVoltar={() => undefined}
      />,
    )
  })
}

/** Os ids do `useId` dependem de quantas telas o React já montou no processo: viram a ordem em que aparecem. */
function semIds(texto: string): string {
  const vistos = new Map<string, string>()
  return texto.replace(/_r_[0-9a-z]+_|«[^»]+»|:r[0-9a-z]+:/g, (id) => {
    const nome = vistos.get(id) ?? `id${vistos.size}`
    vistos.set(id, nome)
    return nome
  })
}

const html = (): string => digital(semIds(raiz.innerHTML))
const erro = (): string | null => raiz.querySelector('.bt-mira__erro')?.textContent ?? null
const botao = (texto: string): HTMLButtonElement | null => [...raiz.querySelectorAll('button')].find((candidato) => candidato.textContent?.startsWith(texto)) ?? null
const lancar = (): void => act(() => raiz.querySelector<HTMLButtonElement>('button[type="submit"]')?.click())

function digitar(campo: HTMLInputElement | null, valor: string): void {
  if (campo === null) throw new Error('campo não achado')
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useMiraNoMapa.setState({ local: null, remotas: [], foco: null, lado: null })
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
  pedidos = []
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
})

describe('a área num ponto pelo mapa (29/12/2026)', () => {
  const clicarNoMapa = (col: number, row: number): void =>
    act(() => {
      useMiraNoMapa.getState().apontar((col + 0.5) * GRADE, (row + 0.5) * GRADE)
      for (const tipo of ['pointerdown', 'pointerup']) window.dispatchEvent(new PointerEvent(tipo, { pointerId: 1, button: 0, clientX: 300, clientY: 300 }))
    })
  const escolhida = () => ({ casa: raiz.querySelector('[role="gridcell"][aria-selected="true"]')?.getAttribute('aria-label') ?? null, marcados: [...raiz.querySelectorAll<HTMLInputElement>('input[data-alvo]:checked')].map((caixa) => caixa.dataset.alvo), centro: useMiraNoMapa.getState().local?.centro ?? null })

  it('clicar na casa do mapa escolhe a mesma casa da grade do cartão, com ficha ou sem; fora do alcance avisa e não muda', () => {
    abrir(areaLongeDeTeste('ponto'), ALVOS)
    for (const [col, row] of [[7, 4], [6, 5]] as const) {
      act(() => raiz.querySelector<HTMLElement>(`[role="gridcell"][id$="-${col}-${row}"]`)?.click())
      const pelaGrade = escolhida()
      act(() => raiz.querySelector<HTMLElement>('[role="gridcell"][id$="-5-8"]')?.click())
      expect(escolhida()).not.toEqual(pelaGrade)
      clicarNoMapa(col, row)
      expect([escolhida(), pelaGrade.centro], `${col},${row}`).toEqual([pelaGrade, { col, row, tamanho: 1 }])
    }
    const antes = escolhida()
    clicarNoMapa(14, 5)
    expect([escolhida(), erro()]).toEqual([antes, 'Essa casa está fora do alcance (até 6 casas).'])
  })
})

describe('a mira do golpe, antes do corte', () => {
  it('exporta os mesmos nomes', () => {
    expect(Object.keys(Mira).sort()).toMatchInlineSnapshot(`
      [
        "ChipsDaOpcao",
        "MarcasDaMira",
        "MiraDoGolpe",
        "acaoDaMiraDoGolpe",
        "corDoGolpe",
        "pedidoDoGolpe",
      ]
    `)
  })

  it('a linha: abre, vira, abre os ajustes, liga o Perfurante e manda', () => {
    abrir(linhaDeTeste(), ALVOS)
    const aberta = html()
    act(() => [...raiz.querySelectorAll('label.bt-mira__lado')].find((label) => label.querySelector('span.bt-sr')?.textContent === 'Direita')?.querySelector('input')?.click())
    const virada = html()
    act(() => botao('Ajustar')?.click())
    const ajustes = html()
    act(() => raiz.querySelector<HTMLInputElement>('.bt-perfura input[role="switch"]')?.click())
    digitar(raiz.querySelector<HTMLInputElement>('.bt-perfura__quanto input'), '30')
    const perfurante = html()
    lancar()
    expect({ aberta, virada, ajustes, perfurante, erro: erro(), pedidos }).toMatchInlineSnapshot(`
      {
        "aberta": "d1c0a5c6/6291",
        "ajustes": "9e7834f9/7898",
        "erro": null,
        "pedidos": [
          {
            "acao": null,
            "alvos": [
              {
                "dano": 10,
                "tokenId": "tok_judge",
              },
            ],
            "custo": null,
            "direcao": "leste",
            "perfuracao": 30,
            "perfurante": true,
            "selo": null,
            "surpresa": false,
          },
        ],
        "perfurante": "dbd04c9c/8145",
        "virada": "5b32146a/6316",
      }
    `)
  })

  it('o golpe com selo, bala e vida nos alvos: recusa o selo sem nome e manda com ele', () => {
    const golpe: GolpeNaTela = {
      ...linhaDeTeste(),
      selo: { nome: 'Queimado', turnos: 2 },
      balas: [{ id: 'b1', nome: 'Bala de Prata', danoTexto: '+15', efeito: 'Brilha.', quantidade: '3', municao: 2, dano: { valor: 25, conta: '10 + 15 = 25', semDano: false }, perfurante: true, aoAcertar: 'Ao acertar: brilha' }],
    }
    abrir(golpe, ALVOS_COM_VIDA)
    const aberta = html()
    // O Judge abre marcado (o primeiro do outro lado de pé); a Presa entra também, para a linha da vida dela aparecer marcada.
    act(() => raiz.querySelector<HTMLInputElement>('input[data-alvo="tok_presa"]')?.click())
    digitar(raiz.querySelector<HTMLInputElement>('.bt-mira__selo-campos input'), '  ')
    lancar()
    const semNome = erro()
    digitar(raiz.querySelector<HTMLInputElement>('.bt-mira__selo-campos input'), 'Brasa')
    lancar()
    expect({ aberta, semNome, depois: html(), erro: erro(), pedidos }).toMatchInlineSnapshot(`
      {
        "aberta": "da18609d/6765",
        "depois": "f49de4c5/6814",
        "erro": null,
        "pedidos": [
          {
            "acao": null,
            "alvos": [
              {
                "dano": 10,
                "tokenId": "tok_judge",
              },
              {
                "dano": 10,
                "tokenId": "tok_presa",
              },
            ],
            "custo": null,
            "perfuracao": null,
            "perfurante": false,
            "selo": {
              "nome": "Brasa",
              "turnos": 2,
            },
            "surpresa": false,
          },
        ],
        "semNome": "Dê um nome ao selo (até 24 letras), ou desmarque o selo.",
      }
    `)
  })

  it('o golpe que pergunta o custo e a ação, sem nenhum campo opcional: as recusas em ordem', () => {
    const golpe: GolpeNaTela = { ...linhaDeTeste(), acao: null, custo: { tipo: 'pergunta', recurso: 'sp', texto: '10 SP por uso', sugestao: null } }
    abrir(golpe, [{ tokenId: 'tok_judge', nome: 'Judge', lado: 'outro', caiu: false }])
    const aberta = html()
    const recusas: (string | null)[] = []
    // O Judge abre marcado: a primeira recusa é a do custo; desmarcado, a do alvo vem antes dela.
    lancar()
    recusas.push(erro())
    act(() => raiz.querySelector<HTMLInputElement>('input[data-alvo="tok_judge"]')?.click())
    lancar()
    recusas.push(erro())
    act(() => raiz.querySelector<HTMLInputElement>('input[data-alvo="tok_judge"]')?.click())
    digitar(raiz.querySelector<HTMLInputElement>('.bt-linha-campo input'), '10')
    lancar()
    recusas.push(erro())
    act(() => raiz.querySelector<HTMLInputElement>('input[name$="-acao"]')?.click())
    lancar()
    expect({ aberta, recusas, depois: html(), pedidos }).toMatchInlineSnapshot(`
      {
        "aberta": "ee33e463/4672",
        "depois": "c0d4306a/4782",
        "pedidos": [
          {
            "acao": "simples",
            "alvos": [
              {
                "dano": 10,
                "tokenId": "tok_judge",
              },
            ],
            "custo": 10,
            "perfuracao": null,
            "perfurante": false,
            "selo": null,
            "surpresa": false,
          },
        ],
        "recusas": [
          "Confirme o custo: 10 SP por uso",
          "Escolha ao menos um alvo (clique na ficha no mapa ou marque na lista).",
          "A ficha não diz a ação: escolha Simples, Completa, Bônus ou Livre.",
        ],
      }
    `)
  })

  it('a altura da mira: a janela, o teto do menu que a cerca, o teto em %, a caixa fixa e o mínimo', () => {
    const altura = (): string => raiz.querySelector<HTMLFormElement>('form.bt-mira')?.style.maxHeight ?? 'sem mira'
    const medirDeNovo = (estilo: Partial<Record<'maxHeight' | 'position' | 'bottom', string>>): string => {
      raiz.style.maxHeight = estilo.maxHeight ?? ''
      raiz.style.position = estilo.position ?? ''
      raiz.style.bottom = estilo.bottom ?? ''
      act(() => window.dispatchEvent(new Event('resize')))
      return altura()
    }
    abrir(linhaDeTeste(), ALVOS)
    const solta = altura()
    expect({
      solta,
      comTeto: medirDeNovo({ maxHeight: '400px' }),
      noMinimo: medirDeNovo({ maxHeight: '100px' }),
      emPorcento: medirDeNovo({ maxHeight: '100%' }),
      caixaFixa: medirDeNovo({ position: 'fixed', bottom: '0px' }),
      fixaSemFundo: medirDeNovo({ position: 'fixed', bottom: 'auto' }),
    }).toMatchInlineSnapshot(`
      {
        "caixaFixa": "260px",
        "comTeto": "388px",
        "emPorcento": "756px",
        "fixaSemFundo": "756px",
        "noMinimo": "260px",
        "solta": "756px",
      }
    `)
  })

  it('sem mapa atrás da mira (o treino e o duelo do site), nenhuma frase manda clicar na casa nem usar o mouse no mapa', () => {
    const DO_MAPA = /na casa no mapa|ou no mapa|com o mouse|mouse ou setas/g
    const semMapa = ALVOS.map((alvo) => ({ ...alvo, naGrade: alvo.naGrade && { ...alvo.naGrade, mapa: undefined } }))
    const frases = (alvos: readonly AlvoNaMira[]) =>
      [linhaDeTeste(), areaLongeDeTeste('ponto')].map((golpe) => {
        act(() => root.unmount())
        root = createRoot(raiz)
        abrir(golpe, alvos)
        const aoAbrir = (raiz.textContent ?? '').match(DO_MAPA) ?? []
        act(() => raiz.querySelector<HTMLInputElement>('label.bt-mira__lado input')?.click())
        return [...aoAbrir, ...((raiz.textContent ?? '').match(DO_MAPA) ?? [])]
      })
    expect(frases(semMapa)).toEqual([[], []])
    expect(frases(ALVOS)).toEqual([['mouse ou setas', 'com o mouse', 'ou no mapa', 'com o mouse'], ['na casa no mapa', 'na casa no mapa']])
  })

  it('a mira no chão: a linha que vira, o centro escolhido (casa e ficha), sem grade e ao fechar', () => {
    /** Fecha a mira de antes (o chão apaga) e abre outra do zero. */
    const fecharEAbrir = (golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): void => {
      act(() => root.unmount())
      root = createRoot(raiz)
      abrir(golpe, alvos)
    }
    abrir(linhaDeTeste(), ALVOS)
    const linha = noChao()
    act(() => [...raiz.querySelectorAll('label.bt-mira__lado')].find((label) => label.querySelector('span.bt-sr')?.textContent === 'Cima e esquerda')?.querySelector('input')?.click())
    const virada = noChao()
    fecharEAbrir(areaLongeDeTeste('ponto'), ALVOS)
    const pontoAoAbrir = noChao()
    act(() => raiz.querySelector<HTMLElement>('[role="gridcell"][aria-label^="Judge"]')?.click())
    const pontoEscolhido = noChao()
    act(() => root.unmount())
    root = createRoot(raiz)
    const aoFechar = noChao()
    const emVoltaDaFicha = areaLongeDeTeste('alvo')
    abrir(emVoltaDaFicha, ALVOS)
    const seletor = raiz.querySelector<HTMLSelectElement>('.bt-mira__centro select')
    act(() => {
      if (seletor === null) throw new Error('sem o seletor do centro')
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(seletor, 'tok_judge')
      seletor.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const fichaEscolhida = noChao()
    // A mesma mira aberta perde a grade (as fichas saíram do mapa): o chão apaga.
    abrir(emVoltaDaFicha, [{ tokenId: 'tok_judge', nome: 'Judge', lado: 'outro', caiu: false }])
    const semGrade = noChao()
    expect({ linha, virada, pontoAoAbrir, pontoEscolhido, aoFechar, fichaEscolhida, semGrade }).toMatchInlineSnapshot(`
      {
        "aoFechar": null,
        "fichaEscolhida": {
          "acendeQuemUsa": false,
          "alvos": [
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "centro": {
            "col": 6,
            "row": 5,
            "tamanho": 1,
          },
          "cor": "azul",
          "direcao": null,
          "fichas": [
            {
              "col": 5,
              "row": 5,
              "tamanho": 1,
            },
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "fio": {
            "acao": {
              "cartaoId": "cartao",
              "tipo": "habilidade",
            },
            "alvos": [
              "tok_judge",
            ],
            "centroId": "tok_judge",
          },
          "forma": {
            "ate": 6,
            "raio": 1,
            "tipo": "ficha",
          },
          "mapa": {
            "colunas": 9007199254740991,
            "grade": 50,
            "linhas": 9007199254740991,
            "segmentos": [],
          },
          "quemUsa": {
            "col": 5,
            "row": 5,
            "tamanho": 1,
          },
          "tokenId": "tok_presa",
        },
        "linha": {
          "acendeQuemUsa": false,
          "alvos": [
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "centro": null,
          "cor": "azul",
          "direcao": "leste",
          "fichas": [
            {
              "col": 5,
              "row": 5,
              "tamanho": 1,
            },
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "fio": {
            "acao": {
              "cartaoId": "cartao",
              "tipo": "habilidade",
            },
            "alvos": [
              "tok_judge",
            ],
          },
          "forma": {
            "ate": 1,
            "diagonal": true,
            "tipo": "linha",
          },
          "mapa": {
            "colunas": 9007199254740991,
            "grade": 50,
            "linhas": 9007199254740991,
            "segmentos": [],
          },
          "quemUsa": {
            "col": 5,
            "row": 5,
            "tamanho": 1,
          },
          "tokenId": "tok_presa",
        },
        "pontoAoAbrir": {
          "acendeQuemUsa": false,
          "alvos": [],
          "centro": null,
          "cor": "azul",
          "direcao": null,
          "fichas": [
            {
              "col": 5,
              "row": 5,
              "tamanho": 1,
            },
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "fio": {
            "acao": {
              "cartaoId": "cartao",
              "tipo": "habilidade",
            },
          },
          "forma": {
            "ate": 6,
            "raio": 1,
            "tipo": "ponto",
          },
          "mapa": {
            "colunas": 9007199254740991,
            "grade": 50,
            "linhas": 9007199254740991,
            "segmentos": [],
          },
          "quemUsa": {
            "col": 5,
            "row": 5,
            "tamanho": 1,
          },
          "tokenId": "tok_presa",
        },
        "pontoEscolhido": {
          "acendeQuemUsa": false,
          "alvos": [
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "centro": {
            "col": 6,
            "row": 5,
            "tamanho": 1,
          },
          "cor": "azul",
          "direcao": null,
          "fichas": [
            {
              "col": 5,
              "row": 5,
              "tamanho": 1,
            },
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "fio": {
            "acao": {
              "cartaoId": "cartao",
              "tipo": "habilidade",
            },
            "alvos": [
              "tok_judge",
            ],
            "ponto": {
              "col": 6,
              "row": 5,
            },
          },
          "forma": {
            "ate": 6,
            "raio": 1,
            "tipo": "ponto",
          },
          "mapa": {
            "colunas": 9007199254740991,
            "grade": 50,
            "linhas": 9007199254740991,
            "segmentos": [],
          },
          "quemUsa": {
            "col": 5,
            "row": 5,
            "tamanho": 1,
          },
          "tokenId": "tok_presa",
        },
        "semGrade": null,
        "virada": {
          "acendeQuemUsa": false,
          "alvos": [],
          "centro": null,
          "cor": "azul",
          "direcao": "noroeste",
          "fichas": [
            {
              "col": 5,
              "row": 5,
              "tamanho": 1,
            },
            {
              "col": 6,
              "row": 5,
              "tamanho": 1,
            },
          ],
          "fio": {
            "acao": {
              "cartaoId": "cartao",
              "tipo": "habilidade",
            },
          },
          "forma": {
            "ate": 1,
            "diagonal": true,
            "tipo": "linha",
          },
          "mapa": {
            "colunas": 9007199254740991,
            "grade": 50,
            "linhas": 9007199254740991,
            "segmentos": [],
          },
          "quemUsa": {
            "col": 5,
            "row": 5,
            "tamanho": 1,
          },
          "tokenId": "tok_presa",
        },
      }
    `)
  })
})
