import type { Agua } from '../../types/map'
import { caixaDosAneis } from './aneis'
import { beirasDaAgua, RASO_DO_FUNDO_EM_CASAS } from './bancos'
import { chavesDasCelulas } from './celulasDoRecorte'
import { ajustesDaAgua, corProntaDaAgua, larguraDoRio } from './dados'
import { curvaGuardada } from './forma'
import { forcasDaViva } from './viva'
import { formaDaLisa, formasNaCaixa, lisasDaAgua, margemDaBeira, salasDeFundo, semAreiaDaBeira, type EntornoDaAgua, type FormaDoEntorno, type PecaLisa } from './entorno'
import { CASA_U, VAGAS_DO_CAMPO, buracoDoCampo, caixaDoCorpo, campoDoCorpo, comporCampo, porOBuraco, texelParaCaber, unirCaixas, uPorPx, type CaixaEmTexels, type CampoComposto, type CorpoDoCampo, type FormaDoBuraco } from './campo'

/**
 * ÁGUA: cada `Agua` do mapa (ou do recorte do jogador) vira o corpo do campo
 * (`campo.ts`), em unidades do protótipo. O jogador recebe a água já cortada
 * (`Agua.recorte`): os pontos vêm vazios e o corpo sai dos trechos.
 */

function rgbDe(hex: string): [number, number, number] {
  const v = Number.parseInt(hex.slice(1, 7), 16)
  return Number.isFinite(v) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : [75, 135, 168]
}

const escalar = (xy: readonly number[], k: number): number[] => xy.map((v) => v * k)

/**
 * A água de esgoto (a cor pronta de 08/12/2026): a sujeira boia nela e a espuma sai encardida. O jogador não recebe
 * a `corPronta` (`aguaParaJogador`), então a cor da pronta também vale: ele vê a mesma água que o mestre.
 */
export function ehAguaDeEsgoto(agua: Pick<Agua, 'cor' | 'corPronta' | 'liquido'>): boolean {
  if (agua.liquido === 'lava') return false
  return agua.corPronta === 'esgoto' || agua.cor.toLowerCase() === corProntaDaAgua('esgoto').toLowerCase()
}

/** A ÁGUA VIVA no corpo: nada quando as três medidas do desenho estão no 0 (a névoa é só da cortina). */
function vivaDoCorpo(agua: Agua): Pick<CorpoDoCampo, 'viva'> {
  const { funda, veios, beiraQuebrada } = forcasDaViva(agua)
  return funda + veios + beiraQuebrada === 0 ? {} : { viva: { funda, veios, beira: beiraQuebrada } }
}

/** Posição ao longo da polilinha, a partir de `s0`. */
function aoLongo(xy: readonly number[], s0: number): number[] {
  const s = [s0]
  for (let i = 2; i + 1 < xy.length; i += 2) s.push(s[s.length - 1] + Math.hypot(xy[i] - xy[i - 2], xy[i + 1] - xy[i - 1]))
  return s
}

/**
 * ANEL no jogador: o comprimento da volta (u). Ele não recebe a forma, só os trechos que conhece. Conhecendo a
 * emenda, um trecho começa em 0 e outro acaba no mesmo ponto: o fim deste é a volta exata. Sem a emenda à vista,
 * a volta não aparece em lugar nenhum e o maior fim conhecido basta (a correnteza segue contínua no que ele vê).
 */
function voltaDoRecorte(trechos: readonly { xy: number[]; s: number[] }[]): number {
  let maior = 0
  for (const t of trechos) maior = Math.max(maior, t.s[t.s.length - 1])
  const inicio = trechos.find((t) => t.s[0] <= 1e-3)
  if (inicio === undefined) return maior
  for (const t of trechos) {
    const n = t.xy.length
    if (t !== inicio && Math.hypot(t.xy[n - 2] - inicio.xy[0], t.xy[n - 1] - inicio.xy[1]) < 0.5) return t.s[t.s.length - 1]
  }
  return maior
}

/** O retângulo do mapa em u, ou nada (mapa sem tamanho, ou sem entorno). */
function limiteEmU(entorno: EntornoDaAgua | undefined, k: number): CorpoDoCampo['limite'] {
  const m = entorno?.mapa ?? null
  return m === null ? undefined : { x0: 0, y0: 0, x1: m.largura * k, y1: m.altura * k }
}

/** No mar do fundo, o campo só vai até onde o raso da areia aparece: todo texel dele é água ou areia. */
function limiteDoFundo(agua: Agua, grid: number, k: number): CorpoDoCampo['limite'] {
  const caixa = caixaDosAneis(agua.bancos ?? [])
  if (caixa === null) return undefined
  const folga = grid * RASO_DO_FUNDO_EM_CASAS
  return { x0: (caixa.x0 - folga) * k, y0: (caixa.y0 - folga) * k, x1: (caixa.x1 + folga) * k, y1: (caixa.y1 + folga) * k }
}

