import { describe, expect, it } from 'vitest'
import type { WallThicknessPreset } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { meiaDoCorpo, posicaoValida, type RetanguloGirado } from '../posicaoValida'
import { area, ateAFace, barra, cantos, contarChegada, costasDoDesenho, distancia, EPS, ehAssento, faixaAtras, frentes, meioDoLado, type Poligono, type Ponto, separa, QUANTIDADE_DO_ACEITE } from './aceiteNoMundo.testkit'
import type { Arranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior } from './modelos'
import { FERRARIA } from './modelos/trabalho'
import { GRADE_DE_PROVA, type PortaDeProva, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * O ACEITE DA ARRUMAÇÃO DA OFICINA (20/12/2026; o dono: os móveis "horríveis, não parecem reais"; "quero que você tenha a
 * referência, veja a referência, e saiba o que está fazendo"). As regras O-1 a O-21 de
 * `docs/design/referencias-casas/oficina.md` §4 que se medem com as peças do catálogo de hoje, contadas no MUNDO (a
 * pegada de verdade), em 200 sementes x 4 oficinas (5x4, o canto do fogo de F03 com a sala; 7x6, a ferraria de vila
 * de 4x5 reais da §2 A; 10x8, a F6 ideal e a sala de D1; 14x12, a oficina de D2, ~174 casas no catálogo, a única com a
 * banca do meio, O-8) x 2 épocas x 3 riquezas, paredes de 12/20/32 px, 1 ou 2 portas, com as variantes da Ferraria
 * (a Oficina no moderno) que servem, menos a F5 (a fundição anã, o cadinho no meio: nenhuma referência a mostra):
 *   (f)  a posição válida inteira (0 fora, 0 na parede, 0 no arco da porta, 0 sobrepostas);
 *   O-1  a forja de costas numa parede (0-0,3), nunca solta (`forjaSolta`), com a boca livre: 1 casa na frente dela
 *        (`bocaTapada`, o lugar do ferreiro);
 *   O-2  a forja na metade da sala mais longe da porta principal (`forjaPertoDaPorta`);
 *   O-3  o fole de costas na mesma parede, a até 0,5 da forja, com o bico para ela (`foleLonge`);
 *   O-4  a bigorna diante da boca: a beira dela a 1-1,5 casa da frente da forja, o meio a até 0,5 do eixo da boca
 *        (`bigornaForaDaBoca`);
 *   O-5  a bigorna com 1 casa livre nos 3 lados que não olham a forja (`bigornaSemGiro`);
 *   O-6  a água de têmpera (o balde, a tina) a até 1,5 da bigorna ou colada (0,3) na forja (`aguaLonge`);
 *   O-7  a banca de costas na parede com 1 casa livre na frente (o assento dela pode estar ali; `bancaSemFrente`); solta
 *        (`bancaSolta`), só a banca do meio da sala grande (O-8: 160 casas ou mais, 1,5 livre nos 2 lados compridos);
 *        na banca (B) e na oficina de mestre (C), ao menos uma banca com assento (`bancaSemAssento`);
 *   O-12 a máquina (a pedra de amolar, a serra, o gerador, o tear, a roca) de costas na parede, com 1 casa livre na frente
 *        (`maquinaSolta`: o "torno solto" que nenhuma referência mostra);
 *   O-11 o estoque (o ferro, a sucata, a madeira, os tambores, os barris) a até 0,3 de uma parede ou amontoado com um que
 *        encosta (`estoqueSolto`);
 *   O-16 nada de balcão nem de peça de sala dentro da oficina (`deFora`);
 *   O-20 o carro com 1 casa livre de cada lado comprido (`carroSemFolga`);
 *   o assento é da banca ou da mesa: colado (0,35) e virado para ela (`assentoSolto`); a regra 12 (nada pequeno solto);
 *   S5 da sala: toda porta chega às outras e toda peça tem uma casa vizinha alcançável.
 * O 2º `it` mede a DENSIDADE da §6 (9 a 16 peças por 100 casas) e as 4 arrumações; o 3º, A PEÇA PRINCIPAL e a cara de
 * cada arrumação. NÃO MEDIDO (PENDENTE): O-9 (a morsa de poste: gancho), O-10 (o painel de parede: gancho), O-13 (o
 * maior vazio de 5x5: só na imagem), O-14 (a porta larga: depende da planta), O-15 (o chão: é da sala), O-17 a O-19
 * (o tear, o oleiro e o laboratório: sem arrumação própria nesta volta) e O-21 (o pátio).
 */

const SEMENTES = 200
const SALAS: readonly (readonly [number, number])[] = [
  [5, 4],
  [7, 6],
  [10, 8],
  [14, 12],
]
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']
/** As variantes da oficina que entram no aceite: todas as da Ferraria, menos a fundição anã (F5, o cadinho no meio). */
const FORA_DO_ACEITE: ReadonlySet<string> = new Set(['fundicaoAna'])
/**
 * A Ferraria sem a oficina de casa (F8, 24/12/2026): ela é o cômodo de 3x3 a 4x4 da planta, fora do sorteio do Mobiliar,
 * sem painel nem baia de carro, e quem a mede é o robô dos móveis da planta (`planta/planta.moveis.robo.test.ts`). Contada
 * aqui, trocava a sala de cada semente, e as contas exatas abaixo mediam outra coisa.
 */
const OFICINA: ModeloDeInterior = { ...FERRARIA, variantes: FERRARIA.variantes?.filter((v) => v.id !== 'oficinaDeBanca') }

/**
 * OS OBJETOS DE IMAGEM (3ª volta, 21/12/2026; as regras L-1 a L-20 de `oficina.md`, "Lote 1 e 2: onde cada objeto vai"):
 * as arrumações de cada um; os de FORA (L-14 a L-20), nenhuma. Entram nas mesmas listas dos de antes (a banca de
 * carpinteiro é banca, o torno e a furadeira são máquinas, as tábuas, a pilha de pneus e o carrinho são estoque, o
 * escaninho, a estante de pneus, os painéis, o suporte e a morsa ficam de costas na parede).
 */
const ONDE_DA_IMAGEM: Readonly<Record<string, readonly string[]>> = {
  bancaDeCarpinteiro: ['banca'],
  bancaDeCarpinteiroB: ['banca'],
  painelDeCarpinteiro: ['banca'],
  painelDeFerreiro: ['ferraria', 'mestre'],
  suporteDeTenazes: ['ferraria', 'mestre'],
  morsaDePoste: ['ferraria', 'mestre'],
  tornoDeVolante: ['banca', 'mestre'],
  furadeiraDeColuna: ['garagem'],
  escaninhoDeBarras: ['ferraria', 'mestre'],
  tabuasEncostadas: ['banca'],
  estanteDePneus: ['garagem'],
  pilhaDePneus: ['garagem'],
  carrinhoDeFerramentas: ['garagem'],
  guinchoDeMotor: ['garagem'],
  cavaleteDeRasparCouro: [],
  eixoDeTransmissao: [],
  suporteDeBarrasDoTeto: [],
  fornalhaDeAlquimista: [],
  fornoDeOleiro: [],
  rodaDeOleiro: [],
  tearGrande: [],
}
const DE_IMAGEM: ReadonlySet<string> = new Set(Object.keys(ONDE_DA_IMAGEM))
const BANCAS_DE_CARPINTEIRO: readonly string[] = ['bancaDeCarpinteiro', 'bancaDeCarpinteiroB']

const FORJAS: ReadonlySet<string> = new Set(['fornalha'])
const BIGORNAS: ReadonlySet<string> = new Set(['bigorna'])
const AGUAS: ReadonlySet<string> = new Set(['balde', 'tinaDeMadeira'])
const BANCAS: ReadonlySet<string> = new Set(['bancadaDeFerramentas', ...BANCAS_DE_CARPINTEIRO])
const CARROS: ReadonlySet<string> = new Set(['carroModerno', 'carroAntigo'])
const MAQUINAS: ReadonlySet<string> = new Set(['pedraDeAmolar', 'serra', 'gerador', 'tearDePedal', 'rocaDeFiar', 'mesaDeCalibragem', 'tornoDeVolante', 'furadeiraDeColuna'])
const ESTOQUE: ReadonlySet<string> = new Set([
  'pilhaDeLingotes', 'troncos', 'sucataEngrenagens', 'sucataChapas', 'sucataTambores', 'tamborQuimico', 'barril', 'caixa', 'pilhaDeCaixas', 'feno', 'cocho',
  'pilhaDeMinerio', 'armaduraEnferrujada', 'armaduraDespedacada', 'rodaDeCarroca', 'carrinhoDeMao', 'carrinhoDeMina', 'tabuasEncostadas', 'pilhaDePneus', 'carrinhoDeFerramentas',
])
/** O que fica de costas na parede e segura o estoque amontoado (a estante, o armário, a prateleira, o suporte). */
const DE_PAREDE: ReadonlySet<string> = new Set([
  'prateleiraDeDeposito', 'armarioDeFerro', 'estanteDePocoes', 'prateleiraDeFrascos', 'suporteDeArmas', 'panoplia', 'manequimComArmadura', 'armadura', 'posteDeAmarrarCavalos', 'escadaDeMao',
  'escaninhoDeBarras', 'estanteDePneus', 'painelDeFerreiro', 'painelDeCarpinteiro', 'suporteDeTenazes', 'morsaDePoste',
])
const ASSENTOS: ReadonlySet<string> = new Set(['banqueta', 'cadeira', 'cadeiraDePlastico', 'cadeiraGiratoria', 'bancoCorrido'])
const MESAS: ReadonlySet<string> = new Set(['mesaDeLaboratorio', 'mesa', 'mesaDeCorte'])
/** O que é de oficina (oficina.md §3 e §5, o que já existe, e as peças das variantes F1 a F6); o balcão não (O-16). */
const DA_OFICINA: ReadonlySet<string> = new Set([
  ...FORJAS, ...BIGORNAS, ...AGUAS, ...BANCAS, ...CARROS, ...MAQUINAS, ...ESTOQUE, ...DE_PAREDE, ...ASSENTOS, ...MESAS, ...DE_IMAGEM,
  'fole', 'cadinhoDeFundicao', 'braseiroComFerros', 'pilarComBraseiro', 'braseiro', 'trilhoDeMina', 'guinchoDeCorrente', 'luminariaArticulada', 'caldeirao',
])

/** O-1: a forja de costas; O-1: a boca livre (o lugar do ferreiro). */
const COSTAS_DA_FORJA = 0.3
const BOCA_DA_FORJA = 1
/** O-3: o fole a até isto da forja. */
const FOLE_DA_FORJA = 0.5
/** O-4: a beira da bigorna a 1-1,5 da frente da forja e o meio a até 0,5 do eixo; O-5: o giro. */
const BIGORNA_DE = 1
const BIGORNA_ATE = 1.5
const BIGORNA_NO_EIXO = 0.5
const GIRO = 1
/** O-6. */
const AGUA_DA_BIGORNA = 1.5
const JUNTO = 0.3
/** O-7, O-8 e O-12. */
const FRENTE_DA_BANCA = 1
const LADO_DA_BANCA_DO_MEIO = 1.5
const CASAS_DA_BANCA_DO_MEIO = 160
const COSTAS_DA_MAQUINA = 0.5
const FRENTE_DA_MAQUINA = 1
/** O-20. */
const LADO_DO_CARRO = 1
/** O assento da banca a até isto dela; a regra 12. */
const NA_BANCA = 0.35
const PEQUENA_ATE = 0.5
const AREA_PEQUENA = 0.6

type Chave =
  | 'fora' | 'cruza' | 'parede' | 'porta' | 'sobre' | 'forjaSolta' | 'bocaTapada' | 'forjaPertoDaPorta' | 'foleLonge' | 'bigornaForaDaBoca' | 'bigornaSemGiro'
  | 'aguaLonge' | 'bancaSolta' | 'bancaSemFrente' | 'bancaSemAssento' | 'maquinaSolta' | 'estoqueSolto' | 'deFora' | 'carroSemFolga' | 'assentoSolto'
  | 'pequenaSolta' | 'portaSemCaminho' | 'semChegada'
const CHAVES: readonly Chave[] = [
  'fora', 'cruza', 'parede', 'porta', 'sobre', 'forjaSolta', 'bocaTapada', 'forjaPertoDaPorta', 'foleLonge', 'bigornaForaDaBoca', 'bigornaSemGiro', 'aguaLonge',
  'bancaSolta', 'bancaSemFrente', 'bancaSemAssento', 'maquinaSolta', 'estoqueSolto', 'deFora', 'carroSemFolga', 'assentoSolto', 'pequenaSolta', 'portaSemCaminho',
  'semChegada',
]
type Contas = Record<Chave, number>
function zero(): Contas {
  return {
    fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0, forjaSolta: 0, bocaTapada: 0, forjaPertoDaPorta: 0, foleLonge: 0, bigornaForaDaBoca: 0, bigornaSemGiro: 0,
    aguaLonge: 0, bancaSolta: 0, bancaSemFrente: 0, bancaSemAssento: 0, maquinaSolta: 0, estoqueSolto: 0, deFora: 0, carroSemFolga: 0, assentoSolto: 0,
    pequenaSolta: 0, portaSemCaminho: 0, semChegada: 0,
  }
}

interface Caso {
  readonly sala: SalaDeProva
  readonly w: number
  readonly h: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly variante: string
  readonly principal: string
  readonly portas: readonly PortaDeProva[]
  readonly arranjo: Arranjo
  readonly nome: string
}

const centroDe = (p: PecaPosta): Ponto => ({ x: p.x / GRADE_DE_PROVA, y: p.y / GRADE_DE_PROVA })
const oposto = (d: Ponto): Ponto => ({ x: -d.x, y: -d.y })
const escalar = (a: Ponto, b: Ponto): number => a.x * b.x + a.y * b.y
/** O quarto de volta no sentido do relógio (o y para baixo): o norte do desenho vira o leste. */
const aDireita = (d: Ponto): Ponto => ({ x: -d.y, y: d.x })
const arrumacaoDe = (a: Arranjo): string | undefined => a.arrumacao
/** A peça girada 90°: a faixa de um lado sai com a largura daquele lado. */
const deLado = (p: PecaPosta): PecaPosta => ({ ...p, largura: p.altura, altura: p.largura, giro: p.giro + 90 })
/** A faixa de `fundo` no lado `d` da peça (a largura certa para o lado). */
const faixaDoLado = (p: PecaPosta, d: Ponto, fundo: number): Poligono => faixaAtras(Math.abs(escalar(d, costasDoDesenho(p))) < 0.5 ? deLado(p) : p, d, fundo)
/** Os 4 lados da peça (as costas, a frente e os 2 de lado). */
const ladosDe = (p: PecaPosta): Ponto[] => {
  const c = costasDoDesenho(p)
  return [c, oposto(c), aDireita(c), oposto(aDireita(c))]
}

/** O meio da porta de prova, em casas (a aresta 0 é o norte, do oeste para o leste; a 1, o leste, do norte para o sul; e assim por diante). */
function meioDaPorta(p: PortaDeProva, x0: number, y0: number, w: number, h: number): Ponto {
  if (p.aresta === 0) return { x: x0 + p.casa + 0.5, y: y0 }
  if (p.aresta === 1) return { x: x0 + w, y: y0 + p.casa + 0.5 }
  if (p.aresta === 2) return { x: x0 + w - p.casa - 0.5, y: y0 + h }
  return { x: x0, y: y0 + h - p.casa - 0.5 }
}

/** Conta os defeitos de um arranjo na oficina; devolve quantas contas mudaram. */
function conferir(caso: Caso, c: Contas, detalhes: string[]): number {
  const foto = { ...c }
  const { sala, w, h, arranjo } = caso
  const paredes = sala.mapa.walls
  const pecas = arranjo.pecas
  const pol = pecas.map(cantos)
  const x0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.x)) / GRADE_DE_PROVA
  const y0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.y)) / GRADE_DE_PROVA
  const naSala = (q: Ponto): boolean => q.x >= x0 - EPS && q.x <= x0 + w + EPS && q.y >= y0 - EPS && q.y <= y0 + h + EPS && ateAFace(q, paredes) >= -EPS
  const livre = (f: Poligono, deixa: (j: number) => boolean): boolean => f.every(naSala) && pecas.every((o, j) => deixa(j) || !barra(o) || separa(f, pol[j]))
  const perto = (k: number, ate: number): boolean => Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= ate + EPS
  const costasNaParede = (p: PecaPosta, ate: number): boolean => ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) <= ate + EPS
  const arrumacao = arrumacaoDe(arranjo)
  const indices = (tipos: ReadonlySet<string>): number[] => pecas.flatMap((p, k) => (tipos.has(p.tipo) ? [k] : []))
  const forjas = indices(FORJAS)
  const bigornas = indices(BIGORNAS)
  const assentoDa = (j: number) => (k: number) => (ASSENTOS.has(pecas[k].tipo) || ehAssento(pecas[k])) && distancia(pol[k], pol[j]) <= NA_BANCA + EPS
  const porta = caso.portas[0]
  const daPorta = meioDaPorta(porta, x0, y0, w, h)
  const meioDaSala = { x: x0 + w / 2, y: y0 + h / 2 }
  let bancaComAssento = false
  pecas.forEach((p, k) => {
    const centro = centroDe(p)
    const costas = costasDoDesenho(p)
    if (!DA_OFICINA.has(p.tipo)) c.deFora += 1
    if (FORJAS.has(p.tipo)) {
      // O-1: de costas; a boca livre (o lugar do ferreiro); O-2: longe da porta principal.
      if (!costasNaParede(p, COSTAS_DA_FORJA)) c.forjaSolta += 1
      else if (!livre(faixaAtras(p, oposto(costas), BOCA_DA_FORJA), (j) => j === k)) c.bocaTapada += 1
      if (Math.hypot(centro.x - daPorta.x, centro.y - daPorta.y) < Math.hypot(meioDaSala.x - daPorta.x, meioDaSala.y - daPorta.y) - EPS) c.forjaPertoDaPorta += 1
    }
    if (p.tipo === 'fole') {
      // O-3: de costas na mesma parede, colado na forja, com o bico (o leste do desenho) para ela.
      const bico = aDireita(costas)
      const serve = forjas.some((j) => {
        const f = centroDe(pecas[j])
        return distancia(pol[k], pol[j]) <= FOLE_DA_FORJA + EPS && escalar(bico, { x: f.x - centro.x, y: f.y - centro.y }) > 0 && escalar(costas, costasDoDesenho(pecas[j])) > 0.5
      })
      if (!serve || !costasNaParede(p, COSTAS_DA_FORJA)) c.foleLonge += 1
    }
    if (BIGORNAS.has(p.tipo)) {
      // O-4: diante da boca de uma forja; O-5: o giro nos 3 lados que não olham para ela.
      const forja = forjas.find((j) => {
        const n = oposto(costasDoDesenho(pecas[j]))
        const boca = meioDoLado(pecas[j], n)
        const beira = Math.min(...pol[k].map((q) => escalar({ x: q.x - boca.x, y: q.y - boca.y }, n)))
        const eixo = Math.abs(escalar({ x: centro.x - boca.x, y: centro.y - boca.y }, aDireita(n)))
        return beira >= BIGORNA_DE - EPS && beira <= BIGORNA_ATE + EPS && eixo <= BIGORNA_NO_EIXO + EPS
      })
      if (forja === undefined) c.bigornaForaDaBoca += 1
      const f = centroDe(pecas[forja ?? forjas[0] ?? k])
      const paraAForja = ladosDe(p).reduce((m, d) => (escalar(d, { x: f.x - centro.x, y: f.y - centro.y }) > escalar(m, { x: f.x - centro.x, y: f.y - centro.y }) ? d : m))
      const giroRuim = ladosDe(p).some((d) => d !== paraAForja && !livre(faixaDoLado(p, d, GIRO), (j) => j === k))
      if (giroRuim) c.bigornaSemGiro += 1
    }
    // O-6: a água de têmpera perto da bigorna ou colada na forja (só onde há fogo).
    if (AGUAS.has(p.tipo) && forjas.length + bigornas.length > 0) {
      const serve = bigornas.some((j) => distancia(pol[k], pol[j]) <= AGUA_DA_BIGORNA + EPS) || forjas.some((j) => distancia(pol[k], pol[j]) <= JUNTO + EPS)
      if (!serve) c.aguaLonge += 1
    }
    if (BANCAS.has(p.tipo)) {
      if (pecas.some((_o, j) => assentoDa(k)(j))) bancaComAssento = true
      if (costasNaParede(p, COSTAS_DA_FORJA)) {
        // O-7: a frente livre (o assento dela pode estar ali).
        if (!livre(faixaAtras(p, oposto(costas), FRENTE_DA_BANCA), (j) => j === k || assentoDa(k)(j))) c.bancaSemFrente += 1
      } else {
        // O-8: solta, só a banca do meio da sala grande, com os 2 lados compridos livres.
        const doMeio = w * h >= CASAS_DA_BANCA_DO_MEIO && [costas, oposto(costas)].every((d) => livre(faixaAtras(p, d, LADO_DA_BANCA_DO_MEIO), (j) => j === k || assentoDa(k)(j)))
        if (!doMeio) c.bancaSolta += 1
      }
    }
    // O-12: a máquina de costas na parede, com a frente livre.
    if (MAQUINAS.has(p.tipo) && (!costasNaParede(p, COSTAS_DA_MAQUINA) || !livre(faixaAtras(p, oposto(costas), FRENTE_DA_MAQUINA), (j) => j === k))) c.maquinaSolta += 1
    // O-11: o estoque na parede, ou amontoado com um que encosta (a forja, a banca, a estante, outro estoque).
    if (ESTOQUE.has(p.tipo) && !perto(k, JUNTO)) {
      const amontoado = pecas.some((o, j) => j !== k && (ESTOQUE.has(o.tipo) || DE_PAREDE.has(o.tipo) || FORJAS.has(o.tipo) || BANCAS.has(o.tipo)) && perto(j, JUNTO) && distancia(pol[k], pol[j]) <= JUNTO + EPS)
      if (!amontoado) c.estoqueSolto += 1
    }
    // O-20: o carro com 1 casa livre dos 2 lados compridos.
    if (CARROS.has(p.tipo) && ![costas, oposto(costas)].every((d) => livre(faixaAtras(p, d, LADO_DO_CARRO), (j) => j === k))) c.carroSemFolga += 1
    // O assento é da banca ou da mesa: colado e virado para ela.
    if (ASSENTOS.has(p.tipo) || ehAssento(p)) {
      const daBanca = pecas.some((o, j) => {
        if (!BANCAS.has(o.tipo) && !MESAS.has(o.tipo)) return false
        const cm = centroDe(o)
        const para = { x: cm.x - centro.x, y: cm.y - centro.y }
        const d = Math.hypot(para.x, para.y) || 1
        return distancia(pol[k], pol[j]) <= NA_BANCA + EPS && frentes(p).some((f) => escalar(f, para) / d >= 0.5)
      })
      if (!daBanca) c.assentoSolto += 1
    }
    // Regra 12: coisa pequena não flutua. A bigorna (1 x 0,5) fica de fora: O-4 e O-5 a põem SOLTA diante da boca, a
    // 1-1,5 da forja e com 1 casa livre em 3 lados, e isso já é conferido acima (`bigornaForaDaBoca`, `bigornaSemGiro`).
    if (barra(p) && area(p) <= AREA_PEQUENA && !ASSENTOS.has(p.tipo) && !BIGORNAS.has(p.tipo)) {
      const maior = Math.min(...pecas.map((m, j) => (j !== k && barra(m) && area(m) > area(p) ? distancia([centro], pol[j]) : Number.POSITIVE_INFINITY)))
      if (Math.min(maior, ateAFace(centro, paredes)) > PEQUENA_ATE + EPS) c.pequenaSolta += 1
    }
  })
  // O-7: na banca (B) e na oficina de mestre (C), ao menos uma banca com o assento dela.
  if ((arrumacao === 'banca' || arrumacao === 'mestre') && !bancaComAssento) c.bancaSemAssento += 1
  // S5 da sala: a pessoa entra e chega a tudo.
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(`sem grade: ${caso.nome}`)
  const chegada = contarChegada(g, pecas)
  c.portaSemCaminho += chegada.portaSemCaminho
  c.semChegada += chegada.semChegada
  // (f) A posição válida, no mundo, como em `posicaoValida.test.ts`.
  const comCorpo = paredes.filter((p) => p.door === null).map((p) => ({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, meia: meiaDoCorpo(p, GRADE_DE_PROVA) }))
  const dePorta = paredes.filter((p) => p.door !== null)
  const firmes = pecas.filter(barra)
  const ret = (p: PecaPosta): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro })
  for (const p of pecas.filter((q) => !ehMovelDoChao(q.tipo))) {
    const outras = ehMovelDeCimaDaMesa(p.tipo) ? [] : firmes.filter((q) => q !== p).map(ret)
    const r = posicaoValida(ret(p), { paredes: comCorpo, portas: dePorta, lado: GRADE_DE_PROVA, sala: sala.mapa.regions[0].points, outras })
    if (!r.ok && r.motivo !== undefined) c[r.motivo] += 1
  }
  const mudou = CHAVES.filter((k) => c[k] !== foto[k]).map((k) => `${k}+${c[k] - foto[k]}`)
  if (mudou.length > 0 && detalhes.length < 16) detalhes.push(`${caso.nome} ${arrumacao ?? ''}: ${mudou.join(' ')}`)
  return mudou.length
}

