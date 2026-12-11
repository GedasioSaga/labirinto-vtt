/**
 * Rework das habilidades (PLANO.md E3): o motor do golpe lê as peças novas pela linha. As técnicas
 * ligadas, o Imbuir e o elemento, os selos das regras e do tipo que bate, a Marca, o custo das
 * perguntas e o preço das respostas. Saiu de `mecanicasAMao.ts` no corte da Fase 3; a fachada
 * reexporta tudo, então importe de lá, como sempre.
 *
 * Tudo aqui lê só campos de `MecanicaAMao` (a tradução da E1, `mecanica/leitura.ts`): a linha da tabela
 * à mão e o cartão de texto não têm esses campos, e por isso seguem como antes.
 */

import { RESPOSTA_SEM_IMBUIR, RESPOSTA_DE_MARCAR_PAGANDO, RESPOSTA_DE_MARCAR_PELO_TESTE } from '../mecanica/leitura'
import { CONDICAO_DO_TIPO } from '../mecanica/golpe'
import { type RegraQuePoeCondicao, TESTE_DO_TIPO_DE_PARTIDA, type TipoQueBate, REGRA_DE_PARTIDA, lerMecanica } from '../mecanica/modelo'
import { cdDoTeste } from '../mecanica/teste'
import type { SeloDaBatalha, SeloDoGolpe, SaidaDaReacao } from '../combate'
import type { RecursoDaResposta, CustoDaResposta } from '../mecanica/pecas'
import { normalizar } from '../formula'
import type { PerguntaNaHora, RespostasDoPedido, OpcaoDaPergunta } from '../perguntaNaHora'
import type { QuemUsaNoContexto } from '../requisitos/contexto'
import { golpeVale } from '../valeEm'
import type { LigadasDoDono, ChaveDaMecanica, ImbuirAMao, ElementoAMao, SelosDasRespostas, MarcaAMao, QueQuemUsaTem } from './tipos'
import { mecanicaDoCartao, idDaChave } from './consulta'
import { racaDoDono, corpoACorpoDe } from './raca'
import { respostasPadrao, perguntasDoCartao } from './respostas'

/** Nada ligado: quem chama sem o estado da batalha (o Imbuir não pergunta). */
export const NADA_LIGADO: LigadasDoDono = { tecnicas: new Set<string>(), formas: [] }

/** D7: as técnicas "Ligar e manter" ligadas de `personagemId` (o selo `ligada` posto nele ao ligar) e as formas ligadas dele. */
export function ligadasDoDono(selos: readonly Pick<SeloDaBatalha, 'ligada' | 'donoId' | 'cartaoId'>[] | undefined, personagemId: string | null, formas: readonly string[]): LigadasDoDono {
  const tecnicas = new Set<string>()
  if (personagemId === null) return { tecnicas, formas }
  for (const selo of selos ?? []) {
    if (selo.ligada === true && selo.donoId === personagemId && selo.cartaoId !== undefined) tecnicas.add(selo.cartaoId)
  }
  return { tecnicas, formas }
}

/**
 * O veto da forma no Imbuir (F2, Ignição): a forma ligada que veta o "sim" de uma pergunta da tabela
 * (o "Imbuir fogo?" com a Ignição) veta também o elemento do Imbuir com o mesmo nome (o Fogo).
 */
function elementosVetados(cartoesDoDono: readonly ChaveDaMecanica[], formas: readonly string[]): Set<string> {
  const vetados = new Set<string>()
  if (formas.length === 0) return vetados
  for (const chave of cartoesDoDono) {
    const veto = mecanicaDoCartao(chave)?.respostaVetada
    if (veto !== undefined && veto.valor === 'sim' && formas.includes(veto.formaId)) vetados.add(normalizar(veto.chave).trim())
  }
  return vetados
}

/**
 * D7 (a peça Imbuir): o Imbuir que vale agora, o da primeira técnica ligada do dono que imbui, sem os
 * elementos que a forma ligada veta. `null` = nenhuma técnica que imbui está ligada. B5 do balanceador: o robô lê daqui
 * qual elemento responder (`lib/treino/roboDosItens.ts`).
 */
