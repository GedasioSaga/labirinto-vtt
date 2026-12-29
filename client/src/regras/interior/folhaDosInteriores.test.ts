import { it, vi } from 'vitest'
import type { RegionPoint } from '../../types/map'
import { tracosDoGlifo } from '../../lib/mobilia'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { chaveDoMovel } from '../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel } from '../../texturas/meioTermo/moveis'
import { colar, emPng, escrever, novaTela, type Tela } from '../../texturas/meioTermo/moveis/folhaDeContato.testkit'
import { mobiliada } from './comodosDaMesa.testkit'
import type { OpcoesDoArranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import { faixaLivre } from './faixaLivre'
import { cantosDoObjeto, doMundoAoQuadro, doQuadroAoMundo, girar, gradeDaSala, noQuadro, type GradeDaSala } from './gradeDaSala'
import type { PecaPosta } from './colocacao'
import { CASA_INTEIRA, MODELOS_DE_INTERIOR, modeloDeInterior, type ModeloDeInterior, type PapelDaPeca } from './modelos'
import { todasAsVariantes, varianteDoModelo } from './variantes'
import { formaDeL, GRADE_DE_PROVA, redonda, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'

/**
 * FOLHA DE CONTATO DOS INTERIORES (I2): os 12 modelos em 7 salas (6x5, 4x3, L 8x7, girada 30°, redonda, 2x2 e com
 * porta secreta), semente 1, Medieval e Médio. Não é teste: não reprova nada, só desenha. Cada móvel é o retângulo da
 * pegada, na cor do papel, com o glifo do catálogo por cima (a cabeceira do glifo é o lado das costas). A faixa livre
 * aparece em verde; a porta, em vermelho; a secreta, em roxo. Embaixo, o modelo, a sala, as peças e o que faltou.
 *
 * A segunda folha (18/12) mostra as variantes da pesquisa: uma linha por modelo, a base e cada variante na sala ideal
 * dela, com o código e o nome embaixo (Medieval, salvo a só moderna; o primeiro padrão dela).
 *
 * COMO RODAR, de `C:/dev/labirinto/client`:
 *   FOLHA_DOS_INTERIORES=1 rtk proxy npx vitest run src/regras/interior/folhaDosInteriores.test.ts
 * (no PowerShell: `$env:FOLHA_DOS_INTERIORES='1'; ...`). Sem a variável o arquivo é pulado. Sai em
 * `docs/design/cidade-viva/interiores.png` e `docs/design/cidade-viva/variantes.png`.
 */

/** Da pasta `client/`, de onde o vitest roda. */
const SAIDA = '../docs/design/cidade-viva/interiores.png'
const SAIDA_DAS_VARIANTES = '../docs/design/cidade-viva/variantes.png'
/** O quadro da folha das variantes, maior: a sala ideal vai de 2x2 a 14x10 e encolhe para caber. */
const LARGURA_DA_VARIANTE = 270
const ALTURA_DA_VARIANTE = 230
const PEDIDO: unknown = import.meta.env.FOLHA_DOS_INTERIORES
/** A folha das casas grandes (18/12) sai sozinha, com a sua variável: as duas de cima não mudam. */
const PEDIDO_DAS_CASAS: unknown = import.meta.env.FOLHA_DAS_CASAS_GRANDES
const SAIDA_DAS_CASAS = '../docs/design/cidade-viva/casas-grandes.png'
const ZONA: Cor = [250, 245, 235]
/** Pixels por casa na folha. */
const PX_POR_CASA = 20
const LARGURA_DO_QUADRO = 230
const ALTURA_DO_DESENHO = 190
const ALTURA_DO_TEXTO = 40
const MARGEM = 12
type Cor = readonly [number, number, number]
const FUNDO: Cor = [34, 36, 40]
const CHAO: Cor = [196, 164, 120]
const FAIXA: Cor = [120, 200, 120]
const PAREDE: Cor = [30, 26, 24]
const PORTA: Cor = [210, 40, 40]
const SECRETA: Cor = [170, 70, 210]
const TEXTO: Cor = [235, 235, 235]
const FALTOU: Cor = [255, 150, 120]
const COR_DO_PAPEL: Readonly<Record<PapelDaPeca | 'cadeira', Cor>> = {
  cama: [70, 110, 200],
  armario: [110, 80, 55],
  estante: [140, 100, 65],
  guarda: [175, 135, 60],
  mesaComCadeiras: [125, 80, 45],
  cadeira: [225, 145, 60],
  assento: [205, 120, 60],
  balcao: [150, 40, 40],
  bancada: [105, 105, 110],
  fogo: [225, 85, 30],
  altar: [215, 200, 120],
  banheiro: [90, 175, 210],
  enfeite: [110, 165, 95],
}

function pintar(t: Tela, x: number, y: number, cor: Cor, alfa = 1): void {
  if (x < 0 || y < 0 || x >= t.largura || y >= t.altura) return
  const d = (y * t.largura + x) * 3
  for (let c = 0; c < 3; c += 1) t.rgb[d + c] = Math.round(cor[c] * alfa + t.rgb[d + c] * (1 - alfa))
}

function dentro(p: RegionPoint, poligono: readonly RegionPoint[]): boolean {
  let d = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i, i += 1) {
    const a = poligono[i]
    const b = poligono[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) d = !d
  }
  return d
}

function encher(t: Tela, poligono: readonly RegionPoint[], cor: Cor, alfa = 1): void {
  const xs = poligono.map((p) => p.x)
  const ys = poligono.map((p) => p.y)
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y += 1) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x += 1) if (dentro({ x: x + 0.5, y: y + 0.5 }, poligono)) pintar(t, x, y, cor, alfa)
  }
}

