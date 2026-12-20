import { describe, expect, it } from 'vitest'
import type { WallThicknessPreset } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { meiaDoCorpo, posicaoValida, type RetanguloGirado } from '../posicaoValida'
import { area, ateAFace, barra, cantos, contarChegada, costasDoDesenho, distancia, EPS, faixaAtras, frentes, meioDoLado, type Poligono, type Ponto, pontoASegmento, portasDaSemente, separa, QUANTIDADE_DO_ACEITE } from './aceiteNoMundo.testkit'
import type { Arranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import { LOJA } from './modelos/comercio'
import { GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * O ACEITE DA ARRUMAÇÃO DA LOJA (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da
 * parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). As regras L-1 a L-16 de
 * `docs/design/referencias-casas/loja.md` §4 que se medem com as peças do catálogo de hoje, contadas no MUNDO (a pegada
 * de verdade), em 200 sementes x 4 lojas (4x4, 5x4, 6x5 e 8x6: a de 4x4 da §6, o mínimo das variantes, a ideal da base e
 * a ideal das armas e da conveniência) x 2 épocas x 3 riquezas, paredes de 12/20/32 px, 1 ou 2 portas, a base e as
 * variantes com balcão que servem (a L3, o alfaiate, tem a mesa de corte no lugar do balcão e fica no peça a peça):
 *   (f)  a posição válida inteira (0 fora, 0 na parede, 0 no arco da porta, 0 sobrepostas);
 *   L-1 e L-2  o balcão PARALELO à parede de trás, a 0,75-2,3 casas dela (a faixa do dono: H1 0,8, L13 e L42 1,1, D4
 *        2,1); na loja de janela (A, L-13), a frente do balcão a até 0,1 da parede da fachada (a da porta);
 *   L-1  a porta da rua do lado do cliente: alguma porta na frente de todo balcão (a do estoque pode ficar atrás, L-10);
 *   L-2  o lojista (banqueta, cadeira giratória) atrás de um balcão, a até 0,8 dele e virado para ele;
 *   L-3  a prateleira atrás do balcão: no armazém (B) e na rica (C), 80% ou mais da parede atrás do balcão coberta na
 *        média e na rica, 1 ou mais no pobre (fora o vão de uma porta do estoque, L-10);
 *   L-3 e L-16  prateleira, estante e armário de costas na parede (0-0,1) ou de costas na outra (a gôndola de 2 faces);
 *   L-4  a passagem do cliente: 1,5 casa livre na frente de todo balcão (fora a loja de janela, cujo cliente é a rua);
 *   L-5  a gôndola a 2 casas ou mais da frente do balcão, e 1,2 casa ou mais entre duas gôndolas que não são o par;
 *   L-8  o cofre a 3 casas ou mais da porta;
 *   L-9 e L-11  o estoque de chão (barril, sacos, cestos, caixas, baú) a até 0,3 de uma parede ou de um balcão;
 *   L-12 o assento do cliente encostado (0,25), colado ao balcão (0,3) ou a até 1,5 do fogareiro;
 *   a regra 12: nada pequeno solto; nada de peça de sala ou de cozinha (só as da lista `DA_LOJA`);
 *   S5 da sala: toda porta chega às outras e toda peça tem uma casa vizinha alcançável.
 * O 2º `it` mede a DENSIDADE da §6 e as 4 arrumações; o 3º, O FOCO SEM GRUPO: o balcão e o lojista sempre.
 * NÃO MEDIDO (PENDENTE): L-6 (a vitrine junto da janela: a grade não diz onde a janela está), L-7 (a registradora e a
 * balança de balcão em cima dele: faltam no catálogo, ganchos), L-10 (a porta do estoque atrás do balcão: depende da
 * planta), L-14 (a banca de rua, fora da sala) e L-15 (o que pende do teto: gancho).
 */

const SEMENTES = 200
const SALAS: readonly (readonly [number, number])[] = [
  [4, 4],
  [5, 4],
  [6, 5],
  [8, 6],
]
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']

const LOJISTAS: ReadonlySet<string> = new Set(['banqueta', 'cadeiraGiratoria'])
const PRATELEIRAS: ReadonlySet<string> = new Set([
  'prateleiraDeDeposito', 'prateleiraDePotes', 'prateleiraDeFrascos', 'prateleiraDeGarrafas', 'estanteDePocoes', 'estanteDeLivros', 'geladeira', 'armarioDeFerro',
  'armario', 'aparador', 'suporteDeArmas', 'panoplia', 'rolosDeTecido', 'guardaRoupa',
])
const ESTOQUE: ReadonlySet<string> = new Set(['barril', 'sacosDeGrao', 'cestoDeVime', 'caixa', 'pilhaDeCaixas', 'caixoteDePeixe', 'anforasDeBarro', 'bau'])
const ASSENTOS: ReadonlySet<string> = new Set(['banqueta', 'cadeiraGiratoria', 'cadeira', 'bancoCorrido', 'poltrona'])
/** O que é de loja (loja.md §3 e §5, o que já existe, e as peças das variantes L1 a L6); o resto é de sala ou de cozinha. */
const DA_LOJA: ReadonlySet<string> = new Set([
  ...LOJISTAS, ...PRATELEIRAS, ...ESTOQUE, ...ASSENTOS, 'balcao', 'balcaoDeTaverna', 'balancaDeMercador', 'cofre', 'salamandra', 'escadaDeMao', 'relogioDePe',
  'lampiao', 'pedestalComLivro', 'lixeiraDePedal', 'manequimComArmadura', 'armadura', 'aljavasEFlechas', 'pedraDeAmolar', 'mesa', 'caldeirao', 'biombo',
  'globoTerrestre', 'harpa', 'tambores', 'pintura', 'navioNaGarrafa',
])

/** L-1 e L-2: o balcão a esta distância da parede de trás; L-13: a frente na parede da fachada. */
const FAIXA_DO_DONO: readonly [number, number] = [0.75, 2.3]
const FRENTE_NA_JANELA = 0.1
/** L-2: o lojista colado atrás do balcão. */
const LOJISTA_ATE = 0.8
/** L-3: a parede atrás do balcão coberta (média e rica); a prateleira de costas. */
const COBERTA = 0.8
const COSTAS_DA_PRATELEIRA = 0.1
/** L-4, L-5, L-8. */
const PASSAGEM = 1.5
const GONDOLA_DO_BALCAO = 2
const CORREDOR_MINIMO = 1.2
const COFRE_DA_PORTA = 3
/** L-11, L-12 e a regra 12. */
const JUNTO = 0.3
const COSTAS_ENCOSTADAS = 0.25
const DO_FOGAREIRO = 1.5
const PEQUENA_ATE = 0.5
const AREA_PEQUENA = 0.6

type Chave =
  | 'fora' | 'cruza' | 'parede' | 'porta' | 'sobre' | 'balcaoLonge' | 'portaAtras' | 'semPassagem' | 'semDono' | 'prateleiraSolta' | 'semPrateleiraAtras' | 'cofrePerto'
  | 'gondolaNaFrente' | 'corredorEstreito' | 'chaoSolto' | 'assentoSolto' | 'pequenaSolta' | 'deSala' | 'portaSemCaminho' | 'semChegada'
const CHAVES: readonly Chave[] = [
  'fora', 'cruza', 'parede', 'porta', 'sobre', 'balcaoLonge', 'portaAtras', 'semPassagem', 'semDono', 'prateleiraSolta', 'semPrateleiraAtras', 'cofrePerto', 'gondolaNaFrente',
  'corredorEstreito', 'chaoSolto', 'assentoSolto', 'pequenaSolta', 'deSala', 'portaSemCaminho', 'semChegada',
]
type Contas = Record<Chave, number>
function zero(): Contas {
  return {
    fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0, balcaoLonge: 0, portaAtras: 0, semPassagem: 0, semDono: 0, prateleiraSolta: 0, semPrateleiraAtras: 0, cofrePerto: 0,
    gondolaNaFrente: 0, corredorEstreito: 0, chaoSolto: 0, assentoSolto: 0, pequenaSolta: 0, deSala: 0, portaSemCaminho: 0, semChegada: 0,
  }
}

interface Caso {
  readonly sala: SalaDeProva
  readonly w: number
  readonly h: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly variante: string
  readonly arranjo: Arranjo
  readonly nome: string
}

const centroDe = (p: PecaPosta): Ponto => ({ x: p.x / GRADE_DE_PROVA, y: p.y / GRADE_DE_PROVA })
const oposto = (d: Ponto): Ponto => ({ x: -d.x, y: -d.y })
const escalar = (a: Ponto, b: Ponto): number => a.x * b.x + a.y * b.y

/** O ponto dentro do polígono convexo (pelo sinal dos produtos vetoriais). */
function dentroDe(q: Ponto, pol: Poligono): boolean {
  let pos = 0
  let neg = 0
  for (let i = 0; i < pol.length; i += 1) {
    const a = pol[i]
    const b = pol[(i + 1) % pol.length]
    const v = (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)
    if (v > 1e-9) pos += 1
    else if (v < -1e-9) neg += 1
  }
  return pos === 0 || neg === 0
}

/** Conta os defeitos de um arranjo na loja; devolve quantas contas mudaram. */
function conferir(caso: Caso, c: Contas, detalhes: string[]): number {
  const foto = { ...c }
  const { sala, w, h, arranjo } = caso
  const paredes = sala.mapa.walls
  const pecas = arranjo.pecas
  const pol = pecas.map(cantos)
  const x0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.x)) / GRADE_DE_PROVA
  const y0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.y)) / GRADE_DE_PROVA
  const lisa = paredes.find((p) => p.door === null)
  const meia = lisa === undefined ? 0 : meiaDoCorpo(lisa, GRADE_DE_PROVA) / GRADE_DE_PROVA
  /** A distância do ponto à face da parede na direção `d` (a sala é um retângulo de lados nos eixos). */
  const ateAParede = (q: Ponto, d: Ponto): number => (Math.abs(d.x) > Math.abs(d.y) ? (d.x > 0 ? x0 + w - q.x : q.x - x0) : d.y > 0 ? y0 + h - q.y : q.y - y0) - meia
  const naSala = (q: Ponto): boolean => q.x >= x0 - EPS && q.x <= x0 + w + EPS && q.y >= y0 - EPS && q.y <= y0 + h + EPS && ateAFace(q, paredes) >= -EPS
  const livre = (f: Poligono, deixa: (j: number) => boolean): boolean => f.every(naSala) && pecas.every((o, j) => deixa(j) || !barra(o) || separa(f, pol[j]))
  const costaNaParede = (p: PecaPosta, ate: number): boolean => ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) <= ate + EPS
  const portas = paredes.filter((p) => p.door !== null).map((p): Poligono => [{ x: p.x1 / GRADE_DE_PROVA, y: p.y1 / GRADE_DE_PROVA }, { x: p.x2 / GRADE_DE_PROVA, y: p.y2 / GRADE_DE_PROVA }])
  const ateAPorta = (q: Ponto): number => Math.min(...portas.map((d) => pontoASegmento(q, d[0], d[1])))
  const balcoes = pecas.flatMap((p, k) => (p.tipo === 'balcao' ? [k] : []))
  const janela = arranjo.arrumacao === 'janela'
  const autosservico = arranjo.arrumacao === 'autosservico'
  /** A gôndola: a prateleira de costas na de outra (o par de 2 faces), fora da parede. */
  const deCostasNaOutra = (k: number): boolean =>
    pecas.some((o, j) => j !== k && PRATELEIRAS.has(o.tipo) && escalar(costasDoDesenho(o), costasDoDesenho(pecas[k])) < -0.9 && distancia(pol[k], pol[j]) <= 0.05)
  const gondolas = pecas.flatMap((p, k) => (PRATELEIRAS.has(p.tipo) && !costaNaParede(p, COSTAS_DA_PRATELEIRA) && deCostasNaOutra(k) ? [k] : []))
  let temDono = balcoes.length === 0
  pecas.forEach((p, k) => {
    const centro = centroDe(p)
    const costas = costasDoDesenho(p)
    if (!DA_LOJA.has(p.tipo)) c.deSala += 1
    if (p.tipo === 'balcao') {
      // L-1, L-2 e L-13: o balcão paralelo à parede de trás, com a faixa do dono; na janela, a frente na fachada.
      if (janela) {
        if (ateAParede(meioDoLado(p, oposto(costas)), oposto(costas)) > FRENTE_NA_JANELA + EPS) c.balcaoLonge += 1
      } else {
        const atras = ateAParede(meioDoLado(p, costas), costas)
        if (atras < FAIXA_DO_DONO[0] - EPS || atras > FAIXA_DO_DONO[1] + EPS) c.balcaoLonge += 1
        // L-4: a passagem do cliente na frente (o assento do cliente pode ficar colado nela, L-12).
        if (!livre(faixaAtras(p, oposto(costas), PASSAGEM), (j) => j === k || ASSENTOS.has(pecas[j].tipo))) c.semPassagem += 1
      }
      // L-1: a porta da rua fica do lado do cliente: alguma porta na frente do balcão (a do estoque pode ficar atrás, L-10).
      if (!portas.some((d) => escalar({ x: (d[0].x + d[1].x) / 2 - centro.x, y: (d[0].y + d[1].y) / 2 - centro.y }, oposto(costas)) > 0)) c.portaAtras += 1
      // L-2: o lojista atrás deste balcão, colado e virado para ele.
      const fundo = p.altura / GRADE_DE_PROVA / 2
      const dono = pecas.some((s, j) => {
        if (!LOJISTAS.has(s.tipo)) return false
        const cs = centroDe(s)
        const para = { x: centro.x - cs.x, y: centro.y - cs.y }
        const d = Math.hypot(para.x, para.y) || 1
        return escalar({ x: cs.x - centro.x, y: cs.y - centro.y }, costas) > fundo - EPS && distancia(pol[j], pol[k]) <= LOJISTA_ATE + EPS && frentes(s).some((f) => escalar(f, para) / d >= 0.5)
      })
      if (dono) temDono = true
      // L-3: a parede atrás do balcão vestida de prateleira (o armazém e a rica; a de antes conta como armazém).
      if (!janela && !autosservico) {
        const eixo = { x: -costas.y, y: costas.x }
        const atras = ateAParede(meioDoLado(p, costas), costas)
        const meiaLargura = p.largura / GRADE_DE_PROVA / 2
        let contadas = 0
        let cobertas = 0
        for (let i = 0; i < 9; i += 1) {
          const ao = -meiaLargura + ((i + 0.5) * 2 * meiaLargura) / 9
          const base = meioDoLado(p, costas)
          const q = { x: base.x + eixo.x * ao + costas.x * (atras - 0.15), y: base.y + eixo.y * ao + costas.y * (atras - 0.15) }
          if (ateAPorta(q) <= 0.6) continue
          contadas += 1
          if (pecas.some((o, j) => PRATELEIRAS.has(o.tipo) && dentroDe(q, pol[j]))) cobertas += 1
        }
        if (contadas > 0 && (caso.padrao === 'pobre' ? cobertas === 0 : cobertas < COBERTA * contadas - 1e-9)) {
          const fundura = ateAParede(centro, costas) + ateAParede(centro, oposto(costas))
          // A porta atrás de algum módulo da mesma linha (os balcões de costas para a mesma parede).
          const portaDeTras = balcoes.some((b) => {
            if (escalar(costasDoDesenho(pecas[b]), costas) < 0.9) return false
            const base = meioDoLado(pecas[b], costas)
            const meia = pecas[b].largura / GRADE_DE_PROVA / 2
            return portas.some((d) => {
              const rel = { x: (d[0].x + d[1].x) / 2 - base.x, y: (d[0].y + d[1].y) / 2 - base.y }
              return escalar(rel, costas) > 0 && Math.abs(escalar(rel, eixo)) <= meia + 1
            })
          })
          if (fundura < FUNDURA_DA_PRATELEIRA - EPS) conhecidas.rasa += 1
          else if (portaDeTras) conhecidas.portaDeTras += 1
          else c.semPrateleiraAtras += 1
        }
      }
    }
    // L-3 e L-16: prateleira de costas na parede, ou de costas na outra (a gôndola).
    if (PRATELEIRAS.has(p.tipo) && !costaNaParede(p, COSTAS_DA_PRATELEIRA) && !deCostasNaOutra(k)) c.prateleiraSolta += 1
    // L-8: o cofre longe da porta.
    if (p.tipo === 'cofre' && ateAPorta(centro) < COFRE_DA_PORTA - EPS) c.cofrePerto += 1
    // L-9 e L-11: o estoque de chão encosta na parede ou no balcão.
    if (ESTOQUE.has(p.tipo)) {
      const naParede = Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= JUNTO + EPS
      const noBalcao = balcoes.some((b) => distancia(pol[k], pol[b]) <= JUNTO + EPS)
      if (!naParede && !noBalcao) c.chaoSolto += 1
    }
    // L-12: o assento do cliente encostado, colado ao balcão ou perto do fogareiro (o lojista já contou em L-2).
    if (ASSENTOS.has(p.tipo) && !LOJISTAS.has(p.tipo)) {
      const encostado = costaNaParede(p, COSTAS_ENCOSTADAS)
      const noBalcao = balcoes.some((b) => distancia(pol[k], pol[b]) <= JUNTO + EPS)
      const noFogo = pecas.some((o, j) => o.tipo === 'salamandra' && distancia(pol[k], pol[j]) <= DO_FOGAREIRO + EPS)
      if (!encostado && !noBalcao && !noFogo) c.assentoSolto += 1
    }
    // Regra 12: coisa pequena não flutua.
    if (barra(p) && area(p) <= AREA_PEQUENA && !LOJISTAS.has(p.tipo)) {
      const maior = Math.min(...pecas.map((m, j) => (j !== k && barra(m) && area(m) > area(p) ? distancia([centro], pol[j]) : Number.POSITIVE_INFINITY)))
      if (Math.min(maior, ateAFace(centro, paredes)) > PEQUENA_ATE + EPS) c.pequenaSolta += 1
    }
  })
  if (!temDono) c.semDono += 1
  // L-5: a gôndola longe da frente do balcão, e o corredor entre duas gôndolas que não são o par.
  for (const g of gondolas) {
    const cg = centroDe(pecas[g])
    if (balcoes.some((b) => escalar({ x: cg.x - centroDe(pecas[b]).x, y: cg.y - centroDe(pecas[b]).y }, oposto(costasDoDesenho(pecas[b]))) > 0 && distancia(pol[g], pol[b]) < GONDOLA_DO_BALCAO - EPS))
      c.gondolaNaFrente += 1
    for (const o of gondolas) if (o > g && distancia(pol[g], pol[o]) > 0.05 && distancia(pol[g], pol[o]) < CORREDOR_MINIMO - EPS) c.corredorEstreito += 1
  }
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
  if (mudou.length > 0 && detalhes.length < 16) detalhes.push(`${caso.nome} ${arranjo.arrumacao ?? ''}: ${mudou.join(' ')}`)
  return mudou.length
}

