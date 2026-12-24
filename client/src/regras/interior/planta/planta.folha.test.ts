import { expect, it, vi } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { emPng, escrever, novaTela, type Tela } from '../../../texturas/meioTermo/moveis/folhaDeContato.testkit'
import type { Lado } from '../gradeDaSala'
import { candidatasDaCasa, escolherDiferentes, type PlantaGerada } from './gerador'
import { opcoesDaPlanta } from './limitesDaPlanta'
import { programaDaCasa, type UsoDoComodo } from './programa'
import type { EstrategiaDaPlanta } from './rascunho'

/*
 * A FOLHA DO P3a: só as paredes e as portas de 6 plantas da Casa de família, sem móvel, para o olho de arquiteto
 * (cômodo de tamanho de gente, nada de faixa fina, porta em lugar que faz sentido). A 31x15 da Vila Tasmaturi nas 3
 * riquezas (a melhor de cada), a 31x15 média na outra estratégia, uma 18x12 rica com a porta à direita e uma 10x8 média.
 * Pulada sem a variável. De `client/`: `FOLHA_DAS_PLANTAS_P3A=1 npx vitest run src/regras/interior/planta/planta.folha.test.ts`
 * grava `docs/design/cidade-viva/p3a-plantas.png`. Parede em preto, porta fechada em vermelho, aberta em laranja, a
 * entrada em verde; o fundo do cômodo pelo nível (público amarelo, serviço bege, privado azul, circulação cinza).
 */

const PEDIDO: unknown = import.meta.env.FOLHA_DAS_PLANTAS_P3A
const CASA_PX = 22
const PAINEL_L = 31 * CASA_PX + 60
const PAINEL_A = 15 * CASA_PX + 90
const MARGEM = 1
const PRETO: readonly [number, number, number] = [30, 30, 34]
const FUNDO: readonly [number, number, number] = [250, 250, 246]
const COR_DO_NIVEL: readonly (readonly [number, number, number])[] = [[247, 236, 196], [236, 222, 204], [205, 222, 240]]
const COR_DA_CIRCULACAO: readonly [number, number, number] = [214, 214, 214]
const PORTA_FECHADA: readonly [number, number, number] = [214, 40, 40]
const PORTA_ABERTA: readonly [number, number, number] = [240, 150, 40]
const ENTRADA: readonly [number, number, number] = [40, 160, 70]

const ROTULO: Readonly<Record<UsoDoComodo, string>> = {
  salaDeEstar: 'SALA', jantar: 'JANTAR', cozinha: 'COZINHA', quarto: 'QUARTO', banheiro: 'BANHO', lavabo: 'LAVABO',
  despensa: 'DESPENSA', porao: 'PORAO', adega: 'ADEGA', deposito: 'DEPOSITO', armazem: 'ARMAZEM', escritorio: 'ESCRIT',
  biblioteca: 'BIBLIO', capela: 'CAPELA', oficina: 'OFICINA', estabulo: 'ESTABULO', paiol: 'PAIOL', quintal: 'QUINTAL',
  hall: 'HALL', loja: 'LOJA', corredor: '',
}
const NOME_DA_ESTRATEGIA: Readonly<Record<EstrategiaDaPlanta, string>> = { corredorReto: 'CORREDOR RETO', hallCentral: 'HALL CENTRAL', salao: 'SALAO' }

interface CasaDaFolha {
  readonly W: number
  readonly H: number
  readonly lado: Lado
  readonly pos: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly estrategia?: EstrategiaDaPlanta
}

const CASAS: readonly CasaDaFolha[] = [
  { W: 31, H: 15, lado: 'sul', pos: 15, epoca: 'medieval', padrao: 'pobre' },
  { W: 31, H: 15, lado: 'sul', pos: 15, epoca: 'medieval', padrao: 'medio' },
  { W: 31, H: 15, lado: 'sul', pos: 15, epoca: 'medieval', padrao: 'rico' },
  { W: 31, H: 15, lado: 'sul', pos: 15, epoca: 'medieval', padrao: 'medio', estrategia: 'corredorReto' },
  { W: 18, H: 12, lado: 'leste', pos: 6, epoca: 'medieval', padrao: 'rico' },
  { W: 10, H: 8, lado: 'sul', pos: 4, epoca: 'moderno', padrao: 'medio' },
]

