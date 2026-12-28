import { tecnicasNoMenu, type TecnicaNoMenu } from '../batalha/acoes'
import { lerMarca } from '../batalha/marca'
import { ehPassiva, ehPassivaMontada, gatilhoDaPassiva, gatilhosDaPassiva } from '../batalha/passivas'
import { pecasDoCartao } from '../batalha/mecanica/leitura'
import { mecanicaDoCartao, perguntasDoCartao } from '../batalha/mecanicasAMao'
import type { Efeito, JeitoDoMover, MecanicaV1 } from '../batalha/mecanica/modelo'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import type { Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { AindaNaoFaz, CoberturaDoBalanco, FichaDeFora } from './balanceadorComum'
import {
  COBERTURA_DA_ARMADILHA,
  COBERTURA_DA_CHEGADA_DO_MOVER,
  COBERTURA_DA_CONDICAO,
  COBERTURA_DA_MESA,
  COBERTURA_DA_MURALHA,
  COBERTURA_DA_PERGUNTA_DE_ESCOLHA,
  COBERTURA_DA_RESPOSTA_DA_TABELA,
  COBERTURA_DAS_FORMAS,
  COBERTURA_DAS_PECAS,
  COBERTURA_DAS_SAIDAS,
  COBERTURA_DO_LADO_DO_EFEITO,
  COBERTURA_DO_MOVER,
  COBERTURA_DO_SALTO,
  COBERTURA_DOS_BLOQUEIOS,
  COBERTURA_DOS_EFEITOS,
  COBERTURA_DOS_USOS,
  type Cobertura,
} from './coberturaDoRobo'
import type { LutadoresDoTreino, VagaDoTreino } from './mesaEmMemoria'
import { NOMES_DAS_ESTRATEGIAS, OPCOES_NO_MENU, opcoesDesligadas, type OpcoesDoRobo } from './opcoesDoRobo'
import { motivoDoPulo, opcoesDaTecnica, porQueNuncaSai, usoDoItemNoRobo } from './robo'
import { itensDoRobo } from './roboDosItens'

/**
 * O INVENTÁRIO DA LUTA (B4 do balanceador completo, docs/design/balanceador-completo/PLANO.md §3.3): o que cada ficha
 * da luta tem e o robô deixa de fora, lido UMA vez antes das lutas, com as mesmas leituras do robô (`tecnicasNoMenu`
 * fora da luta, `motivoDoPulo`, o registro de cobertura). Depois das N lutas, `coberturaDoBalanco` junta os usos e diz o
 * que nunca saiu. Puro: sem React, sem store.
 */

/** Uma técnica (ou um item da mochila, B5) que o robô sabe usar, com as opções do menu que a ligam (vazio = sai sempre). */
export interface TecnicaUsavel {
  id: string
  nome: string
  opcoes: readonly (keyof OpcoesDoRobo)[]
  /** B9b (sobra 2 da B4): o motivo conhecido do robô quando ela nunca sai (`porQueNuncaSai`); ausente = sem motivo próprio. */
  porQue?: string
}

/** O inventário de uma ficha de origem (as cópias dela na luta somam os usos). */
export interface FichaNoInventario {
  origem: string
  nome: string
  /** Os ids das vagas desta ficha na luta. */
  vagas: readonly string[]
  puladas: FichaDeFora['tecnicas']
  usaveis: readonly TecnicaUsavel[]
}

export interface InventarioDaLuta {
  fichas: readonly FichaNoInventario[]
  aindaNao: readonly AindaNaoFaz[]
}

/**
 * As linhas do registro que a técnica usa (o uso, a forma do alvo, os efeitos e as peças). B10 (Q1 e a sobra 1 da B4): e as
 * das opções de cada peça (o jeito do Mover, a Muralha, a armadilha, os saltos, o dissipar puro) e as da condição criada que
 * a técnica põe (as peças, os bloqueios e as saídas dela).
 */
function coberturasDaTecnica(tecnica: TecnicaNoMenu): Cobertura[] {
  const mecanica = pecasDoCartao(tecnica.cartao)
  if (mecanica === null) return coberturasDaTabela(tecnica.cartao)
  const salta = mecanica.dano?.segundoGolpe?.salta
  return [
    COBERTURA_DOS_USOS[mecanica.uso ?? 'ativa'],
    COBERTURA_DAS_FORMAS[mecanica.alvo.forma.tipo],
    ...mecanica.efeitos.flatMap((efeito) => coberturasDoEfeito(efeito, mecanica)),
    ...(mecanica.pecas ?? []).map((peca) => COBERTURA_DAS_PECAS[peca.tipo]),
    ...(salta === undefined ? [] : [COBERTURA_DO_SALTO.salta, ...(salta.paraSeErrar === true ? [COBERTURA_DO_SALTO.paraSeErrar] : []), ...(salta.escolhe === true ? [COBERTURA_DO_SALTO.escolhe] : [])]),
  ]
}

/**
 * B10g ("Ficou da B10f" (b)): a técnica da TABELA À MÃO (`mecanicasAMao.ts`) com a resposta que muda o golpe: a `soma` e a
 * fórmula trocada (`dano`) têm a linha `COBERTURA_DA_RESPOSTA_DA_TABELA`. Antes o inventário só lia o cartão montado, e a
 * linha nunca chegava ao "O que ficou de fora" (a jornada da B10g a viu de fora com a linha `pula`). B10h (f), bloco 17: a
 * pergunta de escolha (`escolha`) cuja resposta troca a fórmula tem a linha `COBERTURA_DA_PERGUNTA_DE_ESCOLHA`.
 */
function coberturasDaTabela(cartao: TecnicaNoMenu['cartao']): Cobertura[] {
  const mudancas = mecanicaDoCartao(cartao)?.respostasMudam ?? []
  const escolheAFormula = perguntasDoCartao(cartao).some((pergunta) => pergunta.tipo === 'opcoes' && pergunta.escolha === true && mudancas.some((mudanca) => mudanca.chave === pergunta.chave && mudanca.dano !== undefined))
  return [
    ...(mudancas.some((mudanca) => mudanca.soma !== undefined) ? [COBERTURA_DA_RESPOSTA_DA_TABELA.soma] : []),
    ...(mudancas.some((mudanca) => mudanca.dano !== undefined) ? [COBERTURA_DA_RESPOSTA_DA_TABELA.dano] : []),
    ...(escolheAFormula ? [COBERTURA_DA_PERGUNTA_DE_ESCOLHA.escolha] : []),
  ]
}

/** B10: as linhas de um efeito, com as das opções dele. */
function coberturasDoEfeito(efeito: Efeito, mecanica: MecanicaV1): Cobertura[] {
  switch (efeito.tipo) {
    case 'tirarSelos':
      // O dissipar puro (sem dano, só tira condições do inimigo) tem a linha dele no lado do efeito.
      return [mecanica.dano === undefined && efeito.lado === 'inimigos' ? COBERTURA_DO_LADO_DO_EFEITO.dissipaSemDano : COBERTURA_DOS_EFEITOS.tirarSelos]
    case 'mover': {
      const jeito = jeitoDoMover(efeito, mecanica)
      // B10i: a troca e o Resgate conferem a casa de chegada do aliado.
      const chegada = jeito === 'troca' || jeito === 'emAliado' ? [COBERTURA_DA_CHEGADA_DO_MOVER[jeito]] : []
      return [COBERTURA_DOS_EFEITOS.mover, COBERTURA_DO_MOVER[jeito], ...chegada]
    }
    case 'zona': {
      const { bloqueia, armadilha } = efeito
      // B10i: a Muralha "num ponto" (a área em volta de uma casa) e a armadilha à vista que o robô pisa com a opção.
      const { forma } = mecanica.alvo
      const numPonto = forma !== undefined && 'centro' in forma && forma.centro === 'ponto' ? [COBERTURA_DA_MURALHA.ergueNumPonto] : []
      const muralha = bloqueia === undefined ? [] : [COBERTURA_DA_MURALHA[bloqueia], COBERTURA_DA_MURALHA.ergue, ...numPonto]
      const deArmadilha = armadilha === undefined ? [] : [COBERTURA_DA_ARMADILHA.dispara, COBERTURA_DA_ARMADILHA.poe, ...(armadilha.escondida === true ? [COBERTURA_DA_ARMADILHA.escondida] : [COBERTURA_DA_ARMADILHA.pisa])]
      return [COBERTURA_DOS_EFEITOS.zona, ...muralha, ...deArmadilha]
    }
    case 'selo':
      return [COBERTURA_DOS_EFEITOS.selo, ...(efeito.propria === undefined ? [] : coberturasDaCondicao(efeito.propria))]
    default:
      return [COBERTURA_DOS_EFEITOS[efeito.tipo]]
  }
}

/** B10: o jeito do Mover (a linha de `COBERTURA_DO_MOVER`), pela mesma leitura das peças do motor. */
function jeitoDoMover(mover: Extract<Efeito, { tipo: 'mover' }>, mecanica: MecanicaV1): JeitoDoMover {
  if (mover.ate !== undefined) return mover.ate
  if (mover.de === 'centro') return 'centro'
  if (mover.quem === 'quemUsa') return mover.rumo === 'perto' ? 'anda' : 'recua'
  if (mecanica.alvo.quem === 'aliados') return 'emAliado'
  return mover.rumo === 'perto' ? 'puxa' : 'empurra'
}

/** B10 (sobra 1 da B4): as linhas da condição criada na técnica: as peças, os itens do bloqueio e as saídas. */
function coberturasDaCondicao(condicao: CondicaoNaHabilidade): Cobertura[] {
  const bloqueios = Object.entries(COBERTURA_DOS_BLOQUEIOS)
  return [
    ...condicao.pecas.flatMap((peca) => [COBERTURA_DA_CONDICAO[peca.tipo], ...(peca.tipo === 'bloqueio' ? bloqueios.filter(([item]) => item in peca.itens).map(([, cobertura]) => cobertura) : [])]),
    ...condicao.saidas.map((saida) => COBERTURA_DAS_SAIDAS[saida.tipo]),
  ]
}

/**
 * B10 (sobra 1 da B4): as linhas da mesa do teste que mudam a luta e o robô não faz (a luz e a escuridão), ditas uma vez por
 * balanço, com onde = a mesa. As outras da mesa que pulam são do mestre ou da aventura (trocar equipe, foto do token).
 */
const DA_MESA_QUE_PESA: readonly Cobertura[] = [COBERTURA_DA_MESA.naLuz]
const ONDE_NA_MESA = 'a mesa da luta de teste'

function temInvocacao(tecnica: TecnicaNoMenu): boolean {
  return (pecasDoCartao(tecnica.cartao)?.pecas ?? []).some((peca) => peca.tipo === 'invocacao')
}

/** A habilidade da tira Passivas: a ação "Passiva" escrita na ficha, ou o tipo e as peças dela (B26: a montada pode vir sem a ação escrita). */
function ehDaTiraPassivas({ acao, cartao }: TecnicaNoMenu): boolean {
  return acao === 'passiva' || ehPassiva(cartao)
}

/** As opções que ligam a técnica que o robô usa: a marca, a passiva, a invocação, a cura e o apoio têm a sua; o golpe sai sempre. */
function opcoesDaUsavel(tecnica: TecnicaNoMenu, sistema: SistemaDeRpg, esperta: boolean): (keyof OpcoesDoRobo)[] {
  if (ehDaTiraPassivas(tecnica)) return [lerMarca(tecnica.cartao, sistema) === null ? 'passivas' : 'marca']
  if (temInvocacao(tecnica)) return ['invocacao']
  return opcoesDaTecnica(tecnica, esperta)
}

/**
 * B26: a passiva que vale sempre (a montada sem o "Dispara sozinha", ou a de texto sem gatilho nenhum): ninguém a usa nem a
 * desliga, ela conta a luta inteira. Dizer "nunca usada", ou "desligado", seria mentira. A da marca tem a opção dela.
 */
function passivaQueValeSempre(tecnica: TecnicaNoMenu, sistema: SistemaDeRpg): boolean {
  const { cartao } = tecnica
  if (!ehDaTiraPassivas(tecnica) || lerMarca(cartao, sistema) !== null) return false
  return ehPassivaMontada(cartao) ? gatilhosDaPassiva(cartao).length === 0 : gatilhoDaPassiva(cartao).tipo === 'sempre'
}

/** Põe em `aindaNao` o que o robô não faz das peças da técnica (ou do item), com onde. */
function anotarOQueNaoFaz(tecnica: TecnicaNoMenu, onde: string, aindaNao: Map<string, Set<string>>): void {
  for (const cobertura of coberturasDaTecnica(tecnica)) {
    if (cobertura.como !== 'pula') continue
    const lugares = aindaNao.get(cobertura.motivo) ?? new Set<string>()
    lugares.add(onde)
    aindaNao.set(cobertura.motivo, lugares)
  }
}

/** As técnicas da ficha, uma vez cada (o menu repete a técnica por arma). */
function tecnicasDaFicha(personagem: Personagem, sistema: SistemaDeRpg): TecnicaNoMenu[] {
  const vistas = new Set<string>()
  return tecnicasNoMenu(personagem, sistema, undefined, null, null).filter((tecnica) => {
    if (vistas.has(tecnica.cartao.id)) return false
    vistas.add(tecnica.cartao.id)
    return true
  })
}

/** Lê as técnicas de uma ficha: as puladas (com o motivo), as usáveis, e põe em `aindaNao` o que o robô não faz delas. */
function lerAFicha(copia: Personagem, sistema: SistemaDeRpg, aindaNao: Map<string, Set<string>>, esperta: boolean): Pick<FichaNoInventario, 'puladas' | 'usaveis'> {
  const puladas: { nome: string; motivo: string }[] = []
  const usaveis: TecnicaUsavel[] = []
  // A invocação não tem dano nem cura: o `motivoDoPulo` a daria por "sem papel", e quem a usa é o robô dos invocados. A
  // passiva também não tem papel: quem a usa é a tira (`passivasDoRobo`) ou o motor.
  const lidas = tecnicasDaFicha(copia, sistema).map((tecnica) => ({ tecnica, motivo: temInvocacao(tecnica) || ehDaTiraPassivas(tecnica) ? null : motivoDoPulo(tecnica, copia, sistema, esperta) }))
  // B9b: o "golpe de mais dano" do motivo é um dos que o robô usa (o pulado não ganha de ninguém).
  const usadas = lidas.filter((lida) => lida.motivo === null).map((lida) => lida.tecnica)
  for (const { tecnica, motivo } of lidas) {
    if (motivo !== null) {
      puladas.push({ nome: tecnica.cartao.nome, motivo })
      continue
    }
    anotarOQueNaoFaz(tecnica, `${tecnica.cartao.nome} (${copia.nome})`, aindaNao)
    if (passivaQueValeSempre(tecnica, sistema)) continue
    const porQue = ehDaTiraPassivas(tecnica) || temInvocacao(tecnica) ? null : porQueNuncaSai(tecnica, usadas, esperta)
    usaveis.push({ id: tecnica.cartao.id, nome: tecnica.cartao.nome, opcoes: opcoesDaUsavel(tecnica, sistema, esperta), ...(porQue === null ? {} : { porQue }) })
  }
  // B5: os itens de usar na batalha da mochila, lidos como o robô os lê (`itensDoRobo`, fora da luta): o id é o do cartão
  // do item (`idDoCartaoDoItem`), o mesmo que a luta conta nos usos.
  for (const { vaga, tecnica } of itensDoRobo(copia, sistema, undefined, null, {})) {
    const nome = vaga.nome.trim() || 'Item'
    const uso = usoDoItemNoRobo(tecnica, copia, sistema)
    if (typeof uso === 'string') {
      puladas.push({ nome, motivo: uso })
      continue
    }
    usaveis.push({ id: tecnica.cartao.id, nome, opcoes: uso })
    anotarOQueNaoFaz(tecnica, `${nome} (${copia.nome})`, aindaNao)
  }
  return { puladas, usaveis }
}

/**
 * B10 (a): o nome do companion nas listas do balanço, com o dono: "Lobo Cinza (de Rei Lázaro)". Sem o dono na montagem,
 * só o nome da cópia.
 */
export function nomeDoCompanion(lutadores: LutadoresDoTreino, companion: VagaDoTreino): string {
  const nomeDe = (personagemId: string): string | undefined => lutadores.personagens.find((personagem) => personagem.id === personagemId)?.nome
  const proprio = nomeDe(companion.personagemId) ?? companion.id
  const dono = lutadores.vagas.find((vaga) => vaga.id === companion.companionDe)
  const nomeDoDono = dono === undefined ? undefined : nomeDe(dono.personagemId)
  return nomeDoDono === undefined ? proprio : `${proprio} (de ${nomeDoDono})`
}

/**
 * O inventário das fichas da luta. Sem sistema, o menu não lê técnica nenhuma: as fichas entram sem técnicas. B9b (i):
 * `esperta` = a Estratégia Esperta, que usa o Buff com dano que mira inimigo, o dissipar puro e a reação que rola o d20.
 */
export function inventarioDaLuta(lutadores: LutadoresDoTreino, sistema: SistemaDeRpg | null, esperta = false): InventarioDaLuta {
  const porId = new Map(lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  const fichas = new Map<string, FichaNoInventario>()
  const aindaNao = new Map<string, Set<string>>()
  for (const vaga of lutadores.vagas) {
    const ja = fichas.get(vaga.origem)
    if (ja !== undefined) {
      fichas.set(vaga.origem, { ...ja, vagas: [...ja.vagas, vaga.id] })
      continue
    }
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined) continue
    const lidas = sistema === null ? { puladas: [], usaveis: [] } : lerAFicha(copia, sistema, aindaNao, esperta)
    fichas.set(vaga.origem, { origem: vaga.origem, nome: copia.nome, vagas: [vaga.id], ...lidas })
  }
  // B10 (a): os companions que esperam o dono entram com a linha deles ("Lobo Cinza (de Rei Lázaro)"); as cópias do mesmo
  // companion de donos da mesma ficha somam numa linha só, como as cópias de uma ficha.
  for (const vaga of lutadores.companions ?? []) {
    const dono = lutadores.vagas.find((candidata) => candidata.id === vaga.companionDe)
    const chave = `${dono?.origem ?? ''}>${vaga.origem}`
    const ja = fichas.get(chave)
    if (ja !== undefined) {
      fichas.set(chave, { ...ja, vagas: [...ja.vagas, vaga.id] })
      continue
    }
    const copia = porId.get(vaga.personagemId)
    if (copia === undefined) continue
    const nome = nomeDoCompanion(lutadores, vaga)
    const lidas = sistema === null ? { puladas: [], usaveis: [] } : lerAFicha({ ...copia, nome }, sistema, aindaNao, esperta)
    fichas.set(chave, { origem: vaga.origem, nome, vagas: [vaga.id], ...lidas })
  }
  if (fichas.size > 0) {
    for (const cobertura of DA_MESA_QUE_PESA) {
      if (cobertura.como === 'pula') aindaNao.set(cobertura.motivo, new Set([...(aindaNao.get(cobertura.motivo) ?? []), ONDE_NA_MESA]))
    }
  }
  return { fichas: [...fichas.values()], aindaNao: [...aindaNao].map(([motivo, onde]) => ({ motivo, onde: [...onde] })) }
}

/** O rótulo da opção no menu (o mesmo do "Desligado por você"). */
function rotuloDaOpcao(chave: keyof OpcoesDoRobo): string {
  return OPCOES_NO_MENU.find((linha) => linha.chave === chave)?.rotulo ?? chave
}

/** "N lutas" com o singular. */
function lutasEm(n: number): string {
  return `${n} ${n === 1 ? 'luta' : 'lutas'}`
}

/**
 * O "O que ficou de fora" do balanço: o inventário mais os usos das N lutas (`usosDaVaga`: o id do cartão = vezes, de
 * todas as lutas). A técnica usável com 0 usos é "nunca usada", com a primeira opção desligada que a tirou, quando é o caso.
 * B9b: a que saiu só no contra-ataque (`noContraDaVaga`) diz "usada só no contra-ataque"; a que nunca saiu e tem o motivo
 * conhecido do robô (`TecnicaUsavel.porQue`) diz o motivo depois do "nunca usada em N lutas". B26: a passiva que disparou
 * sozinha no motor (`disparosDaVaga`) saiu na luta, mesmo sem o robô pedir.
 */
export function coberturaDoBalanco(
  inventario: InventarioDaLuta,
  opcoes: OpcoesDoRobo,
  n: number,
  usosDaVaga: (vaga: string) => ReadonlyMap<string, number> | undefined,
  noContraDaVaga: (vaga: string) => ReadonlyMap<string, number> | undefined = () => undefined,
  disparosDaVaga: (vaga: string) => ReadonlyMap<string, number> | undefined = () => undefined,
): CoberturaDoBalanco {
  const nuncaUsadas: FichaDeFora[] = []
  for (const ficha of inventario.fichas) {
    const usou = (id: string): boolean => ficha.vagas.some((vaga) => (usosDaVaga(vaga)?.get(id) ?? 0) + (disparosDaVaga(vaga)?.get(id) ?? 0) > 0)
    const noContra = (id: string): number => ficha.vagas.reduce((soma, vaga) => soma + (noContraDaVaga(vaga)?.get(id) ?? 0), 0)
    const tecnicas = ficha.usaveis
      .filter((tecnica) => !usou(tecnica.id))
      .map((tecnica) => {
        const desligada = tecnica.opcoes.find((opcao) => !opcoes[opcao])
        if (desligada !== undefined) return { nome: tecnica.nome, motivo: `${rotuloDaOpcao(desligada)} desligado` }
        const vezes = noContra(tecnica.id)
        if (vezes > 0) return { nome: tecnica.nome, motivo: `usada só no contra-ataque (${vezes} ${vezes === 1 ? 'vez' : 'vezes'} em ${lutasEm(n)})` }
        return { nome: tecnica.nome, motivo: `nunca usada em ${lutasEm(n)}${tecnica.porQue === undefined ? '' : `: ${tecnica.porQue}`}` }
      })
    if (tecnicas.length > 0) nuncaUsadas.push({ origem: ficha.origem, nome: ficha.nome, tecnicas })
  }
  return {
    estrategia: NOMES_DAS_ESTRATEGIAS[opcoes.estrategia],
    desligadas: opcoesDesligadas(opcoes),
    aindaNao: inventario.aindaNao,
    puladas: inventario.fichas.filter((ficha) => ficha.puladas.length > 0).map((ficha) => ({ origem: ficha.origem, nome: ficha.nome, tecnicas: ficha.puladas })),
    nuncaUsadas,
  }
}
