/**
 * O QUE CADA TRAÇO E CADA BOTÃO DO CONSTRUTOR VIRA: a mesma forma (à mão, reta, círculo, pincel) é rua, bairro, árvore ou borracha, conforme a
 * gaveta aberta. A barrinha, a ficha, o teclado e o mapa chamam os mesmos gestos daqui. Quem faz a conta é `fazerNoConstrutor`.
 */
import { comprimento, entre, type Ponto } from '../../regras/cidade/contas'
import { PINCEL_DO_MAR } from '../../regras/cidade/mar/acomodar'
import { marDaCosta } from '../../regras/cidade/obstaculos'
import { formaDoPincel } from '../../regras/construtor/bairro'
import { tipoDeRua } from '../../regras/construtor/catalogo'
import type { Onde } from '../../regras/construtor/gestos'
import { circulo } from '../../regras/construtor/indice'
import { olharDe, type Olhar } from '../../regras/construtor/olhar'
import { TAMANHO_DO_MOINHO } from '../../regras/cidade/estilo'
import { ehMoinhoDoLugar, numeroDoMoinho, plantasDoLugar } from '../../regras/construtor/pegarDoLugar'
import { anelDaRua, linhasDaGrade } from '../../regras/construtor/ruas'
import { ehTerra, tocaNaTerra } from '../../regras/construtor/costa'
import { ehMarComTerra } from '../../regras/construtor/naTela'
import type { AguaDaCidade, Casa, Escolhido, Lado, Planta } from '../../regras/construtor/tipos'
import type { JeitoDaZona } from '../../regras/construtor/zonas'
import type { MapData } from '../../types/map'
import { fazerNaCidade } from '../cidade/fazerACidade'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { apagarAIlha, girarAIlha, levarAIlha, TERRA_TRANCADA } from './costaNaMao'
import { dadosDoConstrutor, fazerNoConstrutor, selecaoQueExiste } from './fazerNoConstrutor'
import { ehArea, useMaoDoConstrutor, type FormaDoTraco, type PecaDaAgua } from './maoDoConstrutor'

/** Em quantos pontos de puxar a roda se desenha: o bairro é curvo, e bastam poucos. */
const [PONTOS_DA_RODA, PONTOS_DO_BAIRRO] = [16, 8]
const QUARTO_DE_VOLTA = Math.PI / 2
/** A cópia do Ctrl+D nasce ao lado, a esta distância do original. */
const AO_LADO = 4

/** A cidade de agora, para ler; `null` enquanto o worker não leu o mapa. */
export function olharDeAgora(): Olhar | null {
  const { map } = useMapStore.getState()
  const dados = dadosDoConstrutor(map)
  return dados === null ? null : olharDe(dados, plantasDoLugar(map.cidade, map))
}
export const avisar = (frase: string): void => useConstrutorStore.setState({ recado: { frase, onde: null } })
const mao = (): ReturnType<typeof useMaoDoConstrutor.getState> => useMaoDoConstrutor.getState()
export const jeitoDe = (tipo: JeitoDaZona['tipo']): JeitoDaZona => ({ tipo, estilo: mao().estilo, cores: mao().cores })

/** O contorno ou a linha que o traço desenhou. */
export function contornoDoGesto(forma: FormaDoTraco, pontos: readonly Ponto[], lados = PONTOS_DA_RODA): readonly Ponto[] {
  const [a] = pontos
  const b = pontos[pontos.length - 1]
  if (forma === 'retangulo') return [a, [b[0], a[1]], b, [a[0], b[1]]]
  if (forma === 'circulo') return circulo(a[0], a[1], Math.max(1, comprimento(b[0] - a[0], b[1] - a[1])), lados)
  return pontos
}
export function ondeDoTraco(forma: FormaDoTraco, pontos: readonly Ponto[], raio: number, lados?: number): Onde {
  if (forma === 'pincel') return { como: 'pincel', linha: pontos, raio }
  if (forma === 'quarteirao') return { como: 'quarteirao', em: pontos[0] }
  if (forma === 'laco') return { como: 'mao', linha: pontos }
  return { como: 'forma', contorno: contornoDoGesto(forma, pontos, lados) }
}