function retangulo(t: Tela, x: number, y: number, w: number, h: number, cor: readonly [number, number, number]): void {
  for (let j = Math.max(0, y); j < Math.min(t.altura, y + h); j += 1) {
    for (let i = Math.max(0, x); i < Math.min(t.largura, x + w); i += 1) {
      const k = (j * t.largura + i) * 3
      t.rgb[k] = cor[0]
      t.rgb[k + 1] = cor[1]
      t.rgb[k + 2] = cor[2]
    }
  }
}

/** A linha da aresta `chave` da grade, com `grossura` px. */
function aresta(t: Tela, ox: number, oy: number, colunas: number, chave: number, grossura: number, cor: readonly [number, number, number]): void {
  const i = chave >> 1
  const c = (i % colunas) - MARGEM
  const l = Math.floor(i / colunas) - MARGEM
  const meia = Math.floor(grossura / 2)
  if ((chave & 1) === 0) retangulo(t, ox + (c + 1) * CASA_PX - meia, oy + l * CASA_PX - meia, grossura, CASA_PX + grossura, cor)
  else retangulo(t, ox + c * CASA_PX - meia, oy + (l + 1) * CASA_PX - meia, CASA_PX + grossura, grossura, cor)
}

function desenhar(t: Tela, ox: number, oy: number, casa: CasaDaFolha, p: PlantaGerada, entrada: number): void {
  const { W, H } = casa
  const colunas = W + 2 * MARGEM
  for (const cm of p.comodos) {
    const circulacao = cm.comodo.uso === 'corredor' || cm.comodo.uso === 'hall'
    const cor = circulacao ? COR_DA_CIRCULACAO : COR_DO_NIVEL[cm.comodo.nivel]
    for (const i of cm.casas) retangulo(t, ox + ((i % colunas) - MARGEM) * CASA_PX, oy + (Math.floor(i / colunas) - MARGEM) * CASA_PX, CASA_PX, CASA_PX, cor)
  }
  for (const chave of p.paredes) aresta(t, ox, oy, colunas, chave, 3, PRETO)
  for (const porta of p.portas) for (const chave of porta.arestas) aresta(t, ox, oy, colunas, chave, 5, porta.aberta ? PORTA_ABERTA : PORTA_FECHADA)
  // O contorno e a porta da rua.
  retangulo(t, ox - 2, oy - 2, W * CASA_PX + 4, 4, PRETO)
  retangulo(t, ox - 2, oy + H * CASA_PX - 2, W * CASA_PX + 4, 4, PRETO)
  retangulo(t, ox - 2, oy - 2, 4, H * CASA_PX + 4, PRETO)
  retangulo(t, ox + W * CASA_PX - 2, oy - 2, 4, H * CASA_PX + 4, PRETO)
  const ec = (entrada % colunas) - MARGEM
  const el = Math.floor(entrada / colunas) - MARGEM
  if (casa.lado === 'sul') retangulo(t, ox + ec * CASA_PX, oy + H * CASA_PX - 3, CASA_PX, 6, ENTRADA)
  if (casa.lado === 'norte') retangulo(t, ox + ec * CASA_PX, oy - 3, CASA_PX, 6, ENTRADA)
  if (casa.lado === 'leste') retangulo(t, ox + W * CASA_PX - 3, oy + el * CASA_PX, 6, CASA_PX, ENTRADA)
  if (casa.lado === 'oeste') retangulo(t, ox - 3, oy + el * CASA_PX, 6, CASA_PX, ENTRADA)
  for (const cm of p.comodos) {
    const rotulo = ROTULO[cm.comodo.uso]
    if (rotulo === '') continue
    const cs = cm.casas.map((i) => (i % colunas) - MARGEM)
    const ls = cm.casas.map((i) => Math.floor(i / colunas) - MARGEM)
    const c0 = Math.min(...cs)
    const l0 = Math.min(...ls)
    const w = Math.max(...cs) - c0 + 1
    const h = Math.max(...ls) - l0 + 1
    const cx = ox + c0 * CASA_PX + (w * CASA_PX) / 2
    const cy = oy + l0 * CASA_PX + (h * CASA_PX) / 2
    const medida = `${w}X${h}`
    escrever(t, rotulo, Math.round(cx - (rotulo.length * 6) / 2), Math.round(cy - 9), 1, PRETO)
    escrever(t, medida, Math.round(cx - (medida.length * 6) / 2), Math.round(cy + 2), 1, PRETO)
  }
}

