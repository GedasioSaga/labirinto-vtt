// @vitest-environment node
/**
 * A LETRA DO BOTÃO DE LATÃO (28/12/2026). Dança, pesca e tiro mostravam letra
 * clara sobre o âmbar: a regra de base da tela (`.lb-danca button`, com
 * `color: inherit`) pesava mais que a classe do botão. Aqui se confere todas as
 * folhas dos minijogos, para o defeito não voltar noutro jogo.
 */
import { describe, expect, it, vi } from 'vitest'
import { contraste } from '../lib/nomesDosLugares'
import { theme } from '../theme'

/** O AA da WCAG para texto pequeno. */
const CONTRASTE_DO_BOTAO = 4.5

interface Regra {
  folha: string
  seletor: string
  corpo: string
}

/** Todas as regras das folhas de `minigames/`. O projeto não tem os tipos do Node: vêm pelo `importActual`, como nos outros testes de CSS. */
async function regrasDosMinijogos(): Promise<Regra[]> {
  const { readFileSync, readdirSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string; readdirSync(caminho: string, opcoes: { recursive: true; encoding: 'utf8' }): string[] }>('node:fs')
  const { fileURLToPath } = await vi.importActual<{ fileURLToPath(url: string): string }>('node:url')
  const { dirname, join } = await vi.importActual<{ dirname(caminho: string): string; join(...partes: string[]): string }>('node:path')
  const pasta = dirname(fileURLToPath(import.meta.url))
  return readdirSync(pasta, { recursive: true, encoding: 'utf8' })
    .filter((arquivo) => arquivo.endsWith('.css'))
    .flatMap((folha) => {
      const css = readFileSync(join(pasta, folha), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((achada) => separados(achada[1] ?? '').map((seletor) => ({ folha, seletor, corpo: achada[2] ?? '' })))
    })
}

/** "a, b:is(c, d)" vira ["a", "b:is(c, d)"]: a vírgula de dentro do parêntese não separa. */
function separados(seletores: string): string[] {
  let fundo = 0
  const partes = ['']
  for (const letra of seletores) {
    if (letra === '(') fundo += 1
    if (letra === ')') fundo -= 1
    if (letra === ',' && fundo === 0) partes.push('')
    else partes[partes.length - 1] += letra
  }
  return partes.map((parte) => parte.trim()).filter((parte) => parte !== '')
}

/** O peso do seletor: classe, atributo e estado valem 100; nome de elemento vale 1; `:where(...)` não vale nada. Sem `#id`, que estas folhas não usam. */
function peso(seletor: string): number {
  const semWhere = seletor.replace(/:where\([^()]*(?:\([^()]*\)[^()]*)*\)/g, ' ')
  const semFuncao = semWhere.replace(/:(?:is|not|has)\(/g, ' ').replace(/\)/g, ' ')
  const classes = semFuncao.match(/\.[\w-]+|\[[^\]]*\]|(?<!:):[a-z-]+/g)?.length ?? 0
  const elementos = semFuncao.replace(/\.[\w-]+|\[[^\]]*\]|::?[a-z-]+/g, ' ').match(/[a-z][\w-]*/gi)?.length ?? 0
  return classes * 100 + elementos
}

/** A base que pinta todo botão da tela com a cor herdada ("`.lb-danca button`"), e não a de um botão com classe própria. */
const ehBaseDoBotao = ({ seletor, corpo }: Regra): boolean => /(?:^|[;\s])color:\s*inherit/.test(corpo) && /(?:^|[\s(,>])button(?:,[^()]*)?\)?$/.test(seletor)

/** Fundo de latão cheio, com a cor da letra escrita na mesma regra: é o botão que chama. */
const ehLatao = ({ corpo }: Regra): boolean => /background(?:-color)?:\s*var\(--(?:lb-color-brass(?:-bright)?|latao)\)/.test(corpo) && /(?:^|[;\s])color:/.test(corpo)

describe('a letra do botão de latão nos minijogos', () => {
  it('a cor herdada da base nunca vence a letra do botão de latão, e a letra dele se lê no âmbar', async () => {
    const regras = await regrasDosMinijogos()
    const bases = regras.filter(ehBaseDoBotao)
    // Trava a leitura: sem achar as bases, a conta abaixo passaria sem olhar nada.
    expect(bases.length).toBeGreaterThanOrEqual(7)
    const lataoDe = (folha: string) => regras.filter((regra) => regra.folha === folha && ehLatao(regra))

    const vencidos = bases.flatMap((base) => lataoDe(base.folha).filter((botao) => peso(botao.seletor) < peso(base.seletor)).map((botao) => `${base.folha}: "${base.seletor}" apaga a letra de "${botao.seletor}"`))
    expect(vencidos).toEqual([])

    const cor = (hex: string) => Number.parseInt(hex.slice(1), 16)
    const { brass, brassBright, brassContrast } = theme.color
    for (const fundo of [brass, brassBright]) expect(contraste(cor(brassContrast), cor(fundo))).toBeGreaterThanOrEqual(CONTRASTE_DO_BOTAO)
    // Só a letra feita para o latão: outra cor ali volta a sumir no âmbar.
    expect(regras.filter(ehLatao).filter(({ corpo }) => !/color:\s*var\(--(?:lb-color-brass-contrast|sobre-latao|lb-color-stone-solid)\)/.test(corpo))).toEqual([])
  })
})
