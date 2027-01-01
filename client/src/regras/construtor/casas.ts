/** OS GESTOS DA CASA E DA SELEÇÃO: pôr, mover, puxar os lados, mudar, apagar, copiar e colar. E as casas que nascem sozinhas nos lotes. */
import { caixaDosPontos, curto, distanciaAoTrecho, medirLinha, type Caixa, type Ponto } from '../cidade/contas'
import { FRENTES, PREDIOS, type Medida } from './catalogo'
import { giroCurto, type Cidade, type Motivo } from './cidade'
import { fazer, valorDe } from './fazer'
import { giraEmVolta, pontosCurtos } from './indice'
import { VAGO, caixasDaLinha, cantosDaCasa, linhaDaRua, naBeira, terrenoDaCasa, type LugarNaBeira } from './lugares'
import { Recusa, type GestoFeito } from './mesa'
import { noRumo } from './pegarDoLugar'
import { DELE, EM_VOLTA_DA_RUA, tirarRua } from './ruas'
import type { AguaDaCidade, Area, Casa, Escolhido, EstiloDaCasa, Faixa, FaixasDaRua, Feito, Lado, Muro, Obra, Planta, Rua, Segmento, Telhado, Zona } from './tipos'
import { nomeDaCasa, telhadoDe, trocarTelhado, vestirCasa } from './vestir'
import { bairroComCasas, pintarFaixa, zonaPara, type JeitoDaZona } from './zonas'

const MOTIVOS: Readonly<Partial<Record<Motivo, string>>> = {
  rua: 'há uma rua aqui', casa: 'há outra casa que você mexeu aqui', agua: 'é água', muro: 'a muralha passa aqui', obra: 'o cais passa aqui', praca: 'é uma praça', plantacao: 'é uma plantação',
  moinho: 'há um moinho aqui', beira: 'o mapa acaba aqui', caminho: 'o caminho de outra casa passa aqui',
}
/** Da parede da frente até a rua, na casa que ele encosta. */
const RECUO_DA_MAO = 0.7
/** O lote que fica vazio passa da casa apagada em cada lado. */
const SOBRA_DO_LOTE = 0.6

/** A zona de uma casa posta à mão: dentro de um bairro, é a dele. */
const zonaDaCasa = (c: Cidade, jeito: JeitoDaZona, [x, y]: Ponto): Zona => bairroComCasas(c, x, y) ?? zonaPara(c, jeito, [x, y])

/** O que o encaixe lê: a cidade no worker e o olhar da tela servem, e por isso o rascunho cai onde a casa vai ficar. */
export interface RuasPorPerto {
  readonly ruas: { readonly perto: (caixa: Caixa) => readonly Segmento[] }
  readonly exige: (tabela: 'ruas', id: number) => Rua
  readonly enderecoNaRua: (id: number, x: number, y: number) => { readonly lado: Lado; readonly t: number }
}
/** Encosta uma casa na rua mais perto, de frente para ela; longe de rua, fica onde está. */
export function encaixe(c: RuasPorPerto, x: number, y: number, w: number, d: number, giro = 0, alcance = 13): LugarNaBeira & { readonly rua: number } {
  let melhor: { readonly m: number; readonly id: number } | null = null
  for (const s of c.ruas.perto([x - alcance, y - alcance, x + alcance, y + alcance])) {
    const m = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
    if (m < alcance && (melhor === null || m < melhor.m)) melhor = { m, id: s.id }
  }
  if (melhor === null) return { x, y, giro, rua: 0 }
  const rua = c.exige('ruas', melhor.id)
  const { lado, t } = c.enderecoNaRua(rua.id, x, y)
  const medida = medirLinha(linhaDaRua(rua))
  return { ...naBeira(medida, rua.largura, lado, t * medida.total, w, d, RECUO_DA_MAO), rua: rua.id }
}

