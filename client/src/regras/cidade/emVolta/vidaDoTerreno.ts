/**
 * O QUE HÁ NO TERRENO em volta da cidade (P57): oásis e poços, a caravana na trilha, ossadas e ruínas; pedras magnéticas com os espinhos em
 * arco, ouriços, crateras, placas e poças de ferrugem. Cada coisa nasce do lugar dela, só em chão livre e fora da cidade; nada segura passo
 * nem visão. Vai com o quintal, e a jogadora descobre peça por peça. Puro.
 */
import type { DesertoDaCidade, FerroDaCidade, QualAreia } from '../../../types/mapa/terrenoDaCidade'
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'
import { LIVRE, RESERVADO, comprimento, curto, medirLinha, mistura, naMalha, sorte, varrerLinha, type Malha, type Ponto } from '../contas'
import { ruido } from '../mar/curvas'
import { RAIO_DO_IMA, arcoDoIma, type Ima } from './magnetismo'

type Deitavel = 'ossada' | 'sucata' | 'placa' | 'chapa' | 'ima0x' | 'ima1x'
type ImaComForca = Ima & { readonly forca: number }

const CAMELOS = ['camelo0', 'camelo90', 'camelo180', 'camelo270'] as const // as const: os nomes são do catálogo do quintal
const [ARENITOS, ESCORIAS, OURICOS, LAMINAS, METALICAS, ESPINHEIROS, PALMEIRAS, ACACIAS, CACTOS, ARBUSTOS]: readonly (readonly NomeDaPecaDoQuintal[])[] = [
  ['arenito0', 'arenito1', 'arenito2'], ['escoria0', 'escoria1'], ['ourico0', 'ourico1', 'ourico2'], ['lamina0', 'lamina1', 'lamina2'], ['metalica0', 'metalica1'],
  ['espinheiro0', 'espinheiro1'], ['palmeira0', 'palmeira1'], ['acacia0', 'acacia1', 'acacia2'], ['cacto0', 'cacto1', 'cacto2'], ['arbusto0', 'arbusto1'],
]
/** `h` vai de 0 a 1, sem chegar nele. */
const daLista = (nomes: readonly NomeDaPecaDoQuintal[], h: number): NomeDaPecaDoQuintal => nomes[Math.floor(h * nomes.length)]
const VOLTA = Math.PI * 2
/** Raio pintado de cada peça no tamanho 1, em quadrados: é o chão que ela pede. */
const RAIO: Readonly<Record<string, number>> = {
  palmeira: 1.7, acacia: 2.1, cacto: 0.9, arbusto: 0.7, arenito: 1.1, caveira: 0.7, ossada: 2, tenda: 1.9, camelo: 1.5, estaca: 0.4, poco: 0.9,
  torreEmRuina: 2.6, muroEmRuina: 1.7, ourico: 1.7, lamina: 1.6, ima: 1.5, escoria: 1.1, placa: 2, chapa: 1.3, sucata: 2.4, engrenagem: 1.3,
  espinheiro: 1.2, metalica: 1, paraRaio: 0.8,
}
const raioDe = (nome: string): number => RAIO[nome.replace(/x?\d+$/, '')] ?? 1.5
/** Quanto dura cada arco, em quadrados do meio dele até a pedra. */
const ARCOS = [4.6, 7.4, 11, 15.4]

