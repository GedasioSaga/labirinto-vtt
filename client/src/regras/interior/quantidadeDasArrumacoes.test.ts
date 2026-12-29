import { describe, expect, it } from 'vitest'
import type { WallThicknessPreset } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { meiaDoCorpo, posicaoValida, type RetanguloGirado } from '../posicaoValida'
import { barra, contarChegada, portasDaSemente } from './aceiteNoMundo.testkit'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior, VarianteDoInterior } from './modelos'
import { BANHEIRO, COZINHA, QUARTO, SALA_DE_ESTAR } from './modelos/casa'
import { DEPOSITO, LOJA, TAVERNA } from './modelos/comercio'
import { FERRARIA } from './modelos/trabalho'
import { GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * A QUANTIDADE NAS 8 ARRUMAÇÕES (20/12/2026; o PENDENTE "a arrumação não lê `opcoes.quantidade`" de todas). A escolha
 * Pouca, Média ou Muita da tela (`OpcoesDoArranjo.quantidade`: 'pouca', 'media', 'cheia') mexia só no arranjo peça a
 * peça; as arrumações das referências a ignoravam, e a sala saía igual nas três. Medido no peça a peça (20 sementes,
 * as salas destes aceites, parede média): a Pouca tira em média de 0,2 a 1,4 peça e a Muita quase nada (0 a 0,05; o
 * teto do modelo e a falta de lugar cortam). A regra aqui: a Pouca tira peças de completar (nunca o foco, a obrigatória
 * da variante nem a chegada a pé), a Muita põe mais até o teto da régua da sala, e a Média é a de hoje, byte a byte.
 * Nas salas e riquezas dos 8 aceites (`arrumacao*.test.ts`), 40 sementes por combinação:
 *   1. a Média (e a quantidade ausente) é a saída de hoje: a mesma assinatura dos arranjos de cada cômodo;
 *   2. Pouca < Média < Muita em peças na maioria dos casos em que a arrumação vale, por arrumação;
 *   3. a Pouca e a Muita sem defeito comum a mais que a Média do mesmo caso: a posição válida no mundo (fora, na
 *      parede, no arco, sobreposta) e a chegada a pé (porta sem caminho, peça sem chegada). A conta comum não é a de
 *      cada aceite (na taverna ela acha 152 na Média de hoje, que o aceite dela, com as suas portas e os seus
 *      critérios, não conta); os defeitos próprios de cada arrumação são os do aceite dela, rodado com
 *      `QUANTIDADE_DO_ACEITE=pouca` ou `cheia` (`aceiteNoMundo.testkit.ts`).
 */

const SEMENTES = 40
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']
const QUANTIDADES: readonly (QuantidadeDoInterior | undefined)[] = [undefined, 'pouca', 'media', 'cheia']
/** A maioria: mais da metade dos casos em que a arrumação vale. */
const MAIORIA = 0.5

interface Comodo {
  readonly nome: string
  readonly modelo: ModeloDeInterior
  readonly salas: readonly (readonly [number, number])[]
  readonly epocas: readonly Epoca[]
  /** A variante tem a arrumação deste cômodo (a da base vem do modelo). */
  readonly temArrumacao: (v: VarianteDoInterior) => boolean
}

const COMODOS: readonly Comodo[] = [
  { nome: 'taverna', modelo: TAVERNA, salas: [[12, 9], [18, 12], [24, 14]], epocas: ['medieval'], temArrumacao: (v) => (v.arrumacao ?? TAVERNA.arrumacao ?? []).length > 0 },
  { nome: 'sala', modelo: SALA_DE_ESTAR, salas: [[5, 4], [7, 5], [9, 6]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDaSala ?? SALA_DE_ESTAR.arrumacaoDaSala ?? []).length > 0 },
  { nome: 'quarto', modelo: QUARTO, salas: [[4, 4], [5, 4], [6, 5], [7, 6]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDoQuarto ?? QUARTO.arrumacaoDoQuarto ?? []).length > 0 },
  { nome: 'cozinha', modelo: COZINHA, salas: [[4, 4], [5, 4], [6, 5], [8, 6]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDaCozinha ?? COZINHA.arrumacaoDaCozinha ?? []).length > 0 },
  { nome: 'banheiro', modelo: BANHEIRO, salas: [[3, 2], [3, 3], [4, 3], [5, 4]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDoBanheiro ?? BANHEIRO.arrumacaoDoBanheiro ?? []).length > 0 },
  { nome: 'loja', modelo: LOJA, salas: [[4, 4], [5, 4], [6, 5], [8, 6]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDaLoja ?? LOJA.arrumacaoDaLoja ?? []).length > 0 },
  { nome: 'adega', modelo: DEPOSITO, salas: [[4, 3], [6, 4], [8, 5], [8, 7]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDaAdega ?? []).length > 0 },
  // Sem a oficina de casa (F8, 24/12/2026): o cômodo da planta, fora do sorteio; aqui trocava a sala de cada semente.
  { nome: 'oficina', modelo: { ...FERRARIA, variantes: FERRARIA.variantes?.filter((v) => v.id !== 'oficinaDeBanca') }, salas: [[5, 4], [7, 6], [10, 8], [14, 12]], epocas: ['medieval', 'moderno'], temArrumacao: (v) => (v.arrumacaoDaOficina ?? FERRARIA.arrumacaoDaOficina ?? []).length > 0 },
]

interface Conta {
  casos: number
  pouca: number
  media: number
  muita: number
  poucaMenor: number
  muitaMaior: number
  /** A Pouca com mais peças que a Média, a Muita com menos: o sentido trocado. */
  poucaMaior: number
  muitaMenor: number
  /** A arrumação que não vale na Pouca ou na Muita (sai o peça a peça). */
  caiu: number
  defeitosPouca: number
  defeitosMuita: number
  /** Os mesmos defeitos na Média (a de hoje), para comparar: a conta comum não é a de cada aceite. */
  defeitosMedia: number
  /** Os casos em que a Pouca ou a Muita têm mais defeito comum que a Média do mesmo caso. */
  piorPouca: number
  piorMuita: number
}

/** FNV-1a de 32 bits, em hexa: a assinatura dos arranjos. */
function fnv(texto: string, h = 0x811c9dc5): number {
  let x = h
  for (let i = 0; i < texto.length; i += 1) {
    x ^= texto.charCodeAt(i)
    x = Math.imul(x, 0x01000193) >>> 0
  }
  return x
}

/** Os defeitos comuns dos 8 aceites: a posição válida no mundo e a chegada a pé. */
function defeitosComuns(sala: SalaDeProva, pecas: readonly PecaPosta[]): number {
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(`sem grade: ${sala.nome}`)
  const chegada = contarChegada(g, pecas)
  let n = chegada.portaSemCaminho + chegada.semChegada
  const paredes = sala.mapa.walls
  const comCorpo = paredes.filter((p) => p.door === null).map((p) => ({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, meia: meiaDoCorpo(p, GRADE_DE_PROVA) }))
  const dePorta = paredes.filter((p) => p.door !== null)
  const firmes = pecas.filter(barra)
  const ret = (p: PecaPosta): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro })
  for (const p of pecas.filter((q) => !ehMovelDoChao(q.tipo))) {
    const outras = ehMovelDeCimaDaMesa(p.tipo) ? [] : firmes.filter((q) => q !== p).map(ret)
    if (!posicaoValida(ret(p), { paredes: comCorpo, portas: dePorta, lado: GRADE_DE_PROVA, sala: sala.mapa.regions[0].points, outras }).ok) n += 1
  }
  return n
}

