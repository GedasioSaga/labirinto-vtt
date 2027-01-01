/**
 * OS GESTOS DO CONSTRUTOR EM FICHA: o que a tela manda para a conta. Cada um é um gesto inteiro do mestre, um Ctrl+Z, e só leva dados:
 * atravessa para o worker como está. A tabela "gesto da tela -> ficha" fica em `stores/CLAUDE.md`. Medida em casas da grade. Puro.
 */
import type { GrupoDoLugar } from '../../types/mapa/tiradoDaCidade'
import { numeroDoTexto, type Ponto } from '../cidade/contas'
import { apagarBairro, encherVazios, formaAMao, formaDoPincel, moverPontoDoBairro, mudarBairro, mudarForma, porBairro, porPontoNoBairro, refazerBairro, somarForma, tirarPontoDoBairro, type JeitoDoBairro } from './bairro'
import type { GestoDoMoinho } from '../cidade/gestoDoMoinho'
import { encaixe, girarCasa, moverCasa, mudarCasa, mudarCasas, porPredio, sementeNova, trancarCasa, trancarCasas, type JeitoDoPredio, type PartesDaCasa } from './casas'
import { PREDIOS } from './catalogo'
import type { Cidade } from './cidade'
import { fazer, naoDa, valorDe } from './fazer'
import type { GestoDaGente } from './gestosDaGente'
import { apagarTudo, colarTudo, girarTudo, moverTudo, type CopiaComBairro } from './levar'
import { temForma } from './lugares'
import type { PedidoNoMuro } from './muroNaMao'
import { apagarNaMancha, darForma, encherPedaco, fazerArea, mudarLugar, puxarRua, puxarRuas } from './noBairro'
import { GRUPO_NO_LUGAR } from './pegarDoLugar'
import { apagarTrecho, darAConhecer, darNome, dividirRua, juntarRuas, moverPontoDaRua, mudarRua, porPontoNaRua, tirarPontoDaRua, type ComNome, type JeitoDaRua, type QueElaConhece } from './ruas'
import { arrancar, comerArea, moverPonto, mudarAgua, mudarMuro, mudarObra, mudarPlanta, plantar, porAgua, porMuro, porObra, porPonto, porSolta, tirarPonto, type FormaDaMancha, type JeitoDaAgua, type JeitoDoMuro, type TabelaDeForma } from './terreno'
import type { AguaDaCidade, Area, Escolhido, Feito, FeitioDaObra, GrupoDePlanta, Muro, Obra, Planta, QualAgua, Rua, Tabela, TipoDeArea, Zona } from './tipos'
import { lojaDaCasa } from './vestir'
import { apagarZona, manchaDoContorno, manchaDoQuarteirao, manchaDoTraco, pintarZona, refazerPedaco, type JeitoDaZona, type Mancha } from './zonas'

/** Como ele desenhou a forma: à mão (limpa-se), com o pincel, ou com uma forma pronta (o contorno já certo). */
export type Traco =
  | { readonly como: 'mao'; readonly linha: readonly Ponto[] }
  | { readonly como: 'pincel'; readonly linha: readonly Ponto[]; readonly raio: number }
  | { readonly como: 'forma'; readonly contorno: readonly Ponto[] }
/** Onde um gesto de área age: uma forma, ou o quarteirão deste ponto. */
export type Onde = Traco | { readonly como: 'quarteirao'; readonly em: Ponto }

