import type { TipoMobilia } from '../../types/map'
import { ehMovelDeCimaDaMesa, ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import type { QuantidadeDoInterior } from './arranjo'
import { desfazer, DIRECAO_DO_LADO, type Colocada, type PecaPosta } from './colocacao'
import { girar, type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { conferirNoMundo } from './naFace'
import { emGrupo, pegadaLocal, por } from './salao'
import { aoLongoNorteSul, blocoTocado, casasDaParede, FOLGA_DO_CANTO, ladoDoMenos, lugaresNaParede, medidaNaParede, naFaceDa, naParede, ocupado, porExato, type Ret, type Sala, sobrepoe, temParede } from './baseDaSala'
import { BOCA, centroDe, doGrupo } from './grupoDaSala'

/*
 * OS OBJETOS DE IMAGEM NA SALA DE ESTAR (3ª volta, 20/12/2026; o dono aprovou a folha do lote 2, "gostei de tudo pode
 * aplicar tudo", e o lote 1 entrou por delegação dele). As regras com número moram em
 * `docs/design/referencias-casas/sala-de-estar.md`, "Lote 1 e 2: onde cada objeto vai":
 *   - L-1 a TV como o foco da D média (`porTela`), L-2 a mesa de centro na frente do sofá (`porMesaDeCentro`), L-3 a
 *     cadeira de balanço do lado livre do grupo (`porBalanco`);
 *   - L-4 e L-5 o abajur de pé e a mesinha com abajur ao lado do grupo, L-8 o piano de cauda na diagonal de um canto
 *     (`porPianoNaDiagonal`) e L-9 o aparador de baixela: na lista de completar de `arrumacaoSala.ts`;
 *   - L-6 o para-fogo na boca da lareira, já no mundo (`comParaFogo`), L-7 o espelho pendurado (`porEspelhos`);
 *   - L-10 a mesa com tapete turco (`arrumacaoSala.ts`), L-11 o dossel do senhor na mesa do dono (`mesaDoDonoComDossel`)
 *     e L-12 o sofá de canto com o sofá ao lado (`porSofaEmL`);
 *   - o rádio com porta-retratos (L-13 FORA; desde o polimento A, 21/12/2026, a L-14: o catálogo o marca como de cima)
 *     em cima da mesa encostada da C (`comRadio`).
 * Tudo desliga junto pela opção `objetosDeImagem` (`OpcoesDaSalaDeEstar`).
 */

export const TV: TipoMobilia = 'tvComRack'
const MESA_DE_CENTRO: TipoMobilia = 'mesaDeCentro'
const BALANCO: TipoMobilia = 'cadeiraDeBalanco'
export const PARA_FOGO: TipoMobilia = 'paraFogo'
export const ESPELHO: TipoMobilia = 'espelhoDeParede'
const PIANO_DE_CAUDA: TipoMobilia = 'pianoDeCauda'
const DOSSEL: TipoMobilia = 'dosselDoSenhor'
const CANTO: TipoMobilia = 'sofaDeCanto'
const MESA_DO_DONO: TipoMobilia = 'mesa'
/** O nome da TV e do espelho no arranjo (a TV é o foco; o espelho pende da parede e não conta na régua). */
const PECA_DA_TV = 'tv'
export const PECA_DO_ESPELHO = 'espelho'

/** L-1: o meio da TV tentado a estes desvios do meio da parede (S3: ±0,5); ±0,25 primeiro, que cabe em 2 casas. */
const DESVIOS_DA_TELA: readonly number[] = [0.25, -0.25, 0, 0.5, -0.5]
/** L-1 e L-2: nenhum móvel a menos disto da frente da tela (a mesa de centro inclusive). */
const FRENTE_DA_TELA = 0.25
/** L-2: a mesa de centro a estas folgas da frente do sofá (S2: 0,25-0,5; acima de 0,3, o sofá fica no grupo) e desvios. */
const FOLGAS_DA_MESA: readonly number[] = [0.4, 0.45, 0.5]
const DESVIOS_DA_MESA: readonly number[] = [0, 0.25, -0.25]
/** L-3 (regra 12): o centro da peça pequena a até isto de um móvel maior ou da face da parede. */
const PEQUENA_ATE = 0.5
/** L-6: do lado norte do para-fogo à frente da lareira, em casas. */
const FOLGA_DO_PARA_FOGO = 0.02
const LAREIRAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['lareira', 'lareiraDeCoifa'])
/** L-7: quantos espelhos pela quantidade (ausente = Média); o lugar mais perto do meio da parede vale isto por casa. */
export const ESPELHOS_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 1 }
const NOTA_DO_MEIO = 2
/** L-8: o giro da diagonal (o lado reto, o norte do desenho, para o canto) e a folga da caixa até as faces. */
const GIRO_DA_DIAGONAL = -45
const FOLGA_DA_CAIXA = 0.03
/** L-11: da frente do dossel à beira da mesa do dono (a costa da mesa a 0,92 da face; S12: 0,5-1) e a frente livre. */
const FOLGA_DO_DOSSEL = 0.12
const FRENTE_DO_DONO = 1
/** A nota da parede do foco para o dossel (longe dele, como a mesa do dono de antes) e quantos lugares tentar. */
const NOTA_LONGE_DO_FOCO = 5
const LUGARES_DO_DONO = 12
/** L-12: o lado do sofá de canto e a folga entre ele e o sofá (0 a 0,05). */
const LADO_DO_CANTO = 1
const COLA_DO_SOFA = 0.02

