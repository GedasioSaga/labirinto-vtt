/**
 * OS GESTOS DO TERRENO: água, cais, muralha, praça, plantação e tudo o que se planta. Cada coisa guarda os pontos que o mestre
 * deu, e por isso continua com alças: nada vira desenho morto depois de criado.
 */
import { caixaDosPontos, comprimento, curto, enxugar, sorte, type Caixa, type Malha, type Ponto } from '../cidade/contas'
import { tracoDaForma, type BeiraDaForma } from '../cidade/mar/campo'
import { ruido } from '../cidade/mar/curvas'
import { linhaDoCais, linhaDoPier } from '../cidade/mar/travessias'
import { OBRAS, PLANTAS, SOLTAS } from './catalogo'
import { caixaDaPlanta, type Cidade, type Quarteirao } from './cidade'
import { fazer, naoDa } from './fazer'
import { contornoDaMancha, distanciaAoContorno, juntarManchas, longe, pontoCurto, pontosCurtos, type Pincelada } from './indice'
import { caixasDaLinha, caixasDaMudanca, folgaDaAgua, linhaDaRua, linhaDoMuro } from './lugares'
import { Recusa } from './mesa'
import { presosNoMuro } from './noMuro'
import { noRumo } from './pegarDoLugar'
import type { AguaDaCidade, Area, Feito, FeitioDaObra, GrupoDePlanta, Muro, Obra, Planta, QualAgua, TipoDeArea } from './tipos'
import type { Mancha } from './zonas'

/** Pontos demais viram alças demais: a forma à mão guarda só os que fazem diferença. */
const TOLERANCIA_DA_FORMA = 1.6
/** O contorno de um gesto com mais pontos que isto passa pelo enxugamento. */
const PONTOS_DE_TRACO = 40
const MENOR_AREA = 5

// ---------------------------------------------------------------- água

export interface JeitoDaAgua {
  /** Rio e pincel são linha com raio. Ausente = contorno. */
  readonly raio?: number
  readonly beira?: BeiraDaForma
  /** É traço à mão. */
  readonly mao?: boolean
}
/** `qual`: mar, rio, lago ou terra (que tira água). */
export function porAgua(c: Cidade, qual: QualAgua, p: readonly Ponto[], { raio = 0, beira = 'praia', mao = false }: JeitoDaAgua = {}): Feito<number> {
  return fazer(c, `Pôr ${qual}`, null, () => {
    const ordem = 1 + Math.max(0, ...[...c.mesa.t.aguas.values()].map((a) => a.ordem))
    const pontos = pontosCurtos(mao ? enxugar(p, TOLERANCIA_DA_FORMA) : p)
    if (pontos.length < (raio > 0 ? 2 : 3)) throw new Recusa('A forma ficou pequena demais. Arraste mais longe.')
    const forma = c.mesa.poe('aguas', { id: 0, qual, faz: qual === 'terra' ? 'terra' : 'agua', p: pontos, ...(raio > 0 ? { raio } : { folga: 0 }), beira, ordem })
    c.acomodar(caixasDaForma(forma))
    return forma.id
  })
}
const caixasDaForma = (forma: AguaDaCidade): readonly Caixa[] =>
  (forma.raio === undefined ? [caixaDosPontos(tracoDaForma(forma), (forma.folga ?? 0) + 7)] : caixasDaLinha(tracoDaForma(forma), forma.raio + 7))

const TRANCADA = { aguas: 'Esta água está trancada. Destranque na ficha para mexer.', obras: 'Isto está trancado. Destranque na ficha para mexer.', muros: 'Esta muralha está trancada. Destranque na ficha para mexer.' } as const // as const: uma frase por tabela
/** Trancar e destrancar passam: o resto espera ele destrancar. */
function exigeSolta(tabela: keyof typeof TRANCADA, { id, trancada }: { readonly id: number; readonly trancada?: boolean }, partes: { readonly trancada?: boolean }): void {
  if (trancada === true && !('trancada' in partes)) throw new Recusa(TRANCADA[tabela], { tabela, id })
}

