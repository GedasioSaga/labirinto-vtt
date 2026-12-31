import { LUTAS_DA_CONFERENCIA, LUTAS_POR_TESTE, BOTOES_DO_AJUSTE, type AjusteDaFicha, type BotaoDoAjuste, type MetaDoAchar } from './balanceadorComum'
import { acharNumeros, balancoDasLutas, lutasDaMedida, lutasDoBalanco, rodarBalanco, type PedidoDoAchar } from './balanceador'
import { pedidoDoFio, type Relogio } from './atendimentoDasLutas'
import type { ParteDasLutas } from './divisaoDasLutas'
import { ESTRATEGIAS_NO_MENU, OPCOES_DO_BALANCEADOR, OPCOES_NO_MENU, type ChaveDoMenu, type OpcoesDoRobo } from './opcoesDoRobo'
import { ehRegistro } from './protocoloDasLutas'
import { ehLutaDoBalanco, listaDe, type RespostaDoBalanceador } from './protocoloDoBalanceador'
import { lerCatalogoDeCondicoes } from '../condicoesProprias'
import { canhoesDoFio } from './canhaoNaLuta'
import { danoDaQuedaDoFio } from './quedaNaLuta'
import { LIMITES_DO_JOGO } from '../../regras/atmosfera/limites'
import { DANO_DA_LAVA } from '../agua/danoDaLava'
import { DANO_DO_CEU } from '../ambiente'
import type { CondicaoPropria } from '../../types/map'

/**
 * O LADO DO WORKER DO BALANCEADOR: relê o pedido (os lutadores e o sistema
 * pelas leituras das 100 lutas, `pedidoDoFio`), roda o "Testar" ou o "Achar
 * os números" e responde com o progresso (no máximo a cada 40 ms) e o
 * resultado. Pedido torto vira resposta de erro, nunca exceção solta.
 */

/** O progresso sai no máximo a cada tantos ms: 500 lutas não mandam 500 mensagens. */
const INTERVALO_DO_PROGRESSO_MS = 40
const TURNOS_DA_META: [number, number] = [1, 30]
const VITORIA_DA_META: [number, number] = [0.05, 0.95]
/** B2: o tamanho que uma parte pode ter (o maior "Testar" ou a conferência do "Achar os números", com 1 worker). */
const LUTAS_NA_PARTE_NO_MAXIMO = Math.max(...LUTAS_POR_TESTE, LUTAS_DA_CONFERENCIA)
const PEDIDO_TORTO = 'pedido do balanceador com forma inválida'
const OPCOES_TORTAS = 'opções do robô com forma inválida'
const PARTE_TORTA = 'parte das lutas do balanceador inválida'

function serieDoFio(valor: unknown) {
  const lido = pedidoDoFio({ tipo: 'serie', pedido: valor })
  return lido === null || lido.tipo !== 'serie' ? null : lido.pedido
}

function numeroNaFaixa(valor: unknown, [minimo, maximo]: [number, number]): number | null | undefined {
  if (valor === null) return null
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo && valor <= maximo ? valor : undefined
}

function metaDoFio(valor: unknown): MetaDoAchar | null {
  if (!ehRegistro(valor)) return null
  const turnos = numeroNaFaixa(valor.turnos, TURNOS_DA_META)
  const vitoria = numeroNaFaixa(valor.vitoria, VITORIA_DA_META)
  if (turnos === undefined || vitoria === undefined || (turnos === null && vitoria === null)) return null
  return { turnos, vitoria }
}

function botoesDoFio(valor: unknown): Record<BotaoDoAjuste, boolean> | null {
  if (!ehRegistro(valor)) return null
  const botoes: Record<BotaoDoAjuste, boolean> = { hp: false, escudo: false, dano: false, atributos: false, tecnicas: false }
  for (const botao of BOTOES_DO_AJUSTE) {
    const ligado = valor[botao]
    if (typeof ligado !== 'boolean') return null
    botoes[botao] = ligado
  }
  return botoes
}

function textoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

/**
 * B4 (PLANO §3.2): as opções do robô relidas. Ausente = `OPCOES_DO_BALANCEADOR` (a página e o worker saem no mesmo
 * pacote); chave desconhecida é ignorada; chave ausente vale o padrão; não-objeto ou chave com valor que não é
 * `true`/`false` = `null` (erro de forma). As chaves lidas são as do menu (`OPCOES_NO_MENU`, a mesma lista com que a
 * página monta e guarda as opções), já tipadas; o teste do atendimento confere que o menu e os padrões têm as mesmas.
 */
