import { type Custo, type MecanicaV1, VERSAO_DA_MECANICA } from '../modelo'
import type { SeloDoGolpe } from '../../combate'
import { cdDoTeste } from '../teste'
import { atributoNoMotor, type PecaDiminui, pecasDo, type PecaStatus, type PedidoDaCondicaoPosta } from '../pecas'
import { pecasParaOMotor } from '../golpe'
import type { DiminuiAMao } from '../../mecanicasAMao'

/** Os selos que as peças põem (no alvo, em quem usa e os do item) e o que a mira e a reação perguntam deles (parte de `leitura.ts`, que reexporta tudo). */

/**
 * O selo que o golpe põe no acerto; `null` = nenhum. Construtor C5: a regra
 * do selo vem do nome (`condicoes.ts`), e a peça leva o que o nome não diz: o
 * "tira X por vez" (o `porVez` que o lembrete Aplicar usa) e o "até o próximo
 * golpe" (sem turnos: sai quando outro golpe chega nele).
 */
export function seloDasPecas(mecanica: MecanicaV1): SeloDoGolpe | null {
  return selosDasPecas(mecanica).noAlvo[0] ?? null
}

type SeloDaPeca = Extract<MecanicaV1['efeitos'][number], { tipo: 'selo' }>

/**
 * Um selo da peça como o golpe o guarda. Fase 5: os números ("Força +20"; a
 * fórmula é lida na ficha de quem usa, e sem `valorNaFicha` o número da
 * fórmula fica de fora), a regra, a regeneração e o dreno de SP por vez.
 */
export function seloDaPeca(selo: SeloDaPeca, valorNaFicha?: (formula: string) => number | null): SeloDoGolpe {
  const lido: SeloDoGolpe = { nome: selo.nome, turnos: typeof selo.duracao === 'number' ? selo.duracao : null }
  if (selo.natureza !== undefined) lido.natureza = selo.natureza
  const porTurno = selo.porTurno
  // O HP tirado por vez é o de sempre (o lembrete "Aplicar"); o SP tirado é o dreno do fim da vez; o "dá" é a regeneração.
  if (porTurno !== undefined && porTurno.sinal !== 'da' && porTurno.recurso === 'hp') lido.porVez = porTurno.quanto.fixo
  if (selo.duracao === 'proximoGolpe') lido.saiNoProximoGolpe = true
  const mods = (selo.mods ?? []).flatMap((mod) => {
    const valor = 'fixo' in mod.delta ? mod.delta.fixo : (valorNaFicha?.(mod.delta.formula) ?? null)
    const delta = valor === null ? 0 : Math.trunc(valor)
    return delta === 0 ? [] : [{ alvo: mod.alvo, delta }]
  })
  if (mods.length > 0) lido.mods = mods
  if (selo.regra !== undefined) {
    const regra: NonNullable<SeloDoGolpe['regra']> = {}
    if (selo.regra.danoRecebido !== undefined) regra.danoRecebido = selo.regra.danoRecebido
    if (selo.regra.curaRecebida !== undefined) regra.curaRecebida = selo.regra.curaRecebida
    // Fase ED4: o Congelado do tipo do golpe (a reação de quem o tem rola com desvantagem).
    if (selo.regra.reageComDesvantagem === true) regra.reageComDesvantagem = true
    lido.regra = regra
  }
  if (porTurno?.sinal === 'da') lido.regenera = { recurso: porTurno.recurso, quanto: porTurno.quanto.fixo }
  else if (porTurno?.recurso === 'sp') lido.drenaSp = { quanto: porTurno.quanto.fixo, paraQuemUsa: porTurno.paraQuemUsa ?? 0 }
  // Fase C do alcance: o selo que muda o alcance de quem o tem segue para a carta (o host lê na hora do golpe).
  if (selo.alcance !== undefined) lido.alcance = selo.alcance
  // Fase ED4: o teste do selo ("com teste"): o alvo acertado rola antes de o selo entrar (`stores/batalha/selos.ts`).
  // Kit magnético (E3): com a categoria ("contra deslocamento"), a Resiste de quem testa entra.
  if (selo.pega !== undefined) lido.pega = { atributoId: selo.pega.atributo, cd: cdDoTeste(selo.pega.cd), ...(selo.pega.contra === undefined ? {} : { contra: selo.pega.contra }) }
  // Condições personalizáveis (D1, D4, D6): a escolha da condição vai à store, que a resolve ao pôr (`pedidoComACondicao`).
  if (selo.propria !== undefined) lido.propria = selo.propria
  if (selo.ajuste !== undefined) lido.ajuste = selo.ajuste
  return comOPedidoDaCondicao(lido, selo)
}