export function mudarAgua(c: Cidade, id: number, partes: Partial<AguaDaCidade>, nome = 'Mudar a água'): Feito<number> {
  return fazer(c, nome, null, () => {
    const antes = c.exige('aguas', id)
    exigeSolta('aguas', antes, partes)
    const depois = c.mesa.troca('aguas', id, partes)
    const soOsPontos = partes.p !== undefined && partes.raio === undefined
    c.acomodar(soOsPontos ? caixasDaMudanca(tracoDaForma(antes), tracoDaForma(depois), folgaDaAgua(antes, depois)) : [...caixasDaForma(antes), ...caixasDaForma(depois)])
    return id
  })
}

// ---------------------------------------------------------------- cais, píer e quebra-mar

export function porObra(c: Cidade, feitio: FeitioDaObra, p: readonly Ponto[], { largura, reta = feitio !== 'quebramar' }: { readonly largura?: number; readonly reta?: boolean } = {}): Feito<number> {
  const obra = OBRAS[feitio]
  return fazer(c, `Fazer ${obra.nome.toLowerCase()}`, null, () => {
    const pontos = pontosDaObra(c, feitio, p, largura ?? obra.largura)
    if (pontos === null || pontos.length < 2) throw new Recusa(feitio === 'cais' ? 'O cais acompanha a margem: comece e termine perto da água.' : 'Ficou curto demais. Arraste mais longe.')
    const posta = c.mesa.poe('obras', { id: 0, feitio, p: enxugar(pontosCurtos(pontos), 0.5), largura: largura ?? obra.largura, chao: obra.chao, reta })
    c.acomodar(caixasDaLinha(linhaDaRua(posta), posta.largura / 2 + 3))
    return posta.id
  })
}
function pontosDaObra(c: Cidade, feitio: FeitioDaObra, p: readonly Ponto[], largura: number): readonly Ponto[] | null {
  if (feitio === 'cais') return linhaDoCais(c.campo(), p, largura)
  return (feitio === 'pier' ? linhaDoPier(c.campo(), p) : null) ?? enxugar(p, 0.8)
}

// ---------------------------------------------------------------- muralha

/** O traço que termina perto de onde começou é uma volta: a muralha se fecha sozinha. */
const FECHA_SOZINHA = 9
export type JeitoDoMuro = Partial<Pick<Muro, 'largura' | 'fechada' | 'cadaTorre' | 'nome' | 'paraNaAgua'>>
export function porMuro(c: Cidade, p: readonly Ponto[], { largura = 2, fechada: pedida = false, cadaTorre = 20, nome = '', paraNaAgua = false }: JeitoDoMuro = {}): Feito<number> {
  return fazer(c, 'Fazer a muralha', null, () => {
    const fechada = pedida || (p.length > 3 && longe(p[p.length - 1], p[0]) < FECHA_SOZINHA)
    const pontos = pontosCurtos(enxugar(fechada ? [...p, p[0]] : p, 1)).slice(0, fechada ? -1 : undefined)
    if (pontos.length < (fechada ? 3 : 2)) throw new Recusa('A muralha ficou curta demais. Arraste mais longe.')
    const muro = c.mesa.poe('muros', { id: 0, p: pontos, fechada, largura, cadaTorre, quina: 25, nome, ...(paraNaAgua ? { paraNaAgua } : {}) })
    c.acomodar(caixasDaLinha(linhaDoMuro(muro), largura / 2 + 2))
    return muro.id
  })
}

/** O muro mudou de largura, de torre ou de ponto. */
export const mudarMuro = (c: Cidade, id: number, partes: Partial<Muro>, nome: string): Feito<number> =>
  fazer(c, nome, null, () => {
    const antes = c.exige('muros', id)
    exigeSolta('muros', antes, partes)
    const depois = c.mesa.troca('muros', id, { ...partes, ...presosNoMuro(antes, { ...antes, ...partes }) })
    acomodarALinha(c, linhaDoMuro(antes), linhaDoMuro(depois), antes.largura, depois.largura)
    return id
  })
export const mudarObra = (c: Cidade, id: number, partes: Partial<Obra>, nome: string): Feito<number> =>
  fazer(c, nome, null, () => {
    const antes = c.exige('obras', id)
    exigeSolta('obras', antes, partes)
    const depois = c.mesa.troca('obras', id, partes)
    acomodarALinha(c, linhaDaRua(antes), linhaDaRua(depois), antes.largura, depois.largura)
    return id
  })