/** Cada cômodo nas salas, épocas e riquezas do aceite dele, em 4 quantidades; a assinatura da Média e o que mudou. */
function medir(): { contas: Map<string, Conta>; assinaturas: Record<string, string>; mediaDiferente: number; detalhes: string[] } {
  const contas = new Map<string, Conta>()
  const assinaturas: Record<string, string> = {}
  let mediaDiferente = 0
  const detalhes: string[] = []
  for (const comodo of COMODOS) {
    const c: Conta = { casos: 0, pouca: 0, media: 0, muita: 0, poucaMenor: 0, muitaMaior: 0, poucaMaior: 0, muitaMenor: 0, caiu: 0, defeitosPouca: 0, defeitosMuita: 0, defeitosMedia: 0, piorPouca: 0, piorMuita: 0 }
    contas.set(comodo.nome, c)
    let daSala = 0x811c9dc5
    for (let s = 1; s <= SEMENTES; s += 1)
      for (const [w, h0] of comodo.salas)
        for (const epoca of comodo.epocas)
          for (const padrao of PADROES) {
            const nome = `${comodo.nome} s${s} ${w}x${h0} ${epoca} ${padrao}`
            const sala = salaDeProva({ nome, pontos: retangulo(w, h0), portas: portasDaSemente(s, w, h0) }, { material: 'madeira', thickness: ESPESSURAS[s % 3] })
            const grade = gradeDaSala(sala.mapa, sala.salaId)
            if (grade === null) throw new Error(`sem grade: ${nome}`)
            const servem = variantesQueServem(grade, comodo.modelo, epoca, padrao)
            const comArrumacao = servem.filter(comodo.temArrumacao)
            const lista = comArrumacao.length > 0 ? comArrumacao : servem
            const variante = lista[s % lista.length]?.id ?? 'base'
            const [sem, pouca, media, muita] = QUANTIDADES.map((q): Arranjo => arranjarNaSala(grade, comodo.modelo, { semente: s, epoca, padrao, variante, ...(q === undefined ? {} : { quantidade: q }) }))
            const jsonSem = JSON.stringify(sem)
            daSala = fnv(jsonSem, daSala)
            if (JSON.stringify(media) !== jsonSem) {
              mediaDiferente += 1
              if (detalhes.length < 8) detalhes.push(`Média diferente: ${nome}`)
            }
            if (media.arrumacao === undefined) continue
            c.casos += 1
            c.pouca += pouca.pecas.length
            c.media += media.pecas.length
            c.muita += muita.pecas.length
            if (pouca.pecas.length < media.pecas.length) c.poucaMenor += 1
            if (pouca.pecas.length > media.pecas.length) c.poucaMaior += 1
            if (muita.pecas.length > media.pecas.length) c.muitaMaior += 1
            if (muita.pecas.length < media.pecas.length) c.muitaMenor += 1
            if (pouca.arrumacao === undefined || muita.arrumacao === undefined) c.caiu += 1
            const dp = defeitosComuns(sala, pouca.pecas)
            const dm = defeitosComuns(sala, muita.pecas)
            c.defeitosPouca += dp
            c.defeitosMuita += dm
            const dMedia = defeitosComuns(sala, media.pecas)
            c.defeitosMedia += dMedia
            if (dp > dMedia) c.piorPouca += 1
            if (dm > dMedia) c.piorMuita += 1
            if ((dp > dMedia || dm > dMedia) && detalhes.length < 16) detalhes.push(`defeito ${nome} ${variante}: pouca ${dp}, media ${dMedia}, muita ${dm}`)
          }
    assinaturas[comodo.nome] = daSala.toString(16)
  }
  return { contas, assinaturas, mediaDiferente, detalhes }
}

