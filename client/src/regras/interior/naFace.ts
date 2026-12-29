import { ehMovelDeCimaDaMesa } from '../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../types/map'
import { FOLGAS_DA_POSICAO, noLugarValido, posicaoValida, TENTATIVAS_DO_AJUSTE, type ContextoDaPosicao, type RetanguloGirado } from '../posicaoValida'
import { contextoDaGrade, retanguloNoQuadro, sobrepoemRetangulos, type AjusteNaParede, type Colocada, type PecaPosta, type Retangulo } from './colocacao'
import { desenhoDaPeca } from './desenhoDasPecas'
import { cantosDoObjeto, doMundoAoQuadro, type GradeDaSala } from './gradeDaSala'
import { tocaACaixa } from './paredeTorta'

/*
 * NA FACE DA PAREDE (19/12/2026, o conserto do "parece até ficar dentro da parede"): o que vem depois do puxão até a
 * face (`puxaoAteAFace`, em `colocacao.ts`). A peça que andou até a face empurra, pelo mesmo eixo, a que estava colada
 * na frente dela (a cadeira da escrivaninha, a banqueta do balcão), e a lista final é conferida no mundo
 * (`regras/posicaoValida.ts`): a peça que ainda cai no corpo de uma parede, no arco de uma porta ou sobre outra anda o
 * pouco que a conferência pede; sem lugar bom a até 1 casa, ela sai. A ordem é a do arranjo: a principal fica.
 */

/** Passadas do empurrão: a fila de peças coladas umas nas outras é curta (a mesa, a cadeira, a banqueta). */
const PASSADAS_DO_EMPURRAO = 6
/** Sobreposição, em casas, abaixo da qual ninguém empurra ninguém. */
const SOBRA_MINIMA = 1e-4

const somado = (r: Retangulo, a: { dx: number; dy: number }): Retangulo => ({ x1: r.x1 + a.dx, y1: r.y1 + a.dy, x2: r.x2 + a.dx, y2: r.y2 + a.dy })

/**
 * O empurrão: a peça que andou até a face (só o puxão reto; a da parede torta gira e fica como está) leva junto, no
 * mesmo eixo e só o quanto se sobrepõem, a peça firme que ela passou a cobrir. Em casas, no quadro.
 */
export function empurrarAFila(colocadas: readonly Colocada[], ajustes: readonly AjusteNaParede[], tortas: readonly boolean[]): AjusteNaParede[] {
  const out = ajustes.map((a) => ({ ...a }))
  const base = colocadas.map((c) => retanguloNoQuadro(c.tipo, c.pos))
  const firme = colocadas.map((c) => !c.chao && !ehMovelDeCimaDaMesa(c.tipo))
  for (let passada = 0; passada < PASSADAS_DO_EMPURRAO; passada += 1) {
    let mexeu = false
    for (let p = 0; p < colocadas.length; p += 1) {
      const a = out[p]
      if (!firme[p] || tortas[p] || (a.dx === 0 && a.dy === 0)) continue
      const rp = somado(base[p], a)
      for (let q = 0; q < colocadas.length; q += 1) {
        if (q === p || !firme[q] || tortas[q]) continue
        const rq = somado(base[q], out[q])
        if (!sobrepoemRetangulos(rp, rq)) continue
        // Só no eixo em que a de trás andou, para o mesmo lado, e só a que estava NA FRENTE dela nesse eixo (a do lado,
        // que ela cobriu andando de través, é a outra que empurra: ela anda no eixo dela).
        const naFrente =
          Math.abs(a.dx) >= Math.abs(a.dy)
            ? a.dx > 0
              ? base[q].x1 >= base[p].x2 - SOBRA_MINIMA
              : base[q].x2 <= base[p].x1 + SOBRA_MINIMA
            : a.dy > 0
              ? base[q].y1 >= base[p].y2 - SOBRA_MINIMA
              : base[q].y2 <= base[p].y1 + SOBRA_MINIMA
        if (!naFrente) continue
        if (Math.abs(a.dx) >= Math.abs(a.dy)) {
          const sobra = a.dx > 0 ? rp.x2 - rq.x1 : rq.x2 - rp.x1
          if (sobra <= SOBRA_MINIMA) continue
          out[q] = { ...out[q], dx: out[q].dx + Math.sign(a.dx) * sobra }
        } else {
          const sobra = a.dy > 0 ? rp.y2 - rq.y1 : rq.y2 - rp.y1
          if (sobra <= SOBRA_MINIMA) continue
          out[q] = { ...out[q], dy: out[q].dy + Math.sign(a.dy) * sobra }
        }
        mexeu = true
      }
    }
    if (!mexeu) break
  }
  return out
}