/** Por que uma casa não cabe aqui, em palavras; `null` se cabe. As que nasceram sozinhas cedem o lugar. */
export function porQueNaoCabe(c: Cidade, casa: Casa): string | null {
  const motivo = c.oQueSegura(terrenoDaCasa({ ...casa, q: 0 }), { casa: casa.id, porCima: true, naAreia: true })
  return motivo === null ? null : (MOTIVOS[motivo] ?? 'está ocupado')
}

/** Põe a casa dele neste lugar, com o quintal que couber, ou recusa. */
export function assentar(c: Cidade, casa: Casa): Casa {
  const motivo = porQueNaoCabe(c, casa)
  if (motivo !== null) throw new Recusa(`Não cabe: ${motivo}.`)
  const q = [casa.q, casa.q / 2, 0].find((v) => c.oQueSegura(terrenoDaCasa({ ...casa, q: v }), { casa: casa.id, porCima: true, naAreia: true, respeita: v > 0 }) === null)
  return c.porCasaAqui({ ...casa, x: curto(casa.x), y: curto(casa.y), giro: giroCurto(casa.giro), q: q ?? 0, mao: true })
}

/** O registro de uma casa, recusando a trancada. */
function daMao(c: Cidade, id: number): Casa {
  const casa = c.exige('casas', id)
  if (casa.trancada) throw new Recusa(`${nomeDaCasa(casa)} está trancada. Destranque na ficha para mexer.`, { tabela: 'casas', id })
  return casa
}

export interface JeitoDoPredio {
  readonly estilo: EstiloDaCasa
  readonly cores?: string
  /** O que funciona nele. Ausente = o do catálogo. */
  readonly loja?: string
}
/** O passo de ouro espalha as sementes: duas casas postas em seguida não saem parecidas. */
const PASSO_DE_OURO = 0.6180339887
export const sementeNova = (n: number): number => 1 + Math.floor(((n * PASSO_DE_OURO) % 1) * 1e8)
export function porPredio(c: Cidade, idDoPredio: string, { x, y, giro }: LugarNaBeira, jeito: JeitoDoPredio): Feito<number> {
  const predio = PREDIOS.find((p) => p.id === idDoPredio)
  if (predio === undefined) throw new Error(`O catálogo não tem o prédio ${idDoPredio}.`)
  return fazer(c, `Pôr ${predio.nome.toLowerCase()}`, [x, y], () => {
    const { w, d, uso, andares } = predio
    const estilo = predio.estilo ?? jeito.estilo
    const cores = predio.estilo === undefined ? jeito.cores : undefined
    const loja = jeito.loja ?? predio.loja
    const zona = zonaDaCasa(c, { tipo: uso, estilo, cores }, [x, y])
    const semente = sementeNova(c.mesa.proximo)
    const roupa = vestirCasa({ ...zona, tipo: uso, estilo, cores: cores ?? zona.cores }, { w, d, semente, andares, telhado: estilo === 'medieval' || estilo === 'imperio' ? predio.telhado : undefined })
    return assentar(c, { id: 0, rua: 0, lado: 'e', t: 0, x, y, giro, w, d, q: 0, zona: zona.id, uso, semente, mao: true, trancada: false, aberta: false, ...roupa, ...(loja === undefined ? {} : { loja }) }).id
  })
}

/** Onde a casa ficou agora: quem entra num bairro passa a ser dele. */
function zonaDoLugar(c: Cidade, casa: Casa, { x, y }: LugarNaBeira): number {
  const dono = bairroComCasas(c, x, y)
  if (dono !== null) return dono.id
  return c.bairros.has(casa.zona) ? zonaPara(c, { tipo: casa.uso, estilo: c.exige('zonas', casa.zona).estilo }, [x, y]).id : casa.zona
}

export function moverCasa(c: Cidade, id: number, { x, y, giro }: LugarNaBeira): Feito<number> {
  return fazer(c, 'Mover a casa', [x, y], () => {
    const casa = daMao(c, id)
    return assentar(c, { ...casa, x, y, giro, zona: zonaDoLugar(c, casa, { x, y, giro }) }).id
  })
}
export function girarCasa(c: Cidade, id: number, giro: number): Feito<number> {
  const { x, y } = c.exige('casas', id)
  return moverCasa(c, id, { x, y, giro })
}

