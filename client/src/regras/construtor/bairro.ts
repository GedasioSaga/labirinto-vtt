/**
 * O BAIRRO COM FORMA: um contorno que ele desenhou e pode puxar. Dentro dele nascem as ruas que faltam, os dois lados de cada rua
 * são do bairro e as casas vêm sozinhas. O que ele fez à mão (rua, casa, praça) fica; o que nasceu sozinho cede.
 *
 * Uma zona só pintada na beira da rua não tem contorno: `darForma` (`noBairro.ts`) desenha um em volta dela.
 */
import { areaDoContorno, caixaDosPontos, caixasSeTocam, curto, dentroDoContorno, medirLinha, type Caixa, type Ponto } from '../cidade/contas'
import { aguaEm } from '../cidade/mar/campo'
import { arruar, chaoDaRua } from './arruar'
import { ZONAS, ehVazia } from './catalogo'
import type { Cidade } from './cidade'
import { fazer, naoDa } from './fazer'
import { contornoEnxuto, distanciaAoContorno, juntarManchas, pontoCurto, tirarContornos, type Pincelada } from './indice'
import { VAGO, caixasDaLinha, contornoDoBairro, linhaDaRua, temForma, type ZonaComForma } from './lugares'
import { Recusa } from './mesa'
import { EM_VOLTA_DA_RUA, partir, tirarRua } from './ruas'
import { LADOS, type Feito, type Rua, type Zona } from './tipos'
import { apagarZonaInteira, mudarZona, novaZona, pintarLados, type Dentro, type JeitoDaZona } from './zonas'

/** Menos chão que isto, em quadrados, não cabe nem uma fila de casas. */
export const MENOR_BAIRRO = 90
/** O traço à mão vira poucos pontos de puxar; o do pincel guarda mais, para não perder o que ele pintou. */
export const [PONTOS_A_MAO, PONTOS_DO_PINCEL] = [20, 34]
/** A parte de uma linha ou de um contorno que já vale por ele inteiro. */
export const QUASE_TODA = 0.6
/** Quanto uma rua do bairro pode sobrar para fora do contorno antes de ser aparada. */
const SOBRA_DA_RUA = 2.5
/** Pedaço de rua menor que isto, depois de aparado, sai. */
const TOCO = 6
/** Diferença de chão que é só o arredondamento do contorno, em quadrados. */
const NEM_MUDOU = 8
/** Cada casa de um lugar vazio, em quadrados de beira. */
const BEIRA_DE_UMA_CASA = 12
/** Uma rua se apara em poucos pedaços; mais voltas que isto é conta que não acaba. */
const TETO_DE_CORTES = 9

/** O pedaço de chão que um contorno cerca. */
export interface Cercado {
  readonly caixa: Caixa
  readonly dentro: Dentro
}
export function noContorno(contorno: readonly Ponto[]): Cercado {
  const caixa = caixaDosPontos(contorno)
  return { caixa, dentro: (x, y) => x >= caixa[0] && x <= caixa[2] && y >= caixa[1] && y <= caixa[3] && dentroDoContorno(contorno, x, y) }
}
export const doBairro = (zona: ZonaComForma): Cercado => noContorno(contornoDoBairro(zona))
export const ruasPerto = (c: Cidade, caixa: Caixa): Rua[] => [...new Set(c.ruas.perto(caixa).map((s) => s.id))].map((id) => c.exige('ruas', id))
/** Um bairro sem contorno não chega aqui: quem chama leu o número dele nos que têm. */
export function exigeBairro(c: Cidade, id: number): ZonaComForma {
  const zona = c.exige('zonas', id)
  if (!temForma(zona)) throw new Error(`O bairro ${id} não tem contorno.`)
  return zona
}

/** Nenhum ponto sai do mapa, e nenhum se repete. */
export function noMapa(c: Cidade, p: readonly Ponto[]): readonly Ponto[] {
  const { largura: L, altura: A } = c.mesa
  return p.map(([x, y]): Ponto => [curto(Math.max(2, Math.min(L - 2, x))), curto(Math.max(2, Math.min(A - 2, y)))]).filter((v, i, t) => i === 0 || v[0] !== t[i - 1][0] || v[1] !== t[i - 1][1])
}

