import { ehMovelDeCimaDaMesa } from '../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../types/map'
import { FOLGAS_DA_POSICAO, noLugarValido, posicaoValida, TENTATIVAS_DO_AJUSTE, type ContextoDaPosicao, type RetanguloGirado } from '../posicaoValida'
import { contextoDaGrade, retanguloNoQuadro, sobrepoemRetangulos, type AjusteNaParede, type Colocada, type PecaPosta, type Retangulo } from './colocacao'
import { desenhoDaPeca } from './desenhoDasPecas'
import type { GradeDaSala } from './gradeDaSala'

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
/** A firme presa entre duas paredes estreita até isto; mais que isso ela já é outra peça, e fica como está. */
const ESTREITAR = [1, 0.95, 0.9] as const
/** O que fica encostado ou em cima da parede de propósito, nas salas que o dono aprovou (22/12/2026). */
const NA_PAREDE_DE_PROPOSITO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['cartazDeProcurado', 'esteiraDePalha', 'latrinaDeCela', 'palcoDeBardo'])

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

/** A peça de chão confere só o desenho com as paredes: anda, encolhe (primeiro num lado só) ou sai (`null`). */
function chaoPeloDesenho(p: PecaPosta, cx: ContextoDaPosicao): PecaPosta | null {
  for (const w of ENCOLHER) {
    for (const h of ENCOLHER) {
      const menor = w === 1 && h === 1 ? p : { ...p, largura: p.largura * w, altura: p.altura * h }
      const desenho = desenhoQueConfere(menor, cx.lado, DESENHO_NA_PAREDE.chao)
      const lugar = noLugarValido(desenho, cx)
      if (lugar === null) continue
      return lugar === desenho ? menor : { ...menor, x: menor.x + lugar.x - desenho.x, y: menor.y + lugar.y - desenho.y }
    }
  }
  return null
}

/** A peça firme cujo desenho entra demais na parede anda para fora dela; presa dos dois lados, estreita. */
function firmePeloDesenho(p: PecaPosta, cx: ContextoDaPosicao, daPegada: ContextoDaPosicao): PecaPosta {
  for (const k of ESTREITAR) {
    const menor = k === 1 ? p : { ...p, largura: p.largura * k }
    const desenho = desenhoQueConfere(menor, cx.lado, DESENHO_NA_PAREDE.firme)
    const lugar = noLugarValido(desenho, cx)
    if (lugar === null) continue
    if (lugar === desenho) return menor
    const andada = { ...menor, x: menor.x + lugar.x - desenho.x, y: menor.y + lugar.y - desenho.y }
    if (posicaoValida(andada, daPegada).ok) return andada
  }
  return p
}

/**
 * A conferência final no mundo, na ordem do arranjo: cada peça firme confere com as paredes, as portas, o contorno, as
 * peças já aceitas e os objetos que ficam (`fixos`); anda o que a conferência pede ou sai. A de chão confere só o desenho
 * com as paredes (24/12/2026): o tapete, a horta e o canteiro ficavam por cima do muro. `tudoPeloDesenho` = na casa
 * dividida, nem o que as salas aprovadas põem na parede de propósito passa.
 * Devolve as aceitas (com a posição andada) e quantas saíram.
 */
export function conferirNoMundo(grade: GradeDaSala, pecas: readonly PecaPosta[], chao: readonly boolean[], fixos: readonly RetanguloGirado[] = [], tudoPeloDesenho = false): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const cx = contextoDaGrade(grade)
  if (cx === null && fixos.length === 0) return { pecas: [...pecas], recusadas: [] }
  const aceitas: PecaPosta[] = []
  const recusadas: PecaPosta[] = []
  const barram: RetanguloGirado[] = [...fixos]
  const paredes = paredesDoDesenho(grade)
  pecas.forEach((p, k) => {
    const pelaPegada = !tudoPeloDesenho && NA_PAREDE_DE_PROPOSITO.has(p.tipo)
    if (chao[k]) {
      const noChao = paredes === null || pelaPegada ? p : chaoPeloDesenho(p, paredes)
      if (noChao === null) recusadas.push(p)
      else aceitas.push(noChao)
      return
    }
    const outras = ehMovelDeCimaDaMesa(p.tipo) ? [] : barram
    const contexto: ContextoDaPosicao = { paredes: cx?.paredes ?? [], portas: cx?.portas ?? [], lado: grade.lado, ...(cx?.sala === undefined ? {} : { sala: cx.sala }), outras }
    const lugar = lugarSemSairDaParede(p, contexto)
    if (lugar === null) {
      recusadas.push(p)
      return
    }
    const naPegada = lugar.x === p.x && lugar.y === p.y ? p : { ...p, x: lugar.x, y: lugar.y }
    const posta = paredes === null || pelaPegada || ehMovelDeCimaDaMesa(p.tipo) ? naPegada : firmePeloDesenho(naPegada, paredes, contexto)
    aceitas.push(posta)
    if (barra(posta, chao[k])) barram.push(posta)
  })
  return { pecas: aceitas, recusadas }
}