export type GestoDoConstrutor =
  // O bairro
  | { readonly tipo: 'desenharBairro'; readonly traco: Traco; readonly jeito: JeitoDoBairro }
  | { readonly tipo: 'somarAoBairro'; readonly id: number; readonly traco: Traco; readonly mais: boolean }
  | { readonly tipo: 'mudarBairro'; readonly id: number; readonly partes: Partial<Zona>; readonly nome?: string }
  | { readonly tipo: 'refazerBairro' | 'encherBairro' | 'apagarBairro'; readonly id: number }
  /** A beira só pintada ganha contorno e vira bairro. Sem `contorno`, ele dá a volta na beira pintada. */
  | { readonly tipo: 'darForma'; readonly id: number; readonly contorno?: readonly Ponto[]; readonly comAsRuas?: boolean }
  /** `jeito` nulo = apaga a beira pintada. */
  | { readonly tipo: 'pintarBeira'; readonly onde: Onde; readonly jeito: JeitoDaZona | null }
  // O ponto de qualquer forma
  | { readonly tipo: 'puxarPonto' | 'porPonto'; readonly tabela: TabelaComPontos; readonly id: number; readonly k: number; readonly em: Ponto }
  | { readonly tipo: 'tirarPonto'; readonly tabela: TabelaComPontos; readonly id: number; readonly k: number }
  // O quarteirão
  | { readonly tipo: 'refazerQuarteirao'; readonly onde: Onde }
  | { readonly tipo: 'encherQuarteirao'; readonly onde: Onde; readonly jeito: JeitoDaZona }
  | { readonly tipo: 'limparQuarteirao'; readonly onde: Onde; readonly casas: boolean; readonly plantas: boolean }
  // A rua
  | { readonly tipo: 'puxarRua'; readonly linha: readonly Ponto[]; readonly jeito: JeitoDaRua }
  | { readonly tipo: 'puxarRuas'; readonly linhas: readonly (readonly Ponto[])[]; readonly jeito: JeitoDaRua }
  | { readonly tipo: 'mudarRua'; readonly id: number; readonly partes: Partial<Rua> }
  | { readonly tipo: 'dividirRua'; readonly id: number; readonly em: Ponto }
  | { readonly tipo: 'juntarRuas'; readonly id: number; readonly com: number }
  | { readonly tipo: 'apagarTrecho'; readonly id: number; readonly de: Ponto; readonly ate: Ponto }
  // A casa. `solta` = não encosta na rua mais perto.
  | { readonly tipo: 'porCasa'; readonly predio: string; readonly em: Ponto; readonly giro?: number; readonly solta?: boolean; readonly jeito: JeitoDoPredio }
  | { readonly tipo: 'moverCasa'; readonly id: number; readonly em: Ponto; readonly giro?: number; readonly solta?: boolean }
  | { readonly tipo: 'girarCasa'; readonly id: number; readonly giro: number }
  | { readonly tipo: 'mudarCasa'; readonly id: number; readonly partes: PartesDaCasa }
  | { readonly tipo: 'trancarCasa'; readonly id: number; readonly trancada: boolean }
  /** Várias de uma vez, num passo só do desfazer. */
  | { readonly tipo: 'mudarCasas'; readonly casas: readonly { readonly id: number; readonly partes: PartesDaCasa }[] }
  | { readonly tipo: 'trancarCasas'; readonly ids: readonly number[]; readonly trancada: boolean }
  // A praça e a plantação
  | { readonly tipo: 'desenharArea'; readonly area: TipoDeArea; readonly onde: Onde; readonly jeito?: Partial<Area> }
  | { readonly tipo: 'mudarArea'; readonly id: number; readonly partes: Partial<Area> }
  /** O apagador por cima da praça e da plantação: come só o pedaço em que passa. */
  | { readonly tipo: 'comerArea'; readonly linha: readonly Ponto[]; readonly raio: number }
  // A planta e a peça solta
  | { readonly tipo: 'plantar'; readonly grupo: GrupoDePlanta; readonly onde: Onde; readonly quanto?: number }
  /** O que ele plantou e o que nasceu sozinho (`noLugar.ts`). `grupos` nulo = tudo o que é planta. */
  | { readonly tipo: 'arrancar'; readonly onde: Onde; readonly grupos: readonly GrupoDoLugar[] | null }
  /** As que ele tinha tirado do lugar voltam a nascer aqui. */
  | { readonly tipo: 'devolver'; readonly onde: Onde; readonly grupos: readonly GrupoDoLugar[] | null }
  /** O chão que ele põe com a mão, por baixo das ruas e das casas (`chaoNaMao.ts`). `plantas` = as de baixo saem. */
  | { readonly tipo: 'porChao'; readonly onde: Onde; readonly material: string; readonly plantas: boolean }
  /** Tira o chão que ele pôs, de qualquer material, e as plantas dali voltam. */
  | { readonly tipo: 'tirarChao'; readonly onde: Onde }
  /** O que nasce fora de todo bairro. `bairro` nulo = em volta da cidade inteira. `tira` falso as devolve. */
  | { readonly tipo: 'plantasEmVolta'; readonly bairro: number | null; readonly tira: boolean }
  | { readonly tipo: 'porPeca'; readonly qual: string; readonly em: Ponto; readonly giro?: number }
  | { readonly tipo: 'mudarPlanta'; readonly id: number; readonly partes: Partial<Planta> }
  /** O moinho é do mapa, e não da mesa (`moinhoNoConstrutor.ts`). */
  | GestoDoMoinho
  // Quem mora, quem trabalha e quem anda na rua (`gestosDaGente.ts`)
  | GestoDaGente
  // A água, a obra e a muralha
  | { readonly tipo: 'desenharAgua'; readonly qual: QualAgua; readonly linha: readonly Ponto[]; readonly jeito?: JeitoDaAgua }
  | { readonly tipo: 'mudarAgua'; readonly id: number; readonly partes: Partial<AguaDaCidade> }
  | { readonly tipo: 'porObra'; readonly feitio: FeitioDaObra; readonly linha: readonly Ponto[]; readonly largura?: number; readonly reta?: boolean }
  | { readonly tipo: 'mudarObra'; readonly id: number; readonly partes: Partial<Obra> }
  | { readonly tipo: 'porMuro'; readonly linha: readonly Ponto[]; readonly jeito?: JeitoDoMuro }
  | { readonly tipo: 'mudarMuro'; readonly id: number; readonly partes: Partial<Muro> }
  /** Pôr, tirar ou levar a torre, o portão ou o canhão. Vai a operação, e não a lista pronta: com a lista, o segundo clique apagava o primeiro. */
  | { readonly tipo: 'mexerNoMuro'; readonly id: number; readonly pedido: PedidoNoMuro }
  // O que está selecionado
  | { readonly tipo: 'mover'; readonly selecao: readonly Escolhido[]; readonly dx: number; readonly dy: number }
  | { readonly tipo: 'girar'; readonly selecao: readonly Escolhido[]; readonly meio: Ponto; readonly giro: number }
  | { readonly tipo: 'apagar'; readonly selecao: readonly Escolhido[] }
  /** Guarda na prancheta; não muda o mapa nem entra no desfazer. */
  | { readonly tipo: 'copiar'; readonly selecao: readonly Escolhido[] }
  | { readonly tipo: 'colar'; readonly em: Ponto }
  | { readonly tipo: 'darNome'; readonly tabela: ComNome; readonly id: number; readonly nome: string }
  | { readonly tipo: 'darAConhecer'; readonly tabela: QueElaConhece; readonly id: number; readonly conhecida: boolean }

