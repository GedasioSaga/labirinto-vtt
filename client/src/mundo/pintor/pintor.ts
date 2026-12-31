/**
 * O PINTOR: pinta qualquer pedaço do mundo em qualquer aproximação, num dos seis estilos. Trabalha por azulejos, então o
 * desenho é refeito no tamanho certo a cada nível e nunca borra. É o mesmo código na tela do mestre, na da jogadora e na
 * imagem grande de exportar.
 */
import type { EstiloDoMundo, LigaDoMundo, PecaDaFolha, TipoDeLugar } from '../../types/mapa/mundo'
import type { Mundo, Reino } from '../../regras/mundo/tipos'
import { ALT, GROSSA, LARG, type Ruido, acaso, contornos, cortarCantos, criarRuido, entre } from '../../regras/mundo/base'
import { larguraEm } from '../../regras/mundo/agua'
import { type Caixa, DETALHE, NIVEIS, type Rotulo, fazerRotulos } from '../../regras/mundo/rotulos'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { pintarPlanta } from './arvores'
import { pintarMarco, veleiro } from './castelos'
import { type Base, type Grao, type Pronto, fazerGrao, fazerRiscos, pintarBase, prepararMundo, sombrear } from './chao'
import { type Pincel, clarear, css, escurecer, novaTela, pincelDe, rgb } from './cores'
import { fazerEnfeites } from './enfeites'
import { ESTILOS, VISUAL_DO_TEMA } from './estilos'
import { desenharBrasao, desenharIcone } from './icones'
import { escrever, fonte, linhasDaGrade, pintarEscala, pintarLegenda, pintarMoldura, pintarRosa, pintarTitulo } from './pecas'
import { ROCHAS, pintarMontanha } from './serra'
import { desenharCratera, desenharFuracao, desenharMonstro, desenharRedemoinho, serraDePena, simbolo } from './soltos'
import type { Carimbo, Enfeite, Escrito, EstiloDoPintor, FormaDeSerra, JeitoDasCasas } from './tipos'

/** O que está ligado na folha. `semPecas`: título, legenda, rosa e escala vão numa folha à parte, por cima do papel em branco. */
export type LigasDoPintor = Record<LigaDoMundo, boolean> & { semPecas?: boolean }
/** O brasão próprio de cada reino, pelo número dele. */
export type FotosDosReinos = Record<number, ImageBitmap>
interface Pedaco { q: number[]; c: Caixa }
interface Cume { x: number; y: number; nome: string }
/** Os traços do mundo já em caminho de desenho: servem a todos os azulejos. */
interface Vetores {
  costa: Path2D
  beira: Pedaco[]
  linhas: Pedaco[][]
  rios: Path2D
  rioBorda: Path2D
  reais: Path2D
  trilhas: Path2D
  rotas: Path2D
  fronteiras: Path2D
  areas: Map<number, Path2D>
  caixas: Map<number, Caixa>
  degraus?: Path2D[]
  cumes?: Cume[][]
}
type Dentro = (x0: number, y0: number, x1: number, y1: number) => boolean
const PECAS: readonly PecaDaFolha[] = ['titulo', 'legenda', 'rosa', 'escala']
const ESCRITOS: readonly Escrito[] = ['reino', 'mar', 'serra', 'regiao', 'rio']
const ROCAS: Partial<Record<TipoDeLugar, number>> = { capital: 22, cidade: 14, porto: 7, vila: 4 }
const TAMANHO_DO_SIMBOLO: Partial<Record<TipoDeLugar, number>> = { capital: 5.4, cidade: 3.7, porto: 3.7, fortaleza: 3.9, vila: 2.4 }
const NADA: Caixa = [1e9, 1e9, -1e9, -1e9]
const juntarCaixas = (l: readonly Caixa[]): Caixa => l.reduce((m, c): Caixa => [Math.min(m[0], c[0]), Math.min(m[1], c[1]), Math.max(m[2], c[2]), Math.max(m[3], c[3])], NADA)