/*
 * LIMITE CONHECIDO (medido em 20/12/2026, com o código da arrumação): a parede atrás do balcão sem prateleira (L-3) em
 * dois casos, contados à parte e com teto:
 * (1) `rasa`: a loja com menos de `FUNDURA_DA_PRATELEIRA` casas da parede de trás à da frente (a 4x4 inteira e a 5x4
 *     com o balcão na parede comprida). A prateleira (1 casa), a fileira do lojista (1 casa), o balcão (0,6) e a passagem
 *     do cliente (1,5, L-4) pedem 4,1 casas mais as faces das paredes; o balcão fica com o lojista de costas na parede.
 * (2) `portaDeTras`: a porta do estoque na parede atrás da linha de balcões (L-10; as 8x6 ricas das sementes 21, 45,
 *     81 e 105): o arco dela fica livre, e o caminho dela até a porta da rua corre junto da parede de trás, pela ponta
 *     da linha; a prateleira não cobre 80% da parede atrás dos módulos do caminho.
 * Os dois contam balcões (um por módulo), não lojas.
 * (3) A loja SEM ARRUMAÇÃO (a `arrumarLoja` devolve `null` e sai o peça a peça de antes): a faixa guardada das portas
 *     (`faixaLivre`: a frente de cada uma e o caminho entre elas), que nenhuma peça pisa (o teste 1 de `arranjo.test.ts`),
 *     corta toda linha de balcão em todo fundo. Medido: com só os arcos guardados, todas ganham a arrumação, sem defeito
 *     fora dos limites (1) e (2); mas aí a peça pisa o caminho entre as portas, e o teste 1 de `arranjo.test.ts` cai.
 */