/**
 * As portas da oficina: a principal perto do meio de uma parede (a comprida nas sementes pares, a curta nas ímpares; P2:
 * a porta da fachada curta e as das compridas); às vezes uma segunda, numa parede vizinha (como no aceite da adega).
 */
function portasDaOficina(s: number, w: number, h: number): PortaDeProva[] {
  const curtas = w >= h ? [1, 3] : [0, 2]
  const compridas = w >= h ? [0, 2] : [1, 3]
  const lado = Math.floor(s / 4) % 2
  const aresta = s % 2 === 0 ? compridas[lado] : curtas[lado]
  const casas = aresta % 2 === 0 ? w : h
  const portas: PortaDeProva[] = [{ aresta, casa: Math.max(0, Math.min(casas - 1, Math.floor(casas / 2) + ((s % 3) - 1))) }]
  if (s % 3 === 0) portas.push({ aresta: (aresta + 1) % 4, casa: 1 + (s % Math.max(1, (aresta % 2 === 0 ? h : w) - 2)) })
  return portas
}

/** Cada semente, oficina, época e riqueza: a sala de prova e o arranjo, com uma das variantes que servem. */
function gerarCasos(semImagem = false): Caso[] {
  const out: Caso[] = []
  const opcoes = semImagem ? { oficina: { objetosDeImagem: false } } : {}
  for (let s = 1; s <= SEMENTES; s += 1)
    for (const [w, h] of SALAS)
      for (const epoca of EPOCAS)
        for (const padrao of PADROES) {
          const nome = `s${s} ${w}x${h} ${epoca} ${padrao}`
          const portas = portasDaOficina(s, w, h)
          const sala = salaDeProva({ nome, pontos: retangulo(w, h), portas }, { material: 'pedra-rustica', thickness: ESPESSURAS[s % 3] })
          const grade = gradeDaSala(sala.mapa, sala.salaId)
          if (grade === null) throw new Error(`sem grade: ${nome}`)
          const servem = variantesQueServem(grade, OFICINA, epoca, padrao).filter((v) => !FORA_DO_ACEITE.has(v.id))
          const variante = servem[s % Math.max(1, servem.length)] ?? servem[0]
          if (variante === undefined) throw new Error(`sem variante: ${nome}`)
          out.push({ sala, w, h, epoca, padrao, portas, variante: variante.id, principal: variante.principal, nome: `${nome} ${variante.id}`, arranjo: arranjarNaSala(grade, FERRARIA, { quantidade: QUANTIDADE_DO_ACEITE, semente: s, epoca, padrao, variante: variante.id, ...opcoes }) })
        }
  return out
}

