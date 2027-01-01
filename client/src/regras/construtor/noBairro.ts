/** O QUE ELE FAZ DENTRO DE UM BAIRRO: puxar rua, abrir praça, apagar com o pincel, encher um quarteirão e dar contorno a quem só foi pintado. */
import { areaDoContorno, caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, medirLinha, type Caixa, type Ponto } from '../cidade/contas'
import { tracoDaForma } from '../cidade/mar/campo'
import { MENOR_BAIRRO, PONTOS_A_MAO, PONTOS_DO_PINCEL, QUASE_TODA, apararRuas, doBairro, encherDeRuas, exigeBairro, nasceuSozinha, noContorno, noMapa, ruasPerto } from './bairro'
import { apagarVarios } from './casas'
import { ZONAS, ehVazia } from './catalogo'
import type { Cidade } from './cidade'
import { fazer, valorDe } from './fazer'
import { alargar, contornoEnxuto, juntarManchas, tirarContornos, type Pincelada } from './indice'
import { VAGO, cantosDaCasa, faixasCheias, linhaDaRua, type ZonaComForma } from './lugares'
import { Recusa } from './mesa'
import { porRua, porRuas, tirarRua, type JeitoDaRua } from './ruas'
import { mudarArea, porArea, type FormaDaMancha } from './terreno'
import { LADOS, type Area, type Escolhido, type Feito, type TipoDeArea, type Zona } from './tipos'
import { apagarZona, pintarLados, pintarZona, type Dentro, type JeitoDaZona, type Mancha } from './zonas'

/** A rua que ele puxa a até isto de uma que nasceu sozinha toma o lugar dela. */
const AO_LADO = 8

/** Os bairros por onde esta linha passa. */
function cruzados(c: Cidade, linha: readonly Ponto[]): readonly ZonaComForma[] {
  const ids = new Set(linha.flatMap(([x, y]) => c.donoDoChao(x, y)?.id ?? []))
  return [...ids].map((id) => exigeBairro(c, id))
}

/** A rua dele passa a ser a rua do lugar: a que corria ao lado sai, e a beira vira do bairro que ela atravessa. */
function acertarRua(c: Cidade, id: number): void {
  const linha = linhaDaRua(c.exige('ruas', id))
  const bairros = cruzados(c, linha)
  for (const zona of bairros) {
    for (const r of ruasPerto(c, caixaDosPontos(linha, AO_LADO))) if (r.da === zona.id && r.id !== id && correAoLado(linhaDaRua(r), linha)) tirarRua(c, r)
    pintarLados(c, (x, y) => c.donoDoChao(x, y)?.id === zona.id, caixaDosPontos(linha, AO_LADO), () => (ehVazia(zona) ? [VAGO, 0] : [zona.id, 0]), [id])
  }
  for (const zona of bairros) encherDeRuas(c, zona)
}
function correAoLado(p: readonly Ponto[], linha: readonly Ponto[]): boolean {
  const perto = p.filter(([x, y]) => linha.some((b, i) => i > 0 && distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], b[0], b[1]) < AO_LADO))
  return perto.length > p.length * QUASE_TODA
}

export function puxarRua(c: Cidade, traco: readonly Ponto[], jeito: JeitoDaRua): Feito<number> {
  return fazer(c, 'Puxar a rua', traco[traco.length - 1], () => {
    const id = valorDe(porRua(c, traco, jeito))
    acertarRua(c, id)
    return id
  })
}
export function puxarRuas(c: Cidade, linhas: readonly (readonly Ponto[])[], jeito: JeitoDaRua, nome = 'Fazer a grade'): Feito<number[]> {
  if (linhas.length === 0) return porRuas(c, linhas, jeito, nome)
  return fazer(c, nome, linhas[0][0], () => {
    const ids = valorDe(porRuas(c, linhas, jeito, nome))
    for (const id of ids) if (c.pega('ruas', id) !== null) acertarRua(c, id)
    return ids
  })
}