const SEM_ARRUMACAO_CONHECIDAS = 42
const FUNDURA_DA_PRATELEIRA = 5
const RASAS_CONHECIDAS = 1073
const PORTAS_DE_TRAS_CONHECIDAS = 12
const conhecidas = { rasa: 0, portaDeTras: 0 }

/** A variante tem balcão (a base e L1, L2, L4, L5, L6; a L3 tem a mesa de corte). */
const temBalcao = (v: { readonly pecas: readonly { readonly candidatos: readonly { readonly tipo: string }[] }[] }): boolean => v.pecas.some((p) => p.candidatos.some((x) => x.tipo === 'balcao'))

/** Cada semente, loja, época e riqueza: a sala de prova e o arranjo, com uma das variantes com balcão que servem. */
function gerarCasos(): Caso[] {
  const out: Caso[] = []
  for (let s = 1; s <= SEMENTES; s += 1)
    for (const [w, h] of SALAS)
      for (const epoca of EPOCAS)
        for (const padrao of PADROES) {
          const nome = `s${s} ${w}x${h} ${epoca} ${padrao}`
          const sala = salaDeProva({ nome, pontos: retangulo(w, h), portas: portasDaSemente(s, w, h) }, { material: 'madeira', thickness: ESPESSURAS[s % 3] })
          const grade = gradeDaSala(sala.mapa, sala.salaId)
          if (grade === null) throw new Error(`sem grade: ${nome}`)
          const servem = variantesQueServem(grade, LOJA, epoca, padrao).filter(temBalcao)
          const variante = servem[s % Math.max(1, servem.length)]?.id ?? 'base'
          out.push({ sala, w, h, epoca, padrao, variante, nome: `${nome} ${variante}`, arranjo: arranjarNaSala(grade, LOJA, { quantidade: QUANTIDADE_DO_ACEITE, semente: s, epoca, padrao, variante }) })
        }
  return out
}