function linha(t: Tela, a: RegionPoint, b: RegionPoint, cor: Cor, grossura: number, tracejada = false): void {
  const passos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2))
  const meia = Math.floor(grossura / 2)
  for (let k = 0; k <= passos; k += 1) {
    if (tracejada && Math.floor(k / 6) % 2 === 1) continue
    const x = Math.round(a.x + ((b.x - a.x) * k) / passos)
    const y = Math.round(a.y + ((b.y - a.y) * k) / passos)
    for (let dy = -meia; dy < grossura - meia; dy += 1) for (let dx = -meia; dx < grossura - meia; dx += 1) pintar(t, x + dx, y + dy, cor)
  }
}

/** Texto da fonte 5x7: maiúsculas sem acento. */
function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
}

/** O papel de cada tipo em qualquer modelo (a Casa inteira põe peças de vários): o da primeira peça que o tem. */
const PAPEL_DO_TIPO: ReadonlyMap<string, PapelDaPeca | 'cadeira'> = (() => {
  const m = new Map<string, PapelDaPeca | 'cadeira'>()
  for (const modelo of MODELOS_DE_INTERIOR) {
    for (const v of todasAsVariantes(modelo)) {
      for (const p of v.pecas) {
        for (const c of p.candidatos) if (!m.has(c.tipo)) m.set(c.tipo, p.papel)
        for (const c of p.cadeiras?.candidatos ?? []) if (!m.has(c.tipo)) m.set(c.tipo, 'cadeira')
      }
    }
  }
  return m
})()

/** O lado do maior quadrado de casas da sala sem peça nenhuma em cima (o tapete conta). */
function vazioDoArranjo(g: GradeDaSala, pecas: readonly PecaPosta[]): number {
  const cheia = new Uint8Array(g.dentro.length)
  for (const p of pecas) {
    const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }).map((q) => doMundoAoQuadro(g.quadro, q))
    const xs = cantos.map((q) => (q.x - g.quadro.origem.x) / g.lado)
    const ys = cantos.map((q) => (q.y - g.quadro.origem.y) / g.lado)
    for (let l = Math.max(0, Math.floor(Math.min(...ys) + 0.05)); l < Math.min(g.linhas, Math.ceil(Math.max(...ys) - 0.05)); l += 1) {
      for (let c = Math.max(0, Math.floor(Math.min(...xs) + 0.05)); c < Math.min(g.colunas, Math.ceil(Math.max(...xs) - 0.05)); c += 1) cheia[l * g.colunas + c] = 1
    }
  }
  const lado = new Int32Array(g.dentro.length)
  let maior = 0
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] === 0 || g.ocupada[i] === 1 || cheia[i] === 1) continue
    const c = i % g.colunas
    lado[i] = c === 0 || i < g.colunas ? 1 : 1 + Math.min(lado[i - 1], lado[i - g.colunas], lado[i - g.colunas - 1])
    maior = Math.max(maior, lado[i])
  }
  return maior
}