// ---------------------------------------------------------------- desenhar e mudar a forma

/** O traço à mão se limpa: uma volta que se cruza vira o contorno do que ela cercou. */
export function formaAMao(traco: readonly Ponto[]): readonly Ponto[] | null {
  const p = juntarManchas([traco], [])
  return p && contornoEnxuto(p, PONTOS_A_MAO)
}
export function formaDoPincel(linha: readonly Ponto[], raio: number): readonly Ponto[] | null {
  const p = juntarManchas([], [{ linha, raio }])
  return p && contornoEnxuto(p, PONTOS_DO_PINCEL)
}

export type JeitoDoBairro = JeitoDaZona & Pick<Zona, 'tracado' | 'curva' | 'torto'>
const TORTO_DE_SEMPRE = 0.3
export function porBairro(c: Cidade, contorno: readonly Ponto[] | null, jeito: JeitoDoBairro): Feito<number> {
  const nome = ehVazia(jeito) ? 'Deixar vazio' : `Desenhar ${ZONAS[jeito.tipo].nome.toLowerCase()}`
  return fazer(c, nome, contorno && meioDe(contorno), () => {
    const p = contorno === null ? [] : noMapa(c, contorno)
    if (p.length < 3 || areaDoContorno(p) < MENOR_BAIRRO) throw new Recusa('O bairro ficou pequeno demais. Desenhe um pedaço maior.')
    const zona = c.mesa.poe('zonas', novaZona(c, jeito, { p, curva: jeito.curva === true, tracado: jeito.tracado ?? 'torto', torto: jeito.torto ?? TORTO_DE_SEMPRE, ordem: c.mesa.proximo }))
    const posto = exigeBairro(c, zona.id)
    tomarChao(c, posto, () => true, true)
    encherDeRuas(c, posto)
    return zona.id
  })
}
export function meioDe(p: readonly Ponto[]): Ponto {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}

/** O contorno muda: o chão que saiu volta a quem era, e só o pedaço novo ganha rua e casa. */
export function mudarForma(c: Cidade, id: number, partes: Partial<Zona>, nome = 'Mudar a forma do bairro'): Feito<number> {
  return fazer(c, nome, partes.p === undefined ? null : meioDe(partes.p), () => {
    const antes = exigeBairro(c, id)
    const p = noMapa(c, partes.p ?? antes.p)
    if (p.length < 3 || areaDoContorno(p) < MENOR_BAIRRO) throw new Recusa('Sobraria pouco do bairro. Para tirar tudo, use Apagar.')
    c.mesa.troca('zonas', id, { ...partes, p })
    const zona = exigeBairro(c, id)
    const velho = doBairro(antes)
    largarChao(c, antes, velho)
    const novo = contornoDoBairro(zona)
    apararRuas(c, (x, y) => velho.dentro(x, y) && distanciaAoContorno(novo, x, y) > SOBRA_DA_RUA, velho.caixa, (r) => r.da === id)
    tomarChao(c, zona, (x, y) => !velho.dentro(x, y))
    encherDeRuas(c, zona)
    return id
  })
}
export const moverPontoDoBairro = (c: Cidade, id: number, k: number, alvo: Ponto): Feito<number> => mudarForma(c, id, { p: exigeBairro(c, id).p.map((v, i) => (i === k ? alvo : v)) }, 'Puxar o ponto')
export function porPontoNoBairro(c: Cidade, id: number, k: number, alvo: Ponto): Feito<number> {
  const { p } = exigeBairro(c, id)
  return fazer(c, 'Pôr um ponto', null, () => c.mesa.troca('zonas', id, { p: [...p.slice(0, k), pontoCurto(alvo), ...p.slice(k)] }).id)
}
export function tirarPontoDoBairro(c: Cidade, id: number, k: number): Feito<number> {
  const { p } = exigeBairro(c, id)
  return p.length < 4 ? naoDa('Um bairro precisa de pelo menos 3 pontos.') : mudarForma(c, id, { p: p.filter((_, i) => i !== k) }, 'Tirar um ponto')
}
/** O traço que aumenta (`mais`) ou diminui o bairro: uma pincelada ou um contorno. */
export function somarForma(c: Cidade, id: number, traco: Pincelada | { readonly contorno: readonly Ponto[] }, mais: boolean): Feito<number> {
  const dele = contornoDoBairro(exigeBairro(c, id))
  const p = comOTraco(dele, traco, mais)
  if (p === null) return naoDa('Sobraria pouco do bairro. Para tirar tudo, use Apagar.')
  if (Math.abs(areaDoContorno(p) - areaDoContorno(dele)) < NEM_MUDOU) return naoDa(mais ? 'Este pedaço já é do bairro. Pinte para fora da beira dele.' : 'O pincel não passou por cima do bairro.')
  // O pedaço solto não aumenta nada: o contorno é um só, e o bairro pularia para lá.
  if (mais && dele.filter((v) => distanciaAoContorno(p, ...v) < 1.5).length < dele.length * QUASE_TODA) return naoDa('Comece encostado no bairro: o pedaço novo precisa tocar nele.')
  return mudarForma(c, id, { p: contornoEnxuto(p, PONTOS_DO_PINCEL) }, mais ? 'Aumentar o bairro' : 'Diminuir o bairro')
}
function comOTraco(dele: readonly Ponto[], traco: Pincelada | { readonly contorno: readonly Ponto[] }, mais: boolean): readonly Ponto[] | null {
  if ('contorno' in traco) return mais ? juntarManchas([dele, traco.contorno], []) : tirarContornos(dele, [traco.contorno])
  return mais ? juntarManchas([dele], [traco]) : juntarManchas([dele], [], [traco])
}