export function imbuirLigado(cartoesDoDono: readonly ChaveDaMecanica[], ligadas: LigadasDoDono): (ImbuirAMao & { cartaoId: string }) | null {
  if (ligadas.tecnicas.size === 0) return null
  for (const chave of cartoesDoDono) {
    const cartaoId = idDaChave(chave)
    const imbuir = ligadas.tecnicas.has(cartaoId) ? mecanicaDoCartao(chave)?.imbuir : undefined
    if (imbuir === undefined) continue
    // Kit magnético: o "Vale em" do Imbuir (o mesmo filtro de golpe do acumulador).
    if (ligadas.fatos !== undefined && !golpeVale(imbuir.valeEm, ligadas.fatos)) continue
    const vetados = elementosVetados(cartoesDoDono, ligadas.formas)
    if (vetados.size === 0) return { ...imbuir, cartaoId }
    const elementos = imbuir.elementos.filter((elemento) => !vetados.has(elemento.valor))
    const pergunta: PerguntaNaHora = imbuir.pergunta.tipo === 'opcoes' ? { ...imbuir.pergunta, opcoes: imbuir.pergunta.opcoes.filter((opcao) => !vetados.has(opcao.valor)) } : imbuir.pergunta
    return { pergunta, elementos, cartaoId }
  }
  return null
}

/**
 * D3: o elemento que a resposta do "Imbuir?" escolheu, com a condição dele já com o cartão do Imbuir
 * (`cartaoId`); o "Não", sem resposta ou sem Imbuir ligado = `null` (não muda nem cobra nada).
 */
export function elementoEscolhido(imbuir: (ImbuirAMao & { cartaoId: string }) | null, respostas: RespostasDoPedido): ElementoAMao | null {
  if (imbuir === null) return null
  const escolha = respostas[imbuir.pergunta.chave]
  if (escolha === undefined || escolha === RESPOSTA_SEM_IMBUIR) return null
  const elemento = imbuir.elementos.find((candidato) => candidato.valor === escolha)
  if (elemento === undefined) return null
  return elemento.selo === undefined ? elemento : { ...elemento, selo: { ...elemento.selo, cartaoId: imbuir.cartaoId } }
}

/** O selo de uma regra que põe condição (a do tipo do golpe), com o teste do "com teste"; o "só o tipo" não põe nada. */
function seloDaRegra(nome: string, regra: RegraQuePoeCondicao, porVez: number): SeloDoGolpe | null {
  if (regra.quando === 'soTipo') return null
  const selo: SeloDoGolpe = { nome, turnos: regra.vezes, natureza: 'debuff' }
  if (porVez > 0) selo.porVez = porVez
  if (regra.quando === 'teste') {
    const teste = regra.teste ?? TESTE_DO_TIPO_DE_PARTIDA
    selo.pega = { atributoId: teste.atributo, cd: cdDoTeste(teste.cd) }
  }
  return selo
}

/**
 * D3 (a Pergunta na hora "bate como"): o selo do tipo que a resposta dá ao golpe, pela tabela do tipo
 * do golpe (`CONDICAO_DO_TIPO`, `REGRA_DE_PARTIDA`): Impacto deixa Atordoado (com o teste de
 * partida), Cortante deixa Sangrando; o Perfurante não põe selo (a perfuração vem da resposta).
 */
function seloDoTipoQueBate(tipo: TipoQueBate): SeloDoGolpe | null {
  switch (tipo) {
    case 'impacto':
      return seloDaRegra(CONDICAO_DO_TIPO.impacto, REGRA_DE_PARTIDA.impacto, 0)
    case 'cortante':
      return seloDaRegra(CONDICAO_DO_TIPO.cortante, REGRA_DE_PARTIDA.cortante, REGRA_DE_PARTIDA.cortante.porVez)
    case 'perfurante':
      return null
  }
}