/** A planta que cresce nesta terra no lugar da de sempre: `[peça, tamanho]`, ou `null` se a de sempre fica. A avenida e o pátio (`daRua`) têm uma árvore só, sem espinho. */
export function plantaDoTerreno(qualTerreno: QualAreia, nome: string, x: number, y: number, tam: number, daRua: boolean): readonly [NomeDaPecaDoQuintal, number] | null {
  const deFerro = qualTerreno === 'ferro'
  if (!/^(copa|moita|pinheiro)/.test(nome) && !(deFerro && /^palmeira/.test(nome))) return null
  const [h, k] = [sorte(541, Math.round(x * 4), Math.round(y * 4)), sorte(542, Math.round(x * 4), Math.round(y * 4))]
  const qual = k < 0.5 ? 0 : 1
  if (nome.startsWith('moita')) return deFerro ? [h < 0.5 ? `espinheiro${qual}` : `metalica${qual}`, tam * 0.6] : [h < 0.6 ? `arbusto${qual}` : `cacto${qual}`, tam * 0.8]
  const grande = /^copa[456]/.test(nome) ? 1.5 : 1
  if (daRua) return deFerro ? ['acacia2', Math.min(1.1, tam * 0.72 * grande)] : [`palmeira${qual}`, Math.min(1.2, tam * 0.9 * grande)]
  if (deFerro) return h < 0.42 ? ['acacia2', Math.min(1.1, tam * 0.72 * grande)] : [`espinheiro${qual}`, Math.min(1.3, tam * 1.05 * grande)]
  if (h < 0.66) return [`palmeira${qual}`, Math.min(1.2, tam * 0.9 * grande)]
  return h < 0.9 ? [`acacia${qual}`, Math.min(1.1, tam * 0.76 * grande)] : ['cacto2', tam * grande * 0.8]
}

export interface OndeHaCampo {
  /** O mapa inteiro, com `LIVRE` só onde é campo aberto. O que nasce se risca nela. */
  readonly malha: Malha
  readonly largura: number
  readonly altura: number
  readonly semente: number
  /** As ruas que chegam ao campo: é de uma delas que a trilha sai. */
  readonly estradas: readonly (readonly Ponto[])[]
  /** Quanto falta para a água doce do mapa; `null` = não há. */
  readonly agua: ((x: number, y: number) => number) | null
}