async function gravar(t: Tela, caminho: string): Promise<void> {
  const nodeFs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void; mkdirSync(caminho: string, opcoes: { recursive: true }): string | undefined }>('node:fs')
  const nodePath = await vi.importActual<{ dirname(caminho: string): string; resolve(...partes: string[]): string }>('node:path')
  const saida = nodePath.resolve(caminho)
  nodeFs.mkdirSync(nodePath.dirname(saida), { recursive: true })
  nodeFs.writeFileSync(saida, emPng(t))
}

it.skipIf(PEDIDO === undefined)('folha das plantas do P3a: 6 plantas, só paredes e portas', async () => {
  const t = novaTela(2 * PAINEL_L, 3 * PAINEL_A, FUNDO)
  const opcoes = opcoesDaPlanta()
  for (let k = 0; k < CASAS.length; k += 1) {
    const casa = CASAS[k]
    const colunas = casa.W + 2 * MARGEM
    const dentro = new Uint8Array(colunas * (casa.H + 2 * MARGEM))
    for (let l = 0; l < casa.H; l += 1) for (let c = 0; c < casa.W; c += 1) dentro[(l + MARGEM) * colunas + c + MARGEM] = 1
    const c = casa.lado === 'leste' ? casa.W - 1 : casa.lado === 'oeste' ? 0 : casa.pos
    const l = casa.lado === 'sul' ? casa.H - 1 : casa.lado === 'norte' ? 0 : casa.pos
    const entrada = (l + MARGEM) * colunas + c + MARGEM
    const programa = programaDaCasa('familia', casa.epoca, casa.padrao, casa.W * casa.H)
    if (programa === null) throw new Error('sem programa')
    const { candidatas } = candidatasDaCasa({ colunas, linhas: casa.H + 2 * MARGEM, dentro }, { entrada: { casa: entrada, lado: casa.lado }, programa, vez: 1, estrategias: casa.estrategia === undefined ? undefined : [casa.estrategia] })
    const p = escolherDiferentes(candidatas, opcoes, { colunas, linhas: casa.H + 2 * MARGEM })[0]
    expect(p, `planta ${k + 1}`).toBeDefined()
    if (p === undefined) continue
    const ox = (k % 2) * PAINEL_L + 30
    const oy = Math.floor(k / 2) * PAINEL_A + 20
    desenhar(t, ox, oy, casa, p, entrada)
    const comodos = p.comodos.filter((cm) => cm.comodo.uso !== 'corredor' && cm.comodo.uso !== 'hall').length
    escrever(t, `${k + 1}  ${casa.W}X${casa.H} ${casa.padrao.toUpperCase()} ${casa.epoca.toUpperCase()}`, ox, oy + casa.H * CASA_PX + 14, 2, PRETO)
    escrever(t, `${NOME_DA_ESTRATEGIA[p.estrategia]}, ${comodos} COMODOS, ${p.portas.length} PORTAS`, ox, oy + casa.H * CASA_PX + 36, 2, PRETO)
  }
  await gravar(t, '../docs/design/cidade-viva/p3a-plantas.png')
}, 120_000)