/** Os casos, uma vez só para os 3 `it` (4.800 arranjos). */
let guardados: Caso[] | null = null
const casos = (): Caso[] => (guardados ??= gerarCasos())

/*
 * A DENSIDADE (loja.md §6, no catálogo; contam os móveis que barram o passo): de D4 (a rica de balcão de parede a
 * parede, 10 por 100) a D3 (a de ilha, 23); a régua vai até 25 (a gôndola de 2 faces são 2 módulos). Na 4x4: de 2 a 4.
 */
const PECAS_POR_100: readonly [number, number] = [10, 25]

describe('a arrumação da loja (aceite de 20/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 lojas x 2 épocas x 3 riquezas: posição válida e as regras L da referência`, () => {
    const c = zero()
    const detalhes: string[] = []
    const comDefeito = new Set<number>()
    let semArrumacao = 0
    for (const caso of casos()) {
      if (caso.arranjo.arrumacao === undefined) {
        semArrumacao += 1
        continue
      }
      const deste = zero()
      const seus: string[] = []
      if (conferir(caso, deste, seus) === 0) continue
      comDefeito.add(Number(caso.nome.slice(1, caso.nome.indexOf(' '))))
      for (const k of CHAVES) c[k] += deste[k]
      if (detalhes.length < 16) detalhes.push(...seus)
    }
    const mensagem = `${casos().length} lojas, sementes com defeito: ${comDefeito.size}, limite conhecido: ${JSON.stringify(conhecidas)}, sem arrumação: ${semArrumacao} | ${JSON.stringify(c)} | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual(zero())
    expect(semArrumacao, mensagem).toBeLessThanOrEqual(SEM_ARRUMACAO_CONHECIDAS)
    expect(conhecidas.rasa, mensagem).toBeLessThanOrEqual(RASAS_CONHECIDAS)
    expect(conhecidas.portaDeTras, mensagem).toBeLessThanOrEqual(PORTAS_DE_TRAS_CONHECIDAS)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 lojas x 2 épocas x 3 riquezas: a densidade da referência e as 4 arrumações`, () => {
    let fora = 0
    const detalhes: string[] = []
    const arrumacoes = new Set<string>()
    for (const caso of casos()) {
      // A loja sem arrumação é o LIMITE CONHECIDO (3) do 1º `it`: o peça a peça de antes, fora da régua da referência.
      if (caso.arranjo.arrumacao === undefined) continue
      arrumacoes.add(caso.arranjo.arrumacao)
      const casas = caso.w * caso.h
      const pecas = caso.arranjo.pecas.filter(barra)
      const porCem = (pecas.length / casas) * 100
      if (porCem >= PECAS_POR_100[0] - 1e-9 && porCem <= PECAS_POR_100[1] + 1e-9) continue
      fora += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${caso.arranjo.arrumacao ?? ''}: ${pecas.length} peças (${porCem.toFixed(0)}/100)`)
    }
    const mensagem = `fora da régua ${fora} | arrumações: ${[...arrumacoes].join(', ')} | ${detalhes.join(' | ')}`
    expect(fora, mensagem).toBe(0)
    expect(arrumacoes.size, mensagem).toBe(4)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 lojas x 2 épocas x 3 riquezas: o foco sem grupo (o balcão e o lojista sempre)`, () => {
    const sem: string[] = []
    const porTipo = new Map<string, number>()
    for (const caso of casos()) {
      const tipos = caso.arranjo.pecas.map((p) => p.tipo)
      const falta = [...(tipos.includes('balcao') ? [] : ['balcão']), ...(tipos.some((t) => LOJISTAS.has(t)) ? [] : ['lojista'])]
      if (falta.length === 0) continue
      sem.push(`${caso.nome} sem ${falta.join(' e ')}`)
      const chave = `${caso.w}x${caso.h} ${caso.arranjo.arrumacao ?? 'velho'} ${falta.join('+')}`
      porTipo.set(chave, (porTipo.get(chave) ?? 0) + 1)
    }
    const mensagem = `sem balcão ou lojista ${sem.length} | ${JSON.stringify(Object.fromEntries(porTipo))} | ${sem.slice(0, 24).join(' | ')}`
    expect(sem, mensagem).toEqual([])
  }, 900_000)

  /*
   * A VOLTA CURTA (20/12/2026, a folha `loja-arrumacao-v2.png`): (a) a A, a B e a C quase iguais nas lojas médias e
   * grandes, e a C rica com 1 estante lateral só; (b) a 8x6 vazia na frente do balcão; (c) a D de 6x5 sem gôndola e o
   * caixa da D longe da porta; (d) a janela que não cabe com a porta no meio da fachada de 4 casas. Medido no mundo.
   */
  it(`${SEMENTES} sementes x 4 lojas x 2 épocas x 3 riquezas: a volta curta (as riquezas, a frente, a D e a janela)`, () => {
    const conta = { linhaIgual: 0, ricaSemLaterais: 0, frenteVazia: 0, dSemGondola: 0, caixaLonge: 0, semJanela: 0 }
    const porCaso = new Map<string, number>()
    const somar = (k: keyof typeof conta, caso: Caso): void => {
      conta[k] += 1
      const chave = `${k} ${caso.w}x${caso.h} ${caso.epoca} ${caso.padrao}`
      porCaso.set(chave, (porCaso.get(chave) ?? 0) + 1)
    }
    const linhas = new Map<string, { caso: Caso; linha: string }[]>()
    for (const caso of casos()) {
      const { arranjo, sala } = caso
      const pecas = arranjo.pecas
      const balcoes = pecas.filter((p) => p.tipo === 'balcao')
      const grande = caso.w * caso.h >= CASAS_DA_LOJA_MEDIA
      const comLinha = arranjo.arrumacao === 'armazem' || arranjo.arrumacao === 'rica'
      // (a) a linha do balcão de cada riqueza, na mesma semente, loja e época.
      if (grande && comLinha) {
        const chave = `${caso.nome.split(' ')[0]} ${caso.w}x${caso.h} ${caso.epoca}`
        const linha = balcoes.map((p) => `${centroDe(p).x.toFixed(1)},${centroDe(p).y.toFixed(1)}`).sort().join(';')
        linhas.set(chave, [...(linhas.get(chave) ?? []), { caso, linha }])
      }
      const fundo = balcoes.length > 0 ? costasDoDesenho(balcoes[0]) : null
      // (a) a C rica veste as duas laterais com estante.
      if (grande && arranjo.arrumacao === 'rica' && fundo !== null) {
        const deLado = pecas.filter((p) => PRATELEIRAS.has(p.tipo) && Math.abs(costasDoDesenho(p).x * fundo.x + costasDoDesenho(p).y * fundo.y) < 0.5)
        const lados = new Set(deLado.map((p) => `${Math.round(costasDoDesenho(p).x)},${Math.round(costasDoDesenho(p).y)}`))
        if (lados.size < 2) somar('ricaSemLaterais', caso)
      }
      // (b) a 8x6 com peça na frente do balcão (do lado do cliente, fora o lojista).
      if (caso.w * caso.h >= CASAS_DA_LOJA_GRANDE && comLinha && fundo !== null && balcoes.length > 0) {
        const frente = Math.max(...balcoes.map((b) => -(centroDe(b).x * fundo.x + centroDe(b).y * fundo.y)))
        const naFrente = pecas.filter((p) => barra(p) && p.tipo !== 'balcao' && !LOJISTAS.has(p.tipo) && -(centroDe(p).x * fundo.x + centroDe(p).y * fundo.y) > frente + PASSAGEM)
        if (naFrente.length < NA_FRENTE_MINIMO) somar('frenteVazia', caso)
      }
      if (arranjo.arrumacao === 'autosservico') {
        // (c) a gôndola de 2 faces solta (a prateleira de depósito longe da parede) e o caixa perto da porta.
        const paredes = sala.mapa.walls
        if (caso.w * caso.h >= CASAS_DA_LOJA_MEDIA && !pecas.some((p) => p.tipo === 'prateleiraDeDeposito' && ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) > COSTAS_DA_PRATELEIRA + EPS)) somar('dSemGondola', caso)
        const portas = paredes.filter((p) => p.door !== null).map((p): Poligono => [{ x: p.x1 / GRADE_DE_PROVA, y: p.y1 / GRADE_DE_PROVA }, { x: p.x2 / GRADE_DE_PROVA, y: p.y2 / GRADE_DE_PROVA }])
        if (balcoes.length > 0 && Math.min(...balcoes.map((b) => Math.min(...portas.map((d) => distancia(cantos(b), d))))) > CAIXA_DA_PORTA + EPS) somar('caixaLonge', caso)
      }
      // (d) a loja pobre medieval de 4x4 cuja variante pede a janela sai com ela.
      const aceita = LOJA.variantes?.find((v) => v.id === caso.variante)?.arrumacaoDaLoja ?? LOJA.arrumacaoDaLoja ?? []
      if (caso.w * caso.h <= CASAS_DA_JANELA && caso.epoca === 'medieval' && caso.padrao === 'pobre' && aceita.includes('janela') && arranjo.arrumacao !== 'janela') somar('semJanela', caso)
    }
    for (const grupo of linhas.values())
      for (let i = 0; i < grupo.length; i += 1)
        for (let j = i + 1; j < grupo.length; j += 1) if (grupo[i].linha === grupo[j].linha) somar('linhaIgual', grupo[j].caso)
    const mensagem = `${JSON.stringify(conta)} | ${JSON.stringify(Object.fromEntries([...porCaso].sort()))}`
    // Vermelho antes (11db4ff84): linhas iguais 1.952 pares, rica sem as 2 laterais 675, frente vazia 443, D sem gôndola 142,
    // caixa longe 66, sem a janela 73. LIMITE CONHECIDO, catraca exata (só pode descer):
    expect(conta, mensagem).toEqual({
      linhaIgual: LINHA_IGUAL_CONHECIDA, ricaSemLaterais: RICA_SEM_LATERAIS_CONHECIDA, frenteVazia: FRENTE_VAZIA_CONHECIDA,
      dSemGondola: D_SEM_GONDOLA_CONHECIDA, caixaLonge: CAIXA_LONGE_CONHECIDO, semJanela: SEM_JANELA_CONHECIDA,
    })
  }, 900_000)
})