interface SalaDaFolha {
  readonly rotulo: string
  readonly sala: SalaDeProva
}

const SALAS: readonly SalaDaFolha[] = [
  { rotulo: '6X5', sala: salaDeProva({ nome: '6x5', pontos: retangulo(6, 5), portas: [{ aresta: 2, casa: 2 }] }) },
  { rotulo: '4X3', sala: salaDeProva({ nome: '4x3', pontos: retangulo(4, 3), portas: [{ aresta: 2, casa: 1 }] }) },
  { rotulo: 'L 8X7', sala: salaDeProva({ nome: 'L', pontos: formaDeL(8, 7), portas: [{ aresta: 5, casa: 2 }, { aresta: 3, casa: 1 }] }) },
  { rotulo: 'GIRADA 30', sala: salaDeProva({ nome: 'girada', pontos: retangulo(7, 5), portas: [{ aresta: 2, casa: 3 }], giro: 30 }) },
  { rotulo: 'REDONDA', sala: salaDeProva({ nome: 'redonda', pontos: redonda(3.5, 16), portas: [{ aresta: 4, casa: 0 }] }) },
  { rotulo: '2X2', sala: salaDeProva({ nome: '2x2', pontos: retangulo(2, 2), portas: [{ aresta: 2, casa: 0 }] }) },
  { rotulo: 'SECRETA', sala: salaDeProva({ nome: 'secreta', pontos: retangulo(6, 5), portas: [{ aresta: 2, casa: 1 }, { aresta: 1, casa: 2, secreta: true }] }) },
]

interface QuadroDaFolha {
  readonly sala: SalaDeProva
  readonly modelo: ModeloDeInterior
  readonly opcoes: OpcoesDoArranjo
  readonly titulo: readonly string[]
  readonly largura: number
  readonly altura: number
  /** Até quantas letras cabem numa linha embaixo. */
  readonly letras: number
}

