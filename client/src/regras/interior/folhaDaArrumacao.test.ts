import { it, vi } from 'vitest'
import type { RegionPoint } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { emPng, escrever, novaTela, type Tela } from '../../texturas/meioTermo/moveis/folhaDeContato.testkit'
import { meiaDoCorpo } from '../posicaoValida'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior } from './modelos'
import { BANHEIRO, COZINHA, QUARTO, SALA_DE_ESTAR } from './modelos/casa'
import { DEPOSITO, LOJA, TAVERNA } from './modelos/comercio'
import { FERRARIA } from './modelos/trabalho'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * A FOLHA DO DIAGNÓSTICO DA ARRUMAÇÃO DO QUARTO (20/12/2026): as 4 arrumações (linhas; a B e a D na riqueza média e
 * na rica) nos 4 quartos do aceite (colunas), 1 semente, 1 porta embaixo, parede média. Cada peça é uma caixa na pegada
 * de verdade com um traço grosso nas COSTAS (a cabeceira da cama, o encosto da cadeira, o fundo do móvel). Pulada sem a
 * variável. De `client/`:
 *   $env:FOLHA_DO_QUARTO='quarto-arrumacao-v1'; $env:FOLHA_SEMENTE='2'; rtk proxy npx vitest run src/regras/interior/folhaDaArrumacao.test.ts
 * grava `docs/design/referencias-casas/diagnostico/<nome>.png`. Desde a 3ª volta (os objetos de imagem, 20/12/2026) os 13
 * novos do quarto têm cor própria (`DO_QUARTO_NA_FOLHA`, na legenda quebrada na largura): v3-antes e v3, semente 2.
 * A DA COZINHA (20/12/2026): as 4 arrumações (a D nas 3 riquezas) nas cozinhas 4x4, 6x5 e 8x6 do aceite, com
 *   $env:FOLHA_DA_COZINHA='cozinha-arrumacao-v1' (o fogo em laranja, a água em azul-claro, a mesa em marrom-claro).
 * A DO BANHEIRO (20/12/2026): as 4 arrumações (a A e a D em 2 riquezas) nos banheiros 3x2, 3x3, 4x3 e 5x4 do aceite,
 *   com $env:FOLHA_DO_BANHEIRO='banheiro-arrumacao-v1' (o vaso em roxo, a pia em azul-claro, o banho em azul, o fogo em
 *   laranja).
 * A DA LOJA (20/12/2026): as 4 arrumações (a B e a C nas 2 épocas) nas lojas 4x4, 5x4, 6x5 e 8x6 do aceite, com
 *   $env:FOLHA_DA_LOJA='loja-arrumacao-v1' (o balcão em laranja, a prateleira em azul, o lojista em roxo).
 * A DA ADEGA (20/12/2026): as 4 arrumações (a A e a B nas 2 épocas) nas adegas 4x3, 6x4, 8x5 e 8x7 do aceite, em pé (a
 *   porta embaixo fica na parede curta, A-9), com $env:FOLHA_DA_ADEGA='adega-arrumacao-v1' (o barril deitado e o tonel em
 *   laranja, a garrafeira e a prateleira em azul, a escada em roxo).
 * A DA OFICINA (20/12/2026): as 4 arrumações (a A em 2 riquezas, a C nas variantes da ferraria e do armeiro) nas oficinas
 *   5x4, 7x6, 10x8 e 14x12 do aceite, com $env:FOLHA_DA_OFICINA='oficina-arrumacao-v1' (a forja em laranja, a bigorna em
 *   vermelho-escuro, a banca em azul, o carro em roxo).
 * A DA TAVERNA (20/12/2026, 3ª volta, o lote 2): as 4 arrumações (a semente é a primeira, a partir de FOLHA_SEMENTE, que
 *   sai com a arrumação da linha) nos salões 18x12 e 24x14 do aceite, com $env:FOLHA_DA_TAVERNA='taverna-arrumacao-v3'
 *   (a estante de barris em azul, o reservado em marrom-escuro, o banco v2 em verde-escuro, a soleira em cinza, o chapéu
 *   em magenta, o cesto em amarelo, o fogo em laranja).
 */