/** Ajuste menor que isto, em px, não anda nada: a peça não tem para onde ir. */
const AJUSTE_NULO_PX = 0.01

/**
 * O `noLugarValido` para a peça encostada: ela pode andar de lado, ao longo da parede, e para a parede, mas não para
 * longe dela (a costa sairia da face: "solto perto da parede"). O ajuste que a tiraria da parede perde a parte da normal;
 * se não sobra nada, ela não tem lugar e sai. A peça solta anda como a conferência pede.
 */
function lugarSemSairDaParede(peca: PecaPosta, cx: ContextoDaPosicao): RetanguloGirado | null {
  const n = peca.costas
  if (n === undefined) return noLugarValido(peca, cx)
  let atual: RetanguloGirado = peca
  for (let k = 0; k <= TENTATIVAS_DO_AJUSTE; k += 1) {
    const c = posicaoValida(atual, cx)
    if (c.ok) return atual
    if (c.ajuste === undefined || k === TENTATIVAS_DO_AJUSTE) return null
    const contra = c.ajuste.dx * n.x + c.ajuste.dy * n.y
    const a = contra < 0 ? { dx: c.ajuste.dx - contra * n.x, dy: c.ajuste.dy - contra * n.y } : c.ajuste
    if (Math.hypot(a.dx, a.dy) < AJUSTE_NULO_PX) return null
    atual = { ...atual, x: atual.x + a.dx, y: atual.y + a.dy }
    if (Math.hypot(atual.x - peca.x, atual.y - peca.y) > cx.lado) return null
  }
  return null
}

/** A peça que barra (nem de chão, nem de cima da mesa): é com ela que as outras não se sobrepõem. */
const barra = (p: PecaPosta, chao: boolean): boolean => !chao && !ehMovelDeCimaDaMesa(p.tipo)

/** Até onde o desenho pode entrar no corpo da parede, em casas: a peça de chão, nada que se veja; a firme, os pés e a quina. */
const DESENHO_NA_PAREDE = { chao: 0.05, firme: 0.156 } as const
/** Quanto da medida a peça de chão que não cabe guarda, até a menor que ainda se lê como o que é. */
const ENCOLHER = [1, 0.9, 0.8, 0.7, 0.6] as const
/** Quanto a firme guarda da largura e do fundo. */
type Guarda = readonly [largura: number, fundo: number]
/** A firme presa entre duas paredes estreita até isto; mais que isso ela já é outra peça, e fica como está. */
const ESTREITAR: readonly Guarda[] = [[1, 1], [0.95, 1], [0.9, 1]]
/** Fora da casa dividida ela também perde fundo: a que passa da parede pelas costas (o timão) não tem largura a perder. */
const ESTREITAR_OU_ENCURTAR: readonly Guarda[] = [...ESTREITAR, [1, 0.95], [1, 0.9]]
/** O que fica encostado ou em cima da parede de propósito, nas salas que o dono aprovou (22/12/2026). */
const NA_PAREDE_DE_PROPOSITO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['cartazDeProcurado', 'esteiraDePalha', 'latrinaDeCela', 'palcoDeBardo'])

/**
 * O cômodo da casa dividida chega ao arranjo como uma sala só dele, com isto no id (`salaDoComodo`, em `planta/`). As casas
 * que o dono aprovou em 24/12/2026 saíram da conta sem a preferência de baixo, e seguem com ela.
 */
const COMODO_DA_CASA = ':comodo:'

/** Só as paredes, com as das portas: o tapete não passa por baixo do batente. */
function paredesDoDesenho({ paredes, lado }: GradeDaSala): ContextoDaPosicao | null {
  if (paredes === undefined) return null
  return { paredes: [...paredes.filter((w) => !w.porta), ...paredes.filter((w) => w.porta)], portas: [], lado, outras: [] }
}