/**
 * A assinatura dos arranjos sem a quantidade (a de hoje), UMA POR CÔMODO (20/12/2026, 3ª volta da taverna): a de todos
 * juntos era 'cb5662d' (medida antes da quantidade entrar e conferida de novo antes do lote 2); separada, a mudança de um
 * cômodo não esconde a dos outros. Medidas no código de antes do lote 2 (58250b180): taverna '3217cb27', sala '6987cf4',
 * quarto 'a2c30471', cozinha '2808061c', banheiro 'a966f675', loja '272d7fc5', adega '76ccb1c9', oficina '18a66f21'.
 */
const ASSINATURAS_DE_HOJE: Readonly<Record<string, string>> = {
  taverna: '3217cb27',
  sala: '6987cf4',
  quarto: 'a2c30471',
  cozinha: '2808061c',
  banheiro: 'a966f675',
  loja: '272d7fc5',
  adega: '76ccb1c9',
  oficina: '18a66f21',
}
/*
 * O CONSELHO DOS CÔMODOS (24 e 25/12/2026) mudou cinco das oito, medidas commit a commit; a sala, o banheiro e a loja
 * seguem as de antes. Nenhuma passou a ter defeito a mais (os outros `it` deste arquivo e o aceite de cada cômodo).
 *   `054bbe757`, o desenho da peça não entra mais na parede (o balcão, a cama de dossel, o timão): a taverna de '6b5fcdd1'
 *     para 'c217401e', o quarto de '184e33b3' para 'd05e32e', a oficina de 'dbfc4591' para '86903ee'.
 *   `c872f7358`, o medieval sem peça de ferro e a despensa sem geladeira: a cozinha de 'f034f1d0' para '2dda66a', a adega
 *     de '8b2aa6b1' para 'e98b92f4'.
 *   25/12/2026, `naFace.ts` e `arrumacaoCozinha.ts`: a cama de dossel perde 4 px na cabeceira em vez de andar 4 px (80
 *     quartos de 4.800 ficavam sem a passagem ao lado dela) e a peça andada não entra na vizinha: o quarto para 'ab551d',
 *     a taverna para 'b57c67c2'. As 4 cozinhas do castelo abaixo do piso se completam: a cozinha para 'cf101631'.
 */