type Cor = readonly [number, number, number]
const PEDIDO: unknown = import.meta.env.FOLHA_DO_QUARTO
const PEDIDO_DA_COZINHA: unknown = import.meta.env.FOLHA_DA_COZINHA
const PEDIDO_DO_BANHEIRO: unknown = import.meta.env.FOLHA_DO_BANHEIRO
const PEDIDO_DA_LOJA: unknown = import.meta.env.FOLHA_DA_LOJA
const PEDIDO_DA_ADEGA: unknown = import.meta.env.FOLHA_DA_ADEGA
const PEDIDO_DA_OFICINA: unknown = import.meta.env.FOLHA_DA_OFICINA
const PEDIDO_DA_TAVERNA: unknown = import.meta.env.FOLHA_DA_TAVERNA
const SEMENTE = Number(import.meta.env.FOLHA_SEMENTE ?? 2)
const PASTA = '../docs/design/referencias-casas/diagnostico/'
const PX = 40
const MARGEM = 14
const LEGENDA = 34
const TITULO = 26
const SALAS: readonly (readonly [number, number])[] = [
  [4, 4],
  [5, 4],
  [6, 5],
  [7, 6],
]
interface Linha {
  readonly titulo: string
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly variante: string
  /** A casa da porta na parede de baixo (ausente = a do meio). */
  readonly casaDaPorta?: number
}
/** A variante de cada linha (a que tem a arrumação); no quarto menor que o mínimo dela, a base (tem as 4). */
const LINHAS: readonly Linha[] = [
  { titulo: 'A CATRE NO CANTO - MEDIEVAL POBRE (Q3)', epoca: 'medieval', padrao: 'pobre', variante: 'catreEBau' },
  { titulo: 'B DOSSEL - MEDIEVAL MEDIO (Q1)', epoca: 'medieval', padrao: 'medio', variante: 'casalComLareira' },
  { titulo: 'B DOSSEL - MEDIEVAL RICO (Q4)', epoca: 'medieval', padrao: 'rico', variante: 'camaraDoNobre' },
  { titulo: 'C FERRO POBRE - MODERNA POBRE (Q3)', epoca: 'moderno', padrao: 'pobre', variante: 'catreEBau' },
  { titulo: 'D CASAL COM CRIADOS - MODERNA MEDIA (Q6)', epoca: 'moderno', padrao: 'medio', variante: 'casalModerno' },
  { titulo: 'D CASAL COM CRIADOS - MODERNA RICA (BASE)', epoca: 'moderno', padrao: 'rico', variante: 'base' },
]
const SALAS_DA_COZINHA: readonly (readonly [number, number])[] = [
  [4, 4],
  [6, 5],
  [8, 6],
]
const LINHAS_DA_COZINHA: readonly Linha[] = [
  { titulo: 'A FOGO DE CANTO - MEDIEVAL POBRE (C2)', epoca: 'medieval', padrao: 'pobre', variante: 'cozinhaDoCampones' },
  { titulo: 'B LAREIRA E MESA - MEDIEVAL MEDIO (C6)', epoca: 'medieval', padrao: 'medio', variante: 'cozinhaDeFazenda' },
  { titulo: 'C FOGO LARGO - MEDIEVAL RICO (C1)', epoca: 'medieval', padrao: 'rico', variante: 'cozinhaDeCastelo' },
  { titulo: 'D BANCADA EM LINHA - MODERNA POBRE (BASE)', epoca: 'moderno', padrao: 'pobre', variante: 'base' },
  { titulo: 'D BANCADA EM LINHA - MODERNA MEDIA (C4)', epoca: 'moderno', padrao: 'medio', variante: 'cozinhaEmU' },
  { titulo: 'D BANCADA EM LINHA - MODERNA RICA (C5)', epoca: 'moderno', padrao: 'rico', variante: 'cozinhaComIlha' },
]
const SALAS_DO_BANHEIRO: readonly (readonly [number, number])[] = [
  [3, 2],
  [3, 3],
  [4, 3],
  [5, 4],
]
const LINHAS_DO_BANHEIRO: readonly Linha[] = [
  { titulo: 'A TINA E LATRINA - MEDIEVAL POBRE (B2)', epoca: 'medieval', padrao: 'pobre', variante: 'latrina' },
  { titulo: 'A TINA E LATRINA - MEDIEVAL MEDIO (B1)', epoca: 'medieval', padrao: 'medio', variante: 'banhoDeTina' },
  { titulo: 'C QUARTO DE BANHO - MEDIEVAL RICO (BASE)', epoca: 'medieval', padrao: 'rico', variante: 'base' },
  { titulo: 'D MODERNO - MODERNO POBRE (B3)', epoca: 'moderno', padrao: 'pobre', variante: 'banheiroEmLinha' },
  { titulo: 'D MODERNO - MODERNO MEDIO (BASE)', epoca: 'moderno', padrao: 'medio', variante: 'base' },
  { titulo: 'D MODERNO - MODERNO RICO (B4)', epoca: 'moderno', padrao: 'rico', variante: 'suite' },
  { titulo: 'B COLETIVO - MODERNO MEDIO (B5)', epoca: 'moderno', padrao: 'medio', variante: 'banheiroColetivo' },
  { titulo: 'B COLETIVO - MEDIEVAL MEDIO (B5)', epoca: 'medieval', padrao: 'medio', variante: 'banheiroColetivo' },
]
const SALAS_DA_LOJA: readonly (readonly [number, number])[] = [
  [4, 4],
  [5, 4],
  [6, 5],
  [8, 6],
]
/** A janela só na loja de até 16 casas (a 4x4), e o balcão fica ao lado da porta: a porta no canto; nas maiores, a L2 vai ao armazém. */
const LINHAS_DA_LOJA: readonly Linha[] = [
  { titulo: 'A JANELA - MEDIEVAL POBRE (L2), PORTA NO CANTO', epoca: 'medieval', padrao: 'pobre', variante: 'boticario', casaDaPorta: 0 },
  { titulo: 'B ARMAZEM - MEDIEVAL MEDIO (L5)', epoca: 'medieval', padrao: 'medio', variante: 'penhores' },
  { titulo: 'B ARMAZEM - MODERNO POBRE (BASE)', epoca: 'moderno', padrao: 'pobre', variante: 'base' },
  { titulo: 'C RICA - MEDIEVAL RICO (L1)', epoca: 'medieval', padrao: 'rico', variante: 'armasEArmaduras' },
  { titulo: 'C RICA - MODERNO RICO (BASE)', epoca: 'moderno', padrao: 'rico', variante: 'base' },
  { titulo: 'D AUTOSSERVICO - MODERNO MEDIO (L6)', epoca: 'moderno', padrao: 'medio', variante: 'conveniencia' },
]
/** As adegas do aceite em pé: a parede de baixo, a da porta, é a curta. */
const SALAS_DA_ADEGA: readonly (readonly [number, number])[] = [
  [3, 4],
  [4, 6],
  [5, 8],
  [7, 8],
]
const LINHAS_DA_ADEGA: readonly Linha[] = [
  { titulo: 'A PORAO - MEDIEVAL POBRE (D3)', epoca: 'medieval', padrao: 'pobre', variante: 'poraoDeRaizes' },
  { titulo: 'A PORAO - MODERNO POBRE (D3)', epoca: 'moderno', padrao: 'pobre', variante: 'poraoDeRaizes' },
  { titulo: 'B FILEIRAS - MEDIEVAL MEDIO (D1)', epoca: 'medieval', padrao: 'medio', variante: 'adega' },
  { titulo: 'B FILEIRAS - MODERNO MEDIO (D1)', epoca: 'moderno', padrao: 'medio', variante: 'adega' },
  { titulo: 'C CAVE RICA - MEDIEVAL RICO (D1)', epoca: 'medieval', padrao: 'rico', variante: 'adega' },
  { titulo: 'D GARRAFAS - MODERNO RICO (D1)', epoca: 'moderno', padrao: 'rico', variante: 'adega' },
]
/** As oficinas do aceite, com a porta embaixo (a parede comprida). */
const SALAS_DA_OFICINA: readonly (readonly [number, number])[] = [
  [5, 4],
  [7, 6],
  [10, 8],
  [14, 12],
]
const LINHAS_DA_OFICINA: readonly Linha[] = [
  { titulo: 'A FERRARIA - MEDIEVAL POBRE (F3 FERRADOR)', epoca: 'medieval', padrao: 'pobre', variante: 'ferrador' },
  { titulo: 'A FERRARIA - MEDIEVAL MEDIO (F1 FERRARIA DE VILA)', epoca: 'medieval', padrao: 'medio', variante: 'ferrariaDeVila' },
  { titulo: 'B BANCA - MEDIEVAL MEDIO (F7 CARPINTARIA)', epoca: 'medieval', padrao: 'medio', variante: 'carpintaria' },
  { titulo: 'C MESTRE - MEDIEVAL RICO (BASE)', epoca: 'medieval', padrao: 'rico', variante: 'base' },
  { titulo: 'C MESTRE - MEDIEVAL RICO (F4 ARMEIRO)', epoca: 'medieval', padrao: 'rico', variante: 'armeiro' },
  { titulo: 'D GARAGEM - MODERNO MEDIO (F6)', epoca: 'moderno', padrao: 'medio', variante: 'oficinaMecanica' },
]
const CARROS_DA_FOLHA = new Set(['carroModerno', 'carroAntigo'])
const DEITADOS_DA_FOLHA = new Set(['barrisDeitados', 'barrilNoCavalete', 'tonelDeAdega', 'barrilNoCavaleteNS', 'barrisEmDuasCamadas'])
const GARRAFEIRAS_DA_FOLHA = new Set(['prateleiraDeGarrafas', 'prateleiraDePotes', 'prateleiraDeDeposito', 'ganchoComCarne', 'garrafeira', 'garrafeiraB', 'garrafeiraC'])
const PRATELEIRAS_DA_FOLHA = /prateleira|estante|suporteDeArmas|panoplia|armarioDeFerro|geladeira|expositor|vitrine/
const LOJISTAS_DA_FOLHA = new Set(['banqueta', 'cadeiraGiratoria'])
// Os objetos de imagem do banheiro (3ª volta, 20/12/2026) na cor do papel deles; as bacias, o mictório e o aquecedor com cor própria.
const VASOS_DA_FOLHA = new Set(['privada', 'vasoSanitarioModerno', 'latrinaDeCela', 'bide', 'caixaSanitaria', 'caixaSanitariaAberta', 'latrinaDeBanco', 'baiaDePrivada'])
const PIAS_DA_FOLHA = new Set(['lavatorioComJarro', 'gabineteDeBanheiro', 'balde', 'piaDeColuna', 'piaDupla'])
const BANHOS_DA_FOLHA = new Set(['banheira', 'banheiraModerna', 'tinaDeMadeira', 'boxDeChuveiro', 'chuveiroColetivo', 'banheiraDePes', 'tinaComDossel'])
const BACIAS_DA_FOLHA = new Set(['baciaDePes', 'baciaDePesDeZinco'])
const FOGOS = new Set(['lareira', 'lareiraDeCoifa', 'fogao', 'fogueira', 'caldeirao', 'salamandra', 'fornoDePao'])
const AGUAS = new Set(['pia', 'balde'])
/** A largura mínima de uma coluna (a legenda cabe). */
const COLUNA_MINIMA = 200
const FUNDO: Cor = [250, 248, 242]
const CHAO: Cor = [238, 230, 212]
const GRADE: Cor = [222, 212, 192]
const PAREDE: Cor = [40, 36, 34]
const PORTA: Cor = [205, 50, 40]
const TEXTO: Cor = [30, 30, 30]
const CONTORNO: Cor = [60, 60, 60]
const COSTAS: Cor = [20, 20, 20]
const CAMAS = new Set(['catre', 'catreDesarrumado', 'camaDeTrapos', 'camaDeCaixotes', 'esteiraDePalha', 'beliche', 'camaDeCasal', 'camaDeDossel', 'berco'])
const BAUS = new Set(['bau', 'bauDeFerro', 'caixa', 'trouxaDeRoupa', 'cofre'])
const GUARDAS = new Set(['guardaRoupa', 'armario', 'armarioDeFerro', 'aparador', 'escrivaninha', 'estanteDeLivros', 'lavatorioComJarro', 'mesaComComputador'])