/** O traço terminou: vira o gesto da gaveta aberta. */
export function concluirTraco(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const { gaveta, fica, abrir, zonas } = mao()
  if (gaveta === 'ruas') fazerRua(forma, pontos)
  else if (gaveta === 'zonas') fazerBairro(forma, pontos)
  else if (gaveta === 'verde') {
    const { grupo, faz, sai, quanto, raio } = mao().verde
    const onde = ondeDoTraco(forma, pontos, raio)
    fazerNoConstrutor(faz === 'planta' ? { tipo: 'plantar', grupo, onde, quanto } : { tipo: faz === 'tira' ? 'arrancar' : 'devolver', onde, grupos: sai === 'tudo' ? null : [sai] })
  } else if (gaveta === 'agua') fazerAgua(forma, pontos)
  else if (gaveta === 'chao') {
    const { faz, material, plantas, raio } = mao().chao
    const onde = ondeDoTraco(forma, pontos, raio)
    fazerNoConstrutor(faz === 'poe' ? { tipo: 'porChao', onde, material, plantas } : { tipo: 'tirarChao', onde })
  }
  else if (gaveta === 'apagar') {
    const { oQue, raio } = mao().apagar
    fazerNoConstrutor({ tipo: 'limparQuarteirao', onde: ondeDoTraco(forma, pontos, raio), casas: oQue !== 'plantas', plantas: oQue !== 'casas' })
  }
  else if (gaveta === 'gente') {
    const { faz, raio, quanto } = mao().gente
    fazerNoConstrutor({ tipo: 'pintarGente', onde: ondeDoTraco(forma, pontos, raio), quanto: faz === 'tira' ? -quanto : quanto })
  }
  if (gaveta !== 'selecionar' && gaveta !== 'vistas' && !fica[gaveta] && zonas.zona === 0) {
    const { itens } = useConstrutorStore.getState().selecao
    abrir('selecionar')
    useConstrutorStore.getState().escolher(itens)
  }
}

const temMar = (): boolean => marDaCosta(useMapStore.getState().map) !== undefined
/** A peça que a gaveta mostra é a que o gesto faz. Terra só existe na cidade com costa: quem a deixou escolhida e abriu outro mapa está com o Mar. */
export const pecaQueVale = (escolhida: PecaDaAgua, map: Pick<MapData, 'aguas' | 'cidade'>): PecaDaAgua => (escolhida === 'terra' && marDaCosta(map) === undefined ? 'mar' : escolhida)
export const pecaDaAgua = (): PecaDaAgua => pecaQueVale(mao().agua.peca, useMapStore.getState().map)
/** Metade do que a peça da água ocupa de lado a lado. A conta da costa aceita pincel até certo tamanho: a tela desenha o que ela vai usar. */
export function raioDaAgua(): number {
  const { largo } = mao().agua
  const peca = pecaDaAgua()
  return (peca === 'mar' || peca === 'terra') && temMar() ? entre(largo[peca], PINCEL_DO_MAR.minimo, PINCEL_DO_MAR.maximo) / 2 : largo[peca] / 2
}
/** As formas de linha: o resto dá a volta. */
export const DE_LINHA: ReadonlySet<FormaDoTraco> = new Set<FormaDoTraco>(['mao', 'curva', 'reta'])
function fazerAgua(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const { largo, beira, cadaTorre, paraNaAgua } = mao().agua
  const peca = pecaDaAgua()
  const linha = contornoDoGesto(forma, pontos)
  const aMao = forma === 'mao' || forma === 'laco'
  const raio = raioDaAgua()
  if (peca === 'rio' || peca === 'canal') return fazerNoConstrutor({ tipo: 'desenharAgua', qual: 'rio', linha, jeito: { raio, beira: peca === 'canal' ? 'cais' : 'praia', mao: aMao } })
  if (peca === 'lago') return fazerNoConstrutor({ tipo: 'desenharAgua', qual: 'lago', linha, jeito: { mao: aMao } })
  if (peca === 'mar' || peca === 'terra') {
    // O mar com terra é da conta da costa, que acerta a praia e as casas em volta. Sem ele, o mar que se desenha é uma água inteira.
    if (temMar()) {
      const trancada = olharDeAgora()?.dados.tabelas.aguas.some((a) => a.trancada === true && ehTerra(a) && tocaNaTerra(a, linha, forma === 'pincel' ? raio : 0)) === true
      if (trancada) return avisar(TERRA_TRANCADA)
      return fazerNaCidade({ tipo: 'puxarABeira', traco: linha, faz: peca === 'terra' ? 'terra' : 'agua', jeito: forma === 'pincel' ? 'pincel' : 'contorno', tamanho: raio * 2, beira })
    }
    const contorno = forma === 'pincel' ? formaDoPincel(pontos, raio) : linha
    return contorno === null ? undefined : fazerNoConstrutor({ tipo: 'desenharAgua', qual: 'mar', linha: contorno, jeito: { mao: aMao } })
  }
  if (peca === 'muro') return fazerNoConstrutor({ tipo: 'porMuro', linha, jeito: { largura: largo.muro, cadaTorre, fechada: !DE_LINHA.has(forma), paraNaAgua } })
  return fazerNoConstrutor({ tipo: 'porObra', feitio: peca, linha, largura: largo[peca], ...(peca === 'pier' && forma === 'curva' ? { reta: false } : {}) })
}

