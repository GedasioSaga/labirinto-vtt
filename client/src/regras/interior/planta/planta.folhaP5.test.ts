import { expect, it, vi } from 'vitest'
import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import type { Prop, RegionPoint } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { emPng, escrever, novaTela, type Tela } from '../../../texturas/meioTermo/moveis/folhaDeContato.testkit'
import { cantosDoObjeto, doMundoAoQuadro, type GradeDaSala } from '../gradeDaSala'
import { casaPlanejada, type CasaPlanejada, type PortaDaRua } from './casaPlanejada.fixture'
import type { UsoDoComodo } from './programa'
import type { EstrategiaDaPlanta } from './rascunho'

/*
 * A 1ª FOLHA DO P5: 15 plantas da Casa de família MOBILIADAS, no molde da folha do P3a (paredes em preto, porta
 * fechada em vermelho, aberta em laranja, o fundo do cômodo pelo nível, o nome e a medida), agora com os móveis: o
 * móvel que barra em marrom e o de chão (tapete, esteira) em bege. A 31x15 da Vila Tasmaturi nas 3 riquezas
 * medievais, a 31x15 pobre moderna e a 2ª planta da média; a 18x12 nas 3 riquezas das 2 épocas; a 10x8 em 4.
 * Pulada sem a variável. De `client/`: `FOLHA_DO_P5=1 npx vitest run src/regras/interior/planta/planta.folhaP5.test.ts`
 * grava `docs/design/cidade-viva/p5-folha.png`.
 */

const PEDIDO: unknown = import.meta.env.FOLHA_DO_P5
const CASA_PX = 22
const COLUNAS_DA_FOLHA = 3
/** Até qual vez a folha procura uma planta para a casa. */
const VEZES_DA_FOLHA = 10
const PAINEL_L = 31 * CASA_PX + 60
const PAINEL_A = 15 * CASA_PX + 90
type Cor = readonly [number, number, number]
const PRETO: Cor = [30, 30, 34]
const FUNDO: Cor = [250, 250, 246]
const COR_DO_NIVEL: readonly Cor[] = [[247, 236, 196], [236, 222, 204], [205, 222, 240]]
const COR_DA_CIRCULACAO: Cor = [214, 214, 214]
const PORTA_FECHADA: Cor = [214, 40, 40]
const PORTA_ABERTA: Cor = [240, 150, 40]
const MOVEL: Cor = [128, 88, 56]
const MOVEL_DO_CHAO: Cor = [214, 188, 150]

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
  readonly porta: PortaDaRua
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** Qual planta do conjunto (0 = a 1ª). */
  readonly escolha?: number
}

const VILA: PortaDaRua = { aresta: 2, casa: 15 }
const CASAS: readonly CasaDaFolha[] = [
  { W: 31, H: 15, porta: VILA, epoca: 'medieval', padrao: 'pobre' },
  { W: 31, H: 15, porta: VILA, epoca: 'medieval', padrao: 'medio' },
  { W: 31, H: 15, porta: VILA, epoca: 'medieval', padrao: 'rico' },
  { W: 31, H: 15, porta: VILA, epoca: 'moderno', padrao: 'pobre' },
  { W: 31, H: 15, porta: VILA, epoca: 'medieval', padrao: 'medio', escolha: 1 },
  { W: 18, H: 12, porta: { aresta: 2, casa: 5 }, epoca: 'medieval', padrao: 'pobre' },
  { W: 18, H: 12, porta: { aresta: 2, casa: 9 }, epoca: 'medieval', padrao: 'medio' },
  { W: 18, H: 12, porta: { aresta: 1, casa: 6 }, epoca: 'medieval', padrao: 'rico' },
  { W: 18, H: 12, porta: { aresta: 2, casa: 9 }, epoca: 'moderno', padrao: 'pobre' },
  { W: 18, H: 12, porta: { aresta: 0, casa: 9 }, epoca: 'moderno', padrao: 'medio' },
  { W: 18, H: 12, porta: { aresta: 2, casa: 9 }, epoca: 'moderno', padrao: 'rico' },
  { W: 10, H: 8, porta: { aresta: 2, casa: 4 }, epoca: 'medieval', padrao: 'pobre' },
  { W: 10, H: 8, porta: { aresta: 2, casa: 4 }, epoca: 'medieval', padrao: 'medio' },
  { W: 10, H: 8, porta: { aresta: 3, casa: 3 }, epoca: 'moderno', padrao: 'medio' },
  { W: 10, H: 8, porta: { aresta: 2, casa: 4 }, epoca: 'moderno', padrao: 'rico' },
]