/** O de chão que não é cama (o tapete): por baixo, meio transparente, sem costas. */
const deChao = (p: PecaPosta): boolean => ehMovelDoChao(p.tipo) && !CAMAS.has(p.tipo)

function cor(p: PecaPosta): Cor {
  if (deChao(p)) return [226, 205, 160]
  if (CAMAS.has(p.tipo)) return [104, 142, 200]
  if (p.tipo === 'criadoMudo') return [160, 110, 190]
  if (BAUS.has(p.tipo)) return [150, 100, 60]
  if (FOGOS.has(p.tipo)) return [232, 135, 50]
  if (AGUAS.has(p.tipo)) return [90, 200, 220]
  if (usoDoObjeto(p.tipo)?.papel === 'mesa') return [196, 160, 112]
  if (GUARDAS.has(p.tipo)) return [120, 126, 136]
  if (usoDoObjeto(p.tipo)?.papel === 'assento') return [96, 168, 104]
  return [170, 175, 182]
}

/**
 * A cor na loja: o balcão, a prateleira e o lojista se destacam; o resto como nas outras folhas. Desde a 3ª volta
 * (21/12/2026): o balcão-vitrine, a ponta dele e a tábua de janela em laranja, como o balcão; a gôndola de imagem e a
 * ponta dela em verde-água; o armário-vitrine, a vitrine refrigerada e o gaveteiro em azul, como a prateleira.
 */