/** A praça ou a plantação abre lugar: a rua que nasceu sozinha embaixo dela sai, e o bairro liga as pontas de novo. */
function abrirLugar(c: Cidade, id: number): void {
  const area = c.pega('areas', id)
  if (area === null) return
  const { dentro, caixa } = noContorno(area.p)
  apararRuas(c, dentro, caixa, nasceuSozinha)
  for (const zona of cruzados(c, area.p)) encherDeRuas(c, zona)
}
export function fazerArea(c: Cidade, tipo: TipoDeArea, forma: FormaDaMancha, jeito: Partial<Area> = {}): Feito<number> {
  return fazer(c, tipo === 'praca' ? 'Fazer a praça' : 'Fazer a plantação', null, () => {
    const id = valorDe(porArea(c, tipo, forma, jeito))
    abrirLugar(c, id)
    return id
  })
}
export function mudarLugar(c: Cidade, id: number, partes: Partial<Area>, nome: string): Feito<number> {
  if (partes.p === undefined) return mudarArea(c, id, partes, nome)
  return fazer(c, nome, null, () => {
    mudarArea(c, id, partes, nome)
    abrirLugar(c, id)
    return id
  })
}

/** O pincel de apagar: casas, plantas ou as duas. O que está trancado fica. */
export function apagarNaMancha(c: Cidade, { dentro, caixa, meio }: Mancha, { casas = false, plantas = false }: { readonly casas?: boolean; readonly plantas?: boolean }): Feito<number> {
  return fazer(c, 'Apagar com o pincel', meio, () => {
    const some: Escolhido[] = []
    if (casas) for (const { casa } of c.casas.perto(caixa)) if (!casa.trancada && dentro(casa.x, casa.y)) some.push({ tabela: 'casas', id: casa.id })
    if (plantas) for (const p of c.plantas.perto(caixa)) if (dentro(p.x, p.y)) some.push({ tabela: 'plantas', id: p.id })
    if (some.length === 0) throw new Recusa('Não há nada disso aqui para apagar.')
    apagarVarios(c, some)
    return some.length
  })
}

/** Um pedaço do bairro vira outra coisa; com o tipo do próprio bairro, volta a ser dele. */
export function encherPedaco(c: Cidade, mancha: Mancha, jeito: JeitoDaZona): Feito<number | null> {
  if (ehVazia(jeito)) return apagarZona(c, mancha)
  const dono = c.donoDoChao(...mancha.comeco)
  if (dono === null || dono.tipo !== jeito.tipo) return pintarZona(c, mancha, jeito)
  return fazer(c, 'Encher o quarteirão', mancha.meio, () => {
    if (pintarLados(c, mancha.dentro, mancha.caixa, (f) => [dono.id, f[2] === dono.id ? f[3] : 0]) === 0) throw new Recusa('Não há beira de rua aqui para casa nenhuma.')
    for (const o of c.casas.perto(mancha.caixa)) {
      if (o.casa.zona === dono.id || !mancha.dentro(o.casa.x, o.casa.y)) continue
      if (o.casa.mao || o.casa.trancada) c.mesa.troca('casas', o.id, { zona: dono.id })
      else c.mesa.tira('casas', o.id)
    }
    return dono.id
  })
}

// ---------------------------------------------------------------- contorno para quem só foi pintado

