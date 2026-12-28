/** O papel da mira no duelo entre contas: o servidor refaz o dano, o custo e a ação do pedido com as leituras do motor (o cliente não manda número), tirado de duelo.ts na Fase 3 da arrumação. */
import { motivoNoFio } from '../../../net/protocoloDaBatalha'
import { type BatalhaDaCena } from '../../../stores/batalhaFabrica'
import { tecnicasNoMenu } from '../../batalha/acoes'
import { casaNaArea, DIRECOES, ladoReto, type Direcao } from '../../batalha/area'
import type { AcaoDaTecnica, LembreteDaMarca, PedidoDeAcao, PedidoDeAlvo, PedidoDeMarca, PedidoDeReacao } from '../../batalha/combate'
import { preenchimentoDaVariante, varianteDoPedido } from '../../batalha/escolhaEEvolucao'
import { acoesDaCarta, danoSugeridoDoAtaque } from '../../batalha/golpe'
import { armaSoDeEfeito } from '../../batalha/formula'
import { armasDe, balaDaArma, balaDoPedido, ehPerfurante, perfuracaoDe, tecnicaPorId, type ArmaDaFicha, type BalaDaArma } from '../../batalha/leituraDaFicha'
import { danoDaTecnica } from '../../batalha/leituraDaTecnica'
import { cartaoMontado } from '../../batalha/mecanica/leitura'
import { passivaDaMarca, pedidoDaPassivaDeMarca } from '../../batalha/marca'
import { chavesDoDono, ligadasDoDono, mecanicaDoCartao, motivoDasRespostasDoGolpe, reacaoAMaoDe, type ChaveDaMecanica } from '../../batalha/mecanicasAMao'
import { saidasDaTecnica } from '../../batalha/reacaoComTecnica'
import { comOBonusDasPassivas } from '../../batalha/passivaEnquanto'
import { nomesDosSelos } from '../../batalha/requisitos/montar'
import { bonusDaBatalha, bonusDaReacao, seloPedidoValido } from '../../batalha/selos'
import { modoDaReacao, seloDaReacao } from '../../batalha/tiposDaHabilidade'
import { acaoDaForma, formaDaFicha } from '../../batalha/transformacao'
import { type CartaDaOrdem, type TurnosDaCena } from '../../batalha/turnos'
import { type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { type CasaDoTreino } from '../mesaEmMemoria'
import { danoNoTeto, seloDaMira } from '../robo'
import { type MotivoDaRecusa, type RecusaDaJogada } from './tipos'

/**
 * A ação que a técnica gasta quando a ficha não diz. Na mesa a tela pergunta;
 * no duelo o cliente não escolhe (a "Livre" não gasta nada e daria golpes sem
 * fim na vez): vale a Simples, o padrão do Atacar (`dadosDoMenu`).
 */
const ACAO_SEM_A_FICHA = 'simples' satisfies AcaoDaTecnica

type Recalculo<T> = { ok: true; pedido: T } | RecusaDaJogada

/** A recusa com o texto da regra no teto do fio (`motivoNoFio`: o mesmo corte do host da mesa, no fim de uma palavra). */
export function recusa(motivo: MotivoDaRecusa, texto?: string | null): RecusaDaJogada {
  const dito = texto?.trim() ?? ''
  return dito === '' ? { ok: false, motivo } : { ok: false, motivo, texto: motivoNoFio(dito) }
}
/**
 * A frase da regra para a passiva pedida como técnica (`motivoDaTecnica` em
 * `lib/batalha/acoes.ts`). Dita daqui porque `podeAgir` confere o custo antes
 * de `motivoDaTecnica`, e a passiva de custo em texto (o Olhar artístico:
 * "Teste de Percepção Cd 15 ou Gastar 30 de SP") voltava "Confirme o custo".
 */
const TEXTO_DA_PASSIVA_COMO_TECNICA = 'Passiva: use a tira Passivas'

/** Quem age: a carta (da vez, ou a do contra-ataque) e a cópia dela. */
interface QuemAge {
  carta: CartaDaOrdem
  personagem: Personagem
}

/** Os alvos do pedido com o dano do servidor (o mesmo em todos, como a mira preenche). */
function comODano(alvos: readonly PedidoDeAlvo[], dano: number | null): PedidoDeAlvo[] {
  return alvos.map((alvo) => ({ tokenId: alvo.tokenId, dano }))
}

/** F2 (fatia C): os ids dos cartões da cópia (todas as abas), e (fatia E) as chaves da raça e da ficha, para as perguntas de todo golpe do dono (o Electro da Aira). */
function idsDosCartoes(personagem: Personagem): ChaveDaMecanica[] {
  return chavesDoDono(personagem)
}

/**
 * O Atacar com os números da ficha: o dano da arma (e da bala) pela cópia, o
 * que a mira do app sugere; Perfurante só se a arma ou a bala diz; o Atacar não leva
 * selo (a mira só o sugere na técnica). Arma, bala e respostas (F2, fatia C:
 * o Electro da Aira) que a cópia não tem NÃO são recusadas aqui: seguem para
 * a regra da batalha, que recusa com o motivo dela (R3).
 */
function ataqueRecalculado(pedido: Extract<PedidoDeAcao, { tipo: 'atacar' }>, personagem: Personagem, sistema: SistemaDeRpg): Recalculo<PedidoDeAcao> {
  // De propósito: no site não há mestre para conceder a Surpresa.
  if (pedido.surpresa) return recusa('surpresa')
  const { respostas } = pedido
  const arma = pedido.armaId === null ? null : (armasDe(personagem).find((candidata) => candidata.id === pedido.armaId) ?? null)
  // De propósito: no site ninguém digita dano (arma marcada "à mão", ou dano que a ficha não lê).
  if (arma !== null && arma.aMao === true) return recusa('danoAMao')
  // B07: sem escolha, a bala que sai (a do pente), como o host a acha.
  const bala = arma === null ? null : balaDoPedido(arma, pedido.balaId)
  const valor = danoDoAtacarNoDuelo(personagem, sistema, arma, bala)
  if (valor === undefined) return recusa('danoAMao')
  const perfurante = pedido.perfurante && arma !== null && (ehPerfurante(arma) || bala?.perfurante === true)
  const perfuracao = perfurante && arma !== null ? perfuracaoDe(arma) : null
  const novo: PedidoDeAcao = { tipo: 'atacar', armaId: pedido.armaId, alvos: comODano(pedido.alvos, valor === null ? null : danoNoTeto(valor)), surpresa: false, perfurante }
  if (perfuracao !== null) novo.perfuracao = perfuracao
  if (pedido.contraDe !== undefined) novo.contraDe = pedido.contraDe
  if (pedido.balaId !== undefined) novo.balaId = pedido.balaId
  if (respostas !== undefined) novo.respostas = respostas
  // Construtor C8: a arma de texto só de efeito leva o selo do Efeito dela (o mesmo que a mira sugere); é o golpe inteiro.
  // A montada não precisa: o host tira o selo das peças.
  if (pedido.selo !== undefined && arma !== null && !cartaoMontado(arma) && armaSoDeEfeito(arma)) {
    const sugerido = seloDaMira(arma, sistema)
    if (sugerido !== null) novo.selo = sugerido
  }
  return { ok: true, pedido: novo }
}

/**
 * Construtor C8: o dano do Atacar pela cópia. A arma montada pelas peças (o
 * host recalcula igual); a só de efeito ("Nada" no Soma no ataque) e a montada
 * sem dano dão `null` (golpe sem número); `undefined` = a conta não lê.
 */
function danoDoAtacarNoDuelo(personagem: Personagem, sistema: SistemaDeRpg, arma: ArmaDaFicha | null, bala: BalaDaArma | null): number | null | undefined {
  if (arma !== null && cartaoMontado(arma)) {
    const lido = danoDaTecnica(arma, { personagem, sistema, arma })
    return lido.tipo === 'valor' ? lido.valor : lido.tipo === 'semDano' ? null : undefined
  }
  if (arma !== null && armaSoDeEfeito(arma)) return null
  return danoSugeridoDoAtaque(personagem, sistema, arma, bala) ?? undefined
}

/**
 * A Habilidade com os números da ficha: o dano lido da técnica (ou da opção
 * escolhida) pela cópia, com o bônus dos selos de quem age, como a mira e o
 * robô; o custo da ficha (`custo: null`); a ação da ficha (`ACAO_SEM_A_FICHA`
 * quando ela não diz); Perfurante só se a técnica diz; o selo só o sugerido.
 * O dano "% da vida do alvo" (`precisaAlvo`, a Explosão) vai vazio: a batalha
 * o calcula alvo a alvo. Técnica, arma, opção e resposta que a cópia não tem
 * NÃO são recusadas aqui: o pedido segue sem número (`semNumero`) e a regra
 * da batalha recusa com o motivo dela (R3).
 */
function tecnicaRecalculada(pedido: Extract<PedidoDeAcao, { tipo: 'habilidade' }>, quem: QuemAge, cena: BatalhaDaCena, sistema: SistemaDeRpg): Recalculo<PedidoDeAcao> {
  // De propósito: no site não há mestre para conceder a Surpresa.
  if (pedido.surpresa) return recusa('surpresa')
  const { carta, personagem } = quem
  const { turnos } = cena
  const { respostas } = pedido
  // Nada do que o cliente digitaria: sem dano, o custo e a ação da ficha, sem Perfurante nem selo.
  const semNumero: PedidoDeAcao = { tipo: 'habilidade', cartaoId: pedido.cartaoId, armaId: pedido.armaId, alvos: comODano(pedido.alvos, null), surpresa: false, perfurante: false, custo: null, acao: ACAO_SEM_A_FICHA }
  if (pedido.contraDe !== undefined) semNumero.contraDe = pedido.contraDe
  if (pedido.variante !== undefined) semNumero.variante = pedido.variante
  if (respostas !== undefined) semNumero.respostas = respostas
  const arma = pedido.armaId === null ? null : (armasDe(personagem).find((candidata) => candidata.id === pedido.armaId) ?? null)
  // B07: a bala escolhida na técnica que diz "Dano da Bala": sem ela aqui, o golpe saía sem o dano e sem o efeito dela. A que a arma não tem, a regra recusa.
  const bala = arma === null || pedido.balaId === undefined ? null : balaDaArma(arma, pedido.balaId)
  if (pedido.balaId !== undefined) semNumero.balaId = pedido.balaId
  // Bloco 18 (linhas 9 e 9b (e) do laboratório): o Muda atributo das passivas com o "Enquanto" que vale agora, com a ordem
  // (o "Enquanto a técnica X ligada"), como o motor (`bonusDeQuemAge`): o dano da técnica antiga sai daqui.
  const bonus = comOBonusDasPassivas(bonusDaBatalha(turnos.selos, carta.tokenId), personagem, sistema, turnos.combate?.[personagem.id], nomesDosSelos(turnos.selos, carta.tokenId), turnos)
  const acoes = acoesDaCarta({ turnos, carta, personagem, sistema, regras: cena.regras })
  const tecnica = tecnicasNoMenu(personagem, sistema, turnos.combate?.[personagem.id], acoes, arma, bonus).find((candidata) => candidata.cartao.id === pedido.cartaoId)
  if (tecnica === undefined) return { ok: true, pedido: semNumero }
  // A passiva não é golpe. Vem antes do "dano à mão": ela não tem dano que a ficha leia, e a tela dizia "pede dano digitado à mão".
  if (tecnica.acao === 'passiva' || tecnica.tipo.tipo === 'passiva') return recusa('regra', TEXTO_DA_PASSIVA_COMO_TECNICA)
  // De propósito: no site ninguém digita dano (técnica marcada "à mão").
  if (tecnica.cartao.aMao === true) return recusa('danoAMao')
  const variante = pedido.variante === undefined ? null : varianteDoPedido(tecnica.cartao, pedido.variante)
  if (pedido.variante !== undefined && variante === null) return { ok: true, pedido: semNumero }
  // A opção que não é a principal pode trazer o dano e o selo dela (`preenchimentoDaVariante`, como a mira).
  const daOpcao = variante === null || variante.principal ? null : preenchimentoDaVariante(tecnica.cartao, variante, { personagem, sistema, arma, vidaDoAlvo: null, bonusDaBatalha: bonus })
  // F2 (fatias B e C): as respostas da mira (ponto vital, quadrados empurrados, o Electro da Aira) mudam o dano; a resposta torta não entra na conta e a batalha a recusa.
  if (respostas !== undefined && motivoDasRespostasDoGolpe(tecnica.cartao, idsDosCartoes(personagem), respostas, ligadasDoDono(turnos.selos, personagem.id, personagem.cartoesAtivos)) !== null) return { ok: true, pedido: semNumero }
  const leitura = daOpcao?.dano ?? (respostas === undefined && bala === null ? tecnica.dano : danoDaTecnica(tecnica.cartao, { personagem, sistema, arma, bala, bonusDaBatalha: bonus }, respostas))
  // De propósito: no site ninguém digita dano (o que a ficha não lê). O `precisaAlvo` passa: a batalha fecha a conta pela vida de cada alvo.
  if (leitura.tipo !== 'valor' && leitura.tipo !== 'semDano' && leitura.tipo !== 'precisaAlvo') return recusa('danoAMao')
  const perfurante = pedido.perfurante && (tecnica.perfurante || bala?.perfurante === true)
  const novo: PedidoDeAcao = {
    ...semNumero,
    alvos: comODano(pedido.alvos, leitura.tipo === 'valor' ? danoNoTeto(leitura.valor) : null),
    perfurante,
    // A ação do pedido é ignorada: `null` = a da ficha (a store lê); a ficha que não diz gasta a Simples.
    acao: tecnica.acao === null ? ACAO_SEM_A_FICHA : null,
  }
  if (perfurante && tecnica.perfuracao !== undefined) novo.perfuracao = tecnica.perfuracao
  if (pedido.selo !== undefined) {
    const sugerido = daOpcao === null ? seloDaMira(tecnica.cartao, sistema) : daOpcao.selo === null ? null : seloPedidoValido(daOpcao.selo, sistema)
    if (sugerido !== null) novo.selo = sugerido
  }
  return { ok: true, pedido: novo }
}

/**
 * Ativar a forma refeito: a ação é a do campo Ação da cópia (`acaoDaForma`:
 * vazio ou ilegível = Completa; a forma Livre não gasta, a store confere); a
 * do pedido é ignorada. Senão a forma de Ação Completa ligaria pedida como
 * Simples ou Bônus e sobraria ação na vez. A forma que não é da cópia segue
 * para a regra da batalha, que recusa com o motivo dela (R3).
 */
function formaRecalculada(pedido: Extract<PedidoDeAcao, { tipo: 'transformar' }>, personagem: Personagem, sistema: SistemaDeRpg): Recalculo<PedidoDeAcao> {
  const cartao = formaDaFicha(personagem, sistema, pedido.cartaoId)
  return { ok: true, pedido: { tipo: 'transformar', cartaoId: pedido.cartaoId, acao: cartao === null ? ACAO_SEM_A_FICHA : acaoDaForma(cartao), trocarImagem: pedido.trocarImagem } }
}

/** Onde cada ficha está na grade (o `posicoes` do duelo e da luta v4). */
type PosicoesNaGrade = Readonly<Record<string, CasaDoTreino>>

/**
 * A ÁREA DA TÉCNICA VALE NO SITE (fechamento de 10/11/2026). Na mesa a mira
 * marca quem está na área e quem usa pode pôr e tirar ficha à mão, porque o
 * mestre vê. No site ninguém vê, e a regra da batalha não confere distância:
 * o pedido com um alvo do outro lado da grade passava. A área é a da ficha
 * (`mecanicaDoCartao`: a peça de alvo "linha", "quadrado" ou "raio", ou a
 * linha da tabela à mão), medida pelas casas da grade (cada ficha ocupa 1). A
 * que aponta para um lado (linha, quadrado à frente) vale virada para qualquer
 * dos 4, desde que todos os alvos caibam no MESMO lado. Quem usa não fica
 * "fora" da própria técnica (se ela vale nele, quem diz é a regra da
 * batalha); ficha sem casa na grade não é medida. Todos dentro, ou sem área =
 * os alvos do pedido. O teto de alvos ("um", "vários até N") a regra da
 * batalha já recusa.
 *
 * B34 (28/12/2026): com "usar mesmo assim" (`foraDoAlcance`), quem está fora
 * sai do golpe e ele segue só para quem está dentro (ninguém = gasta a ação e
 * não pega ninguém), como a pergunta da mira diz e como na mesa
 * (`foraDaAreaNoPedido`). O lado é o do pedido, o que a pergunta mediu; sem
 * ele, o que pega mais. Sem a confirmação, o pedido é recusado (`motivo`).
 */
function alvosNaAreaDaTecnica(pedido: Extract<PedidoDeAcao, { tipo: 'habilidade' }>, quem: QuemAge, posicoes: PosicoesNaGrade, sistema: SistemaDeRpg): readonly PedidoDeAlvo[] | { motivo: string } {
  const { alvos } = pedido
  const cartao = tecnicaPorId(quem.personagem, sistema, pedido.cartaoId)?.cartao
  const area = cartao === undefined ? undefined : mecanicaDoCartao(cartao)?.area
  const origem = posicoes[quem.carta.tokenId]
  if (cartao === undefined || area === undefined || origem === undefined) return alvos
  const dentroDe = (direcao: Direcao): readonly PedidoDeAlvo[] =>
    alvos.filter((alvo) => {
      const casa = alvo.tokenId === quem.carta.tokenId ? undefined : posicoes[alvo.tokenId]
      return casa === undefined || casaNaArea(area.forma, origem, direcao, casa)
    })
  if (DIRECOES.some((direcao) => dentroDe(direcao).length === alvos.length)) return alvos
  if (pedido.foraDoAlcance !== true) return { motivo: `${cartao.nome.trim() || 'A técnica'} só acerta quem está na área dela` }
  if (pedido.direcao !== undefined) return dentroDe(ladoReto(pedido.direcao))
  return DIRECOES.map(dentroDe).reduce((mais, destes) => (destes.length > mais.length ? destes : mais))
}

export function acaoRecalculada(pedido: PedidoDeAcao, quem: QuemAge, cena: BatalhaDaCena, posicoes: PosicoesNaGrade, sistema: SistemaDeRpg): Recalculo<PedidoDeAcao> {
  switch (pedido.tipo) {
    // Sem dano, custo nem ação vindos do cliente: a regra da batalha confere o resto.
    case 'concentrar':
    case 'destransformar':
      return { ok: true, pedido }
    case 'transformar':
      return formaRecalculada(pedido, quem.personagem, sistema)
    case 'mover':
      return recusa('foraDoDuelo')
    case 'atacar':
      return ataqueRecalculado(pedido, quem.personagem, sistema)
    case 'habilidade': {
      const refeito = tecnicaRecalculada(pedido, quem, cena, sistema)
      if (!refeito.ok) return refeito
      // Nenhum pedido aceito aqui (nem o que segue sem número) leva alvo de fora da área da ficha.
      const naArea = alvosNaAreaDaTecnica(pedido, quem, posicoes, sistema)
      if ('motivo' in naArea) return recusa('regra', naArea.motivo)
      return naArea === pedido.alvos ? refeito : tecnicaRecalculada({ ...pedido, alvos: naArea }, quem, cena, sistema)
    }
    // Fase 8: o item só traz a vaga e os alvos; o dano e o efeito saem da cópia do servidor (a regra da batalha confere a posse).
    case 'item': {
      const limpo: PedidoDeAcao = { tipo: 'item', vagaId: pedido.vagaId, alvos: pedido.alvos.map((alvo) => ({ tokenId: alvo.tokenId, dano: null })) }
      if (pedido.ponto !== undefined) limpo.ponto = pedido.ponto
      if (pedido.centroId !== undefined) limpo.centroId = pedido.centroId
      return { ok: true, pedido: limpo }
    }
  }
}

/** O bônus de reação dos selos da ficha (o mesmo do robô, `reacaoDoBoneco`): o modificador do pedido é ignorado. */
function modificadorDaReacao(turnos: TurnosDaCena, tokenId: string): number {
  return bonusDaReacao(bonusDaBatalha(turnos.selos, tokenId))
}

/**
 * O d20 da reação como o servidor o pede. A Vantagem que o cliente marca não
 * vale: na mesa é o mestre quem a concede e ele vê o pedido; aqui ninguém vê,
 * e o pedido com "vantagem" rolaria 2 dados em toda reação. A Desvantagem
 * pedida fica (só piora o dado de quem pede); a que a regra impõe (selo, golpe)
 * a batalha aplica sozinha (`vantagemDaReacao`).
 */
function rolarSemVantagemPedida(pedido: Extract<PedidoDeReacao, { tipo: 'rolar' }>, modificador: number): PedidoDeReacao {
  const limpo: PedidoDeReacao = { tipo: 'rolar', golpeId: pedido.golpeId, tokenId: pedido.tokenId, modificador }
  if (pedido.vantagem === 'desvantagem') limpo.vantagem = 'desvantagem'
  return limpo
}

/**
 * A reação com os números da ficha: o modificador é o dos selos; a técnica
 * leva o custo da ficha e o selo sugerido. Quem valida e resolve é a `reagir`
 * da batalha (a mesma do jogador por LAN): a técnica que a cópia não tem, em
 * recarga ou sem SP é recusada por ela, com o motivo dela (R3).
 */
export function reacaoRecalculada(pedido: PedidoDeReacao, turnos: TurnosDaCena, personagem: Personagem | null, sistema: SistemaDeRpg): Recalculo<PedidoDeReacao> {
  switch (pedido.tipo) {
    case 'rolar':
      // De propósito: a reação livre (sem golpe) é o teste que o mestre pede na mesa; no site contaria passo do relógio da luta.
      if (pedido.golpeId === null) return recusa('foraDoDuelo')
      return { ok: true, pedido: rolarSemVantagemPedida(pedido, modificadorDaReacao(turnos, pedido.tokenId)) }
    // De propósito: rerolar com Ponto Saga e passar sem dano são decisões do mestre.
    case 'rerolar':
    case 'semDano':
      return recusa('foraDoDuelo')
    case 'escolher':
    case 'naoReagir':
    case 'passar':
      return { ok: true, pedido }
    case 'tecnica': {
      const achada = personagem === null ? null : tecnicaPorId(personagem, sistema, pedido.cartaoId)
      // A técnica que a cópia não tem segue sem escolha nem número: a batalha recusa com o motivo dela.
      if (achada === null) return { ok: true, pedido: { tipo: 'tecnica', golpeId: pedido.golpeId, tokenId: pedido.tokenId, cartaoId: pedido.cartaoId, saida: 'rolar', custo: null, modificador: modificadorDaReacao(turnos, pedido.tokenId) } }
      // De propósito: o texto que não diz a saída (modo "escolher") rola o d20; sem mestre, ninguém escolhe a esquiva.
      // F2 (fatia D): a técnica da tabela com saídas próprias (Armadura Humana: Defender ou Atacar) aceita a escolha de quem reage.
      const daTecnica = saidasDaTecnica(achada.cartao, modoDaReacao(achada.cartao))
      const saida = reacaoAMaoDe(achada.cartao)?.saidas !== undefined && daTecnica.saidas.includes(pedido.saida) ? pedido.saida : (daTecnica.sugerida ?? 'rolar')
      const novo: PedidoDeReacao = { tipo: 'tecnica', golpeId: pedido.golpeId, tokenId: pedido.tokenId, cartaoId: pedido.cartaoId, saida, custo: null }
      if (saida === 'rolar') novo.modificador = modificadorDaReacao(turnos, pedido.tokenId)
      const selo = pedido.seloNoAtacante === undefined ? null : seloDaReacao(achada.cartao)
      if (selo !== null) novo.seloNoAtacante = selo
      return { ok: true, pedido: novo }
    }
  }
}

/**
 * A passiva de marca da ficha do lembrete (`personagemId`) é a dele
 * (`cartaoId`) e não pede nada, nem SP nem teste (`pedidoDaPassivaDeMarca`
 * 'nada'): o "Passou" dela é o botão "Marcar" do lembrete
 * (`LembretesDaMarca`), não um teste rolado fora. A ficha que saiu, ou a
 * passiva que mudou = não (a store confere o resto).
 */
export function marcaSemCusto(lembrete: Pick<LembreteDaMarca, 'cartaoId' | 'personagemId'>, personagens: readonly Personagem[], sistema: SistemaDeRpg | null): boolean {
  const personagem = personagens.find((candidato) => candidato.id === lembrete.personagemId)
  const achada = personagem === undefined || sistema === null ? null : passivaDaMarca(personagem, sistema)
  return achada !== null && achada.cartao.id === lembrete.cartaoId && pedidoDaPassivaDeMarca(achada.leitura) === 'nada'
}

/**
 * O "rolei fora" da marca (`passou`/`falhou`): só na mesa, com o mestre. O
 * duelo e a luta do site recusam (`foraDoDuelo`); o robô do Judge na luta
 * (`luta.ts`) pula o mesmo, para jogar como a regra deixa as pessoas. A
 * passiva sem custo (`semCusto`, de `marcaSemCusto`) fica de fora: o "Passou"
 * dela é o "Marcar", que vale no site também.
 */
export function marcaRoladaFora(pedido: Pick<PedidoDeMarca, 'como'>, semCusto: boolean): boolean {
  if (pedido.como === 'passou') return !semCusto
  return pedido.como === 'falhou'
}

/**
 * A resposta à marca refeita: o "rolei fora" é da mesa (o "Marcar" da passiva
 * sem custo, não); o teste rola com o modificador da ficha (o rank do
 * atributo com os selos, `modificadorDoTeste` na store), nunca o digitado,
 * como o bônus da reação.
 */
export function marcaRecalculada(pedido: PedidoDeMarca, semCusto: boolean): Recalculo<PedidoDeMarca> {
  if (marcaRoladaFora(pedido, semCusto)) return recusa('foraDoDuelo')
  return { ok: true, pedido: { tipo: 'marcar', lembreteId: pedido.lembreteId, como: pedido.como } }
}
