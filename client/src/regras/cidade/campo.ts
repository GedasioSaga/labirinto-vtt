/**
 * O CAMPO EM VOLTA (P45): roças em tiras, capões e uma linha de árvores no capim livre em volta do bairro. Tudo nasce do
 * lugar, e não do bairro: o Sorteio novo não troca o campo, e dois bairros vizinhos dividem o mesmo. Só no capim do mapa:
 * nunca em cima do que o mestre pôs. Puro.
 */
import { pieceBounds, pieceDistance } from '../../lib/floorSdf'
import type { FloorPiece } from '../../types/map'
import type { BairroDoMapa } from '../../types/mapa/cidade'
import type { PecaDoQuintal } from './blocoDoQuintal'
import { BARRADO, CASA, FORA, LIVRE, RESERVADO, RUA, caixaDosPontos, caixasSeTocam, cantosDoRetangulo, curto, dentroDoContorno, mistura, naMalha, novaMalha, pontoMaisPerto, sorte, varrerContorno, varrerLinha, type Caixa, type Ponto } from './contas'
import { ficaAqui } from './doLugar/marcas'
import { cantosDaCasa } from './modelos'
import type { CampoDaCidade } from '../../types/mapa/terrenoDaCidade'
import { ehChaoDoTerreno } from './emVolta/chaoEmVolta'
import { ehCampo } from './emVolta/escolhasDoTerreno'
import { passoDaMata, plantasDoCampo, vontadeDeMata } from './emVolta/vidaDoCampo'
import { copaDoTamanho, moitaDaSorte } from './copas'
import { arvoreDoImperio } from './imperio/vidaDoImperio'
import { arvoreDoSul } from './vidaBranca'
import { campoDaCena } from './mar/campoDaCena'
import { anotacaoDaIlha, terrasDoMar } from './mar/ilhas/terras'
import { NADA_BARRADO, barradoDoQuintal, linhaDaMuralha, riscar, riscarARua, riscarAAgua, riscarOBarrado, type CenaDaCidade } from './terreno'

/** Até onde o campo vai, a partir da beira do bairro, em casas. */
export const LARGURA_DO_CAMPO = 26
/** O que muda num lugar pode tirar a roça que passa por ali, e a ponta dela fica até aqui, em casas. */
export const ALCANCE_DA_ROCA = 30
const PASSO_DAS_ROCAS = 21
/** Das casas da grade das roças, quantas ficam vazias. */
const SEM_ROCA = 0.22
/** Terra seca e pedra: na cidade branca há menos roça, e a oliveira toma o lugar dela. */
const SEM_ROCA_NO_SUL = 0.62
/** A tira mais larga e o pedaço mais comprido dela, em casas: a peça se mostra e se guarda inteira. */
const TIRA_MAIS_LARGA = 7
/** Uma tira cobre um fio da outra metade dela: sem isto, a emenda aparece. */
const EMENDA = 0.06
const PASSO_DAS_COPAS = 2.6
const LADO_DO_CAPAO = 13
const MATA_DE_FABRICA = 0.5
/** A chance de uma copa onde a mata é mais fechada. */
const MATA_FECHADA = 0.6
/** A linha de árvores, em casas a partir da beira do bairro. */
const LINHA_DE_ARVORES: readonly [perto: number, longe: number] = [3, 6]
/** A mesma linha em volta de uma muralha, a partir do meio do muro, e até onde o muro manda nela. */
const LINHA_DO_MURO: readonly [perto: number, longe: number] = [3, 8]
const PERTO_DO_MURO = 14
const VOLTA = Math.PI * 2

export const temCampo = (bairro: BairroDoMapa): boolean => bairro.escolhas.campo === true

const fechado = (contorno: readonly Ponto[]): readonly Ponto[] => [...contorno, contorno[0]]

/** Não há nada do mestre nem outro bairro em volta deste contorno? É o que liga o campo de um bairro novo. */
export function longeDeTudo({ bairros, barrado, casas, terreno }: Pick<CenaDaCidade, 'bairros' | 'barrado' | 'casas' | 'terreno'>, contorno: readonly Ponto[]): boolean {
  const doCampo = terreno?.barrado ?? NADA_BARRADO
  const faixa = caixaDosPontos(contorno, LARGURA_DO_CAMPO)
  const longe = (p: readonly Ponto[], r: number): boolean => !caixasSeTocam(caixaDosPontos(p, r), faixa)
  return bairros.every((b) => longe(b.contorno, 0))
    && casas.every((c) => longe(cantosDaCasa(c), 0))
    && [...barrado.linhas, ...doCampo.linhas].every(({ p, r, passageiro }) => passageiro === true || longe(p, r))
    // A sala que contém a faixa inteira é o chão do lugar, não uma vizinha.
    && [...barrado.areas, ...doCampo.areas].every(({ p, chao }) => longe(p, 0) || (chao === true && cantosDaCaixa(faixa).every(([x, y]) => dentroDoContorno(p, x, y))))
}