export type Pintor = ReturnType<typeof criarPintor>
export function criarPintor() {
  let mundo: Mundo, pronto: Pronto, estilo: EstiloDoPintor, op: LigasDoPintor, base: Base, vetores: Vetores, r: Ruido
  let enfeites: Enfeite[] = [], rotulos: Rotulo[][] = [], imagens: FotosDosReinos = {}, baseVelha = true, temMundo = false
  const carimbos = new Map<string, Carimbo>(), graos: Partial<Record<Grao | 'riscos', OffscreenCanvas>> = {}
  const emCaminho = (listas: readonly ArrayLike<number>[], fechado = false): Path2D => { const c = new Path2D(); for (const a of listas) { c.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]); if (fechado) c.closePath() } return c }
  const fita = (pts: ArrayLike<number>, larg: (i: number) => number): number[] => { const n = pts.length / 2, c: number[] = [], v: [number, number][] = []; for (let i = 0; i < n; i += 1) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = pts[2 * b] - pts[2 * a], dy = pts[2 * b + 1] - pts[2 * a + 1], d = Math.hypot(dx, dy) || 1, l = larg(i) / 2; c.push(pts[2 * i] - dy / d * l, pts[2 * i + 1] + dx / d * l); v.push([pts[2 * i] + dy / d * l, pts[2 * i + 1] - dx / d * l]) } for (const [x, y] of v.reverse()) c.push(x, y); return c }

  /** Traço comprido cortado em pedaços: cada azulejo só risca o que passa por ele. */
  const emPedacos = (listas: readonly ArrayLike<number>[], fechado: boolean): Pedaco[] => { const l: Pedaco[] = [], P = 48; for (const a of listas) { const n = a.length / 2; for (let i = 0; i < (fechado ? n : n - 1); i += P) { const q: number[] = []; for (let j = i; j <= Math.min(i + P, fechado ? n : n - 1); j += 1) q.push(a[2 * (j % n)], a[2 * (j % n) + 1]); l.push({ q, c: caixaDe(q, 0) }) } } return l }
  const perto = (l: readonly Pedaco[], v: Caixa, f: number): Path2D => { const c = new Path2D(); for (const { q, c: b } of l) if (b[0] < v[2] + f && b[2] > v[0] - f && b[1] < v[3] + f && b[3] > v[1] - f) { c.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]) } return c }

  /** `soNomes`: o chão é o mesmo, então a pintura pronta continua valendo. */
  function trocarMundo(novo: Mundo, soNomes = false): void {
    if (soNomes && temMundo) { mundo = novo; vetores.cumes = undefined; if (estilo.base === 'tema') baseVelha = true; for (const q of novo.reinos.lista) q.corTema = VISUAL_DO_TEMA[q.tema].chao[1]; return }
    temMundo = true; mundo = novo; r = criarRuido(novo.semente ^ 0x99); pronto = prepararMundo(novo)
    const rios = novo.rios.map((q) => fita(q.pts, (i) => larguraEm(q, i))), rioB = novo.rios.map((q) => fita(q.pts, (i) => larguraEm(q, i) + 1.5))
    vetores = {
      costa: emCaminho(novo.costa, true), beira: emPedacos(novo.costa, true), linhas: pronto.linhas.map((l) => emPedacos(l, true)), rios: emCaminho(rios, true), rioBorda: emCaminho(rioB, true),
      reais: emCaminho(novo.estradas.filter((e) => e.tipo === 'real').map((e) => e.pts)), trilhas: emCaminho(novo.estradas.filter((e) => e.tipo !== 'real').map((e) => e.pts)), rotas: emCaminho(novo.rotas.map((q) => q.pts)),
      fronteiras: emCaminho(novo.reinos.linhas.map((l) => l.pts)), areas: new Map(novo.reinos.areas.map((a) => [a.id, emCaminho(a.aneis, true)])), caixas: new Map(novo.reinos.areas.map((a) => [a.id, juntarCaixas(a.aneis.map((p) => caixaDe(p, 12)))])),
    }
    for (const q of novo.reinos.lista) q.corTema = VISUAL_DO_TEMA[q.tema].chao[1]
    baseVelha = true
  }
  function trocarEstilo(id: EstiloDoMundo, ligas: LigasDoPintor, fotos: FotosDosReinos = {}): void {
    if (estilo !== ESTILOS[id] || baseVelha) base = pintarBase(mundo, pronto, ESTILOS[id])
    baseVelha = false; estilo = ESTILOS[id]; op = ligas; imagens = fotos
    if (estilo.degraus && !vetores.degraus) vetores.degraus = estilo.degraus.slice(1).map(([m]) => emCaminho(contornos(mundo.altura, GROSSA.w, GROSSA.h, m, GROSSA.passo).map((a) => cortarCantos(a, 2, true)), true))
    enfeites = fazerEnfeites(mundo, estilo, op); rotulos = []; vetores.cumes = undefined
  }
  const caixas = (): Caixa[] => PECAS.filter((id) => op[id] && (id !== 'rosa' || estilo.rosa)).map((id): Caixa => { const p = mundo.pecas[id]; return [p.x, p.y, p.x + p.w, p.y + p.h] })
  function rotulosDo(nivel: number): Rotulo[] {
    if (!rotulos[nivel]) rotulos[nivel] = op.nomes ? fazerRotulos(mundo, { nomes: { reino: true, lugar: true, mar: true, terra: true, rio: true }, letra: estilo.letra, maiusculas: estilo.maiusculas, tamanho: estilo.tamanho, icones: Boolean(estilo.icones), pontos: estilo.marcos !== 'desenho', brasoes: op.brasoes && !estilo.icones }, nivel, caixas()) : []
    return rotulos[nivel]
  }
  const carimbo = (chave: string, fazer: () => Carimbo): Carimbo => { let c = carimbos.get(chave); if (!c) { if (carimbos.size > 1800) carimbos.clear(); c = fazer(); carimbos.set(chave, c) } return c }
  const grao = (t: Grao | 'riscos'): OffscreenCanvas => (graos[t] ||= t === 'riscos' ? fazerRiscos() : fazerGrao(t))

  /** Pinta o pedaço que começa em (ox, oy), em `u`, numa tela de L por A pixels. */
  function pintar(ox: number, oy: number, L: number, A: number, nivel: number, escala = NIVEIS[nivel]): OffscreenCanvas {
    const tela = novaTela(L, A), g: Pincel = pincelDe(tela), M = estilo.mar
    const noMundo = (q: Pincel = g): void => q.setTransform(escala, 0, 0, escala, -ox * escala, -oy * escala), naTela = (q: Pincel = g): void => q.setTransform(1, 0, 0, 1, 0, 0)
    const ver: Caixa = [ox, oy, ox + L / escala, oy + A / escala], dentro: Dentro = (x0, y0, x1, y1) => x0 < ver[2] && x1 > ver[0] && y0 < ver[3] && y1 > ver[1]
    const encher = (t: OffscreenCanvas, q: Pincel = g): void => { naTela(q); q.save(); q.globalAlpha = estilo.bonito || estilo.base === 'papel' || estilo.natural ? 1 : 0.4; const p = q.createPattern(t, 'repeat') ?? 'transparent', dx = ((-ox * escala) % t.width), dy = ((-oy * escala) % t.height); q.translate(dx, dy); q.fillStyle = p; q.fillRect(-t.width, -t.height, L + 2 * t.width, A + 2 * t.height); q.restore() }
    /** Deixa só o que está dentro da forma. */
    const aparar = (q: Pincel, forma: Path2D): void => { const m = novaTela(L, A), c = pincelDe(m); noMundo(c); c.fill(forma, 'evenodd'); naTela(q); q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0); q.globalCompositeOperation = 'source-over' }
    const costa = perto(vetores.beira, ver, 40), linhas = vetores.linhas.map((l) => perto(l, ver, 4))
    // Recorte com costa comprida pesa a cada traço: o que é de cada reino vai solto numa folha à parte e é aparado uma vez.
    const porReino = (alvo: Pincel, f: (c: Pincel, q: Reino, area: Path2D) => void): void => {
      const folha = novaTela(L, A), c = pincelDe(folha)
      naTela(alvo)
      for (const q of mundo.reinos.lista) {
        const area = vetores.areas.get(q.id), b = vetores.caixas.get(q.id)
        if (!area || !b || !dentro(...b)) continue
        // Só o pedaço do azulejo que o reino toca é limpo, aparado e copiado.
        const x = Math.max(0, Math.floor((b[0] - ox) * escala)), y = Math.max(0, Math.floor((b[1] - oy) * escala)), w = Math.min(L, Math.ceil((b[2] - ox) * escala)) - x, h = Math.min(A, Math.ceil((b[3] - oy) * escala)) - y
        if (w <= 0 || h <= 0) continue
        c.save(); naTela(c); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.clearRect(x, y, w, h); noMundo(c); f(c, q, area)
        aparar(c, area); c.restore(); alvo.drawImage(folha, x, y, w, h, x, y, w, h)
      }
      noMundo(alvo)
    }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'

    const pintarTerra = (g: Pincel): void => {
      noMundo(g); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
      const { degraus } = estilo, { reinos } = base
      if (degraus) { g.fillStyle = degraus[0][1]; g.fillRect(ver[0], ver[1], ver[2] - ver[0], ver[3] - ver[1]); vetores.degraus?.forEach((c, i) => { g.fillStyle = degraus[i + 1][1]; g.fill(c, 'evenodd'); g.strokeStyle = 'rgba(110,78,40,0.32)'; g.lineWidth = 0.45; g.stroke(c) }) }
      else g.drawImage(base.terra, 0, 0, LARG, ALT)
      if (estilo.base === 'reino') for (const q of mundo.reinos.lista) { const area = vetores.areas.get(q.id); if (!area) continue; g.fillStyle = q.cor; g.fill(area, 'evenodd'); g.strokeStyle = q.cor; g.lineWidth = 1.4; g.stroke(area) }
      if (reinos) porReino(g, (c, q) => { const t = reinos.get(q.id); if (t && dentro(t.x, t.y, t.x + t.w, t.y + t.h)) c.drawImage(t.tela, t.x, t.y, t.w, t.h) })
      if (estilo.matas === 'mancha' && op.matas) manchasDeMata(g, ver, escala)
      if (op.papel) { encher(grao(estilo.base === 'papel' ? 'papel' : 'tinta'), g); noMundo(g) }
      if (op.serras && (estilo.relevo === 'sombra' || estilo.relevo === 'suave' || estilo.relevo === 'desenhado')) { const s = sombrear(mundo, r, ox, oy, L, A, escala, { sombra: estilo.natural ? 0.74 : 0.92, suave: 0.4, desenhado: 0.24 }[estilo.relevo]); naTela(g); g.drawImage(s, 0, 0, s.width * (escala > 2 ? 2 : 1), s.height * (escala > 2 ? 2 : 1)); noMundo(g) }
      if (estilo.faixaDeReino) porReino(g, (c, q, area) => { c.strokeStyle = css(escurecer(rgb(q.cor), 0.32), 0.42); c.lineWidth = 11; c.stroke(area) })
      if (estilo.bonito && op.rocas) plantacoes(g, dentro)
      if (mundo.canion && dentro(...caixaDe(mundo.canion.pts, 30))) desenharCanion(g)
      if (estilo.rioBorda) { g.fillStyle = estilo.rioBorda; g.globalAlpha = 0.8; g.fill(vetores.rioBorda); g.globalAlpha = 1 }
      g.fillStyle = estilo.rio; g.fill(vetores.rios)
      if (estilo.brilhoDeReino) porReino(g, (c, q, area) => { const cor = rgb(VISUAL_DO_TEMA[q.tema].borda); c.lineJoin = 'round'; for (const [l, a] of [[17, 0.13], [10, 0.22], [5, 0.5], [2.4, 0.95]]) { c.strokeStyle = css(cor, a); c.lineWidth = l; c.stroke(area); c.stroke(costa) } })
      else if (op.fronteiras && estilo.fronteira) { g.lineCap = 'round'; g.lineJoin = 'round'; if (estilo.natural) { g.strokeStyle = estilo.fronteira; g.lineWidth = 2; g.stroke(vetores.fronteiras) } else if (estilo.base === 'altitude') { g.strokeStyle = css(rgb(estilo.fronteira), 0.35); g.lineWidth = 5.5; g.stroke(vetores.fronteiras); g.strokeStyle = estilo.fronteira; g.lineWidth = 1.3; g.setLineDash([7, 2.5, 1.5, 2.5]); g.stroke(vetores.fronteiras) } else if (estilo.base === 'reino') { g.strokeStyle = estilo.fronteira; g.lineWidth = 1.3; g.stroke(vetores.fronteiras) } else { g.strokeStyle = 'rgba(34,24,14,0.7)'; g.lineWidth = 2.9; g.setLineDash([3.4, 4]); g.stroke(vetores.fronteiras); g.strokeStyle = estilo.fronteira; g.lineWidth = 1.7; g.stroke(vetores.fronteiras) } g.setLineDash([]) }
      if (op.estradas) { g.lineCap = 'round'; g.lineJoin = 'round'; if (estilo.estradaBorda) { g.strokeStyle = css(rgb(estilo.estradaBorda), 0.65); g.lineWidth = 2.5; g.stroke(vetores.reais) } g.strokeStyle = estilo.estrada; g.lineWidth = estilo.bonito ? 1.5 : 1.15; if (estilo.base === 'papel') g.setLineDash([4, 2.6]); g.stroke(vetores.reais); if (DETALHE[nivel] >= 1 || estilo.base === 'altitude') { g.lineWidth = 0.85; g.setLineDash([2.4, 2.2]); g.stroke(vetores.trilhas) } g.setLineDash([]) }
      aparar(g, vetores.costa)
    }

    // MAR
    noMundo(); g.drawImage(base.mar, 0, 0, LARG, ALT)
    if (op.brilho && estilo.bonito) { g.lineJoin = 'round'; for (const [l, a] of [[34, 0.07], [20, 0.1], [11, 0.16], [5, 0.34]]) { g.strokeStyle = css(rgb(M.beira), a); g.lineWidth = l; g.stroke(costa) } }
    if (op.papel) encher(grao(estilo.base === 'papel' ? 'papel' : 'tinta'))
    noMundo()
    if (op.brilho && !estilo.linhasDaCosta) linhas.slice(0, 3).forEach((l, i) => { g.strokeStyle = css(rgb(M.beira), [0.42, 0.24, 0.13][i]); g.lineWidth = 0.9; g.stroke(l) })
    if (estilo.linhasDaCosta && op.brilho) linhas.forEach((l, i) => { g.strokeStyle = css(rgb(estilo.costa || '#2a211a'), [0.62, 0.52, 0.44, 0.36, 0.28, 0.2][i]); g.lineWidth = Math.max(0.55, 0.9 / escala); g.setLineDash(i < 2 ? [] : [[5, 2.4], [3.4, 3], [2.2, 3.4], [1.2, 3.8]][i - 2]); g.stroke(l) })
    g.setLineDash([])
    for (const c of mundo.crateras) if (dentro(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r)) desenharCratera(g, c, estilo)
    if (estilo.grade || op.grade) { g.strokeStyle = estilo.base === 'papel' ? 'rgba(90,58,32,0.35)' : estilo.bonito ? 'rgba(200,220,220,0.16)' : 'rgba(30,60,80,0.35)'; g.lineWidth = 0.9; g.beginPath(); for (const l of linhasDaGrade(mundo)) if (l.lat) { g.moveTo(0, l.y); g.lineTo(LARG, l.y) } else { g.moveTo(l.x, 0); g.lineTo(l.x, ALT) } g.stroke() }
    if (op.rotas && mundo.rotas.length) { g.strokeStyle = css(rgb(estilo.rota), 0.75); g.lineWidth = 1.15; g.setLineDash([5, 4]); g.stroke(vetores.rotas); g.setLineDash([]) }
    for (const c of mundo.redemoinho) if (dentro(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r)) desenharRedemoinho(g, c, estilo, mundo.semente)
    for (const c of mundo.furacao) if (dentro(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r)) desenharFuracao(g, c, estilo)

    // PENHASCO: a sombra da costa descida em pedra, com riscos que caem. Só aparece onde a terra dá as costas para o norte.
    if (estilo.penhasco) {
      const alto = Math.max(2, Math.round(estilo.penhasco * escala)), H = A + alto, m = novaTela(L, H), q = pincelDe(m)
      q.setTransform(escala, 0, 0, escala, -ox * escala, -oy * escala + alto); q.fillStyle = '#000'; q.fill(vetores.costa, 'evenodd'); naTela(q)
      let feito = 0
      while (feito < alto) { const d = Math.min(feito + 1, alto - feito), c = novaTela(L, H); pincelDe(c).drawImage(m, 0, 0); q.drawImage(c, 0, d); feito += d }
      q.globalCompositeOperation = 'source-in'; q.fillStyle = '#5f5043'; q.fillRect(0, 0, L, H); q.globalCompositeOperation = 'source-atop'
      q.save(); q.setTransform(escala * 0.24, 0, 0, alto / 96, 0, 0); q.fillStyle = q.createPattern(grao('riscos'), 'repeat') ?? 'transparent'; q.translate((-ox / 0.24) % 1024, 0); q.globalAlpha = 0.8; q.fillRect(-1024, 0, L / (escala * 0.24) + 2048, H * 96 / alto + 96); q.restore()
      // O pé mais escuro e molhado, e a espuma na linha da água.
      noMundo(); g.lineJoin = 'round'; g.save(); g.translate(0, estilo.penhasco); g.strokeStyle = css(rgb(M.beira), 0.75); g.lineWidth = 2.6; g.stroke(costa); g.restore()
      naTela(); g.drawImage(m, 0, 0, L, A, 0, 0, L, A); g.save(); noMundo(); g.translate(0, estilo.penhasco); g.strokeStyle = 'rgba(16,12,16,0.5)'; g.lineWidth = 2.2; g.restore()
    }

    // TERRA: tudo o que é do chão vai solto numa folha e a costa recorta uma vez só, no fim.
    const chao = novaTela(L, A)
    pintarTerra(pincelDe(chao))
    naTela(); g.drawImage(chao, 0, 0)
    noMundo(); g.lineJoin = 'round'
    if (estilo.costa) { g.strokeStyle = estilo.costa; g.lineWidth = estilo.base === 'papel' ? 1.7 : estilo.natural ? 0.7 : 1.15; g.stroke(costa) } else { g.strokeStyle = 'rgba(28,24,18,0.55)'; g.lineWidth = 1; g.stroke(costa); g.save(); g.translate(0, 0.7); g.clip(vetores.costa, 'evenodd'); g.strokeStyle = 'rgba(255,246,214,0.34)'; g.lineWidth = 1.5; g.stroke(costa); g.restore() }
    if (estilo.penhasco) quedas(g, dentro)

    // UM A UM
    naTela(); pintarEnfeites(g, ver, ox, oy, escala, nivel)
    // LETREIRO E PEÇAS
    noMundo(); escreverNomes(g, rotulosDo(Math.min(nivel, NIVEIS.length - 1)), dentro)
    if (!op.semPecas) pintarPecas(g, escala)
    return tela
  }
  /** Moldura, título, legenda, rosa e escala. Na tela da jogadora elas ficam por cima do papel em branco, numa folha só delas. */
  function pintarPecas(g: Pincel, escala: number): void {
    if (op.moldura) pintarMoldura(g, estilo, mundo)
    if (op.titulo) pintarTitulo(g, estilo, mundo)
    if (op.legenda) pintarLegenda(g, estilo, mundo, (q, id, x, y, t) => { if (estilo.marcos === 'desenho') { const c = marco(id, 3, t * 1.7 * escala, 'comum'); q.drawImage(c.tela, x - t * 0.8, y - t * 0.95, t * 1.6, t * 1.6) } else simbolo(q, estilo, id, x, y, t * 0.42) })
    if (op.rosa && estilo.rosa) pintarRosa(g, estilo, mundo)
    if (op.escala) pintarEscala(g, estilo, mundo)
  }
  /** `noPapel`: as peças da folha da jogadora, a tinta, porque lá o que sobra é papel em branco. Os sinais continuam os do mapa. */
  function folhaDasPecas(escala: number, noPapel: boolean): OffscreenCanvas { const t = novaTela(Math.round(LARG * escala), Math.round(ALT * escala)), g = pincelDe(t), antes = estilo; g.scale(escala, escala); if (noPapel) estilo = { ...ESTILOS.pergaminho, marcos: antes.marcos, icones: antes.icones }; pintarPecas(g, escala); estilo = antes; return t }
  function caixaDe(p: ArrayLike<number>, f: number): Caixa { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]) } return [a - f, b - f, c + f, d + f] }
  const marco = (forma: TipoDeLugar, v: number, larg: number, cor: JeitoDasCasas): Carimbo => { const t = Math.max(6, Math.round(larg)); return carimbo(`m${forma}${v}${t}${cor}`, () => pintarMarco(forma, v + 1, Math.min(t, 640), cor)) }

  function pintarEnfeites(g: Pincel, ver: Caixa, ox: number, oy: number, escala: number, nivel: number): void {
    let a = 0, b = enfeites.length
    while (a < b) { const m = (a + b) >> 1; if (enfeites[m].y < ver[1] - 24) a = m + 1; else b = m }
    for (let i = a; i < enfeites.length; i += 1) {
      const e = enfeites[i]
      if (e.y > ver[3] + 120) break
      const M = e.tam * 0.75
      if (e.x + M < ver[0] || e.x - M > ver[2]) continue
      const x = (e.x - ox) * escala, y = (e.y - oy) * escala
      if (e.t === 'planta') {
        const t = Math.max(4, Math.round(e.tam * escala * (escala < 1 ? 2 : 1) / (e.tam > 14 ? 3 : 1)) * (e.tam > 14 ? 3 : 1) / (escala < 1 ? 2 : 1))
        const c = carimbo(`p${e.forma}${e.v}${t}${e.cor}${e.tom}`, () => { const k = rgb(e.cor); return pintarPlanta(e.forma, e.v + 1, Math.min(420, t), e.tom === 0 ? escurecer(k, 0.16) : e.tom === 2 ? clarear(k, 0.1) : k) })
        g.drawImage(c.tela, x - t / 2, y - t * 0.82, t, t)
      } else if (e.t === 'serra' || e.t === 'cone') {
        if (estilo.relevo === 'pena') { serraDePena(g, x, y, e.tam * escala * 0.72, e.v, e.forma, estilo); continue }
        if (e.forma === 'vulcao' && estilo.base === 'altitude') { g.fillStyle = '#b32a22'; g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 9, y + 4); g.lineTo(x - 9, y + 4); g.closePath(); g.fill(); g.stroke(); continue }
        const forma: FormaDeSerra = e.forma, papel = estilo.base === 'papel', T = e.forma === 'vulcao', larg = Math.max(12, Math.round(e.tam * escala / 4) * 4), real = Math.min(larg, 760)
        const cor = papel ? 'papel' : e.cor, c = carimbo(`s${e.forma}${e.v}${real}${cor}`, () => pintarMontanha(forma, e.v, real, ROCHAS[cor], { lava: e.lava && !papel, alto: T ? 0.46 : e.forma === 'colina' ? 0.6 : 0.47 }))
        const z = larg / real; g.drawImage(c.tela, x - larg / 2, y - c.pe * z, c.w * z, c.h * z)
        if (T) fumaca(g, x + larg * 0.02, y - c.pe * z + larg * 0.14, larg)
      } else if (e.t === 'lugar') {
        if (e.nivel > DETALHE[nivel]) continue
        if (estilo.marcos === 'desenho') { const t = e.tam * escala, c = marco(e.forma, e.v, t, e.cor); g.drawImage(c.tela, x - t / 2, y - t * 0.84, t, t) }
        else { g.save(); g.translate(x, y); const z = Math.max(1, Math.min(escala * 1.12, 2.4)); simbolo(g, estilo, e.forma, 0, 0, (TAMANHO_DO_SIMBOLO[e.forma] ?? 3.4) * z); g.restore() }
      } else if (e.t === 'navio') { g.save(); if (!estilo.bonito && !estilo.natural) g.globalAlpha = 0.8; veleiro(g, x, y, e.tam * escala); g.restore() } else desenharMonstro(g, x, y, e.tam * escala, estilo)
    }
    if (estilo.cotas) for (const c of cumes(nivel)) { const x = (c.x - ox) * escala, y = (c.y - oy) * escala; if (x < -60 || y < -20 || x > (ver[2] - ver[0]) * escala + 60 || y > (ver[3] - ver[1]) * escala + 20) continue; g.fillStyle = '#33241c'; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y + 2); g.lineTo(x - 4, y + 2); g.fill(); g.font = fonte('atlas', 10); g.textAlign = 'left'; g.fillText(c.nome, x + 7, y + 2.5) }
  }
  /** Os picos mais altos, afastados entre si e longe dos outros nomes, com a altura em metros. */
  function cumes(nivel: number): Cume[] {
    vetores.cumes ||= []
    if (vetores.cumes[nivel]) return vetores.cumes[nivel]
    const c: [number, number][] = [], w = GROSSA.w, larg = 46 / NIVEIS[nivel], nomes = rotulosDo(nivel).flatMap((q) => q.caixas).concat(caixas())
    for (let k = 0; k < mundo.altura.length; k += 1) if (mundo.serra[k] > 0.5) c.push([mundo.altura[k], k])
    c.sort((a, b) => b[0] - a[0])
    const l: Cume[] = []
    for (const [m, k] of c) {
      const x = (k % w + 0.5) * 6, y = (Math.floor(k / w) + 0.5) * 6
      if (l.length >= 26) break
      if (l.every((q) => Math.hypot(q.x - x, q.y - y) > 95) && nomes.every((n) => n[2] < x - 6 || n[0] > x + larg + 8 || n[3] < y - 8 || n[1] > y + 6)) l.push({ x, y, nome: `${Math.round(m / 10) * 10} m` })
    }
    vetores.cumes[nivel] = l
    return l
  }
  function fumaca(g: Pincel, x: number, y: number, t: number): void {
    g.save()
    for (let i = 0; i < 9; i += 1) { const u = i / 8, a = x + t * (0.05 + u * u * 0.42) + Math.sin(i * 1.7) * t * 0.02, b = y - t * u * 0.42, q = t * (0.035 + u * 0.085), f = g.createRadialGradient(a - q * 0.3, b - q * 0.3, 0, a, b, q); f.addColorStop(0, `rgba(150,138,134,${0.62 * (1 - u * 0.75)})`); f.addColorStop(1, 'rgba(66,56,58,0)'); g.fillStyle = f; g.beginPath(); g.arc(a, b, q, 0, 6.29); g.fill() }
    g.restore()
  }

  /** Roças em volta das cidades: tiras de trigo e verde, viradas para lados diferentes. */
  function plantacoes(g: Pincel, dentro: Dentro): void {
    for (const l of mundo.lugares) {
      const n = ROCAS[l.tipo]
      if (!n || ![4, 5, 6].includes(l.bioma) || (estilo.base === 'tema' && !['mata', 'luz', 'flor', 'lama'].includes(mundo.reinos.lista.find((q) => q.id === l.reino)?.tema ?? '')) || !dentro(l.x - 90, l.y - 70, l.x + 90, l.y + 70)) continue
      const R = TIPOS_DE_LUGAR[l.tipo].raio, w = GROSSA.w
      for (let i = 0; i < n; i += 1) {
        const a = acaso(l.semente, i, 1) * 6.28, d = R * (0.75 + acaso(l.semente, i, 2) * 0.85), x = l.x + Math.cos(a) * d * 1.2, y = l.y + Math.sin(a) * d * 0.75, k = Math.floor(y / 6) * w + Math.floor(x / 6)
        if (!mundo.terra[k] || mundo.terra[k] < 9 || mundo.serra[k] > 0.12) continue
        const cor = rgb(['#d2b455', '#bcae4c', '#93a448', '#dcc06c', '#7f9640'][Math.floor(acaso(l.semente, i, 3) * 5)]), t = 6 + acaso(l.semente, i, 4) * 6, giro = Math.round(acaso(l.semente, i, 5) * 3) * 0.5 - 0.6
        g.save(); g.translate(x, y); g.transform(1, 0, giro * 0.5, 0.62, 0, 0); g.fillStyle = css(cor, 0.9); g.fillRect(-t, -t * 0.7, 2 * t, 1.4 * t); g.strokeStyle = css(escurecer(cor, 0.4), 0.55); g.lineWidth = 0.5; g.beginPath(); for (let j = -3; j <= 3; j += 1) { g.moveTo(-t, j * t * 0.21); g.lineTo(t, j * t * 0.21) } g.stroke(); g.strokeStyle = 'rgba(48,52,24,0.6)'; g.lineWidth = 0.8; g.strokeRect(-t, -t * 0.7, 2 * t, 1.4 * t); g.restore()
      }
    }
  }
  function desenharCanion(g: Pincel): void {
    if (!mundo.canion) return
    const { pts, largura } = mundo.canion, n = pts.length / 2, forma = (f: number, dy: number, k: number) => { const c = cortarCantos(new Float32Array(fita(pts, (i) => { const u = i / (n - 1), p = Math.sin(Math.PI * entre(u, 0.02, 0.98)) ** 0.5; return largura * f * p * (0.8 + 0.55 * r.fbm(pts[2 * i] / 15 + k, pts[2 * i + 1] / 15, 3) * 1.6 + 0.25) })), 2, true); g.beginPath(); for (let i = 0; i < c.length; i += 2) if (i) g.lineTo(c[i], c[i + 1] + dy); else g.moveTo(c[i], c[i + 1] + dy); g.closePath() }
    const claro = estilo.base === 'papel' ? ['#b5976a', '#7d6242', '#4e3a26'] : estilo.base === 'altitude' || estilo.base === 'reino' ? ['#e2cfa4', '#c9ab78', '#a07f52'] : ['#e3ab6c', '#a8622f', '#5b2f1c']
    g.lineJoin = 'round'
    forma(2.5, 0, 1); g.fillStyle = claro[0]; g.fill(); g.strokeStyle = css(rgb(claro[2]), 0.75); g.lineWidth = 0.9; g.stroke()
    forma(1.75, 2, 4); g.fillStyle = claro[1]; g.fill(); g.stroke(); forma(1, 3.2, 7); g.fillStyle = claro[2]; g.fill()
  }
  /** Mata vista do alto: massa escura de copas, com beira miúda e sombra embaixo à direita. */
  function manchasDeMata(g: Pincel, ver: Caixa, escala: number): void {
    const cores = estilo.mata
    if (!cores) return
    const passo = 5.4, x0 = Math.floor(ver[0] / passo) - 2, y0 = Math.floor(ver[1] / passo) - 2, x1 = Math.ceil(ver[2] / passo) + 2, y1 = Math.ceil(ver[3] / passo) + 2, w = GROSSA.w, dens = [0, 0, 0.04, 0.66, 0.62, 0.1, 0.12, 0, 0.9, 0.42, 0.88, 0], grupos = new Map<number, number[]>()
    for (let j = Math.max(0, y0); j < Math.min(ALT / passo, y1); j += 1) for (let i = Math.max(0, x0); i < Math.min(LARG / passo, x1); i += 1) {
      const x = (i + acaso(mundo.semente, i, j) * 0.9) * passo, y = (j + acaso(mundo.semente, i + 5000, j) * 0.9) * passo, k = Math.floor(entre(y, 0, ALT - 1) / 6) * w + Math.floor(entre(x, 0, LARG - 1) / 6), b = mundo.bioma[k]
      if (!dens[b] || mundo.serra[k] > 0.55 || r.fbm(x / 74, y / 74, 4) * 0.95 + 0.5 < 1 - dens[b]) continue
      if (!grupos.has(b)) grupos.set(b, [])
      grupos.get(b)?.push(x, y, 2.9 + acaso(mundo.semente, i, j + 7000) * 2.1)
    }
    const T = 12, z = 3 * Math.max(1, Math.round(escala)), copa = (b: number): Carimbo => carimbo(`c${b}${z}`, () => { const q = novaTela(T * z, T * z), c = pincelDe(q), k = rgb(cores[b]); c.scale(z, z); for (const [x, y, f, cor, al] of [[7, 7.2, 4.1, escurecer(k, 0.5), 0.5], [6, 6, 3.8, k, 1], [5.1, 5, 1.9, clarear(k, 0.16), 0.55]] as const) { c.fillStyle = css(cor, al); c.beginPath(); c.arc(x, y, f, 0, 6.29); c.fill() } return { tela: q, w: T * z, h: T * z, pe: 0 } })
    for (const [b, l] of grupos) { const q = copa(b).tela; for (let i = 0; i < l.length; i += 3) { const t = l[i + 2] * 3.1; g.drawImage(q, l[i] - t / 2, l[i + 1] - t / 2, t, t) } }
  }
  /** Rio que chega ao mar por cima do penhasco cai em cachoeira. */
  function quedas(g: Pincel, dentro: Dentro): void {
    for (const q of mundo.rios) {
      if (!q.foz || q.vazao < mundo.corte * 1.5) continue
      const n = q.pts.length
      let i = n - 4
      while (i > n - 60 && i > 2) { const k = Math.floor(q.pts[i + 1] / 2) * (LARG / 2) + Math.floor(q.pts[i] / 2); if (mundo.nota[k] > 0) break; i -= 2 }
      const x = q.pts[i], y = q.pts[i + 1], k2 = Math.floor((y + 5) / 2) * (LARG / 2) + Math.floor(x / 2)
      if (!dentro(x - 12, y - 6, x + 12, y + 20) || mundo.nota[k2] > 0) continue
      const l = larguraEm(q, i / 2) * 1.15 + 1.4, H = (estilo.penhasco ?? 0) + 1.5, b = g.createLinearGradient(0, y, 0, y + H); b.addColorStop(0, 'rgba(190,230,238,0.95)'); b.addColorStop(1, 'rgba(255,255,255,0.98)')
      g.fillStyle = b; g.beginPath(); g.moveTo(x - l / 2, y - 0.6); g.lineTo(x + l / 2, y - 0.6); g.lineTo(x + l * 0.62, y + H); g.lineTo(x - l * 0.62, y + H); g.fill()
      g.strokeStyle = 'rgba(96,160,182,0.7)'; g.lineWidth = 0.45; g.beginPath(); for (let j = 1; j < 4; j += 1) { const a = x - l / 2 + l * j / 4; g.moveTo(a, y); g.lineTo(a + (j - 2) * 0.2, y + H) } g.stroke()
      g.fillStyle = 'rgba(255,255,255,0.75)'; for (let j = 0; j < 5; j += 1) { g.beginPath(); g.arc(x + (j - 2) * l * 0.34, y + H + Math.sin(j * 2) * 0.6, l * 0.24, 0, 6.29); g.fill() }
    }
  }

  function escreverNomes(g: Pincel, lista: readonly Rotulo[], dentro: Dentro): void {
    for (const q of lista) {
      if (q.tipo === 'brasao') { const dono = mundo.reinos.lista.find((x) => x.id === q.reino); if (dono && dentro(...q.caixas[0])) desenharBrasao(g, dono, q.x, q.y, q.tam, imagens[dono.id]); continue }
      const a = juntarCaixas(q.caixas)
      if (!dentro(a[0] - 6, a[1] - 6, a[2] + 6, a[3] + 6)) continue
      const classe = ESCRITOS.find((x) => x === q.tipo) ?? 'lugar', dono = q.icone ? mundo.reinos.lista.find((x) => `reino-${x.id}` === q.id) : undefined, tema = dono && VISUAL_DO_TEMA[dono.tema]
      let [cor, halo] = estilo.tinta[classe]
      if (tema?.clara) { cor = '#fff4e0'; halo = 'rgba(20,10,20,0.6)' }
      if (q.letras) {
        g.font = fonte(q.fonte, q.tam); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = q.tam * (q.tipo === 'reino' ? 0.2 : 0.26)
        for (const f of [0, 1]) for (const l of q.letras) { if (l.c === ' ') continue; g.save(); g.translate(l.x, l.y); g.rotate(l.a); if (f) { g.fillStyle = cor; g.fillText(l.c, 0, q.tam * 0.34) } else { g.strokeStyle = halo; g.strokeText(l.c, 0, q.tam * 0.34) } g.restore() }
      } else if (dono && tema) {
        g.save(); if (!tema.clara) { const b = g.createRadialGradient(q.ix, q.iy + q.icone * 0.3, 0, q.ix, q.iy + q.icone * 0.3, q.icone * 1.15); b.addColorStop(0, css(clarear(rgb(tema.chao[0]), 0.35), 0.8)); b.addColorStop(1, css(rgb(tema.chao[0]), 0)); g.fillStyle = b; g.fillRect(q.ix - q.icone * 1.3, q.iy - q.icone, q.icone * 2.6, q.icone * 2.6) } g.restore()
        if (imagens[dono.id]) desenharBrasao(g, dono, q.ix, q.iy, q.icone, imagens[dono.id])
        else { const t = Math.ceil(q.icone * 3), c = carimbo(`i${dono.tema}${t}${cor}`, () => { const k = novaTela(t, t); desenharIcone(pincelDe(k), dono.tema, t / 2, t / 2, t * 0.96, cor); return { tela: k, w: t, h: t, pe: 0 } }); g.drawImage(c.tela, q.ix - q.icone / 2, q.iy - q.icone / 2, q.icone, q.icone) }
        escrever(g, q.fonte, q.tam, q.texto, q.x, q.y, cor, halo, q.espaco)
      } else if (q.tipo === 'capital' && estilo.placa) {
        const h = q.tam * 1.3, w = q.w + q.tam * 1.3, x = q.x - w / 2, y = q.y - q.tam * 0.98, b = g.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, '#f6e7c4'); b.addColorStop(1, '#d9bd88')
        g.fillStyle = 'rgba(10,8,8,0.45)'; g.fillRect(x + 1, y + 1.6, w, h); g.fillStyle = b; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + q.tam * 0.3, y + h / 2); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x - q.tam * 0.3, y + h / 2); g.closePath(); g.fill(); g.strokeStyle = '#5a4024'; g.lineWidth = q.tam * 0.06; g.stroke(); escrever(g, q.fonte, q.tam, q.texto, q.x, q.y, '#2a1c10')
      } else escrever(g, q.fonte, q.tam, q.texto, q.x, q.y, cor, halo, q.espaco)
    }
  }
  return { trocarMundo, trocarEstilo, pintar, folhaDasPecas, rotulosDo }
}