const BALCOES_DA_FOLHA = /^balcao|^tabuaDeJanela|^pontaDeBalcao/
const GONDOLAS_DA_FOLHA = /^gondola|^pontaDeGondola/
const PRATELEIRAS_DE_IMAGEM_DA_FOLHA = /Vitrine|gaveteiro/
function corDaLoja(p: PecaPosta): Cor {
  if (BALCOES_DA_FOLHA.test(p.tipo)) return [232, 135, 50]
  if (GONDOLAS_DA_FOLHA.test(p.tipo)) return [40, 165, 150]
  if (PRATELEIRAS_DA_FOLHA.test(p.tipo) || PRATELEIRAS_DE_IMAGEM_DA_FOLHA.test(p.tipo)) return [60, 110, 200]
  if (LOJISTAS_DA_FOLHA.has(p.tipo)) return [150, 90, 175]
  // Polimento B (21/12/2026): a balança e o fatiador (L-20, L-21) em amarelo e a vara (L-22) em rosa, por cima do balcão.
  if (p.tipo === 'balancaDeMostrador' || p.tipo === 'fatiador') return [235, 200, 40]
  if (p.tipo === 'varaDePendurar') return [240, 120, 170]
  return cor(p)
}

/** A cor no banheiro: o vaso, a pia e o banho se destacam; o resto como nas outras folhas. */
function corDoBanheiro(p: PecaPosta): Cor {
  if (VASOS_DA_FOLHA.has(p.tipo)) return [150, 90, 175]
  if (PIAS_DA_FOLHA.has(p.tipo)) return [90, 200, 220]
  if (BANHOS_DA_FOLHA.has(p.tipo)) return [60, 110, 200]
  if (p.tipo === 'braseiro' || p.tipo === 'aquecedorDeBanho') return [232, 135, 50]
  if (BACIAS_DA_FOLHA.has(p.tipo)) return [230, 200, 60]
  if (p.tipo === 'mictorioDeCalha') return [200, 60, 160]
  if (p.tipo === 'mesaDeBanhoDoBebe') return [196, 160, 112]
  // Polimento B (21/12/2026): os espelhos (L-18, L-19), por cima da pia, em verde-água.
  if (p.tipo === 'espelhoRedondo' || p.tipo === 'espelhoRetangular') return [0, 150, 150]
  return cor(p)
}

/**
 * A cor na adega: o barril deitado, a garrafeira e a escada se destacam; o resto como nas outras folhas. Desde a 3ª volta
 * (21/12/2026): o cavalete de frente e as 2 camadas em laranja, como o barril; os módulos A, B e C da garrafeira em azul;
 * a escada de pedra em roxo, como a de mão; o nicho de copos e o cesto de garrafas em magenta; o moinho em vermelho-escuro.
 */
function corDaAdega(p: PecaPosta): Cor {
  if (DEITADOS_DA_FOLHA.has(p.tipo)) return [232, 135, 50]
  if (GARRAFEIRAS_DA_FOLHA.has(p.tipo)) return [60, 110, 200]
  if (p.tipo === 'escadaDeMao' || p.tipo === 'escadaDePedra') return [150, 90, 175]
  if (p.tipo === 'nichoDeCopos' || p.tipo === 'cestoDeGarrafas') return [200, 60, 160]
  if (p.tipo === 'moinhoDeMalte') return [140, 40, 40]
  // Polimento B (21/12/2026): o suporte de funis (L-13), por cima da mesa de provar, em verde-água.
  if (p.tipo === 'suporteDeFunis') return [0, 150, 150]
  return cor(p)
}

/**
 * A cor na oficina: a forja, a bigorna, a banca e o carro se destacam; o resto como nas outras folhas. Desde a 3ª volta
 * (21/12/2026): as bancas de carpinteiro em azul, como a banca; os painéis e o suporte de tenazes (de parede) em magenta;
 * o torno e a furadeira em verde-água; a morsa, o carrinho e o guincho em amarelo; o escaninho, as tábuas e os pneus em
 * marrom.
 */
const DE_PAREDE_DA_OFICINA: ReadonlySet<string> = new Set(['painelDeFerreiro', 'painelDeCarpinteiro', 'suporteDeTenazes'])
const MAQUINAS_DA_OFICINA: ReadonlySet<string> = new Set(['tornoDeVolante', 'furadeiraDeColuna'])
const SOLTOS_DA_OFICINA: ReadonlySet<string> = new Set(['morsaDePoste', 'carrinhoDeFerramentas', 'guinchoDeMotor'])
const ESTOQUE_DA_OFICINA: ReadonlySet<string> = new Set(['escaninhoDeBarras', 'tabuasEncostadas', 'estanteDePneus', 'pilhaDePneus'])
function corDaOficina(p: PecaPosta): Cor {
  if (p.tipo === 'fornalha' || p.tipo === 'fole') return [232, 135, 50]
  if (p.tipo === 'bigorna') return [140, 40, 40]
  if (p.tipo === 'bancadaDeFerramentas' || p.tipo === 'bancaDeCarpinteiro' || p.tipo === 'bancaDeCarpinteiroB') return [60, 110, 200]
  if (CARROS_DA_FOLHA.has(p.tipo)) return [150, 90, 175]
  if (DE_PAREDE_DA_OFICINA.has(p.tipo)) return [200, 60, 160]
  if (MAQUINAS_DA_OFICINA.has(p.tipo)) return [40, 165, 150]
  if (SOLTOS_DA_OFICINA.has(p.tipo)) return [230, 200, 60]
  if (ESTOQUE_DA_OFICINA.has(p.tipo)) return [150, 100, 60]
  return cor(p)
}

function pintar(t: Tela, x: number, y: number, c: Cor, alfa = 1): void {
  if (x < 0 || y < 0 || x >= t.largura || y >= t.altura) return
  const d = (y * t.largura + x) * 3
  for (let k = 0; k < 3; k += 1) t.rgb[d + k] = Math.round(c[k] * alfa + t.rgb[d + k] * (1 - alfa))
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

function encher(t: Tela, poligono: readonly RegionPoint[], c: Cor, alfa = 1): void {
  const xs = poligono.map((p) => p.x)
  const ys = poligono.map((p) => p.y)
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y += 1)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x += 1) if (dentro({ x: x + 0.5, y: y + 0.5 }, poligono)) pintar(t, x, y, c, alfa)
}