const cantosDaCaixa = ([x0, y0, x1, y1]: Caixa): Ponto[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

/** O chão de cima neste ponto é capim? Fora de qualquer peça não é: ali o mestre deixou o fundo da cena. */
export function criarNoChao(chao: readonly FloorPiece[], grade: number, serve: (material: string) => boolean): (x: number, y: number) => boolean {
  const deCima = [...chao].reverse().map((peca) => ({ peca, caixa: pieceBounds(peca) }))
  return (x, y) => {
    const [px, py] = [x * grade, y * grade]
    const topo = deCima.find(({ peca, caixa }) => px >= caixa.minX && px <= caixa.maxX && py >= caixa.minY && py <= caixa.maxY && pieceDistance(peca, px, py) <= 0)
    return topo !== undefined && topo.peca.op === 'add' && topo.peca.material !== undefined && serve(topo.peca.material)
  }
}

/** Sobra algum chão desta parte do mapa fora dos bairros? No meio da cidade não, e ali não há campo a refazer. */
export function temChaoForaDosBairros({ bairros }: Pick<CenaDaCidade, 'bairros'>, onde: Caixa): boolean {
  const M = novaMalha(onde)
  M.m.fill(LIVRE)
  for (const { contorno } of bairros) if (caixasSeTocam(caixaDosPontos(contorno), onde)) varrerContorno(M, contorno, (q) => { M.m[q] = FORA })
  return M.m.includes(LIVRE)
}

/** A vontade de mata das ilhas que o mestre pediu cobertas, ou vazias: elas não seguem o resto do mapa. `null` = nenhuma. */
function mataPedida({ mar }: Pick<CenaDaCidade, 'mar'>): ((x: number, y: number) => number | undefined) | null {
  const pedidas = (mar?.enfeites?.terras ?? []).filter((t) => t.tem === 'mata' || t.tem === 'nada')
  if (mar === undefined || pedidas.length === 0) return null
  const terras = terrasDoMar(mar)
  const vontades = new Map(terras.todas.flatMap((t) => {
    const anotada = anotacaoDaIlha(terras, t, mar.enfeites?.terras)
    return anotada === undefined || !pedidas.includes(anotada) ? [] : [[t, anotada.tem === 'mata' ? MATA_FECHADA : 0] as const] // as const: o par do Map
  }))
  return (x, y) => {
    const terra = terras.donoDe(x, y)
    return terra === null ? undefined : vontades.get(terra)
  }
}

/** Põe em `pecas` o campo dos bairros que o têm ligado, e a mata das ilhas que a pediram. */
export function campoDaCidade(cena: CenaDaCidade, pecas: PecaDoQuintal[]): void {
  const com = cena.bairros.filter(temCampo)
  const { terreno } = cena
  const pedida = mataPedida(cena)
  // A areia tem a vida dela (`emVolta/naCidade.ts`); os campos são este mesmo, com outra vontade de árvore.
  const doTerreno = cena.emVolta === undefined || !ehCampo(cena.emVolta) ? null : cena.emVolta
  if ((com.length === 0 && pedida === null && doTerreno === null) || terreno === undefined || (cena.emVolta !== undefined && doTerreno === null)) return
  const enfeites = cena.mar?.enfeites
  // Na cidade com mar a mata cobre a terra toda: a ilha sem casa também é verde.
  const [x0, y0, x1, y1] = enfeites === undefined && doTerreno === null ? caixaDosPontos(com.flatMap((b) => cantosDaCaixa(caixaDosPontos(b.contorno, LARGURA_DO_CAMPO)))) : [0, 0, terreno.largura, terreno.altura]
  const caixa: Caixa = [Math.max(0, x0), Math.max(0, y0), Math.min(terreno.largura, x1), Math.min(terreno.altura, y1)]
  if (caixa[2] <= caixa[0] || caixa[3] <= caixa[1]) return
  const M = novaMalha(caixa)
  M.m.fill(LIVRE)
  for (const b of cena.bairros) varrerContorno(M, b.contorno, (q) => { M.m[q] = FORA })
  riscarAAgua(M, campoDaCena(cena))
  for (const barrado of [barradoDoQuintal(cena), terreno.barrado]) riscarOBarrado(M, barrado, { contorno: cantosDaCaixa(caixa) }, false)
  for (const r of cena.ruas) if (r.linha.length > 1) riscarARua(M, r, 0.6, RUA)
  for (const c of cena.casas) varrerContorno(M, cantosDaCasa(c, 1), riscar(M, CASA))

  const capim = criarNoChao(terreno.chao, cena.grade, (material) => material.startsWith('grama') || ehChaoDoTerreno(material))
  const noCapim = (x: number, y: number): boolean => ficaAqui(cena.tirado, x, y) || capim(x, y)
  const beiras = com.map((b) => ({ linha: fechado(b.contorno), caixa: caixaDosPontos(b.contorno, LARGURA_DO_CAMPO) }))
  /** O ponto mais perto na beira de um bairro com campo; `null` = longe demais de todos. */
  const naBeira = (x: number, y: number): { readonly x: number; readonly y: number; readonly d: number } | null => {
    let melhor: { readonly x: number; readonly y: number; readonly d: number } | null = null
    for (const { linha, caixa: c } of beiras) {
      if (x < c[0] || y < c[1] || x > c[2] || y > c[3]) continue
      const p = pontoMaisPerto(linha, x, y)
      if (p.d <= LARGURA_DO_CAMPO && (melhor === null || p.d < melhor.d)) melhor = p
    }
    return melhor
  }
  const muros = (cena.muralhas ?? []).map((m) => ({ linha: linhaDaMuralha(m), caixa: caixaDosPontos(m.p, PERTO_DO_MURO) }))
  /** A distância ao muro mais perto; `null` = nenhum por perto. */
  const doMuro = (x: number, y: number): number | null => {
    const d = muros.reduce((menor, { linha, caixa: c }) => (x < c[0] || y < c[1] || x > c[2] || y > c[3] ? menor : Math.min(menor, pontoMaisPerto(linha, x, y).d)), Infinity)
    return d <= PERTO_DO_MURO ? d : null
  }
  const naLinhaDeArvores = (x: number, y: number, daBeira: number): boolean => {
    const muro = doMuro(x, y)
    const [d, [perto, longe]] = muro === null ? [daBeira, LINHA_DE_ARVORES] : [muro, LINHA_DO_MURO]
    return d > perto && d < longe
  }
  const dentro = (x: number, y: number): boolean => x > caixa[0] && y > caixa[1] && x < caixa[2] && y < caixa[3] && naMalha(M, x, y) === LIVRE
  const cabeRetangulo = (x: number, y: number, giro: number, w: number, d: number): boolean => {
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const [pw, pd] = [w / Math.ceil(w * 2), d / Math.ceil(d * 2)]
    const em = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
    for (let u = -w / 2; u <= w / 2 + 0.01; u += pw) for (let v = -d / 2; v <= d / 2 + 0.01; v += pd) if (!dentro(...em(u, v))) return false
    // O capim é conta de peça por peça: basta a cada duas casas, com as beiras.
    for (let u = 0; u <= 1.001; u += 1 / Math.ceil(w / 2)) for (let v = 0; v <= 1.001; v += 1 / Math.ceil(d / 2)) if (!noCapim(...em((u - 0.5) * w, (v - 0.5) * d))) return false
    return true
  }
  /** A copa inteira, e não só a beira dela: a poça e o poste cabem entre dois pontos da volta. */
  const livreDoBarrado = (x: number, y: number, r: number): boolean => {
    for (let v = -r; v <= r; v += 0.5) for (let u = -r; u <= r; u += 0.5) if (u * u + v * v <= r * r && naMalha(M, x + u, y + v) === BARRADO) return false
    return true
  }
  const cabeCirculo = (x: number, y: number, r: number): boolean => {
    for (let k = 0; k < 10; k += 1) {
      const [px, py] = [x + Math.cos((k / 10) * VOLTA) * r, y + Math.sin((k / 10) * VOLTA) * r]
      if (!dentro(px, py) || !noCapim(px, py)) return false
    }
    return r < 1.2 || cabeCirculo(x, y, r / 2)
  }

  /** Roças viradas para a beira do bairro: a rua puxada depois não as gira. */
  const rocas = (): void => {
    for (let j = Math.floor(caixa[1] / PASSO_DAS_ROCAS); j * PASSO_DAS_ROCAS < caixa[3]; j += 1) {
      for (let i = Math.floor(caixa[0] / PASSO_DAS_ROCAS); i * PASSO_DAS_ROCAS < caixa[2]; i += 1) {
        const q = (k: number): number => sorte(81, i, j, k)
        if (q(0) < (cena.estilo === undefined ? SEM_ROCA : SEM_ROCA_NO_SUL)) continue
        const x = (i + 0.5 + (q(1) - 0.5) * 0.3) * PASSO_DAS_ROCAS
        const y = (j + 0.5 + (q(2) - 0.5) * 0.3) * PASSO_DAS_ROCAS
        const beira = naBeira(x, y)
        if (beira === null) continue
        const giro = Math.atan2(beira.y - y, beira.x - x)
        for (const t of [1, 0.75, 0.5]) {
          const w = mistura(13, 21, q(3)) * t
          const d = mistura(11, 17, q(4)) * t
          if (!cabeRetangulo(x, y, giro, w + 2, d + 2)) continue
          roca(x, y, giro, w, d, q)
          break
        }
      }
    }
  }

  /** Uma colcha de tiras, cada dono com a sua planta. A tira comprida vai em duas metades. */
  const roca = (x: number, y: number, giro: number, w: number, d: number, q: (k: number) => number): void => {
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const tiras = Math.max(2 + Math.floor(q(5) * 3), Math.ceil(w / TIRA_MAIS_LARGA))
    for (let k = 0; k < tiras; k += 1) {
      const planta = Math.floor(q(10 + k) * 4)
      const u = ((k + 0.47) / tiras - 0.5) * w
      for (const metade of [-1, 1] as const) {
        const v = metade * (d / 4 - EMENDA / 4)
        pecas.push({ tipo: 'roca', x: curto(x + u * co - v * si), y: curto(y + u * si + v * co), giro, frente: curto((w / tiras) * 0.94), fundo: curto(d / 2 + EMENDA / 2), planta, metade })
      }
    }
    varrerContorno(M, cantosDoRetangulo(x, y, giro, w, d), riscar(M, RESERVADO))
  }

  /** No campo do terreno, a vontade de árvore de cada ponto; o pé do muro fica com a fila dele. */
  const noTerreno = (campo: CampoDaCidade, x: number, y: number): number => (naLinhaDeArvores(x, y, Infinity) ? MATA_FECHADA : vontadeDeMata(campo, x, y, cena.sementeDaCidade ?? 1, MATA_FECHADA))

  const arvores = (): void => {
    const passo = doTerreno === null ? PASSO_DAS_COPAS : passoDaMata(caixa, PASSO_DAS_COPAS)
    // Na mata fechada uma copa entra na outra e não sobra chão; no resto do campo cada árvore tem o lugar dela. No mapa grande, onde as
    // árvores ficam mais longe uma da outra, a copa cresce junto.
    const fechada = doTerreno?.qual === 'mata'
    for (let j = Math.floor(caixa[1] / passo); j * passo < caixa[3]; j += 1) {
      for (let i = Math.floor(caixa[0] / passo); i * passo < caixa[2]; i += 1) {
        const h = sorte(91, i, j)
        if (h > 0.6) continue
        const x = (i + 0.5 + (sorte(92, i, j) - 0.5) * 0.9) * passo
        const y = (j + 0.5 + (sorte(93, i, j) - 0.5) * 0.9) * passo
        if (!dentro(x, y)) continue
        const daIlha = pedida?.(x, y)
        // Sem bairro com campo, só a ilha que pediu mata tem árvore.
        if (daIlha === undefined && com.length === 0 && doTerreno === null) continue
        const beira = doTerreno === null ? naBeira(x, y) : null
        if (beira === null && enfeites === undefined && doTerreno === null) continue
        const capao = sorte(94, Math.floor(x / LADO_DO_CAPAO), Math.floor(y / LADO_DO_CAPAO)) > 0.72
        const vontade = daIlha ?? (doTerreno === null ? null : noTerreno(doTerreno, x, y)) ?? Math.min(MATA_FECHADA, (naLinhaDeArvores(x, y, beira?.d ?? Infinity) ? 0.6 : capao ? 0.5 : 0.045) * ((enfeites?.mata ?? MATA_DE_FABRICA) / MATA_DE_FABRICA))
        if (vontade <= 0) continue
        if (h > vontade) continue
        const t = h / vontade
        const raio = fechada ? mistura(1.7, 2.6, t) * (passo / PASSO_DAS_COPAS) : mistura(1, 2.5, t * t)
        const cabido = [raio, 1.5, 1].find((r) => r <= raio && livreDoBarrado(x, y, r) && cabeCirculo(x, y, r))
        if (cabido !== undefined) {
          pecas.push((cena.imperio !== undefined ? arvoreDoImperio(cena.imperio.estilo, x, y, cabido, sorte(95, i, j)) : cena.estilo === undefined ? null : arvoreDoSul(cena.estilo, x, y, cabido)) ?? copaDoTamanho(x, y, cabido, sorte(95, i, j)))
          varrerLinha(M, [[x, y], [x, y]], cabido * (fechada ? 0.42 : 0.75), riscar(M, RESERVADO))
        } else if (cabeCirculo(x, y, 0.55)) pecas.push(moitaDaSorte(x, y, sorte(96, i, j), sorte(97, i, j)))
      }
    }
  }

  const daqui = pecas.length
  rocas()
  arvores()
  if (doTerreno !== null) plantasDoCampo(doTerreno, pecas, daqui)
}