/** L-1: a TV de costas no meio da parede do fundo, com a frente livre (o `BOCA` da lareira). Devolve a frente reservada. */
export function porTela(a: Sala): Ret | null {
  const s = a.s
  const { w, h } = pegadaLocal(s, TV, 'norte')
  const meio = (s.u1 + s.u2 + 1) / 2
  for (const d of DESVIOS_DA_TELA) {
    const x = meio + d
    if (!temParede(a, 'norte', x - w / 2, x + w / 2)) continue
    const frente: Ret = { x1: x - w / 2, y1: a.limite.y1 + h, x2: x + w / 2, y2: a.limite.y1 + h + BOCA }
    if (ocupado(a, frente)) continue
    const col = porExato(a, PECA_DA_TV, TV, { x, y: a.limite.y1 + h / 2 }, 'norte', { encosta: true, chegada: ['sul', 'oeste', 'leste'] })
    if (col === null) continue
    a.livres.push(frente)
    a.foco = { x, largura: w, frente: a.limite.y1 + h }
    a.firmes.add(col)
    return frente
  }
  return null
}

/** O sofá do grupo e a pegada dele. */
function sofaDoGrupo(a: Sala): { sofa: Colocada; r: Ret } | null {
  for (const c of a.grupo) {
    const r = a.pegadas.get(c)
    if (c.tipo === 'sofa' && r !== undefined) return { sofa: c, r }
  }
  return null
}

/**
 * L-2: a mesa de centro entre o sofá e a tela, centrada nele, a 0,4-0,5 da frente dele e a `FRENTE_DA_TELA` ou mais da
 * tela. A frente reservada da TV sai durante a conta e volta só até `FRENTE_DA_TELA` (ou inteira, se a mesa não entrou).
 */
export function porMesaDeCentro(a: Sala, frente: Ret): Colocada | null {
  const f = a.foco
  const k = a.livres.indexOf(frente)
  const doSofa = sofaDoGrupo(a)
  if (f === null || k < 0 || doSofa === null) return null
  const { r } = doSofa
  a.livres.splice(k, 1)
  const { h } = pegadaLocal(a.s, MESA_DE_CENTRO, 'sul')
  let posta: Colocada | null = null
  for (const folga of FOLGAS_DA_MESA) {
    const y = r.y1 - folga - h / 2
    if (y - h / 2 < f.frente + FRENTE_DA_TELA - 1e-6) continue
    for (const dx of DESVIOS_DA_MESA) {
      posta = porExato(comBlocoLeve(a), 'mesaDeCentro', MESA_DE_CENTRO, { x: (r.x1 + r.x2) / 2 + dx, y }, 'sul', { chegada: [] })
      if (posta !== null) break
    }
    if (posta !== null) break
  }
  a.livres.push(posta === null ? frente : { x1: frente.x1, y1: frente.y1, x2: frente.x2, y2: f.frente + FRENTE_DA_TELA })
  return posta
}