export function opcoesDoFio(valor: unknown): OpcoesDoRobo | null {
  if (valor === undefined) return OPCOES_DO_BALANCEADOR
  if (!ehRegistro(valor)) return null
  const ligadas: Record<ChaveDoMenu, boolean> = { ...OPCOES_DO_BALANCEADOR }
  for (const { chave } of OPCOES_NO_MENU) {
    const ligada = valor[chave]
    if (ligada === undefined) continue
    if (typeof ligada !== 'boolean') return null
    ligadas[chave] = ligada
  }
  // B9: a estratégia ausente vale a do balanceador (a Esperta); fora das duas = erro de forma.
  const estrategia = valor.estrategia === undefined ? OPCOES_DO_BALANCEADOR.estrategia : ESTRATEGIAS_NO_MENU.find((uma) => uma.estrategia === valor.estrategia)?.estrategia
  if (estrategia === undefined) return null
  // Mecânica 7: o dano da chuva de fogo da cena aberta (o valor da opção `chuvaDeFogo`); torto ou fora da faixa do painel = sem chuva.
  const doCeu = valor.danoDoCeu
  const danoDoCeu = typeof doCeu === 'number' && Number.isInteger(doCeu) && doCeu >= DANO_DO_CEU.minimo && doCeu <= DANO_DO_CEU.maximo ? doCeu : undefined
  const danoDaQueda = danoDaQuedaDoFio(valor.danoDaQueda)
  const danoDoRaio = danoDoRaioDoFio(valor.danoDoRaio)
  const danoDosRaiosNaArea = danoDoRaioDoFio(valor.danoDosRaiosNaArea)
  const danoDaLava = danoDaLavaDoFio(valor.danoDaLava)
  return { ...ligadas, estrategia, ...(danoDaQueda === undefined ? {} : { danoDaQueda }), ...(danoDoRaio === undefined ? {} : { danoDoRaio }), ...(danoDosRaiosNaArea === undefined ? {} : { danoDosRaiosNaArea }), ...(danoDaLava === undefined ? {} : { danoDaLava }), ...(danoDoCeu === undefined ? {} : { danoDoCeu }), ...(valor.canhoes === undefined ? {} : { canhoes: canhoesDoFio(valor.canhoes) }) }
}

/** O dano da lava da cena aberta (o valor da opção `lava`); torto ou fora da faixa do cartão = sem lava. */
function danoDaLavaDoFio(valor: unknown): number | undefined {
  const { min, max } = DANO_DA_LAVA.quanto
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : undefined
}

/** O dano do raio da cena aberta (o valor da opção `raio`, ou da `raiosNaArea`); torto ou fora da faixa do painel = sem raio. */
function danoDoRaioDoFio(valor: unknown): number | undefined {
  const { minimo, maximo } = LIMITES_DO_JOGO.dano
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= minimo && valor <= maximo ? valor : undefined
}

/** O catálogo do mestre relido (`lerCatalogoDeCondicoes`: a condição torta fica de fora); ausente = nenhum. */
function catalogoDoFio(valor: unknown): readonly CondicaoPropria[] | undefined {
  return valor === undefined ? undefined : lerCatalogoDeCondicoes(valor)
}

/** B2: uma parte das lutas: inteiros, de 0 em diante, não vazia e no máximo `LUTAS_NA_PARTE_NO_MAXIMO`. */
function parteDoFio(inicio: unknown, fim: unknown): ParteDasLutas | null {
  if (typeof inicio !== 'number' || typeof fim !== 'number' || !Number.isInteger(inicio) || !Number.isInteger(fim)) return null
  return inicio >= 0 && fim > inicio && fim <= LUTAS_NA_PARTE_NO_MAXIMO ? { inicio, fim } : null
}

function ajusteDoFio(valor: unknown): AjusteDaFicha | null {
  if (!ehRegistro(valor)) return null
  const { hp, escudo, dano, atributos, tecnicas, custo } = valor
  const finito = (numero: unknown): numero is number => typeof numero === 'number' && Number.isFinite(numero)
  return finito(hp) && finito(escudo) && finito(dano) && finito(atributos) && finito(tecnicas) && finito(custo) ? { hp, escudo, dano, atributos, tecnicas, custo } : null
}

function alvosDoFio(valor: unknown): string[] {
  return Array.isArray(valor) ? valor.filter((alvo): alvo is string => typeof alvo === 'string') : []
}