function quadro(t: Tela, ox: number, oy: number, q: QuadroDaFolha): void {
  const { modelo } = q
  const { mapa, salaId } = q.sala
  const poligono = mapa.regions[0].points
  const xs = poligono.map((p) => p.x)
  const ys = poligono.map((p) => p.y)
  const casasX = (Math.max(...xs) - Math.min(...xs)) / GRADE_DE_PROVA
  const casasY = (Math.max(...ys) - Math.min(...ys)) / GRADE_DE_PROVA
  const escala = Math.min(PX_POR_CASA, (q.largura - 12) / casasX, (q.altura - 12) / casasY) / GRADE_DE_PROVA
  const larguraPx = casasX * GRADE_DE_PROVA * escala
  const alturaPx = casasY * GRADE_DE_PROVA * escala
  const bx = ox + (q.largura - larguraPx) / 2
  const by = oy + (q.altura - alturaPx) / 2
  const naFolha = (p: RegionPoint): RegionPoint => ({ x: bx + (p.x - Math.min(...xs)) * escala, y: by + (p.y - Math.min(...ys)) * escala })
  encher(t, poligono.map(naFolha), CHAO)
  const g = gradeDaSala(mapa, salaId)
  const linhas: { texto: string; cor: Cor }[] = q.titulo.map((texto) => ({ texto: semAcento(texto), cor: TEXTO }))
  if (g === null) {
    linhas.push({ texto: 'SEM GRADE', cor: FALTOU })
  } else {
    const faixa = faixaLivre(g)
    for (let i = 0; i < g.dentro.length; i += 1) {
      if (faixa.reservada[i] === 0) continue
      const c = i % g.colunas
      const l = Math.floor(i / g.colunas)
      const cantos = [noQuadro(g, c, l), noQuadro(g, c + 1, l), noQuadro(g, c + 1, l + 1), noQuadro(g, c, l + 1)].map((p) => naFolha(doQuadroAoMundo(g.quadro, p)))
      encher(t, cantos, FAIXA, 0.55)
    }
    const a = arranjarNaSala(g, modelo, q.opcoes)
    const pecasDaVariante = varianteDoModelo(modelo, a.variante).pecas
    // As zonas da Casa inteira: o contorno tracejado claro, por baixo dos móveis.
    for (const z of a.zonas ?? []) {
      const cantos = z.cantos.map(naFolha)
      for (let k = 0; k < 4; k += 1) linha(t, cantos[k], cantos[(k + 1) % 4], ZONA, 1, true)
    }
    // O de chão por baixo, como no mapa (`pixi/drawProps.ts`): o tapete `sob` (P4) fica embaixo da cama.
    for (const p of [...a.pecas].sort((x, y) => Number(ehMovelDoChao(y.tipo)) - Number(ehMovelDoChao(x.tipo)))) {
      const papel = p.peca.endsWith(':cadeira') ? 'cadeira' : (pecasDaVariante.find((x) => x.id === p.peca)?.papel ?? PAPEL_DO_TIPO.get(p.tipo) ?? 'enfeite')
      const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }).map(naFolha)
      encher(t, cantos, COR_DO_PAPEL[papel], papel === 'enfeite' ? 0.6 : 0.95)
      for (let k = 0; k < 4; k += 1) linha(t, cantos[k], cantos[(k + 1) % 4], PAREDE, 1)
      const centro = { x: p.x, y: p.y }
      for (const tr of tracosDoGlifo(p.tipo, p.largura, p.altura)) {
        const de = naFolha(girar({ x: p.x + tr.x1, y: p.y + tr.y1 }, centro, p.giro))
        const ate = naFolha(girar({ x: p.x + tr.x2, y: p.y + tr.y2 }, centro, p.giro))
        linha(t, de, ate, [245, 240, 225], 1)
      }
    }
    linhas.push({ texto: `${a.pecas.length} PECAS, VAZIO ${vazioDoArranjo(g, a.pecas)}X${vazioDoArranjo(g, a.pecas)}`, cor: TEXTO })
    if (a.zonas !== undefined) linhas.push({ texto: semAcento(a.zonas.map((z) => `${modeloDeInterior(z.modelo)?.nome ?? z.modelo} ${z.pecas}`).join(', ')), cor: TEXTO })
    if (a.faltou.length > 0) linhas.push({ texto: semAcento(`FALTOU ${a.faltou.map((f) => f.peca).join(' ')}`), cor: FALTOU })
  }
  for (const w of mapa.walls) {
    const cor = w.door === null ? PAREDE : w.door.secret === true ? SECRETA : PORTA
    linha(t, naFolha({ x: w.x1, y: w.y1 }), naFolha({ x: w.x2, y: w.y2 }), cor, w.door === null ? 3 : 4, w.door?.secret === true)
  }
  linhas.forEach((l, k) => escrever(t, l.texto.slice(0, q.letras), ox + 4, oy + q.altura + 4 + k * 11, 1, l.cor))
}

async function gravar(t: Tela, caminho: string): Promise<void> {
  const nodeFs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void; mkdirSync(caminho: string, opcoes: { recursive: true }): string | undefined }>('node:fs')
  const nodePath = await vi.importActual<{ dirname(caminho: string): string; resolve(...partes: string[]): string }>('node:path')
  const saida = nodePath.resolve(caminho)
  nodeFs.mkdirSync(nodePath.dirname(saida), { recursive: true })
  nodeFs.writeFileSync(saida, emPng(t))
}

it.skipIf(PEDIDO === undefined)('folha de contato dos interiores', async () => {
  const alturaDoQuadro = ALTURA_DO_DESENHO + ALTURA_DO_TEXTO
  const t = novaTela(MARGEM * 2 + SALAS.length * LARGURA_DO_QUADRO, MARGEM * 2 + MODELOS_DE_INTERIOR.length * alturaDoQuadro, FUNDO)
  MODELOS_DE_INTERIOR.forEach((modelo, m) =>
    SALAS.forEach((sd, s) =>
      quadro(t, MARGEM + s * LARGURA_DO_QUADRO, MARGEM + m * alturaDoQuadro, {
        sala: sd.sala,
        modelo,
        opcoes: { semente: 1 },
        titulo: [`${modelo.nome} ${sd.rotulo}`],
        largura: LARGURA_DO_QUADRO,
        altura: ALTURA_DO_DESENHO,
        letras: 37,
      }),
    ),
  )
  await gravar(t, SAIDA)
})