/** Põe em `pecas` o que há em volta da cidade. */
export function vidaDoTerreno(t: DesertoDaCidade | FerroDaCidade, { malha: M, largura, altura, semente, estradas, agua }: OndeHaCampo, pecas: PecaDoQuintal[]): void {
  const deFerro = t.qual === 'ferro'
  const livre = (x: number, y: number): boolean => x > 0 && y > 0 && x < largura && y < altura && naMalha(M, x, y) === LIVRE
  const reservar = (x: number, y: number, r: number): void => varrerLinha(M, [[x, y], [x, y]], r, (q) => { M.m[q] = RESERVADO })
  const por = (peca: NomeDaPecaDoQuintal, x: number, y: number, giro: number, tam: number): void => { pecas.push({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro, tam: curto(tam) }) }
  const noChao = (qual: 'oasis' | 'poca' | 'cratera', x: number, y: number, raio: number, h: number): void => {
    pecas.push({ tipo: 'daAreia', qual, x: curto(x), y: curto(y), giro: 0, frente: raio, fundo: raio, jeito: Math.floor(h * 1000) })
  }

  const cabe = (x: number, y: number, r: number): boolean => {
    if (!livre(x, y)) return false
    // Nem a estaca fica rente à rua: a malha tem meia casa de passo.
    for (let v = Math.max(r, 0.8); v > 0.45; v -= Math.max(0.9, r * 0.3)) {
      const n = Math.max(6, Math.ceil((v * VOLTA) / 1.3))
      for (let k = 0; k < n; k += 1) if (!livre(x + Math.cos((k / n) * VOLTA) * v, y + Math.sin((k / n) * VOLTA) * v)) return false
    }
    return true
  }
  /** Põe a peça se ela couber inteira no campo. */
  const plantar = (nome: NomeDaPecaDoQuintal, x: number, y: number, giro = 0, tam = 1, folga = 0.3): boolean => {
    const r = raioDe(nome) * tam
    if (!cabe(x, y, r + folga)) return false
    por(nome, x, y, giro, tam)
    reservar(x, y, r * 0.85)
    return true
  }
  /** Peça comprida: a pintada deitada ou a em pé, com o giro que sobra, para a luz dela não rodar junto. */
  const deitar = (nome: Deitavel, x: number, y: number, giro: number, tam: number, folga?: number): boolean => {
    let g = ((giro % Math.PI) + Math.PI) % Math.PI
    if (g >= Math.PI * 0.75) g -= Math.PI
    const emPe = g >= Math.PI / 4
    return plantar(`${nome}${emPe ? 90 : 0}`, x, y, emPe ? g - Math.PI / 2 : g, tam, folga)
  }
  /** Chama `f(x, y, q)` num ponto de cada casa de uma grade; `q(k)` são as sortes daquele lugar. */
  const espalhar = (n: number, passo: number, solto: number, f: (x: number, y: number, q: (k: number) => number) => void): void => {
    for (let j = 0; j * passo < altura; j += 1) for (let i = 0; i * passo < largura; i += 1) {
      const q = (k: number): number => sorte(n, i, j, k, semente)
      const [x, y] = [(i + 0.5 + (q(90) - 0.5) * solto) * passo, (j + 0.5 + (q(91) - 0.5) * solto) * passo]
      if (livre(x, y)) f(x, y, q)
    }
  }
  /** Água chama água, e pedra que cai cai em chuva: há lugares cheios e lugares vazios, nunca um a cada tanto. */
  const emManchas = (x: number, y: number, n: number): number => 0.95 + ruido(x * 0.017 + n, y * 0.017 + n) * 3.2
  const emVolta = (x: number, y: number, r: number, a: number): Ponto => [x + Math.cos(a) * r, y + Math.sin(a) * r]

  if (t.qual === 'ferro') {
    const { espinhos, imas: quantosImas } = t
    const imas = pedrasMagneticas(quantosImas)
    pocas()
    crateras()
    mastros()
    arcos(imas, espinhos)
    moitasDeEspinho(imas, espinhos)
    sucatas()
  } else {
    oasis()
    if (t.caravana) caravana()
    ossadas()
  }
  if (agua !== null) margens(agua)
  plantas()

  // ---------------------------------------------------------------- deserto

  /** Onde havia roça: um olho d'água com palmeiras e hortas, ou só um poço. */
  function oasis(): void {
    espalhar(551, 27, 0.75, (x, y, q) => {
      if (q(0) > t.oasis * emManchas(x, y, 7)) return
      const raio = [mistura(6, 12, q(1) ** 1.3), 6.5, 5].find((r) => cabe(x, y, r + 1))
      if (raio === undefined || q(2) > 0.3 + t.oasis * 0.5) {
        poco(x, y, q)
        return
      }
      noChao('oasis', x, y, raio, q(3))
      // As hortas primeiro, juntas de um lado; o palmeiral fecha do outro.
      const lado = q(4) * VOLTA
      for (let k = 0; k < 2 + Math.floor(raio / 3); k += 1) leiraEm(emVolta(x, y, raio * 0.86, lado + (k - 1) * (5 / raio)), lado + (k - 1) * (5 / raio), q(10 + k))
      const quantas = Math.round(raio * 3)
      for (let k = 0; k < quantas; k += 1) {
        const [px, py] = emVolta(x, y, raio * mistura(0.58, 1.02, q(140 + k)), lado + Math.PI + (q(100 + k) + q(180 + k) - 1) * 3.6)
        if (q(220 + k) < 0.78) plantar(PALMEIRAS[k % 2], px, py, 0, mistura(0.6, 1.2, q(260 + k)), -0.5)
        else plantar('arbusto1', px, py, 0, 1.1, 0)
      }
      reservar(x, y, raio)
    })
  }
  function leiraEm([x, y]: Ponto, giro: number, h: number): void {
    canteiros(x, y, giro, h)
  }
  /** Uma horta pequena: duas ou três tiras verdes viradas para a água. */
  function canteiros(x: number, y: number, giro: number, h: number): void {
    const [w, d] = [mistura(2.6, 3.8, h), mistura(3, 4.4, sorte(552, Math.round(x), Math.round(y)))]
    if (!cabe(x, y, comprimento(w, d) / 2 - 0.3)) return
    const n = h < 0.5 ? 2 : 3
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const em = (v: number): Ponto => [x - v * si, y + v * co]
    for (let k = 0; k < n; k += 1) {
      const [v0, v1] = [-d / 2 + (k * d) / n, -d / 2 + ((k + 0.86) * d) / n]
      const [mx, my] = em((v0 + v1) / 2)
      pecas.push({ tipo: 'daAreia', qual: 'leira', x: curto(mx), y: curto(my), giro, frente: w, fundo: v1 - v0, jeito: Math.floor(sorte(553, Math.round(x), Math.round(y), k) * 3) })
    }
    reservar(x, y, comprimento(w, d) / 2)
  }
  function poco(x: number, y: number, q: (k: number) => number): void {
    if (!cabe(x, y, 3)) return
    plantar('poco', x, y)
    for (let k = 0; k < 4; k += 1) {
      const a = ((k + q(20 + k) * 0.7) / 4) * VOLTA
      const [px, py] = emVolta(x, y, 2.6, a)
      if (k === 1) leiraEm(emVolta(x, y, 3.4, a), a, q(5))
      else if (q(30 + k) < 0.7) plantar(PALMEIRAS[k % 2], px, py, 0, 0.85, 0)
    }
  }

  /** Uma trilha que sai da estrada e vai até a borda do mapa, com a fila de camelos nela e as tendas ao lado. */
  function caravana(): void {
    const folga = 1.6
    let melhor: Ponto[] | null = null
    const saidas = estradas.flatMap((l): Ponto[] => { const m = medirLinha(l); return Array.from({ length: Math.ceil(m.total / 9) }, (_, k) => m.em(k * 9)) })
    for (const [k, [x, y]] of saidas.entries()) {
      for (let v = 0; v < 12; v += 1) {
        const a = ((v + sorte(561, k, v, semente)) / 12) * VOLTA
        const torce = (sorte(562, k, v, semente) - 0.5) * 0.05
        const linha: Ponto[] = []
        let [px, py, rumo] = [x, y, a]
        for (let s = 0; s < 110; s += 2) {
          [px, py] = [px + Math.cos(rumo) * 2, py + Math.sin(rumo) * 2]
          rumo += torce + ruido(s * 0.06 + k, v) * 0.16
          if (px < 0 || py < 0 || px > largura || py > altura) break
          const naEstrada = s < 6
          if (!naEstrada && !cabe(px, py, folga)) {
            linha.length = 0
            break
          }
          if (s >= 4) linha.push([px, py])
        }
        if (linha.length > 9 && (melhor === null || linha.length > melhor.length)) melhor = linha
      }
    }
    if (melhor === null) return
    const m = medirLinha(melhor)
    // Aos pedaços: quem só viu um trecho da trilha leva só esse trecho.
    for (let s = 0; s < m.total - 1; s += 5) {
      const [[px, py], [qx, qy]] = [m.em(s), m.em(Math.min(m.total, s + 5.2))]
      pecas.push({ tipo: 'daAreia', qual: 'trilha', x: curto((px + qx) / 2), y: curto((py + qy) / 2), giro: Math.atan2(qy - py, qx - px), frente: comprimento(qx - px, qy - py), fundo: 0, jeito: 0 })
      const [[ax, ay], [bx, by]] = [m.em(s), m.em(Math.min(m.total, s + 1))]
      const l = comprimento(bx - ax, by - ay) || 1
      const lado = Math.round(s / 5) % 2 ? 1.5 : -1.5
      plantar('estaca', ax - ((by - ay) / l) * lado, ay + ((bx - ax) / l) * lado, 0, 1, 0)
    }
    const quantos = Math.min(6, Math.floor((m.total - 8) / 3.6))
    const comeca = mistura(4, Math.max(4, m.total - quantos * 3.6 - 3), 0.55)
    for (let k = 0; k < quantos; k += 1) {
      const s = comeca + k * 3.6 + sorte(563, k, semente) * 0.7
      const [[ax, ay], [bx, by]] = [m.em(s), m.em(s + 1)]
      const giro = Math.atan2(by - ay, bx - ax)
      const quarto = ((Math.round(giro / (Math.PI / 2)) % 4) + 4) % 4
      por(CAMELOS[quarto], ax, ay, Math.atan2(Math.sin(giro - quarto * (Math.PI / 2)), Math.cos(giro - quarto * (Math.PI / 2))), 1)
    }
    // As tendas de quem descansa, à beira da trilha.
    for (let k = 0, postas = 0; k < 24 && postas < 3; k += 1) {
      const [[ax, ay], [bx, by]] = [m.em(m.total * 0.25 + k * 1.3), m.em(m.total * 0.25 + k * 1.3 + 1)]
      const l = comprimento(bx - ax, by - ay) || 1
      const lado = (k % 2 ? 1 : -1) * mistura(4.2, 6.5, sorte(564, k, semente))
      if (plantar(postas % 2 === 0 ? 'tenda0' : 'tenda1', ax - ((by - ay) / l) * lado, ay + ((bx - ax) / l) * lado, (sorte(565, k, semente) - 0.5) * 0.9, 1, 0.6)) postas += 1
    }
    for (const [x, y] of melhor) reservar(x, y, 1.7)
  }

  function ossadas(): void {
    espalhar(571, 19, 0.8, (x, y, q) => {
      if (q(0) > t.ossadas * 1.35) return
      const s = q(1)
      if (s < 0.2) {
        if (deitar('ossada', x, y, q(2) * 3, mistura(0.75, 1.35, q(3)))) return
      } else if (s < 0.32) plantar('caveira', x, y, (q(2) - 0.5) * 1.2, mistura(0.9, 1.2, q(3)))
      else if (s < 0.45) {
        // A ruína: o toco de uma torre, ou só os muros, com a areia por cima.
        const comTorre = q(4) < 0.5 && plantar('torreEmRuina', x, y, 0, 0.9)
        for (let k = 0; k < 5; k += 1) {
          const [px, py] = emVolta(x, y, mistura(comTorre ? 4 : 1.5, 5.5, q(20 + k)), ((k + q(10 + k) * 0.6) / 5) * VOLTA)
          plantar(k % 2 === 0 ? 'muroEmRuina0' : 'muroEmRuina1', px, py, (q(30 + k) - 0.5) * 0.9, 1, 0)
        }
      } else afloramento(ARENITOS, x, y, q)
    })
  }

  // ---------------------------------------------------------------- areia de ferro

  function pedrasMagneticas(quantos: number): ImaComForca[] {
    const postas: ImaComForca[] = []
    espalhar(581, 31, 0.7, (x, y, q) => {
      if (q(0) > quantos * 1.6 || !cabe(x, y, 4)) return
      const giro = q(1) * Math.PI
      if (!deitar(q(2) < 0.5 ? 'ima0x' : 'ima1x', x, y, giro, mistura(0.95, 1.3, q(3)))) return
      postas.push({ x: curto(x), y: curto(y), giro, forca: mistura(0.75, 1.1, q(4)) })
    })
    return postas
  }

  /** De um polo ao outro: tufos de espinhos ao longo das linhas de campo, altos nos polos e ralos no meio do arco. */
  function arcos(imas: readonly ImaComForca[], espinhos: number): void {
    if (espinhos <= 0) return
    for (const [n, ima] of imas.entries()) {
      const acha = (k: number, v: number): number => sorte(591, Math.round(ima.x), Math.round(ima.y), k, v)
      for (const lado of [0, Math.PI]) {
        const [x, y] = emVolta(ima.x, ima.y, RAIO_DO_IMA + 2.1, ima.giro + lado)
        plantar(n % 2 === 0 ? 'ourico2' : 'ourico0', x, y, 0, mistura(0.7, 1, acha(1, lado)) * (0.7 + espinhos * 0.5), 0)
      }
      for (const [v, R] of ARCOS.entries()) {
        if (v === 3 && espinhos < 0.4) continue
        for (const p of arcoDoIma(ima, R * ima.forca, 1.45)) {
          const h = acha(p.k, v + 5)
          if (h > (0.55 + espinhos * 0.85) * (1 - v * 0.09)) continue
          tufo(p.x + (acha(p.k, v + 20) - 0.5) * 0.35, p.y + (acha(p.k, v + 30) - 0.5) * 0.35, p.giro, mistura(1.75, 0.85, p.meio ** 0.6) * (1 - v * 0.1) * (0.75 + espinhos * 0.5))
        }
      }
    }
  }
  /** Um tufo: três a seis agulhas saindo do mesmo pé, deitadas para onde o campo puxa. */
  function tufo(x: number, y: number, giro: number, tam: number): void {
    if (!cabe(x, y, 0.75 * tam + 0.35)) return
    por('puas', x, y, giro, tam)
  }

  /** Ouriços e lâminas em grupos, longe das pedras: um grande, os filhotes em volta e todos puxados para o mesmo lado. */
  function moitasDeEspinho(imas: readonly Ima[], espinhos: number): void {
    if (espinhos <= 0) return
    espalhar(601, 13.5, 0.85, (x, y, q) => {
      // Vêm em manchas, com areia vazia entre elas.
      if (q(0) > espinhos * (0.85 + ruido(x * 0.035 + 11, y * 0.035) * 3.4)) return
      let [perto, puxa] = [48, ruido(x * 0.02, y * 0.02 + 30) * 9]
      for (const m of imas) {
        const d = comprimento(m.x - x, m.y - y)
        if (d < perto) [perto, puxa] = [d, Math.atan2(m.y - y, m.x - x)]
      }
      // De vez em quando, um gigante.
      const grande = mistura(0.85, 2.3, q(1) ** 2) * (0.75 + espinhos * 0.5)
      if (q(2) < 0.62) plantar(daLista(OURICOS, q(3)), x, y, 0, grande)
      else plantar(daLista(LAMINAS, q(3)), x, y, (q(4) - 0.5) * 0.7, grande)
      const n = 5 + Math.floor(q(5) * 7)
      for (let k = 0; k < n; k += 1) {
        // O grupo se estica no rumo do ímã.
        const [a, r] = [q(10 + k) * VOLTA, grande * 1.2 + mistura(0.6, 4.4, q(30 + k))]
        const [u, v] = [Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.62]
        const [px, py] = [x + u * Math.cos(puxa) - v * Math.sin(puxa), y + u * Math.sin(puxa) + v * Math.cos(puxa)]
        const s = q(50 + k)
        if (s < 0.3) plantar(OURICOS[k % 3], px, py, 0, mistura(0.32, 0.8, q(70 + k)), 0)
        else tufo(px, py, puxa + (q(60 + k) - 0.5) * 0.7, mistura(0.7, 1.6, q(70 + k)))
      }
    })
  }

  function pocas(): void {
    espalhar(611, 25, 0.7, (x, y, q) => {
      if (q(0) > t.oasis * emManchas(x, y, 7)) return
      const raio = [mistura(3, 6.4, q(1) ** 1.5), 3, 2].find((r) => cabe(x, y, r + 0.8))
      if (raio === undefined) return
      noChao('poca', x, y, raio, q(3))
      const n = Math.round(raio * 1.5)
      for (let k = 0; k < n; k += 1) {
        const [px, py] = emVolta(x, y, raio * mistura(0.95, 1.2, q(40 + k)), ((k + q(20 + k) * 0.8) / n) * VOLTA)
        if (q(60 + k) < 0.7) plantar((q(70 + k) < 0.55 ? METALICAS : ESPINHEIROS)[k % 2], px, py, 0, mistura(0.6, 1.05, q(80 + k)), 0)
      }
      reservar(x, y, raio)
    })
  }

  function crateras(): void {
    espalhar(621, 39, 0.8, (x, y, q) => {
      if (q(0) > t.ossadas * emManchas(x, y, 29)) return
      const raio = [mistura(3.6, 7, q(1)), 3.6].find((r) => cabe(x, y, r + 0.6))
      if (raio === undefined) return
      noChao('cratera', x, y, raio, q(3))
      if (q(4) < 0.6) plantar(daLista(ESCORIAS, q(5)), x, y, (q(6) - 0.5) * 0.8, mistura(0.6, 1, q(7)))
      reservar(x, y, raio)
    })
  }

  /** Mastros com para-raios em volta da cidade: é neles que a tempestade cai. */
  function mastros(): void {
    espalhar(631, 15, 0.5, (x, y, q) => {
      if (q(0) > 0.75 || cabe(x, y, 11)) return
      plantar('paraRaio', x, y, 0, 1.5, 1.2)
    })
  }

  function sucatas(): void {
    espalhar(641, 18, 0.8, (x, y, q) => {
      if (q(0) > t.ossadas * 1.3) return
      const s = q(1)
      if (s < 0.22) deitar('sucata', x, y, q(2) * 3, mistura(0.7, 1.15, q(3)))
      else if (s < 0.5) {
        deitar('placa', x, y, q(2) * 3, mistura(0.75, 1.1, q(3)))
        for (let k = 0; k < 3; k += 1) if (q(20 + k) < 0.6) {
          const [px, py] = emVolta(x, y, mistura(3, 4.6, q(30 + k)), q(40 + k) * VOLTA)
          deitar('chapa', px, py, q(50 + k) * 3, mistura(0.5, 0.9, q(60 + k)))
        }
      } else if (s < 0.62) plantar('engrenagem', x, y, (q(2) - 0.5) * 0.9, mistura(0.8, 1.6, q(3)))
      else afloramento(ESCORIAS, x, y, q)
    })
  }

  // ---------------------------------------------------------------- os dois

  /** A rocha que o vento descobriu: uma grande e as lascas dela. */
  function afloramento(quais: readonly NomeDaPecaDoQuintal[], x: number, y: number, q: (k: number) => number): void {
    plantar(daLista(quais, q(2)), x, y, (q(3) - 0.5) * 0.9, mistura(1, 2.1, q(4) ** 1.6))
    const n = 2 + Math.floor(q(5) * 5)
    for (let k = 0; k < n; k += 1) {
      const [px, py] = emVolta(x, y, mistura(1.8, 4.2, q(20 + k)), q(30 + k) * VOLTA)
      plantar(quais[k % quais.length], px, py, (q(40 + k) - 0.5) * 1.2, mistura(0.3, 0.8, q(50 + k)), 0)
    }
  }

  /** Rio e canal no deserto têm horta e palmeira; no ferro, junco de metal. */
  function margens(ateAAgua: (x: number, y: number) => number): void {
    espalhar(651, 3.4, 0.8, (x, y, q) => {
      const d = ateAAgua(x, y)
      if (d < 0.5 || d > 8.5 || q(0) > (d < 4.5 ? 0.75 : 0.4) * (0.4 + t.plantas)) return
      if (deFerro) plantar(q(1) < 0.6 ? 'metalica0' : 'espinheiro1', x, y, 0, mistura(0.45, 0.85, q(2)), 0)
      else if (q(1) < 0.55) plantar(daLista(PALMEIRAS, q(3)), x, y, 0, mistura(0.65, 1.1, q(2)), 0)
      else if (q(1) < 0.72) canteiros(x, y, q(3) * 3, q(4))
      else plantar('arbusto1', x, y, 0, 1, 0)
    })
  }

  function plantas(): void {
    if (t.plantas <= 0) return
    const passo = 4.6
    espalhar(661, passo, 0.9, (x, y, q) => {
      const h = q(0)
      const junta = ruido(x * 0.06 + 40, y * 0.06) * 0.8 + ruido(x * 0.02, y * 0.02 + 9) * 0.6
      if (h > t.plantas * 2 * (0.13 + Math.max(-0.1, junta) * 0.85)) return
      const [s, tam] = [q(1), q(2)]
      if (deFerro) plantar(s < 0.5 ? daLista(ESPINHEIROS, q(3)) : s < 0.86 ? daLista(METALICAS, q(3)) : 'acacia2', x, y, 0, s < 0.86 ? mistura(0.5, 1.15, tam) : mistura(0.6, 0.85, tam))
      else if (s < 0.2) plantar(daLista(ACACIAS, q(3)), x, y, 0, mistura(0.6, 1.1, tam))
      else if (s < 0.46) plantar(daLista(CACTOS, q(3)), x, y, 0, mistura(0.6, 1.15, tam))
      else if (s < 0.53) plantar(daLista(PALMEIRAS, q(3)), x, y, 0, mistura(0.75, 1.1, tam))
      else plantar(daLista(ARBUSTOS, q(3)), x, y, 0, mistura(0.6, 1.3, tam))
    })
  }
}