// ---------------------------------------------------------------- de quem é o chão

/** O bairro toma o chão em que ele manda. `tudo`: também o que era só pintado e o que estava vazio de propósito. */
export function tomarChao(c: Cidade, zona: ZonaComForma, onde: Dentro, tudo = false): void {
  const { dentro, caixa } = doBairro(zona)
  const vazia = ehVazia(zona)
  const meu: Dentro = (x, y) => dentro(x, y) && onde(x, y) && mandaAqui(c, zona, x, y)
  const cede = (outra: number): boolean => tudo || c.bairros.has(outra)
  pintarLados(c, meu, caixa, (f) => {
    if (f[2] !== 0 && !cede(f[2])) return [f[2], f[3]]
    if (vazia) return [VAGO, 0]
    return f[2] === zona.id ? [f[2], f[3]] : [zona.id, 0]
  })
  for (const o of c.casas.perto(caixa)) {
    const casa = c.pega('casas', o.id)
    if (casa === null || casa.zona === zona.id || !cede(casa.zona) || !meu(casa.x, casa.y)) continue
    if (!casa.mao && !casa.trancada) c.mesa.tira('casas', casa.id)
    else if (!vazia) c.mesa.troca('casas', casa.id, { zona: zona.id })
  }
  if (vazia) apararRuas(c, meu, caixa, nasceuSozinha)
}
export const nasceuSozinha = (r: Rua): boolean => (r.da ?? 0) > 0
/** Neste chão do contorno dele, nenhum outro bairro desenhado depois cobre. */
export const mandaAqui = (c: Cidade, zona: ZonaComForma, x: number, y: number): boolean => (c.donoDoChao(x, y)?.id ?? zona.id) === zona.id

/** O chão que era deste bairro e não é mais: a beira das ruas passa ao bairro de baixo, ou a ninguém. */
export function largarChao(c: Cidade, antes: Zona, { dentro, caixa }: Cercado): void {
  const perdeu: Dentro = (x, y) => dentro(x, y) && c.donoDoChao(x, y)?.id !== antes.id
  pintarLados(c, perdeu, caixa, (f) => (f[2] === antes.id || (ehVazia(antes) && f[2] === VAGO) ? [0, 0] : [f[2], f[3]]))
  for (const o of c.casas.perto(caixa)) if (o.casa.zona === antes.id && !o.casa.mao && !o.casa.trancada && perdeu(o.casa.x, o.casa.y)) c.mesa.tira('casas', o.id)
  for (const { zona, caixa: dele } of [...c.bairros.values()]) if (zona.id !== antes.id && caixasSeTocam(dele, caixa)) tomarChao(c, zona, perdeu)
}

// ---------------------------------------------------------------- as ruas de dentro