/** Condições personalizáveis (D6): as pilhas, a força e o "só o nome" de quem põe a condição, no selo do golpe. */
export function comOPedidoDaCondicao(lido: SeloDoGolpe, pedido: PedidoDaCondicaoPosta): SeloDoGolpe {
  if (pedido.pilhas !== undefined) lido.pilhas = pedido.pilhas
  if (pedido.forca !== undefined) lido.forca = pedido.forca
  if (pedido.semRegra === true) lido.semRegra = true
  return lido
}

/**
 * Fase 5: os selos do golpe da vez (até 3 no alvo e 1 em quem usa). O selo
 * em quem atacou é da reação (`seloNoAtacanteDasPecas`), nunca do golpe da vez.
 */
export function selosDasPecas(mecanica: MecanicaV1, valorNaFicha?: (formula: string) => number | null): { noAlvo: SeloDoGolpe[]; emQuemUsa: SeloDoGolpe | null } {
  const selos = mecanica.efeitos.filter((efeito): efeito is SeloDaPeca => efeito.tipo === 'selo')
  const emQuemUsa = selos.find((selo) => selo.em === 'quemUsa')
  return { noAlvo: selos.filter((selo) => selo.em === undefined).map((selo) => seloDaPeca(selo, valorNaFicha)), emQuemUsa: emQuemUsa === undefined ? null : seloDaPeca(emQuemUsa, valorNaFicha) }
}

/** Os selos que as peças de atributo do "Ao acertar" do item dão: os do Muda atributo (no alvo e em quem usa) e o do Diminui. */
export interface SelosDasPecasDoItem {
  noAlvo: SeloDoGolpe[]
  emQuemUsa: SeloDoGolpe | null
  diminui: SeloDoGolpe | null
}

/**
 * Pedido de 27/11/2026 ("os itens eles conseguem dar e diminuir status?"): o Muda atributo e o Diminui
 * atributo do "Ao acertar" da arma, do arremesso e da bala, pelo MESMO caminho da técnica montada que
 * bate: a mecânica do golpe que já acertou (ação Livre, sem custo, sem teste, nos inimigos: a de partida
 * do "Ao acertar" do editor do item) com só estas peças, lida para o motor (`pecasParaOMotor`: o Muda
 * atributo vira os selos dos Efeitos, com `nome` = o do item), e os selos dela (`selosDasPecas`, a
 * fórmula na ficha de quem bate) e o do Diminui (`diminuiDaPeca`). As condições do item não entram aqui:
 * vão para a ficha do alvo (`aoAcertarDoItem.ts`). Texto = o motivo da recusa da leitura.
 */
export function selosDasPecasDoItem(pecas: readonly (PecaStatus | PecaDiminui)[], nome: string, valorNaFicha?: (formula: string) => number | null): SelosDasPecasDoItem | string {
  if (pecas.length === 0) return { noAlvo: [], emQuemUsa: null, diminui: null }
  const lida = pecasParaOMotor({ versao: VERSAO_DA_MECANICA, acao: 'livre', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas }, nome)
  if (lida.tipo === 'invalida') return lida.motivo
  const diminui = pecasDo(lida.mecanica.pecas, 'diminui').at(0)
  return { ...selosDasPecas(lida.mecanica, valorNaFicha), diminui: diminui === undefined ? null : diminuiDaPeca(diminui).selo }
}

