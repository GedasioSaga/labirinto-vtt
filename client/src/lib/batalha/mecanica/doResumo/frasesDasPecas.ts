import { atributoNoMotor, type DeQuemDoGatilho, devolveCombinavel, type EfeitoDaForma, type EfeitoDoGatilho, type FimDaForma, type ModDaForma, type PecaDaMecanica, type PecaDiminui, type PecaLigada, type PecaSeloPelasRespostas, type PecaTransformacao, precoDaResposta, type QuandoOGatilhoDispara, type RespostaDaPeca, textoDaVolta } from '../pecas'
import { PORCENTO_QUE_ANULA, type RegraDoAnula, textoDaExcecao, textoDoCorte, textoDoLimiteDoAnula } from '../../anulaODano'
import { pedidoDaMarca, textoDoPedidoDaMarca } from '../../comoMarca'
import { NOME_DO_TIPO } from '../golpe'
import { CHAVE_DO_ALCANCE_DA_FORMA, CHAVE_DO_DANO_DA_FORMA } from '../../../ajusteDaFicha'
import type { MecanicaV1 } from '../modelo'
import { linhaDasPecas } from '../leitura'
import { nomeDaAura } from '../../../auras'
import { type SaidaDaTecnica, SAIDAS_DA_TECNICA, type SeloDoGolpe } from '../../combate'
import { NOMES_DOS_TIPOS_DE_DANO } from '../../../condicoes/modelo'
import { fraseDoSoSe } from '../../requisitos/soSe'
import { condicaoDoSelo, pedidoDaFadiga } from '../../../condicoes/seloResultante'
import { fraseDoValeEm } from '../../requisitos/frases'
import { comSinal, type FichaDaPrevia, listaComE, nomeDoAtributoNaFrase, primeiraMaiuscula, turnosNaFrase } from './numerosNaFrase'
import { condicaoAteTirarNaFrase, condicaoNaFrase, entreParenteses, fraseDaMarca, marcaDaLinhaNaFrase, marcaDaPecaNaFrase, oracoesDoSelo, seloResultante, SO_AS_DE_FABRICA } from './frasesDaCondicao'
import { fraseDaInvocacao } from './frasesDaInvocacao'
import { fraseDoDePe } from './frasesDoDePe'

/** As frases das peças da versão 5 (o `frasePeca` do protótipo, sem o HTML): `fraseDaPeca` e as de cada família. */

/** L5 (GAT): quem vive o acontecimento na frase ("o dono", "uma criatura do dono", "um aliado a até 3 casas") e o "de" dele. */
interface QuemNaFrase {
  quem: string
  de: string
}
const O_DONO: QuemNaFrase = { quem: 'o dono', de: 'do dono' }

/** M3b-2 (D6): o quando da forma que liga sozinha e quantas vezes, como a frase da peça Gatilho ("quando a vida do dono cair abaixo de 30% (uma vez por batalha)"). */
function fraseDoLigaSozinha(ligaSozinha: NonNullable<PecaTransformacao['ligaSozinha']>): string {
  const vezes = ligaSozinha.vezes === 'umaPorBatalha' ? ' (uma vez por batalha)' : ligaSozinha.vezes === 'umaPorRodada' ? ' (uma vez por rodada)' : ''
  return `${QUANDO_O_GATILHO[ligaSozinha.quando](ligaSozinha.n, O_DONO)}${vezes}`
}

function quemNaFrase(deQuem: DeQuemDoGatilho | undefined): QuemNaFrase {
  if (deQuem === undefined) return O_DONO
  const quem = deQuem.tipo === 'criaturas' ? 'uma criatura do dono' : `um aliado a até ${deQuem.casas} ${deQuem.casas === 1 ? 'casa' : 'casas'}`
  return { quem, de: `de ${quem}` }
}