/**
 * D3: como a técnica montada bate pela escolha gravada (`golpe.bate`); `null` = sem tipo, cartão de texto ou linha da tabela.
 * A linha (`MecanicaAMao`) não guarda o tipo de partida (`pecasParaOMotor` o desmancha em selos e no
 * perfurante), e a resposta que troca o tipo precisa dele para tirar o selo do tipo de antes e para o
 * "+N nos golpes físicos" da raça: por isso aqui se lê a ESCOLHA do tipo (versão 4), nunca uma peça.
 */
export function bateDoCartao(cartao: ChaveDaMecanica | null): TipoQueBate | null {
  if (cartao === null || typeof cartao === 'string' || cartao.mecanica === undefined) return null
  const lida = lerMecanica(cartao.mecanica)
  return lida.tipo === 'pecas' ? (lida.mecanica.golpe?.bate?.tipo ?? null) : null
}

/** D3: o tipo que as respostas dão ao golpe (a última que casa vence); `null` = nenhuma resposta troca o tipo. */
export function bateDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): TipoQueBate | null {
  if (respostas === undefined) return null
  let bate: TipoQueBate | null = null
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (regra.bate !== undefined && respostas[regra.chave] === regra.valor) bate = regra.bate
  }
  return bate
}

/**
 * D3 (a Pergunta na hora): a condição de cada resposta escolhida e o selo do tipo que ela dá ao golpe.
 * A resposta que troca o tipo tira o selo do tipo de antes (Impacto que vira Cortante deixa Sangrando,
 * e não Atordoado). Mesmo tipo de antes = nada muda nele (o selo da técnica, com a regra dela, fica).
 */
export function selosDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): SelosDasRespostas {
  const poe: SeloDoGolpe[] = []
  const nomes = new Set<string>()
  const comSelo = (selo: SeloDoGolpe | null | undefined): void => {
    const nome = selo === null || selo === undefined ? '' : normalizar(selo.nome).trim()
    if (selo === null || selo === undefined || nome === '' || nomes.has(nome)) return
    nomes.add(nome)
    poe.push(selo)
  }
  if (respostas === undefined) return { poe, tira: null }
  const antes = bateDoCartao(cartao)
  const agora = bateDasRespostas(cartao, respostas)
  const trocou = agora !== null && agora !== antes
  // O selo do tipo novo, pela tabela (com o teste e o "por vez" dela), vence a condição de mesmo nome escrita na resposta.
  if (agora !== null && agora !== antes) comSelo(seloDoTipoQueBate(agora))
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (respostas[regra.chave] === regra.valor) comSelo(regra.selo)
  }
  return { poe, tira: !trocou || antes === null || antes === 'perfurante' ? null : CONDICAO_DO_TIPO[antes] }
}

/**
 * D3 (a Passiva de raça "nos golpes físicos"): o dano a mais que a raça do dono soma neste golpe. Vale
 * no Atacar (`tecnica` `null`), na técnica que bate Impacto, Cortante ou Perfurante (`bate`, já com a
 * resposta) e na técnica corpo a corpo da tabela. 0 = a raça não soma nos físicos.
 */
export function somaNosFisicos(chaves: readonly ChaveDaMecanica[], tecnica: ChaveDaMecanica | null, bate: TipoQueBate | null, dono: QuemUsaNoContexto | null = null): number {
  const soma = racaDoDono(chaves, dono)?.somaNosFisicos ?? 0
  if (soma <= 0) return 0
  return tecnica === null || bate !== null || corpoACorpoDe(tecnica) !== null ? soma : 0
}

/** D3 (a Passiva de raça "quem o dono acerta não pode desviar"): as saídas que a raça de quem ATACOU tira de quem reage. Vazio = nenhuma. */
export function saidasTiradasPeloAtacante(chavesDoAtacante: readonly ChaveDaMecanica[], atacante: QuemUsaNoContexto | null = null): SaidaDaReacao[] {
  return racaDoDono(chavesDoAtacante, atacante)?.alvoNaoDesvia === true ? ['esquiva'] : []
}