function fazerRua(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const o = mao().ruas
  const lados: readonly Lado[] = o.lados === 'ed' ? ['e', 'd'] : [o.lados]
  const jeito = { tipo: o.tipo, largura: o.largura || tipoDeRua(o.tipo).largura, reta: forma === 'reta' || forma === 'grade', mao: forma === 'mao', travessia: o.travessia, ...(o.nascem === null ? {} : { nascem: jeitoDe(o.nascem) }), lados }
  const [a] = pontos
  const b = pontos[pontos.length - 1]
  if (forma === 'grade') fazerNoConstrutor({ tipo: 'puxarRuas', linhas: linhasDaGrade(a, b, o.quarteirao), jeito })
  else fazerNoConstrutor({ tipo: 'puxarRua', linha: forma === 'circulo' ? anelDaRua(a, comprimento(b[0] - a[0], b[1] - a[1])) : pontos, jeito })
}

function fazerBairro(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const o = mao().zonas
  const onde = ondeDoTraco(forma, pontos, o.raio)
  if (o.modo === 'aumentar' || o.modo === 'diminuir') {
    if (onde.como !== 'quarteirao') fazerNoConstrutor({ tipo: 'somarAoBairro', id: o.zona, traco: onde, mais: o.modo === 'aumentar' })
  } else if (o.modo === 'refazer') fazerNoConstrutor({ tipo: 'refazerQuarteirao', onde })
  else if (o.modo === 'tirar') esvaziar(onde)
  else if (ehArea(o.tipo)) fazerNoConstrutor({ tipo: 'desenharArea', area: o.tipo, onde })
  // Num quarteirão ele se enche todo; com o pincel, só a beira das ruas que já existem.
  else if (onde.como === 'quarteirao') fazerNoConstrutor({ tipo: 'encherQuarteirao', onde, jeito: jeitoDe(o.tipo) })
  else if (o.modo === 'pintar') fazerNoConstrutor({ tipo: 'pintarBeira', onde, jeito: jeitoDe(o.tipo) })
  else {
    const traco = forma === 'circulo' ? ondeDoTraco(forma, pontos, o.raio, PONTOS_DO_BAIRRO) : onde
    if (traco.como !== 'quarteirao') fazerNoConstrutor({ tipo: 'desenharBairro', traco, jeito: { ...jeitoDe(o.tipo), tracado: o.tracado, torto: o.torto, curva: forma === 'circulo' || (forma !== 'retangulo' && o.curva) } })
  }
}
/** A borracha de bairro tira o que houver embaixo: a praça e a plantação também, quando o pincel passa por uma. */
function esvaziar(onde: Onde): void {
  const naArea = onde.como === 'pincel' && onde.linha.some(([x, y]) => olharDeAgora()?.alvoEm(x, y, 0)?.tabela === 'areas')
  fazerNoConstrutor(naArea && onde.como === 'pincel' ? { tipo: 'comerArea', linha: onde.linha, raio: onde.raio } : { tipo: 'pintarBeira', onde, jeito: null })
}