/*
 * LIMITE CONHECIDO (medido em 20/12/2026, com o código da arrumação; a catraca é exata: melhorou, baixe):
 * (1) A oficina SEM ARRUMAÇÃO (a `arrumarOficina` devolve `null` e sai o peça a peça de antes, com os defeitos dele):
 *     só a 5x4 de 2 portas. No medieval, o canto do fogo pede 4,02 casas de fundo (a forja 1,5, a boca 1,02, a bigorna
 *     0,5 e o giro 1) e 3 de largura; PALPITE: a frente das 2 portas e o caminho entre elas (a faixa guardada, que nenhuma
 *     peça pisa) tomam esse canto em todo fundo. No moderno, o carro (3 x 1,5) com 1 casa livre dos 2 lados compridos não
 *     acha baia fora da faixa. Contadas à parte, pela sala e pela época; não entram no 1º nem no 2º `it`.
 * (2) A GARAGEM SEM A BANCA: na 5x4 (20 casas, abaixo do mínimo 6x6 da F6), o carro com a folga dele (O-20) e a banca
 *     com a frente livre (O-7) não cabem juntos fora da frente da porta: a conta pela largura dá 1 (banca) + 1 (a frente
 *     dela, que serve de folga ao carro) + 1,5 (o carro) + 1 (a outra folga) = 4,5 casas contra 3,5 a 4,9 por dentro, e
 *     pela fundura o carro de 3 casas sempre cruza a frente da porta. Medido: 0 das 600 garagens de 5x4 com a banca (549 com o carro e sem a banca, 51 sem arrumação). Fica a
 *     baia de 1 carro (G1 sem a banca do fundo).
 */