it.skipIf(PEDIDO === undefined)('folha de contato das variantes', async () => {
  const alturaDoQuadro = ALTURA_DA_VARIANTE + ALTURA_DO_TEXTO + 12
  const colunas = Math.max(...MODELOS_DE_INTERIOR.map((m) => todasAsVariantes(m).length))
  const t = novaTela(MARGEM * 2 + colunas * LARGURA_DA_VARIANTE, MARGEM * 2 + MODELOS_DE_INTERIOR.length * alturaDoQuadro, FUNDO)
  MODELOS_DE_INTERIOR.forEach((modelo, m) =>
    todasAsVariantes(modelo).forEach((v, k) => {
      const [w, h] = v.ideal
      const epoca = v.epoca === 'moderno' ? 'moderno' : 'medieval'
      const padrao = v.padroes?.[0] ?? 'medio'
      const sala = salaDeProva({ nome: `${w}x${h}`, pontos: retangulo(w, h), portas: [{ aresta: 2, casa: Math.floor(w / 2) }] })
      quadro(t, MARGEM + k * LARGURA_DA_VARIANTE, MARGEM + m * alturaDoQuadro, {
        sala,
        modelo,
        opcoes: { semente: 1, epoca, padrao, variante: v.id },
        titulo: [v.codigo === '' ? `${modelo.nome} (base)` : `${v.codigo} ${v.nome}`, `${w}X${h} ${epoca} ${padrao}`],
        largura: LARGURA_DA_VARIANTE,
        altura: ALTURA_DA_VARIANTE,
        letras: 43,
      })
    }),
  )
  await gravar(t, SAIDA_DAS_VARIANTES)
})

/** As casas grandes da folha de 18/12: as portas em lados diferentes (0 = em cima, 1 = direita, 2 = embaixo, 3 = esquerda). */
const CASAS_GRANDES: readonly SalaDaFolha[] = [
  { rotulo: '31X15 PORTA EMBAIXO', sala: salaDeProva({ nome: '31x15', pontos: retangulo(31, 15), portas: [{ aresta: 2, casa: 15 }] }) },
  { rotulo: '13X19 PORTA A ESQUERDA', sala: salaDeProva({ nome: '13x19', pontos: retangulo(13, 19), portas: [{ aresta: 3, casa: 9 }] }) },
  { rotulo: '20X12 PORTA A DIREITA', sala: salaDeProva({ nome: '20x12', pontos: retangulo(20, 12), portas: [{ aresta: 1, casa: 4 }] }) },
  { rotulo: '10X10 PORTA EM CIMA', sala: salaDeProva({ nome: '10x10', pontos: retangulo(10, 10), portas: [{ aresta: 0, casa: 6 }] }) },
  { rotulo: '8X14 PORTA EMBAIXO', sala: salaDeProva({ nome: '8x14', pontos: retangulo(8, 14), portas: [{ aresta: 2, casa: 3 }] }) },
]
/** As colunas de cada casa: a Casa inteira e 3 modelos comuns (dois que se repetem e um que fica compacto). */
const COLUNAS_DAS_CASAS: readonly string[] = ['casaInteira', 'salaDeEstar', 'quarto', 'banheiro']
/** A última linha: a casa de 31x15 em cada versão da Casa inteira, na época e na riqueza dela. */
const VERSOES_NA_FOLHA: readonly { id: string; epoca: 'medieval' | 'moderno'; padrao: 'rico' | 'medio' | 'pobre' }[] = [
  { id: 'casaDeFamilia', epoca: 'medieval', padrao: 'medio' },
  { id: 'casaDeUmComodo', epoca: 'medieval', padrao: 'pobre' },
  { id: 'casaDoMercador', epoca: 'medieval', padrao: 'medio' },
  { id: 'casaDoSenhor', epoca: 'medieval', padrao: 'rico' },
  { id: 'apartamento', epoca: 'moderno', padrao: 'medio' },
]
const LARGURA_DA_CASA = 420
const ALTURA_DA_CASA = 300

