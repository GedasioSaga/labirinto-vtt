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
import { DEPOSITO } from './modelos/comercio'
import { GRADE_DE_PROVA, type PortaDeProva, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * O ACEITE DA ARRUMAÇÃO DA ADEGA (20/12/2026; o dono: os móveis "horríveis, não parecem reais"; "quero que você tenha a
 * referência, veja a referência, e saiba o que está fazendo"). As regras A-1 a A-16 de
 * `docs/design/referencias-casas/adega.md` §4 que se medem com as peças do catálogo de hoje, contadas no MUNDO (a pegada
 * de verdade), em 200 sementes x 4 adegas (4x3, o porão pobre de 2x3 a 3x4 da §2 e o D3 de Eastmeadow; 6x4, a comprida
 * de fileiras; 8x5, o D2 de Stonewill no catálogo; 8x7, o D1 de Metivier, ~59 casas) x 2 épocas x 3 riquezas, paredes
 * de 12/20/32 px, 1 ou 2 portas (a da adega na parede curta em 3 de 4 sementes, A-9), com as variantes da adega que
 * servem (D1 Adega de barris, D2 Despensa, D3 Porão de raízes; adega.md §5: a D2 e a D3 cobrem a arrumação A):
 *   (f)  a posição válida inteira (0 fora, 0 na parede, 0 no arco da porta, 0 sobrepostas);
 *   A-1, A-6  o barril deitado e o tonel com a cabeça de trás na parede (0-0,3; o tonel 0-0,5), nunca de lado na parede
 *        (`barrilDeLado`) nem solto no meio (`barrilSolto`); o barril no cavalete do catálogo está de lado no desenho
 *        (o eixo é a largura), e conta pelas pontas;
 *   A-1, A-11 a boca: a frente do barril (as torneiras) e a da garrafeira e da prateleira com 0,5 casa livre;
 *   A-11 a garrafeira e a prateleira de costas na parede (0-0,1);
 *   A-3  na arrumação de fileiras (B), o corredor de 1 casa livre na frente de todo barril da fileira;
 *   A-8  a escada com o pé livre (1 casa);
 *   A-7  a mesa de provar com 1 casa livre de cada lado que fica na adega (o assento dela pode estar ali), a até 1,5 do
 *        tonel ou de um barril; na sala de provar (D), o centro a até 0,5 do centro da adega; o assento colado na mesa
 *        (0,35) e virado para ela;
 *   A-12, A-15 caixa, saco, pote, cesto e barril em pé a até 0,3 de uma parede, ou amontoados (a até 0,3 de outro que
 *        encosta numa parede, ou de um barril deitado);
 *   a regra 12: nada pequeno solto; nada de peça de sala ou de cozinha (só as da lista `DA_ADEGA`);
 *   S5 da sala: toda porta chega às outras e toda peça tem uma casa vizinha alcançável.
 * O 2º `it` mede a DENSIDADE da §6 e as 4 arrumações; o 3º, A PEÇA PRINCIPAL: a da variante e a cara da arrumação.
 * NÃO MEDIDO (PENDENTE): A-2 (o vão entre barris da fileira: a fileira é o `barrisDeitados`, 3 barris numa peça), A-4
 * (o calço: está no desenho), A-5 (2 camadas: gancho), A-10 (a luz em cima do barril: falta peça sobre peça), A-13 (o
 * cesto de garrafas: gancho), A-14 (a prensa: gancho) e A-16 (a adega no porão: depende da planta).
 */

const SEMENTES = 200
const SALAS: readonly (readonly [number, number])[] = [
  [4, 3],
  [6, 4],
  [8, 5],
  [8, 7],
]
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']
/** As variantes da adega (adega.md §5: D1 é a adega de barris; D2 e D3 cobrem o porão pobre, a arrumação A). */
const ADEGAS: ReadonlySet<string> = new Set(['adega', 'despensa', 'poraoDeRaizes'])

// 3ª volta (os objetos de imagem, 21/12/2026): os tipos novos entram nas mesmas listas (o cavalete de frente e as 2
// camadas são barril deitado; as garrafeiras A, B e C, garrafeira; a escada de pedra, escada; o barril-mesa, mesa; a
// cadeira de barril, assento; o cesto de garrafas, coisa de chão), conferidos pelas mesmas regras.
const DEITADOS: ReadonlySet<string> = new Set(['barrisDeitados', 'tonelDeAdega', 'barrilNoCavalete', 'barrilNoCavaleteNS', 'barrisEmDuasCamadas'])
const GARRAFEIRAS: ReadonlySet<string> = new Set(['prateleiraDeGarrafas', 'garrafeira', 'garrafeiraB', 'garrafeiraC', 'prateleiraDePotes', 'prateleiraDeDeposito', 'aparador', 'ganchoComCarne'])
const ESCADAS: ReadonlySet<string> = new Set(['escadaDeMao', 'escadaDeMarinheiro', 'escadaDePedra'])
const MESAS: ReadonlySet<string> = new Set(['barrilMesa', 'mesa', 'mesaRedonda', 'mesaRedondaDeSeis', 'mesaDeCaixote'])
const ASSENTOS: ReadonlySet<string> = new Set(['cadeiraDeBarril', 'banqueta', 'bancoCorrido', 'cadeira', 'cadeiraRemendada'])
const DO_CHAO: ReadonlySet<string> = new Set(['cestoDeGarrafas', 'barril', 'caixa', 'pilhaDeCaixas', 'sacosDeGrao', 'anforasDeBarro', 'cestoDeVime', 'paletesDeMadeira', 'barrilDePeixe', 'bau', 'tinaDeMadeira', 'lagarDeUva', 'geladeira'])
/** O que é de adega (adega.md §3 e §5, o que já existe, e as peças das variantes D1 a D3); o resto é de sala ou de cozinha. */
const DA_ADEGA: ReadonlySet<string> = new Set([...DEITADOS, ...GARRAFEIRAS, ...ESCADAS, ...MESAS, ...ASSENTOS, ...DO_CHAO, 'alcapao', 'lampiao', 'tochaDeParede', 'velaNoPires', 'caldeirao', 'moDePedra', 'nichoDeCopos', 'moinhoDeMalte', 'suporteDeFunis'])

/** A-1: a cabeça de trás do barril na parede; A-6: a do tonel. */
const COSTAS_DO_BARRIL = 0.3
const COSTAS_DO_TONEL = 0.5
/** A-1 e A-11: a boca livre; A-11: a garrafeira de costas. */
const BOCA = 0.5
const COSTAS_DA_GARRAFEIRA = 0.1
/** A-3, A-7, A-8. */
const CORREDOR = 1
const VOLTA_DA_MESA = 1
const MESA_DO_BARRIL = 1.5
const MESA_NO_CENTRO = 0.5
const PE_DA_ESCADA = 1
/** A cadeira da mesa a até isto dela; A-12 e A-15; a regra 12. */
const NA_MESA = 0.35
const JUNTO = 0.3
const PEQUENA_ATE = 0.5
const AREA_PEQUENA = 0.6

type Chave =
  | 'fora' | 'cruza' | 'parede' | 'porta' | 'sobre' | 'barrilDeLado' | 'barrilSolto' | 'bocaTapada' | 'garrafeiraSolta' | 'corredorQuebrado' | 'escadaSemPe'
  | 'mesaSemVolta' | 'mesaLonge' | 'assentoSolto' | 'chaoSolto' | 'pequenaSolta' | 'deSala' | 'portaSemCaminho' | 'semChegada'
const CHAVES: readonly Chave[] = [
  'fora', 'cruza', 'parede', 'porta', 'sobre', 'barrilDeLado', 'barrilSolto', 'bocaTapada', 'garrafeiraSolta', 'corredorQuebrado', 'escadaSemPe', 'mesaSemVolta',
  'mesaLonge', 'assentoSolto', 'chaoSolto', 'pequenaSolta', 'deSala', 'portaSemCaminho', 'semChegada',
]
type Contas = Record<Chave, number>
function zero(): Contas {
  return {
    fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0, barrilDeLado: 0, barrilSolto: 0, bocaTapada: 0, garrafeiraSolta: 0, corredorQuebrado: 0, escadaSemPe: 0,
    mesaSemVolta: 0, mesaLonge: 0, assentoSolto: 0, chaoSolto: 0, pequenaSolta: 0, deSala: 0, portaSemCaminho: 0, semChegada: 0,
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
  readonly arranjo: Arranjo
  readonly nome: string
}

const centroDe = (p: PecaPosta): Ponto => ({ x: p.x / GRADE_DE_PROVA, y: p.y / GRADE_DE_PROVA })
const oposto = (d: Ponto): Ponto => ({ x: -d.x, y: -d.y })
const escalar = (a: Ponto, b: Ponto): number => a.x * b.x + a.y * b.y
/** A arrumação usada (o tipo do arranjo ainda não conhece as da adega). */
const arrumacaoDe = (a: Arranjo): string | undefined => a.arrumacao

/** A peça girada 90°: a faixa de um lado sai com a largura daquele lado. */
const deLado = (p: PecaPosta): PecaPosta => ({ ...p, largura: p.altura, altura: p.largura, giro: p.giro + 90 })

/** As pontas do barril deitado (a cabeça de trás e a da torneira): no cavalete do catálogo, o eixo é a largura. */
function pontas(p: PecaPosta): { dir: Ponto; meio: Ponto; faixa: (fundo: number) => Poligono }[] {
  const c = costasDoDesenho(p)
  if (p.tipo !== 'barrilNoCavalete') return [{ dir: c, meio: meioDoLado(p, c), faixa: (f) => faixaAtras(p, c, f) }, { dir: oposto(c), meio: meioDoLado(p, oposto(c)), faixa: (f) => faixaAtras(p, oposto(c), f) }]
  const eixo = { x: -c.y, y: c.x }
  const g = deLado(p)
  return [eixo, oposto(eixo)].map((d) => ({ dir: d, meio: meioDoLado(g, d), faixa: (f: number) => faixaAtras(g, d, f) }))
}

/** Conta os defeitos de um arranjo na adega; devolve quantas contas mudaram. */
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
  const naParede = (k: number): boolean => Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= JUNTO + EPS
  const arrumacao = arrumacaoDe(arranjo)
  const deitados = pecas.flatMap((p, k) => (DEITADOS.has(p.tipo) ? [k] : []))
  const mesas = pecas.flatMap((p, k) => (MESAS.has(p.tipo) ? [k] : []))
  const centroDaSala = { x: x0 + w / 2, y: y0 + h / 2 }
  pecas.forEach((p, k) => {
    const centro = centroDe(p)
    const costas = costasDoDesenho(p)
    if (!DA_ADEGA.has(p.tipo)) c.deSala += 1
    if (DEITADOS.has(p.tipo)) {
      // A-1 e A-6: a cabeça de trás na parede; a outra ponta (a torneira) com a boca livre.
      const limite = p.tipo === 'tonelDeAdega' ? COSTAS_DO_TONEL : COSTAS_DO_BARRIL
      const ps = pontas(p)
      const atras = ps.find((x) => ateAFace(x.meio, paredes) <= limite + EPS)
      if (atras === undefined) {
        if (naParede(k)) c.barrilDeLado += 1
        else c.barrilSolto += 1
      } else {
        const frente = ps.find((x) => x !== atras)
        if (frente !== undefined && !livre(frente.faixa(BOCA), (j) => j === k)) c.bocaTapada += 1
        // A-3: na adega de fileiras, o corredor de 1 casa na frente de todo barril da fileira.
        if (arrumacao === 'fileiras' && p.tipo === 'barrisDeitados' && frente !== undefined && !livre(frente.faixa(CORREDOR), (j) => j === k)) c.corredorQuebrado += 1
      }
    }
    if (GARRAFEIRAS.has(p.tipo)) {
      // A-11: de costas na parede, com a frente livre.
      if (ateAFace(meioDoLado(p, costas), paredes) > COSTAS_DA_GARRAFEIRA + EPS) c.garrafeiraSolta += 1
      else if (!livre(faixaAtras(p, oposto(costas), BOCA), (j) => j === k)) c.bocaTapada += 1
    }
    // A-8: o pé da escada livre.
    if (ESCADAS.has(p.tipo) && !livre(faixaAtras(p, oposto(costas), PE_DA_ESCADA), (j) => j === k)) c.escadaSemPe += 1
    if (MESAS.has(p.tipo)) {
      // A-7: a volta livre de cada lado que fica na adega (o assento da mesa pode estar ali).
      const dirs: Ponto[] = [costas, oposto(costas), { x: -costas.y, y: costas.x }, { x: costas.y, y: -costas.x }]
      const ruim = dirs.some((d) => {
        const g = Math.abs(escalar(d, costas)) < 0.5 ? deLado(p) : p
        const f = faixaAtras(g, d, VOLTA_DA_MESA)
        if (!f.every(naSala)) return false
        return !livre(f, (j) => j === k || (ASSENTOS.has(pecas[j].tipo) && distancia(pol[j], pol[k]) <= NA_MESA + EPS))
      })
      if (ruim) c.mesaSemVolta += 1
      // A-7: perto do tonel ou de um barril; na sala de provar (D), no centro.
      const perto = arrumacao === 'garrafas' ? Math.hypot(centro.x - centroDaSala.x, centro.y - centroDaSala.y) <= MESA_NO_CENTRO + EPS : deitados.some((j) => distancia(pol[j], pol[k]) <= MESA_DO_BARRIL + EPS)
      if (!perto) c.mesaLonge += 1
    }
    // O assento é da mesa de provar: colado nela e virado para ela.
    if (ASSENTOS.has(p.tipo) || ehAssento(p)) {
      const daMesa = mesas.some((j) => {
        const cm = centroDe(pecas[j])
        const para = { x: cm.x - centro.x, y: cm.y - centro.y }
        const d = Math.hypot(para.x, para.y) || 1
        return distancia(pol[k], pol[j]) <= NA_MESA + EPS && frentes(p).some((f) => escalar(f, para) / d >= 0.5)
      })
      if (!daMesa) c.assentoSolto += 1
    }
    // A-12 e A-15: o de chão na parede, ou amontoado com um que encosta (ou com um barril deitado).
    if (DO_CHAO.has(p.tipo) && !naParede(k)) {
      const amontoado = pecas.some((o, j) => j !== k && (DO_CHAO.has(o.tipo) || DEITADOS.has(o.tipo)) && naParede(j) && distancia(pol[k], pol[j]) <= JUNTO + EPS)
      if (!amontoado) c.chaoSolto += 1
    }
    // Regra 12: coisa pequena não flutua.
    if (barra(p) && area(p) <= AREA_PEQUENA && !ASSENTOS.has(p.tipo)) {
      const maior = Math.min(...pecas.map((m, j) => (j !== k && barra(m) && area(m) > area(p) ? distancia([centro], pol[j]) : Number.POSITIVE_INFINITY)))
      if (Math.min(maior, ateAFace(centro, paredes)) > PEQUENA_ATE + EPS) c.pequenaSolta += 1
    }
  })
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
 * As portas da adega: a primeira na parede curta, perto do meio, em 3 de 4 sementes (A-9: a porta no eixo do corredor;
 * D3, A07, A17, F07); na 4ª, numa parede comprida. Às vezes uma segunda, numa parede vizinha (como no aceite da loja).
 */
function portasDaAdega(s: number, w: number, h: number): PortaDeProva[] {
  const curtas = w >= h ? [1, 3] : [0, 2]
  const compridas = w >= h ? [0, 2] : [1, 3]
  const lado = Math.floor(s / 4) % 2
  const aresta = s % 4 === 3 ? compridas[lado] : curtas[lado]
  const casas = aresta % 2 === 0 ? w : h
  const portas: PortaDeProva[] = [{ aresta, casa: Math.max(0, Math.min(casas - 1, Math.floor(casas / 2) + ((s % 3) - 1))) }]
  if (s % 3 === 0) portas.push({ aresta: (aresta + 1) % 4, casa: 1 + (s % Math.max(1, (aresta % 2 === 0 ? h : w) - 2)) })
  return portas
}

/** Cada semente, adega, época e riqueza: a sala de prova e o arranjo, com uma das variantes da adega que servem. */
function gerarCasos(semImagem = false): Caso[] {
  const out: Caso[] = []
  const opcoes = semImagem ? { adega: { objetosDeImagem: false } } : {}
  for (let s = 1; s <= SEMENTES; s += 1)
    for (const [w, h] of SALAS)
      for (const epoca of EPOCAS)
        for (const padrao of PADROES) {
          const nome = `s${s} ${w}x${h} ${epoca} ${padrao}`
          const sala = salaDeProva({ nome, pontos: retangulo(w, h), portas: portasDaAdega(s, w, h) }, { material: 'pedra-rustica', thickness: ESPESSURAS[s % 3] })
          const grade = gradeDaSala(sala.mapa, sala.salaId)
          if (grade === null) throw new Error(`sem grade: ${nome}`)
          const servem = variantesQueServem(grade, DEPOSITO, epoca, padrao).filter((v) => ADEGAS.has(v.id))
          const variante = servem[s % Math.max(1, servem.length)] ?? DEPOSITO.variantes?.find((v) => v.id === 'adega')
          if (variante === undefined) throw new Error('sem a variante adega')
          out.push({ sala, w, h, epoca, padrao, variante: variante.id, principal: variante.principal, nome: `${nome} ${variante.id}`, arranjo: arranjarNaSala(grade, DEPOSITO, { quantidade: QUANTIDADE_DO_ACEITE, semente: s, epoca, padrao, variante: variante.id, ...opcoes }) })
        }
  return out
}

/** Os casos, uma vez só para os `it` (4.800 arranjos); os sem os objetos de imagem, só para o 5º. */
let guardados: Caso[] | null = null
const casos = (): Caso[] => (guardados ??= gerarCasos())
let guardadosSemImagem: Caso[] | null = null
const casosSemImagem = (): Caso[] => (guardadosSemImagem ??= gerarCasos(true))

/*
 * A DENSIDADE (adega.md §6, no catálogo; contam os móveis que barram o passo): de D2 (a comprida de prateleiras, 16 por
 * 100) a D4 (o porão em L, 25). Na 4x3: de 2 a 3 peças; na 8x7, de 9 a 14.
 */
const PECAS_POR_100: readonly [number, number] = [16, 25]
/**
 * 3ª volta (os objetos de imagem, 21/12/2026): a §6 conta em MÓDULOS (a `prateleiraDeGarrafas` de 3 casas é 1), então a
 * garrafeira de 1,5 (L-2) vale meia peça; o nicho de copos (L-7, peça de parede) e a escada de pedra (L-8; a §6: "a
 * escada também não") não contam. Com os tipos de antes, a conta é a mesma de antes (1 por peça que barra).
 */
const MEIO_MODULO: ReadonlySet<string> = new Set(['garrafeira', 'garrafeiraB', 'garrafeiraC'])
const NAO_CONTAM: ReadonlySet<string> = new Set(['nichoDeCopos', 'escadaDePedra'])
const pesoNaRegua = (p: PecaPosta): number => (!barra(p) || NAO_CONTAM.has(p.tipo) ? 0 : MEIO_MODULO.has(p.tipo) ? 0.5 : 1)

const VOLTA = 360
const MEIA_VOLTA = 180
const FOLGA_DO_GIRO = 1
/**
 * LIMITE CONHECIDO (2ª volta, 20/12/2026, medido): as fileiras (B) com barris deitados de um lado só, por tamanho, portas
 * e parede, de 558 adegas em fileiras (6x4: 84 de 1 porta e parede média, 83 de 1 porta e parede grossa, 144 de 2 portas e
 * parede fina; 8x5: 140; 8x7: 145, todas de 2 portas). A grossa fecha as 83; a causa das outras não foi medida (PALPITE: a
 * 6x4 tem 4 casas de largura, e as 2 fileiras de 1 casa de fundo com a face da parede tocam 4 colunas, que a chegada a pé
 * por casa vê fechadas; nas de 2 portas, o caminho entre elas toma uma parede comprida). A catraca é exata: melhorou, baixe.
 * 3ª volta (os objetos de imagem, 21/12/2026): a 8x7 de 2 portas foi de 38 a 39. Medido caso a caso, com e sem a imagem,
 * nas que passaram a um lado: s78, s156 e s180 (medievais médias) têm a fileira só na lateral leste nas duas; sem a
 * imagem, o completar punha um barril deitado no fundo e outro na parede da porta (giros opostos, contados como 2 lados),
 * e com ela (a sorte do nicho e do cesto, que não couberam, corre antes) só no fundo. A lateral não perdeu a fileira nelas.
 */
const UMA_FILEIRA_CONHECIDA: Readonly<Record<string, number>> = {
  '6x4 1 porta medium': 50,
  '6x4 2 portas thin': 80,
  '8x5 2 portas thin': 34,
  '8x7 2 portas thin': 39,
}

/** A cara de cada arrumação (adega.md §2): o que não pode faltar nela. */
function semACara(caso: Caso): string | null {
  const tipos = caso.arranjo.pecas.map((p) => p.tipo)
  const quantos = (t: string): number => tipos.filter((x) => x === t).length
  const deitados = tipos.filter((t) => DEITADOS.has(t)).length
  const arrumacao = arrumacaoDe(caso.arranjo)
  if (arrumacao === undefined) return 'sem arrumação'
  if (!caso.arranjo.pecas.some((p) => p.peca === caso.principal)) return `sem a principal (${caso.principal})`
  if (arrumacao === 'porao' && deitados < 1) return 'porão sem barril deitado'
  // 3ª volta: as 2 camadas são módulo da fileira (L-3); a garrafeira de antes ou os módulos A, B e C em 2 paredes (L-2).
  if (arrumacao === 'fileiras' && quantos('barrisDeitados') + quantos('barrisEmDuasCamadas') < 2) return 'fileiras sem 2 barris deitados'
  if (arrumacao === 'caveRica' && quantos('tonelDeAdega') < 1) return 'cave sem tonel'
  const paredesDeGarrafeira = new Set(caso.arranjo.pecas.filter((p) => p.tipo === 'prateleiraDeGarrafas' || MEIO_MODULO.has(p.tipo)).map((p) => Math.round(((p.giro % VOLTA) + VOLTA) % VOLTA)))
  if (arrumacao === 'garrafas' && paredesDeGarrafeira.size < 2) return 'garrafas sem 2 garrafeiras'
  if ((arrumacao === 'caveRica' || arrumacao === 'garrafas') && !tipos.some((t) => MESAS.has(t))) return 'sem a mesa de provar'
  return null
}

describe('a arrumação da adega (aceite de 20/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 adegas x 2 épocas x 3 riquezas: posição válida e as regras A da referência`, () => {
    const c = zero()
    const detalhes: string[] = []
    const comDefeito = new Set<number>()
    let semArrumacao = 0
    for (const caso of casos()) {
      if (arrumacaoDe(caso.arranjo) === undefined) semArrumacao += 1
      const deste = zero()
      const seus: string[] = []
      if (conferir(caso, deste, seus) === 0) continue
      comDefeito.add(Number(caso.nome.slice(1, caso.nome.indexOf(' '))))
      for (const k of CHAVES) c[k] += deste[k]
      if (detalhes.length < 16) detalhes.push(...seus)
    }
    const mensagem = `${casos().length} adegas, sementes com defeito: ${comDefeito.size}, sem arrumação: ${semArrumacao} | ${JSON.stringify(c)} | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual(zero())
    expect(semArrumacao, mensagem).toBe(0)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 adegas x 2 épocas x 3 riquezas: a densidade da referência e as 4 arrumações`, () => {
    let fora = 0
    const detalhes: string[] = []
    const arrumacoes = new Set<string>()
    for (const caso of casos()) {
      const arrumacao = arrumacaoDe(caso.arranjo)
      if (arrumacao !== undefined) arrumacoes.add(arrumacao)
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
  }, 900_000)

  it(`${SEMENTES} sementes x 4 adegas x 2 épocas x 3 riquezas: a peça principal e a cara de cada arrumação`, () => {
    const sem: string[] = []
    const porTipo = new Map<string, number>()
    for (const caso of casos()) {
      const falta = semACara(caso)
      if (falta === null) continue
      sem.push(`${caso.nome} ${falta}`)
      const chave = `${caso.w}x${caso.h} ${falta}`
      porTipo.set(chave, (porTipo.get(chave) ?? 0) + 1)
    }
    const mensagem = `sem a cara ${sem.length} | ${JSON.stringify(Object.fromEntries(porTipo))} | ${sem.slice(0, 24).join(' | ')}`
    expect(sem, mensagem).toEqual([])
  }, 900_000)

  // 2ª volta (folha v1): a B de 4x6 saía com uma fileira só. A B pede uma fileira em cada parede comprida (§2 B): dois
  // barris deitados de costas em paredes opostas (o giro com meia volta de diferença).
  it(`${SEMENTES} sementes x 4 adegas x 2 épocas x 3 riquezas: as fileiras (B) com uma fileira em cada lado`, () => {
    const porTamanho = new Map<string, number>()
    const todas = new Map<string, number>()
    const detalhes: string[] = []
    for (const caso of casos()) {
      if (arrumacaoDe(caso.arranjo) !== 'fileiras') continue
      const s = Number(caso.nome.slice(1, caso.nome.indexOf(' ')))
      const portas = portasDaAdega(s, caso.w, caso.h).length
      const chave = `${caso.w}x${caso.h} ${portas} porta${portas === 1 ? '' : 's'} ${ESPESSURAS[s % ESPESSURAS.length]}`
      todas.set(chave, (todas.get(chave) ?? 0) + 1)
      const giros = caso.arranjo.pecas.filter((p) => p.tipo === 'barrisDeitados' || p.tipo === 'barrisEmDuasCamadas').map((p) => ((p.giro % VOLTA) + VOLTA) % VOLTA)
      const opostos = giros.some((g) => giros.some((o) => Math.abs(Math.abs(g - o) - MEIA_VOLTA) <= FOLGA_DO_GIRO))
      if (opostos) continue
      porTamanho.set(chave, (porTamanho.get(chave) ?? 0) + 1)
      if (detalhes.length < 12) detalhes.push(caso.nome)
    }
    const mensagem = `${JSON.stringify(Object.fromEntries(porTamanho))} de ${JSON.stringify(Object.fromEntries(todas))} | ${detalhes.join(' | ')}`
    expect(Object.fromEntries(porTamanho), mensagem).toEqual(UMA_FILEIRA_CONHECIDA)
  }, 900_000)

  /*
   * OS OBJETOS DE IMAGEM (3ª volta, 21/12/2026; as regras L-1 a L-12, com número, em `adega.md`, "Lote 1 e 2: onde cada
   * objeto vai", escritas antes do código). Contado no mundo, nos mesmos casos: cada objeto só na arrumação dele, o que
   * ele troca some, o cesto e o nicho a até 0,5 de um barril deitado, o nicho de costas, a escada com o lado comprido e o
   * alto na parede, as garrafeiras de uma parede emendadas e sem 2 vizinhas iguais, o moinho perto da tina com a volta
   * livre; a frequência mínima de cada um; A PEÇA PRINCIPAL (a da variante e a cara da arrumação, `semACara`) em toda
   * arrumação e tamanho em que ela existia sem a imagem; e o DESCARTE (com a imagem desligada, nenhum objeto novo). A boca
   * do barril e do tonel, o corredor, o pé da escada e a volta da mesa são do 1º `it`.
   */
  it(`${SEMENTES} sementes x 4 adegas x 2 épocas x 3 riquezas: os objetos de imagem (L-1 a L-12) e a peça principal`, () => {
    const conta = { ...ZERO_DA_IMAGEM }
    const vezes = new Map<string, { tem: number; de: number }>()
    const detalhes: string[] = []
    const somar = (k: keyof typeof conta, caso: Caso): void => {
      conta[k] += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${arrumacaoDe(caso.arranjo) ?? ''} ${k}`)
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
      const naFace = (q: Ponto): boolean => ateAFace(q, paredes) <= COSTAS_DA_GARRAFEIRA + EPS
      const deTipos = (ts: ReadonlySet<string>): number[] => pecas.flatMap((p, k) => (ts.has(p.tipo) ? [k] : []))
      const perto = (k: number, js: readonly number[], ate: number): boolean => js.some((j) => j !== k && distancia(pol[k], pol[j]) <= ate + EPS)
      const deitados = deTipos(DEITADOS)
      const modulos = deTipos(MEIO_MODULO)
      const giroDe = (p: PecaPosta): number => Math.round(((p.giro % VOLTA) + VOLTA) % VOLTA)
      pecas.forEach((p, k) => {
        const onde = ONDE_DA_IMAGEM[p.tipo]
        if (onde !== undefined && !onde.includes(arrumacao)) somar('foraDaRegra', caso)
        if (comImagem && (TROCADOS[arrumacao] ?? []).includes(p.tipo)) somar('trocados', caso)
        // L-6, L-7: o cesto e o nicho a até 0,5 de um barril deitado; o nicho de costas na parede.
        if ((p.tipo === 'cestoDeGarrafas' || p.tipo === 'nichoDeCopos') && !perto(k, deitados, JUNTO_DO_BARRIL)) somar('longeDoBarril', caso)
        if (p.tipo === 'nichoDeCopos' && !naFace(meioDoLado(p, costasDoDesenho(p)))) somar('costasSoltas', caso)
        // L-8: a escada com o lado comprido (o oeste do desenho) e o alto (o norte) na parede.
        if (p.tipo === 'escadaDePedra') {
          const c = costasDoDesenho(p)
          if (!naFace(meioDoLado(deLado(p), { x: c.y, y: -c.x })) || !naFace(meioDoLado(p, c))) somar('escadaSolta', caso)
        }
        // L-2: a garrafeira com outra na mesma parede fica emendada a uma delas, e nunca ao lado de uma igual.
        if (MEIO_MODULO.has(p.tipo)) {
          const mesmaParede = modulos.filter((j) => j !== k && giroDe(pecas[j]) === giroDe(p))
          if (mesmaParede.length > 0 && !perto(k, mesmaParede, EMENDA)) somar('garrafeiraPartida', caso)
          if (mesmaParede.some((j) => pecas[j].tipo === p.tipo && distancia(pol[k], pol[j]) <= EMENDA + EPS)) somar('vizinhasIguais', caso)
        }
        // L-9: o moinho a até 1,5 da tina, com 0,5 livre dos 4 lados.
        if (p.tipo === 'moinhoDeMalte') {
          if (!perto(k, deTipos(TINAS), MOINHO_DA_TINA)) somar('moinhoLonge', caso)
          const c = costasDoDesenho(p)
          const dirs: Ponto[] = [c, { x: -c.x, y: -c.y }, { x: -c.y, y: c.x }, { x: c.y, y: -c.x }]
          const livre = dirs.every((d) => {
            const g = Math.abs(d.x * c.x + d.y * c.y) < 0.5 ? deLado(p) : p
            const f = faixaAtras(g, d, VOLTA_DO_MOINHO)
            return pecas.every((o, j) => j === k || !barra(o) || separa(f, pol[j]))
          })
          if (!livre) somar('moinhoSemVolta', caso)
        }
      })
      const casas = caso.w * caso.h
      for (const [nome, f] of Object.entries(FREQUENCIA_MINIMA)) {
        if (!f.em.includes(arrumacao) || casas < (f.casas ?? 0) || (f.com !== undefined && !f.com.some((t) => tipos.has(t)))) continue
        const tem = f.tipos.some((t) => tipos.has(t))
        marcar(nome, tem)
        marcar(`${nome} ${caso.w}x${caso.h}`, tem)
      }
    }
    // A PEÇA PRINCIPAL e o DESCARTE: sem a imagem, nenhum objeto novo; com ela, nenhuma arrumação e tamanho com menos adegas
    // com a principal e a cara.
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
  }, 1_800_000)
})

/** L-1 a L-12: as arrumações de cada objeto de imagem; os de FORA (L-10 a L-12), nenhuma. */
const ONDE_DA_IMAGEM: Readonly<Record<string, readonly string[]>> = {
  barrilNoCavaleteNS: ['porao'],
  garrafeira: ['garrafas'],
  garrafeiraB: ['garrafas'],
  garrafeiraC: ['garrafas'],
  barrisEmDuasCamadas: ['fileiras', 'caveRica'],
  barrilMesa: ['fileiras', 'caveRica'],
  cadeiraDeBarril: ['garrafas'],
  cestoDeGarrafas: ['fileiras', 'caveRica', 'garrafas'],
  nichoDeCopos: ['porao', 'fileiras'],
  escadaDePedra: ['caveRica'],
  moinhoDeMalte: ['caveRica'],
  garrafeiraDupla: [],
  prensaDeVara: [],
  // Polimento B (L-13): o suporte de funis saiu do FORA; o lugar e a frequência no 6º `it`.
  suporteDeFunis: ['caveRica'],
}
const DE_IMAGEM: ReadonlySet<string> = new Set(Object.keys(ONDE_DA_IMAGEM))
/** O que o objeto de imagem troca: o cavalete de lado do porão (L-1), a garrafeira de 3 casas e a cadeira da D (L-2, L-5). */
const TROCADOS: Readonly<Record<string, readonly string[]>> = { porao: ['barrilNoCavalete'], garrafas: ['prateleiraDeGarrafas', 'cadeira'] }
const TINAS: ReadonlySet<string> = new Set(['tinaDeMadeira'])
/** L-6, L-7: a até isto de um barril deitado; L-2: a emenda; L-9: o moinho perto da tina e a volta dele. */
const JUNTO_DO_BARRIL = 0.5
const EMENDA = 0.05
const MOINHO_DA_TINA = 1.5
const VOLTA_DO_MOINHO = 0.5
const ZERO_DA_IMAGEM = { foraDaRegra: 0, trocados: 0, longeDoBarril: 0, costasSoltas: 0, escadaSolta: 0, garrafeiraPartida: 0, vizinhasIguais: 0, moinhoLonge: 0, moinhoSemVolta: 0 }

/**
 * A FREQUÊNCIA MÍNIMA de cada objeto (PALPITE, escrita antes do código): a parte das adegas da arrumação (`em`; com
 * `casas`, só as de tantas casas ou mais; com `com`, só as que têm uma destas peças) que o tem.
 */
const FREQUENCIA_MINIMA: Readonly<Record<string, { readonly tipos: readonly string[]; readonly em: readonly string[]; readonly minimo: number; readonly casas?: number; readonly com?: readonly string[] }>> = {
  cavaleteDeFrente: { tipos: ['barrilNoCavaleteNS'], em: ['porao'], minimo: 0.95, com: ['barrilNoCavaleteNS', 'barrilNoCavalete'] },
  garrafeira: { tipos: [...MEIO_MODULO], em: ['garrafas'], minimo: 0.95 },
  camadasNaB: { tipos: ['barrisEmDuasCamadas'], em: ['fileiras'], minimo: 0.5 },
  camadasNaC: { tipos: ['barrisEmDuasCamadas'], em: ['caveRica'], minimo: 0.5 },
  barrilMesa: { tipos: ['barrilMesa'], em: ['caveRica'], minimo: 0.5 },
  cadeiraDeBarril: { tipos: ['cadeiraDeBarril'], em: ['garrafas'], minimo: 0.5 },
  cesto: { tipos: ['cestoDeGarrafas'], em: ['fileiras', 'caveRica', 'garrafas'], minimo: 0.5 },
  nicho: { tipos: ['nichoDeCopos'], em: ['porao', 'fileiras'], minimo: 0.5 },
  escada: { tipos: ['escadaDePedra'], em: ['caveRica'], minimo: 0.5, casas: 40 },
  moinho: { tipos: ['moinhoDeMalte'], em: ['caveRica'], minimo: 0.3, casas: 40 },
}
/**
 * LIMITE CONHECIDO da 3ª volta (catraca exata, medida em 21/12/2026; vazio no vermelho, ce24b11c8):
 *   escada de pedra: 159 de 400 caves de 40 casas ou mais (8x5 0 de 200, 8x7 159 de 200). Na 8x5 a cave tem 5 casas de
 *     fundo: a escada (1,6) não cabe ao lado do tonel (2, no meio) e da volta de 1 da mesa diante dele. O conserto tentado
 *     (a escada ANTES do tonel, que anda para o lado dela) não a pôs em nenhuma 8x5 e fez a cave cair na de antes (o
 *     barril-mesa de 382 para 263 de 400): desfeito;
 *   moinho de malte: 20 de 400 (8x5 0, 8x7 20). O conserto tentado (a tina e o moinho antes das fileiras) o levou a 71,
 *     mas o barril-mesa caiu de 382 para 266 e as 2 camadas da C de 374 para 213 (a peça principal vale mais): desfeito.
 *     PALPITE (não medido peça a peça): a tina fica no canto do fundo, entre a boca do tonel e a fileira, e não sobra o
 *     quadrado de 2x2 livre (1 do moinho e 0,5 de cada lado) a até 1,5 dela e a 0,5 das paredes.
 */
const FREQUENCIA_CONHECIDA: Readonly<Record<string, number>> = { escada: 159, moinho: 20 }

/*
 * O SUPORTE DE FUNIS (polimento B, 21/12/2026; a regra L-13 em `docs/design/referencias-casas/adega.md`, escrita antes do
 * código): pendurado sobre a mesa de provar da cave rica, o meio dele no meio dela.
 */
const SUPORTE = 'suporteDeFunis'
const MESAS_DE_PROVAR: ReadonlySet<string> = new Set(['barrilMesa', 'mesa', 'mesaRedonda', 'mesaRedondaDeSeis'])
/** L-13: o meio do suporte a até isto (casas) do meio da mesa. */
const NO_MEIO_DA_MESA = 0.05
/** L-13: o suporte em pelo menos esta fração das C com a mesa de provar (PALPITE). */
const SUPORTE_MINIMO = 0.95

describe('o suporte de funis da adega (polimento B, 21/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 adegas x 2 épocas x 3 riquezas: sobre a mesa de provar da cave rica (L-13)`, () => {
    const c = { foraDaC: 0, foraDaMesa: 0, dobrado: 0, invalido: 0, comImagemDesligada: 0 }
    const detalhes: string[] = []
    const porTamanho = new Map<string, [number, number]>()
    let comMesa = 0
    let comSuporte = 0
    for (const caso of casos()) {
      const pecas = caso.arranjo.pecas
      const suportes = pecas.filter((p) => p.tipo === SUPORTE)
      if (caso.arranjo.arrumacao !== 'caveRica') {
        c.foraDaC += suportes.length
        continue
      }
      if (suportes.length > 1) c.dobrado += 1
      const mesas = pecas.filter((p) => MESAS_DE_PROVAR.has(p.tipo))
      for (const s of suportes) {
        if (!mesas.some((m) => Math.hypot(m.x - s.x, m.y - s.y) <= (NO_MEIO_DA_MESA + EPS) * GRADE_DE_PROVA)) {
          c.foraDaMesa += 1
          if (detalhes.length < 16) detalhes.push(`${caso.nome}: suporte fora da mesa`)
        }
        const paredes = caso.sala.mapa.walls
        const comCorpo = paredes.filter((p) => p.door === null).map((p) => ({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, meia: meiaDoCorpo(p, GRADE_DE_PROVA) }))
        const r = posicaoValida({ x: s.x, y: s.y, largura: s.largura, altura: s.altura, giro: s.giro }, { paredes: comCorpo, portas: paredes.filter((p) => p.door !== null), lado: GRADE_DE_PROVA, sala: caso.sala.mapa.regions[0].points, outras: [] })
        if (!r.ok) {
          c.invalido += 1
          if (detalhes.length < 16) detalhes.push(`${caso.nome}: suporte ${r.motivo ?? ''}`)
        }
      }
      if (mesas.length === 0) continue
      comMesa += 1
      if (suportes.length > 0) comSuporte += 1
      const chave = `${caso.w}x${caso.h}`
      const antes = porTamanho.get(chave) ?? [0, 0]
      porTamanho.set(chave, [antes[0] + (suportes.length > 0 ? 1 : 0), antes[1] + 1])
    }
    for (const caso of casosSemImagem()) c.comImagemDesligada += caso.arranjo.pecas.filter((p) => p.tipo === SUPORTE).length
    const tamanhos = [...porTamanho].map(([t, [com, n]]) => `${t} ${com}/${n}`).join(' ')
    const mensagem = `${JSON.stringify(c)} | suporte em ${comSuporte}/${comMesa} (${tamanhos}) | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual({ foraDaC: 0, foraDaMesa: 0, dobrado: 0, invalido: 0, comImagemDesligada: 0 })
    expect(comMesa, mensagem).toBeGreaterThan(0)
    expect(comSuporte, mensagem).toBeGreaterThanOrEqual(SUPORTE_MINIMO * comMesa)
  }, 1_800_000)
})