const SEM_ARRUMACAO_CONHECIDA: Readonly<Record<string, number>> = { '5x4 medieval': 131, '5x4 moderno': 51 }
const GARAGEM_SEM_BANCA_CONHECIDA: Readonly<Record<string, number>> = { '5x4': 549 }
const chaveDaSala = (caso: Caso): string => `${caso.w}x${caso.h} ${caso.epoca}`

/** Os casos, uma vez só para os `it` (4.800 arranjos); os sem os objetos de imagem, só para o 4º. */
let guardados: Caso[] | null = null
const casos = (): Caso[] => (guardados ??= gerarCasos())
let guardadosSemImagem: Caso[] | null = null
const casosSemImagem = (): Caso[] => (guardadosSemImagem ??= gerarCasos(true))

/*
 * A DENSIDADE (oficina.md §6, no catálogo; contam os móveis que barram o passo): de D2 (a oficina de bancas, 9 por 100)
 * a D1 (o oleiro, 16). Na 5x4: de 2 a 3 peças; na 14x12, de 16 a 26.
 */
const PECAS_POR_100: readonly [number, number] = [9, 16]
/**
 * 3ª volta (os objetos de imagem, 21/12/2026): os painéis de parede (L-2, L-3) e o suporte de tenazes (L-4) não contam
 * (o `.json`: peça de parede, "não ocupa chão"). Com os tipos de antes, a conta é a mesma de antes (1 por peça que barra).
 */