const QUANDO_O_GATILHO: Readonly<Record<QuandoOGatilhoDispara, (n: number, de: QuemNaFrase) => string>> = {
  inicio: () => 'no início da batalha',
  comeco: () => 'no começo de cada vez do dono',
  rodada: (n) => `na rodada ${n}`,
  vidaAbaixo: (n, de) => `quando a vida ${de.de} cair abaixo de ${n}%`,
  aoReceber: (_n, de) => `quando ${de.quem} recebe dano`,
  aoAcertar: (_n, de) => `quando ${de.quem} acerta um golpe`,
  aoCair: (_n, de) => `quando ${de.quem} cai a 0 de vida`,
  aoSerAtingido: () => 'quando o dono é atingido, antes do dano',
  aoDerrubar: (_n, de) => `quando ${de.quem} derruba alguém (leva a 0 de vida)`,
  aoEsquivar: (_n, de) => `quando ${de.quem} esquiva de um golpe`,
  // L7 (PER): só o andar do inimigo conta (o empurrão e o salto não).
  inimigoEntra: (n) => `quando um inimigo, andando, chega a até ${n} ${n === 1 ? 'casa' : 'casas'} do dono`,
  inimigoSai: (n) => `quando um inimigo, andando, foge de perto do dono (estava a até ${n} ${n === 1 ? 'casa' : 'casas'})`,
}

/** O "Anula o dano": "não toma o dano (toma 0), a não ser que o golpe tenha Haki, até 1 vez por rodada; para anular, paga 20 SP ou passa num teste de Agilidade CD 12". */
function fraseDoAnula(regra: RegraDoAnula, ficha?: FichaDaPrevia): string {
  const pede = textoDoPedidoDaMarca(pedidoDaMarca(regra.paga, regra.teste, regra.como), `paga ${regra.paga} SP`, `passa num teste de ${nomeDoAtributoNaFrase(regra.teste, ficha)} CD ${regra.cd}`)
  const partes = [textoDaExcecao(regra.exceto), textoDoLimiteDoAnula(regra)].filter((parte) => parte !== '')
  // Pedido de 28/11/2026: "anula 30% do dano" / "anula 15 do dano"; tudo segue "não toma o dano (toma 0)".
  return `${textoDoCorte(regra.corte)}${partes.length === 0 ? '' : `, ${partes.join(', ')}`}${pede === '' ? '' : `; para anular, ${pede}`}`
}

function fraseDoEfeitoDoGatilho(efeito: EfeitoDoGatilho, ficha?: FichaDaPrevia): string {
  switch (efeito.tipo) {
    case 'atributo':
      return `${comSinal(efeito.valor)} de ${nomeDoAtributoNaFrase(efeito.atributo, ficha)} por ${turnosNaFrase(efeito.turnos)}`
    case 'recuperar':
      return `recupera ${efeito.valor} de ${efeito.recurso === 'hp' ? 'vida' : 'SP'} por turno${efeito.turnos > 1 ? ` durante ${turnosNaFrase(efeito.turnos)}` : ''}`
    case 'escudo':
      return `ganha ${efeito.valor} de Escudo`
    case 'condSi':
      return `fica ${efeito.ateTirar === true ? condicaoAteTirarNaFrase(efeito.condicao, ficha) : condicaoNaFrase(efeito.condicao, ficha)}`
    case 'condAlvo':
      return `o alvo fica ${efeito.ateTirar === true ? condicaoAteTirarNaFrase(efeito.condicao, ficha) : condicaoNaFrase(efeito.condicao, ficha)}`
    case 'aviso':
      return `avisa o mestre ("${efeito.texto}")`
    case 'anula':
      return fraseDoAnula(efeito, ficha)
    case 'foraDaVez': {
      const pode = efeito.acao === 'qualquer' ? 'Atacar, Habilidade ou Mover' : efeito.acao === 'atacar' ? 'só Atacar' : `só ${efeito.acao.tecnica}`
      return `age fora da vez na hora (${pode}${efeito.deGraca ? ', de graça' : ''})`
    }
  }
}

/** P1: o nome da forma da ficha que veta a resposta; sem a ficha (ou a forma saiu dela), "a forma escolhida". */
function nomeDaFormaQueVeta(formaId: string, ficha?: FichaDaPrevia): string {
  const forma = ficha?.personagem.abas.transformacoes?.find((cartao) => cartao.id === formaId)
  return forma === undefined || forma.nome.trim() === '' ? 'a forma escolhida' : forma.nome.trim()
}