/** Fase 5: a recusa do alvo sem o selo que a técnica pede (`alvo.exigeSelo`). */
export function motivoDoSeloExigido(nome: string): string {
  return `Só vale em quem tem ${nome}`
}

/** Kit magnético (lacuna 4): "Só vale em quem tem Polarizado ou é Metálico". */
export function motivoDoAlvoExigido(selo: string | undefined, etiqueta: string | undefined): string {
  if (etiqueta === undefined) return motivoDoSeloExigido(selo ?? '')
  return selo === undefined ? `Só vale em quem é ${etiqueta}` : `Só vale em quem tem ${selo} ou é ${etiqueta}`
}

/**
 * Bug do dono (30/11/2026): a técnica mantida (`custo` = o "por vez") para quando a condição que ela põe no alvo sai?
 * Sem condição no alvo, nunca. Com a opção escrita, ela. Sem a opção (a técnica gravada antes): sim quando alguma é
 * "até tirarem" (`turnos: null`); a de prazo em turnos sai sozinha e a técnica seguia, então fica como era.
 */
export function mantidaParaComACondicao(custo: Pick<Custo, 'paraComACondicao'>, noAlvo: readonly Pick<SeloDoGolpe, 'turnos'>[]): boolean {
  if (noAlvo.length === 0) return false
  return custo.paraComACondicao ?? noAlvo.some((selo) => selo.turnos === null)
}

/** `mantidaParaComACondicao` da mecânica como o editor a tem (o tipo do golpe ainda não virou peças): a frase e a caixa do editor. */
export function mantidaParaNaMecanica(mecanica: MecanicaV1): boolean {
  const porTurno = mecanica.custos.find((custo) => custo.quando === 'porTurno')
  return porTurno !== undefined && mantidaParaComACondicao(porTurno, selosNoAlvoDaMecanica(mecanica))
}

/** Os selos que a técnica põe no alvo acertado, com o tipo do golpe já em peças (o mesmo que `linhaDasPecas` vê). */
export function selosNoAlvoDaMecanica(mecanica: MecanicaV1): SeloDoGolpe[] {
  const lida = pecasParaOMotor(mecanica)
  return selosDasPecas(lida.tipo === 'pecas' ? lida.mecanica : mecanica).noAlvo
}

export function diminuiDaPeca(peca: PecaDiminui): DiminuiAMao {
  const alvo = atributoNoMotor(peca.atributo)
  const passo = [{ alvo, delta: -peca.valor }]
  const emPorcento: { emPorcento?: true } = peca.modo === 'porcento' ? { emPorcento: true } : {}
  const teto = peca.teto ? { teto: peca.tetoValor } : {}
  const turnos = peca.volta !== 'turnos' ? null : peca.ritmo === 'umaVez' ? peca.dura : peca.voltaEm
  const selo: SeloDoGolpe = { nome: peca.nome, turnos, natureza: 'debuff' }
  // Condições personalizáveis (§1 linha 7): sem a caixa "Com a regra de Lento", o selo é só o nome (nada pelo nome depois).
  if (peca.semRegra === true) selo.semRegra = true
  // O protótipo (`perdaNaRodada`): de uma vez perde no acerto; a cada turno perde no acerto e de novo em cada vez do alvo; "depois de N" começa na vez N+1.
  if (peca.ritmo === 'umaVez' && peca.modo === 'fixo') selo.mods = passo
  else if (peca.ritmo === 'umaVez') selo.queda = { passo, desde: 0, vezes: 1, ...emPorcento }
  else if (peca.ritmo === 'cadaTurno') selo.queda = { passo, desde: 0, ...teto, ...emPorcento }
  else selo.queda = { passo, desde: peca.depoisDe, ...(peca.depoisVezes === 'uma' ? { vezes: 1 } : teto), ...emPorcento }
  return { selo, volta: peca.volta }
}