export function encherDeRuas(c: Cidade, zona: ZonaComForma, ate = performance.now() + c.folego): void {
  const { dentro, caixa } = doBairro(zona)
  const novas: Rua[] = []
  const acabou = arruar(c, zona, (p, jeito) => {
    const rua = c.mesa.poe('ruas', { id: 0, p, tipo: jeito.grande ? 'pedra' : 'cascalho', travessia: 'auto', faixas: { e: [], d: [] }, da: zona.id, ...jeito })
    novas.push(rua)
    return rua
  }, ate)
  if (acabou) c.porAbrir.delete(zona.id)
  else c.porAbrir.set(zona.id, null)
  if (novas.length === 0) return
  c.acomodar(novas.flatMap((r) => caixasDaLinha(linhaDaRua(r), r.largura / 2 + 3)))
  pintarLados(c, (x, y) => dentro(x, y) && mandaAqui(c, zona, x, y), caixa, () => [zona.id, 0], novas.map((r) => r.id))
}

/** As ruas que não couberam no quadro do gesto. Devolve se ainda falta; com algo desfeito à espera, nada nasce. */
export function continuarRuas(c: Cidade, ate = Infinity): boolean {
  if (c.mesa.desfeitos.length > 0) return false
  for (const [id, gesto] of c.porAbrir) {
    c.porAbrir.delete(id)
    const zona = c.bairros.get(id)?.zona
    if (zona === undefined || gesto === null || !c.mesa.feitos.includes(gesto)) continue
    c.mesa.gesto('abrir as ruas', () => encherDeRuas(c, zona, ate), gesto)
    if (c.porAbrir.has(id)) c.porAbrir.set(id, gesto)
    break
  }
  c.atualizarLotes(ate)
  return c.porAbrir.size > 0
}

/** Tira das ruas que nasceram sozinhas o pedaço em que `dentro(x, y)`. O toco que sobrar sai junto. */
export function apararRuas(c: Cidade, dentro: Dentro, caixa: Caixa, serve: (rua: Rua) => boolean): void {
  for (const primeira of ruasPerto(c, caixa)) {
    let rua: Rua | null = serve(primeira) ? primeira : null
    for (let volta = 0; rua !== null && volta < TETO_DE_CORTES; volta += 1) rua = aparar(c, rua, dentro)
  }
}
/** Um corte. Devolve o que sobrou depois dele, que ainda pode ter outro pedaço para tirar. */
function aparar(c: Cidade, rua: Rua, dentro: Dentro): Rua | null {
  const medida = medirLinha(linhaDaRua(rua))
  const n = Math.max(2, Math.ceil(medida.total))
  const em = (i: number): Ponto => medida.em((i / n) * medida.total)
  let a = 0
  while (a <= n && !dentro(...em(a))) a += 1
  if (a > n) return null
  let b = a
  while (b < n && dentro(...em(b + 1))) b += 1
  // O corte cai um passo antes: a ponta não pode ficar em cima do que ela contorna.
  const [corte, fim] = [em(Math.max(0, a - 1)), em(Math.min(n, b + 1))]
  const [antes, resto] = a - 1 <= n * 0.02 ? [null, rua] : partir(c, rua, corte)
  if (resto === null) return null
  const [meio, depois] = b + 1 >= n * 0.98 ? [resto, null] : partir(c, resto, fim)
  tirarRua(c, c.exige('ruas', meio.id))
  if (antes !== null) tirarToco(c, antes)
  return depois === null ? null : tirarToco(c, depois)
}
function tirarToco(c: Cidade, rua: Rua): Rua | null {
  if (medirLinha(linhaDaRua(rua)).total >= TOCO) return rua
  tirarRua(c, rua)
  return null
}

export function naAgua(c: Cidade): Dentro {
  const campo = c.campo()
  return (x, y) => aguaEm(campo, x, y) > -0.5
}