/** Põe a casa ou a peça que está na mão. */
export function porOQueEstaNaMao(em: Ponto, giro: number, solta: boolean): void {
  const { predios: o, estilo, cores, fica, abrir } = mao()
  if (o.grupo === 'solta') fazerNoConstrutor({ tipo: 'porPeca', qual: o.peca, em, giro: o.giro })
  else fazerNoConstrutor({ tipo: 'porCasa', predio: o.peca, em, ...(solta ? { giro, solta } : {}), jeito: { estilo, cores, ...(o.loja === null ? {} : { loja: o.loja }) } })
  if (!fica.predios) abrir('selecionar')
}

// ---------------------------------------------------------------- o que está escolhido

const unicoEscolhido = (): Escolhido | null => {
  const itens = selecaoQueExiste()
  return itens.length === 1 ? itens[0] : null
}
/** A ilha ou o continente escolhido: quem mexe nele é a conta da costa. */
export function terraEscolhida(): AguaDaCidade | null {
  const unico = unicoEscolhido()
  const agua = unico?.tabela === 'aguas' ? (olharDeAgora()?.pega('aguas', unico.id) ?? null) : null
  return agua !== null && ehTerra(agua) ? agua : null
}
const SO_A_COSTA = 'É da terra que se puxa a beira do mar. Use Mexer na costa.'
const A_ILHA_NAO_SE_COPIA = 'A ilha não se copia. Para outra, desenhe Terra na gaveta Água e muros.'
/** O mar com terra está escolhido: ele não anda, não gira, não sai e não se copia, e o mestre lê por quê. */
function ficaComACosta(): boolean {
  const [unico, olhar] = [unicoEscolhido(), olharDeAgora()]
  const fica = unico !== null && olhar !== null && ehMarComTerra(olhar, unico)
  if (fica) avisar(SO_A_COSTA)
  return fica
}
/** Da água do mar para a terra mais perto de onde ele clicou: é a beira dela que se puxa. */
export function mexerNaCosta(): void {
  const terra = olharDeAgora()?.terraPertoDe(mao().clicou ?? [0, 0]) ?? null
  if (terra !== null) useConstrutorStore.getState().escolher([{ tabela: 'aguas', id: terra }])
}
export type ComTranca = Escolhido & { readonly tabela: 'aguas' | 'obras' | 'muros' }
export function trancar({ tabela, id }: ComTranca, trancada: boolean): void {
  const partes = { trancada }
  fazerNoConstrutor(tabela === 'aguas' ? { tipo: 'mudarAgua', id, partes } : tabela === 'obras' ? { tipo: 'mudarObra', id, partes } : { tipo: 'mudarMuro', id, partes })
}
/** No quarteirão: as casas dele; o resto do bairro não muda. */
function noQuarteirao(em: Ponto, faz: 'refazer' | 'limpar'): void {
  const onde: Onde = { como: 'quarteirao', em }
  useMaoDoConstrutor.setState({ voltarAo: em })
  fazerNoConstrutor(faz === 'refazer' ? { tipo: 'refazerQuarteirao', onde } : { tipo: 'limparQuarteirao', onde, casas: true, plantas: false })
}
export function encherOQuarteirao(em: Ponto, jeito: JeitoDaZona): void {
  useMaoDoConstrutor.setState({ voltarAo: em })
  fazerNoConstrutor({ tipo: 'encherQuarteirao', onde: { como: 'quarteirao', em }, jeito })
}
export const refazerOQuarteirao = (em: Ponto): void => noQuarteirao(em, 'refazer')