/** D10 (a peça Marca): a marca que a técnica deixa; `null` = a técnica não tem a peça (a de texto segue por `lerMarca`). */
export function marcaDoCartao(cartao: ChaveDaMecanica): MarcaAMao | null {
  return mecanicaDoCartao(cartao)?.marca ?? null
}

/**
 * D10 (a peça Marca): o golpe deixa a marca? "Ao acertar" sempre; "à distância" só com a arma que atira (`atira`);
 * "perguntando" com o "Sim" (paga) ou, na 'ou' (pedido de 27/11/2026), com o "Sim, pelo teste".
 */
export function marcaVaiNoGolpe(marca: MarcaAMao, respostas: RespostasDoPedido | undefined, atira: boolean): boolean {
  if (marca.quando === 'aoAcertar') return true
  if (marca.quando === 'tiro') return atira
  const resposta = marca.pergunta === undefined ? undefined : respostas?.[marca.pergunta.chave]
  return resposta === RESPOSTA_DE_MARCAR_PAGANDO || resposta === RESPOSTA_DE_MARCAR_PELO_TESTE
}

/** D10: o SP que o "Sim" do "Marcar?" da técnica cobra no golpe, junto com o custo dela (0 = nada a cobrar). O "Sim, pelo teste" da 'ou' não paga. */
export function custoDaMarca(cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined): number {
  const marca = cartao === null ? null : marcaDoCartao(cartao)
  if (marca === null || marca.quando !== 'pergunta' || marca.pergunta === undefined) return 0
  return respostas?.[marca.pergunta.chave] === RESPOSTA_DE_MARCAR_PAGANDO ? (marca.custoEmSp ?? 0) : 0
}

/**
 * L10 do laboratório (PCU): o SP e o HP que as respostas escolhidas da Pergunta na hora custam (somam no custo da
 * técnica). Sem respostas, ou respostas de graça: 0 e 0. Ex.: o Pacto Variável com "Forte (+20 HP)" = `{ sp: 0, hp: 20, balas: 0 }`.
 * L10e: e as balas a mais, além da do tiro (a Rajada com "Três tiros (+2 balas)" = `{ sp: 0, hp: 0, balas: 2 }`).
 */
export function custoDaPergunta(cartao: ChaveDaMecanica | null, respostas: RespostasDoPedido | undefined): Record<RecursoDaResposta, number> {
  const custo = { sp: 0, hp: 0, balas: 0 }
  const mecanica = cartao === null || respostas === undefined ? null : mecanicaDoCartao(cartao)
  for (const muda of mecanica?.respostasMudam ?? []) {
    if (muda.custo === undefined || respostas?.[muda.chave] !== muda.valor) continue
    custo[muda.custo.recurso] += muda.custo.valor
  }
  return custo
}

/**
 * L10 (PCU): as perguntas com o motivo em cada resposta que quem usa não paga agora: o SP da resposta somado ao da
 * técnica (`spDaTecnica`) passa do que tem, ou o HP da resposta somado ao da técnica (`hpDaTecnica`) o derrubaria. A mira
 * apaga essas respostas.
 */
export function perguntasComOPreco(perguntas: readonly PerguntaNaHora[], tem: QueQuemUsaTem, spDaTecnica: number, hpDaTecnica: number): PerguntaNaHora[] {
  return perguntas.map((pergunta) => {
    if (pergunta.tipo !== 'opcoes' || !pergunta.opcoes.some((opcao) => opcao.custo !== undefined)) return pergunta
    const opcoes = pergunta.opcoes.map((opcao): OpcaoDaPergunta => {
      const motivo = opcao.custo === undefined ? null : motivoDoPrecoDaResposta(opcao.custo, tem, spDaTecnica, hpDaTecnica)
      return motivo === null ? opcao : { ...opcao, motivo }
    })
    return { ...pergunta, opcoes }
  })
}

