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
import { lerInvocacao, novoIdDeInvocacao, pedirInvocacao } from '../../lib/batalha/invocacao'
import { tecnicasDe } from '../../lib/batalha/leituraDaFicha'
import type { MesaDaBatalha } from '../../lib/batalha/mesa'
import type { Reversao } from '../../lib/batalha/registro'
import { ativarForma, duracaoDaForma } from '../../lib/batalha/transformacao'
import type { AutorDaAcao, TurnosDaCena } from '../../lib/batalha/turnos'
import { nomeNaBatalha, revelacaoAoUsar } from '../../lib/habilidadeOculta'
import { pecasDoCartao } from '../../lib/batalha/mecanica/leitura'
import type { CartaoDaFicha, Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { quemNaFicha } from './cena'
import { mexerNaFicha, reversaoDaFicha, trocarFicha } from './naMesa'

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
 * A forma ligada: os turnos com ela e as partes do Desfazer. `pagar` = o gatilho sem o "de graça": a forma "Ligar e manter"
 * com custo cobra ao ligar, como na vez (sem o recurso, não liga). `null` = não ligou (já ligada, sem o recurso, ou a mesa
 * recusou a ficha).
 */
export function ligarFormaPeloGatilho(mesa: MesaDaBatalha, turnos: TurnosDaCena, personagemId: string, forma: CartaoDaFicha, quem: string, pagar: boolean): { turnos: TurnosDaCena; partes: Reversao[] } | null {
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
  return { turnos: { ...turnos, formas: { ...(turnos.formas ?? {}), [personagemId]: naBatalha } }, partes }
}