/**
 * A marca de margem de cada linha (px de mundo), ou nada quando toda a beira é margem. `lisas`: o Chão Liso por cima
 * desta água; `fundo`: as salas por baixo dela.
 */
function margemDasLinhas(linhas: readonly (readonly number[])[], entorno: EntornoDaAgua | undefined, grid: number, lisas: readonly PecaLisa[], fundo: readonly FormaDoEntorno[]): (Uint8Array | null)[] | undefined {
  if (entorno === undefined) return undefined
  const marcas = linhas.map((xy) => margemDaBeira(xy, entorno, grid, lisas, fundo))
  return marcas.some((m) => m !== null) ? marcas : undefined
}

/**
 * O corpo do campo desta água, ou `null` (forma que não fecha, recorte vazio).
 * `entorno` (`lib/agua/entorno.ts`): o mapa corta o campo e tira a margem da
 * beira na borda. Sem entorno, como antes.
 */
export function corpoDaAgua(agua: Agua, grid: number, entorno?: EntornoDaAgua): CorpoDoCampo | null {
  const k = uPorPx(grid)
  const ajustes = ajustesDaAgua(agua)
  const limite = agua.doFundo === true && agua.recorte === undefined ? limiteDoFundo(agua, grid, k) : limiteEmU(entorno, k)
  const base = {
    id: agua.id,
    tipo: agua.tipo,
    cor: rgbDe(agua.cor),
    velocidade: ajustes.velocidade,
    ondas: ajustes.ondas,
    espuma: ajustes.espuma,
    ...(agua.liquido === 'lava' ? { lava: 1 } : {}),
    ...(limite === undefined ? {} : { limite }),
    // NÍVEL, CANAL, PARADA E ESGOTO (08/12/2026): só desenho; a lava não tem nenhum deles.
    ...(agua.liquido !== 'lava' && agua.tipo === 'lago' && agua.parada === true ? { parada: 1 } : {}),
    ...(agua.liquido !== 'lava' && agua.tipo === 'rio' && agua.beira === 'pedra' ? { pedra: 1 } : {}),
    ...(ehAguaDeEsgoto(agua) ? { esgoto: 1 } : {}),
    ...(agua.liquido === 'lava' ? {} : vivaDoCorpo(agua)),
  }
  const recorte = agua.recorte
  if (agua.tipo === 'rio') {
    const meia = (larguraDoRio(agua) * CASA_U) / 2
    const anel = agua.anel === true && agua.liquido !== 'lava'
    if (recorte !== undefined) {
      const trechos = (recorte.trechos ?? []).filter((t) => t.pontos.length >= 4).map((t) => {
        const xy = escalar(t.pontos, k)
        return { xy, s: aoLongo(xy, t.s0 * k) }
      })
      if (trechos.length === 0) return null
      return { ...base, meia, trechos, ...(anel ? { anel: voltaDoRecorte(trechos) } : {}) }
    }
    const xy = escalar(curvaGuardada(agua, grid), k)
    if (xy.length < 4) return null
    const s = aoLongo(xy, 0)
    return { ...base, meia, trechos: [{ xy, s }], ...(anel ? { anel: s[s.length - 1] } : {}) }
  }
  // O Chão Liso que fica por cima DESTA água (mais da metade dele nela), como quem vê a recebe.
  const lisas = lisasDaAgua(agua, grid, entorno)
  // A sala que guarda mais da metade DESTA água fica por baixo dela: a beira junto dela segue margem.
  const fundo = salasDeFundo(agua, grid, entorno)
  if (recorte !== undefined) {
    const chaves = chavesDasCelulas(recorte)
    const { areia } = recorte
    if (chaves.size === 0 && areia === undefined) return null
    const bancos = areia === undefined ? undefined : { margens: areia.margens.filter((m) => m.length >= 4).map((m) => escalar(m, k)), lado: recorte.celula * k, chaves: chavesDasCelulas(areia) }
    const linhas = (recorte.margens ?? []).filter((m) => m.length >= 4)
    const margem = margemDasLinhas(linhas, entorno, grid, lisas, fundo)
    const semAreia = semAreiaDasLinhas(linhas, agua, grid)
    return { ...base, margens: linhas.map((m) => escalar(m, k)), celulas: { lado: recorte.celula * k, chaves }, ...(agua.doFundo === true ? { aberto: true } : {}), ...(bancos === undefined ? {} : { bancos }), ...(margem === undefined ? {} : { margem }), ...(semAreia === undefined ? {} : { semAreia }) }
  }
  const curva = curvaGuardada(agua, grid)
  if (curva.length < 6) return null
  const beiras = agua.bancos === undefined && agua.ilhas === undefined ? null : beirasDaAgua(agua, grid)
  const linhas = beiras === null ? [curva] : [...beiras.naturais, ...beiras.daAreia]
  const margem = margemDasLinhas(linhas, entorno, grid, lisas, fundo)
  const semAreia = semAreiaDasLinhas(linhas, agua, grid)
  const areia = beiras === null ? {} : {
    beiras: linhas.map((xy) => escalar(xy, k)),
    ...(agua.bancos === undefined ? {} : { bancos: { aneis: agua.bancos.map((xy) => escalar(xy, k)) } }),
    ...(agua.ilhas === undefined ? {} : { ilhas: agua.ilhas.map((xy) => escalar(xy, k)) }),
  }
  return { ...base, contorno: escalar(curva, k), ...areia, ...(margem === undefined ? {} : { margem }), ...(semAreia === undefined ? {} : { semAreia }) }
}

