import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { tocarSomDoCombate } from '../../lib/sons/sonsDoCombate'
import { rasgo, sementeDe } from './ListaDeTecnicas'
import { PerguntasDosRequisitos, faltaResponder, respostasDeAgora } from './PerguntasDosRequisitos'
import { respostasDosRequisitos } from '../../lib/batalha/requisitos/portao'
import type { SoSe } from '../../lib/batalha/requisitos/soSe'
import {
  ALVOS_MAX,
  CUSTO_MAX,
  DANO_MAX,
  MULTIPLICADOR_DA_SURPRESA,
  NOME_DO_SELO_MAX,
  PERFURACAO_MAX,
  TURNOS_DO_SELO_MAX,
  type AcaoDaTecnica,
  type PedidoDeAcao,
  type PedidoDeAlvo,
  type SeloDoGolpe,
  type SeloPedido,
} from '../../lib/batalha/combate'
import type { PerguntaNaHora, RespostasDoPedido } from '../../lib/batalha/perguntaNaHora'
import { divisaoDoDano } from '../../lib/batalha/reacao'
import { dividirDano, pegadaDaCasa, type Casa, type LadoDaMira } from '../../lib/batalha/area'
import { previaDoMover, type FichaNaPrevia } from '../../lib/batalha/previaDoMover'
import { MOTIVO_FORA_DO_ALCANCE } from '../../lib/batalha/alcance/doGolpe'
import { corDoAlcance, type CorDoAlcance } from '../../lib/batalha/alcance/cor'
import { descreverAlcance, olhaNaDiagonal, usaDirecao } from '../../lib/batalha/alcance/forma'
import { ouvirCliqueNoMapa, useMiraNoMapa, type MiraNoMapa } from '../../stores/batalha/miraNoMapa'
import type { AcaoDaMira } from '../../lib/batalha/golpe'
import { ehNomeDeSelo, textoDoSelo } from '../../lib/batalha/selos'
import { iniciais } from '../FichaPecas'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { BotaoDaCalculadora, CalculadoraDeDano } from './CalculadoraDeDano'
import { ContaComBonus } from './ContaComBonus'
import { EscolhaDoPonto } from './EscolhaDoPonto'
import { escolhaDoSalto, saltosNaMira, SaltosDaMira } from './SaltosDaMira'
import { LinhasDeMods, linhasDosMods, modsDasLinhas, resumoDasLinhas, type LinhaDeMod } from './LinhasDeMods'
import {
  alvoServeAoAbrir,
  caidoQueOReviverServe,
  alvosEmVoltaDoCentro,
  alvosNaOrdemDaAjuda,
  distanciaNaMira,
  motivoDoAlvoNaTecnica,
  golpeDeAjuda,
  marcadosAoAbrirAMira,
  semFeridoDoLado,
  alvosNaAreaPelaGrade,
  areaComFrente,
  contaDoGolpe,
  curaNoAlvoDaMira,
  danoForaDoLado,
  resistenciaNoAlvoDaMira,
  extrasNoAlvo,
  formatarNumero,
  lerInteiro,
  lerPerfuracao,
  textoDaAcao,
  textoDoPerfurante,
  type AlvoNaMira,
  type BalaNaTela,
  type DanoNaTela,
  type GolpeNaTela,
  type OpcaoNaTela,
} from './dadosDoMenu'
import { LADOS_COM_DIAGONAL, LADOS_DA_AREA, NOME_DO_LADO, textoDaAreaNaMira } from './ladosDaMira'
import { alcanceDaMira, areaDaGrade, direcaoAoAbrirAMira, formaOlhaParaUmLado, ladoQueCabeSemChao, mandaOLado, marcasDaAreaVirada, quemSaiAoMandar, textoDoForaDoAlcance } from './regraDaMira'
import './batalha.css'
import './combate.css'

/**
 * A MIRA DO GOLPE (o `.menu--alvo` e o `.mira` do protótipo aprovado): os
 * alvos que ele vê, na ordem (Espaço ou clique marca vários; clicar na ficha
 * no mapa também, S4), o dano que chega em cada um, editável, com a conta ao
 * lado ("205 × 2 concentração = 410"; "editado" quando mudou), o custo
 * perguntado quando a ficha não diz, a ação perguntada quando a ficha não diz,
 * Surpresa (×1,5, sem reação), Perfurante (Q4), a nota da reação e Lançar.
 * F3: o selo que a técnica sugere ("por 1 turno" = "Selo: Atordoado · 1
 * turno") vem marcado, com nome e turnos editáveis e o desmarcar; pega só no
 * alvo que o golpe acerta (Q6). Atacar com arma de balas: a escolha da bala
 * ("Sem bala especial" = o dano da arma) refaz o Dano base e a conta, e o
 * pedido leva o `balaId`. Na técnica cuja fórmula diz "Dano da Bala" (tipos
 * de habilidade F1), a mesma escolha refaz a conta da técnica; o pedido de
 * habilidade não tem `balaId`: a bala vai no dano de cada alvo.
 *
 * Tipos de habilidade F2: Buff começa marcado em quem usa (aliados também
 * marcáveis) e não pede reação; Debuff mira um inimigo, que reage (esquivou,
 * o selo não pega). O selo deles traz as linhas "atributo / delta" lidas do
 * Efeito, editáveis (pôr e tirar linha, até 4). A conta do dano pinta o
 * bônus dos selos de quem age ("+20 (Fúria)").
 *
 * Tipos de habilidade F4: a técnica "um ou outro" abre com os chips das
 * opções logo abaixo do nome (a principal marcada); trocar a opção refaz o
 * Dano base e o selo com o que o texto dela diz (tudo segue editável), e a
 * escolhida vai no pedido e no registro ("Medicina (Cirugia)").
 *
 * Esc volta à lista; Enter num campo lança.
 */

/** S4: a posição da ficha na tela (coordenadas da janela), pela câmera; `null` = fora da tela. */
export type ConsultaDaFicha = (tokenId: string) => { x: number; y: number; raio: number } | null

/** O que a mira devolve para virar `PedidoDeAcao`. */
export interface EscolhaDaMira {
  alvos: PedidoDeAlvo[]
  surpresa: boolean
  perfurante: boolean
  /** Com `perfurante`: quanto perfura, de 1 a 100; `null` = tudo (100%). */
  perfuracao: number | null
  /** O custo confirmado; `null` = o da ficha. */
  custo: number | null
  /** A ação escolhida; `null` = a da ficha. */
  acao: AcaoDaTecnica | null
  /** F3: o selo sugerido, se ficou marcado (editado ou não); `null` = sem selo. */
  selo: SeloPedido | null
  /** Atacar com arma de balas: o tipo de bala escolhido; ausente = "Sem bala especial" (o dano da arma). */
  balaId?: string
  /** Tipos de habilidade F4: a chave da opção escolhida nos chips; ausente = a técnica não tem escolha. */
  variante?: string
  /** F2 (fatia B): as respostas das perguntas na hora; ausente = a técnica não pergunta. */
  respostas?: RespostasDoPedido
  /** F2 (fatia F, Siegfried): a arma escolhida na técnica que pergunta qual; ausente = a do golpe. */
  armaId?: string
  /** Fase 6: o centro da área longe: a casa escolhida (a granada) ou a ficha no centro; ausente = a área sai de quem usa. */
  ponto?: { col: number; row: number }
  centroId?: string
  /** Fase C do alcance: o lado da área pela grade (o host confere a mesma área virada); ausente = a forma não olha para um lado. */
  direcao?: LadoDaMira
  /** Fase C do alcance: quem usa confirmou o "Fora do alcance, usar mesmo assim?". */
  foraDoAlcance?: true
  /** L8c: para quem cada salto vai (o salto com "quem usa escolhe"); ausente = o host salta para o mais perto. */
  saltos?: readonly string[]
}

/** F2 (fatia B): a resposta de cada pergunta ao abrir: a 1ª opção, ou o mínimo do número. */
function respostasAoAbrir(perguntas: readonly PerguntaNaHora[] | undefined): Readonly<Record<string, string | number>> {
  const respostas: Record<string, string | number> = {}
  for (const pergunta of perguntas ?? []) {
    // L4 (ACU): a opção com padrão (a pergunta da subida do acumulador) abre já marcada nele.
    const padrao = pergunta.tipo === 'opcoes' ? (pergunta.padrao ?? pergunta.opcoes[0]?.valor) : pergunta.minimo
    if (padrao !== undefined) respostas[pergunta.chave] = padrao
  }
  return respostas
}

/** F2 (fatia B): o dano e o selo que as respostas pedem (a última mudança que casa vence); `undefined` = nenhuma resposta muda aquilo. */
function mudancaNaMira(golpe: GolpeNaTela, respostas: Readonly<Record<string, string | number>>): { dano?: DanoNaTela; selo?: SeloDoGolpe | null } {
  const regras = golpe.respostasMudam ?? []
  const casam = regras.filter((regra) => respostas[regra.chave] === regra.valor)
  const mudanca: { dano?: DanoNaTela; selo?: SeloDoGolpe | null } = {}
  for (const regra of casam) if (regra.dano !== null) mudanca.dano = regra.dano
  // Só quando a técnica tem selo por resposta: sem a resposta que pede, o golpe sai sem selo.
  if (regras.some((regra) => regra.selo !== null)) mudanca.selo = casam.reduce<SeloDoGolpe | null>((selo, regra) => regra.selo ?? selo, null)
  return mudanca
}

/** O pedido de um golpe da mira (o mesmo no menu do jogador e no painel do NPC). */
export function pedidoDoGolpe(golpe: GolpeNaTela, escolha: EscolhaDaMira): PedidoDeAcao {
  const pedido = pedidoSemForcar(golpe, escolha)
  // REQUISITOS G: o "Usar mesmo assim" do mestre (o host só aceita com autor mestre).
  return golpe.forcarRequisitos === true && (pedido.tipo === 'habilidade' || pedido.tipo === 'atacar' || pedido.tipo === 'item') ? { ...pedido, forcarRequisitos: true } : pedido
}

/** As respostas da mecânica e as dos requisitos (`req.*`) num campo só; nenhuma = sem o campo. */
function respostasDoPedido(daMecanica: RespostasDoPedido | undefined, dosRequisitos: RespostasDoPedido): { respostas?: RespostasDoPedido } {
  if (daMecanica === undefined && Object.keys(dosRequisitos).length === 0) return {}
  return { respostas: { ...(daMecanica ?? {}), ...dosRequisitos } }
}