export function apagarOEscolhido(): void {
  const { quarteirao } = useConstrutorStore.getState().selecao
  if (quarteirao !== null) return noQuarteirao(quarteirao, 'limpar')
  const selecao = selecaoQueExiste()
  if (selecao.length === 0) return undefined
  if (ficaComACosta()) return undefined
  const unico = unicoEscolhido()
  const terra = terraEscolhida()
  if (terra !== null) return apagarAIlha(terra)
  return fazerNoConstrutor(unico?.tabela === 'zonas' ? { tipo: 'apagarBairro', id: unico.id } : { tipo: 'apagar', selecao })
}
export function copiarOEscolhido(): boolean {
  const selecao = selecaoQueExiste()
  if (selecao.length === 0 || ficaComACosta()) return false
  if (terraEscolhida() !== null) {
    avisar(A_ILHA_NAO_SE_COPIA)
    return false
  }
  fazerNoConstrutor({ tipo: 'copiar', selecao })
  useMaoDoConstrutor.setState({ temCopia: true })
  return true
}
export function duplicarOEscolhido(): void {
  const unico = unicoEscolhido()
  // O moinho acha sozinho o lugar mais perto em que a cópia cabe.
  if (unico?.tabela === 'plantas' && ehMoinhoDoLugar(unico.id)) return fazerNoConstrutor({ tipo: 'copiarMoinho', id: numeroDoMoinho(unico.id) })
  const caixa = olharDeAgora()?.caixaDe(selecaoQueExiste()) ?? null
  if (caixa === null || !copiarOEscolhido()) return
  fazerNoConstrutor({ tipo: 'colar', em: [(caixa[0] + caixa[2]) / 2 + (caixa[2] - caixa[0]) + AO_LADO, (caixa[1] + caixa[3]) / 2] })
}
/** Gira o que está escolhido: a casa e a planta em volta de si; o bairro, a rua e o grupo em volta do meio. */
export function girarOEscolhido(quanto: number, emVolta?: Ponto): void {
  if (ficaComACosta()) return undefined
  const olhar = olharDeAgora()
  const unico = unicoEscolhido()
  const terra = terraEscolhida()
  if (terra !== null) return girarAIlha(terra, quanto)
  const casa = unico?.tabela === 'casas' ? (olhar?.pega('casas', unico.id) ?? null) : null
  const planta = unico?.tabela === 'plantas' ? (olhar?.pega('plantas', unico.id) ?? null) : null
  if (casa !== null) return fazerNoConstrutor({ tipo: 'girarCasa', id: casa.id, giro: casa.giro + quanto })
  if (planta !== null) return fazerNoConstrutor({ tipo: 'mudarPlanta', id: planta.id, partes: { giro: planta.giro + quanto } })
  const selecao = selecaoQueExiste()
  const caixa = olhar?.caixaDe(selecao) ?? null
  if (caixa === null) return undefined
  return fazerNoConstrutor({ tipo: 'girar', selecao, meio: emVolta ?? [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], giro: quanto })
}
/** Leva o que está escolhido, tanto para cada lado. */
export function moverOEscolhido(dx: number, dy: number): void {
  if (ficaComACosta()) return
  const terra = terraEscolhida()
  if (terra !== null) levarAIlha(terra, dx, dy)
  else fazerNoConstrutor({ tipo: 'mover', selecao: selecaoQueExiste(), dx, dy })
}
/** Leva o que está escolhido para este ponto, pelo meio dele. */
export function levarOEscolhido([x, y]: Ponto): void {
  const caixa = olharDeAgora()?.caixaDe(selecaoQueExiste()) ?? null
  if (caixa !== null) moverOEscolhido(x - (caixa[0] + caixa[2]) / 2, y - (caixa[1] + caixa[3]) / 2)
}
const [TAMANHO_DA_PLANTA, DO_MOINHO]: readonly [Ponto, Ponto] = [[0.5, 2.5], [TAMANHO_DO_MOINHO.minimo, TAMANHO_DO_MOINHO.maximo]]
/** O menor e o maior tamanho da planta, da peça solta ou do moinho. */
export const tamanhosDa = ({ id }: Pick<Planta, 'id'>): Ponto => (ehMoinhoDoLugar(id) ? DO_MOINHO : TAMANHO_DA_PLANTA)
export const PASSO_DO_TAMANHO = 0.1
export function mudarTamanho({ id, tam: antes, r }: Planta, pedido: number, juntar?: string): void {
  const tam = Math.round(entre(pedido, ...tamanhosDa({ id })) * 100) / 100
  fazerNoConstrutor({ tipo: 'mudarPlanta', id, partes: { tam, r: Math.round((r / antes) * tam * 100) / 100 } }, { juntar })
}
export const umQuartoDeVolta = (casa: Casa): void => fazerNoConstrutor({ tipo: 'girarCasa', id: casa.id, giro: casa.giro + QUARTO_DE_VOLTA })
