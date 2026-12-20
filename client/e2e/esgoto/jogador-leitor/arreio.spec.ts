/**
 * ACEITE DO ARREIO DO JOGADOR-LEITOR (plano 10 do esgoto, seção 7), escrito ANTES do arreio:
 *   (i)   o laço roda 10 gestos e grava 10 linhas de registro;
 *   (ii)  a saída não contém nenhuma frase da cola nem do roteiro, nem id interno do mapa;
 *   (iii) a jogadora recusada pela porta trancada e pela válvula emperrada vê a frase de recusa, não o motivo interno.
 *   Somado em 20/12, depois da 2ª rodada cega (no mesmo teste da sala pequena): o "andar até" diz se ficou ao alcance
 *   do toque; o mestre vivo sem o mapa na tela não é queda; a página do mestre que recarrega é, com o motivo, os
 *   eventos da página e o print no registro.
 *   (iv) o vite segurado da LAN de mentira (`helpers/vigiaDoVite.ts`, ligado por padrão): o `full-reload` de verdade
 *   do vite (uma sonda fora de `src/`, importada pelo mestre e reescrita) não recarrega o mestre nem a jogadora; a
 *   página sem o vigia recarrega (a prova de que o vite mandou).
 * Mais um teste sem navegador: a sintaxe dos gestos e o cabeçalho COMO JOGAR sem nada da solução.
 *
 *   cd client; $env:PW_WORKERS='1'; $env:LAB_PROVAR_ESGOTO='1'; npx playwright test e2e/esgoto/jogador-leitor/arreio.spec.ts
 */
import { test, expect, type Page } from '@playwright/test'
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createEmptyMap } from '../../../src/lib/mapFactory'
import { serializeMap } from '../../../src/lib/mapFile'
import type { AutomacaoDoAcionavel, MapData, Pin, Token, Wall } from '../../../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa } from '../../helpers/lanDeMentira'
import { viteSolto } from '../../helpers/vigiaDoVite'
import { abrirArreio, discoDoEsgoto, type Arreio } from './arreio'
import { COMO_JOGAR, lerGesto } from './gestos'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AQUI = dirname(fileURLToPath(import.meta.url))
/** O mapa do aceite; `LAB_ARREIO_PASTA` aponta uma cópia congelada (a mesma variável do `jogar.spec.ts`). */
const DO_REPO = resolve(AQUI, '../../../../docs/design/esgoto-grande/grande')
const GRANDE = process.env.LAB_ARREIO_PASTA ?? DO_REPO
const TEMP = (process.env.TEMP ?? process.env.TMP ?? '.').replace(/[\\/]+$/, '')

/** O texto do jeito que se compara: minúsculo, sem marcação, só letras e números separados por um espaço. */
const normal = (texto: string): string =>
  texto
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Os trechos de 5 palavras de um texto. */
function trechos(texto: string): Set<string> {
  const palavras = normal(texto).split(' ').filter((p) => p !== '')
  const saida = new Set<string>()
  for (let i = 0; i + 5 <= palavras.length; i += 1) saida.add(palavras.slice(i, i + 5).join(' '))
  return saida
}

/** Todo texto que o jogo põe no mapa (rótulo, descrição, nome): o que o jogo mostra não é segredo da cola. */
function textosDoJogo(valor: unknown, saida: string[]): string[] {
  if (typeof valor === 'string') saida.push(valor)
  else if (Array.isArray(valor)) for (const v of valor) textosDoJogo(v, saida)
  else if (typeof valor === 'object' && valor !== null) for (const v of Object.values(valor)) textosDoJogo(v, saida)
  return saida
}