/**
 * O desenho da peça sem a beirada que pode entrar na parede. A beirada sai do desenho, e não do corpo da parede: na
 * parede de linha fina não há corpo de onde tirar, e a cama ia parar longe da cabeceira. A `posicaoValida` já tolera
 * `FOLGAS_DA_POSICAO.parede`.
 */
function desenhoQueConfere(p: PecaPosta, lado: number, tolera: number): RetanguloGirado {
  const d = desenhoDaPeca(p, lado)
  const sai = 2 * (tolera * lado - FOLGAS_DA_POSICAO.parede)
  return { ...d, largura: Math.max(1, d.largura - sai), altura: Math.max(1, d.altura - sai) }
}

interface CasaTocada {
  readonly c: number
  readonly l: number
}

/** As casas que a pegada toca, dentro ou fora da grade (1 px para dentro: encostar não é tocar). */
function casasTocadas(g: GradeDaSala, p: PecaPosta): CasaTocada[] {
  const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
  const xs = cantos.map((c) => c.x)
  const ys = cantos.map((c) => c.y)
  const casas: CasaTocada[] = []
  for (let l = Math.floor(Math.min(...ys)); l <= Math.floor(Math.max(...ys)); l += 1) {
    for (let c = Math.floor(Math.min(...xs)); c <= Math.floor(Math.max(...xs)); c += 1) if (tocaACaixa(cantos, c, l, c + 1, l + 1)) casas.push({ c, l })
  }
  return casas
}

/** As casas que a peça andada toca e antes não tocava. Por elas se chegava a outra peça, e o arranjo contou com isso. */
function casasNovas(g: GradeDaSala, antes: PecaPosta, andada: PecaPosta): CasaTocada[] {
  const dela = casasTocadas(g, antes)
  return casasTocadas(g, andada).filter((n) => !dela.some((d) => d.c === n.c && d.l === n.l))
}

/** A casa é da sala; na Casa inteira, da zona (a do lado tem os móveis dela, que esta conferência não vê). */
const daSala = (g: GradeDaSala, { c, l }: CasaTocada): boolean => c >= 0 && l >= 0 && c < g.colunas && l < g.linhas && g.dentro[l * g.colunas + c] === 1

/** As duas pegadas se sobrepõem, pela conta da conferência no mundo. */
const sobrepoe = (p: RetanguloGirado, outras: readonly RetanguloGirado[], lado: number): boolean => !posicaoValida(p, { paredes: [], portas: [], lado, outras }).ok

/** Quanto a pegada cresce de cada lado para a conferência, que deixa passar `FOLGAS_DA_POSICAO.sobre`, acusar 0,1 px. */
const SEM_A_FOLGA_PX = FOLGAS_DA_POSICAO.sobre - 0.1

/** A andada entrou, nem que seja um pouco, em outra que a peça não tocava (25/12/2026: a pérgola 1,8 px no banco). */
function entraNoVizinho(antes: PecaPosta, andada: PecaPosta, outras: readonly RetanguloGirado[], lado: number): boolean {
  const cheia = (p: PecaPosta): PecaPosta => ({ ...p, largura: p.largura + 2 * SEM_A_FOLGA_PX, altura: p.altura + 2 * SEM_A_FOLGA_PX })
  return outras.some((o) => sobrepoe(cheia(andada), [o], lado) && !sobrepoe(cheia(antes), [o], lado))
}

/**
 * A peça de chão confere só o desenho com as paredes: anda, encolhe (primeiro num lado só) ou sai (`null`). O lugar em que
 * ela não entra embaixo de quem não é dela (`cobre`) vem antes; sem nenhum assim, o primeiro que as paredes aceitam.
 */
function chaoPeloDesenho(p: PecaPosta, cx: ContextoDaPosicao, cobre: (andada: PecaPosta) => boolean): PecaPosta | null {
  let deReserva: PecaPosta | null = null
  for (const w of ENCOLHER) {
    for (const h of ENCOLHER) {
      const menor = w === 1 && h === 1 ? p : { ...p, largura: p.largura * w, altura: p.altura * h }
      const desenho = desenhoQueConfere(menor, cx.lado, DESENHO_NA_PAREDE.chao)
      const lugar = noLugarValido(desenho, cx)
      if (lugar === null) continue
      const andada = lugar === desenho ? menor : { ...menor, x: menor.x + lugar.x - desenho.x, y: menor.y + lugar.y - desenho.y }
      if (!cobre(andada)) return andada
      deReserva ??= andada
    }
  }
  return deReserva
}