/**
 * A areia tirada pelo pincel em cada ponto de cada linha (px de mundo), ou nada sem pincel. A lava não tem
 * areia (a beira dela é rocha queimada): o pincel de antes, do tempo em que era água, fica guardado e não vale.
 */
function semAreiaDasLinhas(linhas: readonly (readonly number[])[], agua: Agua, grid: number): (Float32Array | null)[] | undefined {
  // No mar com terra a praia é a pintada: o penhasco e o cais não ganham areia sozinhos.
  if (agua.ilhas !== undefined || agua.recorte?.semPraia === true) return linhas.map((xy) => new Float32Array(xy.length / 2).fill(1))
  if (agua.liquido === 'lava' || agua.areia === undefined || agua.areia.length === 0) return undefined
  const valores = linhas.map((xy) => semAreiaDaBeira(xy, agua.areia, grid))
  return valores.some((v) => v !== null) ? valores : undefined
}

/** Uma lista de marcas em texto curto (trechos iguais juntos), para a chave do campo. */
function resumoDasMarcas(marcas: readonly (ArrayLike<number> | null)[] | undefined): string {
  if (marcas === undefined) return ''
  return marcas
    .map((m) => {
      if (m === null) return '-'
      let s = ''
      let atual = -1
      let vezes = 0
      for (let i = 0; i < m.length; i += 1) {
        const v = Math.round(m[i] * 255)
        if (v === atual) vezes += 1
        else {
          if (vezes > 0) s += `${atual}x${vezes},`
          atual = v
          vezes = 1
        }
      }
      return `${s}${atual}x${vezes}`
    })
    .join(';')
}

/** A chave do campo DESTE corpo: a forma da água e o que o entorno mudou nele (corte do mapa, margens). */
export function chaveDoCorpo(agua: Agua, corpo: CorpoDoCampo): string {
  return `${chaveDaForma(agua)}|${JSON.stringify(corpo.limite ?? null)}|${resumoDasMarcas(corpo.margem)}|${resumoDasMarcas(corpo.semAreia)}`
}

/** A chave que muda quando o campo desta água muda (forma, largura, linha reta, pincel de areia, areia pintada, recorte); cor e ajustes só recompõem. */
export function chaveDaForma(agua: Agua): string {
  return JSON.stringify([agua.tipo, agua.pontos, agua.tipo === 'rio' ? larguraDoRio(agua) : 0, agua.reto === true, agua.areia ?? null, agua.recorte ?? null, agua.bancos ?? null, ...(agua.ilhas === undefined ? [] : [agua.ilhas])])
}

/** O corpo com a vaga dos uniforms (`VAGAS_DO_CAMPO`): a posição da água na lista do piso, se couber. */
export function comVaga(corpo: CorpoDoCampo, posicao: number): CorpoDoCampo {
  return posicao < VAGAS_DO_CAMPO ? { ...corpo, vaga: posicao } : corpo
}

/** O que a junção do campo precisa saber de cada corpo além da forma (os pesos de `f2` a `f5`). */
export function chaveDoDesenho(corpo: CorpoDoCampo): string {
  return JSON.stringify([corpo.cor, corpo.velocidade, corpo.ondas, corpo.espuma, corpo.lava ?? 0, corpo.parada ?? 0, corpo.pedra ?? 0, corpo.esgoto ?? 0, corpo.vaga ?? -1, corpo.viva ?? 0])
}

/** O texel (u) que cabe todas as águas desta lista no teto de memória. */
export function texelDasAguas(corpos: readonly CorpoDoCampo[]): number {
  let caixa: CaixaEmTexels | null = null
  for (const c of corpos) caixa = unirCaixas(caixa, caixaDoCorpo(c, 1))
  return caixa === null ? 4 : texelParaCaber({ largura: caixa.w, altura: caixa.h })
}