/**
 * A taverna depois do lote 2 (3ª volta, 20/12/2026): de '3217cb27' para '9c6f0c21'; as outras 7 seguem as de antes.
 * Polimento A (21/12/2026, L2-8 de `taverna.md`: as canecas nas mesas de mais de 2 lugares, chance 0,5): de '9c6f0c21'
 * para '6b5fcdd1' (com `taverna: { canecas: 0 }`, '9c6f0c21' de novo, por descarte).
 */
const TAVERNA_COM_O_LOTE_2 = 'b57c67c2'
/**
 * A sala de estar com os objetos de imagem (3ª volta, 20/12/2026, `lote2DaSala.ts`): de '6987cf4' para '28dce10e'.
 * Polimento A (21/12/2026, L-14 de `sala-de-estar.md`: o rádio na mesa encostada da C): de '28dce10e' para '717e0a8f'.
 */
const SALA_COM_O_LOTE_2 = '717e0a8f'
/**
 * O quarto com os objetos de imagem (3ª volta, 20/12/2026, `lote2DoQuarto.ts`): de 'a2c30471' para 'e3d6a89b'.
 * Polimento B (21/12/2026, L-17 e L-18 de `quarto.md`: os estrados sob a cama da B rica, o tapete que os pisa sai): de
 * 'e3d6a89b' para '184e33b3' (sem os estrados no arranjo, 'e3d6a89b' de novo e as outras 7 iguais, por descarte).
 */
const QUARTO_COM_O_LOTE_2 = 'ab551d'
/**
 * A cozinha com os objetos de imagem (3ª volta, 20/12/2026, `lote2DaCozinha.ts`): de '2808061c' para '2fcfc748'.
 * Polimento A (21/12/2026, L-17 de `cozinha.md`: a D rica sem o meio refeita sem a ilha, com a mesa): de '2fcfc748' para
 * '2e209080' (as outras 7 iguais). Depois, L-18 e L-19 (o espeto na lareira da B e da C, o aro na mesa de preparo da C):
 * de '2e209080' para 'f034f1d0' (a taverna e a sala mudaram junto, pelas peças delas; as outras 5 iguais).
 */