function retangulo(t: Tela, x: number, y: number, w: number, h: number, cor: Cor): void {
  for (let j = Math.max(0, y); j < Math.min(t.altura, y + h); j += 1) {
    for (let i = Math.max(0, x); i < Math.min(t.largura, x + w); i += 1) {
      const k = (j * t.largura + i) * 3
      t.rgb[k] = cor[0]
      t.rgb[k + 1] = cor[1]
      t.rgb[k + 2] = cor[2]
    }
  }
}

/** O quadrilátero convexo (em px da folha) pintado, encolhido 1 px para os móveis vizinhos se separarem. */
function quad(t: Tela, q: readonly RegionPoint[], cor: Cor): void {
  const xs = q.map((p) => p.x)
  const ys = q.map((p) => p.y)
  const dentro = (x: number, y: number): boolean => {
    let sinal = 0
    for (let k = 0; k < q.length; k += 1) {
      const a = q[k]
      const b = q[(k + 1) % q.length]
      const v = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
      if (Math.abs(v) < 1e-9) continue
      if (sinal === 0) sinal = Math.sign(v)
      else if (Math.sign(v) !== sinal) return false
    }
    return true
  }
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y += 1) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x += 1) if (dentro(x + 0.5, y + 0.5)) retangulo(t, x, y, 1, 1, cor)
  }
}

/** A linha da aresta `chave` da grade da casa, com `grossura` px. */
function aresta(t: Tela, ox: number, oy: number, g: GradeDaSala, chave: number, grossura: number, cor: Cor): void {
  const i = chave >> 1
  const c = i % g.colunas
  const l = Math.floor(i / g.colunas)
  const meia = Math.floor(grossura / 2)
  if ((chave & 1) === 0) retangulo(t, ox + (c + 1) * CASA_PX - meia, oy + l * CASA_PX - meia, grossura, CASA_PX + grossura, cor)
  else retangulo(t, ox + c * CASA_PX - meia, oy + (l + 1) * CASA_PX - meia, CASA_PX + grossura, grossura, cor)
}

function desenhar(t: Tela, ox: number, oy: number, casa: CasaPlanejada): void {
  const { grade: g, planta: p, aplicada } = casa
  const naFolha = (pt: RegionPoint): RegionPoint => {
    const q = doMundoAoQuadro(g.quadro, pt)
    return { x: ox + ((q.x - g.quadro.origem.x) / g.lado) * CASA_PX, y: oy + ((q.y - g.quadro.origem.y) / g.lado) * CASA_PX }
  }
  for (let i = 0; i < g.dentro.length; i += 1) if (g.dentro[i] === 1) retangulo(t, ox + (i % g.colunas) * CASA_PX, oy + Math.floor(i / g.colunas) * CASA_PX, CASA_PX, CASA_PX, COR_DA_CIRCULACAO)
  for (const cm of p.comodos) {
    const circulacao = cm.comodo.uso === 'corredor' || cm.comodo.uso === 'hall'
    const cor = circulacao ? COR_DA_CIRCULACAO : COR_DO_NIVEL[cm.comodo.nivel]
    for (const i of cm.casas) retangulo(t, ox + (i % g.colunas) * CASA_PX, oy + Math.floor(i / g.colunas) * CASA_PX, CASA_PX, CASA_PX, cor)
  }
  // O chão primeiro (o tapete fica embaixo), depois o que barra.
  const ordem = (m: Prop): number => (ehMovelDoChao(m.mobilia) ? 0 : 1)
  for (const m of [...aplicada.moveis].sort((a, b) => ordem(a) - ordem(b))) quad(t, cantosDoObjeto(m, 1).map(naFolha), ehMovelDoChao(m.mobilia) ? MOVEL_DO_CHAO : MOVEL)
  for (const chave of p.paredes) aresta(t, ox, oy, g, chave, 3, PRETO)
  for (const porta of p.portas) for (const chave of porta.arestas) aresta(t, ox, oy, g, chave, 5, porta.aberta ? PORTA_ABERTA : PORTA_FECHADA)
  // As paredes de fora da casa (a porta da rua em laranja, aberta como na sala de prova).
  for (const w of casa.mapa.walls) {
    if (w.planta !== undefined) continue
    const a = naFolha({ x: w.x1, y: w.y1 })
    const b = naFolha({ x: w.x2, y: w.y2 })
    retangulo(t, Math.round(Math.min(a.x, b.x)) - 2, Math.round(Math.min(a.y, b.y)) - 2, Math.round(Math.abs(b.x - a.x)) + 4, Math.round(Math.abs(b.y - a.y)) + 4, w.door === null ? PRETO : PORTA_ABERTA)
  }
  for (const cm of p.comodos) {
    const rotulo = ROTULO[cm.comodo.uso]
    if (rotulo === '') continue
    const cs = cm.casas.map((i) => i % g.colunas)
    const ls = cm.casas.map((i) => Math.floor(i / g.colunas))
    const c0 = Math.min(...cs)
    const l0 = Math.min(...ls)
    const w = Math.max(...cs) - c0 + 1
    const h = Math.max(...ls) - l0 + 1
    const cx = ox + c0 * CASA_PX + (w * CASA_PX) / 2
    const cy = oy + l0 * CASA_PX + 9
    const nome = rotuloQueCabe(rotulo, w, h)
    if (nome === '') continue
    retangulo(t, Math.round(cx - (nome.length * LETRA_PX) / 2) - 1, Math.round(cy) - 1, nome.length * LETRA_PX + 2, 9, FUNDO)
    escrever(t, nome, Math.round(cx - (nome.length * LETRA_PX) / 2), Math.round(cy), 1, PRETO)
  }
}