/** Outras ruas e outras casas no mesmo contorno. O que ele mexeu ou trancou fica. */
export function refazerBairro(c: Cidade, id: number): Feito<number> {
  const antes = c.exige('zonas', id)
  return fazer(c, 'Refazer o bairro', temForma(antes) ? meioDe(antes.p) : null, () => {
    const zona = c.mesa.troca('zonas', id, { semente: antes.semente + 1 })
    tirarAsDele(c, zona)
    if (!temForma(zona)) return id
    tomarChao(c, zona, () => true)
    encherDeRuas(c, zona)
    return id
  })
}
function tirarAsDele(c: Cidade, zona: Zona): void {
  for (const r of [...c.mesa.t.ruas.values()]) if (r.da === zona.id) tirarRua(c, r)
  for (const casa of [...c.mesa.t.casas.values()]) if (casa.zona === zona.id && !casa.mao && !casa.trancada) c.mesa.tira('casas', casa.id)
}

/** O que muda no bairro e pode pedir outra rua. */
const DAS_RUAS: readonly (keyof Zona)[] = ['tipo', 'tamanho', 'aperto', 'quintal', 'tracado']
/** Muda a ficha do bairro. O traçado e o tipo mexem nas ruas; o estilo troca o chão delas; o resto é só das casas. */
export function mudarBairro(c: Cidade, id: number, partes: Partial<Zona>, nome: string): Feito<number> {
  return fazer(c, nome, null, () => {
    const antes = c.exige('zonas', id)
    mudarZona(c, id, partes, nome)
    const zona = c.exige('zonas', id)
    if (!temForma(zona)) return id
    const [vazia, eraVazia] = [ehVazia(zona), ehVazia(antes)]
    if ((partes.tracado !== undefined && partes.tracado !== antes.tracado) || vazia !== eraVazia) {
      tirarAsDele(c, zona)
      tomarChao(c, zona, () => true, vazia || eraVazia)
    }
    if (partes.estilo !== undefined && partes.estilo !== antes.estilo) trocarOChao(c, zona)
    if (DAS_RUAS.some((k) => k in partes)) encherDeRuas(c, zona)
    return id
  })
}
function trocarOChao(c: Cidade, zona: Zona): void {
  for (const r of [...c.mesa.t.ruas.values()]) {
    if (r.da !== zona.id) continue
    const nova = c.mesa.troca('ruas', r.id, chaoDaRua(zona, r.grande === true))
    c.acomodar(caixasDaLinha(linhaDaRua(nova), Math.max(r.largura, nova.largura) / 2 + EM_VOLTA_DA_RUA))
  }
}

/** Os lugares vazios de propósito dentro do bairro, contados em casas. */
export function vaziosDoBairro(c: Cidade, id: number): number {
  const { dentro, caixa } = doBairro(exigeBairro(c, id))
  let n = 0
  for (const rua of ruasPerto(c, caixa)) {
    const medida = medirLinha(linhaDaRua(rua))
    for (const lado of LADOS) {
      for (const [a, b, z] of rua.faixas[lado]) {
        const [x, y] = medida.em(((a + b) / 2) * medida.total)
        if (z === VAGO && dentro(x, y) && c.donoDoChao(x, y)?.id === id) n += Math.max(1, Math.round(((b - a) * medida.total) / BEIRA_DE_UMA_CASA))
      }
    }
  }
  return n
}
export function encherVazios(c: Cidade, id: number): Feito<number> {
  const zona = exigeBairro(c, id)
  return fazer(c, 'Encher os vazios', meioDe(zona.p), () => {
    if (vaziosDoBairro(c, id) === 0) throw new Recusa('Não há lugar vazio neste bairro.')
    const { dentro, caixa } = doBairro(zona)
    pintarLados(c, (x, y) => dentro(x, y) && c.donoDoChao(x, y)?.id === id, caixa, (f) => (f[2] === VAGO ? [id, 0] : [f[2], f[3]]))
    return id
  })
}

export function apagarBairro(c: Cidade, id: number): Feito<number> {
  return fazer(c, 'Apagar o bairro', null, () => {
    const zona = c.exige('zonas', id)
    if (temForma(zona)) {
      const lugar = doBairro(zona)
      tirarAsDele(c, zona)
      // Sem contorno ela não manda em chão nenhum; se sobrou casa dele, continua existindo só para ela.
      c.mesa.troca('zonas', id, { p: undefined })
      largarChao(c, zona, lugar)
    }
    apagarZonaInteira(c, id)
    return id
  })
}