function linha(t: Tela, a: RegionPoint, b: RegionPoint, c: Cor, grossura: number): void {
  const passos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2))
  const meia = Math.floor(grossura / 2)
  for (let k = 0; k <= passos; k += 1) {
    const x = Math.round(a.x + ((b.x - a.x) * k) / passos)
    const y = Math.round(a.y + ((b.y - a.y) * k) / passos)
    for (let dy = -meia; dy < grossura - meia; dy += 1) for (let dx = -meia; dx < grossura - meia; dx += 1) pintar(t, x + dx, y + dy, c)
  }
}

/** A fonte de bitmap só tem maiúsculas sem acento. */
const semAcento = (texto: string): string => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()

/** Uma sala no quadro de (ox, oy): o chão com a grade, as peças (o de chão por baixo), as paredes e a legenda. */
function quarto(t: Tela, ox: number, oy: number, w: number, h: number, l: Linha, modelo: ModeloDeInterior = QUARTO, colorir: (p: PecaPosta) => Cor = cor, semente = SEMENTE): void {
  const { epoca, padrao } = l
  const sala = salaDeProva({ nome: 'folha', pontos: retangulo(w, h), portas: [{ aresta: 2, casa: l.casaDaPorta ?? Math.floor(w / 2) }] }, { material: 'madeira', thickness: 'medium' })
  const grade = gradeDaSala(sala.mapa, sala.salaId)
  if (grade === null) throw new Error(`sem grade ${w}x${h}`)
  const serve = variantesQueServem(grade, modelo, epoca, padrao).some((v) => v.id === l.variante)
  const variante = serve ? l.variante : 'base'
  const a = arranjarNaSala(grade, modelo, { semente, epoca, padrao, variante })
  const pontos = sala.mapa.regions[0].points
  const x0 = Math.min(...pontos.map((p) => p.x))
  const y0 = Math.min(...pontos.map((p) => p.y))
  const k = PX / GRADE_DE_PROVA
  const tela = (x: number, y: number): RegionPoint => ({ x: ox + (x - x0) * k, y: oy + (y - y0) * k })
  encher(t, pontos.map((p) => tela(p.x, p.y)), CHAO)
  for (let c = 1; c < w; c += 1) linha(t, { x: ox + c * PX, y: oy }, { x: ox + c * PX, y: oy + h * PX }, GRADE, 1)
  for (let l = 1; l < h; l += 1) linha(t, { x: ox, y: oy + l * PX }, { x: ox + w * PX, y: oy + l * PX }, GRADE, 1)
  const pecas = [...a.pecas].sort((p, q) => Number(deChao(q)) - Number(deChao(p)))
  for (const p of pecas) {
    const g = (p.giro * Math.PI) / 180
    const [cs, sn] = [Math.cos(g), Math.sin(g)]
    const canto = (dx: number, dy: number): RegionPoint => tela(p.x + dx * cs - dy * sn, p.y + dx * sn + dy * cs)
    const [hw, hh] = [p.largura / 2, p.altura / 2]
    const q = [canto(-hw, -hh), canto(hw, -hh), canto(hw, hh), canto(-hw, hh)]
    encher(t, q, colorir(p), deChao(p) ? 0.75 : 1)
    for (let i = 0; i < 4; i += 1) linha(t, q[i], q[(i + 1) % 4], CONTORNO, 1)
    // As costas (o norte do desenho): a cabeceira, o encosto, o fundo do móvel.
    if (!deChao(p)) linha(t, q[0], q[1], COSTAS, 4)
  }
  for (const wl of sala.mapa.walls) {
    const grossura = Math.max(2, Math.round(meiaDoCorpo(wl, GRADE_DE_PROVA) * 2 * k))
    linha(t, tela(wl.x1, wl.y1), tela(wl.x2, wl.y2), wl.door === null ? PAREDE : PORTA, wl.door === null ? grossura : grossura + 2)
  }
  escrever(t, semAcento(`${w}x${h} ${a.pecas.length} pecas ${variante}`), ox, oy + h * PX + 8, 1, TEXTO)
  escrever(t, semAcento(`${a.arrumacao ?? 'peca a peca'}${semente === SEMENTE ? '' : ` semente ${semente}`}`), ox, oy + h * PX + 20, 1, TEXTO)
}

const larguraDaColuna = (w: number): number => Math.max(w * PX, COLUNA_MINIMA) + 2 * MARGEM

/** O passo de uma letra da fonte de bitmap (`folhaDeContato.testkit.ts`) na escala 1. */
const LETRA_DA_FONTE = 6
/** A altura de uma linha da legenda na escala 2 (a letra tem 14 px; com 14 as linhas se tocavam). */
const LINHA_DA_LEGENDA = 18
/**
 * A legenda quebrada em linhas que cabem na largura da folha (3ª volta do quarto, 20/12/2026): a 2ª linha da legenda
 * da sala de estar saía cortada à direita na folha de 3 colunas.
 */
function linhasDaLegenda(largura: number, partes: readonly string[]): string[] {
  const cabem = Math.floor((largura - 2 * MARGEM) / (LETRA_DA_FONTE * 2))
  const linhas: string[] = []
  let atual = ''
  for (const parte of partes) {
    const junto = atual === '' ? parte : `${atual} - ${parte}`
    if (junto.length > cabem && atual !== '') {
      linhas.push(atual)
      atual = parte
    } else atual = junto
  }
  if (atual !== '') linhas.push(atual)
  return linhas
}
/** Onde a 1ª linha de salas começa, depois de `n` linhas de legenda. */
const topoDasLinhas = (n: number): number => 2 * MARGEM + 6 + n * LINHA_DA_LEGENDA