/** A largura de uma letra do `escrever` na escala 1, em px. */
const LETRA_PX = 6
/** A folga de cada lado do rótulo dentro do cômodo, em px (a parede e o fundo do rótulo). */
const FOLGA_DO_ROTULO_PX = 3

/**
 * O rótulo que cabe na largura do cômodo (P5.2: 'DESPENSA 3X6QUARTO 3X6' saía colado na planta 1): o nome e a medida;
 * sem lugar, só o nome; sem lugar nem para ele, o nome cortado. Nunca passa da parede, então nunca toca o do vizinho.
 */
function rotuloQueCabe(rotulo: string, w: number, h: number): string {
  const cabem = Math.floor((w * CASA_PX - 2 * FOLGA_DO_ROTULO_PX) / LETRA_PX)
  const inteiro = `${rotulo} ${w}X${h}`
  if (inteiro.length <= cabem) return inteiro
  return rotulo.slice(0, Math.max(0, cabem))
}

async function gravar(t: Tela, caminho: string): Promise<void> {
  const nodeFs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void; mkdirSync(caminho: string, opcoes: { recursive: true }): string | undefined }>('node:fs')
  const nodePath = await vi.importActual<{ dirname(caminho: string): string; resolve(...partes: string[]): string }>('node:path')
  const saida = nodePath.resolve(caminho)
  nodeFs.mkdirSync(nodePath.dirname(saida), { recursive: true })
  nodeFs.writeFileSync(saida, emPng(t))
}

it.skipIf(PEDIDO === undefined)('a 1ª folha do P5: 15 plantas mobiliadas', async () => {
  const linhas = Math.ceil(CASAS.length / COLUNAS_DA_FOLHA)
  const t = novaTela(COLUNAS_DA_FOLHA * PAINEL_L, linhas * PAINEL_A, FUNDO)
  CASAS.forEach((c, k) => {
    // A vez 1; sem planta nela (a 31x15 pobre moderna), a 1ª vez que dá, até a 10ª, escrita no painel.
    let vez = 1
    let casa = casaPlanejada(`${c.W}x${c.H}`, c.W, c.H, c.porta, c.epoca, c.padrao, vez, c.escolha ?? 0)
    while (casa === null && vez < VEZES_DA_FOLHA) {
      vez += 1
      casa = casaPlanejada(`${c.W}x${c.H}`, c.W, c.H, c.porta, c.epoca, c.padrao, vez, c.escolha ?? 0)
    }
    expect(casa, `casa ${k + 1}`).not.toBeNull()
    if (casa === null) return
    const ox = (k % COLUNAS_DA_FOLHA) * PAINEL_L + 30
    const oy = Math.floor(k / COLUNAS_DA_FOLHA) * PAINEL_A + 20
    desenhar(t, ox, oy, casa)
    const comodos = casa.planta.comodos.filter((cm) => cm.comodo.uso !== 'corredor' && cm.comodo.uso !== 'hall').length
    escrever(t, `${k + 1}  ${c.W}X${c.H} ${c.padrao.toUpperCase()} ${c.epoca.toUpperCase()}${vez > 1 ? ` VEZ ${vez}` : ''}`, ox, oy + c.H * CASA_PX + 14, 2, PRETO)
    escrever(t, `${NOME_DA_ESTRATEGIA[casa.planta.estrategia]}, ${comodos} COMODOS, ${casa.aplicada.moveis.length} MOVEIS`, ox, oy + c.H * CASA_PX + 36, 2, PRETO)
  })
  await gravar(t, '../docs/design/cidade-viva/p5-folha.png')
}, 300_000)