export const trancarCasa = (c: Cidade, id: number, trancada: boolean): Feito<number> =>
  // Trancar é mexer: destrancada depois, ela continua sendo dele.
  fazer(c, trancada ? 'Trancar a casa' : 'Destrancar a casa', null, () => c.mesa.troca('casas', id, { trancada, mao: true }).id)
export const abrirCasa = (c: Cidade, id: number, aberta: boolean): Feito<number> => fazer(c, aberta ? 'Abrir a casa' : 'Fechar a casa', null, () => c.mesa.troca('casas', id, { aberta }).id)

export type PartesDaCasa = Partial<Omit<Casa, 'id' | 'telhado' | 'trancada' | 'aberta' | 'mao'>> & { readonly telhado?: Partial<Telhado> }
/** Outra medida, outro uso, mais andares: o que não muda o lugar só vai para a ficha; o que muda precisa caber. */
export function mudarCasa(c: Cidade, id: number, partes: PartesDaCasa, nome = 'Mudar a casa'): Feito<number> {
  return fazer(c, nome, null, () => {
    const casa = daMao(c, id)
    const telhado = partes.telhado === undefined ? casa.telhado : trocarTelhado(casa.telhado, partes.telhado)
    const zona = partes.uso === undefined || partes.uso === casa.uso ? (partes.zona ?? casa.zona) : zonaDaCasa(c, { tipo: partes.uso, estilo: c.exige('zonas', casa.zona).estilo }, [casa.x, casa.y]).id
    const nova: Casa = { ...casa, ...partes, telhado, zona, mao: true }
    if (nova.w === casa.w && nova.d === casa.d) return c.mesa.troca('casas', id, nova).id
    // A frente continua no lugar: o que cresce, cresce para o fundo.
    const cresce = (nova.d - casa.d) / 2
    const atras = { x: casa.x + Math.sin(casa.giro) * cresce, y: casa.y - Math.cos(casa.giro) * cresce }
    return assentar(c, { ...nova, x: partes.x ?? atras.x, y: partes.y ?? atras.y, telhado: noTamanho(telhado, nova.w, nova.d) }).id
  })
}
/** As escolhidas juntas, num Ctrl+Z só. A trancada fica como está. */
export const mudarCasas = (c: Cidade, casas: readonly { readonly id: number; readonly partes: PartesDaCasa }[]): Feito<number[]> =>
  fazer(c, 'Mudar as casas', null, () => casas.map(({ id, partes }) => (c.exige('casas', id).trancada ? id : valorDe(mudarCasa(c, id, partes)))))
export const trancarCasas = (c: Cidade, ids: readonly number[], trancada: boolean): Feito<number[]> =>
  fazer(c, trancada ? 'Trancar as casas' : 'Destrancar as casas', null, () => ids.map((id) => valorDe(trancarCasa(c, id, trancada))))
/** O telhado de uma casa que mudou de medida: a cumeeira acompanha o lado comprido, e o resto é o que ela já tinha. */
const noTamanho = (antes: Telhado, w: number, d: number): Telhado => ({ ...antes, atraves: telhadoDe(antes.forma, { material: antes.material, cor: antes.cor, w, d }).atraves })

/** A próxima medida de casa que tem planta por dentro. */
export function outraMedida({ w, d }: Pick<Casa, 'w' | 'd'>, passo: number): { readonly w: number; readonly d: number } {
  const lista: readonly Medida[] = [...FRENTES].sort((a, b) => a[0] * a[1] - b[0] * b[1] || a[0] - b[0])
  const k = lista.findIndex(([a, b]) => a === w && b === d)
  const [nw, nd] = lista[Math.max(0, Math.min(lista.length - 1, k + passo))]
  return { w: nw, d: nd }
}