/** Com a mesma largura, só o pedaço que andou: a cidade do outro lado do muro não se mexe. */
function acomodarALinha(c: Cidade, antes: readonly Ponto[], depois: readonly Ponto[], era: number, e: number): void {
  const folga = Math.max(era, e) / 2 + 4
  if (era !== e) return c.acomodar([antes, depois].flatMap((linha) => caixasDaLinha(linha, folga)))
  return String(antes) === String(depois) ? undefined : c.acomodar(caixasDaMudanca(antes, depois, folga))
}

// ---------------------------------------------------------------- os pontos de qualquer forma, menos os da rua

export type TabelaDeForma = 'aguas' | 'obras' | 'muros' | 'areas'
export const moverPonto = (c: Cidade, tabela: TabelaDeForma, id: number, k: number, alvo: Ponto): Feito<number> =>
  comPontos(c, tabela, id, c.exige(tabela, id).p.map((v, i) => (i === k ? pontoCurto(alvo) : v)), 'Puxar o ponto')
export function porPonto(c: Cidade, tabela: TabelaDeForma, id: number, k: number, alvo: Ponto): Feito<number> {
  const { p } = c.exige(tabela, id)
  return comPontos(c, tabela, id, [...p.slice(0, k), pontoCurto(alvo), ...p.slice(k)], 'Pôr um ponto')
}
export function tirarPonto(c: Cidade, tabela: TabelaDeForma, id: number, k: number): Feito<number> {
  const r = c.exige(tabela, id)
  const menor = tabela === 'areas' || (tabela === 'aguas' && !('raio' in r)) || ('fechada' in r && r.fechada) ? 3 : 2
  if (r.p.length <= menor) return naoDa(`Esta forma precisa de pelo menos ${menor} pontos.`)
  return comPontos(c, tabela, id, r.p.filter((_, i) => i !== k), 'Tirar um ponto')
}
function comPontos(c: Cidade, tabela: TabelaDeForma, id: number, p: readonly Ponto[], nome: string): Feito<number> {
  if (tabela === 'aguas') return mudarAgua(c, id, { p }, nome)
  if (tabela === 'areas') return mudarArea(c, id, { p }, nome)
  return tabela === 'muros' ? mudarMuro(c, id, { p }, nome) : mudarObra(c, id, { p }, nome)
}

// ---------------------------------------------------------------- praça e plantação

/** O que dá a forma de uma mancha: o contorno, o pincel ou o quarteirão. */
export type FormaDaMancha = { readonly contorno: readonly Ponto[] } | Pincelada | { readonly quarteirao: Quarteirao }

/** O pincel que encosta numa do mesmo tipo a aumenta. */
export function porArea(c: Cidade, tipo: TipoDeArea, forma: FormaDaMancha, jeito: Partial<Area> = {}): Feito<number> {
  return fazer(c, tipo === 'praca' ? 'Fazer a praça' : 'Fazer a plantação', null, () => {
    const vizinha = 'linha' in forma ? c.areas.perto(caixaDosPontos(forma.linha, forma.raio)).find((a) => a.tipo === tipo && encostaNa(a, forma)) : undefined
    const contorno = contornoDaForma(forma, vizinha)
    if (contorno === null || menorLado(contorno) < MENOR_AREA) throw new Recusa('Ficou pequeno demais. Faça uma mancha maior.')
    const p = pontosCurtos(contorno)
    if (vizinha !== undefined) return trocarArea(c, vizinha, { p }).id
    const semente = c.mesa.semente * 100 + c.mesa.proximo
    const doTipo: Partial<Area> = tipo === 'praca' ? { meio: 'chafariz', barracas: true, arvores: true } : { lavoura: 'trigo', giro: Math.round(sorte(semente, 4) * 314) / 100, cerca: true }
    const area = c.mesa.poe('areas', { id: 0, tipo, p, semente, ...doTipo, ...jeito })
    c.acomodar([caixaDosPontos(area.p, 2)])
    return area.id
  })
}
const encostaNa = (area: Area, { linha, raio }: Pincelada): boolean => linha.some(([x, y]) => distanciaAoContorno(area.p, x, y) < raio)
function menorLado(p: readonly Ponto[]): number {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  return Math.min(x1 - x0, y1 - y0)
}