/** Os objetos de imagem do quarto (3ª volta, 20/12/2026) em cores próprias. */
const DO_QUARTO_NA_FOLHA: Readonly<Record<string, Cor>> = {
  comoda: [110, 62, 34],
  comodaComEspelho: [200, 40, 160],
  mala: [235, 200, 40],
  penteadeiraComBanquinho: [240, 150, 30],
  criadoMudoModerno: [120, 40, 160],
  criadoMudoModernoEspelhado: [175, 110, 225],
  closetEmbutido: [60, 110, 200],
  bercoDeVime: [36, 140, 70],
  bercoDeBalanco: [20, 80, 40],
  penico: [170, 30, 40],
  penicoDeFerro: [80, 80, 80],
  cabideDeParede: [240, 120, 170],
  esquentadorDeCama: [200, 110, 60],
  // Polimento B (21/12/2026): os estrados (L-17, L-18), por baixo da cama, em verde-água.
  estradoDeDossel: [0, 150, 150],
  estradoDeDosselGrande: [0, 150, 150],
}
const corDoQuarto = (p: PecaPosta): Cor => DO_QUARTO_NA_FOLHA[p.tipo] ?? cor(p)
const LEGENDA_DO_QUARTO: readonly string[] = [
  'PORTA VERMELHA',
  'TRACO PRETO = COSTAS / CABECEIRA',
  'COMODA MARROM',
  'COMODA COM ESPELHO MAGENTA',
  'MALA AMARELA',
  'PENTEADEIRA LARANJA',
  'CRIADO MODERNO ROXO, O ESPELHADO LILAS',
  'CLOSET AZUL',
  'BERCO DE VIME VERDE',
  'BERCO DE BALANCO VERDE-ESCURO',
  'PENICO VINHO, O DE FERRO CINZA-ESCURO',
  'CABIDE ROSA',
  'ESQUENTADOR COBRE',
  'ESTRADO VERDE-AGUA',
]

it.skipIf(typeof PEDIDO !== 'string')('grava a folha do diagnóstico da arrumação do quarto', async () => {
  const largura = SALAS.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 6 * PX + LEGENDA + MARGEM
  const legenda = linhasDaLegenda(largura, [`QUARTO SEMENTE ${SEMENTE}`, ...LEGENDA_DO_QUARTO])
  const topo = topoDasLinhas(legenda.length)
  const t = novaTela(largura, LINHAS.length * alturaDaLinha + topo, FUNDO)
  legenda.forEach((l, i) => escrever(t, l, MARGEM, MARGEM + i * LINHA_DA_LEGENDA, 2, TEXTO))
  LINHAS.forEach((l, i) => {
    const oy = topo + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, QUARTO, corDoQuarto)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO)}.png`, emPng(t))
}, 120_000)

/** Os objetos de imagem da cozinha (3ª volta, 20/12/2026, `lote2DaCozinha.ts`) em cores próprias. */
const DA_COZINHA_NA_FOLHA: Readonly<Record<string, Cor>> = {
  bancadaModular: [60, 110, 200],
  bancadaModularB: [100, 150, 230],
  bancadaDeCanto: [20, 50, 130],
  fogaoALenhaDeFerro: [240, 120, 20],
  fogaoAGas: [255, 160, 60],
  fogaoVitoriano: [200, 80, 10],
  caixaDeLenha: [110, 62, 34],
  ilhaDeCozinha: [200, 40, 160],
  // Polimento A (21/12/2026): o espeto (L-18) e o aro (L-19), por cima, em verde-água.
  espetoDaLareira: [0, 150, 150],
  aroDeCaca: [0, 150, 150],
  prateleiraDePratos: [235, 200, 40],
  barraDePanelas: [240, 120, 170],
  trempeComPanela: [80, 80, 80],
  cepoDeCortar: [36, 140, 70],
  fornoDePaoDeParede: [170, 30, 40],
  cadeiraDeBebe: [120, 40, 160],
}
const corDaCozinha = (p: PecaPosta): Cor => DA_COZINHA_NA_FOLHA[p.tipo] ?? cor(p)
const LEGENDA_DA_COZINHA: readonly string[] = [
  'PORTA VERMELHA',
  'FOGO LARANJA',
  'AGUA AZUL-CLARO',
  'TRACO PRETO = COSTAS',
  'BANCADA AZUL, A B AZUL-CLARO, O CANTO AZUL-ESCURO',
  'FOGAO A LENHA LARANJA, A GAS LARANJA-CLARO, VITORIANO FERRUGEM',
  'CAIXA DE LENHA MARROM',
  'ILHA MAGENTA',
  'PRATOS AMARELO',
  'BARRA DE PANELAS ROSA',
  'TREMPE CINZA-ESCURO',
  'CEPO VERDE',
  'FORNO DE PAO VINHO',
  'CADEIRA DE BEBE ROXO',
  'ESPETO E ARO VERDE-AGUA',
]

it.skipIf(typeof PEDIDO_DA_COZINHA !== 'string')('grava a folha do diagnóstico da arrumação da cozinha', async () => {
  const largura = SALAS_DA_COZINHA.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 6 * PX + LEGENDA + MARGEM
  // 3ª volta (20/12/2026): a legenda quebrada na largura (a de uma linha só saía cortada à direita) e as cores dos novos.
  const legenda = linhasDaLegenda(largura, [`COZINHA SEMENTE ${SEMENTE}`, ...LEGENDA_DA_COZINHA])
  const topo = topoDasLinhas(legenda.length)
  const t = novaTela(largura, LINHAS_DA_COZINHA.length * alturaDaLinha + topo, FUNDO)
  legenda.forEach((l, i) => escrever(t, l, MARGEM, MARGEM + i * LINHA_DA_LEGENDA, 2, TEXTO))
  LINHAS_DA_COZINHA.forEach((l, i) => {
    const oy = topo + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DA_COZINHA) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, COZINHA, corDaCozinha)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DA_COZINHA)}.png`, emPng(t))
}, 120_000)