export type TabelaComPontos = 'zonas' | 'ruas' | TabelaDeForma
/** O que fica selecionado depois do gesto. */
export type Ficou = Feito<readonly Escolhido[]>

const SEM_QUARTEIRAO = 'As ruas não fecham um quarteirão aqui. Desenhe a forma.'
export const FORMA_PEQUENA = 'A forma ficou pequena demais. Arraste mais longe.'
const SUMIU = 'Isto não está mais no mapa.'
const NADA_COPIADO = 'Não há nada copiado. Selecione e copie primeiro.'

const um = (tabela: Tabela) => (id: number): readonly Escolhido[] => [{ tabela, id }]
const nenhum = (): readonly Escolhido[] => []
const ficou = <V>(feito: Feito<V>, escolhe: (valor: V) => readonly Escolhido[]): Ficou => (feito.ok ? { ok: true, valor: escolhe(feito.valor) } : feito)

const DA_MAO: readonly Planta['grupo'][] = ['arvore', 'palmeira', 'oliveira', 'moita', 'flor', 'pedra', 'solta']
const daMao = (grupos: readonly GrupoDoLugar[]): ReadonlySet<Planta['grupo']> => new Set(DA_MAO.filter((g) => grupos.includes(GRUPO_NO_LUGAR[g])))

export const contornoDoTraco = (t: Traco): readonly Ponto[] | null => (t.como === 'mao' ? formaAMao(t.linha) : t.como === 'pincel' ? formaDoPincel(t.linha, t.raio) : t.contorno)