/** Regra 12: o centro da peça a até `PEQUENA_ATE` de um móvel maior (não o de chão) ou da face da parede. */
function pertoDeMaior(a: Sala, col: Colocada): boolean {
  const r = a.pegadas.get(col)
  if (r === undefined) return false
  const area = (r.x2 - r.x1) * (r.y2 - r.y1)
  const c = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
  const L = a.limite
  if (Math.min(c.x - L.x1, L.x2 - c.x, c.y - L.y1, L.y2 - c.y) <= PEQUENA_ATE) return true
  return a.s.e.colocadas.some((o) => {
    const p = a.pegadas.get(o)
    if (o === col || o.chao || p === undefined || (p.x2 - p.x1) * (p.y2 - p.y1) <= area) return false
    return Math.hypot(c.x - Math.max(p.x1, Math.min(p.x2, c.x)), c.y - Math.max(p.y1, Math.min(p.y2, c.y))) <= PEQUENA_ATE
  })
}

/**
 * L-3: com o sofá de frente e um lado do U livre, a cadeira de balanço desse lado, colada ao braço do sofá e virada
 * para o eixo (com os dois livres, a sorte escolhe o primeiro), se ela fica perto de um móvel maior (regra 12). Entra
 * no grupo (o tapete passa por baixo dela).
 */
export function porBalanco(a: Sala): Colocada | null {
  const f = a.foco
  const doGrupoDoSofa = sofaDoGrupo(a)
  if (f === null || doGrupoDoSofa === null) return null
  const { sofa, r } = doGrupoDoSofa
  const ladoTomado = (lado: 'oeste' | 'leste'): boolean =>
    [...a.grupo].some((c) => {
      if (c === sofa) return false
      const p = centroDe(a, c)
      return lado === 'oeste' ? p.x < r.x1 : p.x > r.x2
    })
  const livres = (['oeste', 'leste'] as const).filter((lado) => !ladoTomado(lado))
  const leve = comBlocoLeve(a)
  for (const lado of a.s.sorte() < 0.5 ? livres : [...livres].reverse()) {
    // Colada ao braço do sofá (a TV é estreita: o braço do U de `doLado` de `grupoDaSala.ts` cairia em cima dele).
    const { w, h } = pegadaLocal(a.s, BALANCO, lado)
    const x = lado === 'oeste' ? r.x1 - w / 2 - COLA_DO_BALANCO : r.x2 + w / 2 + COLA_DO_BALANCO
    for (const y of [r.y1 + h / 2, (r.y1 + r.y2) / 2]) {
      const d = Math.hypot(x - f.x, y - f.frente)
      if (d < BALANCO_DO_FOCO[0] || d > BALANCO_DO_FOCO[1]) continue
      const col = porExato(leve, a.nomes.poltrona(lado), BALANCO, { x, y }, lado, { chegada: LADOS.filter((l) => l !== lado) })
      if (col === null) continue
      if (pertoDeMaior(a, col)) {
        doGrupo(a, col)
        return col
      }
      desfazer(a.s.e, col)
    }
  }
  return null
}
/** L-3: a folga entre a cadeira de balanço e o braço do sofá, e a distância do centro dela ao meio da tela (S3). */
const COLA_DO_BALANCO = 0.02
const BALANCO_DO_FOCO: readonly [number, number] = [1.6, 2.4]

/**
 * O bloco colado (`Sala.colada`) na sala de estar: os objetos de imagem têm medidas quebradas (1,25, 0,6, a TV de 1,5) e,
 * colados ao vizinho, dividem com ele a casa da divisa; toda outra casa que tocam segue tomada. A cópia divide tudo com
 * `a` (as pegadas, os livres, o grupo, o estado), menos o `colada`.
 */