/** Desenha o contorno em volta de uma zona pintada na beira da rua. `comAsRuas`: as ruas só dela passam a ser do bairro. */
export function darForma(c: Cidade, id: number, { contorno = null, comAsRuas = false }: { readonly contorno?: readonly Ponto[] | null; readonly comAsRuas?: boolean } = {}): Feito<number> {
  return fazer(c, 'Dar contorno ao bairro', null, () => {
    const zona = c.exige('zonas', id)
    const p = ehVazia(zona) ? null : contorno === null ? contornoDaPintura(c, zona) : foraDoMar(c, contorno)
    if (p === null || areaDoContorno(p) < MENOR_BAIRRO) throw new Recusa('Este bairro é pequeno demais para ter contorno.')
    c.mesa.troca('zonas', id, { p: noMapa(c, p), curva: false, tracado: 'torto', torto: zona.torto ?? 0, ordem: c.mesa.novoId() })
    if (comAsRuas) darAsRuas(c, exigeBairro(c, id))
    return id
  })
}
function darAsRuas(c: Cidade, zona: ZonaComForma): void {
  const { dentro, caixa } = doBairro(zona)
  for (const r of ruasPerto(c, caixa)) {
    const beira = [...r.faixas.e, ...r.faixas.d]
    const soDela = beira.some((f) => f[2] === zona.id) && beira.every((f) => f[2] === zona.id || f[2] === VAGO)
    if (!nasceuSozinha(r) && soDela && quaseTodaDentro(linhaDaRua(r), dentro)) c.mesa.troca('ruas', r.id, { da: zona.id, grande: false })
  }
}
const quaseTodaDentro = (linha: readonly Ponto[], dentro: Dentro): boolean => linha.filter(([x, y]) => dentro(x, y)).length > linha.length * 0.75

/** O gomo que avança no mar acaba na praia. O rio não corta: o bairro pode ter os dois lados dele. */
function foraDoMar(c: Cidade, contorno: readonly Ponto[]): readonly Ponto[] | null {
  const mar = [...c.mesa.t.aguas.values()].filter((a) => a.qual === 'mar').map((a) => tracoDaForma(a))
  const p = mar.some((linha) => contorno.some(([x, y]) => dentroDoContorno(linha, x, y))) ? tirarContornos(contorno, mar) : contorno
  return p && contornoEnxuto(p, PONTOS_A_MAO)
}
/** O contorno do que a pintura da beira cobre, do meio da rua ao fundo do quintal. */
function contornoDaPintura(c: Cidade, zona: Zona): readonly Ponto[] | null {
  const { recuo, fundo, frentes } = ZONAS[zona.tipo]
  const fundura = recuo + Math.max(...frentes.map((f) => f[1])) + fundo * 0.5
  const pinceladas: Pincelada[] = []
  for (const rua of c.mesa.t.ruas.values()) {
    const meia = (rua.largura / 2 + fundura) / 2
    for (const lado of LADOS) {
      if (!rua.faixas[lado].some((f) => f[2] === zona.id)) continue
      const medida = medirLinha(linhaDaRua(rua))
      const sinal = lado === 'e' ? 1 : -1
      for (const [a, b, z] of faixasCheias(rua.faixas[lado])) {
        if (z !== zona.id) continue
        const n = Math.max(1, Math.ceil(((b - a) * medida.total) / 4))
        // A faixa inteira, do meio da rua ao fundo do quintal, passa como uma pincelada larga.
        const linha = Array.from({ length: n + 1 }, (_, i): Ponto => {
          const s = (a + ((b - a) * i) / n) * medida.total
          const [[x0, y0], [x1, y1], [x, y]] = [medida.em(Math.max(0, s - 0.6)), medida.em(Math.min(medida.total, s + 0.6)), medida.em(s)]
          const l = comprimento(x1 - x0, y1 - y0) || 1
          return [x - ((y1 - y0) / l) * meia * sinal, y + ((x1 - x0) / l) * meia * sinal]
        })
        pinceladas.push({ linha, raio: meia + 0.8 })
      }
    }
  }
  const p = pinceladas.length > 0 ? juntarManchas([], pinceladas) : null
  return p && contornoEnxuto(p, PONTOS_DO_PINCEL)
}

/** Onde a câmera enquadra este bairro, com contorno ou só pintado. */
export function caixaDoBairro(c: Cidade, id: number): Caixa | null {
  const bairro = c.bairros.get(id)
  if (bairro !== undefined) return bairro.caixa
  const cantos = [...c.mesa.t.casas.values()].filter((o) => o.zona === id).flatMap((o) => [...cantosDaCasa(o)])
  return cantos.length > 0 ? alargar(caixaDosPontos(cantos), 1) : null
}