it.skipIf(typeof PEDIDO_DO_BANHEIRO !== 'string')('grava a folha do diagnóstico da arrumação do banheiro', async () => {
  const largura = SALAS_DO_BANHEIRO.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 4 * PX + LEGENDA + MARGEM
  const t = novaTela(largura, LINHAS_DO_BANHEIRO.length * alturaDaLinha + 2 * MARGEM + 20, FUNDO)
  escrever(t, `BANHEIRO SEMENTE ${SEMENTE} - PORTA VERMELHA - VASO ROXO - PIA AZUL-CLARO - BANHO AZUL - FOGO E AQUECEDOR LARANJA - BACIA AMARELA - MICTORIO MAGENTA - TRACO PRETO = COSTAS`, MARGEM, MARGEM, 2, TEXTO)
  LINHAS_DO_BANHEIRO.forEach((l, i) => {
    const oy = 2 * MARGEM + 20 + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DO_BANHEIRO) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, BANHEIRO, corDoBanheiro)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DO_BANHEIRO)}.png`, emPng(t))
}, 120_000)

it.skipIf(typeof PEDIDO_DA_LOJA !== 'string')('grava a folha do diagnóstico da arrumação da loja', async () => {
  const largura = SALAS_DA_LOJA.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 6 * PX + LEGENDA + MARGEM
  const t = novaTela(largura, LINHAS_DA_LOJA.length * alturaDaLinha + 2 * MARGEM + 20, FUNDO)
  escrever(t, `LOJA SEMENTE ${SEMENTE} - PORTA VERMELHA - BALCAO LARANJA - PRATELEIRA AZUL - LOJISTA ROXO - TRACO PRETO = COSTAS`, MARGEM, MARGEM, 2, TEXTO)
  LINHAS_DA_LOJA.forEach((l, i) => {
    const oy = 2 * MARGEM + 20 + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DA_LOJA) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, LOJA, corDaLoja)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DA_LOJA)}.png`, emPng(t))
}, 120_000)

it.skipIf(typeof PEDIDO_DA_ADEGA !== 'string')('grava a folha do diagnóstico da arrumação da adega', async () => {
  const largura = SALAS_DA_ADEGA.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 8 * PX + LEGENDA + MARGEM
  const t = novaTela(largura, LINHAS_DA_ADEGA.length * alturaDaLinha + 2 * MARGEM + 20, FUNDO)
  escrever(t, `ADEGA SEMENTE ${SEMENTE} - PORTA VERMELHA - BARRIL DEITADO LARANJA - GARRAFEIRA AZUL - ESCADA ROXA - NICHO E CESTO MAGENTA - MOINHO VERMELHO-ESCURO - TRACO PRETO = COSTAS`, MARGEM, MARGEM, 2, TEXTO)
  LINHAS_DA_ADEGA.forEach((l, i) => {
    const oy = 2 * MARGEM + 20 + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DA_ADEGA) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, DEPOSITO, corDaAdega)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DA_ADEGA)}.png`, emPng(t))
}, 120_000)

it.skipIf(typeof PEDIDO_DA_OFICINA !== 'string')('grava a folha do diagnóstico da arrumação da oficina', async () => {
  const largura = SALAS_DA_OFICINA.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 12 * PX + LEGENDA + MARGEM
  const t = novaTela(largura, LINHAS_DA_OFICINA.length * alturaDaLinha + 2 * MARGEM + 20, FUNDO)
  escrever(t, `OFICINA SEMENTE ${SEMENTE} - PORTA VERMELHA - FORJA E FOLE LARANJA - BIGORNA VINHO - BANCA AZUL - CARRO ROXO - PAINEL MAGENTA - MAQUINA VERDE - MORSA CARRINHO AMARELO - ESTOQUE MARROM - TRACO PRETO = COSTAS`, MARGEM, MARGEM, 2, TEXTO)
  LINHAS_DA_OFICINA.forEach((l, i) => {
    const oy = 2 * MARGEM + 20 + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DA_OFICINA) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, FERRARIA, corDaOficina)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DA_OFICINA)}.png`, emPng(t))
}, 120_000)

/** A taverna: as 4 arrumações nos salões 18x12 e 24x14 (a estante de barris só entra de 130 casas para cima). */
const SALAS_DA_TAVERNA: readonly (readonly [number, number])[] = [
  [18, 12],
  [24, 14],
]
interface LinhaDaTaverna extends Linha {
  readonly arrumacao: string
}
const LINHAS_DA_TAVERNA: readonly LinhaDaTaverna[] = [
  { titulo: 'A BALCAO NO FUNDO - MEDIO', epoca: 'medieval', padrao: 'medio', variante: 'base', arrumacao: 'balcao' },
  { titulo: 'B FILEIRAS - RICO', epoca: 'medieval', padrao: 'rico', variante: 'base', arrumacao: 'fileiras' },
  { titulo: 'C FOGO CENTRAL - MEDIO', epoca: 'medieval', padrao: 'medio', variante: 'base', arrumacao: 'fogoCentral' },
  { titulo: 'D RESERVADOS - POBRE', epoca: 'medieval', padrao: 'pobre', variante: 'base', arrumacao: 'reservados' },
]
/** Quantas sementes, a partir de FOLHA_SEMENTE, a folha tenta até sair a arrumação da linha. */
const SEMENTES_DA_FOLHA = 80
const DO_LOTE2_DA_FOLHA: Readonly<Record<string, Cor>> = {
  estanteDeAdega: [60, 110, 200],
  reservadoMedieval: [110, 62, 34],
  bancoDeEncostoAltoV2: [36, 104, 56],
  soleiraDeLareira: [150, 150, 150],
  chapeuECapaNoPrego: [200, 40, 160],
  cestoDoTeto: [235, 200, 40],
  // Polimento A (21/12/2026): as canecas e o jarro (L2-8), por cima da mesa, em verde-água.
  canecasEJarro: [0, 150, 150],
}

/** A cor na taverna: o lote 2 se destaca; o resto como nas outras folhas. */
const corDaTaverna = (p: PecaPosta): Cor => DO_LOTE2_DA_FOLHA[p.tipo] ?? cor(p)

/** A primeira semente, a partir de FOLHA_SEMENTE, em que o salão sai com a arrumação da linha (a da porta embaixo). */
function sementeDaArrumacao(w: number, h: number, l: LinhaDaTaverna): number {
  const sala = salaDeProva({ nome: 'folha', pontos: retangulo(w, h), portas: [{ aresta: 2, casa: Math.floor(w / 2) }] }, { material: 'madeira', thickness: 'medium' })
  const grade = gradeDaSala(sala.mapa, sala.salaId)
  if (grade === null) throw new Error(`sem grade ${w}x${h}`)
  for (let s = SEMENTE; s < SEMENTE + SEMENTES_DA_FOLHA; s += 1)
    if (arranjarNaSala(grade, TAVERNA, { semente: s, epoca: l.epoca, padrao: l.padrao, variante: l.variante }).arrumacao === l.arrumacao) return s
  return SEMENTE
}