it.skipIf(PEDIDO_DAS_CASAS === undefined)('folha de contato das casas grandes', async () => {
  const alturaDoQuadro = ALTURA_DA_CASA + ALTURA_DO_TEXTO + 24
  const colunas = Math.max(COLUNAS_DAS_CASAS.length, VERSOES_NA_FOLHA.length)
  const t = novaTela(MARGEM * 2 + colunas * LARGURA_DA_CASA, MARGEM * 2 + (CASAS_GRANDES.length + 1) * alturaDoQuadro, FUNDO)
  CASAS_GRANDES.forEach((sd, s) =>
    COLUNAS_DAS_CASAS.forEach((id, k) => {
      const modelo = modeloDeInterior(id) ?? CASA_INTEIRA
      quadro(t, MARGEM + k * LARGURA_DA_CASA, MARGEM + s * alturaDoQuadro, {
        sala: sd.sala,
        modelo,
        opcoes: { semente: 1 },
        titulo: [`${modelo.nome} ${sd.rotulo}`],
        largura: LARGURA_DA_CASA,
        altura: ALTURA_DA_CASA,
        letras: 68,
      })
    }),
  )
  VERSOES_NA_FOLHA.forEach((v, k) =>
    quadro(t, MARGEM + k * LARGURA_DA_CASA, MARGEM + CASAS_GRANDES.length * alturaDoQuadro, {
      sala: CASAS_GRANDES[0].sala,
      modelo: CASA_INTEIRA,
      opcoes: { semente: 1, epoca: v.epoca, padrao: v.padrao, variante: v.id },
      titulo: [`${varianteDoModelo(CASA_INTEIRA, v.id).nome} ${v.epoca} ${v.padrao}`],
      largura: LARGURA_DA_CASA,
      altura: ALTURA_DA_CASA,
      letras: 68,
    }),
  )
  await gravar(t, SAIDA_DAS_CASAS)
})

/**
 * A FOLHA DO P4 (parte 5, 18/12/2026: o tapete sob a cama e o sofá, a banheira no canto, a bancada em linha ou em L):
 * 6 cômodos depois do conserto, cada um na sala do tamanho dele. Sai com `FOLHA_DO_P4=1` em
 * `docs/design/cidade-viva/p4-tapete-canto.png`.
 */
const PEDIDO_DO_P4: unknown = import.meta.env.FOLHA_DO_P4
const SAIDA_DO_P4 = '../docs/design/cidade-viva/p4-tapete-canto.png'
const COMODOS_DO_P4: readonly { modelo: string; variante?: string; w: number; h: number; padrao: 'rico' | 'medio' | 'pobre'; semente: number }[] = [
  { modelo: 'quarto', w: 6, h: 5, padrao: 'rico', semente: 1 },
  { modelo: 'quarto', variante: 'casalComLareira', w: 6, h: 5, padrao: 'medio', semente: 2 },
  { modelo: 'salaDeEstar', w: 7, h: 6, padrao: 'medio', semente: 1 },
  { modelo: 'banheiro', w: 4, h: 4, padrao: 'medio', semente: 1 },
  { modelo: 'cozinha', w: 6, h: 5, padrao: 'medio', semente: 1 },
  { modelo: 'taverna', w: 9, h: 7, padrao: 'medio', semente: 1 },
]

it.skipIf(PEDIDO_DO_P4 === undefined)('folha de contato do P4: tapete sob, banheira no canto, bancada em linha', async () => {
  const colunas = 3
  const alturaDoQuadro = ALTURA_DA_CASA + ALTURA_DO_TEXTO + 24
  const t = novaTela(MARGEM * 2 + colunas * LARGURA_DA_CASA, MARGEM * 2 + Math.ceil(COMODOS_DO_P4.length / colunas) * alturaDoQuadro, FUNDO)
  COMODOS_DO_P4.forEach((cd, k) => {
    const modelo = modeloDeInterior(cd.modelo)
    if (modelo === undefined) throw new Error(cd.modelo)
    const sala = salaDeProva({ nome: `${cd.w}x${cd.h}`, pontos: retangulo(cd.w, cd.h), portas: [{ aresta: 2, casa: Math.floor(cd.w / 2) }] })
    const nome = cd.variante === undefined ? modelo.nome : `${modelo.nome} ${varianteDoModelo(modelo, cd.variante).nome}`
    quadro(t, MARGEM + (k % colunas) * LARGURA_DA_CASA, MARGEM + Math.floor(k / colunas) * alturaDoQuadro, {
      sala,
      modelo,
      opcoes: { semente: cd.semente, epoca: 'medieval', padrao: cd.padrao, ...(cd.variante === undefined ? {} : { variante: cd.variante }) },
      titulo: [`${nome} ${cd.w}X${cd.h} ${cd.padrao}`],
      largura: LARGURA_DA_CASA,
      altura: ALTURA_DA_CASA,
      letras: 68,
    })
  })
  await gravar(t, SAIDA_DO_P4)
})