function contornoDaForma(forma: FormaDaMancha, vizinha: Area | undefined): readonly Ponto[] | null {
  if ('quarteirao' in forma) return contornoDoQuarteirao(forma.quarteirao)
  if ('linha' in forma) return juntarManchas(vizinha === undefined ? [] : [vizinha.p], [forma])
  const { contorno } = forma
  return contorno.length > PONTOS_DE_TRACO ? enxugar([...contorno, contorno[0]], TOLERANCIA_DA_FORMA * 0.6).slice(0, -1) : contorno
}
function contornoDoQuarteirao({ dentro, L, caixa }: Quarteirao): readonly Ponto[] | null {
  const [x0, y0] = [Math.floor(caixa[0]) - 1, Math.floor(caixa[1]) - 1]
  const [largura, altura] = [(Math.ceil(caixa[2]) - x0 + 1) * 2, (Math.ceil(caixa[3]) - y0 + 1) * 2]
  const M: Malha = { x0, y0, L: largura, A: altura, m: new Uint8Array(largura * altura) }
  for (const q of dentro) M.m[(Math.floor(q / L) - y0 * 2) * largura + (q % L) - x0 * 2] = 1
  return contornoDaMancha(M, 0.8)
}

/** O pincel que come um pedaço da praça ou da plantação. */
export function comerArea(c: Cidade, linha: readonly Ponto[], raio: number): Feito<number> {
  return fazer(c, 'Diminuir a mancha', null, () => {
    let mexeu = 0
    for (const a of c.areas.perto(caixaDosPontos(linha, raio))) {
      if (!encostaNa(a, { linha, raio })) continue
      const p = juntarManchas([a.p], [], [{ linha, raio }])
      if (p !== null) trocarArea(c, a, { p: pontosCurtos(p) })
      else c.mesa.tira('areas', a.id)
      mexeu += 1
    }
    if (mexeu === 0) throw new Recusa('Não há praça nem plantação embaixo do pincel.')
    return mexeu
  })
}

function trocarArea(c: Cidade, area: Area, partes: Partial<Area>): Area {
  const nova = c.mesa.troca('areas', area.id, partes)
  if (partes.p !== undefined) c.acomodar([caixaDosPontos([...area.p, ...partes.p], 2)])
  return nova
}
export const mudarArea = (c: Cidade, id: number, partes: Partial<Area>, nome = 'Mudar a mancha'): Feito<number> => fazer(c, nome, null, () => trocarArea(c, c.exige('areas', id), partes).id)

// ---------------------------------------------------------------- plantar e tirar

/** Quanto duas plantas podem se cobrir, em parte da soma dos raios: a que ele planta fica um pouco mais longe que a da mata. */
const [ENTRE_AS_DELE, ENTRE_AS_DA_MATA] = [0.62, 0.6]
type Semente = Omit<Planta, 'id' | 'mao'>
const apertada = (c: Cidade, p: Semente, quanto: number): boolean => c.plantas.perto(caixaDaPlanta(p)).some((o) => comprimento(o.x - p.x, o.y - p.y) < (o.r + p.r) * quanto)

/** O pincel planta: `quanto` de 0,2 (ralo) a 1,5 (fechado). Não planta em cima de rua, casa, água ou praça. */
export function plantar(c: Cidade, grupo: GrupoDePlanta, mancha: Pick<Mancha, 'dentro' | 'caixa'>, quanto = 1): Feito<number> {
  return fazer(c, `Plantar ${PLANTAS[grupo].nome.toLowerCase()}`, null, () => {
    let n = 0
    for (const planta of sementeira(c, grupo, mancha, quanto, c.mesa.proximo)) {
      if (c.pisada(planta) || apertada(c, planta, ENTRE_AS_DELE)) continue
      c.mesa.poe('plantas', { ...planta, id: 0, mao: true })
      n += 1
    }
    if (n === 0) throw new Recusa('Aqui não cabe mais nada: já está cheio, ou é rua, casa ou água.')
    return n
  })
}