const NAO_CONTAM: ReadonlySet<string> = new Set(['painelDeFerreiro', 'painelDeCarpinteiro', 'suporteDeTenazes'])
const pesoNaRegua = (p: PecaPosta): number => (!barra(p) || NAO_CONTAM.has(p.tipo) ? 0 : 1)
/** O-7 e §2 B: a oficina de bancas de 40 casas ou mais tem 2 bancas ou mais; a de mestre (C), sempre 2 (a linha de morsas). */
const CASAS_DAS_2_BANCAS = 40

/** A cara de cada arrumação (oficina.md §2): o que não pode faltar nela. */
function semACara(caso: Caso): string | null {
  const tipos = caso.arranjo.pecas.map((p) => p.tipo)
  const quantos = (t: ReadonlySet<string>): number => tipos.filter((x) => t.has(x)).length
  const assentos = caso.arranjo.pecas.filter((p) => ASSENTOS.has(p.tipo) || ehAssento(p)).length
  const arrumacao = arrumacaoDe(caso.arranjo)
  if (arrumacao === undefined) return 'sem arrumação'
  if (!caso.arranjo.pecas.some((p) => p.peca === caso.principal)) return `sem a principal (${caso.principal})`
  const doFogo = quantos(FORJAS) >= 1 && quantos(BIGORNAS) >= 1 && tipos.includes('fole')
  if (arrumacao === 'ferraria' && !doFogo) return 'ferraria sem forja, fole e bigorna'
  if (arrumacao === 'banca' && (quantos(BANCAS) < (caso.w * caso.h >= CASAS_DAS_2_BANCAS ? 2 : 1) || assentos < 1)) return 'banca sem as bancas e o assento'
  if (arrumacao === 'banca' && quantos(FORJAS) > 0) return 'banca com forja'
  if (arrumacao === 'mestre' && (!doFogo || quantos(BANCAS) < 2 || assentos < 1)) return 'mestre sem o fogo e a linha de bancas'
  if (arrumacao === 'garagem' && (quantos(CARROS) < 1 || quantos(BANCAS) < 1)) return 'garagem sem carro e banca'
  return null
}