/**
 * A FOLHA DO P4b (parte 5, 18/12/2026: os anexos da casa grande): Estábulo, Paiol e Quintal, uma linha cada, na sala
 * ideal nas 3 riquezas e no teto da planta (1,5 vez a ideal), Medieval, sem a sala grande (como a planta pede). Sai com
 * `FOLHA_DO_P4B=1` em `docs/design/cidade-viva/p4b-anexos.png`.
 */
const PEDIDO_DO_P4B: unknown = import.meta.env.FOLHA_DO_P4B
const SAIDA_DO_P4B = '../docs/design/cidade-viva/p4b-anexos.png'
const ANEXOS_DO_P4B: readonly { modelo: string; teto: readonly [number, number] }[] = [
  { modelo: 'estabulo', teto: [9, 8] },
  { modelo: 'paiol', teto: [9, 6] },
  { modelo: 'quintal', teto: [9, 8] },
]
const COLUNAS_DO_P4B: readonly { padrao: 'rico' | 'medio' | 'pobre'; noTeto: boolean }[] = [
  { padrao: 'pobre', noTeto: false },
  { padrao: 'medio', noTeto: false },
  { padrao: 'rico', noTeto: false },
  { padrao: 'medio', noTeto: true },
]

it.skipIf(PEDIDO_DO_P4B === undefined)('folha de contato do P4b: estábulo, paiol e quintal', async () => {
  const alturaDoQuadro = ALTURA_DA_VARIANTE + ALTURA_DO_TEXTO + 12
  const t = novaTela(MARGEM * 2 + COLUNAS_DO_P4B.length * LARGURA_DA_VARIANTE, MARGEM * 2 + ANEXOS_DO_P4B.length * alturaDoQuadro, FUNDO)
  ANEXOS_DO_P4B.forEach((ad, m) => {
    const modelo = modeloDeInterior(ad.modelo)
    if (modelo === undefined) throw new Error(ad.modelo)
    COLUNAS_DO_P4B.forEach((col, k) => {
      const [w, h] = col.noTeto ? ad.teto : varianteDoModelo(modelo, undefined).ideal
      const sala = salaDeProva({ nome: `${w}x${h}`, pontos: retangulo(w, h), portas: [{ aresta: 2, casa: Math.floor(w / 2) }] })
      quadro(t, MARGEM + k * LARGURA_DA_VARIANTE, MARGEM + m * alturaDoQuadro, {
        sala,
        modelo,
        opcoes: { semente: 1, epoca: 'medieval', padrao: col.padrao, salaGrande: { ligada: false } },
        titulo: [`${modelo.nome} ${w}X${h} ${col.padrao}${col.noTeto ? ' (teto)' : ''}`],
        largura: LARGURA_DA_VARIANTE,
        altura: ALTURA_DA_VARIANTE,
        letras: 43,
      })
    })
  })
  await gravar(t, SAIDA_DO_P4B)
})

/**
 * A FOLHA DO HOSPITAL (28/12/2026): as quatro salas de hoje e a enfermaria medieval, em Pouca e em Muita, mobiliadas pelo caminho do
 * app e com o DESENHO DE VERDADE de cada peça, de cima. O móvel de imagem, que não é pintado por código, sai como caixa cinza. A
 * saída é o valor da variável: `FOLHA_DO_HOSPITAL=../tmp/hospital.png`. A da Sala de rádio (29/12/2026) é a mesma folha, em
 * `FOLHA_DA_SALA_DE_RADIO`.
 */
const SALAS_DO_HOSPITAL = [
  { variante: 'base', epoca: 'moderno', largura: 8, altura: 6 },
  { variante: 'recepcao', epoca: 'moderno', largura: 8, altura: 6 },
  { variante: 'cirurgia', epoca: 'moderno', largura: 6, altura: 6 },
  { variante: 'consultorio', epoca: 'moderno', largura: 5, altura: 5 },
  { variante: 'base', epoca: 'medieval', largura: 8, altura: 6 },
] as const // o literal é a época do modelo
const SALAS_DE_RADIO = [
  { variante: 'base', epoca: 'moderno', largura: 9, altura: 7 },
  { variante: 'base', epoca: 'medieval', largura: 7, altura: 5 },
] as const // o literal é a época do modelo
const FOLHAS_COM_O_DESENHO = [
  { nome: 'do Hospital', modelo: 'hospital', salas: SALAS_DO_HOSPITAL, saida: import.meta.env.FOLHA_DO_HOSPITAL as unknown, maior: [8, 6] },
  { nome: 'da Sala de rádio', modelo: 'salaDeRadio', salas: SALAS_DE_RADIO, saida: import.meta.env.FOLHA_DA_SALA_DE_RADIO as unknown, maior: [9, 7] },
] as const // o literal é o id do modelo
/** Quantas vezes o tamanho de mesa (50 px por casa). */
const ZOOM_DO_HOSPITAL = 1.2