/** Os segredos: os trechos de 5 palavras da cola e do roteiro que o mapa não mostra ao jogador. */
function segredos(): string[] {
  const jogo = new Set<string>()
  for (const arquivo of ['map.json', 'adventure.json']) for (const t of textosDoJogo(JSON.parse(readFileSync(resolve(GRANDE, arquivo), 'utf8')), [])) for (const s of trechos(t)) jogo.add(s)
  // A cola e o roteiro vêm sempre do repo: a cópia congelada leva só o map.json e o adventure.json.
  const solucao = new Set([...trechos(readFileSync(resolve(DO_REPO, 'cola-do-mestre.md'), 'utf8')), ...trechos(readFileSync(resolve(DO_REPO, 'roteiro.md'), 'utf8'))])
  return [...solucao].filter((s) => !jogo.has(s))
}

/** Os ids internos do mapa grande (pino, objeto, parede, água, desafio, ficha) com hífen: nenhum vai à saída. */
function idsInternos(): string[] {
  const mapa = JSON.parse(readFileSync(resolve(GRANDE, 'map.json'), 'utf8')) as { pins: { id: string }[]; props: { id: string }[]; walls: { id: string }[]; aguas?: { id: string }[]; desafios?: { id: string }[] } // JSON do disco: só os ids das listas
  return [...mapa.pins, ...mapa.props, ...mapa.walls, ...(mapa.aguas ?? []), ...(mapa.desafios ?? [])].map((o) => o.id).filter((id) => id.includes('-') && id.length >= 6)
}

function vazamentos(saida: string): string[] {
  const n = ` ${normal(saida)} `
  const frases = segredos().filter((s) => n.includes(` ${s} `))
  const ids = idsInternos().filter((id) => saida.includes(id))
  const campos = ['automacao', 'abreCom', 'cola-do-mestre', 'roteiro.md', 'map.json'].filter((c) => saida.includes(c))
  return [...frases.map((f) => `frase: ${f}`), ...ids.map((i) => `id: ${i}`), ...campos.map((c) => `campo: ${c}`)]
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('sem navegador: a sintaxe dos gestos e o COMO JOGAR sem nada da solução', () => {
  expect(lerGesto('andar norte 3')).toEqual({ tipo: 'andar', direcao: 'norte', casas: 3 })
  expect(lerGesto('andar sudoeste')).toEqual({ tipo: 'andar', direcao: 'sudoeste', casas: 1 })
  expect(lerGesto('andar até p2')).toEqual({ tipo: 'andarAte', alvo: 'p2' })
  expect(lerGesto('abrir p1')).toEqual({ tipo: 'abrir', alvo: 'p1' })
  expect(lerGesto('usar chave p3')).toEqual({ tipo: 'usarChave', alvo: 'p3' })
  expect(lerGesto('ler n4')).toEqual({ tipo: 'ler', alvo: 'n4' })
  expect(lerGesto('pegar o2')).toEqual({ tipo: 'pegar', alvo: 'o2' })
  expect(lerGesto('puxar n1')).toEqual({ tipo: 'puxar', alvo: 'n1' })
  expect(lerGesto('girar o5')).toEqual({ tipo: 'girar', alvo: 'o5' })
  expect(lerGesto('encaixar m2 em 3')).toEqual({ tipo: 'encaixar', peca: 'm2', encaixe: 3 })
  expect(lerGesto('digitar 4 1 7')).toEqual({ tipo: 'digitar', numeros: [4, 1, 7] })
  expect(lerGesto('girar anel 2 -')).toEqual({ tipo: 'girarAnel', anel: 2, passo: -1 })
  expect(lerGesto('voar alto')).toEqual({ tipo: 'invalido', texto: 'voar alto' })
  expect(vazamentos(COMO_JOGAR)).toEqual([])
})

test('(i) e (ii): no esgoto grande, 10 gestos imprimem, gravam 10 linhas e nada da cola sai', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(600_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const registro = `${TEMP}/jogador-leitor/aceite-${Date.now()}.jsonl`
  const arreio: Arreio = await abrirArreio({ mestre, browser, baseURL, disco: discoDoEsgoto(GRANDE), aventura: 'Esgoto: o grande', codigo: 'LEITOR', registro, semente: 7 })
  const saidas: string[] = [arreio.boasVindas()]
  const gesto = async (texto: string): Promise<void> => {
    const saida = await arreio.executar(texto)
    console.log(`> ${texto}\n${saida}\n`)
    saidas.push(saida)
  }
  await gesto('olhar')
  await gesto('mochila')
  await gesto('andar leste 2')
  await gesto('andar oeste 2')
  await gesto(`ler ${arreio.maisPerto('pino') ?? 'n1'}`)
  const porta = arreio.maisPerto('porta') ?? 'p1'
  await gesto(`andar até ${porta}`)
  await gesto(`abrir ${porta}`)
  const alavanca = arreio.maisPerto('alavanca')
  await gesto(alavanca === null ? 'andar norte 1' : `andar até ${alavanca}`)
  await gesto(alavanca === null ? 'andar sul 1' : `puxar ${alavanca}`)
  await gesto('olhar')

  const linhas = readFileSync(registro, 'utf8').split('\n').filter((l) => l.trim() !== '')
  expect(linhas.length, '(i) 10 gestos, 10 linhas de registro').toBe(10)
  const passos = linhas.map((l) => JSON.parse(l) as { n: number; gesto: string; casasTotal: number; visto: number; robo: string[]; mestre: string }) // a linha que o arreio gravou
  expect(passos.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  expect(passos[9].visto, 'a parte do mapa vista cresce acima de 0').toBeGreaterThan(0)
  // O que a 1ª rodada cega não teve: casas andadas, o robô dizendo o que viu e o mestre no ar em todo gesto.
  expect(passos[9].casasTotal, 'ela sai da casa inicial').toBeGreaterThan(0)
  expect(passos.every((p) => p.robo.length > 0), 'o robô registra o que atendeu (ou "sem pedido")').toBe(true)
  expect(passos.every((p) => p.mestre === 'no ar'), 'o mestre respondeu o gesto todo').toBe(true)
  expect(saidas.every((s) => s.trim().length > 0), 'cada gesto imprime').toBe(true)
  expect(vazamentos(saidas.join('\n')), '(ii) nenhuma frase da cola ou do roteiro, nenhum id interno').toEqual([])
  await arreio.fechar()
})

// --------------------------------------------------------------- (iii): a sala pequena da recusa

const G = 50
const casa = (c: number): number => c * G + G / 2
const muro = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door })
const FRASE_DA_SALA = 'Presa. Nada gira enquanto a casa das bombas dorme.'
const AVENTURA_DA_SALA = 'TESTE-CLAUDE Sala da recusa'
const PASTA_DA_SALA = 'C:/appdata/maps/map_sala_da_recusa'