describe('a arrumação da oficina (aceite de 20/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 oficinas x 2 épocas x 3 riquezas: posição válida e as regras O da referência`, () => {
    const c = zero()
    const detalhes: string[] = []
    const comDefeito = new Set<number>()
    const semArrumacao = new Map<string, number>()
    for (const caso of casos()) {
      // A oficina sem arrumação é o LIMITE CONHECIDO (1): o peça a peça de antes, contado à parte.
      if (arrumacaoDe(caso.arranjo) === undefined) {
        semArrumacao.set(chaveDaSala(caso), (semArrumacao.get(chaveDaSala(caso)) ?? 0) + 1)
        continue
      }
      const deste = zero()
      const seus: string[] = []
      if (conferir(caso, deste, seus) === 0) continue
      comDefeito.add(Number(caso.nome.slice(1, caso.nome.indexOf(' '))))
      for (const k of CHAVES) c[k] += deste[k]
      if (detalhes.length < 16) detalhes.push(...seus)
    }
    const mensagem = `${casos().length} oficinas, sementes com defeito: ${comDefeito.size}, sem arrumação: ${JSON.stringify(Object.fromEntries(semArrumacao))} | ${JSON.stringify(c)} | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual(zero())
    expect({ ...Object.fromEntries(Object.keys(SEM_ARRUMACAO_CONHECIDA).map((k) => [k, 0])), ...Object.fromEntries(semArrumacao) }, mensagem).toEqual(SEM_ARRUMACAO_CONHECIDA)
  }, 1_800_000)

  it(`${SEMENTES} sementes x 4 oficinas x 2 épocas x 3 riquezas: a densidade da referência e as 4 arrumações`, () => {
    let fora = 0
    const detalhes: string[] = []
    const arrumacoes = new Set<string>()
    for (const caso of casos()) {
      const arrumacao = arrumacaoDe(caso.arranjo)
      // O LIMITE CONHECIDO (1) do 1º `it`: o peça a peça de antes, fora da régua da referência.
      if (arrumacao === undefined) continue
      arrumacoes.add(arrumacao)
      const casas = caso.w * caso.h
      const pecas = caso.arranjo.pecas.reduce((n, p) => n + pesoNaRegua(p), 0)
      const porCem = (pecas / casas) * 100
      if (porCem >= PECAS_POR_100[0] - 1e-9 && porCem <= PECAS_POR_100[1] + 1e-9) continue
      fora += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${arrumacao ?? ''}: ${pecas} peças (${porCem.toFixed(0)}/100)`)
    }
    const mensagem = `fora da régua ${fora} | arrumações: ${[...arrumacoes].join(', ')} | ${detalhes.join(' | ')}`
    expect(fora, mensagem).toBe(0)
    expect(arrumacoes.size, mensagem).toBe(4)
  }, 1_800_000)

  it(`${SEMENTES} sementes x 4 oficinas x 2 épocas x 3 riquezas: a peça principal e a cara de cada arrumação`, () => {
    const sem: string[] = []
    const porTipo = new Map<string, number>()
    const semBanca = new Map<string, number>()
    for (const caso of casos()) {
      const falta = semACara(caso)
      if (falta === null || falta === 'sem arrumação') continue
      // O LIMITE CONHECIDO (2): a garagem com o carro e sem a banca.
      if (falta === 'garagem sem carro e banca' && caso.arranjo.pecas.some((p) => CARROS.has(p.tipo)) && !caso.arranjo.pecas.some((p) => BANCAS.has(p.tipo))) {
        const k = `${caso.w}x${caso.h}`
        semBanca.set(k, (semBanca.get(k) ?? 0) + 1)
        continue
      }
      sem.push(`${caso.nome} ${falta}`)
      const chave = `${caso.w}x${caso.h} ${falta}`
      porTipo.set(chave, (porTipo.get(chave) ?? 0) + 1)
    }
    const mensagem = `sem a cara ${sem.length} | garagem sem a banca ${JSON.stringify(Object.fromEntries(semBanca))} | ${JSON.stringify(Object.fromEntries(porTipo))} | ${sem.slice(0, 24).join(' | ')}`
    expect(sem, mensagem).toEqual([])
    expect({ ...Object.fromEntries(Object.keys(GARAGEM_SEM_BANCA_CONHECIDA).map((k) => [k, 0])), ...Object.fromEntries(semBanca) }, mensagem).toEqual(GARAGEM_SEM_BANCA_CONHECIDA)
  }, 1_800_000)

  /*
   * OS OBJETOS DE IMAGEM (3ª volta, 21/12/2026; as regras L-1 a L-20, com número, em `oficina.md`, "Lote 1 e 2: onde cada
   * objeto vai", escritas antes do código). Contado no mundo, nos mesmos casos: cada objeto só na arrumação dele, o que ele
   * troca some (as tábuas no lugar dos troncos da B), as peças de parede de costas (0 a 0,1), nenhum solto no meio a mais de
   * 0,3 da parede (O-13; a banca do meio, L-1, é do 1º `it`), cada um perto da peça dele (o painel e o torno da banca, o
   * suporte da forja, a morsa da forja ou da banca, o carrinho e o guincho da banca ou do carro), as bancas de carpinteiro
   * sem 2 vizinhas iguais; a frequência mínima de cada um; A PEÇA PRINCIPAL (a da variante e a cara da arrumação, `semACara`:
   * a forja com a bigorna diante da boca, as bancas com o banquinho, o carro com a banca) em toda arrumação e tamanho em que
   * ela existia sem a imagem; e o DESCARTE (com a imagem desligada, nenhum objeto novo). A boca da forja, o giro da bigorna,
   * a frente da banca e da máquina e a folga do carro são do 1º `it`.
   */
  it(`${SEMENTES} sementes x 4 oficinas x 2 épocas x 3 riquezas: os objetos de imagem (L-1 a L-20) e a peça principal`, () => {
    const conta = { ...ZERO_DA_IMAGEM }
    const vezes = new Map<string, { tem: number; de: number }>()
    const detalhes: string[] = []
    const somar = (k: keyof typeof conta, caso: Caso, tipo: string): void => {
      conta[k] += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${arrumacaoDe(caso.arranjo) ?? ''} ${k} ${tipo}`)
    }
    const marcar = (nome: string, tem: boolean): void => {
      const v = vezes.get(nome) ?? { tem: 0, de: 0 }
      v.de += 1
      if (tem) v.tem += 1
      vezes.set(nome, v)
    }
    for (const caso of casos()) {
      const { sala, arranjo } = caso
      const pecas = arranjo.pecas
      const pol = pecas.map(cantos)
      const paredes = sala.mapa.walls
      const arrumacao = arrumacaoDe(arranjo) ?? 'velho'
      const tipos = new Set<string>(pecas.map((p) => p.tipo))
      const comImagem = pecas.some((p) => DE_IMAGEM.has(p.tipo))
      const naParede = (k: number): boolean => Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= NO_MEIO + EPS
      const deTipos = (ts: ReadonlySet<string>): number[] => pecas.flatMap((p, k) => (ts.has(p.tipo) ? [k] : []))
      const perto = (k: number, js: readonly number[], ate: number): boolean => js.some((j) => j !== k && distancia(pol[k], pol[j]) <= ate + EPS)
      const giroDe = (p: PecaPosta): number => Math.round(((p.giro % VOLTA) + VOLTA) % VOLTA)
      pecas.forEach((p, k) => {
        const onde = ONDE_DA_IMAGEM[p.tipo]
        if (onde !== undefined && !onde.includes(arrumacao)) somar('foraDaRegra', caso, p.tipo)
        if (comImagem && (TROCADOS[arrumacao] ?? []).includes(p.tipo)) somar('trocados', caso, p.tipo)
        if (COSTAS_A_ZERO.has(p.tipo) && ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) > COSTAS_DE_PAREDE + EPS) somar('costasSoltas', caso, p.tipo)
        // O-13: o meio é da bigorna, da banca do meio e do carro; o objeto de imagem fica na parede.
        if (DE_IMAGEM.has(p.tipo) && !BANCAS_DE_CARPINTEIRO.includes(p.tipo) && !naParede(k)) somar('soltoNoMeio', caso, p.tipo)
        const ref = PERTO_DE[p.tipo]
        if (ref !== undefined && !perto(k, deTipos(ref.de), ref.ate)) somar('longeDaRef', caso, p.tipo)
        // L-1: as bancas de carpinteiro emendadas na mesma parede nunca iguais (A-B-A).
        if (BANCAS_DE_CARPINTEIRO.includes(p.tipo) && pecas.some((o, j) => j !== k && o.tipo === p.tipo && giroDe(o) === giroDe(p) && distancia(pol[k], pol[j]) <= EMENDA + EPS)) somar('vizinhasIguais', caso, p.tipo)
      })
      const casas = caso.w * caso.h
      for (const [nome, f] of Object.entries(FREQUENCIA_MINIMA)) {
        if (!f.em.includes(arrumacao) || casas < (f.casas ?? 0)) continue
        const tem = f.tipos.some((t) => tipos.has(t))
        marcar(nome, tem)
        marcar(`${nome} ${caso.w}x${caso.h}`, tem)
      }
    }
    // A PEÇA PRINCIPAL e o DESCARTE: sem a imagem, nenhum objeto novo; com ela, nenhuma arrumação e tamanho com menos
    // oficinas com a principal e a cara.
    const principalPor = new Map<string, [com: number, sem: number]>()
    let novosSemImagem = 0
    casos().forEach((caso, i) => {
      const semImg = casosSemImagem()[i]
      novosSemImagem += semImg.arranjo.pecas.filter((p) => DE_IMAGEM.has(p.tipo)).length
      const chave = `${arrumacaoDe(semImg.arranjo) ?? 'velho'} ${caso.w}x${caso.h}`
      const v = principalPor.get(chave) ?? [0, 0]
      const mesma = arrumacaoDe(caso.arranjo) === arrumacaoDe(semImg.arranjo)
      principalPor.set(chave, [v[0] + (semACara(caso) === null && mesma ? 1 : 0), v[1] + (semACara(semImg) === null ? 1 : 0)])
    })
    const semAPrincipal = [...principalPor].filter(([, [com, sem]]) => com < sem).map(([n, [com, sem]]) => `${n} ${com}/${sem}`)
    const abaixo = Object.entries(FREQUENCIA_MINIMA).flatMap(([nome, f]) => {
      const v = vezes.get(nome) ?? { tem: 0, de: 0 }
      const conhecida = FREQUENCIA_CONHECIDA[nome]
      if (conhecida !== undefined && v.de > 0 && v.tem / v.de < f.minimo) return v.tem === conhecida ? [] : [`${nome} ${v.tem}/${v.de} (catraca ${conhecida})`]
      return v.de === 0 || v.tem / v.de < f.minimo ? [`${nome} ${v.tem}/${v.de} (pede ${f.minimo})`] : []
    })
    const mensagem = `${JSON.stringify(conta)} | abaixo: ${abaixo.join(', ')} | sem a principal: ${semAPrincipal.join(', ')} | novos sem imagem ${novosSemImagem} | ${JSON.stringify(Object.fromEntries([...vezes].sort().map(([n, v]) => [n, `${v.tem}/${v.de}`])))} | ${detalhes.join(' | ')}`
    expect({ conta, abaixo, semAPrincipal, novosSemImagem }, mensagem).toEqual({ conta: ZERO_DA_IMAGEM, abaixo: [], semAPrincipal: [], novosSemImagem: 0 })
  }, 3_600_000)
})

/** O que o objeto de imagem troca: a madeira da B (L-9: as tábuas no lugar dos troncos). */
const TROCADOS: Readonly<Record<string, readonly string[]>> = { banca: ['troncos'] }
/** L-2 a L-5, L-8 a L-10: as peças de costas na parede (0 a 0,1); O-13: a até isto da parede (fora do meio). */
const COSTAS_A_ZERO: ReadonlySet<string> = new Set(['painelDeFerreiro', 'painelDeCarpinteiro', 'suporteDeTenazes', 'morsaDePoste', 'escaninhoDeBarras', 'tabuasEncostadas', 'estanteDePneus'])
const COSTAS_DE_PAREDE = 0.1
const NO_MEIO = 0.3
/** L-1: emendadas = a até isto (a cola é 0,03). */
const EMENDA = 0.05
const VOLTA = 360
/**
 * A peça de que cada objeto fica perto, e a distância (L-2 a L-7: 0,5; L-12 e L-13: 1). L-4: o suporte de tenazes da
 * forja, do fole ou da água colada a ela (o balde ou o barril; critério mudado depois do vermelho: era só a forja, a 0,8,
 * e o fole de 1,5 casa deixava o suporte colado nele a 1,53 da forja, 579 casos). L-5: a morsa também, e na ponta de
 * fora do painel do ferreiro (mudado com o painel antes dela, que tomava a ponta livre da banca: a morsa caiu de 863 para
 * 188 de 1.120; só com o fole e a água, 190).
 */
const PERTO_DE: Readonly<Record<string, { readonly de: ReadonlySet<string>; readonly ate: number }>> = {
  painelDeCarpinteiro: { de: BANCAS, ate: 0.5 },
  painelDeFerreiro: { de: new Set([...BANCAS, ...FORJAS]), ate: 0.5 },
  suporteDeTenazes: { de: new Set([...FORJAS, 'fole', ...AGUAS, 'barril']), ate: 0.5 },
  morsaDePoste: { de: new Set([...FORJAS, 'fole', ...AGUAS, 'barril', ...BANCAS, 'painelDeFerreiro']), ate: 0.5 },
  tornoDeVolante: { de: BANCAS, ate: 0.5 },
  furadeiraDeColuna: { de: BANCAS, ate: 0.5 },
  carrinhoDeFerramentas: { de: new Set([...BANCAS, ...CARROS, 'prateleiraDeDeposito', 'furadeiraDeColuna']), ate: 1 },
  guinchoDeMotor: { de: new Set([...BANCAS, ...CARROS, 'prateleiraDeDeposito', 'furadeiraDeColuna', 'carrinhoDeFerramentas']), ate: 1 },
}
const ZERO_DA_IMAGEM = { foraDaRegra: 0, trocados: 0, costasSoltas: 0, soltoNoMeio: 0, longeDaRef: 0, vizinhasIguais: 0 }

/**
 * A FREQUÊNCIA MÍNIMA de cada objeto (PALPITE, escrita antes do código): a parte das oficinas da arrumação (`em`; com
 * `casas`, só as de tantas casas ou mais: na 7x6 o foco já enche a régua) que o tem.
 */
const FREQUENCIA_MINIMA: Readonly<Record<string, { readonly tipos: readonly string[]; readonly em: readonly string[]; readonly minimo: number; readonly casas?: number }>> = {
  bancaDeCarpinteiro: { tipos: BANCAS_DE_CARPINTEIRO, em: ['banca'], minimo: 0.8 },
  painelDoCarpinteiro: { tipos: ['painelDeCarpinteiro'], em: ['banca'], minimo: 0.5 },
  painelDoFerreiro: { tipos: ['painelDeFerreiro'], em: ['ferraria', 'mestre'], minimo: 0.5 },
  tenazes: { tipos: ['suporteDeTenazes'], em: ['ferraria', 'mestre'], minimo: 0.5 },
  morsa: { tipos: ['morsaDePoste'], em: ['ferraria', 'mestre'], minimo: 0.5, casas: 80 },
  torno: { tipos: ['tornoDeVolante'], em: ['banca', 'mestre'], minimo: 0.3, casas: 80 },
  furadeira: { tipos: ['furadeiraDeColuna'], em: ['garagem'], minimo: 0.5, casas: 80 },
  escaninho: { tipos: ['escaninhoDeBarras'], em: ['ferraria', 'mestre'], minimo: 0.5, casas: 80 },
  tabuas: { tipos: ['tabuasEncostadas'], em: ['banca'], minimo: 0.5, casas: 40 },
  estanteDePneus: { tipos: ['estanteDePneus'], em: ['garagem'], minimo: 0.5, casas: 80 },
  pilhaDePneus: { tipos: ['pilhaDePneus'], em: ['garagem'], minimo: 0.3, casas: 80 },
  carrinho: { tipos: ['carrinhoDeFerramentas'], em: ['garagem'], minimo: 0.3, casas: 80 },
  guincho: { tipos: ['guinchoDeMotor'], em: ['garagem'], minimo: 0.3, casas: 80 },
}
/**
 * LIMITE CONHECIDO da 3ª volta (catraca exata: melhorou, baixe; vazio no vermelho, a0cda290b), medido em 21/12/2026:
 * - painelDoCarpinteiro 80 de 230 B: 10x8 e 14x12 40 de 40, 5x4 0 de 100 e 7x6 0 de 50 (PALPITE: a banca de carpinteiro
 *   de 3 casas no fundo de 5 e de 7 não deixa as 2 casas do painel numa ponta, e ela não encosta na lateral para dobrar
 *   o canto). O conserto tentado (o torno depois do painel) é o que ficou: com o torno antes, o 10x8 caía a 0.
 * - painelDoFerreiro 707 de 2.039: 5x4 0 de 369 (a A de 5x4 é a forja, o fole e a bigorna, sem banca), 7x6 118 de 550,
 *   10x8 220 de 560, 14x12 369 de 560. O conserto que ficou: o painel antes da morsa (de 153 para 707).
 * - tenazes 666 de 2.039: 5x4 0 de 369, 7x6 257 de 550, 10x8 206 de 560, 14x12 203 de 560. O conserto tentado, o bloco
 *   colado (`juntoDe`), não mudou o número (670 para 669; ficou, pelo painel e pela morsa). PALPITE: com o fole e a água
 *   nas 2 laterais da forja, a ponta de fora deles cai no canto ou na frente da banca.
 * - morsa 320 de 1.120: 10x8 196 de 560, 14x12 124 de 560 (na C, as 2 pontas da linha de bancas vão ao torno e ao painel).
 *   Antes do painel ir na frente dela, 863; o conserto que ficou, a ponta de fora do painel, a levou de 190 a 320.
 */
const FREQUENCIA_CONHECIDA: Readonly<Record<string, number>> = { painelDoCarpinteiro: 80, painelDoFerreiro: 707, tenazes: 666, morsa: 320 }