/** A que perde no fundo em vez de andar: a única cama cujo desenho passa da cabeceira mais do que a parede tolera. */
const ENCURTA_PELA_CABECEIRA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['camaDeDossel'])
/** Até que parte do fundo ela perde. */
const ENCURTA_ATE = 0.1

/**
 * A cama que o desenho empurraria para a frente, para longe da parede da cabeceira, perde o mesmo tanto no fundo, com o pé
 * no lugar (25/12/2026): ela andava 4 px e tomava a passagem ao lado (com o penico na quina) e a frente da porta, contadas
 * até o pé. `null` = o passo não é só para a frente, ou é maior que `ENCURTA_ATE`.
 */
function encurtada(p: PecaPosta, passo: { readonly x: number; readonly y: number }): PecaPosta | null {
  if (!ENCURTA_PELA_CABECEIRA.has(p.tipo)) return null
  const giro = (p.giro * Math.PI) / 180
  const frente = -passo.x * Math.sin(giro) + passo.y * Math.cos(giro)
  const deLado = passo.x * Math.cos(giro) + passo.y * Math.sin(giro)
  if (Math.abs(deLado) > AJUSTE_NULO_PX || frente <= 0 || frente > ENCURTA_ATE * p.altura) return null
  return { ...p, altura: p.altura - frente, x: p.x + passo.x / 2, y: p.y + passo.y / 2 }
}

/**
 * A peça firme cujo desenho entra demais na parede anda para fora dela; presa dos dois lados, estreita. Estreita também
 * quando andar inteira tomaria a casa por onde se chega a outra peça (24/12/2026: o balcão da taverna, 3 px além) ou
 * entraria na vizinha.
 */
function firmePeloDesenho(p: PecaPosta, cx: ContextoDaPosicao, daPegada: ContextoDaPosicao, medidas: readonly Guarda[], toma: (andada: PecaPosta) => boolean, encurta: boolean): PecaPosta {
  let deReserva: PecaPosta | null = null
  for (const [w, h] of medidas) {
    const menor = w === 1 && h === 1 ? p : { ...p, largura: p.largura * w, altura: p.altura * h }
    const desenho = desenhoQueConfere(menor, cx.lado, DESENHO_NA_PAREDE.firme)
    const lugar = noLugarValido(desenho, cx)
    if (lugar === null) continue
    if (lugar === desenho) return menor
    const curta = encurta ? encurtada(menor, { x: lugar.x - desenho.x, y: lugar.y - desenho.y }) : null
    if (curta !== null) return curta
    const andada = { ...menor, x: menor.x + lugar.x - desenho.x, y: menor.y + lugar.y - desenho.y }
    if (!posicaoValida(andada, daPegada).ok) continue
    if (!toma(andada)) return andada
    deReserva ??= andada
  }
  return deReserva ?? p
}

/**
 * A conferência final no mundo, na ordem do arranjo: cada peça firme confere com as paredes, as portas, o contorno, as
 * peças já aceitas e os objetos que ficam (`fixos`); anda o que a conferência pede ou sai. A de chão confere só o desenho
 * com as paredes (24/12/2026): o tapete, a horta e o canteiro ficavam por cima do muro. O que anda ou encolhe por causa do
 * desenho não fecha a chegada de outra peça nem entra embaixo de móvel alheio, se couber de outro jeito. `tudoPeloDesenho`
 * = na casa dividida, nem o que as salas aprovadas põem na parede de propósito passa.
 * Devolve as aceitas (com a posição andada) e quantas saíram.
 */