function fraseDaResposta(resposta: RespostaDaPeca, ficha?: FichaDaPrevia): string {
  const muda = [
    resposta.bate === undefined ? '' : `bate como ${NOME_DO_TIPO[resposta.bate]}`,
    resposta.dano === 0 ? '' : `${comSinal(resposta.dano)} de dano`,
    resposta.condicao === undefined ? '' : `deixa ${condicaoNaFrase(resposta.condicao, ficha)}`,
    resposta.perfuracao === 0 ? '' : `${resposta.perfuracao}% passa do Escudo`,
    resposta.mover === undefined ? '' : `${resposta.mover.rumo === 'perto' ? 'puxa' : 'empurra'} ${resposta.mover.casas} ${resposta.mover.casas === 1 ? 'casa' : 'casas'}`,
    // L10 (PCU): "custa +20 HP" (cobrado com a técnica); L10e: "custa +2 balas".
    resposta.custo === undefined ? '' : `custa +${precoDaResposta(resposta.custo)}`,
    // Migração das habilidades (P1): a fórmula que troca a da técnica e a forma que veta a resposta.
    resposta.formula === undefined ? '' : `o dano vira ${resposta.formula}`,
    resposta.naoValeCom === undefined ? '' : `não vale com ${nomeDaFormaQueVeta(resposta.naoValeCom, ficha)} ligada`,
  ].filter((parte) => parte !== '')
  return `${resposta.nome} ${muda.length === 0 ? 'não muda nada' : muda.join(', ')}`
}

/** Item 35: onde o Dano e o Alcance da forma valem (D35-3: o item de uso fica de fora do Alcance). */
const ONDE_O_MOD_DA_FORMA_VALE: ReadonlyMap<string, string> = new Map([
  [CHAVE_DO_DANO_DA_FORMA, ' nos golpes'],
  [CHAVE_DO_ALCANCE_DA_FORMA, ' nas armas e técnicas'],
])

function fraseDaTransformacao(peca: PecaTransformacao, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const usos = mecanica.limite.usosPorBatalha
  // Com a peça "De pé" na mesma técnica, a duração é a dela (`duracaoDaForma`).
  const dePe = mecanica.pecas?.find((outra) => outra.tipo === 'dePe')
  // A marca e a fadiga como a forma as põe (`linhaDasPecas`: a marca da peça Marca de partida ou a do `marcaComo`, a `fadigaCond`).
  const { forma } = linhaDasPecas('', { ...mecanica, pecas: [peca] })
  const abre = mecanica.limite.overload === true ? 'Overload de transformação, 1 por batalha; ligar não erra e ninguém desvia. ' : usos === undefined ? '' : `Liga até ${usos} ${usos === 1 ? 'vez' : 'vezes'} por batalha. `
  const partes = [
    dePe !== undefined ? `dura os ${turnosNaFrase(dePe.turnos)} de pé` : peca.dura === 0 ? 'fica até desligar' : `dura ${turnosNaFrase(peca.dura)}`,
    peca.acoes === 0 ? '' : `ataca ${peca.acoes + 1} vezes em cada vez`,
    // M1 (D2): o "multiplica" diz "x1,2 de Agilidade".
    // Item 35: o Dano e o Alcance dizem onde valem ("+20 de Dano nos golpes", "+2 de Alcance nas armas e técnicas").
    peca.mods.map((mod) => `${mod.modo === 'multiplica' ? `x${(mod.valor / 100).toLocaleString('pt-BR')}` : comSinal(mod.valor)} de ${nomeDoAtributoNaFrase(mod.atributo, ficha)}${ONDE_O_MOD_DA_FORMA_VALE.get(mod.atributo) ?? ''}`).join(', '),
    peca.danoRecebido === 0 ? '' : `leva ${Math.abs(peca.danoRecebido)}% ${peca.danoRecebido < 0 ? 'menos' : 'mais'} de dano`,
    peca.deslocamento === 0 ? '' : `anda ${comSinal(peca.deslocamento)} casas${peca.deslocamentoMax > 0 ? ` (no máximo ${peca.deslocamentoMax})` : ''}`,
    mecanica.limite.overload === true && peca.naoErra ? 'os golpes também não erram' : '',
    peca.grupo.trim() === '' ? '' : `troca com as formas do grupo ${peca.grupo.trim()}`,
    // M2 (D5).
    peca.semRecurso === 'desceECobra' ? 'sem recurso para a vez, desce para a Parte de baixo e paga o custo dela' : '',
    forma?.marca === undefined ? '' : `cada ataque ${fraseDaMarca(marcaDaLinhaNaFrase(forma.marca), ficha)}`,
    peca.escudo === undefined ? '' : `Escudo da forma ${peca.escudo}`,
    // M3 (D6).
    // M3b-2: a frase diz o quando e quantas vezes (antes: só "pelo gatilho dela").
    peca.ligaSozinha === undefined ? '' : `liga sozinha ${fraseDoLigaSozinha(peca.ligaSozinha)} (a Passiva por baixo)`,
    // M3 (D3).
    peca.escudoDe === undefined ? '' : `Escudo da forma igual a ${nomeDoAtributoNaFrase(peca.escudoDe, ficha)} de quem liga`,
    peca.aoLigar === undefined ? '' : `ao ligar, ${fraseDoEfeitoDaForma(peca.aoLigar)}`,
    peca.acabaQuando === undefined ? '' : `acaba quando ${fraseDoFimDaForma(peca.acabaQuando)}`,
    // M1 (D12).
    peca.travada === true ? 'não desliga antes do fim da batalha' : '',
    // M4 (D8, D7).
    peca.aura === undefined ? '' : `acende a aura ${nomeDaAura(peca.aura)}`,
    peca.controle === undefined ? '' : `quem decide é ${peca.controle === 'mestre' ? 'o mestre' : 'o robô (ataca o mais perto)'}${peca.atacaAliados === true ? ', e pode atacar aliados' : ''}`,
  ].filter((parte) => parte !== '')
  const aoAcabar = peca.aoAcabar === undefined ? '' : ` Ao acabar, ${fraseDoEfeitoDaForma(peca.aoAcabar)}.`
  // M1 (D1): a Fadiga em % é contada com a ficha ao acabar: a frase diz a regra, sem os números.
  const fadiga = forma?.fadiga !== undefined && forma.fadigaPorcento !== undefined ? fadigaEmPorcentoNaFrase(forma.fadiga, forma.fadigaPorcento, forma.fadigaMaximos === true) : fadigaDaFormaNaFrase(forma?.fadiga, ficha)
  return `${abre}${primeiraMaiuscula(partes.join('; '))}.${aoAcabar}${fadiga}`
}