export const comBlocoLeve = (a: Sala): Sala => ({ ...a, colada: true })

/**
 * L-4 e L-5: a luz colada (a `COLA_DA_LUZ`) ao lado de um assento do grupo, de qualquer lado (S6: a 0-0,5 dele). Vem antes
 * do tapete, que passa por baixo dela (`alem` de `tapeteSobOGrupo`). `doFim`: a lista do grupo ao contrário (a mesinha
 * da D rica procura o outro assento primeiro).
 */
const COLA_DA_LUZ = 0.05
export function luzDoGrupo(a: Sala, peca: string, tipo: TipoMobilia, doFim = false): Colocada | null {
  const leve = comBlocoLeve(a)
  const { w, h } = pegadaLocal(a.s, tipo, 'norte')
  for (const c of doFim ? [...a.grupo].reverse() : a.grupo) {
    const r = a.pegadas.get(c)
    if (r === undefined) continue
    for (const x of [r.x1 - w / 2 - COLA_DA_LUZ, r.x2 + w / 2 + COLA_DA_LUZ])
      for (const y of [(r.y1 + r.y2) / 2, r.y2 - h / 2, r.y1 + h / 2]) {
        const col = porExato(leve, peca, tipo, { x, y }, 'norte', { chegada: [...LADOS] })
        if (col !== null) return col
      }
  }
  return null
}

/**
 * L-6: o para-fogo diante da boca de cada lareira, no mundo (depois do puxão até a face): centrado, o lado norte a
 * `FOLGA_DO_PARA_FOGO` da frente dela, virado como ela, logo depois dela na lista. Entra só se cabe como está e se ainda
 * há `vagas` no teto de peças; quem o tira, se ele tapa a chegada a pé, é o `chegaNoMundo`.
 */
export function comParaFogo(g: GradeDaSala, pecas: readonly PecaPosta[], vagas: number): PecaPosta[] {
  const firmes = pecas.filter((p) => !ehMovelDoChao(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo)).map((p) => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro }))
  const t = tamanhoPadrao(PARA_FOGO, 'frente', g.lado)
  const out: PecaPosta[] = []
  let restam = vagas
  for (const p of pecas) {
    out.push(p)
    if (!LAREIRAS.has(p.tipo) || restam <= 0) continue
    const ang = (p.giro * Math.PI) / 180
    // A frente da lareira é o sul do desenho (as costas, o norte, vão na parede).
    const passo = p.altura / 2 + FOLGA_DO_PARA_FOGO * g.lado + t.height / 2
    const tela: PecaPosta = { peca: 'paraFogo', tipo: PARA_FOGO, x: p.x - Math.sin(ang) * passo, y: p.y + Math.cos(ang) * passo, giro: p.giro, largura: t.width, altura: t.height }
    const conferida = conferirNoMundo(g, [tela], [false], firmes).pecas[0]
    if (conferida === undefined || conferida.x !== tela.x || conferida.y !== tela.y) continue
    out.push(tela)
    restam -= 1
  }
  return out
}

/** L-14 (polimento A): o rádio com porta-retratos, de cima da mesa (`ehMovelDeCimaDaMesa`). */
const RADIO: TipoMobilia = 'radioComRetratos'
/** L-14: a mesa da C que leva o rádio (a de `mesaNaParede` de `arrumacaoSala.ts`, com o id `mesa`). */
const MESA_DO_RADIO: TipoMobilia = 'mesaQuadrada'
const PECA_DA_MESA = 'mesa'
/** L-14: a beira de trás do rádio a esta folga (casas) da beira de trás da mesa, dentro do tampo. */
const FOLGA_DO_RADIO = 0.05