/**
 * L10 (PCU, o robô na Esperta): as respostas da técnica com, em cada pergunta de opções, a que soma mais dano (`soma`
 * das `respostasMudam`) entre as que quem usa paga agora (`perguntasComOPreco`); no empate, a primeira. As outras
 * perguntas ficam com o padrão (`respostasPadrao`). Sem perguntas: `undefined`. Ex.: o Pacto Variável com 35 de vida e
 * "Fraco (+10 HP, +20)", "Médio (+20 HP, +45)", "Forte (+40 HP, +100)" = "Médio" (o Forte derrubaria).
 */
export function respostasDeMaisDano(cartao: ChaveDaMecanica, tem: QueQuemUsaTem, spDaTecnica: number): RespostasDoPedido | undefined {
  const padrao = respostasPadrao(cartao)
  if (padrao === undefined) return undefined
  const mecanica = mecanicaDoCartao(cartao)
  const respostas: Record<string, string | number> = { ...padrao }
  for (const pergunta of perguntasComOPreco(perguntasDoCartao(cartao), tem, spDaTecnica, mecanica?.custoEmHp ?? 0)) {
    if (pergunta.tipo !== 'opcoes') continue
    const somaDe = (valor: string): number => (mecanica?.respostasMudam ?? []).reduce((soma, regra) => (regra.chave === pergunta.chave && regra.valor === valor ? soma + (regra.soma ?? 0) : soma), 0)
    let melhor: { valor: string; soma: number } | null = null
    for (const opcao of pergunta.opcoes) {
      if (opcao.motivo !== undefined) continue
      const soma = somaDe(opcao.valor)
      if (melhor === null || soma > melhor.soma) melhor = { valor: opcao.valor, soma }
    }
    if (melhor !== null) respostas[pergunta.chave] = melhor.valor
  }
  return respostas
}

/** L10e: a bala do tiro, que sai antes das da resposta. */
export const BALAS_DO_TIRO = 1

/**
 * L10e: as balas com que quem usa paga a resposta: as da bala do tiro (o host, com a bala do pedido) ou, na mira, antes
 * de escolher a bala, as da que mais tem. `null` = alguma não é contada (a bala só de texto: o tiro sai de graça, e as da
 * resposta também); 0 = sem bala (a técnica não atira com bala). Ex.: o pente da Rosa com 2 = 2.
 */
export function balasParaAResposta(balas: readonly { municao?: { quantos: number } }[]): number | null {
  let mais = 0
  for (const bala of balas) {
    if (bala.municao === undefined) return null
    mais = Math.max(mais, bala.municao.quantos)
  }
  return mais
}

/** L10 (PCU): por que a resposta de preço `custo` não cabe; `null` = cabe. A vida que zeraria não paga (o golpe derrubaria quem usa). */
export function motivoDoPrecoDaResposta(custo: CustoDaResposta, tem: QueQuemUsaTem, spDaTecnica: number, hpDaTecnica: number): string | null {
  if (custo.recurso === 'balas') {
    const custa = custo.valor + BALAS_DO_TIRO
    const balas = tem.balas ?? null
    return balas !== null && balas < custa ? `Balas insuficientes: custa ${custa}, você tem ${balas}` : null
  }
  if (custo.recurso === 'sp') {
    const custa = custo.valor + spDaTecnica
    return tem.sp !== null && tem.sp < custa ? `SP insuficiente: custa ${custa}, você tem ${tem.sp}` : null
  }
  const custa = custo.valor + hpDaTecnica
  return tem.hp !== null && tem.hp <= custa ? `A vida não paga: custa ${custa} de HP, você tem ${tem.hp}` : null
}

/** D10: a forma ligada (`cartoesLigados`) que marca a cada acerto do dono, a primeira, com o id e o nome dela; `null` = nenhuma. */
export function formaQueMarca(ligados: readonly ChaveDaMecanica[]): { cartaoId: string; nome: string; marca: MarcaAMao } | null {
  for (const chave of ligados) {
    const mecanica = mecanicaDoCartao(chave)
    const marca = mecanica?.forma?.marca
    if (mecanica === null || marca === undefined) continue
    const nome = typeof chave === 'string' ? undefined : chave.nome
    return { cartaoId: idDaChave(chave), nome: nome ?? mecanica.nome, marca }
  }
  return null
}