export function naMancha(c: Cidade, onde: Onde, fazer: (mancha: Mancha) => Ficou): Ficou {
  if (onde.como === 'pincel') return onde.linha.length === 0 ? naoDa(FORMA_PEQUENA) : fazer(manchaDoTraco(onde.linha, onde.raio))
  if (onde.como === 'quarteirao') {
    const mancha = manchaDoQuarteirao(c, ...onde.em)
    return mancha === null ? naoDa(SEM_QUARTEIRAO) : fazer(mancha)
  }
  const contorno = contornoDoTraco(onde)
  return contorno === null || contorno.length < 3 ? naoDa(FORMA_PEQUENA) : fazer(manchaDoContorno(contorno))
}

function naForma(c: Cidade, onde: Onde, fazer: (forma: FormaDaMancha) => Ficou): Ficou {
  if (onde.como === 'pincel') return fazer({ linha: onde.linha, raio: onde.raio })
  if (onde.como === 'quarteirao') {
    const quarteirao = manchaDoQuarteirao(c, ...onde.em)?.quarteirao ?? null
    return quarteirao === null ? naoDa(SEM_QUARTEIRAO) : fazer({ quarteirao })
  }
  const contorno = contornoDoTraco(onde)
  return contorno === null || contorno.length < 3 ? naoDa(FORMA_PEQUENA) : fazer({ contorno })
}

/** O registro em que o gesto mexe: um Ctrl+Z pode tê-lo levado enquanto o gesto esperava a vez. */
function alvosDe(g: GestoDoConstrutor): readonly Escolhido[] {
  switch (g.tipo) {
    case 'somarAoBairro': case 'mudarBairro': case 'refazerBairro': case 'encherBairro': case 'apagarBairro': case 'darForma': return um('zonas')(g.id)
    case 'puxarPonto': case 'porPonto': case 'tirarPonto': case 'darNome': case 'darAConhecer': return um(g.tabela)(g.id)
    case 'mudarRua': case 'dividirRua': case 'apagarTrecho': return um('ruas')(g.id)
    case 'juntarRuas': return [...um('ruas')(g.id), ...um('ruas')(g.com)]
    case 'moverCasa': case 'girarCasa': case 'mudarCasa': case 'trancarCasa': return um('casas')(g.id)
    case 'mudarCasas': return g.casas.flatMap(({ id }) => um('casas')(id))
    case 'trancarCasas': return g.ids.flatMap(um('casas'))
    case 'mudarArea': return um('areas')(g.id)
    case 'mudarPlanta': return um('plantas')(g.id)
    case 'mudarAgua': return um('aguas')(g.id)
    case 'mudarObra': return um('obras')(g.id)
    case 'mudarMuro': case 'mexerNoMuro': return um('muros')(g.id)
    case 'mover': case 'girar': case 'apagar': case 'copiar': return g.selecao
    default: return []
  }
}

/** A casa copiada é igual à primeira, com a mesma loja, e tem outra gente: as mesmas pessoas não moram em dois lugares. */
function colarComOutraGente(c: Cidade, prancheta: CopiaComBairro, em: Ponto): Feito<Escolhido[]> {
  return fazer(c, 'Colar', em, () => {
    const colados = valorDe(colarTudo(c, prancheta, em))
    for (const { tabela, id } of colados) {
      // O canhão da cópia é outro objeto: com o mesmo, os dois muros o puxariam.
      if (tabela === 'muros') c.mesa.troca('muros', id, { canhoes: c.exige('muros', id).canhoes?.map((v) => ({ ...v, peca: `canhao-${numeroDoTexto(`${v.peca}|${id}`).toString(36)}` })) })
      if (tabela !== 'casas') continue
      const casa = c.exige('casas', id)
      c.mesa.troca('casas', id, { pessoas: { semente: sementeNova(id) }, loja: casa.loja ?? lojaDaCasa(casa) ?? undefined })
    }
    return colados
  })
}

const SEM_CONTORNO = 'Este bairro é só uma beira pintada: ele não tem contorno para mexer.'
const COM_CONTORNO: ReadonlySet<GestoDoConstrutor['tipo']> = new Set(['somarAoBairro', 'encherBairro', 'puxarPonto', 'porPonto', 'tirarPonto'])