/**
 * L-14: o rádio em cima da mesa encostada (a colocada com as costas numa parede, `mesaNaParede`; a do meio, S13, não
 * tem), no eixo dela, a beira de trás a `FOLGA_DO_RADIO` da beira de trás da mesa e o norte do desenho para a parede
 * (o estúdio: "olham o sul"), logo depois dela na lista. A direção da parede vem da colocada (a peça no mundo só leva o
 * `costas` quando o bloco encosta, e a mesa de 1 casa no bloco colado não leva). Conferido no mundo só contra as
 * paredes, o arco e o contorno (é de cima: nada por baixo conta); fora do lugar, não entra.
 */
export function comRadio(g: GradeDaSala, pecas: readonly PecaPosta[], colocadas: readonly Colocada[]): PecaPosta[] {
  const lado = colocadas.find((c) => c.tipo === MESA_DO_RADIO && c.peca === PECA_DA_MESA)?.costas
  const mesa = pecas.find((p) => p.tipo === MESA_DO_RADIO && p.peca === PECA_DA_MESA)
  if (mesa === undefined || lado === undefined) return [...pecas]
  const dir = girar(DIRECAO_DO_LADO[lado], { x: 0, y: 0 }, g.quadro.giro)
  const t = tamanhoPadrao(RADIO, 'frente', g.lado)
  const a = (mesa.giro * Math.PI) / 180
  // A meia fundura da mesa na direção da parede (a pegada girada projetada nela).
  const meiaMesa = (Math.abs(Math.cos(a) * dir.x + Math.sin(a) * dir.y) * mesa.largura + Math.abs(-Math.sin(a) * dir.x + Math.cos(a) * dir.y) * mesa.altura) / 2
  const passo = meiaMesa - FOLGA_DO_RADIO * g.lado - t.height / 2
  const giro = ((((Math.atan2(dir.x, -dir.y) * 180) / Math.PI) % 360) + 360) % 360
  const radio: PecaPosta = { peca: 'radio', tipo: RADIO, x: mesa.x + dir.x * passo, y: mesa.y + dir.y * passo, giro, largura: t.width, altura: t.height }
  const conferido = conferirNoMundo(g, [radio], [false], []).pecas[0]
  if (conferido === undefined || conferido.x !== radio.x || conferido.y !== radio.y) return [...pecas]
  const k = pecas.indexOf(mesa)
  return [...pecas.slice(0, k + 1), radio, ...pecas.slice(k + 1)]
}

/** L-7: os espelhos da quantidade, de costas numa parede que não é a do foco, no lugar livre mais perto do meio dela. */
export function porEspelhos(a: Sala, quantos: number): void {
  const meio = (lado: Lado): number => {
    const { primeira, ultima } = casasDaParede(a, lado)
    return (primeira + ultima + 1) / 2
  }
  for (let k = 0; k < quantos; k += 1) {
    const col = naParede(a, PECA_DO_ESPELHO, ESPELHO, { lados: LADOS.filter((l) => l !== 'norte'), nota: (lado, ao) => -NOTA_DO_MEIO * Math.abs(ao - meio(lado)) })
    if (col === null) return
  }
}

/** O canto de (`x`, `y`): as costas do piano (o lado reto) apontam para ele depois do giro da diagonal. */
const COSTAS_DO_CANTO: Readonly<Record<'oeste' | 'leste', Readonly<Record<'norte' | 'sul', Lado>>>> = { oeste: { norte: 'norte', sul: 'oeste' }, leste: { norte: 'leste', sul: 'sul' } }

/**
 * L-8: o piano de cauda na diagonal de um canto (E20: o canto oposto ao foco primeiro), girado 45° com o lado reto para o
 * canto e a curva para a sala; a caixa dele fica a `FOLGA_DA_CAIXA` das duas faces e conta como a pegada no quadro.
 */