function tirarCasa(c: Cidade, casa: Casa): void {
  c.mesa.tira('casas', casa.id)
  const rua = c.pega('ruas', casa.rua)
  if (rua === null || casa.caminho) return
  // O lote fica vazio de propósito: nada nasce ali até ele pintar de novo.
  const meia = (casa.w / 2 + SOBRA_DO_LOTE) / medirLinha(linhaDaRua(rua)).total
  const beira = pintarFaixa(rua.faixas[casa.lado], casa.t - meia, casa.t + meia, (f) => (f[2] > 0 ? [VAGO, 0] : [f[2], f[3]]))
  c.mesa.troca('ruas', rua.id, { faixas: casa.lado === 'e' ? { ...rua.faixas, e: beira } : { ...rua.faixas, d: beira } })
}
export const apagarCasa = (c: Cidade, id: number): Feito<void> => fazer(c, 'Apagar a casa', null, () => tirarCasa(c, daMao(c, id)))

// ---------------------------------------------------------------- vários de uma vez

/** O que é linha ou contorno: move-se ponto a ponto. */
type TabelaDePontos = 'aguas' | 'ruas' | 'obras' | 'muros' | 'areas'
type FeitoDePontos = AguaDaCidade | Rua | Obra | Muro | Area
const DE_PONTOS: ReadonlySet<string> = new Set<TabelaDePontos>(['aguas', 'ruas', 'obras', 'muros', 'areas'])
type EscolhidoDePontos = Escolhido & { readonly tabela: TabelaDePontos }
const ehDePontos = (s: Escolhido): s is EscolhidoDePontos => DE_PONTOS.has(s.tabela)

const aLinha = (o: FeitoDePontos): readonly Ponto[] => ('faixas' in o || 'feitio' in o ? linhaDaRua(o) : [...o.p, o.p[0]])
const aLargura = (o: FeitoDePontos): number => ('largura' in o ? o.largura : 'raio' in o ? (o.raio ?? 2) : 2)

function semAsTrancadas(c: Cidade, selecao: readonly Escolhido[]): Escolhido[] {
  return selecao.filter(({ tabela, id }) => {
    const r = c.pega(tabela, id)
    return r !== null && !('trancada' in r && r.trancada === true)
  })
}

/** Leva a seleção inteira: `leva` é o novo lugar de um ponto e `vira` o giro a mais. */
export function levarVarios(c: Cidade, selecao: readonly Escolhido[], leva: (p: Ponto) => Ponto, vira: number, nome: string): Feito<number> {
  return fazer(c, nome, null, () => {
    const itens = semAsTrancadas(c, selecao)
    if (itens.length === 0) throw new Recusa('O que está selecionado está trancado. Destranque na ficha para mexer.')
    const casas = itens.filter((s) => s.tabela === 'casas').map((s) => c.exige('casas', s.id))
    for (const casa of casas) c.mesa.tira('casas', casa.id)
    const caixas: Caixa[] = []
    for (const s of itens) {
      if (!ehDePontos(s)) continue
      const antes: FeitoDePontos = c.exige(s.tabela, s.id)
      const p = pontosCurtos(antes.p.map(leva))
      const novo: FeitoDePontos = s.tabela === 'ruas' ? c.mesa.troca('ruas', s.id, { p, ...DELE }) : c.mesa.troca(s.tabela, s.id, { p })
      for (const o of [antes, novo]) caixas.push(...caixasDaLinha(aLinha(o), aLargura(o) / 2 + EM_VOLTA_DA_RUA))
      if (s.tabela === 'aguas' || s.tabela === 'areas') caixas.push(caixaDosPontos(novo.p, 2))
    }
    for (const casa of casas) levarCasa(c, casa, leva, vira)
    for (const s of itens) if (s.tabela === 'plantas') levarPlanta(c, s.id, leva, vira)
    if (caixas.length > 0) c.acomodar(caixas)
    return itens.length
  })
}
/** A casa que não cabe no lugar novo dá um passo ao lado: ela nunca some. */
export function levarCasa(c: Cidade, casa: Casa, leva: (p: Ponto) => Ponto, vira: number): void {
  const [x, y] = leva([casa.x, casa.y])
  const nova: Casa = { ...casa, x: curto(x), y: curto(y), giro: casa.giro + vira, mao: true }
  if (porQueNaoCabe(c, nova) === null) assentar(c, nova)
  else c.darUmPasso(nova)
}
/** A planta que uma casa levada tapou já saiu. */
export function levarPlanta(c: Cidade, id: number, leva: (p: Ponto) => Ponto, vira: number): void {
  const planta = c.pega('plantas', id)
  if (planta === null) return
  const [x, y] = leva([planta.x, planta.y])
  c.mesa.troca('plantas', id, noRumo({ ...planta, x: curto(x), y: curto(y), giro: planta.giro + vira, mao: true }))
}