function pedidoSemForcar(golpe: GolpeNaTela, escolha: EscolhaDaMira): PedidoDeAcao {
  const selo = escolha.selo === null ? {} : { selo: escolha.selo }
  // A porcentagem só vai quando é parcial: 100% é o Perfurante de sempre, o pedido sem o campo.
  const perfuracao = escolha.perfurante && escolha.perfuracao !== null && escolha.perfuracao < PERFURACAO_MAX ? { perfuracao: escolha.perfuracao } : {}
  // A bala só vai com a arma (o pedido sem `armaId` e com `balaId` é torto). F2 (revisão da fatia E): também na técnica
  // que diz "Dano da Bala" (Desenhar o alvo): o host lê dela o selo da bala ("Ferido por prata").
  const bala = golpe.armaId !== null && escolha.balaId !== undefined ? { balaId: escolha.balaId } : {}
  // Fase C do alcance: o lado da mira e a confirmação do fora do alcance vão em todo golpe (o host confere as casas acesas).
  const doAlcance = { ...(escolha.direcao === undefined ? {} : { direcao: escolha.direcao }), ...(escolha.foraDoAlcance === undefined ? {} : { foraDoAlcance: escolha.foraDoAlcance }) }
  // L8c: os saltos escolhidos vão no Atacar (a arma montada), na técnica e (L8e) no item; o host confere que cada um cabe.
  const saltos = escolha.saltos === undefined ? {} : { saltos: escolha.saltos }
  // Fase 8: o item manda só a vaga e os alvos (e o centro da área longe); o efeito, o dano e o selo saem da cópia do host.
  // L8h (decisão 34 (c)): na mira do mestre, o "Ajustar" vai junto (o número de cada alvo, a Surpresa e o Perfurante),
  // e o host o ouve como na técnica montada; a do jogador (`semAjuste`) segue sem número.
  if (golpe.vagaId !== undefined) {
    const ajuste = golpe.semAjuste === true ? null : { surpresa: escolha.surpresa, perfurante: escolha.perfurante, ...perfuracao }
    return {
      tipo: 'item',
      vagaId: golpe.vagaId,
      alvos: escolha.alvos.map((alvo) => ({ tokenId: alvo.tokenId, dano: ajuste === null ? null : alvo.dano })),
      ...(ajuste === null ? {} : { daMira: ajuste }),
      ...(escolha.ponto === undefined ? {} : { ponto: escolha.ponto }),
      ...(escolha.centroId === undefined ? {} : { centroId: escolha.centroId }),
      ...doAlcance,
      // REQUISITOS G: só as respostas dos requisitos da vaga (a caixa, o "Um destes"); o item não tem as da mecânica.
      ...(respostasDosRequisitos(escolha.respostas) === undefined ? {} : { respostas: respostasDosRequisitos(escolha.respostas) }),
      // L8e: o item virado técnica com "quem usa escolhe" leva os saltos, como a técnica.
      ...saltos,
    }
  }
  if (golpe.tipo === 'atacar') {
    // F2 (fatia C): as respostas de todo golpe do dono (o Electro da Aira) também no Atacar.
    const respostas = escolha.respostas === undefined ? {} : { respostas: escolha.respostas }
    return { tipo: 'atacar', armaId: golpe.armaId, alvos: escolha.alvos, surpresa: escolha.surpresa, perfurante: escolha.perfurante, ...perfuracao, ...selo, ...bala, ...respostas, ...doAlcance, ...saltos }
  }
  return {
    tipo: 'habilidade',
    cartaoId: golpe.cartaoId ?? '',
    armaId: escolha.armaId ?? golpe.armaId,
    alvos: escolha.alvos,
    surpresa: escolha.surpresa,
    perfurante: escolha.perfurante,
    ...perfuracao,
    custo: escolha.custo,
    acao: escolha.acao,
    ...selo,
    ...(escolha.variante === undefined ? {} : { variante: escolha.variante }),
    ...(escolha.respostas === undefined ? {} : { respostas: escolha.respostas }),
    ...bala,
    ...(escolha.ponto === undefined ? {} : { ponto: escolha.ponto }),
    ...(escolha.centroId === undefined ? {} : { centroId: escolha.centroId }),
    ...doAlcance,
    ...saltos,
  }
}

/** "1 turno", "2 turnos", "até tirar". */
function textoDosTurnos(turnos: number | null): string {
  return turnos === null ? 'até tirar' : `${turnos} ${turnos === 1 ? 'turno' : 'turnos'}`
}

const SEM_BALAS: readonly BalaNaTela[] = []

/**
 * MUNIÇÃO: a bala com que a mira abre. Na arma que exige munição é a primeira que tem (não há "Sem bala
 * especial"); `null` = sem bala especial. Conserto de 27/11/2026 (Bala de Prata, 72 que chegava 55): o Dano
 * base, o Perfurante e a bala marcada abrem todos por ela; antes o Dano base abria com o da arma sem bala, e
 * clicar na bala já marcada não refazia a conta.
 */
function balaAoAbrir(golpe: GolpeNaTela): BalaNaTela | null {
  if (golpe.exigeMunicao !== true) return null
  return (golpe.balas ?? SEM_BALAS).find((bala) => (bala.municao ?? 0) > 0) ?? null
}

/** "3 na mochila" (bala ligada à munição da mochila) ou "Qtd. 6" (o texto da ficha, só mostra); vazio = nada a dizer. */
function quantidadeDaBala(bala: Pick<BalaNaTela, 'municao' | 'quantidade' | 'doPente'>): string {
  // "0", não "nenhuma": a mira estreita cortava a frase longa, e o zero é o que o mestre procura.
  if (bala.municao !== undefined) return `${bala.municao} ${bala.doPente === true ? 'no pente' : 'na mochila'}`
  return bala.quantidade === '' ? '' : `Qtd. ${bala.quantidade}`
}

/**
 * Uma bala na escolha da mira: o nome, o dano como a ficha diz ("+15" soma,
 * "40" troca) e o total do ataque com ela; embaixo, o efeito numa linha (o
 * texto inteiro no `title`) e a quantidade, que só mostra.
 */
function OpcaoDeBala({
  nome,
  marcada,
  titulo,
  danoTexto,
  total,
  detalhe,
  quantidade = '',
  onEscolher,
  semMunicao = false,
  aoAcertar = '',
}: {
  nome: string
  marcada: boolean
  titulo: string
  danoTexto: string
  total: DanoNaTela
  detalhe: string
  /** Conserto de 27/11/2026: a condição que a bala põe no acerto, numa linha própria (não corta, como o efeito). '' = nada. */
  aoAcertar?: string
  /** "3 na mochila" / "Qtd. 6": fica fora do `detalhe` porque o efeito longo corta com reticências e a contagem não pode sumir. */
  quantidade?: string
  onEscolher: () => void
  /** MUNIÇÃO: a mochila não tem esta bala; a opção fica apagada e não se escolhe (o tiro seria recusado). */
  semMunicao?: boolean
}) {
  const dica = [detalhe, quantidade].filter(Boolean).join(' · ')
  const dicaInteira = [dica, aoAcertar].filter(Boolean).join(' · ')
  return (
    <label className={semMunicao ? 'bt-bala bt-bala--sem' : 'bt-bala'} title={dicaInteira === '' ? undefined : dicaInteira}>
      <input type="radio" name={nome} checked={marcada} disabled={semMunicao} onChange={onEscolher} />
      <span className="bt-bala__nome">
        {titulo}
        {dica !== '' && (
          <span className="bt-bala__linha">
            {detalhe !== '' && <small className="bt-bala__det">{detalhe}</small>}
            {quantidade !== '' && <small className="bt-bala__qtd">{detalhe === '' ? quantidade : `· ${quantidade}`}</small>}
          </span>
        )}
        {aoAcertar !== '' && <small className="bt-bala__acerto">{aoAcertar}</small>}
      </span>
      <span className="bt-bala__dano">
        <span className="bt-bala__fonte">{danoTexto}</span>
        <b>{total.valor === null ? 'à mão' : `= ${formatarNumero(total.valor)}`}</b>
      </span>
    </label>
  )
}

export interface MiraDoGolpeProps {
  golpe: GolpeNaTela
  /** L4 (SOS 3): o alvo cumpre o "só se" agora (quem tem o retrato da mesa); ausente = a mira mostra só os extras de todo alvo. */
  soSeNoAlvo?: (soSe: SoSe, tokenId: string) => boolean
  carga: number
  alvos: readonly AlvoNaMira[]
  /** A ficha clicada no mapa (S4); `seq` muda a cada clique, mesmo na mesma ficha. */
  alvoDoMapa?: { tokenId: string; seq: number } | null
  /** `false` = não saiu (a mira continua, com o aviso). Um texto = não saiu, e o motivo é esse (a recusa da regra dita ao mestre). */
  onLancar: (escolha: EscolhaDaMira) => boolean | string
  onVoltar: () => void
  /** As marcas sobre as fichas do mapa. */
  consulta?: ConsultaDaFicha | null
  /** Contra-ataque (Q6): sem Surpresa. */
  contra?: boolean
  /** O alvo já marcado ao abrir (a sugestão do NPC); ausente = o primeiro de outra equipe. */
  alvoInicial?: string | null
  /** "Executar" no mestre. */
  rotuloDoLancar?: string
  /** O painel do mestre não tem para onde voltar. */
  semVoltar?: boolean
  /** O mestre liga "Escolher no mapa" à mão (com ele ligado, o clique no mapa só mira). */
  mapa?: { ligado: boolean; onTrocar: (ligado: boolean) => void }
  /** F2 (fatia F, Giro de Pá): quem está na área da técnica (`alvosDaAreaNaMira`), marcados ao abrir; ausente = a regra de sempre. */
  marcadosDaArea?: readonly string[]
  /**
   * Conserto de 09/11/2026 (a Bolha do Tree): a mira é do MESTRE. Cada linha diz o lado ("outro lado"), e a técnica de
   * ajuda (cura, Buff) num alvo do outro lado pede um toque a mais, na própria linha, antes de marcar.
   */
  confirmaOutroLado?: boolean
  /** A mira abriu pelo teclado: o foco entra no alvo marcado (ou no primeiro da lista). */
  focoAoAbrir?: boolean
  /**
   * L7d (p): o ataque de oportunidade: quem fugiu (ou chegou) de perto. O golpe o alcança da casa de onde saiu (decisão (b)
   * da L7c, a mesma conta do host): ele não pede o "Fora do alcance, usar mesmo assim?". Ausente = a conta de sempre.
   */
  oportunidade?: string | null
}

const NOTA_SEM_FERIDO_DO_LADO = 'Ninguém do lado de quem usa está ferido. Marque alguém, se quiser.'
const ACOES_PERGUNTADAS: readonly AcaoDaTecnica[] = ['simples', 'completa', 'bonus', 'livre']
const NOTA_DA_REACAO = 'O alvo rola 1d20 para reagir: 10+ defende (metade), 15+ esquiva, 20 contra-ataca; 1 é crítico (×1,5).'
const NOTA_DO_BUFF = 'Buff: ninguém reage. O selo pega em todos que você marcar.'
/** L4 (ACU 5, nº 9b): o golpe certo nos inimigos (a peça "não erra") também não tem reação, mas não é Buff. */
const NOTA_DO_GOLPE_CERTO = 'Não erra: o alvo não reage.'
/** L6d (h): o reviver que mira o inimigo caído (o Erguer): o caído não reage (`reacaoDasPecas`). */
const NOTA_DO_REVIVER_NO_INIMIGO = 'Reviver: o caído não reage. O efeito pega em quem você marcar.'
const NOTA_DO_ITEM = 'Ninguém reage com o d20: o item vale em quem você marcar (o teste, quando ele pede, é rolado ao usar).'
const NOTA_DO_DEBUFF_SEM_DANO = 'O alvo rola 1d20 para reagir: se esquivar ou contra-atacar, o selo não pega.'

/** D8: o lado do alvo em palavra ("você", "aliado", "outro lado"). */
function textoDoLado(alvo: AlvoNaMira, doMestre: boolean): string {
  if (alvo.lado === 'eu') return doMestre ? 'quem usa' : 'você'
  return alvo.lado === 'aliado' ? 'aliado' : 'outro lado'
}

/** D8: a mira cabe na tela: a altura até o fundo da janela (ou do menu que a cerca), com esta folga. */
const FOLGA_DA_MIRA = 12
const MIRA_ALTURA_MIN = 260

/** A nota do pé da mira: se o alvo reage, como `alvosDoGolpe` (golpe.ts) decide. `semDano` = o da opção escolhida. */
function notaDaReacao(golpe: GolpeNaTela, semReacao: boolean, semDano: boolean): string {
  // Fase 8: o item não é Buff: ninguém reage, e o efeito vale em quem foi marcado (o teste da granada é rolado ao usar).
  if (golpe.reacao === 'nunca' && golpe.vagaId !== undefined) return NOTA_DO_ITEM
  if (golpe.reacao === 'nunca' && golpe.contraInimigos === true && golpe.reviver === true) return NOTA_DO_REVIVER_NO_INIMIGO
  // 'Ficou da 9b-ACU' (h): também o golpe certo em todos (`golpeCerto`).
  if (golpe.reacao === 'nunca' && (golpe.contraInimigos === true || golpe.golpeCerto === true)) return NOTA_DO_GOLPE_CERTO
  if (golpe.reacao === 'nunca') return NOTA_DO_BUFF
  if (semReacao) return golpe.overload ? 'Overload: o alvo não reage.' : 'Surpresa: o alvo não reage.'
  if (semDano) return golpe.reacao === 'sempre' ? NOTA_DO_DEBUFF_SEM_DANO : 'Sem dano: o alvo não reage.'
  return NOTA_DA_REACAO
}