/** Tudo de uma vez (a imagem exportada, o teste): o campo composto das águas, ou `null` sem água. */
export function campoDasAguas(aguas: readonly Agua[], grid: number, entorno?: EntornoDaAgua): CampoComposto | null {
  const corpos = aguas.flatMap((agua, i) => {
    const corpo = corpoDaAgua(agua, grid, entorno)
    return corpo === null ? [] : [{ agua, corpo: comVaga(corpo, i) }]
  })
  if (corpos.length === 0) return null
  const texel = texelDasAguas(corpos.map((c) => c.corpo))
  const lista = corpos.map(({ agua, corpo }) => ({ agua, corpo, campo: campoDoCorpo(corpo, texel) }))
  let caixa: CaixaEmTexels | null = null
  for (const { campo } of lista) caixa = unirCaixas(caixa, campo)
  if (caixa === null) return null
  const formas = formasDoBuraco({ ...caixa, texel }, entorno, grid, lista)
  const composto = comporCampo(lista, caixa, texel, formas.some((f) => f.soNas !== undefined))
  porOBuraco(composto.f4, buracoDoCampo(composto, texel, formas, composto.dono, composto.dentro))
  return composto
}

/**
 * As formas do chão por cima da água que tocam a caixa do campo, em u: o
 * buraco que a água abre (`buracoDoCampo`). As salas (`EntornoDaAgua.porCima`)
 * em toda água, menos na água de que são fundo (`salasDeFundo`); cada peça de
 * Chão Liso só nas águas em que mais da metade dela está (`lisasDaAgua`):
 * `soNas` diz quais (a posição em `corpos`, a ordem do campo composto) quando
 * ela também toca outra água, que segue por cima dela. A sala diz também de
 * quais águas ela é o fundo (`menosOnde`): onde uma delas tem água, a sala não
 * cobre, mesmo que outra mais funda mande ali (20/12/2026: o entalhe e o X).
 */
export function formasDoBuraco(caixa: CaixaEmTexels & { texel: number }, entorno: EntornoDaAgua | undefined, grid: number, corpos: readonly { agua: Agua; campo: CaixaEmTexels }[] = []): FormaDoBuraco[] {
  if (entorno === undefined || caixa.w <= 0 || caixa.h <= 0) return []
  const k = uPorPx(grid)
  const emPx = (c: CaixaEmTexels): { x0: number; y0: number; x1: number; y1: number } => ({ x0: (c.x0 * caixa.texel) / k, y0: (c.y0 * caixa.texel) / k, x1: ((c.x0 + c.w) * caixa.texel) / k, y1: ((c.y0 + c.h) * caixa.texel) / k })
  const r = emPx(caixa)
  const caixas = corpos.map(({ campo }) => emPx(campo))
  const toca = (forma: FormaDoEntorno, i: number): boolean => caixas[i].x1 >= forma.x0 && caixas[i].x0 <= forma.x1 && caixas[i].y1 >= forma.y0 && caixas[i].y0 <= forma.y1
  // A sala de fundo de uma água (mais da metade da água dentro dela) fica por baixo SÓ dessa água: o buraco dela fica
  // só nas outras águas que ela toca.
  const fundos = corpos.map(({ agua }) => salasDeFundo(agua, grid, entorno))
  const saida: FormaDoBuraco[] = []
  for (const sala of formasNaCaixa(entorno.porCima, r.x0, r.y0, r.x1, r.y1)) {
    const aneis = sala.aneis.map((anel) => escalar(anel, k))
    if (!fundos.some((lista) => lista.includes(sala))) {
      saida.push({ aneis })
      continue
    }
    const nas = corpos.flatMap((_corpo, i) => (!fundos[i].includes(sala) && toca(sala, i) ? [i] : []))
    const menos = corpos.flatMap((_corpo, i) => (fundos[i].includes(sala) && toca(sala, i) ? [i] : []))
    if (nas.length > 0) saida.push({ aneis, soNas: nas, ...(menos.length > 0 ? { menosOnde: menos } : {}) })
  }
  if (entorno.lisas.length === 0) return saida
  const nasAguas = new Map<PecaLisa, number[]>()
  corpos.forEach(({ agua }, i) => {
    for (const lisa of lisasDaAgua(agua, grid, entorno)) nasAguas.set(lisa, [...(nasAguas.get(lisa) ?? []), i])
  })
  for (const [lisa, nas] of nasAguas) {
    const forma = formaDaLisa(lisa, entorno)
    if (forma === null || formasNaCaixa([forma], r.x0, r.y0, r.x1, r.y1).length === 0) continue
    const tocaOutra = caixas.some((_c, i) => !nas.includes(i) && toca(forma, i))
    saida.push({ aneis: forma.aneis.map((anel) => escalar(anel, k)), ...(tocaOutra ? { soNas: nas } : {}) })
  }
  return saida
}