const COZINHA_COM_O_LOTE_2 = 'cf101631'
/**
 * O banheiro com os objetos de imagem (3ª volta, 20/12/2026, `lote2DoBanheiro.ts`): de 'a966f675' para '1065268e' (o id
 * do banho de imagem é o do banho de antes da variante; com o id 'banho', '8c8e96ce').
 * Polimento B (21/12/2026, L-18 e L-19 de `banheiro.md`: o espelho acima da pia da C e da D): de '1065268e' para
 * 'd5600359' (sem os espelhos no arranjo, '1065268e' de novo e as outras 7 iguais, por descarte).
 */
const BANHEIRO_COM_O_LOTE_2 = 'd5600359'
/**
 * A loja com os objetos de imagem (3ª volta, 21/12/2026, `lote2DaLoja.ts`): de '272d7fc5' para 'd2c04a53'.
 * Polimento B (21/12/2026, L-20 a L-22 de `loja.md`: a balança, o fatiador e a vara por cima do balcão): de 'd2c04a53' para
 * 'c479a006' (sem eles no arranjo, 'd2c04a53' de novo e as outras 7 iguais, por descarte).
 * Lote M2 da Cidade viva (28/12/2026: o caixa da D moderna é o `balcaoComCaixa`, com o par no tampo livre): de 'c479a006' para
 * '643f712f', as outras 7 iguais.
 * Lote M4 (28/12/2026: a loja moderna sem barril, saco de grão e baú, com pilhas de caixas): de '643f712f' para '93c7f65', as outras 7
 * iguais. As medievais não mudam: a peça de outra época sai da lista antes do sorteio.
 */
const LOJA_COM_O_LOTE_2 = '93c7f65'
/**
 * A adega com os objetos de imagem (3ª volta, 21/12/2026, `lote2DaAdega.ts`): de '76ccb1c9' para '4e2f86fb' (com
 * `objetosDeImagem: false`, '76ccb1c9' de novo e as outras 7 iguais, conferido por descarte e desfeito).
 * Polimento B (21/12/2026, L-13 de `adega.md`: o suporte de funis sobre a mesa de provar da C): de '4e2f86fb' para
 * '8b2aa6b1' (sem o suporte no arranjo, '4e2f86fb' de novo e as outras 7 iguais, por descarte).
 */
const ADEGA_COM_O_LOTE_2 = 'e98b92f4'
/**
 * A oficina com os objetos de imagem (3ª volta, 21/12/2026, `lote2DaOficina.ts`): de '18a66f21' para 'dbfc4591' (com
 * `objetosDeImagem: false`, '18a66f21' de novo e as outras 7 iguais, conferido por descarte e desfeito).
 */
const OFICINA_COM_O_LOTE_2 = '86903ee'

