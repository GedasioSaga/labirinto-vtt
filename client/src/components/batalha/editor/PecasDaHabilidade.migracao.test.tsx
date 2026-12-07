/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, rodada 2, M4; pendência P6 do §8): o Imbuir entra
 * pedindo "Ligar e manter" e troca a Ação. Marcar "Vale sem ligar" desfaz a troca sozinho (volta a Ação de antes, com o dano
 * que a troca tirou) e a frase do topo da peça deixa de falar em "enquanto estiver ligado"; desmarcar troca de novo.
 * Ficha inventada (a do laboratório), só cliques na tela.
 */
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { jimboy, sistema } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import { lerMecanica, VERSAO_DA_MECANICA, type MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import { mecanicaDoModelo } from '../../../lib/batalha/mecanica/modelos'
import { tecnica } from '../../../lib/laboratorio/personas.testkit'
import { PecasDaHabilidade } from './PecasDaHabilidade'

const SEM_LIGAR = 'Vale sem ligar a técnica: em todo golpe do dono, com um elemento só, sem condição'
const cartao = tecnica('Golpe Inventado do Imbuir', jimboy, (g) => g)

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

interface Visto {
  mecanica: MecanicaV1
  aviso: string | undefined
}

/** O editor das peças com a mecânica de verdade em estado (o que o EditorDaHabilidade faz com o `onMudar`). */
function Bancada({ inicial, vistos }: { inicial: MecanicaV1; vistos: Visto[] }) {
  const [mecanica, setMecanica] = useState(inicial)
  return (
    <PecasDaHabilidade
      mecanica={mecanica}
      cartao={cartao}
      personagem={jimboy}
      sistema={sistema}
      onMudar={(nova, aviso) => {
        vistos.push({ mecanica: nova, aviso })
        setMecanica(nova)
      }}
      onMudarCartao={() => undefined}
      prefixo="teste-m4"
    />
  )
}

function clicar(elemento: Element | null | undefined, oQue: string): void {
  if (!(elemento instanceof HTMLElement)) throw new Error(`"${oQue}" não está na tela`)
  act(() => elemento.click())
}

const botaoDoCatalogo = (nome: string) => Array.from(document.querySelectorAll('.lb-ed__tipo-peca')).find((botao) => botao.querySelector('b')?.textContent?.startsWith(nome) === true)
const caixa = (rotulo: string) => Array.from(document.querySelectorAll('label')).find((label) => label.textContent?.trim() === rotulo)?.querySelector('input')
const fraseDoTopo = (): string => document.querySelector('.lb-pc__faz')?.textContent ?? ''

describe('migração das habilidades M4 (P6): o "Vale sem ligar" do Imbuir desfaz a troca da Ação', () => {
  it('pôr o Imbuir troca para Ligar e manter; marcar "Vale sem ligar" volta a Ação e o dano de antes e muda a frase; desmarcar troca de novo', () => {
    const inicial = mecanicaDoModelo('golpe', sistema)
    const vistos: Visto[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    raiz = createRoot(lugar)
    act(() => raiz?.render(<Bancada inicial={inicial} vistos={vistos} />))

    clicar(botaoDoCatalogo('Imbuir'), 'o Imbuir no Pôr peça')
    const aoEntrar = { uso: vistos.at(-1)?.mecanica.uso, frase: fraseDoTopo() }
    clicar(caixa(SEM_LIGAR), 'a caixa "Vale sem ligar"')
    const semLigar = vistos.at(-1)
    const aoMarcar = { uso: semLigar?.mecanica.uso, dano: semLigar?.mecanica.dano, aviso: semLigar?.aviso, frase: fraseDoTopo() }
    clicar(caixa(SEM_LIGAR), 'a caixa "Vale sem ligar"')
    const aoDesmarcar = { uso: vistos.at(-1)?.mecanica.uso, frase: fraseDoTopo() }

    expect({ aoEntrar, aoMarcar, aoDesmarcar }).toEqual({
      aoEntrar: { uso: 'manter', frase: expect.stringContaining('enquanto estiver ligado') },
      aoMarcar: { uso: inicial.uso, dano: inicial.dano, aviso: expect.stringContaining('a Ação voltou a na vez'), frase: expect.not.stringContaining('ligado') },
      aoDesmarcar: { uso: 'manter', frase: expect.stringContaining('enquanto estiver ligado') },
    })
  })
})

// Fechamento da rodada 2 (a jornada M3 achou): pôr o "Reage como sempre" troca o "Quando usa" para "Reação (ou na vez)", e a
// troca levava junto a defesa de partida ("anula"), que não junta com a peça: o Salvar ficava apagado sem o mestre ter feito nada.
describe('migração das habilidades M3: pôr o "Reage como sempre" deixa a técnica pronta para salvar', () => {
  it('a troca para "Reação (ou na vez)" não leva a defesa de partida, e a leitura aceita a técnica como ficou', () => {
    const vistos: Visto[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    raiz = createRoot(lugar)
    act(() => raiz?.render(<Bancada inicial={mecanicaDoModelo('golpe', sistema)} vistos={vistos} />))

    clicar(botaoDoCatalogo('Reage como sempre'), 'o Reage como sempre no Pôr peça')
    const ficou = vistos.at(-1)?.mecanica
    // O Salvar grava na versão atual: a leitura é a mesma que o Salvar confere.
    const lida = ficou === undefined ? null : lerMecanica({ ...ficou, versao: VERSAO_DA_MECANICA })
    expect([ficou?.uso, ficou?.reacao ?? null, lida === null ? 'sem mecânica' : lida.tipo === 'invalida' ? lida.motivo : lida.tipo]).toEqual(['ativaOuReacao', null, 'pecas'])
  })
})