/** F2 (fatia F, Lua Incandescente): a nota do dano dividido ("71 ÷ 3 = 23 em cada"), com a mesma conta do host. */
function textoDoDanoDividido(base: number | null, alvos: number, teto: number): string {
  const cada = base === null ? null : dividirDano(base, alvos, teto)
  if (base === null || alvos < 1) return `O dano se divide entre os marcados (até ${teto}).`
  if (cada === null) return `No máximo ${teto} alvos: desmarque ${alvos - teto}.`
  return alvos === 1 ? `Um alvo só: toma ${base} (o dano se divide entre até ${teto}).` : `O dano se divide: ${base} ÷ ${alvos} = ${cada} em cada.`
}

/** Fase E do alcance: a cor das casas pelo classificador único; o golpe que dá dano pinta como o Atacar. */
export function corDoGolpe(golpe: GolpeNaTela, semDano: boolean): CorDoAlcance {
  return corDoAlcance(golpe.tipo !== 'atacar' && semDano ? { tipo: 'cartao', dano: { tipo: 'semDano' } } : { tipo: 'atacar' })
}

/** Fase D do alcance: a ação que a mira manda à mesa (só o id; o host tira a forma do cartão dele), como `pedidoDoGolpe`. */
export function acaoDaMiraDoGolpe(golpe: GolpeNaTela): AcaoDaMira | null {
  if (golpe.vagaId !== undefined) return { tipo: 'item', vagaId: golpe.vagaId }
  if (golpe.tipo === 'atacar') return { tipo: 'atacar', armaId: golpe.armaId }
  return golpe.cartaoId === null ? null : { tipo: 'habilidade', cartaoId: golpe.cartaoId }
}

/** Marca ou desmarca `tokenId`; com o teto de 1 alvo, marcar outro troca (como escolher numa lista de um). */
function alternarNaLista(antes: readonly string[], tokenId: string, tetoDeAlvos: number | undefined): readonly string[] {
  if (antes.includes(tokenId)) return antes.filter((id) => id !== tokenId)
  return tetoDeAlvos === 1 ? [tokenId] : [...antes, tokenId].slice(-ALVOS_MAX)
}