/**
 * O pedido do "Achar os números" relido: a série, as opções, o catálogo, a meta, os botões e os alvos. Torto =
 * `RangeError`. B2: a página relê o mesmo pedido para conduzir a busca com K workers (`balanceadorNoWorker.ts`).
 */
export function pedidoDoAchar(valor: unknown): PedidoDoAchar {
  const serie = ehRegistro(valor) ? serieDoFio(valor.serie) : null
  if (!ehRegistro(valor) || serie === null) throw new RangeError(PEDIDO_TORTO)
  const opcoes = opcoesDoFio(valor.opcoes)
  if (opcoes === null) throw new RangeError(OPCOES_TORTAS)
  const meta = metaDoFio(valor.meta)
  const botoes = botoesDoFio(valor.botoes)
  const alvos = alvosDoFio(valor.alvos)
  if (meta === null || botoes === null || alvos.length === 0) throw new RangeError('meta, botões ou alvo do "Achar os números" inválidos')
  return { sistema: serie.sistema, lutadores: serie.lutadores, semente: serie.semente, alvos, meta, botoes, opcoes, catalogo: catalogoDoFio(valor.catalogo) }
}

/** Atende UM pedido do balanceador. */
export function atenderBalanceador(valor: unknown, enviar: (resposta: RespostaDoBalanceador) => void, agora: Relogio): void {
  const serie = ehRegistro(valor) ? serieDoFio(valor.serie) : null
  if (!ehRegistro(valor) || serie === null) {
    enviar({ tipo: 'erro', motivo: PEDIDO_TORTO })
    return
  }
  const inicio = agora()
  let ultimo = -Infinity
  const aviso = (feitas: number, total: number, fase: string): void => {
    const instante = agora()
    if (instante - ultimo < INTERVALO_DO_PROGRESSO_MS) return
    ultimo = instante
    enviar({ tipo: 'progresso', feitas, total, fase })
  }
  try {
    const opcoes = opcoesDoFio(valor.opcoes)
    if (opcoes === null) throw new RangeError(OPCOES_TORTAS)
    const catalogo = catalogoDoFio(valor.catalogo)
    const base = { sistema: serie.sistema, lutadores: serie.lutadores, semente: serie.semente, opcoes, catalogo }
    // B2: a parte de um worker avisa de 1 até o tamanho da parte; a página soma as partes.
    const avisoDaParte = (parte: ParteDasLutas) => (feitas: number) => aviso(feitas, parte.fim - parte.inicio, 'Lutando')
    if (valor.tipo === 'balanco' || valor.tipo === 'fecharBalanco') {
      const n = LUTAS_POR_TESTE.find((quantas) => quantas === valor.n)
      if (n === undefined) throw new RangeError(`lutas por teste inválidas: ${String(valor.n)}`)
      if (valor.tipo === 'balanco') {
        enviar({ tipo: 'balanco', balanco: rodarBalanco({ ...base, n }, aviso), ms: agora() - inicio })
        return
      }
      const lutas = listaDe(valor.lutas, ehLutaDoBalanco)
      if (lutas === null || lutas.length !== n) throw new RangeError(`as lutas juntadas do balanço não são ${n}`)
      enviar({ tipo: 'balanco', balanco: balancoDasLutas({ ...base, n }, lutas), ms: agora() - inicio })
      return
    }
    if (valor.tipo === 'lutas') {
      const parte = parteDoFio(valor.inicio, valor.fim)
      if (parte === null) throw new RangeError(PARTE_TORTA)
      enviar({ tipo: 'lutas', lutas: lutasDoBalanco(base, parte, avisoDaParte(parte)), ms: agora() - inicio })
      return
    }
    if (valor.tipo === 'medida') {
      const parte = parteDoFio(valor.inicio, valor.fim)
      const ajuste = ajusteDoFio(valor.ajuste)
      const alvos = alvosDoFio(valor.alvos)
      const semente = valor.semente
      if (parte === null || ajuste === null || alvos.length === 0 || typeof semente !== 'number') throw new RangeError(PARTE_TORTA)
      enviar({ tipo: 'medida', lutas: lutasDaMedida({ ...base, alvos }, { ajuste, semente, contar: valor.contar === true }, parte, avisoDaParte(parte)), ms: agora() - inicio })
      return
    }
    if (valor.tipo === 'achar') {
      enviar({ tipo: 'achar', proposta: acharNumeros(pedidoDoAchar(valor), aviso), ms: agora() - inicio })
      return
    }
    enviar({ tipo: 'erro', motivo: PEDIDO_TORTO })
  } catch (erro) {
    enviar({ tipo: 'erro', motivo: textoDoErro(erro) })
  }
}