/** 10 x 8 casas: a Lara no meio, a válvula emperrada (Esgoto Parado) ao lado e a porta trancada a 1 casa. */
function discoDaSala(): Record<string, string> {
  const base = createEmptyMap('map_sala_da_recusa', AVENTURA_DA_SALA, 10, 8, G)
  // A lista de uma válvula como a do esgoto (sozinha, de perto, volta ao puxar de novo), emperrada com o Esgoto Parado.
  const automacao: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, emperrada: { ligada: true, quando: { tipo: 'estado', estadoId: 'estado-esgoto', valor: 'Parado' }, frase: FRASE_DA_SALA, fraseAoJogador: true }, efeitos: [{ tipo: 'porta', ligado: true, alvo: 'porta-trancada', valor: 'abrir' }] }
  const valvula: Pin = { id: 'valvula-presa', kind: 'alavanca', x: casa(4), y: casa(3), nome: 'Válvula', description: '', image: null, automacao }
  const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: casa(5), y: casa(4), size: 1, image: null, color: '#3cff00' }
  const mapa: MapData = {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 250, cy: 200, w: 480, h: 380 }, op: 'add', modifiers: {} }],
    walls: [muro('w-n', 0, 0, 10, 0), muro('w-l', 10, 0, 10, 8), muro('w-s', 10, 8, 0, 8), muro('w-o', 0, 8, 0, 0), muro('w-i-1', 7, 0, 7, 3), muro('porta-trancada', 7, 3, 7, 5, { open: false, locked: true, kind: 'normal' }), muro('w-i-2', 7, 5, 7, 8)],
    pins: [valvula],
    tokens: [lara],
  }
  const estados = [{ id: 'estado-esgoto', nome: 'Esgoto', valores: ['Parado', 'Funcionando'], atual: 'Parado' }]
  const aventura = { version: 1, id: 'adv_sala_da_recusa', name: AVENTURA_DA_SALA, startSceneId: 'scene_sala', scenes: [{ id: 'scene_sala', name: AVENTURA_DA_SALA, file: 'map.json' }], estados }
  return { [`${PASTA_DA_SALA}/map.json`]: serializeMap(mapa), [`${PASTA_DA_SALA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

test('(iii): a porta trancada e a válvula emperrada recusam com a frase, sem o motivo interno', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(300_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const registro = `${TEMP}/jogador-leitor/aceite-recusa-${Date.now()}.jsonl`
  const arreio = await abrirArreio({ mestre, browser, baseURL, disco: discoDaSala(), aventura: AVENTURA_DA_SALA, codigo: 'RECUSA', registro, semente: 7 })
  const valvula = arreio.maisPerto('alavanca')
  const porta = arreio.maisPerto('porta')
  expect(valvula, 'a válvula está à vista').not.toBeNull()
  expect(porta, 'a porta está à vista').not.toBeNull()
  // A 2ª rodada cega (20/12) ouviu "Andou 2 casas até o3." sem saber se já alcançava: o fim diz o alcance do toque.
  const ate = await arreio.executar(`andar até ${porta}`)
  console.log(`> andar até ${porta}\n${ate}`)
  expect.soft(ate).toContain(`${porta} está ao alcance do toque`)
  const naPorta = await arreio.executar(`abrir ${porta}`)
  console.log(`> abrir ${porta}\n${naPorta}`)
  expect(naPorta).toContain('Trancada')
  await arreio.executar(`andar até ${valvula}`)
  const naValvula = await arreio.executar(`puxar ${valvula}`)
  console.log(`> puxar ${valvula}\n${naValvula}`)
  expect(naValvula).toContain(FRASE_DA_SALA)
  for (const interno of ['stuck', 'locked', 'Parado', 'estado-esgoto', 'porta-trancada', 'valvula-presa', 'emperrada']) expect(`${naPorta}\n${naValvula}`, `sem "${interno}"`).not.toContain(interno)

  // A 1ª rodada cega (20/12, 03:31) não deu um passo e o arreio só dizia "não dá para seguir por aí": o passo barrado
  // traz a frase do host, e o gesto que não muda nada não repete a vista inteira.
  const naParede = await arreio.executar('andar norte 9')
  console.log(`> andar norte 9\n${naParede}`)
  expect(naParede).toMatch(/Parede no caminho|Fora do chão|Fora do mapa/)
  expect(naParede).not.toContain('não dá para seguir por aí')
  const deNovo = await arreio.executar(`abrir ${porta}`)
  console.log(`> abrir ${porta} (de novo)\n${deNovo}`)
  expect(deNovo).toContain('Nada mudou')
  expect(deNovo, 'sem a vista repetida').not.toContain('Portas:')

  // O mestre vivo, com o canal, mas sem o mapa na tela (a 2ª rodada cega chamou isso de queda na hora): o pulso
  // espera, diz onde o mestre está e o gesto segue.
  await mestre.evaluate(() => document.querySelectorAll('canvas').forEach((c) => c.remove()))
  const semMapa = await arreio.executar('olhar')
  console.log(`> olhar (mestre sem o mapa)\n${semMapa}`)
  expect.soft(semMapa).not.toContain('A MESA CAIU')
  expect.soft(semMapa).toContain('a tela do mestre está fora do mapa')
  const linhaSemMapa = JSON.parse(readFileSync(registro, 'utf8').trim().split('\n').at(-1) ?? '{}') as { mestre: string; avisoDoMestre?: string | null; fotoDoMestre?: string | null } // a linha que o arreio gravou (sem os campos antes de 20/12)
  expect.soft(linhaSemMapa.mestre).toBe('no ar')
  expect.soft(linhaSemMapa.avisoDoMestre ?? '').toContain('o mestre está noutra tela')
  expect.soft(linhaSemMapa.fotoDoMestre ?? null, 'o print do mestre sem o mapa').not.toBeNull()

  // A página do mestre que recarrega (o que derrubou a 2ª rodada cega): a mesa cai com o motivo, e o registro leva o
  // que a página disse e o print do instante.
  await mestre.reload()
  const recarregou = await arreio.executar('andar sul 1')
  console.log(`> andar sul 1 (mestre recarregado)\n${recarregou}`)
  expect(recarregou).toContain('A MESA CAIU')
  expect.soft(recarregou).toContain('recarregou')
  const ultima = JSON.parse(readFileSync(registro, 'utf8').trim().split('\n').at(-1) ?? '{}') as { mestre: string; eventosDoMestre?: { tipo: string }[]; fotoDoMestre?: string | null } // a linha que o arreio gravou (sem os campos antes de 20/12)
  expect(ultima.mestre, 'o registro marca a queda').toContain('caiu')
  expect.soft((ultima.eventosDoMestre ?? []).map((e) => e.tipo), 'o registro leva a navegação').toContain('navegou')
  expect.soft(ultima.fotoDoMestre ?? null, 'o print do mestre na queda').not.toBeNull()
  await arreio.fechar()
})

// --------------------------------------------------------------- (iv): o vite segurado da LAN de mentira

/** A marca do documento da página: muda a cada recarga. */
const origem = (p: Page): Promise<number> => p.evaluate(() => performance.timeOrigin)

test('(iv): a LAN de mentira segura o full-reload do vite no mestre e na jogadora; a página sem o vigia recarrega', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.skip(viteSolto(), 'com LAB_ARREIO_VITE=solto o vite chega às páginas')
  test.setTimeout(240_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  // Só os ajudantes de sempre, sem o arreio: o vite segurado é o padrão deles.
  // O código da mesa tem 6 letras (com 4, o "Entrar" da jogadora fica desligado).
  const codigo = 'VITEJA'
  const rede = await mestreAbreAMesa(mestre, { arquivos: discoDaSala(), aventura: AVENTURA_DA_SALA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-vite', nome: 'Bia', viewport: { width: 800, height: 600 }, espera: 30_000 })
  const semVigia = await (await browser.newContext({ baseURL })).newPage()
  await semVigia.goto('/player.html')
  // A sonda: um módulo fora de `src/` que só o mestre importa. Reescrita, ela não tem quem a aceite, e o vite manda
  // `full-reload` a todas as páginas, como na edição de outro agente em `src/regras/interior/` (20/12).
  const sonda = resolve(AQUI, `sondaDoVite-${Date.now()}.ts`)
  writeFileSync(sonda, 'export const sonda = 1\n')
  try {
    const antes = { mestre: await origem(mestre), jogadora: await origem(jogadora), semVigia: await origem(semVigia) }
    await mestre.evaluate(async (url) => {
      await import(url)
    }, `/e2e/esgoto/jogador-leitor/${basename(sonda)}`)
    writeFileSync(sonda, 'export const sonda = 2\n')
    await expect.poll(() => origem(semVigia).catch(() => antes.semVigia), { timeout: 20_000, message: 'a página sem o vigia recarrega: o vite mandou o full-reload' }).not.toBe(antes.semVigia)
    expect(await origem(mestre), 'o mestre não recarregou').toBe(antes.mestre)
    expect(await origem(jogadora), 'a jogadora não recarregou').toBe(antes.jogadora)
    await expect(mestre.locator('canvas').first(), 'a mesa segue na tela do mestre').toBeAttached()
    await expect(mestre.getByText(codigo).first(), 'a mesa online segue aberta').toBeVisible()
  } finally {
    unlinkSync(sonda)
    await semVigia.context().close()
  }
})