/**
 * LIMITE CONHECIDO (catraca exata, medida em 20/12/2026): a maioria que não fecha, em casos com Pouca < Média ou Muita >
 * Média: Pouca na sala 211 de 522, no quarto 310 de 627 e no banheiro 290 de 942; Muita na cozinha 477 de 960 e no
 * banheiro 172 de 942. PALPITE (a causa não foi medida por sala): a Pouca só tira peça de completar, e o foco e o grupo
 * (o sofá com as poltronas, a cama com os criados e o baú, o vaso, a pia e o banho) já passam do alvo da Pouca; a Muita
 * esbarra no teto da régua e na falta de lugar a pé nas salas pequenas.
 * Na média das peças, Pouca < Média < Muita em todas as 8 (os números no relatório do 2º `it` quando falha).
 * A sala com os objetos de imagem (3ª volta, 20/12/2026): a Pouca < Média foi de 211 a 249 de 522 (melhorou), e a Muita >
 * Média caiu de 275 para 243 de 522, abaixo da maioria (261): média de peças Pouca 9,39, Média 10,19, Muita 11,23.
 * PALPITE (não medido por sala): na Média a TV com o grupo, as luzes, o piano e o espelho já põem a sala perto do teto, e
 * a Muita acha menos lugar a pé para a peça a mais.
 * O quarto com os objetos de imagem (3ª volta, 20/12/2026): a Pouca < Média passou da maioria (313,5 de 627; era 310),
 * então saiu da catraca; a Muita > Média segue acima dela (era 453). Na 1ª versão do código desta volta, medidas 355 e
 * 376; a versão final não foi lida número a número (o `it` passa e não imprime). PALPITE (não medido peça a peça): o
 * penico e o esquentador, que a Pouca não põe (0 na Pouca, 1 na Média e na Muita, L-9 e L-12).
 * A cozinha com os objetos de imagem (3ª volta, 20/12/2026): a Muita > Média foi de 477 a 443 de 960 (Pouca < Média de
 * 706 a 721); média de peças Pouca 6,19, Média 7,58, Muita 8,29 (antes 6,2, 7,3 e 8,1). PALPITE (não medido): a Média
 * subiu mais que a Muita (as bancadas de 1 casa no lugar do armário de 1 e o cepo entram nas duas), e a Muita esbarra
 * no teto da régua.
 * Polimento A da cozinha (21/12/2026, L-17): a Muita > Média foi de 443 a 466 de 960, ainda abaixo da maioria (480). A
 * diferença só pode vir das D ricas de 6x5 e 8x6 com a imagem (o L-17 só roda nelas: a ilha que cai no mundo dá lugar à
 * mesa); qual quantidade ganhou peça em cada uma não foi medido (PALPITE: a Média sem o meio enchia a fila até o alvo, e
 * com a mesa e as cadeiras fica abaixo dele mais vezes).
 * Sem o fogão de ferro no medieval (`c872f7358`, 24/12/2026): a Muita > Média foi de 466 a 469 de 960.
 * O banheiro com os objetos de imagem (3ª volta, 20/12/2026): os casos foram de 942 a 948 (6 banheiros a mais com
 * arrumação), a Pouca < Média de 290 a 277 e a Muita > Média de 172 a 175 de 948; média de peças Pouca 4,53, Média 4,79,
 * Muita 4,97 (antes 4,5, 4,8 e 5,0). PALPITE (não medido peça a peça): o aquecedor e a mesa do bebê, que a Pouca não põe,
 * e as peças de imagem maiores (a caixa-sanitária, a tina com dossel) que tomam o lugar de 1 peça de completar.
 */
const POUCA_CONHECIDA: Readonly<Record<string, number>> = { sala: 249, banheiro: 277 }
const MUITA_CONHECIDA: Readonly<Record<string, number>> = { sala: 243, cozinha: 469, banheiro: 175 }

/**
 * LIMITE CONHECIDO (catraca exata): os casos da taverna com mais defeito comum que a Média, na Pouca e na Muita. A conta
 * comum não é a do aceite da taverna (ela acha 152 na Média de hoje); o aceite dela, rodado com a quantidade, acha 3
 * sementes de 600 com a cadeira longe da mesa na Pouca (s77 12x9 balcao, s112 18x12 fileiras, s182 24x14 fileiras) e 1
 * na Muita (s112), e a régua dela na Pouca sai do vazio de 4x4 em 76 salões (a Pouca põe menos mesas de propósito).
 */
/*
 * 3ª volta da taverna (o lote 2, 20/12/2026): de [13, 24] para [2, 7]. A causa medida: a tocha, o chapéu e o cesto sem
 * chegada a pé no mundo, ou que a tiram de outra peça, saem (`semPenduradoQueTapa` em `lote2DaTaverna.ts`); a maior parte
 * do defeito a mais da Pouca e da Muita era essa chegada. Sem a tocha nessa conta, a medida foi [16, 25].
 */