export const moverVarios = (c: Cidade, selecao: readonly Escolhido[], dx: number, dy: number): Feito<number> =>
  levarVarios(c, selecao, ([x, y]) => [x + dx, y + dy], 0, selecao.length > 1 ? 'Mover a seleção' : 'Mover')
export const girarVarios = (c: Cidade, selecao: readonly Escolhido[], meio: Ponto, giro: number): Feito<number> => levarVarios(c, selecao, (p) => giraEmVolta(p, meio, giro), giro, 'Girar a seleção')

export function apagarVarios(c: Cidade, selecao: readonly Escolhido[]): Feito<number> {
  return fazer(c, selecao.length > 1 ? 'Apagar a seleção' : 'Apagar', null, () => {
    const itens = semAsTrancadas(c, selecao)
    if (itens.length === 0) throw new Recusa('O que está selecionado está trancado. Destranque na ficha para apagar.')
    for (const s of itens) if (s.tabela === 'casas') tirarCasa(c, c.exige('casas', s.id))
    const caixas: Caixa[] = []
    for (const s of itens) {
      if (s.tabela === 'casas') continue
      if (s.tabela === 'ruas') tirarRua(c, c.exige('ruas', s.id))
      else {
        const agua = s.tabela === 'aguas' ? c.pega('aguas', s.id) : null
        if (agua !== null) caixas.push(caixaDosPontos(agua.p, (agua.raio ?? 0) + 8))
        c.mesa.tira(s.tabela, s.id)
      }
    }
    if (caixas.length > 0) c.acomodar(caixas)
    return itens.length
  })
}

// ---------------------------------------------------------------- copiar e colar

/** Os registros copiados, na ordem em que foram escolhidos, com o meio deles: colam em outro lugar mesmo depois de apagados. */
export interface Copia {
  readonly dePontos: readonly { readonly tabela: TabelaDePontos; readonly r: FeitoDePontos }[]
  readonly soltos: readonly (Casa | Planta)[]
  readonly zonas: readonly Zona[]
  readonly meio: Ponto
  readonly caixa: Caixa
}
export const ehCasa = (r: Casa | Planta): r is Casa => 'uso' in r
export const ehRua = (r: FeitoDePontos): r is Rua => 'faixas' in r

/** A cópia nasce solta: ele a cola para levar a outro lugar. */
const semTranca = (r: FeitoDePontos): FeitoDePontos => ('trancada' in r ? { ...r, trancada: undefined } : r)

export function copiar(c: Cidade, selecao: readonly Escolhido[]): Copia {
  const dePontos: Copia['dePontos'][number][] = []
  const soltos: (Casa | Planta)[] = []
  for (const s of selecao) {
    if (ehDePontos(s)) {
      const r = c.pega(s.tabela, s.id)
      if (r !== null) dePontos.push({ tabela: s.tabela, r: semTranca(r) })
    } else if (s.tabela === 'casas' || s.tabela === 'plantas') {
      const r = c.pega(s.tabela, s.id)
      if (r !== null) soltos.push(r)
    }
  }
  const pontos = [...dePontos.flatMap(({ r }) => r.p), ...soltos.flatMap((r): readonly Ponto[] => (ehCasa(r) ? cantosDaCasa(r) : [[r.x, r.y]]))]
  const caixa = caixaDosPontos(pontos)
  const zonas = [...new Set(soltos.flatMap((r) => (ehCasa(r) ? [r.zona] : [])))].flatMap((id) => c.pega('zonas', id) ?? [])
  return { dePontos, soltos, zonas, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], caixa }
}