const COPA_GRANDE = /^copa[456]/
const MAIS_LARGA = 1.45
function* sementeira(c: Cidade, grupo: GrupoDePlanta, { dentro, caixa }: Pick<Mancha, 'dentro' | 'caixa'>, quanto: number, semente: number): Generator<Semente, void, undefined> {
  const { pecas, raio, passo } = PLANTAS[grupo]
  const lado = passo / Math.sqrt(quanto)
  for (let j = Math.floor(caixa[1] / lado); j * lado <= caixa[3]; j += 1) {
    for (let i = Math.floor(caixa[0] / lado); i * lado <= caixa[2]; i += 1) {
      const h = (k: number): number => sorte(semente, i, j, k)
      const [x, y] = [(i + 0.15 + h(1) * 0.7) * lado, (j + 0.15 + h(2) * 0.7) * lado]
      if (x < 1 || y < 1 || x > c.mesa.largura - 1 || y > c.mesa.altura - 1 || !dentro(x, y)) continue
      const tam = Math.round((0.75 + h(3) * 0.5) * 100) / 100
      const peca = pecas[Math.floor(h(4) * pecas.length)]
      yield { grupo, peca, x: curto(x), y: curto(y), giro: Math.round(h(5) * 628) / 100, tam, r: curto((COPA_GRANDE.test(peca) ? raio * MAIS_LARGA : raio) * tam) }
    }
  }
}

/** Tira do lugar só o que ele escolheu: um conjunto de grupos (árvore, moita, pedra…), ou `null` para tudo o que se planta. */
export function arrancar(c: Cidade, { dentro, caixa }: Pick<Mancha, 'dentro' | 'caixa'>, grupos: ReadonlySet<Planta['grupo']> | null): Feito<number> {
  return fazer(c, 'Tirar plantas', null, () => {
    let n = 0
    for (const p of c.plantas.perto(caixa)) {
      if (!(grupos === null ? p.grupo !== 'solta' : grupos.has(p.grupo)) || !dentro(p.x, p.y)) continue
      c.mesa.tira('plantas', p.id)
      n += 1
    }
    if (n === 0) throw new Recusa('Não há nada disso aqui para tirar.')
    return n
  })
}

export function porSolta(c: Cidade, qual: string, [x, y]: Ponto, giro = 0): Feito<number> {
  const s = SOLTAS.find((v) => v.id === qual)
  if (s === undefined) throw new Error(`O catálogo não tem a peça ${qual}.`)
  return fazer(c, `Pôr ${s.nome.toLowerCase()}`, null, () => {
    const peca: Planta = { id: 0, grupo: 'solta', qual, peca: s.peca, x: curto(x), y: curto(y), giro, tam: 1, r: s.raio, mao: true }
    if (c.pisada({ ...peca, r: s.raio * 0.8 })) throw new Recusa('Não cabe: há rua, casa, muro ou água aqui.')
    return c.mesa.poe('plantas', peca).id
  })
}
export const mudarPlanta = (c: Cidade, id: number, partes: Partial<Planta>, nome = 'Mudar'): Feito<number> => fazer(c, nome, null, () => c.mesa.troca('plantas', id, noRumo({ ...c.exige('plantas', id), ...partes, mao: true })).id)

/** O que cobre o chão de um mapa novo, e quanto de cada. */
const A_MATA: readonly (readonly [grupo: GrupoDePlanta, quanto: number])[] = [['arvore', 0.3], ['pedra', 0.04], ['moita', 0.07]]
/** A mata do começo: moitas e copas grandes onde o ruído manda, com uma clareira em volta deste ponto. */
export function* semearMata(c: Cidade, clareira: Ponto): Generator<undefined, void, undefined> {
  const { largura, altura, semente } = c.mesa
  const vontade = (x: number, y: number): number => {
    const afastado = Math.min(1, Math.max(0, (comprimento((x - clareira[0]) / 1.25, y - clareira[1]) - 105) / 70))
    const n = ruido(x * 0.021 + semente, y * 0.021) + ruido(x * 0.06, y * 0.06 + semente) * 0.5
    return afastado * Math.min(1, Math.max(0, (n + 0.16) * 3.2)) + (ruido(x * 0.05 + 80, y * 0.05) > 0.36 ? 0.1 : 0.004)
  }
  const mancha: Pick<Mancha, 'dentro' | 'caixa'> = { caixa: [0, 0, largura, altura], dentro: (x, y) => vontade(x, y) > sorte(semente, Math.round(x * 9), Math.round(y * 9)) }
  for (const [grupo, quanto] of A_MATA) {
    for (const p of sementeira(c, grupo, mancha, quanto, semente + grupo.length)) {
      if (grupo !== 'arvore' && sorte(semente, Math.round(p.x * 5), Math.round(p.y * 5)) < 0.35) continue
      if (c.pisada(p) || apertada(c, p, ENTRE_AS_DA_MATA)) continue
      c.mesa.poe('plantas', { ...p, id: 0, mao: false })
      yield
    }
  }
}