export function porPianoNaDiagonal(a: Sala): Colocada | null {
  const s = a.s
  const L = a.limite
  const { w, h } = pegadaLocal(s, PIANO_DE_CAUDA, 'norte')
  const lado = (w + h) * Math.SQRT1_2
  const cantos: { x: 'oeste' | 'leste'; y: 'norte' | 'sul'; nota: number }[] = []
  for (const y of ['sul', 'norte'] as const) for (const x of ['oeste', 'leste'] as const) cantos.push({ x, y, nota: (y === 'sul' ? 2 : 0) + s.sorte() })
  cantos.sort((p, q) => q.nota - p.nota)
  for (const c of cantos) {
    const x1 = c.x === 'oeste' ? L.x1 + FOLGA_DA_CAIXA : L.x2 - FOLGA_DA_CAIXA - lado
    const y1 = c.y === 'norte' ? L.y1 + FOLGA_DA_CAIXA : L.y2 - FOLGA_DA_CAIXA - lado
    const r: Ret = { x1, y1, x2: x1 + lado, y2: y1 + lado }
    if (r.x1 < L.x1 || r.x2 > L.x2 || r.y1 < L.y1 || r.y2 > L.y2) continue
    if (!temParede(a, c.y, r.x1, r.x2) || !temParede(a, c.x, r.y1, r.y2)) continue
    if (a.livres.some((z) => sobrepoe(r, z)) || ocupado(a, r)) continue
    const centro = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
    const col = por(s, 'piano', PIANO_DE_CAUDA, centro, COSTAS_DO_CANTO[c.x][c.y], { bloco: blocoTocado(r), chegada: [OPOSTO[c.x], OPOSTO[c.y]], graus: GIRO_DA_DIAGONAL })
    if (col === null) continue
    a.pegadas.set(col, r)
    return col
  }
  return null
}

/**
 * L-11: a mesa do dono da B rica com o dossel do senhor de costas na parede atrás dela (S12): a mesa comprida paralela,
 * centrada nele, a `FOLGA_DO_DOSSEL` da frente dele, e 1 casa livre na frente da mesa. `pertoDoGrupo` é a conta de
 * `arrumacaoSala.ts` (a mesa não encosta num assento do grupo do foco). Sem lugar, nada fica posto.
 */
export function mesaDoDonoComDossel(a: Sala, pertoDoGrupo: (a: Sala, m: Colocada) => boolean): boolean {
  for (const { lado, ao } of lugaresNaParede(a, DOSSEL, { nota: (l) => (l === 'norte' ? -NOTA_LONGE_DO_FOCO : 0) }).slice(0, LUGARES_DO_DONO)) {
    const livres = a.livres.length
    const entrou = emGrupo(a.s, () => {
      const dossel = medidaNaParede(a, DOSSEL, lado)
      const mesa = medidaNaParede(a, MESA_DO_DONO, lado)
      // A mesa e o dossel pelo bloco leve: a mesa a 0,92 da face entra pouco na casa colada no dossel.
      const leve = comBlocoLeve(a)
      const m = porExato(leve, 'mesa', MESA_DO_DONO, naFaceDa(a, lado, ao, dossel.fundo + FOLGA_DO_DOSSEL + mesa.fundo / 2), lado, { chegada: [] })
      if (m === null || pertoDoGrupo(a, m)) return false
      const frente = naFaceDa(a, lado, ao, dossel.fundo + FOLGA_DO_DOSSEL + mesa.fundo + FRENTE_DO_DONO / 2)
      const meia = aoLongoNorteSul(lado) ? { x: mesa.comprido / 2, y: FRENTE_DO_DONO / 2 } : { x: FRENTE_DO_DONO / 2, y: mesa.comprido / 2 }
      const livre: Ret = { x1: frente.x - meia.x, y1: frente.y - meia.y, x2: frente.x + meia.x, y2: frente.y + meia.y }
      // A frente de quem serve tem de estar livre já agora (o grupo e o foco vêm antes).
      if (ocupado(a, livre)) return false
      a.livres.push(livre)
      return porExato(leve, 'dossel', DOSSEL, naFaceDa(a, lado, ao, dossel.fundo / 2), lado, { encosta: true, chegada: LADOS.filter((l) => l !== lado && l !== OPOSTO[lado]) }) !== null
    })
    if (entrou) return true
    a.livres.length = livres
  }
  return false
}