/** M1 (D1): " Quando acaba: Fadiga por 2 turnos, perde 50% de todos os atributos." */
function fadigaEmPorcentoNaFrase(fadiga: SeloDoGolpe, porcento: number, maximos: boolean): string {
  const turnos = fadiga.turnos === null ? '' : ` por ${turnosNaFrase(fadiga.turnos)}`
  return ` Quando acaba: ${fadiga.nome}${turnos}, perde ${porcento}% de todos os atributos${maximos ? ' e do máximo de HP e SP' : ''}.`
}

const QUEM_NA_FRASE_DA_FORMA: Readonly<Record<EfeitoDaForma['quem'], string>> = { inimigos: 'nos inimigos', aliados: 'nos aliados', todos: 'em todos' }

/** L10b (FRM): "Amedrontado por 2 turnos e 30 de dano nos inimigos a até 2 casas" (a área em volta de quem liga). */
function fraseDoEfeitoDaForma(efeito: EfeitoDaForma): string {
  const faz = [
    efeito.condicao === undefined ? '' : `${efeito.condicao.nome} por ${turnosNaFrase(efeito.condicao.turnos)}`,
    efeito.dano === undefined ? '' : `${efeito.dano} de dano`,
  ].filter((parte) => parte !== '')
  return `${faz.join(' e ')} ${QUEM_NA_FRASE_DA_FORMA[efeito.quem]} a até ${efeito.casas} ${efeito.casas === 1 ? 'casa' : 'casas'}`
}

