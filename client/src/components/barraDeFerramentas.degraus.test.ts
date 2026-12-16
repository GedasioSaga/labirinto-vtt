import { describe, expect, it, vi } from 'vitest'
import { theme } from '../theme'
import { TOOLBAR_SLOTS } from './labels'

/**
 * A CONTA DA BARRA DE FERRAMENTAS (13/12/2026). Os degraus `@container lb-base`
 * do main.css saem de uma soma: botões, vãos, separadores e respiro. Dois
 * botões entraram na barra sem ninguém refazer a soma, e ela passou a quebrar
 * em duas fileiras a 1280, 1366, 1440 e 1530 px.
 *
 * O jsdom não mede nem entende `@container`: o teste lê as regras no disco,
 * aplica os degraus de cada vão e soma a largura com os botões de
 * `TOOLBAR_SLOTS`. Botão novo na barra reprova aqui, com o aviso do que refazer.
 * A medida de verdade, no navegador, é `e2e/task-larguras-e-livros.spec.ts`.
 */

const AVISO =
  'a barra de ferramentas mudou de largura: refaça os degraus "@container lb-base" do main.css (e a conta no comentário deles) e rode e2e/task-larguras-e-livros.spec.ts'

/** Com quantos botões e grupos os degraus de hoje foram calculados. */
const BOTOES_DA_CONTA = 22
const GRUPOS_DA_CONTA = 5
/** Deste vão para cima a barra tem de caber numa fileira só; abaixo, quebra por grupo (a rede de segurança). */
const VAO_DA_FILEIRA_UNICA_PX = 660
const VAO_MAIOR_PX = 1200
/** Passo da varredura: meio pixel, porque com o zoom do Windows o vão não é inteiro. */
const PASSO_PX = 0.5

/** O que entra na soma. */
interface Medidas {
  lado: number
  respiroLateral: number
  vaoEntreGrupos: number
  vaoNoGrupo: number
  margemDoSeparador: number
}

interface Degrau {
  condicao: string
  regras: string
}