export function MiraDoGolpe({ golpe, soSeNoAlvo, carga, alvos: alvosDaMesa, alvoDoMapa, onLancar, onVoltar, consulta, contra, alvoInicial, rotuloDoLancar, semVoltar, mapa, marcadosDaArea, confirmaOutroLado = false, focoAoAbrir = false, oportunidade = null }: MiraDoGolpeProps) {
  const idBase = useId()
  // Fase 6: o motivo do alvo nesta técnica (o reviver em quem está de pé, o alvo fora do alcance) apaga a linha, como o host recusaria.
  const alvos = useMemo(() => alvosDaMesa.map((alvo) => (alvo.motivo ? alvo : { ...alvo, motivo: motivoDoAlvoNaTecnica(golpe, alvo) })), [alvosDaMesa, golpe])
  // Fase 6: o centro da área longe (a casa da granada, ou a ficha no centro);  = ainda não escolhido.
  const [ponto, setPonto] = useState<Casa | null>(null)
  const [centroId, setCentroId] = useState<string | null>(null)
  // Conserto de 09/11 (a Bolha): na ajuda, quem é do lado de quem usa vem primeiro (os feridos antes); o outro lado fica no fim.
  const ajuda = golpeDeAjuda(golpe)
  const lista = ajuda ? alvosNaOrdemDaAjuda(alvos) : alvos
  /** O alvo do outro lado que espera o segundo toque (a ajuda na mão do mestre). */
  const [pedindo, setPedindo] = useState<string | null>(null)
  // Fase E do alcance: a forma que vale agora, com as condições de quem usa (Ofuscado, Mira Firme): a mesma conta do host.
  const gradeDeQuemAge = alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade ?? null
  const condicoesDeQuemAge = gradeDeQuemAge?.condicoes
  const alcanceAgora = useMemo(() => alcanceDaMira(golpe, condicoesDeQuemAge), [golpe, condicoesDeQuemAge])
  /** A forma com as condições, só quando elas mudam o número (sem mudança, as contas de antes seguem iguais). */
  const formaComCondicoes = alcanceAgora?.muda === true ? alcanceAgora.forma : undefined
  // Fase E: a forma olha para um lado (linha, quadrado à frente, leque): o mouse no mapa e os chips viram.
  const olhaParaUmLado = formaOlhaParaUmLado(golpe, alvos)
  // Construtor C3: a área montada aponta para a frente de quem age (ou o lado que pega mais); quem usa pode virar.
  const [direcao, setDirecao] = useState<LadoDaMira>(() => direcaoAoAbrirAMira(golpe, alvos))
  // MIRA TRAVADA (pedido de 04/12/2026): a área segue o mouse só até a primeira escolha de quem usa (a seta, as setas do
  // teclado, o clique no mapa, marcar ou desmarcar um alvo). Depois só a seta ou o clique no mapa a viram.
  const [travada, setTravada] = useState(false)
  // U1 (decisão 3): a regra única de quem vem marcado; sem ninguém que sirva, abre sem alvo (a nota diz por quê).
  const [marcados, setMarcados] = useState<readonly string[]>(() => {
    // Fase E: a condição que encolhe ou estica a área muda quem ela pega já ao abrir.
    const area = areaDaGrade(golpe, alvos)
    const daArea = marcadosDaArea ?? (area !== null && formaComCondicoes !== undefined ? alvosNaAreaPelaGrade(area, alvos, direcao, formaComCondicoes, ajuda) : undefined)
    return marcadosAoAbrirAMira(golpe, alvos, { sugerido: alvoInicial, daArea, direcao })
  })
  // F2 (fatia F, Siegfried): a arma da técnica (a 1ª levada vem marcada); trocar refaz o Dano base.
  // L8c: para quem cada salto vai (o "quem usa escolhe"); vale para os alvos marcados quando foi feita (trocou alvo = o mais perto de novo).
  const chaveDosAlvos = marcados.join(' ')
  const [escolhaDosSaltos, setEscolhaDosSaltos] = useState<{ chave: string; lista: readonly string[] }>({ chave: '', lista: [] })
  const doSalto = golpe.saltoNaMira === undefined ? null : saltosNaMira(golpe.saltoNaMira, alvos, marcados, escolhaDosSaltos.chave === chaveDosAlvos ? escolhaDosSaltos.lista : [])
  const [armaId, setArmaId] = useState<string | null>(golpe.armas?.[0]?.id ?? null)
  const armaEscolhida = golpe.armas?.find((arma) => arma.id === armaId) ?? null
  const [foco, setFoco] = useState<string | null>(() => marcados[0] ?? null)
  const [baseTexto, setBaseTexto] = useState(() => {
    const dano = balaAoAbrir(golpe)?.dano ?? golpe.dano
    return dano.valor === null ? '' : String(dano.valor)
  })
  const [editados, setEditados] = useState<Readonly<Record<string, string>>>({})
  const [surpresa, setSurpresa] = useState(false)
  // Pedido de 26/11: a bala perfurante com que a mira abre (a primeira com munição) já liga o Perfurante.
  const [perfurante, setPerfurante] = useState(() => golpe.perfurante || balaAoAbrir(golpe)?.perfurante === true)
  // Quanto perfura: o número que a habilidade diz ("perfura 50%") ou 100 (tudo direto no HP).
  const [perfuracaoTexto, setPerfuracaoTexto] = useState(String(golpe.perfuracao ?? PERFURACAO_MAX))
  const [custoTexto, setCustoTexto] = useState(golpe.custo.tipo === 'pergunta' && golpe.custo.sugestao !== null ? String(golpe.custo.sugestao) : '')
  const [acao, setAcao] = useState<AcaoDaTecnica | ''>('')
  // Tipos de habilidade F4: a opção "um ou outro" (a principal primeiro); a dela troca o dano e o selo sugeridos.
  const opcoes = golpe.opcoes
  const [opcaoChave, setOpcaoChave] = useState<string | null>(opcoes?.[0]?.chave ?? null)
  const opcao = opcoes?.find((candidata) => candidata.chave === opcaoChave) ?? null
  // F2 (fatia B): as perguntas na hora (ponto vital, quadrados empurrados): a resposta troca o dano e o selo sugeridos.
  const [respostas, setRespostas] = useState(() => respostasAoAbrir(golpe.perguntas))
  // REQUISITOS G: as perguntas dos requisitos (o "Um destes", a caixa "Cumpriu?"), relidas a cada resposta; o mestre que força não responde.
  const [respostasDosRequisitos, setRespostasDosRequisitos] = useState<Readonly<Record<string, string | number>>>({})
  const perguntasDosRequisitos = useMemo(() => (golpe.forcarRequisitos === true || golpe.perguntasDosRequisitos === undefined ? [] : golpe.perguntasDosRequisitos(respostasDosRequisitos)), [golpe, respostasDosRequisitos])
  const mudanca = mudancaNaMira(golpe, respostas)
  const danoDaOpcao = opcao?.dano ?? mudanca.dano ?? armaEscolhida?.dano ?? golpe.dano
  // F3: o selo sugerido começa marcado; desmarcar tira do golpe.
  const sugerido = opcao?.selo ?? (mudanca.selo === undefined ? golpe.selo : mudanca.selo) ?? null
  const [comSelo, setComSelo] = useState(sugerido !== null)
  const [seloNome, setSeloNome] = useState(sugerido?.nome ?? '')
  const [seloTurnos, setSeloTurnos] = useState(sugerido?.turnos === null || sugerido === null ? '' : String(sugerido.turnos))
  // Tipos de habilidade F2: Buff e Debuff trazem as linhas "atributo / delta" lidas do Efeito (sugestão, sempre editável).
  const alvosDeMod = golpe.alvosDeMod
  const [linhasDoSelo, setLinhasDoSelo] = useState<LinhaDeMod[]>(() => linhasDosMods(sugerido?.mods))
  const resumoDoSelo = alvosDeMod === undefined ? '' : resumoDasLinhas(linhasDoSelo, alvosDeMod)
  const [erro, setErro] = useState<string | null>(null)
  // Fase C do alcance: as casas só mostram; mandar com alvo, centro ou marcado fora delas pede "usar mesmo assim?".
  const [pedindoForaDoAlcance, setPedindoForaDoAlcance] = useState(false)
  /** Fase E: quem ficou fora das casas ('centro' = o centro da área); `null` = a recusa veio do host (parede que a tela não mostra). */
  const [foraQuem, setForaQuem] = useState<string | null>(null)
  const botaoDoForaDoAlcance = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (pedindoForaDoAlcance) botaoDoForaDoAlcance.current?.focus({ preventScroll: true })
  }, [pedindoForaDoAlcance])
  // A bala da arma (Atacar com arma de fogo ou híbrida): `null` = sem bala especial, o dano da arma.
  const balas = golpe.balas ?? SEM_BALAS
  // MUNIÇÃO: a arma do Acervo que exige munição abre com a primeira que a mochila tem (não há "Sem bala especial").
  const [balaId, setBalaId] = useState<string | null>(() => balaAoAbrir(golpe)?.id ?? null)
  const balaEscolhida = balaId === null ? null : (balas.find((bala) => bala.id === balaId) ?? null)
  const danoAtual = balaEscolhida?.dano ?? danoDaOpcao
  const caixas = useRef<Map<string, HTMLInputElement>>(new Map())
  // D8: os ajustes finos (Dano base, Calcular, o dano de cada alvo, Surpresa, Perfurante) atrás do "Ajustar".
  const [ajustando, setAjustando] = useState(false)
  // D8: por padrão só os alvos que fazem sentido; o resto atrás de "Mostrar todos".
  const [mostrarTodos, setMostrarTodos] = useState(false)
  // D8: a mira cabe na tela: o corpo rola por dentro e o pé (Lançar, Voltar) fica sempre à vista.
  const forma = useRef<HTMLFormElement>(null)
  useLayoutEffect(() => {
    const el = forma.current
    if (el === null) return
    const medir = () => {
      const topo = el.getBoundingClientRect().top
      let fundo = window.innerHeight
      // O menu que cerca a mira tem teto de altura (em px) ou é uma caixa fixa com fundo (a coluna do menu na
      // Arena): a mira não passa dele. Um teto em % ("100%") não é medida em px e fica de fora.
      for (let pai = el.parentElement; pai !== null; pai = pai.parentElement) {
        const estilo = window.getComputedStyle(pai)
        const caixa = pai.getBoundingClientRect()
        if (estilo.maxHeight.endsWith('px')) fundo = Math.min(fundo, caixa.top + Number.parseFloat(estilo.maxHeight))
        if (estilo.position === 'fixed' && estilo.bottom !== 'auto') fundo = Math.min(fundo, caixa.bottom)
      }
      el.style.maxHeight = `${Math.max(MIRA_ALTURA_MIN, Math.floor(fundo - topo - FOLGA_DA_MIRA))}px`
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])
  const estiloDoRasgo = useMemo(() => {
    const semente = sementeDe(golpe.chave)
    return { '--rasgo': rasgo(semente, 6), '--rasgo2': rasgo(semente + 7, 7) } as CSSProperties
  }, [golpe.chave])
  // A calculadora do Dano base: abre no lugar, "Usar este valor" põe o número no campo.
  const [calculando, setCalculando] = useState(false)
  const campoDaBase = useRef<HTMLInputElement>(null)
  const botaoDaCalculadora = useRef<HTMLButtonElement>(null)

  const alternar = (tokenId: string) => {
    const alvo = alvos.find((candidato) => candidato.tokenId === tokenId)
    if (alvo === undefined || alvo.motivo) return
    setErro(null)
    // MIRA TRAVADA (04/12/2026): marcar ou desmarcar é escolha de quem usa; o mouse não vira mais a área.
    setTravada(true)
    // A ajuda num alvo do outro lado: o primeiro toque pergunta na linha dele; o segundo marca.
    if (confirmaOutroLado && ajuda && alvo.lado === 'outro' && !marcados.includes(tokenId) && pedindo !== tokenId) {
      setPedindo(tokenId)
      return
    }
    setPedindo(null)
    setMarcados((antes) => alternarNaLista(antes, tokenId, golpe.tetoDeAlvos))
  }

  // S4: clicar numa ficha no mapa marca ou desmarca o alvo, pelo mesmo caminho da lista (o outro lado também pede o segundo toque).
  const alternarAgora = useRef(alternar)
  alternarAgora.current = alternar
  const ultimoSeq = useRef(alvoDoMapa?.seq ?? -1)
  useEffect(() => {
    if (alvoDoMapa === null || alvoDoMapa === undefined || alvoDoMapa.seq === ultimoSeq.current) return
    ultimoSeq.current = alvoDoMapa.seq
    setFoco(alvoDoMapa.tokenId)
    alternarAgora.current(alvoDoMapa.tokenId)
  }, [alvoDoMapa])

  // Achado 6: aberta pelo teclado, o foco entra na mira (o alvo marcado, ou o primeiro que dá para marcar).
  useEffect(() => {
    if (!focoAoAbrir) return
    const marcada = marcados[0] === undefined ? undefined : caixas.current.get(marcados[0])
    const primeira = marcada ?? visiveis.map((alvo) => caixas.current.get(alvo.tokenId)).find((caixa) => caixa !== undefined && !caixa.disabled)
    primeira?.focus({ preventScroll: true })
    // Só ao abrir: marcar e desmarcar depois não puxa o foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const semDano = danoDaOpcao.semDano
  const base = semDano ? null : lerInteiro(baseTexto, DANO_MAX)
  const comSurpresa = surpresa && !contra
  const semReacao = comSurpresa || golpe.overload
  // L4 (ACU 5, nº 9b): o golpe certo nos inimigos não é Buff ("Quem recebe · você e aliados" mentia no Soco Magnético).
  const buff = golpe.reacao === 'nunca' && golpe.contraInimigos !== true && golpe.golpeCerto !== true
  const comPerfurante = !semDano && perfurante
  /** A porcentagem digitada (1 a 100); `null` = torta. Só conta com o Perfurante ligado. */
  const perfuracao = lerPerfuracao(perfuracaoTexto)

  /** A BASE do alvo (a store aplica concentração e Surpresa): a editada, ou a do golpe. */
  const baseDe = (tokenId: string): number | null => {
    if (semDano) return null
    const editado = editados[tokenId]
    return editado === undefined ? base : lerInteiro(editado, DANO_MAX)
  }

  /** Construtor C3: virar a área remarca quem está nela (o que quem usa mudou à mão sai junto: é outra mira). */
  const virarArea = (lado: LadoDaMira) => {
    setErro(null)
    setDirecao(lado)
    // Fase E do alcance: a forma que olha sem área montada (o alcance do cartão de texto) só vira; não marca ninguém.
    const daArea = marcasDaAreaVirada(golpe, alvos, lado)
    if (daArea !== null) setMarcados(daArea)
  }

  /** MIRA TRAVADA (04/12/2026): a seta ou o clique no mapa viram a área e a travam (o mouse não a vira mais). */
  const escolherLado = (lado: LadoDaMira) => {
    setTravada(true)
    virarArea(lado)
  }

  // Conserto de 25/11/2026 ("me movo mas ... os inimigos não ficam marcados"): as marcas da área montada são da casa
  // de onde quem usa mirou. Andou com a mira aberta, a área remarca quem está nela da casa nova, como virar faz
  // (a mesma regra; o que quem usa mudou à mão sai junto: é outra mira). As casas acesas já seguem a ficha.
  const pegadaDeQuemAge = gradeDeQuemAge?.deQuemAge
  const casaDeQuemAge = pegadaDeQuemAge === undefined ? null : `${pegadaDeQuemAge.col},${pegadaDeQuemAge.row},${pegadaDeQuemAge.tamanho}`
  const casaDasMarcas = useRef(casaDeQuemAge)
  const remarcarDaCasaNova = useRef<() => void>(() => undefined)
  remarcarDaCasaNova.current = () => {
    const daArea = marcasDaAreaVirada(golpe, alvos, direcao)
    if (daArea !== null) setMarcados(daArea)
  }
  useEffect(() => {
    if (casaDeQuemAge === casaDasMarcas.current) return
    casaDasMarcas.current = casaDeQuemAge
    if (casaDeQuemAge !== null) remarcarDaCasaNova.current()
  }, [casaDeQuemAge])

  /** Fase 6: escolher o centro da área longe marca quem está em volta dele (o que quem usa mudou à mão sai junto: é outra mira). */
  const escolherCentro = (centro: { ponto: Casa } | { tokenId: string }) => {
    const area = golpe.area
    if (area === undefined) return
    setErro(null)
    const pegada = 'ponto' in centro ? pegadaDaCasa(centro.ponto) : (alvos.find((alvo) => alvo.tokenId === centro.tokenId)?.naGrade?.ficha ?? null)
    if ('ponto' in centro) setPonto(centro.ponto)
    else setCentroId(centro.tokenId)
    setMarcados(pegada === null ? [] : alvosEmVoltaDoCentro(area, alvos, pegada).slice(0, ALVOS_MAX))
  }

  const lancar = (evento?: FormEvent, confirmouForaDoAlcance = false) => {
    evento?.preventDefault()
    setPedindoForaDoAlcance(false)
    const faltaDosRequisitos = faltaResponder(perguntasDosRequisitos, respostasDosRequisitos)
    if (faltaDosRequisitos !== null) {
      setErro(faltaDosRequisitos)
      return
    }
    // Fase 6: a área longe pede o centro antes (a mesma frase do host).
    if (golpe.area?.centro === 'ponto' && ponto === null) {
      setErro('Escolha a casa do centro da área')
      return
    }
    if (golpe.area?.centro === 'alvo' && centroId === null) {
      setErro('Escolha a ficha do centro da área')
      return
    }
    if (marcados.length === 0 && golpe.semAlvo !== true) {
      setErro('Escolha ao menos um alvo (clique na ficha no mapa ou marque na lista).')
      return
    }
    // F2 (fatia F, Lua Incandescente): a mesma regra do host, dita antes de mandar.
    if (golpe.divide !== undefined && marcados.length > golpe.divide) {
      setErro(`${golpe.nome} acerta no máximo ${golpe.divide} alvos (o dano é dividido).`)
      return
    }
    // Construtor C3: a mesma regra do host (`motivoDoTetoDeDano`), dita antes de mandar.
    if (golpe.tetoDeAlvos !== undefined && marcados.length > golpe.tetoDeAlvos) {
      setErro(golpe.tetoDeAlvos === 1 ? `${golpe.nome} acerta um alvo só.` : `${golpe.nome} acerta no máximo ${golpe.tetoDeAlvos} alvos.`)
      return
    }
    const pedidoDeAlvos: PedidoDeAlvo[] = []
    for (const tokenId of marcados) {
      const dano = baseDe(tokenId)
      // F2 (fatia D, Explosão): o dano pela vida do alvo é do host (o jogador não vê a vida); vai 0 só para o golpe ter dano.
      if (!semDano && dano === null && danoDaOpcao.pelaVida !== true) {
        setErro('Digite o dano: a ficha não dá um número para este golpe.')
        return
      }
      pedidoDeAlvos.push({ tokenId, dano: dano ?? (semDano ? null : 0) })
    }
    let custo: number | null = null
    if (golpe.custo.tipo === 'pergunta') {
      custo = lerInteiro(custoTexto, CUSTO_MAX)
      if (custo === null) {
        setErro(`Confirme o custo: ${golpe.custo.texto}`)
        return
      }
    }
    if (golpe.acao === null && acao === '') {
      setErro('A ficha não diz a ação: escolha Simples, Completa, Bônus ou Livre.')
      return
    }
    if (comPerfurante && perfuracao === null) {
      setErro('Quanto perfura vai de 1 a 100%. Com 100, tudo vai direto no HP.')
      return
    }
    let selo: SeloPedido | null = null
    if (sugerido !== null && comSelo) {
      const nome = seloNome.trim()
      if (!ehNomeDeSelo(nome)) {
        setErro(`Dê um nome ao selo (até ${NOME_DO_SELO_MAX} letras), ou desmarque o selo.`)
        return
      }
      const turnos = seloTurnos.trim() === '' ? null : lerInteiro(seloTurnos, TURNOS_DO_SELO_MAX)
      if (seloTurnos.trim() !== '' && (turnos === null || turnos < 1)) {
        setErro(`Os turnos do selo vão de 1 a ${TURNOS_DO_SELO_MAX} (vazio = até tirar).`)
        return
      }
      selo = { nome, turnos }
      if (alvosDeMod !== undefined) {
        const lidos = modsDasLinhas(linhasDoSelo, alvosDeMod)
        if ('erro' in lidos) {
          setErro(lidos.erro)
          return
        }
        if (lidos.mods.length > 0) selo.mods = lidos.mods
      }
    }
    // Fase C do alcance: a área pela grade manda o lado escolhido (o host vira a mesma área); as outras formas não olham.
    // Fase E: a forma que olha sem área montada também manda o lado (o host confere as casas do lado que o chão mostrou).
    const ladoEscolhido = mandaOLado(golpe, alvos) ? direcao : null
    const pontoDoPedido = golpe.area?.centro === 'ponto' ? ponto : null
    const centroDoPedido = golpe.area?.centro === 'alvo' ? centroId : null
    // Conserto de 27/11/2026: sem o chão (o site do Lobby), a forma vira para o lado em que os marcados cabem, e o chip mostra.
    const ladoSemChao = ladoEscolhido === null ? null : ladoQueCabeSemChao(golpe, alvos, { marcados, direcao: ladoEscolhido, ponto: pontoDoPedido, centroId: centroDoPedido })
    if (ladoSemChao !== null && ladoSemChao !== direcao) setDirecao(ladoSemChao)
    const direcaoDoPedido = ladoSemChao ?? ladoEscolhido
    // Fase E do alcance: a conta com as condições de quem usa, como o host.
    const quemSai = confirmouForaDoAlcance ? null : quemSaiAoMandar(golpe, alvos, { marcados, direcao: direcaoDoPedido, ponto: pontoDoPedido, centroId: centroDoPedido }, oportunidade)
    if (quemSai !== null) {
      setErro(null)
      setForaQuem(quemSai)
      setPedindoForaDoAlcance(true)
      return
    }
    const saiu = onLancar({
      alvos: pedidoDeAlvos,
      surpresa: comSurpresa,
      perfurante: comPerfurante,
      perfuracao: comPerfurante && perfuracao !== null && perfuracao < PERFURACAO_MAX ? perfuracao : null,
      custo,
      acao: golpe.acao === null && acao !== '' ? acao : null,
      selo,
      ...(balaEscolhida === null ? {} : { balaId: balaEscolhida.id }),
      ...(opcao === null ? {} : { variante: opcao.chave }),
      ...respostasDoPedido(golpe.perguntas === undefined ? undefined : respostas, respostasDeAgora(perguntasDosRequisitos, respostasDosRequisitos)),
      ...(armaEscolhida === null ? {} : { armaId: armaEscolhida.id }),
      ...(golpe.area?.centro === 'ponto' && ponto !== null ? { ponto } : {}),
      ...(golpe.area?.centro === 'alvo' && centroId !== null ? { centroId } : {}),
      ...(direcaoDoPedido === null ? {} : { direcao: direcaoDoPedido }),
      ...(confirmouForaDoAlcance ? { foraDoAlcance: true as const } : {}),
      ...(doSalto === null ? {} : { saltos: doSalto.escolhidos }),
    })
    // A recusa do host pelo alcance (parede ou condição que a mira não viu) abre a mesma confirmação.
    if (saiu === MOTIVO_FORA_DO_ALCANCE && !confirmouForaDoAlcance) {
      setForaQuem(null)
      setPedindoForaDoAlcance(true)
      return
    }
    if (saiu !== true) setErro(typeof saiu === 'string' ? saiu : 'O golpe não saiu: sem conexão com o mestre, ou a vez já passou. Tente de novo.')
    else tocarSomDoCombate('confirmar')
  }

  const teclar = (evento: KeyboardEvent<HTMLFormElement>) => {
    if (evento.key === 'Escape') {
      evento.preventDefault()
      evento.stopPropagation()
      // Fase E: com o "Fora do alcance, usar mesmo assim?" aberto, o Esc só fecha a pergunta (a mira continua).
      if (pedindoForaDoAlcance) setPedindoForaDoAlcance(false)
      else onVoltar()
      return
    }
    // Setas trocam o alvo em foco na lista (Espaço marca).
    const alvo = evento.target instanceof HTMLInputElement && evento.target.type === 'checkbox' ? evento.target.dataset.alvo : undefined
    if (alvo === undefined || (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp')) return
    evento.preventDefault()
    const i = visiveis.findIndex((candidato) => candidato.tokenId === alvo)
    const proximo = visiveis[(i + (evento.key === 'ArrowDown' ? 1 : -1) + visiveis.length) % visiveis.length]
    if (proximo !== undefined) {
      caixas.current.get(proximo.tokenId)?.focus()
      tocarSomDoCombate('mover')
    }
  }

  /**
   * Tipos de habilidade F4: trocar a opção refaz o Dano base (o do texto dela,
   * ou o da técnica) e o selo sugerido (o dela, ou o da técnica), marcado de
   * novo; os danos editados por alvo voltam à conta. A opção com dano próprio
   * tira a bala (a conta da bala é a da fórmula da técnica).
   */
  const escolherOpcao = (chave: string) => {
    const escolhida = opcoes?.find((candidata) => candidata.chave === chave)
    if (escolhida === undefined || chave === opcaoChave) return
    const dano = escolhida.dano ?? golpe.dano
    const selo = escolhida.selo ?? golpe.selo ?? null
    setErro(null)
    setOpcaoChave(chave)
    if (escolhida.dano !== null) setBalaId(null)
    setBaseTexto(dano.valor === null ? '' : String(dano.valor))
    setEditados({})
    setComSelo(selo !== null)
    setSeloNome(selo?.nome ?? '')
    setSeloTurnos(selo === null || selo.turnos === null ? '' : String(selo.turnos))
    setLinhasDoSelo(linhasDosMods(selo?.mods))
  }

  /**
   * F2 (fatia B): responder a pergunta refaz o Dano base (o da resposta, ou o
   * da técnica) e, na técnica com selo por resposta, o selo (marcado de novo);
   * os danos editados por alvo voltam à conta.
   */
  const responder = (chave: string, valor: string | number) => {
    if (respostas[chave] === valor) return
    const novas = { ...respostas, [chave]: valor }
    const depois = mudancaNaMira(golpe, novas)
    const dano = opcao?.dano ?? depois.dano ?? golpe.dano
    setErro(null)
    setRespostas(novas)
    setBalaId(null)
    setBaseTexto(dano.valor === null ? '' : String(dano.valor))
    setEditados({})
    if (depois.selo !== undefined) {
      setComSelo(depois.selo !== null)
      setSeloNome(depois.selo?.nome ?? '')
      setSeloTurnos(depois.selo === null || depois.selo.turnos === null ? '' : String(depois.selo.turnos))
      setLinhasDoSelo(linhasDosMods(depois.selo?.mods))
    }
  }

  /** F2 (fatia F, Siegfried): trocar a arma refaz a conta: o Dano base vira o da técnica com ela, e os editados voltam à conta. */
  const escolherArma = (_chave: string, valor: string | number) => {
    const escolhida = golpe.armas?.find((arma) => arma.id === valor)
    if (escolhida === undefined || escolhida.id === armaId) return
    setErro(null)
    setArmaId(escolhida.id)
    setBaseTexto(escolhida.dano.valor === null ? '' : String(escolhida.dano.valor))
    setEditados({})
  }

  /** Trocar a bala refaz a conta: o Dano base vira o da bala, e os danos editados por alvo voltam à conta. */
  const escolherBala = (id: string | null) => {
    const dano = id === null ? danoDaOpcao : (balas.find((bala) => bala.id === id)?.dano ?? danoDaOpcao)
    setErro(null)
    setBalaId(id)
    // Pedido de 26/11: a bala perfurante liga o Perfurante (a mesma regra do golpe perfurante); a comum volta ao do golpe.
    setPerfurante(golpe.perfurante || (id !== null && balas.find((bala) => bala.id === id)?.perfurante === true))
    setBaseTexto(dano.valor === null ? '' : String(dano.valor))
    setEditados({})
  }

  const marcadosSet = useMemo(() => new Set(marcados), [marcados])
  const areaNaGrade = areaDaGrade(golpe, alvos)
  // Fase 6: a ficha de quem age na grade (a origem do alcance e da grade do ponto); `null` = sem mapa.
  const deQuemAge = alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade?.deQuemAge ?? null
  // Fase E do alcance: a cor das casas e se a casa de quem usa também acende (a ajuda que o pega).
  const cor = corDoGolpe(golpe, danoDaOpcao.semDano)
  const acendeQuemUsa = golpeDeAjuda(golpe)
  const quemUsaId = alvos.find((alvo) => alvo.lado === 'eu')?.tokenId ?? null

  // Kit magnético (E3): por alvo marcado, onde o Mover o deixa, pelo mapa que a tela tem (o mesmo caminho da mesa; quem decide é o host).
  const previasDoMover = useMemo(() => {
    const mover = golpe.moverNaMira?.(respostas)
    if (mover === undefined) return []
    const fichas: FichaNaPrevia[] = alvos.flatMap((alvo) => (alvo.naGrade === undefined ? [] : [{ tokenId: alvo.tokenId, nome: alvo.nome, ficha: alvo.naGrade.ficha }]))
    const nomeDeQuemUsa = alvos.find((alvo) => alvo.lado === 'eu')?.nome ?? 'Quem usa'
    const quemUsa = gradeDeQuemAge === null ? null : { tokenId: quemUsaId ?? '', nome: nomeDeQuemUsa, ficha: gradeDeQuemAge.deQuemAge }
    const outros = marcados.filter((tokenId) => tokenId !== quemUsaId)
    // O mover a si vai até o primeiro alvo, como no host.
    const movidos = mover.quem === 'quemUsa' ? outros.slice(0, 1) : outros
    return movidos.flatMap((tokenId) => {
      const alvo = alvos.find((candidato) => candidato.tokenId === tokenId)
      return alvo === undefined ? [] : [{ tokenId, texto: previaDoMover(mover, quemUsa, { tokenId, nome: alvo.nome, ficha: alvo.naGrade?.ficha }, gradeDeQuemAge?.mapa, fichas) }]
    })
  }, [golpe, respostas, alvos, marcados, quemUsaId, gradeDeQuemAge])

  // Fase E do alcance: o mouse no mapa vira a forma (o lado em que o ponteiro está em relação a quem usa).
  const ladoDoMouse = useMiraNoMapa((estado) => estado.lado)
  // Até quantas casas vai o alvo (ou o centro da área longe) agora, com as condições; ausente = a forma sai de quem usa.
  const formaAgora = alcanceAgora?.forma
  const ateAgora = formaAgora !== undefined && (formaAgora.tipo === 'alvo' || formaAgora.tipo === 'ponto' || formaAgora.tipo === 'ficha') ? formaAgora.ate : golpe.alcance
  const virarAgora = useRef(virarArea)
  virarAgora.current = virarArea
  const direcaoAgora = useRef(direcao)
  direcaoAgora.current = direcao
  const travadaAgora = useRef(travada)
  travadaAgora.current = travada
  useEffect(() => {
    if (ladoDoMouse !== null && olhaParaUmLado && !travadaAgora.current && ladoDoMouse !== direcaoAgora.current) virarAgora.current(ladoDoMouse)
  }, [ladoDoMouse, olhaParaUmLado])

  // Fase E do alcance: a mira no chão (a camada `pixi/alcanceDoGolpe.ts` lê da store; ninguém guarda cópia).
  const publicada = useRef<MiraNoMapa | null>(null)
  useEffect(() => {
    const mapaDaConta = gradeDeQuemAge?.mapa
    const forma = alcanceAgora?.forma
    const { mostrar, local } = useMiraNoMapa.getState()
    if (gradeDeQuemAge === null || mapaDaConta === undefined || forma === undefined || quemUsaId === null) {
      if (publicada.current !== null && local === publicada.current) mostrar(null)
      publicada.current = null
      return
    }
    const fichaDe = (tokenId: string) => alvos.find((alvo) => alvo.tokenId === tokenId)?.naGrade?.ficha ?? null
    const centro = golpe.area?.centro === 'ponto' && ponto !== null ? pegadaDaCasa(ponto) : golpe.area?.centro === 'alvo' && centroId !== null ? fichaDe(centroId) : null
    const mira: MiraNoMapa = {
      tokenId: quemUsaId,
      forma,
      cor,
      quemUsa: gradeDeQuemAge.deQuemAge,
      direcao: usaDirecao(forma) ? direcao : null,
      acendeQuemUsa,
      mapa: mapaDaConta,
      centro,
      alvos: marcados.flatMap((tokenId) => {
        const ficha = tokenId === quemUsaId ? null : fichaDe(tokenId)
        return ficha === null ? [] : [ficha]
      }),
      fichas: alvos.flatMap((alvo) => (alvo.naGrade === undefined ? [] : [alvo.naGrade.ficha])),
    }
    // Fase D: o que vai à mesa (o host resolve a forma pelo cartão dele; os outros veem só as casas).
    const acao = acaoDaMiraDoGolpe(golpe)
    if (acao !== null) {
      mira.fio = {
        acao,
        ...(golpe.area?.centro === 'ponto' && ponto !== null ? { ponto } : {}),
        ...(golpe.area?.centro === 'alvo' && centroId !== null ? { centroId } : {}),
      }
    }
    publicada.current = mira
    mostrar(mira)
  }, [alcanceAgora, gradeDeQuemAge, quemUsaId, cor, direcao, acendeQuemUsa, ponto, centroId, marcados, alvos, golpe])
  // Ao fechar a mira, o chão apaga (só a mira que esta tela pôs: outra que abriu depois fica).
  useEffect(
    () => () => {
      const { local, mostrar } = useMiraNoMapa.getState()
      if (publicada.current !== null && local === publicada.current) mostrar(null)
    },
    [],
  )
  // MIRA TRAVADA (04/12/2026): o clique no mapa (fora das fichas) vira a área para o lado do clique e trava; só a mira que esta tela pôs.
  const escolherAgora = useRef(escolherLado)
  escolherAgora.current = escolherLado
  useEffect(() => {
    if (!olhaParaUmLado) return undefined
    return ouvirCliqueNoMapa((lado) => {
      if (publicada.current !== null && useMiraNoMapa.getState().local === publicada.current) escolherAgora.current(lado)
    })
  }, [olhaParaUmLado])

  const verbo = rotuloDoLancar ?? 'Lançar'
  const textoDoLancar = marcados.length > 1 ? `${verbo} em ${marcados.length} alvos` : verbo
  // D8: com a área ou sem alvo, todos à vista (a área marca pela grade). O marcado nunca some da lista.
  const filtra = !mostrarTodos && golpe.area === undefined && golpe.semAlvo !== true
  // O alvo que está pedindo a confirmação ("está do outro lado. Marcar mesmo assim") tem de estar à vista:
  // escondido atrás do "Mostrar todos", o clique na ficha do mapa parecia não fazer nada.
  const visiveis = filtra ? lista.filter((alvo) => marcadosSet.has(alvo.tokenId) || alvo.tokenId === pedindo || alvoServeAoAbrir(golpe, alvo)) : lista
  const escondidos = lista.length - visiveis.length
  // O Dano base que não fecha (fórmula, campo vazio) abre os ajustes: é ali que se digita.
  // L8h: o item na mira do jogador não se ajusta (o host lê o dano das peças).
  const ajustesAbertos = !semDano && golpe.semAjuste !== true && (ajustando || base === null)

  return (
    <>
      <form ref={forma} className="bt-mira bt-papel" style={estiloDoRasgo} onSubmit={lancar} onKeyDown={teclar} aria-labelledby={`${idBase}-nome`} noValidate>
        {/* D8: a cabeça é uma tira em tinta (a linguagem do menu); o corpo rola por dentro; o pé fica sempre à vista. */}
        <div className="bt-mira__cabeca">
          <p className="bt-mira__rot">{contra ? 'Contra-ataque · mira' : 'Mira'}</p>
          <h3 className="bt-mira__nome" id={`${idBase}-nome`}>
            {golpe.nome}
          </h3>
        </div>
        <div className="bt-mira__corpo">
        {/* Fase E do alcance: o que acende no chão, na cor das casas, e o aviso das condições ("Alcance 6 → 4 (Ofuscado)"). */}
        {formaAgora !== undefined ? (
          <p className="bt-mira__alcance" data-cor={cor}>
            <span className="bt-mira__casinha" aria-hidden="true" />
            <span className="bt-mira__alcance-texto">
              {descreverAlcance(formaAgora, acendeQuemUsa)}
              {olhaParaUmLado && <span className="bt-mira__alcance-lado">{travada ? ` · travado ${NOME_DO_LADO[direcao]} · clique numa seta ou no mapa para virar` : ` · virado ${NOME_DO_LADO[direcao]} (mouse ou setas)`}</span>}
            </span>
            {alcanceAgora?.aviso !== null && alcanceAgora?.aviso !== undefined && <span className="bt-mira__alcance-aviso">{alcanceAgora.aviso}</span>}
          </p>
        ) : (
          deQuemAge !== null && <p className="bt-mira__nota">Sem alcance definido: nada acende no mapa.</p>
        )}
        {(golpe.categoria !== undefined || golpe.capacidade !== undefined) && (
          <p className="bt-mira__arma">
            {golpe.categoria !== undefined && <span className="bt-etq bt-etq--categoria">{golpe.categoria}</span>}
            {golpe.capacidade !== undefined && <span className="bt-etq" title={`Capacidade: ${golpe.capacidade}`}>Cap. {golpe.capacidade}</span>}
          </p>
        )}
        {opcoes !== undefined && <ChipsDaOpcao idBase={idBase} opcoes={opcoes} escolhida={opcao} onEscolher={escolherOpcao} />}
        {golpe.armas !== undefined && armaId !== null && (
          <PerguntaDaMira
            idBase={idBase}
            pergunta={{ chave: 'arma', texto: 'Qual arma?', para: 'quemUsa', tipo: 'opcoes', opcoes: golpe.armas.map((arma) => ({ valor: arma.id, rotulo: `${arma.nome} (${arma.dano.valor ?? '?'})` })) }}
            resposta={armaId}
            onResponder={escolherArma}
          />
        )}
        {golpe.perguntas?.map((pergunta) => <PerguntaDaMira key={pergunta.chave} idBase={idBase} pergunta={pergunta} resposta={respostas[pergunta.chave]} onResponder={responder} />)}
        <PerguntasDosRequisitos
          idBase={idBase}
          nome={golpe.nome}
          perguntas={perguntasDosRequisitos}
          respostas={respostasDosRequisitos}
          onResponder={(chave, valor) => {
            setErro(null)
            setRespostasDosRequisitos((antes) => ({ ...antes, [chave]: valor }))
          }}
        />
        {golpe.lembrete !== undefined && <p className="bt-mira__nota">{golpe.lembrete}</p>}
        {olhaParaUmLado && (
          <fieldset className="bt-escolha">
            <legend>Para onde a área aponta · ou aponte com o mouse no mapa</legend>
            <div className="bt-escolha__chips">
              {/* A linha reta com "Inclui diagonal" (29/11/2026): os 8 lados; as outras formas, os 4. */}
              {(alcanceAgora !== null && olhaNaDiagonal(alcanceAgora.forma) ? LADOS_COM_DIAGONAL : LADOS_DA_AREA).map((lado) => (
                <label key={lado.direcao} className="bt-escolha__chip bt-mira__lado" title={lado.rotulo}>
                  <input type="radio" className="bt-sr" name={`${idBase}-area`} checked={direcao === lado.direcao} onChange={() => escolherLado(lado.direcao)} onClick={() => setTravada(true)} />
                  <span aria-hidden="true">{lado.seta}</span>
                  <span className="bt-sr">{lado.rotulo}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {areaNaGrade !== null && golpe.area?.centro === undefined && <p className="bt-mira__nota">{textoDaAreaNaMira(alvosNaAreaPelaGrade(areaNaGrade, alvos, direcao, formaComCondicoes, ajuda).length, areaComFrente(areaNaGrade))}</p>}
        {golpe.area?.centro === 'ponto' && deQuemAge !== null && (
          <EscolhaDoPonto deQuemAge={deQuemAge} alvos={alvos} alcance={ateAgora} raio={golpe.area.forma.tipo === 'raio' ? golpe.area.forma.casas : 0} ponto={ponto} onEscolher={(casa) => escolherCentro({ ponto: casa })} />
        )}
        {golpe.area?.centro === 'alvo' && (
          <label className="bt-mira__centro">
            <span>Em volta de</span>
            <select value={centroId ?? ''} onChange={(evento) => evento.target.value !== '' && escolherCentro({ tokenId: evento.target.value })}>
              <option value="">Escolha a ficha do centro</option>
              {alvos
                .filter((alvo) => alvo.naGrade !== undefined && !alvo.caiu && (ateAgora === undefined || (distanciaNaMira(alvo) ?? 0) <= ateAgora))
                .map((alvo) => (
                  <option key={alvo.tokenId} value={alvo.tokenId}>
                    {alvo.nome}
                  </option>
                ))}
            </select>
          </label>
        )}
        {golpe.area?.centro !== undefined && deQuemAge === null && <p className="bt-mira__nota">Sem o mapa, a mira não sabe onde cada um está: o centro da área não dá para escolher aqui.</p>}
        {golpe.reviver === true && !alvos.some((alvo) => caidoQueOReviverServe(golpe, alvo)) && (
          <p className="bt-mira__nota">{golpe.contraInimigos === true ? 'Nenhum inimigo caiu' : 'Ninguém do seu lado caiu'}: reviver só vale em quem está com 0 de vida.</p>
        )}
        {golpe.divide !== undefined && <p className="bt-mira__nota">{textoDoDanoDividido(base, marcados.length, golpe.divide)}</p>}
        {balas.length > 0 && (
          <fieldset className="bt-mira__balas">
            <legend>{golpe.tipo === 'habilidade' ? 'Bala · entra no "Dano da Bala" da técnica' : 'Bala · a conta do dano muda com ela'}</legend>
            {golpe.exigeMunicao !== true && (
              <OpcaoDeBala
                nome={`${idBase}-bala`}
                marcada={balaId === null}
                titulo="Sem bala especial"
                danoTexto={golpe.tipo === 'habilidade' ? 'bala 0' : 'o da arma'}
                total={golpe.dano}
                detalhe={golpe.tipo === 'habilidade' ? 'O "Dano da Bala" da fórmula vale 0.' : 'Atira com o dano da própria arma.'}
                onEscolher={() => escolherBala(null)}
              />
            )}
            {balas.map((bala) => (
              <OpcaoDeBala
                key={bala.id}
                nome={`${idBase}-bala`}
                marcada={balaId === bala.id}
                titulo={bala.municao === 0 ? `Sem ${bala.nome}` : bala.nome}
                danoTexto={bala.danoTexto === '' ? (golpe.tipo === 'habilidade' ? 'bala 0' : 'o da arma') : bala.danoTexto}
                total={bala.dano}
                detalhe={bala.efeito}
                aoAcertar={bala.aoAcertar}
                quantidade={quantidadeDaBala(bala)}
                semMunicao={bala.municao === 0}
                onEscolher={() => escolherBala(bala.id)}
              />
            ))}
          </fieldset>
        )}
        {ajustesAbertos && (
          <div className="bt-linha-campo">
            <label className="bt-linha-campo">
              <span>Dano base</span>
              <input
                ref={campoDaBase}
                className="bt-num"
                inputMode="numeric"
                value={baseTexto}
                aria-invalid={base === null ? true : undefined}
                onChange={(evento) => {
                  setErro(null)
                  setBaseTexto(evento.target.value)
                }}
              />
            </label>
            <BotaoDaCalculadora aberta={calculando} controla={`${idBase}-calc`} botao={botaoDaCalculadora} onAlternar={() => setCalculando((antes) => !antes)} />
            <small className="bt-mira__nota" title={danoAtual.conta}>
              <ContaComBonus conta={danoAtual.conta} bonus={golpe.bonus} />
            </small>
          </div>
        )}
        {ajustesAbertos && calculando && (
          <CalculadoraDeDano
            id={`${idBase}-calc`}
            inicial={baseTexto}
            onUsar={(dano) => {
              setErro(null)
              setBaseTexto(String(dano))
              setCalculando(false)
              campoDaBase.current?.focus()
            }}
            onFechar={() => {
              setCalculando(false)
              botaoDaCalculadora.current?.focus()
            }}
          />
        )}
        {golpe.cura === true && semFeridoDoLado(alvos) && <p className="bt-mira__nota">{NOTA_SEM_FERIDO_DO_LADO}</p>}
        <fieldset className="bt-mira__alvos">
          <legend>
            {alvos.length === 0
              ? 'Nenhuma ficha à vista para mirar'
              : confirmaOutroLado && ajuda
                ? 'Quem recebe · o lado de quem usa vem primeiro; Espaço marca, ou clique na ficha no mapa'
                : buff
                  ? 'Quem recebe · você e aliados; Espaço marca, ou clique na ficha no mapa'
                  : 'Alvos · Espaço marca, setas trocam, clique na ficha no mapa'}
          </legend>
          {/* Fase 6: o reviver já diz "ninguém do seu lado caiu" no alto; o "de pé" aqui o contradiria. */}
          {visiveis.length === 0 && lista.length > 0 && golpe.reviver !== true && !(golpe.cura === true && semFeridoDoLado(alvos)) && (
            <p className="bt-mira__nota">{ajuda ? (golpe.cura === true ? 'Ninguém do seu lado está ferido: a mira abre sem alvo.' : 'Ninguém do seu lado de pé: a mira abre sem alvo.') : 'Nenhum inimigo de pé: a mira abre sem alvo.'}</p>
          )}
          {visiveis.map((alvo) => {
            const marcado = marcadosSet.has(alvo.tokenId)
            const baseDoAlvo = marcado ? baseDe(alvo.tokenId) : null
            // L4 (SOS 3): o x2 do "só se" só no alvo que cumpre agora, e o "+N" na conta.
            const editado = editados[alvo.tokenId] !== undefined
            // L4 (ACU 1, nº 9b): o +N por Carga gasta pela resposta de "Quanto gastar…?" (o dano editado à mão fica como está).
            const extras = extrasNoAlvo(golpe, alvo.tokenId, soSeNoAlvo, editado ? undefined : respostasDosRequisitos)
            const conta = baseDoAlvo === null ? null : contaDoGolpe(baseDoAlvo, carga, comSurpresa && golpe.semSurpresa !== true, extras)
            // A conta com "+N nome" (o Peso, a Carga gasta) é longa: desce para a linha de baixo e o nome do alvo fica inteiro.
            const contaLonga = extras.some((extra) => extra.soma !== undefined && extra.soma > 0)
            // L4 (ACU 2, nº 9b): a Resiste do alvo no teste do golpe ("Âncora Magnética: vantagem"), como o host a aplica.
            const resistenciaAqui = resistenciaNoAlvoDaMira(golpe, alvo)
            // "Ficou da 9b-EMQ" (d): o dano que o host zera neste lado; "9b-FOR" (a): a cura pela vida deste alvo.
            const danoFora = danoForaDoLado(golpe, alvo)
            const curaAqui = golpe.curaNaMira === undefined ? null : curaNoAlvoDaMira(golpe.curaNaMira, alvo, carga)
            // Perfurante parcial: quanto do que chega vai direto no HP ("· 123 direto no HP").
            const direto = conta === null || !comPerfurante || perfuracao === null || perfuracao >= PERFURACAO_MAX ? '' : ` · ${formatarNumero(divisaoDoDano(conta.valor, perfuracao).direto)} direto no HP`
            return (
              <div key={alvo.tokenId} className="bt-alvo" data-apagado={alvo.motivo ? 'sim' : undefined}>
                <input
                  ref={(elemento) => {
                    if (elemento === null) caixas.current.delete(alvo.tokenId)
                    else caixas.current.set(alvo.tokenId, elemento)
                  }}
                  id={`${idBase}-${alvo.tokenId}`}
                  type="checkbox"
                  data-alvo={alvo.tokenId}
                  checked={marcado}
                  disabled={Boolean(alvo.motivo)}
                  onChange={() => alternar(alvo.tokenId)}
                  onFocus={() => setFoco(alvo.tokenId)}
                />
                <label className="bt-alvo__nome" htmlFor={`${idBase}-${alvo.tokenId}`}>
                  <MiniaturaDoAlvo imagem={alvo.imagem} nome={alvo.nome} cor={alvo.cor} caiu={alvo.caiu} />
                  {/* D8: o cartaz do alvo: o nome, o lado e a vida (quando quem olha vê). */}
                  <span className="bt-alvo__texto">
                    <span className="bt-alvo__quem">{alvo.nome}</span>
                    <span className="bt-alvo__tags">
                      <small className="bt-alvo__lado" data-lado={alvo.lado}>
                        {textoDoLado(alvo, confirmaOutroLado)}
                      </small>
                      {alvo.caiu && <small className="bt-alvo__caiu">caído</small>}
                      {alvo.motivo && <small>{alvo.motivo}</small>}
                      {/* T3: a cura recusada diz o motivo na linha de quem não pega (antes, só o rodapé dizia "ninguém marcado está ferido"). */}
                      {golpe.cura === true && marcado && !alvo.motivo && alvo.vida !== undefined && alvo.vida.maximo > 0 && alvo.vida.atual >= alvo.vida.maximo && (
                        <small className="bt-alvo__caiu">vida cheia</small>
                      )}
                      {alvo.vida !== undefined && (
                        <small className="bt-alvo__vida-texto">
                          vida {formatarNumero(alvo.vida.atual)}/{formatarNumero(alvo.vida.maximo)}
                        </small>
                      )}
                    </span>
                    {alvo.vida !== undefined && alvo.vida.maximo > 0 && (
                      <span className="bt-alvo__vida" aria-hidden="true">
                        <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, alvo.vida.atual / alvo.vida.maximo)).toFixed(3)})` }} />
                      </span>
                    )}
                  </span>
                </label>
                {marcado && !semDano && ajustesAbertos ? (
                  <span className="bt-alvo__dano">
                    <input
                      className="bt-num"
                      inputMode="numeric"
                      aria-label={`Dano base em ${alvo.nome}`}
                      value={editados[alvo.tokenId] ?? baseTexto}
                      aria-invalid={baseDoAlvo === null ? true : undefined}
                      onChange={(evento) => {
                        setErro(null)
                        const texto = evento.target.value
                        setEditados((antes) => ({ ...antes, [alvo.tokenId]: texto }))
                      }}
                    />
                  </span>
                ) : (
                  <span />
                )}
                {pedindo === alvo.tokenId && !marcado && (
                  <span className="bt-alvo__conta bt-alvo__confirma" role="alert">
                    <em>{alvo.nome} está do outro lado.</em>{' '}
                    <button type="button" className="bt-botao bt-botao--p" onClick={() => alternar(alvo.tokenId)}>
                      Marcar mesmo assim
                    </button>
                  </span>
                )}
                {marcado && !semDano && (
                  <span className="bt-alvo__conta" data-longa={contaLonga ? '' : undefined}>
                    {editado ? (
                      <>
                        <em>editado</em>
                        {conta !== null && ` · chega ${conta.conta}${direto}`}{' '}
                        <button
                          type="button"
                          className="bt-botao bt-botao--fantasma bt-botao--p"
                          onClick={() =>
                            setEditados((antes) => {
                              const { [alvo.tokenId]: _fora, ...resto } = antes
                              return resto
                            })
                          }
                        >
                          Voltar à conta
                        </button>
                      </>
                    ) : danoFora !== null ? (
                      danoFora
                    ) : conta === null ? (
                      'Digite o dano base'
                    ) : (
                      `chega ${conta.conta}${direto}`
                    )}
                  </span>
                )}
                {marcado && resistenciaAqui !== null && (
                  <span className="bt-alvo__conta" data-resiste-no-alvo={alvo.tokenId}>
                    {resistenciaAqui}
                  </span>
                )}
                {marcado && curaAqui !== null && (
                  <span className="bt-alvo__conta" data-cura-no-alvo={alvo.tokenId}>
                    {curaAqui.tipo === 'cura' ? `cura ${formatarNumero(curaAqui.valor)}` : curaAqui.texto}
                  </span>
                )}
              </div>
            )
          })}
          {(escondidos > 0 || mostrarTodos) && (
            <button type="button" className="bt-botao bt-botao--p bt-mira__todos" aria-pressed={mostrarTodos} onClick={() => setMostrarTodos(!mostrarTodos)}>
              {mostrarTodos ? 'Só os que fazem sentido' : `Mostrar todos (+${escondidos})`}
            </button>
          )}
        </fieldset>
        {/* L8c: o salto com "quem usa escolhe": um grupo por salto, aberto no mais perto. */}
        {doSalto !== null && <SaltosDaMira idBase={idBase} saltos={doSalto.saltos} escolhidos={doSalto.escolhidos} onEscolher={(vez, tokenId) => setEscolhaDosSaltos({ chave: chaveDosAlvos, lista: escolhaDoSalto(doSalto.escolhidos, vez, tokenId) })} />}
        {previasDoMover.map((previa) => (
          <p key={previa.tokenId} className="bt-mira__nota">
            {previa.texto}
          </p>
        ))}
        {/* Kit magnético (E4): a zona que fica no chão depois do golpe. */}
        {golpe.zonaNaMira !== undefined && <p className="bt-mira__nota">Zona: {golpe.zonaNaMira}.</p>}
        {golpe.custo.tipo === 'pergunta' && (
          <label className="bt-linha-campo">
            <span>Custo ({golpe.custo.recurso.toUpperCase()})</span>
            <input className="bt-num" inputMode="numeric" value={custoTexto} onChange={(evento) => setCustoTexto(evento.target.value)} />
            <small className="bt-mira__nota">A ficha diz: {golpe.custo.texto}</small>
          </label>
        )}
        {/* D8: sem seletor nativo branco: a Ação vira chips, como a área e as opções. */}
        {golpe.acao === null && (
          <fieldset className="bt-escolha">
            <legend>Ação · a ficha não diz: escolha</legend>
            <div className="bt-escolha__chips">
              {ACOES_PERGUNTADAS.map((opcao) => (
                <label key={opcao} className="bt-escolha__chip">
                  <input type="radio" className="bt-sr" name={`${idBase}-acao`} checked={acao === opcao} onChange={() => setAcao(opcao)} />
                  {textoDaAcao(opcao)}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {ajustesAbertos && (
          <div className="bt-npc__chaves">
            {!contra && (
              <label className="bt-chave">
                <input type="checkbox" role="switch" checked={surpresa} onChange={(evento) => setSurpresa(evento.target.checked)} />
                <span className="bt-chave__trilho" aria-hidden="true" />
                Surpresa <small>×{formatarNumero(MULTIPLICADOR_DA_SURPRESA)}, sem reação</small>
              </label>
            )}
            <span className="bt-perfura">
              <label className="bt-chave">
                <input type="checkbox" role="switch" checked={perfurante} aria-describedby={`${idBase}-perfura`} onChange={(evento) => setPerfurante(evento.target.checked)} />
                <span className="bt-chave__trilho" aria-hidden="true" />
                Perfurante
              </label>
              {perfurante && (
                <label className="bt-perfura__quanto">
                  <span className="bt-sr">Quanto perfura, em %</span>
                  <input
                    className="bt-num"
                    inputMode="numeric"
                    maxLength={3}
                    value={perfuracaoTexto}
                    aria-invalid={perfuracao === null ? true : undefined}
                    aria-describedby={`${idBase}-perfura`}
                    onFocus={(evento) => evento.target.select()}
                    onChange={(evento) => {
                      setErro(null)
                      setPerfuracaoTexto(evento.target.value)
                    }}
                  />
                  <span aria-hidden="true">%</span>
                </label>
              )}
              <small id={`${idBase}-perfura`} className="bt-perfura__texto">
                {!perfurante ? textoDoPerfurante(PERFURACAO_MAX) : perfuracao === null ? 'de 1 a 100%: quanto vai direto no HP' : textoDoPerfurante(perfuracao)}
              </small>
            </span>
          </div>
        )}
        {sugerido !== null && (
          <div className="bt-mira__selo" data-marcado={comSelo ? 'sim' : 'nao'} data-natureza={sugerido.natureza}>
            <label className="bt-chave">
              <input
                type="checkbox"
                role="switch"
                checked={comSelo}
                onChange={(evento) => {
                  setErro(null)
                  setComSelo(evento.target.checked)
                }}
              />
              <span className="bt-chave__trilho" aria-hidden="true" />
              Selo: {seloNome.trim() || sugerido.nome} · {textoDosTurnos(seloTurnos.trim() === '' ? null : lerInteiro(seloTurnos, TURNOS_DO_SELO_MAX))}
              {resumoDoSelo !== '' && <span className="bt-mira__selo-mods">{resumoDoSelo}</span>}
              {/* L6d (h): o reviver no inimigo caído também não tem reação: o selo pega em quem foi marcado. */}
              <small>{buff || (golpe.reacao === 'nunca' && golpe.reviver === true) ? 'sugerido pela técnica; pega em quem você marcar' : 'sugerido pela técnica; pega só se o golpe acertar'}</small>
            </label>
            {comSelo && (
              <div className="bt-mira__selo-campos">
                <label className="bt-linha-campo">
                  <span>Nome</span>
                  <input
                    className="bt-num bt-num--texto"
                    maxLength={NOME_DO_SELO_MAX}
                    value={seloNome}
                    aria-invalid={ehNomeDeSelo(seloNome.trim()) ? undefined : true}
                    onChange={(evento) => {
                      setErro(null)
                      setSeloNome(evento.target.value)
                    }}
                  />
                </label>
                <label className="bt-linha-campo">
                  <span>Turnos</span>
                  <input
                    className="bt-num"
                    inputMode="numeric"
                    value={seloTurnos}
                    placeholder="até tirar"
                    onChange={(evento) => {
                      setErro(null)
                      setSeloTurnos(evento.target.value)
                    }}
                  />
                  <small className="bt-mira__nota">vazio = até o mestre tirar</small>
                </label>
                {alvosDeMod !== undefined && (
                  <LinhasDeMods
                    idBase={`${idBase}-selo`}
                    linhas={linhasDoSelo}
                    alvos={alvosDeMod}
                    dica="lidas do Efeito; confira e ajuste"
                    onMudar={(linhas) => {
                      setErro(null)
                      setLinhasDoSelo(linhas)
                    }}
                  />
                )}
              </div>
            )}
            {!comSelo && <span className="bt-sr">{`Selo ${textoDoSelo(sugerido)} desmarcado: o golpe não põe selo.`}</span>}
          </div>
        )}
        <p className="bt-mira__nota">{notaDaReacao(golpe, semReacao, semDano)}</p>
        </div>
        {/* D8: o pé fica preso embaixo (o corpo rola): a recusa com o motivo, Lançar, Ajustar e Voltar sempre na tela. */}
        <div className="bt-mira__pe">
          {erro !== null && (
            <p className="bt-mira__erro" role="alert">
              {erro}
            </p>
          )}
          {pedindoForaDoAlcance && (
            <div className="bt-mira__fora" data-cor={cor} role="alertdialog" aria-labelledby={`${idBase}-fora`} aria-describedby={`${idBase}-fora-texto`}>
              <p className="bt-mira__fora-titulo" id={`${idBase}-fora`}>
                Fora do alcance, usar mesmo assim?
              </p>
              <p className="bt-mira__fora-texto" id={`${idBase}-fora-texto`}>
                {textoDoForaDoAlcance(foraQuem, alvos)}
              </p>
              <div className="bt-pendente__acoes">
                <button ref={botaoDoForaDoAlcance} type="button" className="bt-botao bt-botao--batalha" onClick={() => lancar(undefined, true)}>
                  Usar mesmo assim
                </button>
                <button type="button" className="bt-botao" onClick={() => setPedindoForaDoAlcance(false)}>
                  Voltar <kbd>Esc</kbd>
                </button>
              </div>
            </div>
          )}
          <div className="bt-pendente__acoes">
            <button type="submit" className="bt-botao bt-botao--batalha">
              {textoDoLancar} <kbd>Enter</kbd>
            </button>
            {!semDano && golpe.semAjuste !== true && (
              <button type="button" className="bt-botao" aria-expanded={ajustesAbertos} disabled={base === null} title={base === null ? 'Digite o Dano base: a ficha não dá um número' : undefined} onClick={() => setAjustando(!ajustando)}>
                {ajustesAbertos ? 'Fechar ajustes' : 'Ajustar'}
              </button>
            )}
            {mapa !== undefined && (
              <button type="button" className="bt-botao" aria-pressed={mapa.ligado} onClick={() => mapa.onTrocar(!mapa.ligado)}>
                {mapa.ligado ? 'Clique na ficha no mapa…' : 'Escolher no mapa'}
              </button>
            )}
            {!semVoltar && (
              <button type="button" className="bt-botao" onClick={onVoltar}>
                Voltar <kbd>Esc</kbd>
              </button>
            )}
          </div>
        </div>
      </form>
      {consulta !== undefined && consulta !== null && <MarcasDaMira consulta={consulta} tokenIds={alvos.map((alvo) => alvo.tokenId)} marcados={marcadosSet} foco={foco} />}
    </>
  )
}

/**
 * Tipos de habilidade F4: os chips "um ou outro" (rádio, setas trocam) e,
 * embaixo, o texto da escolhida, para ler o que ela faz antes de lançar. Os
 * mesmos chips servem ao Ativar da passiva com opções (Melodia).
 */
export function ChipsDaOpcao({ idBase, opcoes, escolhida, onEscolher }: { idBase: string; opcoes: readonly OpcaoNaTela[]; escolhida: OpcaoNaTela | null; onEscolher: (chave: string) => void }) {
  const texto = escolhida?.texto.trim() ?? ''
  return (
    <fieldset className="bt-escolha" aria-describedby={texto === '' ? undefined : `${idBase}-opcao-texto`}>
      <legend>Opção · um ou outro</legend>
      <div className="bt-escolha__chips">
        {opcoes.map((opcao) => (
          <label key={opcao.chave} className="bt-escolha__chip" title={opcao.texto === '' ? undefined : opcao.texto}>
            <input type="radio" className="bt-sr" name={`${idBase}-opcao`} checked={escolhida?.chave === opcao.chave} onChange={() => onEscolher(opcao.chave)} />
            {opcao.rotulo}
          </label>
        ))}
      </div>
      {texto !== '' && (
        <p className="bt-escolha__texto" id={`${idBase}-opcao-texto`}>
          {texto}
        </p>
      )}
    </fieldset>
  )
}

/**
 * F2 (fatia B): uma pergunta na hora da técnica ("Acertou ponto vital?"):
 * opções em chips de rádio, como os do "um ou outro" (setas trocam); número
 * num campo com o mínimo e o máximo da pergunta.
 */
function PerguntaDaMira({ idBase, pergunta, resposta, onResponder }: { idBase: string; pergunta: PerguntaNaHora; resposta: string | number | undefined; onResponder: (chave: string, valor: string | number) => void }) {
  if (pergunta.tipo === 'numero') {
    return (
      <label className="bt-escolha">
        <span>{pergunta.texto}</span>
        <input
          type="number"
          inputMode="numeric"
          min={pergunta.minimo}
          max={pergunta.maximo}
          value={typeof resposta === 'number' ? resposta : pergunta.minimo}
          onChange={(evento) => {
            const numero = Number.parseInt(evento.target.value, 10)
            if (Number.isInteger(numero) && numero >= pergunta.minimo && numero <= pergunta.maximo) onResponder(pergunta.chave, numero)
          }}
        />
      </label>
    )
  }
  return (
    <fieldset className="bt-escolha">
      <legend>{pergunta.texto}</legend>
      <div className="bt-escolha__chips">
        {/* L10 (PCU): a resposta que quem usa não paga fica apagada, com o motivo no título. */}
        {pergunta.opcoes.map((opcao) => (
          <label key={opcao.valor} className="bt-escolha__chip" data-apagada={opcao.motivo === undefined ? undefined : 'sim'} title={opcao.motivo}>
            <input type="radio" className="bt-sr" name={`${idBase}-pergunta-${pergunta.chave}`} checked={resposta === opcao.valor} disabled={opcao.motivo !== undefined} onChange={() => onResponder(pergunta.chave, opcao.valor)} />
            {opcao.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * A miniatura redonda do alvo, à esquerda do nome: a foto (forma, token ou
 * retrato, pelo resolvedor da tela) ou, sem ela, as iniciais no disco da cor
 * da equipe, no anel da mesma cor. Foto que não carrega volta às iniciais.
 * Decorativa (o nome já está no rótulo): fica fora da leitura de tela.
 */
function MiniaturaDoAlvo({ imagem, nome, cor, caiu }: { imagem: string | null | undefined; nome: string; cor: string | null | undefined; caiu: boolean }) {
  const src = useImagemDaMesa()(imagem)
  const [falhou, setFalhou] = useState<string | null>(null)
  const estilo = cor ? ({ '--lado': cor } as CSSProperties) : undefined
  return (
    <span className="bt-alvo__foto" style={estilo} data-caiu={caiu ? 'sim' : undefined} aria-hidden="true">
      {src !== null && falhou !== src ? <img src={src} alt="" draggable={false} onError={() => setFalhou(src)} /> : <span className="bt-alvo__iniciais">{iniciais(nome)}</span>}
    </span>
  )
}

/**
 * As marcas da mira sobre as fichas do mapa (S4): anel em quem pode ser alvo,
 * anel de papel em quem está marcado. A câmera anda: a posição é relida a
 * cada quadro enquanto a mira está aberta (poucas fichas, só transform).
 */
export function MarcasDaMira({ consulta, tokenIds, marcados, foco, variante }: { consulta: ConsultaDaFicha; tokenIds: readonly string[]; marcados: ReadonlySet<string>; foco: string | null; variante?: 'quem' }) {
  const camada = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let quadro = 0
    const desenhar = () => {
      const raiz = camada.current
      if (raiz !== null) {
        // A consulta dá px da JANELA; a camada é `fixed` com `inset: 0` no bloco dela, que nem sempre é a janela:
        // na visão de teste a tela do jogador tem `contain` e começa embaixo da barra de cima (40 px), e a marca
        // caía essa altura abaixo da ficha. A posição vira px da camada.
        const base = raiz.getBoundingClientRect()
        for (const marca of Array.from(raiz.children) as HTMLElement[]) {
          const posicao = consulta(marca.dataset.alvo ?? '')
          if (posicao === null) {
            marca.style.opacity = '0'
            continue
          }
          const lado = posicao.raio * 2 + 12
          marca.style.opacity = '1'
          marca.style.width = `${lado}px`
          marca.style.height = `${lado}px`
          marca.style.transform = `translate(${posicao.x - base.left - lado / 2}px, ${posicao.y - base.top - lado / 2}px)`
        }
      }
      quadro = window.requestAnimationFrame(desenhar)
    }
    quadro = window.requestAnimationFrame(desenhar)
    return () => window.cancelAnimationFrame(quadro)
  }, [consulta])
  return (
    <div ref={camada} className="bt-marcas-da-mira" aria-hidden="true">
      {tokenIds.map((tokenId) => (
        <span key={tokenId} className={variante === 'quem' ? 'bt-marca-mira bt-marca-mira--quem' : 'bt-marca-mira'} data-alvo={tokenId} data-foco={marcados.has(tokenId) || foco === tokenId ? 'sim' : 'nao'} style={{ opacity: 0 }} />
      ))}
    </div>
  )
}