export function conferirNoMundo(grade: GradeDaSala, pecas: readonly PecaPosta[], chao: readonly boolean[], fixos: readonly RetanguloGirado[] = [], tudoPeloDesenho = false): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const cx = contextoDaGrade(grade)
  if (cx === null && fixos.length === 0) return { pecas: [...pecas], recusadas: [] }
  const aceitas: (PecaPosta | null)[] = []
  const recusadas: PecaPosta[] = []
  const barram: RetanguloGirado[] = [...fixos]
  const paredes = paredesDoDesenho(grade)
  const daCasa = tudoPeloDesenho || grade.salaId.includes(COMODO_DA_CASA)
  const medidas = daCasa ? ESTREITAR : ESTREITAR_OU_ENCURTAR
  const pelaPegada = (p: PecaPosta): boolean => !tudoPeloDesenho && NA_PAREDE_DE_PROPOSITO.has(p.tipo)
  pecas.forEach((p, k) => {
    aceitas.push(chao[k] ? p : null)
    if (chao[k]) return
    const outras = ehMovelDeCimaDaMesa(p.tipo) ? [] : barram
    const contexto: ContextoDaPosicao = { paredes: cx?.paredes ?? [], portas: cx?.portas ?? [], lado: grade.lado, ...(cx?.sala === undefined ? {} : { sala: cx.sala }), outras }
    const lugar = lugarSemSairDaParede(p, contexto)
    if (lugar === null) {
      recusadas.push(p)
      return
    }
    const naPegada = lugar.x === p.x && lugar.y === p.y ? p : { ...p, x: lugar.x, y: lugar.y }
    const toma = (andada: PecaPosta): boolean => !daCasa && (casasNovas(grade, naPegada, andada).length > 0 || entraNoVizinho(naPegada, andada, outras, grade.lado))
    const posta = paredes === null || pelaPegada(p) || ehMovelDeCimaDaMesa(p.tipo) ? naPegada : firmePeloDesenho(naPegada, paredes, contexto, medidas, toma, !daCasa)
    aceitas[k] = posta
    if (barra(posta, chao[k])) barram.push(posta)
  })
  // As de chão, depois das firmes: o tapete que anda não entra embaixo de móvel nenhum além dos que ele já tinha em cima.
  pecas.forEach((p, k) => {
    if (!chao[k] || paredes === null || pelaPegada(p)) return
    const jaTinha = (q: RetanguloGirado): boolean => sobrepoe(p, [q], grade.lado)
    const postas = pecas.flatMap((q, j) => {
      const posta = aceitas[j]
      return j === k || posta === null || ehMovelDeCimaDaMesa(q.tipo) || jaTinha(q) ? [] : [posta]
    })
    const alheias = [...postas, ...fixos.filter((f) => !jaTinha(f))]
    const cobre = (andada: PecaPosta): boolean => !daCasa && (sobrepoe(andada, alheias, grade.lado) || casasNovas(grade, p, andada).some((n) => !daSala(grade, n)))
    const noChao = chaoPeloDesenho(p, paredes, cobre)
    aceitas[k] = noChao
    if (noChao === null) recusadas.push(p)
  })
  return { pecas: aceitas.filter((p) => p !== null), recusadas }
}

/** O fim do id da cadeira que veio com a mesa (`cadeirasEmVolta`, em `conjunto.ts`). */
const DA_CADEIRA = ':cadeira'

/** Do meio da cadeira até a beira da mesa, em pixels. */
function ateAMesa(cadeira: RetanguloGirado, mesa: RetanguloGirado): number {
  const a = (mesa.giro * Math.PI) / 180
  const [dx, dy] = [cadeira.x - mesa.x, cadeira.y - mesa.y]
  const aoLongo = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - mesa.largura / 2
  const aFrente = Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) - mesa.altura / 2
  return Math.hypot(Math.max(0, aoLongo), Math.max(0, aFrente))
}

/**
 * A mesa que a conferência tirou leva as cadeiras dela (29/12/2026): sozinhas no meio da sala, elas olhavam para o nada. A
 * cadeira é da mesa mais perto entre as da mesma peça do modelo, a que ficou ou a que saiu.
 */
export function semCadeiraPerdida({ pecas, recusadas }: { readonly pecas: readonly PecaPosta[]; readonly recusadas: readonly PecaPosta[] }): PecaPosta[] {
  return pecas.filter((p) => {
    if (!p.peca.endsWith(DA_CADEIRA)) return true
    const mesa = p.peca.slice(0, -DA_CADEIRA.length)
    const maisPerto = (lista: readonly PecaPosta[]): number => Math.min(Number.POSITIVE_INFINITY, ...lista.filter((m) => m.peca === mesa).map((m) => ateAMesa(p, m)))
    return maisPerto(pecas) <= maisPerto(recusadas)
  })
}