/** L10b (FRM): "o Escudo da forma zerar, tomar dano de Fogo ou enquanto vida abaixo de 30% deixar de valer". */
function fraseDoFimDaForma(fim: FimDaForma): string {
  const partes = [
    fim.escudoZerou === true ? 'o Escudo da forma zerar' : '',
    ...(fim.saidas ?? []).map((saida) => (saida.tipo === 'cura' ? 'receber cura' : saida.tipo === 'agir' ? 'agir' : saida.dano === 'qualquer' ? 'tomar dano' : `tomar dano de ${NOMES_DOS_TIPOS_DE_DANO[saida.dano]}`)),
    fim.enquanto === undefined ? '' : `o «${fraseDoSoSe(fim.enquanto, 'passiva')}» deixar de valer`,
  ].filter((parte) => parte !== '')
  return partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} ou ${partes.at(-1) ?? ''}`
}

/**
 * " Quando acaba: Fadiga por 2 turnos (−10 de Agilidade)." (D3): o selo que a forma põe ao acabar (`pedidoDaFadiga`, o
 * mesmo de stores/batalha/formas.ts), resolvido. A forma põe sem o "se ganhar de novo" (`comSeloNovo`). Sem fadiga = nada.
 */
function fadigaDaFormaNaFrase(fadiga: SeloDoGolpe | undefined, ficha?: FichaDaPrevia): string {
  if (fadiga === undefined) return ''
  const { selo, frase } = seloResultante(pedidoDaFadiga(fadiga), ficha)
  const turnos = selo.turnos === null ? '' : ` por ${turnosNaFrase(selo.turnos)}`
  return ` Quando acaba: ${selo.nome}${turnos}${entreParenteses(oracoesDoSelo(frase(selo), false))}.`
}

/**
 * "No alvo aparece como Lento (…)": o selo que o Diminui põe, resolvido (D3). A queda já está na frase do ritmo, e o número
 * da peça vence a família da condição inteira (`seloComACondicao`), então a frase diz só o resto da condição. O acerto de
 * novo soma a queda (`seloComQuedaNoToken`), sem o "se ganhar de novo" da condição.
 */
function seloDoDiminuiNaFrase(peca: PecaDiminui, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const pedido = linhaDasPecas('', { ...mecanica, pecas: [peca] }).diminui?.selo
  if (pedido === undefined) return peca.nome
  const { selo, frase } = seloResultante(pedido, ficha)
  const oracoes = oracoesDoSelo(frase({ ...selo, mods: undefined, queda: undefined }), false)
  const daCondicao = selo.semRegra === true ? condicaoDoSelo(selo.nome, ficha?.condicoes ?? SO_AS_DE_FABRICA) : null
  return `${selo.nome}${entreParenteses(oracoes)}${daCondicao === null ? '' : `, só o nome (sem a regra de ${daCondicao.nome})`}`
}

function fraseDoDiminui(peca: PecaDiminui, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  const unidade = peca.modo === 'porcento' ? '%' : ''
  const q = `${peca.valor}${unidade} de ${nomeDoAtributoNaFrase(atributoNoMotor(peca.atributo), ficha)}`
  const teto = peca.teto ? `, até no máximo ${peca.tetoValor}${unidade}` : ''
  const ritmo =
    peca.ritmo === 'umaVez'
      ? `perde ${q} de uma vez, por ${turnosNaFrase(peca.dura)}`
      : peca.ritmo === 'cadaTurno'
        ? `perde ${q} a cada turno, somando${teto}`
        : `começa a perder do ${peca.depoisDe + 1}º turno em diante: ${q} ${peca.depoisVezes === 'cada' ? `a cada turno, somando${teto}` : 'uma vez só'}`
  const volta = peca.volta === 'batalha' ? 'Volta ao normal no fim da batalha.' : peca.volta === 'curar' ? 'Volta ao normal quando tirarem a condição.' : peca.ritmo === 'umaVez' ? 'Depois volta ao normal.' : `Volta ao normal ${turnosNaFrase(peca.voltaEm)} depois do golpe.`
  return `Ao acertar, o alvo ${ritmo}. ${volta} No alvo aparece como ${seloDoDiminuiNaFrase(peca, mecanica, ficha)}.`
}

/** A frase de uma peça da versão 5 (exportada para o "O que acontece" do item, que usa as de atributo: pedido de 27/11/2026). */
export function fraseDaPeca(peca: PecaDaMecanica, mecanica: MecanicaV1, ficha?: FichaDaPrevia): string {
  switch (peca.tipo) {
    case 'pergunta':
      return peca.perguntas.map((pergunta) => `Antes de bater, a batalha pergunta "${pergunta.texto}"${pergunta.escolha === true ? ' (escolha de quem usa)' : ''}: ${pergunta.respostas.map((resposta) => fraseDaResposta(resposta, ficha)).join('; ')}.`).join(' ') + (peca.npc === 'primeira' ? ' Para NPC vale a primeira resposta.' : ' Para NPC, o mestre responde.')
    case 'imbuir': {
      if (peca.elementos.length === 0) return 'Imbuir sem elemento: não pergunta nada.'
      const elementos = peca.elementos.map((elemento) => `${elemento.nome} (${[`${comSinal(elemento.dano)} de dano`, elemento.condicao === undefined ? '' : condicaoNaFrase(elemento.condicao, ficha), elemento.desvantagem ? 'o alvo reage com desvantagem' : '', `${elemento.sp} SP`].filter((parte) => parte !== '').join(', ')})`)
      // Kit magnético (lacuna 14): o "Vale em" do Imbuir ("só nos golpes corpo a corpo").
      const emQue = peca.valeEm === undefined ? '' : ` (${fraseDoValeEm(peca.valeEm)})`
      // P6 (migração das habilidades): sem ligar, a pergunta vale em todo golpe do dono enquanto o cartão está na ficha.
      if (peca.sempre === true) return `Sem ligar a técnica, em todo golpe do dono (Atacar e técnicas) a batalha pergunta "Imbuir ${peca.elementos[0]?.nome.trim().toLocaleLowerCase('pt-BR') ?? ''}?": ${elementos.join('; ')}. Ou "Não", que não gasta nada.`
      return `Enquanto ligada, a cada golpe do dono${emQue} a batalha pergunta "Imbuir?": ${elementos.join('; ')}. Ou "Não", que não gasta nada.`
    }
    case 'gatilho': {
      const vezes = peca.vezes === 'umaPorBatalha' ? ' (uma vez por batalha)' : peca.vezes === 'umaPorRodada' ? ' (uma vez por rodada)' : ''
      const fica = peca.ficaCom === undefined ? '' : `, em vez de cair fica com ${peca.ficaCom} de vida`
      const pergunta = peca.pergunta ? ' Pergunta antes de disparar.' : ''
      // Kit magnético (E2): o "só em" do gatilho de golpe ("Ao acertar (só nos golpes corpo a corpo)").
      const filtro = peca.se === undefined ? '' : ` (${fraseDoValeEm(peca.se)})`
      return `Sozinha, sem gastar ação: ${QUANDO_O_GATILHO[peca.quando](peca.n, quemNaFrase(peca.deQuem))}${filtro}${vezes}${fica}, ${peca.efeitos.map((efeito) => fraseDoEfeitoDoGatilho(efeito, ficha)).join(' e ')}.${pergunta}`
    }
    case 'raca': {
      const partes = [
        peca.corta ? (peca.cortaPorcento >= PORCENTO_QUE_ANULA ? 'o dono não toma dano (corta 100%)' : `corta ${peca.cortaPorcento}% de todo dano que o dono recebe`) : '',
        peca.soma ? `soma +${peca.somaValor} no dano dos golpes ${peca.somaEm === 'fisico' ? 'físicos' : 'corpo a corpo'}` : '',
        peca.naoDesvia ? (peca.naoDesviaQuem === 'dono' ? 'o dono não pode desviar' : 'quem o dono acerta não pode desviar') : '',
      ].filter((parte) => parte !== '')
      return partes.length === 0 ? 'Passiva de raça vazia: ligue pelo menos uma das três.' : `Sempre ligada, sem botão: ${partes.join('; ')}.`
    }
    case 'transformacao':
      return fraseDaTransformacao(peca, mecanica, ficha)
    case 'status': {
      const onde = peca.quem === 'si' ? 'No dono' : peca.quem === 'aliado' ? 'Num aliado' : 'Em todos os aliados'
      // L4 (SOS 1): na passiva, os números valem enquanto ela valer (sem tempo; o "Enquanto" vai na frente).
      const naPassiva = mecanica.uso === 'passiva'
      const itens = peca.itens.map((item) => {
        const quanto = item.modo === 'fixo' ? comSinal(item.valor) : `${comSinal(item.porcento)}% da ${nomeDoAtributoNaFrase(item.de, ficha)}`
        const tempo = naPassiva ? '' : item.dura === 'turnos' ? ` por ${turnosNaFrase(item.turnos)}` : item.dura === 'batalha' ? ' até o fim da batalha' : ' para sempre (grava na ficha)'
        return `${nomeDoAtributoNaFrase(atributoNoMotor(item.atributo), ficha)} ${quanto}${tempo}`
      })
      return `${onde}, ${naPassiva ? 'sempre' : 'ao usar'}: ${itens.join('; ')}.`
    }
    case 'diminui':
      return fraseDoDiminui(peca, mecanica, ficha)
    case 'marca': {
      // Pedido de 27/11/2026: "paga e testa", "paga ou testa", só um dos dois (`pedidoDaMarca`).
      const pede = textoDoPedidoDaMarca(pedidoDaMarca(peca.paga, peca.teste, peca.como), `paga ${peca.paga} SP`, `testa ${nomeDoAtributoNaFrase(peca.teste, ficha)}`)
      const abre = peca.quando === 'aoAcertar' ? 'Ao acertar' : peca.quando === 'tiro' ? 'Ao acertar à distância' : `Ao acertar, a batalha pergunta "Marcar?"${pede === '' ? '' : ` (${pede})`} e`
      // Kit magnético (lacuna 6) e condições personalizáveis (D3): o x1, a vantagem, o "só em" e o que a marca herda, do selo dela.
      // Migração das habilidades (M1): a CD do teste da passiva (a batalha rola contra ela).
      const cd = peca.cd === undefined ? '' : ` O teste de ${nomeDoAtributoNaFrase(peca.teste, ficha)} para marcar é contra CD ${peca.cd}.`
      return `${abre} ${fraseDaMarca(marcaDaPecaNaFrase(peca), ficha)}.${cd}`
    }
    case 'invocacao':
      return fraseDaInvocacao(peca, ficha)
    case 'devolve': {
      const soma = peca.soma === '' ? '' : ` + ${nomeDoAtributoNaFrase(peca.soma, ficha)}`
      // P10 (migração das habilidades): o rebate (a saída Contra), com o "perto" do golpe Overload em outro alvo.
      if (peca.doQueChega !== undefined) {
        const { perto } = peca.doQueChega
        const area = perto === undefined ? '' : perto.tipo === 'frente' ? `no quadrado ${perto.lado}×${perto.lado} à frente de quem reage` : `a até ${perto.casas} casas de quem reage`
        const pertoNaFrase = area === '' ? '' : ` Também quando um golpe Overload cai em alguém ${area}: o "sim" anula o golpe nele e rebate.`
        return `Na reação (Contra), rebate: quem reage não toma o golpe, e o dano que chegou${soma} volta em quem bateu.${pertoNaFrase}`
      }
      // L3: a peça nova diz a volta inteira (a mesma frase do botão da caixa REAÇÃO), com "quem reage escolhe" na frente.
      if (devolveCombinavel(peca)) {
        const volta = textoDaVolta({ divididoPor: peca.divide, de: peca.de ?? 'tomou', quando: peca.quando ?? 'sempre', revida: peca.revida === true, ...(peca.porcento === undefined ? {} : { porcento: peca.porcento }), ...(soma === '' ? {} : { soma: nomeDoAtributoNaFrase(peca.soma, ficha) }) })
        return `${peca.escolha ? 'Na reação, quem reage escolhe: só defender, ou defender e' : 'Na reação, defende e'} ${volta} em quem bateu${peca.revida === true ? ' (ele reage ao golpe)' : ''}.`
      }
      return `${peca.escolha ? 'Na reação, o jogador escolhe: defender o golpe ou devolver' : 'Na reação, defende e devolve'} o dano recebido ÷ ${peca.divide}${soma} em quem bateu.`
    }
    // Kit magnético (D8): os valores que as fórmulas, o alcance e a área leem pelo nome.
    case 'valor':
      return `Valores da ficha: ${peca.valores.map((valor) => `${valor.nome} ${valor.n}`).join(', ')} (as fórmulas, o alcance e a área das técnicas leem pelo nome).`
    // Kit magnético (E3): "Enquanto Carga Magnética 1 ou mais: vantagem nos testes contra deslocamento, desarme e derrubar."
    case 'resiste': {
      const contra = listaComE(peca.contra)
      const como = peca.como === 'imune' ? `imune aos testes contra ${contra} (passa sem rolar)` : `vantagem nos testes contra ${contra}`
      const sempre = peca.testaSempre === undefined ? '' : `; até o deslocamento sem teste pede um: ${nomeDoAtributoNaFrase(peca.testaSempre.atributo, ficha)} contra CD ${peca.testaSempre.cd}`
      const frase = `${como}${sempre}.`
      return peca.enquanto === undefined ? `${frase.charAt(0).toLocaleUpperCase('pt-BR')}${frase.slice(1)}` : `Enquanto ${peca.enquanto.acumulador.nome} ${peca.enquanto.nivel} ou mais: ${frase}`
    }
    case 'seloPelasRespostas':
      return fraseDoSeloPelasRespostas(peca, ficha)
    case 'ligada':
      return fraseDaLigada(peca, ficha)
    case 'reageComoSempre':
      return fraseDoReageComoSempre(peca.sugerida)
    case 'dePe':
      return fraseDoDePe(peca, (atributoId) => nomeDoAtributoNaFrase(atributoId, ficha), !peca.cansa && mecanica.limite.overload === true && mecanica.pecas?.some((outra) => outra.tipo === 'transformacao') !== true)
  }
}

/** M3 (migração das habilidades): o nome de cada saída da caixa REAÇÃO, na frase do Reage como sempre. */
const SAIDA_NA_FRASE: Readonly<Record<SaidaDaTecnica, string>> = { rolar: 'rolar o d20', esquiva: 'esquivar', metade: 'defender (metade)', contra: 'contra-atacar', cheio: 'tomar cheio' }

/** M3: "Reage como sempre: no lugar da reação, as saídas de sempre (...), pagando o custo e a recarga; já vem marcada: esquivar." */
function fraseDoReageComoSempre(sugerida: SaidaDaTecnica | undefined): string {
  const marcada = sugerida === undefined ? ' Nenhuma vem marcada: quem reage escolhe.' : ` Já vem marcada: ${SAIDA_NA_FRASE[sugerida]}.`
  return `Reage como sempre: no lugar da reação, dá as saídas de sempre (${SAIDAS_DA_TECNICA.map((saida) => SAIDA_NA_FRASE[saida]).join(', ')}), pagando o custo e a recarga; o efeito não roda na reação.${marcada}`
}

/** M2 (migração das habilidades): "Liga à mão: o dono ativa em qualquer rodada (lembra a partir da rodada 2); o selo fica até desligar. ..." */
function fraseDaLigada(peca: PecaLigada, ficha?: FichaDaPrevia): string {
  const comSinal = (valor: number): string => `${valor > 0 ? '+' : ''}${valor}`
  const mods = (lista: readonly ModDaForma[]): string => lista.map((mod) => `${mod.atributo === 'reacao' ? 'dado de reação' : nomeDoAtributoNaFrase(atributoNoMotor(mod.atributo), ficha)} ${comSinal(mod.valor)}`).join(', ')
  const { lembra } = peca
  const quando = lembra === undefined ? '' : lembra.quando === 'rodada' ? ` (lembra a partir da rodada ${lembra.n})` : ` (lembra com a vida abaixo de ${lembra.n}%)`
  const frases = [`Liga à mão: o dono ativa em qualquer rodada${quando}; o selo fica até desligar.`]
  const vez = peca.aCadaVez
  if (vez !== undefined) {
    const partes = [vez.hp === 0 ? '' : `${comSinal(vez.hp)} de HP`, vez.sp === 0 ? '' : `${comSinal(vez.sp)} de SP`, vez.mods.length === 0 ? '' : `${mods(vez.mods)} somando no mesmo selo, sem fim`]
    frases.push(`A cada começo da vez, enquanto ligada: ${partes.filter((parte) => parte !== '').join('; ')}.`)
  }
  const opcoes = peca.opcoes ?? []
  if (opcoes.length > 0) frases.push(`No Ativar, escolhe a principal ou ${opcoes.map((opcao) => `${opcao.nome} (o selo com ${mods(opcao.mods)})`).join(' ou ')}.`)
  return frases.join(' ')
}

/** P5 (migração das habilidades): "Ao usar, a batalha pergunta quantos turnos (de 1 a 9) e qual atributo ganha (...)". */
function fraseDoSeloPelasRespostas(peca: PecaSeloPelasRespostas, ficha?: FichaDaPrevia): string {
  const { atributo, reforcaOAtacar: reforco } = peca
  const qual = atributo === undefined ? '' : ` e qual atributo ganha (${atributo.opcoes.map((id) => nomeDoAtributoNaFrase(atributoNoMotor(id), ficha)).join(', ')}), que soma ${atributo.formula}`
  const onde = peca.soNosAliados === true ? ' só nos aliados marcados (o dano vai só nos outros)' : ' no alvo'
  const pergunta = `Ao usar, a batalha pergunta quantos turnos (de ${peca.turnos.minimo} a ${peca.turnos.maximo})${qual}: ${peca.nome} (${peca.natureza === 'buff' ? 'positiva' : 'negativa'})${onde}.`
  if (reforco === undefined) return pergunta
  const golpes = reforco.golpes === 1 ? 'ganha' : `vira ${reforco.golpes} golpes, cada um com`
  return `${pergunta} Enquanto ${peca.nome} estiver num aliado, o Atacar do dono ${golpes} + ${reforco.formula} de dano e ${condicaoNaFrase(reforco.condicao, ficha)} no acerto.`
}