/** As costas do desenho do sofá de canto (encosto no norte e no oeste) para o canto das paredes `lado` e `lateral`. */
function costasDoCanto(lado: Lado, lateral: Lado): Lado {
  const k = LADOS.findIndex((l, i) => {
    const par = [l, LADOS[(i + LADOS.length - 1) % LADOS.length]]
    return par.includes(lado) && par.includes(lateral)
  })
  return LADOS[Math.max(0, k)]
}

/**
 * L-12, a C: o sofá de canto no canto, com o encosto nas duas paredes, e o sofá colado a ele na parede `lado` (o L de
 * E29). `nota` ordena as paredes (a comprida primeiro); a vez gira a lista, como o `pular` do sofá sozinho. Devolve o
 * sofá (o canto vai a `firmes` junto), ou `null` sem lugar.
 */
export function porSofaEmL(a: Sala, nota: (lado: Lado) => number): Colocada | null {
  const s = a.s
  const L = a.limite
  const jeitos: { lado: Lado; fim: 'menos' | 'mais'; nota: number }[] = []
  for (const lado of LADOS) for (const fim of ['menos', 'mais'] as const) jeitos.push({ lado, fim, nota: nota(lado) + 2 * s.sorte() })
  jeitos.sort((p, q) => q.nota - p.nota)
  const vez = a.vez % jeitos.length
  const posto: { sofa: Colocada | null } = { sofa: null }
  for (const j of [...jeitos.slice(vez), ...jeitos.slice(0, vez)]) {
    const lateral = j.fim === 'menos' ? ladoDoMenos(j.lado) : OPOSTO[ladoDoMenos(j.lado)]
    const face = aoLongoNorteSul(j.lado) ? [L.x1, L.x2] : [L.y1, L.y2]
    const sentido = j.fim === 'menos' ? 1 : -1
    const sofa = medidaNaParede(a, 'sofa', j.lado)
    const aoDoCanto = (j.fim === 'menos' ? face[0] : face[1]) + sentido * (FOLGA_DO_CANTO + LADO_DO_CANTO / 2)
    const aoDoSofa = aoDoCanto + sentido * (LADO_DO_CANTO / 2 + COLA_DO_SOFA + sofa.comprido / 2)
    const de = Math.min(aoDoCanto - LADO_DO_CANTO / 2, aoDoSofa - sofa.comprido / 2)
    const ate = Math.max(aoDoCanto + LADO_DO_CANTO / 2, aoDoSofa + sofa.comprido / 2)
    // O trecho da parede lateral que o canto encosta: a casa junto da parede `lado`.
    const naLateral = j.lado === 'norte' ? [L.y1, L.y1 + LADO_DO_CANTO] : j.lado === 'sul' ? [L.y2 - LADO_DO_CANTO, L.y2] : j.lado === 'oeste' ? [L.x1, L.x1 + LADO_DO_CANTO] : [L.x2 - LADO_DO_CANTO, L.x2]
    if (!temParede(a, j.lado, de, ate) || !temParede(a, lateral, naLateral[0], naLateral[1])) continue
    // O canto pelo bloco leve: colado ao sofá, ele entra 0,2 na casa do sofá e, pelo bloco de sempre, a dividiria.
    const leve = comBlocoLeve(a)
    const entrou = emGrupo(s, () => {
      const canto = porExato(leve, 'sofaDeCanto', CANTO, naFaceDa(a, j.lado, aoDoCanto, LADO_DO_CANTO / 2), costasDoCanto(j.lado, lateral), { encosta: true, chegada: [OPOSTO[j.lado], OPOSTO[lateral]] })
      if (canto === null) return false
      posto.sofa = porExato(leve, a.nomes.assento, 'sofa', naFaceDa(a, j.lado, aoDoSofa, sofa.fundo / 2), j.lado, { encosta: true, chegada: LADOS.filter((l) => l !== j.lado) })
      if (posto.sofa === null) return false
      a.firmes.add(canto)
      return true
    })
    if (entrou) return posto.sofa
  }
  return null
}
