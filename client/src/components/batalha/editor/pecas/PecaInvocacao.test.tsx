/**
 * L2 parte 2 (laboratório de mecânicas §3.1 e §6, "Pronto quando: as 6 frases do §3.1 na tela, e a tira do menu diz
 * 'Invocação'"): o auditor reprovou a L2 porque ninguém viu a peça na tela. Aqui o editor da peça Invocação é
 * renderizado de verdade (React no jsdom), com a Armadura Viva da jornada (2x2, desvia sozinho com d20 + 5, Ultra "3
 * vezes o comum") na ficha do Kael (Espírito 50): as frases Quem é, Números, Quantas, Como age, Quanto dura e Ultra, a
 * prévia calculada na ficha aberta e o Tipo "Invocação" que o texto da carta tira da peça. Dados inventados; 1 teste.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { guardarMecanica, mecanicaDoModelo } from '../../../../lib/batalha/mecanica/modelos'
import type { PecaInvocacao as Peca } from '../../../../lib/batalha/mecanica/pecas'
import { camposComTextoGerado } from '../../../../lib/batalha/mecanica/textoGerado'
import { kael } from '../../../../lib/laboratorio/personas.testkit'
import { SISTEMA_ONE_PIECE } from '../../../../lib/sistemaOnePiece'
import { PecaInvocacao } from './PecaInvocacao'

const ARMADURA_VIVA: Peca = {
  tipo: 'invocacao',
  nome: 'Armadura Viva',
  vida: { formula: 'Espírito x 5' },
  dano: 50,
  casas: 3,
  max: 2,
  concentracao: 0,
  ultra: true,
  carga: 3,
  tamanho: 2,
  porUso: 2,
  reage: { mod: 5 },
  someComODono: true,
  ultraForca: { vezes: 3 },
  ultraNome: 'Colosso',
}

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

/** O texto da tela, com os espaços juntos (as frases são vários pedaços lado a lado). */
function textoDaTela(): string {
  return (document.body.textContent ?? '').replace(/\s+/g, ' ')
}

describe('o editor da peça Invocação (L2)', () => {
  it('mostra as 6 frases do §3.1, a prévia na ficha do Kael e o Tipo Invocação na carta', () => {
    const mecanica = { ...mecanicaDoModelo('golpe', SISTEMA_ONE_PIECE), pecas: [ARMADURA_VIVA] }
    const lugar = document.createElement('div')
    document.body.append(lugar)
    raiz = createRoot(lugar)
    act(() =>
      raiz?.render(
        <PecaInvocacao
          peca={ARMADURA_VIVA}
          mecanica={mecanica}
          aoMudar={() => undefined}
          aoMudarAMecanica={() => undefined}
          arredores={{ cartao: { id: 'tec_armadura_viva', nome: 'Armadura Viva' }, personagem: kael.ficha, fichaAberta: { personagem: kael.ficha, sistema: SISTEMA_ONE_PIECE } }}
        />,
      ),
    )
    const tela = textoDaTela()
    // 1. Quem é: o nome e a imagem do token (vazio = a do cartão).
    expect(tela).toContain('Chama')
    expect(tela).toContain('imagem do token')
    expect(tela).toContain('(a do cartão)')
    // 2. Números: a vida pela fórmula, o dano, quanto anda e o tamanho, com a prévia na ficha aberta (Espírito 50 x 5).
    expect(tela).toContain('de vida e')
    expect(tela).toContain('de dano · anda')
    expect(tela).toContain('· ocupa')
    expect(tela).toContain('Na ficha de Kael: 250 de vida, 50 de dano')
    expect(document.querySelector<HTMLInputElement>('input[aria-label="Vida: fórmula"]')?.value).toBe('Espírito x 5')
    // 3. Quantas: por uso, ao mesmo tempo e a Concentração.
    expect(tela).toContain('Nascem')
    expect(tela).toContain('por uso · no máximo')
    expect(tela).toContain('ao mesmo tempo · exige Concentração')
    // 4. Como age: desvia sozinho com d20 + 5, e as condições ao nascer.
    expect(tela).toContain('Desvia:')
    expect(tela).toContain('d20 +')
    expect(document.querySelector<HTMLInputElement>('input[aria-label="O N do d20 + N"]')?.value).toBe('5')
    expect(tela).toContain('Ao nascer, ganha')
    // L2, o resto do §3.1: o molde (a criatura simples de sempre), quem comanda e onde nasce; o seletor das condições
    // ao nascer é o das pastilhas (um botão, não mais o select).
    expect(tela).toContain('Molde:Moldecriatura simplesNPC do bestiáriocópia de quem invoca')
    expect(tela).toContain('Quem comanda:Quem comandao mestreo dono· nasceOnde nasceonde o mestre clicarcolado no dono')
    expect(document.querySelector('select[aria-label="Condição ao nascer"]')).toBeNull()
    // 5. Quanto dura (até o fim, N vezes do dono ou enquanto ligada), com o "some quando o dono cai" marcado.
    expect(tela).toContain('DuraQuanto duraaté o fim da batalhaN vezes do donoenquanto a técnica estiver ligada')
    expect(tela).toContain('some quando o dono cai')
    // 6. Ultra: a carga, a força "N vezes o comum" (3), o nome, a imagem e o tamanho próprios, e a prévia (3 x 250 e 3 x 50).
    expect(tela).toContain('O Ultra exige Concentração')
    expect(tela).toContain('vezes a vida e o dano do comum')
    expect(tela).toContain('ao entrar, os comuns saem')
    expect(tela).toContain('Ultra: 750 de vida, 150 de dano')

    // A tira do menu: o Tipo da carta sai da peça ("Invocação"), não mais "Ativa".
    const campos = camposComTextoGerado({}, guardarMecanica(mecanica), SISTEMA_ONE_PIECE, 'tecnica')
    expect(Object.values(campos)).toContain('Invocação')
  })
})