export function fazerGesto(c: Cidade, g: GestoDoConstrutor, prancheta: CopiaComBairro | null = null): Ficou {
  const alvos = alvosDe(g)
  if (alvos.some(({ tabela, id }) => c.pega(tabela, id) === null)) return naoDa(SUMIU)
  const [primeiro] = alvos
  const bairro = primeiro?.tabela === 'zonas' ? c.pega('zonas', primeiro.id) : null
  if (bairro !== null && !temForma(bairro) && COM_CONTORNO.has(g.tipo)) return naoDa(SEM_CONTORNO)
  switch (g.tipo) {
    case 'desenharBairro': return ficou(porBairro(c, contornoDoTraco(g.traco), g.jeito), um('zonas'))
    case 'somarAoBairro': {
      if (g.traco.como === 'pincel') return ficou(somarForma(c, g.id, { linha: g.traco.linha, raio: g.traco.raio }, g.mais), um('zonas'))
      const contorno = contornoDoTraco(g.traco)
      return contorno === null ? naoDa(FORMA_PEQUENA) : ficou(somarForma(c, g.id, { contorno }, g.mais), um('zonas'))
    }
    case 'mudarBairro':
      // A beira arredondada é forma: as ruas e as casas se acomodam na volta nova.
      if (bairro !== null && temForma(bairro) && g.partes.curva !== undefined) return ficou(mudarForma(c, g.id, g.partes, g.nome), um('zonas'))
      return ficou(mudarBairro(c, g.id, g.partes, g.nome ?? 'Mudar o bairro'), um('zonas'))
    case 'refazerBairro': return ficou(refazerBairro(c, g.id), um('zonas'))
    case 'encherBairro': return ficou(encherVazios(c, g.id), um('zonas'))
    case 'apagarBairro': return ficou(apagarBairro(c, g.id), nenhum)
    case 'darForma': return ficou(darForma(c, g.id, { contorno: g.contorno, comAsRuas: g.comAsRuas }), um('zonas'))
    case 'pintarBeira': {
      const { jeito } = g
      return naMancha(c, g.onde, (mancha) => (jeito === null ? ficou(apagarZona(c, mancha), nenhum) : ficou(pintarZona(c, mancha, jeito), um('zonas'))))
    }
    case 'puxarPonto': return ficou(g.tabela === 'zonas' ? moverPontoDoBairro(c, g.id, g.k, g.em) : g.tabela === 'ruas' ? moverPontoDaRua(c, g.id, g.k, g.em) : moverPonto(c, g.tabela, g.id, g.k, g.em), () => um(g.tabela)(g.id))
    case 'porPonto': return ficou(g.tabela === 'zonas' ? porPontoNoBairro(c, g.id, g.k, g.em) : g.tabela === 'ruas' ? porPontoNaRua(c, g.id, g.k, g.em) : porPonto(c, g.tabela, g.id, g.k, g.em), () => um(g.tabela)(g.id))
    case 'tirarPonto': return ficou(g.tabela === 'zonas' ? tirarPontoDoBairro(c, g.id, g.k) : g.tabela === 'ruas' ? tirarPontoDaRua(c, g.id, g.k) : tirarPonto(c, g.tabela, g.id, g.k), () => um(g.tabela)(g.id))
    case 'refazerQuarteirao': return naMancha(c, g.onde, (mancha) => ficou(refazerPedaco(c, mancha), nenhum))
    case 'encherQuarteirao': return naMancha(c, g.onde, (mancha) => ficou(encherPedaco(c, mancha, g.jeito), (id) => (id === null ? [] : um('zonas')(id))))
    case 'limparQuarteirao': return naMancha(c, g.onde, (mancha) => ficou(apagarNaMancha(c, mancha, { casas: g.casas, plantas: g.plantas }), nenhum))
    case 'puxarRua': return ficou(puxarRua(c, g.linha, g.jeito), um('ruas'))
    case 'puxarRuas': return ficou(puxarRuas(c, g.linhas, g.jeito), (ids) => ids.flatMap(um('ruas')))
    case 'mudarRua': return ficou(mudarRua(c, g.id, g.partes), um('ruas'))
    case 'dividirRua': return ficou(dividirRua(c, g.id, g.em), (ids) => ids.flatMap(um('ruas')))
    case 'juntarRuas': return ficou(juntarRuas(c, g.id, g.com), um('ruas'))
    case 'apagarTrecho': return ficou(apagarTrecho(c, g.id, g.de, g.ate), nenhum)
    case 'porCasa': {
      const [{ w, d }, [x, y]] = [PREDIOS.find((p) => p.id === g.predio) ?? PREDIOS[0], g.em]
      return ficou(porPredio(c, g.predio, g.solta === true ? { x, y, giro: g.giro ?? 0 } : encaixe(c, x, y, w, d, g.giro), g.jeito), um('casas'))
    }
    case 'moverCasa': {
      const [{ w, d, giro }, [x, y]] = [c.exige('casas', g.id), g.em]
      return ficou(moverCasa(c, g.id, g.solta === true ? { x, y, giro: g.giro ?? giro } : encaixe(c, x, y, w, d, g.giro ?? giro)), um('casas'))
    }
    case 'girarCasa': return ficou(girarCasa(c, g.id, g.giro), um('casas'))
    case 'mudarCasa': return ficou(mudarCasa(c, g.id, g.partes), um('casas'))
    case 'mudarCasas': return ficou(mudarCasas(c, g.casas), (ids) => ids.flatMap(um('casas')))
    case 'trancarCasas': return ficou(trancarCasas(c, g.ids, g.trancada), (ids) => ids.flatMap(um('casas')))
    case 'trancarCasa': return ficou(trancarCasa(c, g.id, g.trancada), um('casas'))
    case 'desenharArea': return naForma(c, g.onde, (forma) => ficou(fazerArea(c, g.area, forma, g.jeito), um('areas')))
    case 'mudarArea': return ficou(mudarLugar(c, g.id, g.partes, 'Mudar o lugar'), um('areas'))
    case 'comerArea': return ficou(comerArea(c, g.linha, g.raio), nenhum)
    case 'plantar': return naMancha(c, g.onde, (mancha) => ficou(plantar(c, g.grupo, mancha, g.quanto), nenhum))
    case 'arrancar': return naMancha(c, g.onde, (mancha) => ficou(arrancar(c, mancha, g.grupos === null ? null : daMao(g.grupos)), nenhum))
    // As marcas do lugar, o chão, o moinho e as portas do muro são do mapa, e a gente pede a População: quem os muda é `noLugar.ts`. Aqui nada muda.
    case 'mexerNoMuro': case 'devolver': case 'plantasEmVolta': case 'porChao': case 'tirarChao': case 'porMoinho': case 'mudarMoinho': case 'copiarMoinho': case 'tirarMoinho':
    case 'mudarGente': case 'mudarPessoa': case 'porMorador': case 'tirarMorador': case 'levarMorador': case 'pintarGente': case 'npcNaCasa': case 'tirarNpc': case 'lojaNaPorta': case 'ligarAZona': case 'genteNaRua': return { ok: true, valor: [] }
    case 'porPeca': return ficou(porSolta(c, g.qual, g.em, g.giro), um('plantas'))
    case 'mudarPlanta': return ficou(mudarPlanta(c, g.id, g.partes), um('plantas'))
    case 'desenharAgua': return ficou(porAgua(c, g.qual, g.linha, g.jeito), um('aguas'))
    case 'mudarAgua': return ficou(mudarAgua(c, g.id, g.partes), um('aguas'))
    case 'porObra': return ficou(porObra(c, g.feitio, g.linha, { largura: g.largura, reta: g.reta }), um('obras'))
    case 'mudarObra': return ficou(mudarObra(c, g.id, g.partes, 'Mudar a obra'), um('obras'))
    case 'porMuro': return ficou(porMuro(c, g.linha, g.jeito), um('muros'))
    case 'mudarMuro': return ficou(mudarMuro(c, g.id, g.partes, 'Mudar a muralha'), um('muros'))
    case 'mover': return ficou(moverTudo(c, g.selecao, g.dx, g.dy), () => g.selecao)
    case 'girar': return ficou(girarTudo(c, g.selecao, g.meio, g.giro), () => g.selecao)
    case 'apagar': return ficou(apagarTudo(c, g.selecao), nenhum)
    case 'copiar': return { ok: true, valor: g.selecao }
    case 'colar': return prancheta === null ? naoDa(NADA_COPIADO) : colarComOutraGente(c, prancheta, g.em)
    case 'darNome': return ficou(darNome(c, g.tabela, g.id, g.nome), um(g.tabela))
    case 'darAConhecer': return ficou(darAConhecer(c, g.tabela, g.id, g.conhecida), um(g.tabela))
  }
}