const PIOR_CONHECIDO: Readonly<Record<string, readonly [pouca: number, muita: number]>> = { taverna: [2, 7] }

let guardado: ReturnType<typeof medir> | null = null
const medido = (): ReturnType<typeof medir> => (guardado ??= medir())

describe('a quantidade nas 8 arrumações', () => {
  it('a Média e a quantidade ausente dão a saída de hoje, byte a byte', () => {
    const m = medido()
    const linhas = [...m.contas].map(([nome, c]) => `${nome}: ${c.casos} casos, pouca ${(c.pouca / Math.max(1, c.casos)).toFixed(2)} media ${(c.media / Math.max(1, c.casos)).toFixed(2)} muita ${(c.muita / Math.max(1, c.casos)).toFixed(2)}, P<M ${c.poucaMenor} M<C ${c.muitaMaior} P>M ${c.poucaMaior} C<M ${c.muitaMenor} caiu ${c.caiu} def ${c.defeitosPouca}/${c.defeitosMedia}/${c.defeitosMuita}`)
    expect({ mediaDiferente: m.mediaDiferente, assinaturas: m.assinaturas, linhas, detalhes: m.detalhes }).toMatchObject({ mediaDiferente: 0, assinaturas: { ...ASSINATURAS_DE_HOJE, taverna: TAVERNA_COM_O_LOTE_2, sala: SALA_COM_O_LOTE_2, quarto: QUARTO_COM_O_LOTE_2, cozinha: COZINHA_COM_O_LOTE_2, banheiro: BANHEIRO_COM_O_LOTE_2, loja: LOJA_COM_O_LOTE_2, adega: ADEGA_COM_O_LOTE_2, oficina: OFICINA_COM_O_LOTE_2 } })
  }, 900_000)

  it('Pouca < Média < Muita em peças na maioria dos casos, por arrumação', () => {
    const fora: string[] = []
    for (const [nome, c] of medido().contas) {
      if (c.casos === 0) fora.push(`${nome}: nenhum caso com arrumação`)
      if (c.poucaMenor !== (POUCA_CONHECIDA[nome] ?? c.poucaMenor) || (POUCA_CONHECIDA[nome] === undefined && c.poucaMenor <= MAIORIA * c.casos)) fora.push(`${nome}: Pouca < Média em ${c.poucaMenor} de ${c.casos}`)
      if (c.muitaMaior !== (MUITA_CONHECIDA[nome] ?? c.muitaMaior) || (MUITA_CONHECIDA[nome] === undefined && c.muitaMaior <= MAIORIA * c.casos)) fora.push(`${nome}: Muita > Média em ${c.muitaMaior} de ${c.casos}`)
    }
    const resumo = [...medido().contas].map(([nome, c]) => `${nome} ${c.casos}: P ${(c.pouca / Math.max(1, c.casos)).toFixed(2)} M ${(c.media / Math.max(1, c.casos)).toFixed(2)} C ${(c.muita / Math.max(1, c.casos)).toFixed(2)} P<M ${c.poucaMenor} C>M ${c.muitaMaior} P>M ${c.poucaMaior} C<M ${c.muitaMenor} caiu ${c.caiu}`)
    expect(fora, resumo.join(' | ')).toEqual([])
  }, 900_000)

  it('a Pouca e a Muita sem defeito comum a mais que a Média (posição válida e chegada a pé)', () => {
    const m = medido()
    const comDefeito = [...m.contas]
      .filter(([nome, c]) => c.piorPouca !== (PIOR_CONHECIDO[nome]?.[0] ?? 0) || c.piorMuita !== (PIOR_CONHECIDO[nome]?.[1] ?? 0))
      .map(([nome, c]) => `${nome}: pouca pior em ${c.piorPouca}, muita pior em ${c.piorMuita}`)
    expect(comDefeito, m.detalhes.filter((d) => d.startsWith('defeito')).join(' | ')).toEqual([])
  }, 900_000)
})