/** As faixas de uma rua copiada, com os donos do lugar novo. O dono que não existe mais sai. */
export function comOsDonos({ e, d }: FaixasDaRua, novo: (zona: number) => number): FaixasDaRua {
  const troca = (fs: readonly Faixa[]): Faixa[] => fs.map((f): Faixa => [f[0], f[1], f[2] > 0 ? novo(f[2]) : f[2], f[3]]).filter((f) => f[2] !== 0)
  return { e: troca(e), d: troca(d) }
}

export function colar(c: Cidade, { dePontos, soltos, zonas, meio }: Copia, [x, y]: Ponto): Feito<Escolhido[]> {
  return fazer(c, 'Colar', [x, y], () => {
    const leva = ([u, v]: Ponto): Ponto => [curto(u + x - meio[0]), curto(v + y - meio[1])]
    const daZona = new Map(zonas.map((z) => [z.id, (c.pega('zonas', z.id) ?? c.mesa.poe('zonas', { ...z, id: 0, p: undefined })).id]))
    const nova = (id: number): number => daZona.get(id) ?? (c.pega('zonas', id) === null ? 0 : id)
    const postos: Escolhido[] = []
    const caixas: Caixa[] = []
    for (const { tabela, r } of dePontos) {
      const p = r.p.map(leva)
      const posto: FeitoDePontos = ehRua(r) ? c.mesa.poe('ruas', { ...r, id: 0, p, faixas: comOsDonos(r.faixas, nova), ...DELE }) : c.mesa.poe(tabela, { ...r, id: 0, p, ...('ordem' in r ? { ordem: c.mesa.proximo } : {}) })
      caixas.push(...caixasDaLinha(aLinha(posto), ('largura' in posto ? posto.largura : 2) / 2 + 3))
      postos.push({ tabela, id: posto.id })
    }
    if (caixas.length > 0) c.acomodar(caixas)
    for (const r of soltos) {
      const [u, v] = leva([r.x, r.y])
      if (!ehCasa(r)) {
        postos.push({ tabela: 'plantas', id: c.mesa.poe('plantas', { ...r, id: 0, x: u, y: v, mao: true }).id })
        continue
      }
      const pessoas = r.pessoas?.semente === undefined ? undefined : { semente: r.pessoas.semente }
      const casa: Casa = { ...r, id: 0, x: u, y: v, zona: nova(r.zona), mao: true, trancada: false, ponto: undefined, pessoas }
      if (porQueNaoCabe(c, casa) === null) postos.push({ tabela: 'casas', id: assentar(c, casa).id })
    }
    if (postos.length === 0) throw new Recusa('Não cabe nada do que você copiou aqui. Tente um lugar mais vazio.')
    return postos
  })
}

// ---------------------------------------------------------------- crescer sozinha

/** O gesto de quem nasceu sem causa conhecida: não entra no desfazer. */
const semCausa = (): GestoFeito => ({ nome: 'nascer', mudou: new Map() })
/** Até `quantas` casas nascem nos lotes à espera, e só até a hora `ate` do relógio. Devolve as que nasceram. */
export function crescer(c: Cidade, quantas: number, caixa: Caixa | null = null, ate = Infinity): Casa[] {
  const nascidas: Casa[] = []
  for (const lote of c.vagas(caixa)) {
    if (nascidas.length >= quantas || performance.now() > ate) break
    const vale = c.aindaVale(lote)
    if (vale === null) continue
    const feito = c.mesa.gesto('nascer', () => c.nascer(vale), c.causaDoLote(vale) ?? semCausa())
    if (feito.ok && feito.valor !== null) nascidas.push(feito.valor)
  }
  return nascidas
}