it.skipIf(typeof PEDIDO_DA_TAVERNA !== 'string')('grava a folha do diagnóstico da arrumação da taverna', async () => {
  const largura = SALAS_DA_TAVERNA.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 14 * PX + LEGENDA + MARGEM
  const t = novaTela(largura, LINHAS_DA_TAVERNA.length * alturaDaLinha + 2 * MARGEM + 20, FUNDO)
  // Polimento A (21/12/2026): as canecas entraram na legenda, e ela perdeu o "TAVERNA" e os traços para caber na largura.
  escrever(t, `PORTA VERMELHA  FOGO LARANJA  ESTANTE AZUL  RESERVADO MARROM  BANCO V2 VERDE  SOLEIRA CINZA  CHAPEU MAGENTA  CESTO AMARELO  CANECAS VERDE-AGUA`, MARGEM, MARGEM, 2, TEXTO)
  LINHAS_DA_TAVERNA.forEach((l, i) => {
    const oy = 2 * MARGEM + 20 + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DA_TAVERNA) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, TAVERNA, corDaTaverna, sementeDaArrumacao(w, h, l))
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DA_TAVERNA)}.png`, emPng(t))
}, 180_000)

/*
 * A SALA DE ESTAR (20/12/2026, 3ª volta, os objetos de imagem das salas): as 4 arrumações, a B e a D no médio e no
 * rico (os objetos novos mudam com a riqueza), nas salas 5x4, 7x5 e 9x6 do aceite, a semente FOLHA_SEMENTE, com
 * $env:FOLHA_DA_SALA='sala-de-estar-arrumacao-v3'. Os objetos de imagem da sala em cores próprias.
 */
const PEDIDO_DA_SALA: unknown = import.meta.env.FOLHA_DA_SALA
const SALAS_DA_SALA: readonly (readonly [number, number])[] = [
  [5, 4],
  [7, 5],
  [9, 6],
]
const LINHAS_DA_SALA: readonly Linha[] = [
  { titulo: 'A FOGO POBRE - MEDIEVAL POBRE', epoca: 'medieval', padrao: 'pobre', variante: 'base' },
  { titulo: 'B SOLAR - MEDIEVAL MEDIO', epoca: 'medieval', padrao: 'medio', variante: 'base' },
  { titulo: 'B SOLAR - MEDIEVAL RICO', epoca: 'medieval', padrao: 'rico', variante: 'base' },
  { titulo: 'C MODERNA POBRE', epoca: 'moderno', padrao: 'pobre', variante: 'base' },
  { titulo: 'D CONVERSA - MODERNO MEDIO', epoca: 'moderno', padrao: 'medio', variante: 'base' },
  { titulo: 'D CONVERSA - MODERNO RICO', epoca: 'moderno', padrao: 'rico', variante: 'base' },
]
const DA_SALA_NA_FOLHA: Readonly<Record<string, Cor>> = {
  tvComRack: [60, 110, 200],
  mesaDeCentro: [150, 95, 40],
  cadeiraDeBalanco: [36, 140, 70],
  abajurDePe: [235, 200, 40],
  mesinhaComAbajur: [240, 150, 30],
  paraFogo: [120, 120, 120],
  espelhoDeParede: [200, 40, 160],
  pianoDeCauda: [20, 20, 20],
  aparadorDeBaixela: [110, 62, 34],
  mesaComTapete: [170, 30, 40],
  dosselDoSenhor: [120, 40, 160],
  sofaDeCanto: [80, 120, 60],
  // Polimento A (21/12/2026): o rádio na mesa encostada da C (L-14), em verde-água.
  radioComRetratos: [0, 150, 150],
}
const corDaSala = (p: PecaPosta): Cor => DA_SALA_NA_FOLHA[p.tipo] ?? cor(p)

it.skipIf(typeof PEDIDO_DA_SALA !== 'string')('grava a folha do diagnóstico da arrumação da sala de estar', async () => {
  const largura = SALAS_DA_SALA.reduce((s, [w]) => s + larguraDaColuna(w), 0) + MARGEM
  const alturaDaLinha = TITULO + 6 * PX + LEGENDA + MARGEM
  const legenda = linhasDaLegenda(largura, [`SALA SEMENTE ${SEMENTE}`, 'PORTA VERMELHA', 'TV AZUL', 'MESA DE CENTRO MARROM', 'BALANCO VERDE', 'ABAJUR AMARELO', 'MESINHA LARANJA', 'PARA-FOGO CINZA', 'ESPELHO MAGENTA', 'PIANO DE CAUDA PRETO', 'BAIXELA MARROM', 'MESA COM TAPETE VINHO', 'DOSSEL ROXO', 'CANTO VERDE', 'RADIO VERDE-AGUA'])
  const topo = topoDasLinhas(legenda.length)
  const t = novaTela(largura, LINHAS_DA_SALA.length * alturaDaLinha + topo, FUNDO)
  legenda.forEach((l, i) => escrever(t, l, MARGEM, MARGEM + i * LINHA_DA_LEGENDA, 2, TEXTO))
  LINHAS_DA_SALA.forEach((l, i) => {
    const oy = topo + i * alturaDaLinha
    escrever(t, l.titulo, MARGEM, oy, 2, TEXTO)
    let ox = MARGEM
    for (const [w, h] of SALAS_DA_SALA) {
      quarto(t, ox + MARGEM, oy + TITULO, w, h, l, SALA_DE_ESTAR, corDaSala)
      ox += larguraDaColuna(w)
    }
  })
  const fs = await vi.importActual<{ writeFileSync(caminho: string, dados: Uint8Array): void }>('node:fs')
  fs.writeFileSync(`${PASTA}${String(PEDIDO_DA_SALA)}.png`, emPng(t))
}, 180_000)
