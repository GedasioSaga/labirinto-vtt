/**
 * L5c DO LABORATÓRIO (GAT, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5): a forma que um gatilho liga sozinha, fora
 * da vez do dono e sem gastar ação (a Pele de Pedra do Kael no "Ao ser atingido (antes do dano)"; o "Age fora da vez" com "só
 * a técnica X" de forma nos outros gatilhos). Um lugar só, para o golpe e para o núcleo: a ficha liga a forma pelo
 * `ativarForma` de sempre (a troca do grupo, o máximo que sobe), a batalha guarda a forma ligada (com a duração dela) e as
 * partes vão para a linha de quem chama (o Desfazer desliga junto).
 */
import { chaveDaVez, combateVazio, type FormaNaBatalha } from '../../lib/batalha/combate'
import { custoDaFormaMantida, motivoDoCustoPorTurno } from '../../lib/batalha/custoPorTurno'
import { ajustesDoCusto } from '../../lib/batalha/golpe'
import { lerInvocacao, novoIdDeInvocacao, pedirInvocacao, pedirInvocadoDoAtaque } from '../../lib/batalha/invocacao'
import { tecnicasDe } from '../../lib/batalha/leituraDaFicha'
import type { MesaDaBatalha } from '../../lib/batalha/mesa'
import type { Reversao } from '../../lib/batalha/registro'
import { ajustesDoEscudoDaForma, ativarForma, escudoDaFormaAoLigar, duracaoDaForma, formaDaFicha, formaMontada, quemAAreaDaFormaPega, type FichaNaCena } from '../../lib/batalha/transformacao'
import type { AutorDaAcao, TurnosDaCena } from '../../lib/batalha/turnos'
import { nomeNaBatalha, revelacaoAoUsar } from '../../lib/habilidadeOculta'
import { pecasDoCartao } from '../../lib/batalha/mecanica/leitura'
import type { EfeitoDaForma } from '../../lib/batalha/mecanica/pecas'
import { mesmoLadoNaBatalha, quemLutaPeloDono } from '../../lib/batalha/equipes'
import { ajustesDoDano } from '../../lib/batalha/reacao'
import { catalogoDaMesa } from '../../lib/batalha/mesa'
import { comSeloNovo, criarSelo, novoIdDeSelo, ondeNaVez, quedaEmNumeros } from '../../lib/batalha/selos'
import { valorDoRank } from '../../lib/ajusteDaFicha'
import type { CartaoDaFicha, Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { fichasDaMesa, nomeDoTokenNa, quemNaFicha, type EfeitoNovo } from './cena'
import { comODanoDoGolpe, danoDoGolpe } from '../../lib/livros/combate'
import { mexerNaFicha, reversaoDaFicha, trocarFicha } from './naMesa'
import { saidasNoToken } from './saidasNoToken'
import { pedidoComACondicao } from './selos'

/** A distância de borda a borda entre duas fichas na cena; `null` = sem posição (a mesa sem mapa). */
type CasasEntre = (deTokenId: string, ateTokenId: string) => number | null

/**
 * L10b (FRM): o "ao ligar" ou o "ao acabar" da forma em volta de `dono` (`quemAAreaDaFormaPega`): a condição, pelo nome,
 * como a técnica a põe (o catálogo do mestre, a de fábrica), e o dano fixo (o Escudo primeiro, sem teste nem corte, como
 * o Efeito na vez). Os selos e a ficha vão nas partes do Desfazer. Ninguém na área: os MESMOS turnos, e o texto diz.
 * L10e: o dano tira dos pegos os selos que saem com dano (o Confuso) e marca a forma deles que acaba com dano
 * (`saidasNoToken`, o mesmo do golpe); o texto das saídas vai junto na linha.
 * L10d: um lugar só, para o Ativar (`formas.ts`) e para a forma ligada pelo gatilho (`ligarFormaPeloGatilho`).
 * `oQueFez` = o texto sem a origem (o nome da forma), para a linha de quem não lê a ficha do NPC.
 */
export function efeitoDaFormaEmVolta(
  mesa: MesaDaBatalha,
  turnos: TurnosDaCena,
  dono: FichaNaCena,
  efeito: EfeitoDaForma,
  { origem, quem, casasEntre }: { origem: string; quem: string; casasEntre: CasasEntre },
): { turnos: TurnosDaCena; partes: Reversao[]; texto: string; oQueFez: string; efeitos: EfeitoNovo[] } {
  const { personagens } = fichasDaMesa(mesa)
  const lados = { equipes: mesa.equipes(), personagens, invocados: quemLutaPeloDono(turnos) }
  const pegos = quemAAreaDaFormaPega(turnos.cartas, dono, efeito, casasEntre, (deQuem, outro) => mesmoLadoNaBatalha(deQuem, outro, lados))
  const nome = nomeDoTokenNa(turnos, personagens)
  const partes: Reversao[] = []
  const efeitos: EfeitoNovo[] = []
  const comACondicao: string[] = []
  const comODano: string[] = []
  const saidas: string[] = []
  let novos = turnos
  for (const pego of pegos) {
    if (efeito.condicao !== undefined) {
      const alvo = personagens.find((candidato) => candidato.id === pego.personagemId)
      const pedido = pedidoComACondicao({ nome: efeito.condicao.nome, turnos: efeito.condicao.turnos }, catalogoDaMesa(mesa), dono.personagemId)
      const resolvido = quedaEmNumeros(pedido, (atributo) => (alvo === undefined ? 0 : valorDoRank(alvo, atributo)))
      const selo = criarSelo(pego.tokenId, resolvido, { id: novoIdDeSelo(), rodada: novos.rodada, ...ondeNaVez(novos), origem })
      const selos = comSeloNovo(novos.selos, selo)
      if (selos !== null) {
        partes.push({ tipo: 'selo', seloId: selo.id, antes: null })
        novos = { ...novos, selos }
        comACondicao.push(nome(pego.tokenId))
      }
    }
    const { dano } = efeito
    if (dano !== undefined) {
      const feito = mexerNaFicha(mesa, pego.personagemId, (atual, sistemaDaMesa) => ajustesDoDano(atual, sistemaDaMesa, dano, false), quem)
      if (feito !== 'recusada') {
        partes.push(...reversaoDaFicha(pego.personagemId, feito))
        efeitos.push({ tipo: 'dano', tokenId: pego.tokenId, valor: dano, saida: 'direto' })
        comODano.push(nome(pego.tokenId))
        // O dano da área não tem tipo: sai o que sai com qualquer dano.
        const saida = saidasNoToken(novos, pego.tokenId, { tipo: 'dano', tipos: [] }, nome)
        partes.push(...saida.partes)
        novos = saida.turnos
        if (saida.texto !== '') saidas.push(saida.texto)
      }
    }
  }
  const pedacos = [
    comACondicao.length === 0 || efeito.condicao === undefined ? '' : `${efeito.condicao.nome} em ${comACondicao.join(', ')}`,
    comODano.length === 0 || efeito.dano === undefined ? '' : `${efeito.dano} de dano em ${comODano.join(', ')}`,
    ...saidas,
  ].filter((pedaco) => pedaco !== '')
  const oQueFez = pedacos.length === 0 ? `ninguém a até ${efeito.casas} ${efeito.casas === 1 ? 'casa' : 'casas'}` : pedacos.join('; ')
  return { turnos: novos, partes, texto: `${origem}: ${oQueFez}`, oQueFez, efeitos }
}

function mesmoNome(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')
}

/**
 * L5e DO LABORATÓRIO (L5a (b)): a técnica comum de `personagem` com esse nome que é SEM alvo (montada "em quem usa"): o
 * "Age fora da vez" do gatilho a lança na hora pelo golpe fora da vez. `null` = não há, ou ela pede alvo (fica no menu).
 */
export function tecnicaSemAlvoPeloNome(personagem: Personagem, sistema: SistemaDeRpg, nome: string): CartaoDaFicha | null {
  const cartao = tecnicasDe(personagem, sistema).find((candidato) => mesmoNome(candidato.nome, nome))
  return cartao !== undefined && pecasDoCartao(cartao)?.alvo.quem === 'si' ? cartao : null
}

/**
 * L5c (R0, achado 7): a invocação que o gatilho chama sozinha ("só a técnica X" de Invocação), sem o menu e sem gastar a ação
 * de ninguém: a 1ª opção da técnica vira a pendência de sempre (o mestre, ou o robô, põe no mapa), com a recarga e os usos
 * dela; sem o "de graça", paga o custo. O máximo em campo vale (cheio = nada). `null` = a técnica não é de Invocação, ou
 * nada nasce, ou falta o recurso.
 */
export function chamarInvocacaoPeloGatilho(
  mesa: MesaDaBatalha,
  turnos: TurnosDaCena,
  dono: { personagem: Personagem; tokenId: string },
  pedido: { tecnica: string; pagar: boolean; autor: AutorDaAcao; linhaId: string },
): { turnos: TurnosDaCena; partes: Reversao[]; texto: string } | null {
  const sistema = mesa.sistema()
  const { personagem } = dono
  if (sistema === null) return null
  const cartao = tecnicasDe(personagem, sistema).find((candidato) => mesmoNome(candidato.nome, pedido.tecnica))
  const combateAntes = turnos.combate?.[personagem.id] ?? combateVazio()
  const leitura = cartao === undefined ? null : lerInvocacao(cartao, { personagem, sistema, carga: combateAntes.carga })
  const [opcao] = leitura?.opcoes ?? []
  if (cartao === undefined || opcao === undefined) return null
  const pedida = pedirInvocacao(
    { personagem, sistema, turnos, acoes: null, autor: pedido.autor, donoTokenId: dono.tokenId },
    { tipo: 'invocar', tokenId: dono.tokenId, cartaoId: cartao.id, opcao: opcao.chave, custo: null, acao: null },
    { pendente: novoIdDeInvocacao, linha: pedido.linhaId },
  )
  if (pedida === null) return null
  // O gasto da carta da vez (`pedida.gasto`) não entra: o gatilho não gasta ação de ninguém.
  const partes: Reversao[] = [{ tipo: 'combate', personagemId: personagem.id, antes: turnos.combate?.[personagem.id] ?? null, depois: pedida.combate }]
  if (pedido.pagar && pedida.custo.length > 0) {
    const pago = mexerNaFicha(mesa, personagem.id, () => pedida.custo, quemNaFicha(pedido.autor))
    if (pago === 'recusada') return null
    partes.push(...reversaoDaFicha(personagem.id, pago))
  }
  for (const pendente of pedida.pendentes) partes.push({ tipo: 'invocacaoPedida', pendente })
  const novos: TurnosDaCena = { ...turnos, combate: { ...(turnos.combate ?? {}), [personagem.id]: pedida.combate }, invocacoes: [...(turnos.invocacoes ?? []), ...pedida.pendentes] }
  const [primeira] = pedida.pendentes
  return { turnos: novos, partes, texto: `chama ${pedida.pendentes.length} ${primeira?.nome ?? 'invocado'} com ${nomeNaBatalha(personagem, cartao, 'a técnica')}` }
}

/**
 * Transformações (M3, D4): o ataque do dono com a forma ligada chama um invocado da forma (a peça Invocação "a cada ataque"),
 * na linha do ataque (o Desfazer dela tira a pendência). Rodada 2 (motor-3): cada forma ligada na ficha (`cartoesAtivos`,
 * duas de grupos diferentes ficam ligadas juntas) chama o dela; `turnos.formas` guarda só a última. `null` = nenhuma forma
 * ligada chama por ataque, ou todas cheias.
 */
export function chamarInvocadoPeloAtaque(
  mesa: MesaDaBatalha,
  turnos: TurnosDaCena,
  dono: { personagem: Personagem; tokenId: string },
  pedido: { autor: AutorDaAcao; linhaId: string },
): { turnos: TurnosDaCena; partes: Reversao[] } | null {
  const sistema = mesa.sistema()
  if (sistema === null) return null
  let novos = turnos
  const partes: Reversao[] = []
  for (const cartaoId of dono.personagem.cartoesAtivos) {
    const cartao = formaDaFicha(dono.personagem, sistema, cartaoId)
    const pendente = cartao === null ? null : pedirInvocadoDoAtaque({ personagem: dono.personagem, sistema, turnos: novos, autor: pedido.autor, donoTokenId: dono.tokenId }, cartao, { pendente: novoIdDeInvocacao, linha: pedido.linhaId })
    if (pendente === null) continue
    novos = { ...novos, invocacoes: [...(novos.invocacoes ?? []), pendente] }
    partes.push({ tipo: 'invocacaoPedida', pendente })
  }
  return partes.length === 0 ? null : { turnos: novos, partes }
}

/**
 * Transformações (M3b, D4): o 1º golpe do invocado com `primeiroDano` (`jaBateu: false`) troca o Golpe da ficha temporária
 * para o `dano` de depois e marca `jaBateu`, na linha do golpe (o Desfazer dela devolve os dois). `null` = quem golpeou
 * não é invocado, não tem 1º dano, já bateu, ou a ficha não tem o Golpe.
 */
export function primeiroGolpeDoInvocado(mesa: MesaDaBatalha, turnos: TurnosDaCena, tokenId: string): { turnos: TurnosDaCena; partes: Reversao[] } | null {
  const invocado = (turnos.invocados ?? []).find((candidato) => candidato.tokenId === tokenId)
  if (invocado === undefined || invocado.jaBateu !== false) return null
  const sistema = mesa.sistema()
  const ficha = mesa.personagens().find((personagem) => personagem.id === invocado.personagemId)
  const danoAntes = sistema === null || ficha === undefined ? null : danoDoGolpe(sistema, ficha)
  if (sistema === null || danoAntes === null) return null
  if (!mesa.ajustarPersonagem(invocado.personagemId, (atual) => comODanoDoGolpe(sistema, atual, invocado.dano) ?? atual)) return null
  const invocados = (turnos.invocados ?? []).map((candidato) => (candidato.tokenId === tokenId ? { ...candidato, jaBateu: true } : candidato))
  return { turnos: { ...turnos, invocados }, partes: [{ tipo: 'invocadoBateu', tokenId, personagemId: invocado.personagemId, danoAntes }] }
}

/**
 * A forma ligada: os turnos com ela e as partes do Desfazer. `pagar` = o gatilho sem o "de graça": a forma "Ligar e manter"
 * com custo cobra ao ligar, como na vez (sem o recurso, não liga). `null` = não ligou (já ligada, sem o recurso, ou a mesa
 * recusou a ficha). L10d ("Ficou da L10b" (3)): como o Ativar, as saídas do "acaba quando" vão com a forma, o Escudo da
 * forma soma e o "ao ligar" pega quem está em volta; `notas` e `efeitos` vão na linha de quem chama.
 */
export function ligarFormaPeloGatilho(
  mesa: MesaDaBatalha,
  turnos: TurnosDaCena,
  personagemId: string,
  forma: CartaoDaFicha,
  { quem, pagar, casasEntre }: { quem: string; pagar: boolean; casasEntre: CasasEntre },
): { turnos: TurnosDaCena; partes: Reversao[]; notas: string[]; efeitos: EfeitoNovo[] } | null {
  const antes = mesa.personagens().find((personagem) => personagem.id === personagemId)
  const sistemaDaMesa = mesa.sistema()
  const custo = pagar && antes !== undefined ? custoDaFormaMantida(forma, antes) : null
  if (custo !== null && antes !== undefined && sistemaDaMesa !== null && motivoDoCustoPorTurno(antes, sistemaDaMesa, custo) !== null) return null
  const fichaMudou = trocarFicha(mesa, personagemId, (atual, sistema) => {
    const feito = ativarForma(atual, sistema, forma.id, quem, Date.now())
    // Fatia C7: a forma oculta que revela ao usar sai revelada (o Desfazer da linha não a esconde de novo).
    return feito === null ? null : (revelacaoAoUsar(feito.personagem, forma.id) ?? feito.personagem)
  })
  if (fichaMudou === null || fichaMudou === 'recusada' || fichaMudou.length === 0) return null
  // O Desfazer volta de trás para a frente: o cartão primeiro, para o ganho do máximo voltar antes de desligar (como o Ativar).
  const cartaoPrimeiro = [...fichaMudou.filter((parte) => parte.parte === 'cartao'), ...fichaMudou.filter((parte) => parte.parte !== 'cartao')]
  const partes: Reversao[] = [...reversaoDaFicha(personagemId, cartaoPrimeiro), { tipo: 'forma', personagemId, antes: turnos.formas?.[personagemId] ?? null }]
  if (custo !== null) {
    const pago = mexerNaFicha(mesa, personagemId, (atual, sistema) => ajustesDoCusto(atual, sistema, custo), quem)
    // O recurso foi conferido antes, e a recusa da mesa é por ficha (a troca acima, na mesma ficha, passou): a recusa aqui
    // não acontece na prática; se acontecer, a forma fica ligada sem o custo, e a linha diz só que ligou.
    if (pago !== 'recusada') partes.push(...reversaoDaFicha(personagemId, pago))
  }
  const naBatalha: FormaNaBatalha = { cartaoId: forma.id, imagem: null }
  // A forma com duração conta as vezes do dono depois desta, como a ligada na vez (`fimDaVezDasMecanicas` desliga no fim da última).
  const vezes = duracaoDaForma(forma)
  const carta = turnos.cartas.find((candidata) => candidata.personagemId === personagemId && candidata.bando === undefined)
  if (vezes !== null && carta !== undefined) naBatalha.duracao = { faltam: vezes, ligouNa: chaveDaVez(turnos.rodada, carta.id) }
  const daPeca = formaMontada(forma)?.forma ?? null
  const saidasDoFim = daPeca?.acabaQuando?.saidas
  if (saidasDoFim !== undefined) naBatalha.saidas = saidasDoFim
  let novos: TurnosDaCena = { ...turnos, formas: { ...(turnos.formas ?? {}), [personagemId]: naBatalha } }
  const notas: string[] = []
  const efeitos: EfeitoNovo[] = []
  // M3 (D3): o número fixo ou o atributo da ficha agora (a forma já ligada nela).
  const fichaAgora = mesa.personagens().find((personagem) => personagem.id === personagemId)
  const escudoDaForma = daPeca === null || fichaAgora === undefined ? undefined : escudoDaFormaAoLigar(daPeca, fichaAgora)
  if (escudoDaForma !== undefined) {
    const comEscudo = mexerNaFicha(mesa, personagemId, (atual, sistema) => ajustesDoEscudoDaForma(atual, sistema, escudoDaForma), quem)
    if (comEscudo !== 'recusada') {
      partes.push(...reversaoDaFicha(personagemId, comEscudo))
      notas.push(`Escudo +${escudoDaForma}`)
    }
  }
  // A carta do dono fora do bando (a de quem liga); o dono sem carta (fora da ordem) não tem casa de onde a área parta.
  const aoLigar = daPeca?.aoLigar
  if (aoLigar !== undefined && carta !== undefined) {
    const depois = mesa.personagens().find((personagem) => personagem.id === personagemId)
    const origem = `${depois === undefined ? forma.nome : nomeNaBatalha(depois, forma, 'A forma')} (ao ligar)`
    const area = efeitoDaFormaEmVolta(mesa, novos, { tokenId: carta.tokenId, personagemId }, aoLigar, { origem, quem, casasEntre })
    partes.push(...area.partes)
    novos = area.turnos
    efeitos.push(...area.efeitos)
    notas.push(area.texto)
  }
  return { turnos: novos, partes, notas, efeitos }
}