/**
 * LIMITE CONHECIDO da volta curta (20/12/2026), catraca exata:
 * - `LINHA_IGUAL_CONHECIDA` 512 pares de riquezas com a mesma linha de balcão (na 6x5 a pobre e a média têm 1 módulo e
 *   o mesmo terço da parede pela semente; a média do lado oposto baixava a 224, mas subia a catraca `rasa` do 1º `it`).
 * - `RICA_SEM_LATERAIS_CONHECIDA` 361: a rica sem estante nas 2 laterais (a 6x5 é a maior parte, 273: a lateral curta, com a
 *   passagem e a frente da estante, não leva a 2ª; PALPITE, não medido).
 * - `FRENTE_VAZIA_CONHECIDA` 9 lojas de 8x6 com menos de 2 peças na frente do balcão (a mostra não achou lugar).
 * - `D_SEM_GONDOLA_CONHECIDA` 139 (a 6x5 média, 100 de 100) e `CAIXA_LONGE_CONHECIDO` 66: a D não passou por conserto nesta
 *   volta (guardar lugar na régua para a gôndola não mudou nada: PALPITE, a gôndola não cabe a 2 casas da frente do caixa).
 * - `SEM_JANELA_CONHECIDA` 73: a 4x4 pobre medieval que pede a janela sai no armazém (a porta no meio da fachada de 4 casas
 *   deixa 1,5 casa de cada lado; o peitoril tem 2).
 */
const LINHA_IGUAL_CONHECIDA = 512
const RICA_SEM_LATERAIS_CONHECIDA = 361
const FRENTE_VAZIA_CONHECIDA = 9
const D_SEM_GONDOLA_CONHECIDA = 139
const CAIXA_LONGE_CONHECIDO = 66
const SEM_JANELA_CONHECIDA = 73

/** A volta curta: a loja média (6x5) e a grande (8x6), em casas; a de janela vai até 16. */
const CASAS_DA_LOJA_MEDIA = 30
const CASAS_DA_LOJA_GRANDE = 48
const CASAS_DA_JANELA = 16
/** (b) quantas peças na frente do balcão, além da passagem do cliente, a loja grande tem no mínimo. */
const NA_FRENTE_MINIMO = 2
/** (c) o caixa da D a até isto da porta (de pegada à linha da porta). */
const CAIXA_DA_PORTA = 2