async function lerMainCss(): Promise<string> {
  const { readFileSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  const { fileURLToPath } = await vi.importActual<{ fileURLToPath(url: string): string }>('node:url')
  const { dirname, join } = await vi.importActual<{ dirname(caminho: string): string; join(...partes: string[]): string }>('node:path')
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../main.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
}

/** Os blocos `@container lb-base`, na ordem do arquivo (o de baixo ganha). */
function degrausDe(css: string): Degrau[] {
  const degraus: Degrau[] = []
  for (const achado of css.matchAll(/@container lb-base ([^{]+)\{/g)) {
    const inicio = achado.index + achado[0].length
    let fim = inicio
    for (let profundidade = 1; profundidade > 0 && fim < css.length; fim += 1) {
      if (css[fim] === '{') profundidade += 1
      else if (css[fim] === '}') profundidade -= 1
    }
    degraus.push({ condicao: achado[1].trim(), regras: css.slice(inicio, fim - 1) })
  }
  return degraus
}

/** O degrau vale neste vão? Lê `(max-width: Npx)`, `(width < Npx)` e `(Npx <= width < Mpx)`, juntados por `or`. */
function valeNoVao(condicao: string, vao: number): boolean {
  return condicao.split(/\s+or\s+/).some((parte) => {
    const maximo = /^\(max-width: ([\d.]+)px\)$/.exec(parte)
    if (maximo !== null) return vao <= Number(maximo[1])
    const abaixo = /^\(width < ([\d.]+)px\)$/.exec(parte)
    if (abaixo !== null) return vao < Number(abaixo[1])
    const faixa = /^\(([\d.]+)px <= width < ([\d.]+)px\)$/.exec(parte)
    if (faixa !== null) return Number(faixa[1]) <= vao && vao < Number(faixa[2])
    throw new Error(`degrau que esta conta não sabe ler: "${parte}"`)
  })
}

/** As declarações de todas as regras cujo seletor (ou um da lista) é exatamente `seletor`. */
function declaracoes(regras: string, seletor: string): Map<string, string> {
  const achadas = new Map<string, string>()
  for (const [, seletores, corpo] of regras.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!seletores.split(',').some((s) => s.trim() === seletor)) continue
    for (const declaracao of corpo.split(';')) {
      const doisPontos = declaracao.indexOf(':')
      if (doisPontos > 0) achadas.set(declaracao.slice(0, doisPontos).trim(), declaracao.slice(doisPontos + 1).trim())
    }
  }
  return achadas
}

/** "4px" ou "var(--lb-space-1)" em pixels. */
function px(valor: string): number {
  const texto = valor === 'var(--lb-space-1)' ? theme.space[1] : valor
  const numero = /^([\d.]+)(px)?$/.exec(texto)
  if (numero === null) throw new Error(`medida que esta conta não sabe ler: "${valor}"`)
  return Number(numero[1])
}

/** O lado horizontal de "7px 14px". */
const lateral = (valor: string): number => px(valor.split(/\s+/).at(-1) ?? '')

/** Troca em `antes` só o que estas regras declaram. */
function aplicar(antes: Medidas, regras: string): Medidas {
  const barra = declaracoes(regras, '.lb-toolbar')
  const grupo = declaracoes(regras, '.lb-toolbar__group')
  const separador = declaracoes(regras, '.lb-toolbar__sep')
  const ler = (valor: string | undefined, padrao: number, como: (v: string) => number): number => (valor === undefined ? padrao : como(valor))
  return {
    lado: ler(barra.get('--lb-ferr'), antes.lado, px),
    respiroLateral: ler(barra.get('padding'), antes.respiroLateral, lateral),
    vaoEntreGrupos: ler(barra.get('column-gap') ?? barra.get('gap'), antes.vaoEntreGrupos, lateral),
    vaoNoGrupo: ler(grupo.get('column-gap') ?? grupo.get('gap'), antes.vaoNoGrupo, lateral),
    margemDoSeparador: ler(separador.get('margin'), antes.margemDoSeparador, lateral),
  }
}

const LARGURA_DO_SEPARADOR_PX = 1

/** A largura da barra numa fileira. O separador mora dentro do grupo que ele abre (todos menos o primeiro). */
function larguraDaBarra(m: Medidas): number {
  const grupos = TOOLBAR_SLOTS.map((botoes, i) => {
    const separador = i === 0 ? 0 : LARGURA_DO_SEPARADOR_PX + 2 * m.margemDoSeparador
    const vaos = i === 0 ? botoes.length - 1 : botoes.length
    return botoes.length * m.lado + separador + vaos * m.vaoNoGrupo
  })
  return 2 * m.respiroLateral + grupos.reduce((soma, largura) => soma + largura, 0) + (grupos.length - 1) * m.vaoEntreGrupos
}

async function lerBarra(): Promise<(vao: number) => Medidas> {
  const css = await lerMainCss()
  const degraus = degrausDe(css)
  expect(degraus.length, 'o main.css perdeu os degraus da barra').toBeGreaterThan(0)
  // Fora dos degraus: o começo do arquivo até o primeiro deles traz as regras de base da barra.
  const base = aplicar({ lado: NaN, respiroLateral: NaN, vaoEntreGrupos: NaN, vaoNoGrupo: NaN, margemDoSeparador: NaN }, css.slice(0, css.indexOf('@container lb-base')))
  expect(declaracoes(css, '.lb-toolbar__sep').get('width'), 'a largura do separador').toBe(`${LARGURA_DO_SEPARADOR_PX}px`)
  expect(Object.values(base).every(Number.isFinite), `as regras de base da barra: ${JSON.stringify(base)}`).toBe(true)
  return (vao) => degraus.filter((d) => valeNoVao(d.condicao, vao)).reduce((m, d) => aplicar(m, d.regras), base)
}

function vaos(de: number, ate: number): number[] {
  return Array.from({ length: Math.floor((ate - de) / PASSO_PX) + 1 }, (_, i) => de + i * PASSO_PX)
}

describe('os degraus da barra de ferramentas', () => {
  it('foram calculados para os botões que a barra tem hoje', () => {
    expect(TOOLBAR_SLOTS.flat(), AVISO).toHaveLength(BOTOES_DA_CONTA)
    expect(TOOLBAR_SLOTS, AVISO).toHaveLength(GRUPOS_DA_CONTA)
  })

  it(`a partir de ${VAO_DA_FILEIRA_UNICA_PX} px de vão a barra cabe numa fileira só`, async () => {
    const medidasNoVao = await lerBarra()
    const estouram = vaos(VAO_DA_FILEIRA_UNICA_PX, VAO_MAIOR_PX)
      .map((vao) => ({ vao, largura: larguraDaBarra(medidasNoVao(vao)) }))
      .filter(({ vao, largura }) => largura > vao)
    expect(estouram.slice(0, 3), `${AVISO} (${estouram.length} vãos estouram, de ${estouram[0]?.vao} a ${estouram.at(-1)?.vao} px)`).toEqual([])
  })

  // 15/12/2026: com 22 botões o de 38 px não cabe mais a 1280 nem a 1530 (decisão do Claude: 32 px nos dois).
  it('o lado do botão é o que o spec das larguras cobra: 32 px a 1280, a 1530 e a 1440, 28 a 1366', async () => {
    const medidasNoVao = await lerBarra()
    const VAO_POR_JANELA = { 1280: 858, 1366: 682, 1440: 756, 1530: 846 }
    expect(medidasNoVao(VAO_POR_JANELA[1280]).lado).toBe(32)
    expect(medidasNoVao(VAO_POR_JANELA[1530]).lado).toBe(32)
    expect(medidasNoVao(VAO_POR_JANELA[1440]).lado).toBe(32)
    expect(medidasNoVao(VAO_POR_JANELA[1366]).lado).toBe(28)
  })

  it('os botões só encostam onde o mesmo botão não caberia com os vãos de sempre', async () => {
    const medidasNoVao = await lerBarra()
    const comVaos = { vaoEntreGrupos: px('var(--lb-space-1)'), vaoNoGrupo: 2, margemDoSeparador: 4 }
    const encostados = vaos(300, VAO_MAIOR_PX).filter((vao) => medidasNoVao(vao).vaoNoGrupo === 0)
    expect(encostados.length, 'nenhum vão encosta os botões').toBeGreaterThan(0)
    const semPrecisar = encostados.filter((vao) => vao < VAO_DA_FILEIRA_UNICA_PX || larguraDaBarra({ ...medidasNoVao(vao), ...comVaos }) <= vao)
    expect(semPrecisar, 'vãos em que a barra encostou os botões à toa').toEqual([])
  })
})