for (const { nome, modelo, salas, saida, maior } of FOLHAS_COM_O_DESENHO) it.skipIf(typeof saida !== 'string')(`folha de contato ${nome}, com o desenho de cada peça`, { timeout: 240_000 }, async () => {
  const casa = GRADE_DE_REFERENCIA * ZOOM_DO_HOSPITAL
  const [larguraDaSala, alturaDaSala] = [maior[0] * casa + 40, maior[1] * casa + 60]
  const t = novaTela(MARGEM * 2 + salas.length * larguraDaSala, MARGEM * 2 + 2 * alturaDaSala, FUNDO)
  salas.forEach(({ variante, epoca, largura, altura }, coluna) =>
    (['pouca', 'cheia'] as const).forEach((quantidade, linha) => {
      const sala = mobiliada({ modelo, semente: 2, epoca, largura, altura, opcoes: { variante, padrao: 'medio', quantidade } })
      const cantos = sala.mapa.regions[0].points
      const [x0, y0] = [Math.min(...cantos.map((p) => p.x)), Math.min(...cantos.map((p) => p.y))]
      const [xDaSala, yDaSala] = [MARGEM + coluna * larguraDaSala + 14, MARGEM + linha * alturaDaSala + 30]
      const naFolha = (px: number): number => (px / GRADE_DE_PROVA) * casa
      escrever(t, `${variante} ${epoca} ${quantidade}`.toUpperCase(), xDaSala, yDaSala - 24, 2, TEXTO)
      for (let y = -8; y < altura * casa + 8; y += 1)
        for (let x = -8; x < largura * casa + 8; x += 1) pintar(t, xDaSala + x, yDaSala + y, x < 0 || y < 0 || x >= largura * casa || y >= altura * casa ? PAREDE : CHAO)
      for (const w of sala.mapa.walls.filter((parede) => parede.door !== null))
        for (let y = -8; y <= 8; y += 1)
          for (let x = -8; x <= 8; x += 1) pintar(t, Math.round(xDaSala + naFolha((w.x1 + w.x2) / 2 - x0) + x), Math.round(yDaSala + naFolha((w.y1 + w.y2) / 2 - y0) + y), PORTA)
      // Primeiro o que é do chão, depois os móveis, por cima as coisas de mesa: a ordem do app.
      const camada = (p: (typeof sala.mapa.props)[number]): number => (p.emCima === true ? 2 : p.mobilia !== undefined && ehMovelDoChao(p.mobilia) ? 0 : 1)
      for (const prop of [...sala.mapa.props].sort((a, b) => camada(a) - camada(b))) {
        const [x, y] = [xDaSala + naFolha(prop.x - x0), yDaSala + naFolha(prop.y - y0)]
        const chave = chaveDoMovel({ ...prop, width: (prop.width / GRADE_DE_PROVA) * GRADE_DE_REFERENCIA, height: (prop.height / GRADE_DE_PROVA) * GRADE_DE_REFERENCIA }, 1, 1)
        if (chave === null) {
          const deitado = Math.abs(Math.round((prop.rotation ?? 0) / 90)) % 2 === 1
          const [w, h] = [naFolha(deitado ? prop.height : prop.width) / 2, naFolha(deitado ? prop.width : prop.height) / 2]
          for (let j = -h; j < h; j += 1) for (let i = -w; i < w; i += 1) pintar(t, Math.round(x + i), Math.round(y + j), [120, 124, 130])
          continue
        }
        const { limites, pixels } = pintarMovel(chave.desenho, escalaDoNivel(ZOOM_DO_HOSPITAL))
        colar(t, pixels, limites.W, limites.H, Math.round(x + limites.x0), Math.round(y + limites.y0))
      }
    }),
  )
  await gravar(t, saida as string) // as: o `skipIf` acima garante o texto
})
