/**
 * A fatia da QUEDA da store da batalha One Piece (a peça "De pé", 28/12/2026): a resposta de quem caiu a 0 ("Ativar X" ou
 * "Cair"), a cobrança no começo de cada vez dele e o fim dos turnos. Tudo numa linha com Desfazer. A regra pura mora em
 * `lib/batalha/queda.ts`; quem ainda não caiu e quem pode responder, em `doNucleo/quedasDaCena.ts`.
 *
 * O preço da entrada é o Custo da técnica, mais o que a peça pede ao ativar (dado, atributo). O que falha já foi pago.
 */
import { chaveDaVez, combateVazio, type CombateDoPersonagem, type DePeNoSelo, type RespostaDaQueda, type SeloDaBatalha } from '../../lib/batalha/combate'
import { derrubadosNaBatalha } from '../../lib/batalha/derrubados'
import { efeitosDosTestes } from '../../lib/batalha/efeitoDoTeste'
import { ajustesDoCusto, depoisDaTecnica, textosComOsTrechos } from '../../lib/batalha/golpe'
import { comBandosEmDia } from '../../lib/batalha/invocacao'
import { temCondicao } from '../../lib/batalha/mecanica/pecas'
import { bonusDaBatalhaNaCena } from '../../lib/batalha/passivaEnquanto'
import {
  atributosDaQueda,
  cansaNaQueda,
  cobrarAQueda,
  custoNaQueda,
  escapouDaQueda,
  esgotadoCom,
  motivoDeNaoPagarAQueda,
  NOME_DO_ESGOTADO,
  perguntasDaQueda,
  quedaDeVerdade,
  quedaResolvida,
  seloDePeDe,
  seloDePeNovo,
  tecnicasDaQueda,
  testeDaQueda,
  textoDoDado,
  type CobrancaDaQueda,
  type DadoDaQueda,
  type TecnicaDaQueda,
} from '../../lib/batalha/queda'
import { ajusteDoRecurso, numeroDoRecurso } from '../../lib/batalha/recursosDaBatalha'
import type { Reversao } from '../../lib/batalha/registro'
import { portaoDosRequisitos } from '../../lib/batalha/requisitos/portao'
import { comSeloNovo, novoIdDeSelo } from '../../lib/batalha/selos'
import { formaDaFicha, formaEhOverload, usosDaForma } from '../../lib/batalha/transformacao'
import type { AutorDaAcao, CartaDaOrdem, QuedaNaBatalha, TurnosDaCena } from '../../lib/batalha/turnos'
import { nomeNaBatalha } from '../../lib/habilidadeOculta'
import type { CartaoDaFicha, Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../../lib/vidaDaFicha'
import { comEfeitos, comMudanca, MESTRE, nomeDoBandoNa, nomeDoTokenNa, quemNaFicha, type EfeitoNovo } from './cena'
import { ligarFormaPeloGatilho } from './formaPeloGatilho'
import type { FormasDaBatalha } from './formas'
import { gastarOsRequisitos } from './gastosDosRequisitos'
import { mexerNaFicha, reversaoDaFicha, semOsCaidos, textoDosQueSairam } from './naMesa'
import type { NucleoDaBatalha } from './nucleo'
import type { BatalhaDaCena, BatalhaState } from './tipos'

/** Quem está na queda: a ficha e a carta dela na ordem. */
interface QuemCai {
  personagemId: string
  tokenId: string
}

/** A linha em obra: cada passo soma os turnos, as partes do Desfazer e o que a tela toca. */
interface Obra {
  sceneKey: string
  novos: TurnosDaCena
  partes: Reversao[]
  efeitos: EfeitoNovo[]
  /** O nome que vai no histórico da ficha. */
  quem: string
}

/** A vez que passou, como o `comecarAVez` a conta. */
export interface VezNaQueda {
  /** As quedas de antes de a vez andar e dos "Não reagiu" da virada: a pergunta só vence se já esperava na vez que acabou, nunca a que a virada abriu. */
  esperavam: TurnosDaCena['quedas']
  sai: CartaDaOrdem | null
  entra: CartaDaOrdem | null
}

/** O uso da forma na batalha: o dos "Usos por batalha", o Overload e o SP gasto, como o Ativar da vez os conta (`gastosDoAtivar`). */
function depoisDaForma(combate: CombateDoPersonagem, forma: CartaoDaFicha, gastouSp: boolean): CombateDoPersonagem {
  return {
    ...combate,
    ...(usosDaForma(forma) === null ? {} : { usos: { ...combate.usos, [forma.id]: (combate.usos[forma.id] ?? 0) + 1 } }),
    ...(formaEhOverload(forma) ? { overload: true } : {}),
    ...(gastouSp ? { gastouSp: true } : {}),
  }
}

/** A queda presa ao núcleo da store e às formas (a da técnica desliga junto com ele). */
export function criarQueda(nucleo: NucleoDaBatalha, { cansarNoOverload, desligarAForma }: Pick<FormasDaBatalha, 'cansarNoOverload' | 'desligarAForma'>) {
  const { mesa, deps, mesaDoRpg, cenaDe, gravarCena, avisarQuemCaiu, recusarAcao, revelarAoUsar, ocultoParaQuemPede, rastrear, anotarAcao, casasNaCena, quedas, premioDaQueda } = nucleo

  const fichaDe = (personagemId: string): Personagem | undefined => mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)

  const vidaDe = (personagemId: string): number => {
    const recurso = recursoDeVida(mesaDoRpg().sistema)
    const ficha = fichaDe(personagemId)
    return (recurso === null || ficha === undefined ? null : vidaDoPersonagem(ficha, recurso))?.atual ?? 0
  }

  /** A vida vai ao número (até o máximo da ficha). */
  const porAVida = (obra: Obra, { personagemId }: QuemCai, valor: number): void => {
    const feito = mexerNaFicha(
      mesa,
      personagemId,
      (atual, sistema) => {
        const recurso = recursoDeVida(sistema)
        const vida = recurso === null ? null : vidaDoPersonagem(atual, recurso)
        return recurso === null || vida === null || vida.atual === Math.min(valor, vida.maximo) ? [] : [{ parte: 'recurso', chave: recurso.id, valor: Math.min(valor, vida.maximo) }]
      },
      obra.quem,
    )
    if (feito !== 'recusada') obra.partes.push(...reversaoDaFicha(personagemId, feito))
  }

  const porAQueda = (obra: Obra, { personagemId }: QuemCai, antes: QuedaNaBatalha, depois: QuedaNaBatalha): void => {
    obra.partes.push({ tipo: 'queda', personagemId, antes, segue: true })
    obra.novos = { ...obra.novos, quedas: { ...(obra.novos.quedas ?? {}), [personagemId]: depois } }
  }

  /** O que a cobrança tirou sai da ficha: o SP, o atributo (o selo "Esgotado") e o dado na tela de todos. */
  const pagar = (obra: Obra, quem: QuemCai, cobranca: CobrancaDaQueda, tecnica: { cartaoId: string; origem: string }): void => {
    if (cobranca.sp > 0) {
      const { sp } = cobranca
      const feito = mexerNaFicha(
        mesa,
        quem.personagemId,
        (atual, sistema) => {
          const ajuste = ajusteDoRecurso(atual, sistema, 'sp', -sp)
          return ajuste === null ? [] : [ajuste]
        },
        obra.quem,
      )
      if (feito !== 'recusada') obra.partes.push(...reversaoDaFicha(quem.personagemId, feito))
    }
    if (cobranca.perde !== null) {
      const selos = obra.novos.selos ?? []
      const antes = selos.find((selo) => selo.tokenId === quem.tokenId && selo.nome === NOME_DO_ESGOTADO && selo.cartaoId === tecnica.cartaoId)
      const esgotado = esgotadoCom(antes, cobranca.perde, { tokenId: quem.tokenId, ...tecnica }, obra.novos, novoIdDeSelo())
      const novos = antes === undefined ? comSeloNovo(selos, esgotado) : selos.map((selo) => (selo.id === antes.id ? esgotado : selo))
      if (novos !== null) {
        obra.partes.push(antes === undefined ? { tipo: 'selo', seloId: esgotado.id, antes: null } : { tipo: 'selo', seloId: antes.id, antes, editado: true })
        obra.novos = { ...obra.novos, selos: novos }
      }
    }
    if (cobranca.dado !== null) obra.efeitos.push(...efeitosDosTestes('dePe', [testeDaQueda(cobranca.dado, quem.tokenId)]))
  }

  /** O selo "De pé" sai nesta linha: o Desfazer dela o devolve junto com a queda. */
  const tirarOSelo = (obra: Obra, { tokenId }: QuemCai): void => {
    const selo = (obra.novos.selos ?? []).find((candidato) => candidato.tokenId === tokenId && candidato.dePe !== undefined)
    if (selo === undefined) return
    obra.partes.push({ tipo: 'selo', seloId: selo.id, antes: selo })
    obra.novos = { ...obra.novos, selos: (obra.novos.selos ?? []).filter((candidato) => candidato.id !== selo.id) }
    obra.efeitos.push({ tipo: 'selo', tokenId, nome: selo.nome, acabou: true })
  }

  /**
   * Cai de verdade: a vida vai a 0, o selo sai, a forma da técnica desliga, os invocados que somem com o dono somem, e o
   * prêmio de quem o derrubou sai agora. Devolve o que a linha diz a mais.
   */
  const cairDeVerdade = (obra: Obra, quem: QuemCai, antes: QuedaNaBatalha, cartaoId: string | undefined): string => {
    const { sistema } = mesaDoRpg()
    let nota = ''
    porAVida(obra, quem, 0)
    tirarOSelo(obra, quem)
    porAQueda(obra, quem, antes, quedaDeVerdade(antes))
    if (cartaoId !== undefined && obra.novos.formas?.[quem.personagemId]?.cartaoId === cartaoId) {
      const ficha = fichaDe(quem.personagemId)
      const forma = ficha === undefined || sistema === null ? null : formaDaFicha(ficha, sistema, cartaoId)
      const desligada = desligarAForma(obra.sceneKey, quem.personagemId, quem.tokenId, cartaoId, forma !== null && formaEhOverload(forma), obra.novos, obra.quem)
      if (desligada !== null) {
        obra.partes.push(...desligada.partes)
        obra.novos = desligada.turnos
        obra.efeitos.push(...(desligada.efeitos ?? []))
        nota = desligada.nota ?? ''
      }
    }
    const premio = premioDaQueda(obra.novos, quem, antes.porQuem)
    obra.partes.push(...premio.partes)
    obra.novos = premio.turnos
    const sairam = semOsCaidos(mesa, obra.sceneKey, obra.novos)
    if (sairam.partes.length > 0) {
      obra.partes.push(...sairam.partes)
      obra.novos = comBandosEmDia(sairam.turnos, nomeDoBandoNa(sairam.turnos, mesaDoRpg().personagens))
      nota = `${nota}${textoDosQueSairam(sairam.nomes)}`
    }
    return nota
  }

  /** O Overload cansa também na queda, pela função de todo Overload, passe ou não no dado (`cansaNaQueda`). */
  const cansar = (obra: Obra, quem: QuemCai, tecnica: TecnicaDaQueda, personagem: Personagem, sistema: SistemaDeRpg): void => {
    const cansado = cansaNaQueda(tecnica, personagem, sistema) ? cansarNoOverload(quem.personagemId, quem.tokenId, obra.novos) : null
    if (cansado === null) return
    obra.partes.push(...cansado.partes)
    obra.novos = cansado.turnos
  }

  /**
   * Grava a linha. `detalhe` (o preço e o dado) é da ficha: no NPC, o preço só o mestre lê. O `dado` todos leem, como nos
   * outros testes de NPC: ele já rolou na tela de quem vê a ficha.
   */
  const gravar = (obra: Obra, quem: QuemCai, autor: AutorDaAcao, linha: { texto: string; detalhe?: string; dado?: DadoDaQueda | null }): void => {
    const cena = cenaDe(obra.sceneKey)
    if (cena === undefined) return
    // A cobrança que passou não muda a queda, mas veio dela: a marca faz o Desfazer do golpe que a derrubou levá-la junto.
    if (!obra.partes.some((parte) => parte.tipo === 'queda' && parte.personagemId === quem.personagemId)) obra.partes.push({ tipo: 'queda', personagemId: quem.personagemId, segue: true })
    const detalhe = linha.detalhe === undefined || linha.detalhe === '' ? '' : ` (${linha.detalhe})`
    const secreto = detalhe !== '' && fichaDe(quem.personagemId)?.tipo === 'npc'
    const textos = textosComOsTrechos(`${linha.texto}${detalhe}`, secreto ? [{ trecho: detalhe, publico: linha.dado === undefined || linha.dado === null ? '' : ` (${textoDoDado(linha.dado)})`, de: quem.personagemId }] : [])
    gravarCena(obra.sceneKey, {
      ...comMudanca(cena, obra.novos, { ...textos, tipo: 'habilidade', autor, tokenIds: [quem.tokenId], personagemIds: [quem.personagemId], reversao: { tipo: 'composta', partes: obra.partes } }),
      efeitos: comEfeitos(cena.efeitos, obra.efeitos),
    })
  }

  const obraNova = (sceneKey: string, turnos: TurnosDaCena, autor: AutorDaAcao): Obra => ({ sceneKey, novos: turnos, partes: [], efeitos: [], quem: quemNaFicha(autor) })

  const nomeDe = (turnos: TurnosDaCena, tokenId: string): string => nomeDoTokenNa(turnos, mesaDoRpg().personagens)(tokenId)

  /** Cai numa linha própria: a resposta "Cair", a pergunta sem resposta, o tempo que acabou, a condição que faltou. */
  const cairNaLinha = (obra: Obra, quem: QuemCai, antes: QuedaNaBatalha, autor: AutorDaAcao, linha: { porque: string; detalhe?: string; dado?: DadoDaQueda | null; cartaoId?: string }): void => {
    const nota = cairDeVerdade(obra, quem, antes, linha.cartaoId)
    gravar(obra, quem, autor, { texto: `${nomeDe(obra.novos, quem.tokenId)} ${linha.porque}${nota}`, ...(linha.detalhe === undefined ? {} : { detalhe: linha.detalhe }), ...(linha.dado === undefined ? {} : { dado: linha.dado }) })
    avisarQuemCaiu(obra.sceneKey, autor)
  }

  /** O custo, os requisitos que gastam, o uso e o Overload. `null` = a mesa recusou, e o que já saiu voltou. */
  const pagarATecnica = (obra: Obra, cena: BatalhaDaCena, quem: QuemCai, tecnica: TecnicaDaQueda, sistema: SistemaDeRpg, autor: AutorDaAcao): string[] | null => {
    const { cartao, leitura } = tecnica
    const { personagemId, tokenId } = quem
    const ficha = fichaDe(personagemId)
    const carta = obra.novos.cartas.find((candidata) => candidata.tokenId === tokenId && candidata.personagemId === personagemId)
    if (ficha === undefined || carta === undefined) return null
    const custo = custoNaQueda(leitura.custo)
    const custoEmSp = custo.tipo === 'valor' && custo.recurso === 'sp' ? custo.valor : 0
    const portao = portaoDosRequisitos(cartao.requisitos, 'usar', { ...quedas.contextoNaQueda(obra.sceneKey, obra.novos, ficha, sistema, carta), custoEmSp }, {}, autor.tipo === 'mestre')
    const avaliacao = portao.tipo === 'livre' ? null : portao.avaliacao
    // O requisito já foi julgado na queda, e o que pergunta na hora (a declaração, o aliado, o mestre) não tem tela aqui: só
    // recusa o que se paga e não dá mais para pagar.
    if (avaliacao?.faltas.some(({ peca }) => 'gasta' in peca) === true) return null
    const pago = custo.tipo === 'nada' ? [] : mexerNaFicha(mesa, personagemId, (atual, sistemaDaMesa) => ajustesDoCusto(atual, sistemaDaMesa, custo), obra.quem)
    if (pago === 'recusada') return null
    const doCusto = reversaoDaFicha(personagemId, pago)
    obra.partes.push(...doCusto)
    const gastos = gastarOsRequisitos(mesa, obra.sceneKey, personagemId, tokenId, obra.novos, avaliacao?.gastos ?? [], autor)
    if (gastos === 'recusada') {
      recusarAcao(obra.sceneKey, cena, obra.partes, autor)
      return null
    }
    obra.partes.push(...gastos.partes)
    obra.novos = gastos.turnos
    const antes = obra.novos.combate?.[personagemId]
    const forma = formaDaFicha(ficha, sistema, cartao.id)
    const base = antes ?? combateVazio()
    const depois = forma === null ? depoisDaTecnica(base, { cartao, tempo: leitura.tempo, overload: leitura.overload, custo }) : depoisDaForma(base, forma, custoEmSp > 0)
    obra.partes.push({ tipo: 'combate', personagemId, antes: antes ?? null, depois })
    obra.novos = { ...obra.novos, combate: { ...(obra.novos.combate ?? {}), [personagemId]: depois } }
    const anotada = anotarAcao(obra.novos, personagemId, { tipo: 'reacao', cartaoId: cartao.id, nome: cartao.nome }, null)
    obra.partes.push(...anotada.partes)
    const rastreado = rastrear(obra.sceneKey, anotada.turnos, [], [...doCusto, ...gastos.partes])
    obra.partes.push(...rastreado.partes)
    obra.novos = rastreado.turnos
    const doPreco = custo.tipo === 'valor' && custo.valor > 0 ? [`pagou ${custo.valor} ${custo.recurso.toUpperCase()}`] : []
    return gastos.texto === null ? doPreco : [...doPreco, gastos.texto]
  }

  /**
   * A forma da mesma técnica liga junto, e dura os turnos de pé (`duracaoDaForma`): a conta começa na vez de agora. Sem
   * forma, o corte de tela da transformação toca igual, com o nome da técnica e "De pé" em cima: diz a todos quem se levantou.
   */
  const ligarAForma = (obra: Obra, quem: QuemCai, tecnica: TecnicaDaQueda, sistema: SistemaDeRpg, nomeDaTecnica: string): string => {
    const ficha = fichaDe(quem.personagemId)
    const forma = ficha === undefined ? null : formaDaFicha(ficha, sistema, tecnica.cartao.id)
    obra.efeitos.push({ tipo: 'transformacao', tokenId: quem.tokenId, forma: nomeDaTecnica, imagem: forma?.imagem ?? null, ...(forma === null ? { dePe: true } : {}) })
    if (ficha === undefined || forma === null || ficha.cartoesAtivos.includes(forma.id)) return ''
    const ligada = ligarFormaPeloGatilho(mesa, obra.novos, quem.personagemId, forma, { quem: obra.quem, pagar: false, casasEntre: casasNaCena(obra.sceneKey) })
    if (ligada === null) return ''
    obra.partes.push(...ligada.partes)
    obra.novos = ligada.turnos
    obra.efeitos.push(...ligada.efeitos)
    const naBatalha = obra.novos.formas?.[quem.personagemId]
    if (naBatalha?.duracao !== undefined) {
      const { rodada, vez } = obra.novos
      const contaDaqui = { ...naBatalha, imagem: forma.imagem, duracao: { ...naBatalha.duracao, ligouNa: chaveDaVez(rodada, vez ?? '') } }
      obra.novos = { ...obra.novos, formas: { ...(obra.novos.formas ?? {}), [quem.personagemId]: contaDaqui } }
    }
    return ligada.notas.length === 0 ? '' : ` · ${ligada.notas.join(' · ')}`
  }

  const ativar = (sceneKey: string, cena: BatalhaDaCena, quem: QuemCai, antes: QuedaNaBatalha, cartaoId: string, autor: AutorDaAcao): boolean => {
    const { sistema } = mesaDoRpg()
    const personagem = fichaDe(quem.personagemId)
    const { turnos } = cena
    const carta = turnos.cartas.find((candidata) => candidata.tokenId === quem.tokenId && candidata.personagemId === quem.personagemId)
    if (sistema === null || personagem === undefined || carta === undefined) return false
    // As técnicas são as da hora da queda (`tecnicas`): o aliado que andou depois não fecha a porta que a pergunta mostrou.
    const tecnica = !(antes.tecnicas ?? []).includes(cartaoId) || ocultoParaQuemPede(autor, personagem, cartaoId) ? undefined : tecnicasDaQueda(personagem, sistema, turnos.combate?.[personagem.id]).find((candidata) => candidata.cartao.id === cartaoId)
    if (tecnica === undefined) return false
    const atributosDeAgora = (deTurnos: TurnosDaCena, ficha: Personagem) => atributosDaQueda(ficha, sistema, bonusDaBatalhaNaCena(deTurnos, quem.tokenId, ficha, sistema))
    if (motivoDeNaoPagarAQueda(tecnica, personagem, sistema, turnos.combate?.[personagem.id], atributosDeAgora(turnos, personagem)) !== null) return false
    // Cabe mais um selo? Sem lugar para o "De pé", ativar cobraria à toa.
    if (comSeloNovo(turnos.selos, seloDePeNovo(tecnica.peca, { tokenId: quem.tokenId, cartaoId, origem: '', derrubados: 0 }, turnos, '')) === null) return false
    const obra = obraNova(sceneKey, turnos, autor)
    const pago = pagarATecnica(obra, cena, quem, tecnica, sistema, autor)
    if (pago === null) return false
    const nomeDaTecnica = nomeNaBatalha(personagem, tecnica.cartao, 'a técnica')
    const daTecnica = { cartaoId, origem: nomeDaTecnica }
    const { peca } = tecnica
    const fichaPaga = fichaDe(quem.personagemId) ?? personagem
    const cobranca = cobrarAQueda(peca.entrada, { sp: numeroDoRecurso(fichaPaga, sistema, 'sp'), rolagens: 0, atributos: atributosDeAgora(obra.novos, fichaPaga), rolarD20: deps.rolarD20 })
    pagar(obra, quem, cobranca, daTecnica)
    const detalhe = [...pago, ...cobranca.textos].join('; ')
    if (!cobranca.passou) {
      cansar(obra, quem, tecnica, personagem, sistema)
      cairNaLinha(obra, quem, antes, autor, { porque: `caiu e tentou ${nomeDaTecnica}, mas não aguentou`, detalhe, dado: cobranca.dado })
      return true
    }
    const daForma = ligarAForma(obra, quem, tecnica, sistema, nomeDaTecnica)
    porAVida(obra, quem, peca.vida)
    const selo = seloDePeNovo(peca, { tokenId: quem.tokenId, ...daTecnica, derrubados: derrubadosNaBatalha(obra.novos.combate?.[quem.personagemId]), ...(peca.curado ? { livreAcimaDe: peca.vida } : {}) }, obra.novos, novoIdDeSelo())
    const selos = comSeloNovo(obra.novos.selos, selo)
    if (selos === null) {
      recusarAcao(sceneKey, cena, obra.partes, autor)
      return false
    }
    obra.partes.push({ tipo: 'selo', seloId: selo.id, antes: null })
    obra.novos = { ...obra.novos, selos }
    cansar(obra, quem, tecnica, personagem, sistema)
    const { tecnicas: _tecnicas, ...semAPergunta } = antes
    porAQueda(obra, quem, antes, { ...semAPergunta, fase: 'dePe' })
    const turnosDePe = peca.turnos === 1 ? '1 turno' : `${peca.turnos} turnos`
    gravar(obra, quem, autor, { texto: `${nomeDe(turnos, quem.tokenId)} caiu, usa ${nomeDaTecnica} e fica ${turnosDePe} de pé${daForma}`, detalhe, dado: cobranca.dado })
    revelarAoUsar(quem.personagemId, cartaoId)
    avisarQuemCaiu(sceneKey, autor)
    return true
  }

  const responderQueda = (sceneKey: string, autor: AutorDaAcao, pedido: RespostaDaQueda): boolean => {
    const cena = cenaDe(sceneKey)
    const achada = cena === undefined ? undefined : perguntasDaQueda(cena.turnos).find(({ queda }) => queda.tokenId === pedido.tokenId)
    if (cena === undefined || achada === undefined) return false
    const { personagemId, queda: antes } = achada
    const quem: QuemCai = { personagemId, tokenId: pedido.tokenId }
    if (pedido.cartaoId !== null) return ativar(sceneKey, cena, quem, antes, pedido.cartaoId, autor)
    cairNaLinha(obraNova(sceneKey, cena.turnos, autor), quem, antes, autor, { porque: 'caiu' })
    return true
  }

  /** Muda o selo "De pé" no lugar, com a volta nas partes. */
  const comOSelo = (obra: Obra, selo: SeloDaBatalha, dePe: DePeNoSelo): void => {
    obra.partes.push({ tipo: 'selo', seloId: selo.id, antes: selo, editado: true })
    obra.novos = { ...obra.novos, selos: (obra.novos.selos ?? []).map((candidato) => (candidato.id === selo.id ? { ...selo, dePe } : candidato)) }
  }

  /**
   * O fim da vez dele: a pergunta que já esperava vence, o "derrubar alguém" é julgado, e o tempo de pé que acabou o deixa
   * vivo (curado, ou com o "fica com N de vida") ou o derruba. O selo que chegou ao fim segura até aqui (`fim`) e sai na
   * linha que diz como acabou. Devolve o que mudou sem linha própria.
   */
  const fimDaVez = (sceneKey: string, { esperavam, sai }: VezNaQueda): Reversao[] => {
    const cena = cenaDe(sceneKey)
    if (cena === undefined || sai === null || sai.personagemId === null || sai.bando !== undefined) return []
    const quem: QuemCai = { personagemId: sai.personagemId, tokenId: sai.tokenId }
    const queda = cena.turnos.quedas?.[quem.personagemId]
    if (queda === undefined) return []
    const obra = obraNova(sceneKey, cena.turnos, MESTRE)
    if (queda.fase === 'pergunta') {
      if (esperavam?.[quem.personagemId]?.fase === 'pergunta') cairNaLinha(obra, quem, queda, MESTRE, { porque: 'não respondeu até o fim da vez e caiu' })
      return []
    }
    const selo = seloDePeDe(cena.turnos.selos, quem.tokenId)
    if (selo === null || queda.fase !== 'dePe') return []
    const { dePe } = selo
    const vida = vidaDe(quem.personagemId)
    const escapou = escapouDaQueda(dePe, vida)
    const daTecnica = selo.cartaoId === undefined ? {} : { cartaoId: selo.cartaoId }
    if (dePe.deve === true && !escapou && derrubadosNaBatalha(cena.turnos.combate?.[quem.personagemId]) <= dePe.derrubadosAntes) {
      cairNaLinha(obra, quem, queda, MESTRE, { porque: 'não derrubou ninguém na própria vez e caiu', ...daTecnica })
      return []
    }
    if (dePe.fim !== true) {
      if (dePe.deve !== true) return []
      const { deve: _deve, ...pago } = dePe
      comOSelo(obra, selo, pago)
      gravarCena(sceneKey, { ...cena, turnos: obra.novos, turnosRev: cena.turnosRev + 1 })
      return obra.partes
    }
    const { aoAcabar } = dePe.peca
    if (!escapou && aoAcabar === 0) {
      cairNaLinha(obra, quem, queda, MESTRE, { porque: 'chegou ao fim dos turnos de pé e caiu', ...daTecnica })
      return []
    }
    tirarOSelo(obra, quem)
    if (!escapou) porAVida(obra, quem, Math.max(vida, aoAcabar))
    porAQueda(obra, quem, queda, quedaResolvida(queda))
    const nome = nomeDe(cena.turnos, quem.tokenId)
    gravar(obra, quem, MESTRE, escapou ? { texto: `${nome}: os turnos de pé acabaram` } : { texto: `${nome} aguentou até o fim e segue de pé`, detalhe: `${vidaDe(quem.personagemId)} de vida` })
    return []
  }

  /** O começo da vez de quem está de pé: paga o turno, ou cai. Uma vez por vez da carta (o "Dar a vez" repetido não cobra de novo). */
  const comecoDaVez = (sceneKey: string, entra: CartaDaOrdem | null): void => {
    const cena = cenaDe(sceneKey)
    const { sistema } = mesaDoRpg()
    if (cena === undefined || sistema === null || entra === null || entra.personagemId === null || entra.bando !== undefined) return
    const quem: QuemCai = { personagemId: entra.personagemId, tokenId: entra.tokenId }
    const { turnos } = cena
    const selo = seloDePeDe(turnos.selos, quem.tokenId)
    const queda = turnos.quedas?.[quem.personagemId]
    const personagem = fichaDe(quem.personagemId)
    const nestaVez = chaveDaVez(turnos.rodada, entra.id)
    if (selo === null || queda === undefined || personagem === undefined || selo.dePe.cobrouEm === nestaVez) return
    const { peca, rolagens } = selo.dePe
    if (!temCondicao(peca.cadaTurno) || escapouDaQueda(selo.dePe, vidaDe(quem.personagemId))) return
    const cobranca = cobrarAQueda(peca.cadaTurno, { sp: numeroDoRecurso(personagem, sistema, 'sp'), rolagens, atributos: atributosDaQueda(personagem, sistema, bonusDaBatalhaNaCena(turnos, quem.tokenId, personagem, sistema)), rolarD20: deps.rolarD20 })
    const obra = obraNova(sceneKey, turnos, MESTRE)
    const cartaoId = selo.cartaoId ?? ''
    pagar(obra, quem, cobranca, { cartaoId, origem: selo.origem ?? '' })
    const detalhe = cobranca.textos.join('; ')
    if (!cobranca.passou) {
      cairNaLinha(obra, quem, queda, MESTRE, { porque: 'não aguentou ficar de pé e caiu', detalhe, dado: cobranca.dado, cartaoId })
      return
    }
    const { deve: _deve, fim: _fim, ...base } = selo.dePe
    comOSelo(obra, selo, { ...base, rolagens: rolagens + (cobranca.dado === null ? 0 : 1), cobrouEm: nestaVez, derrubadosAntes: derrubadosNaBatalha(turnos.combate?.[quem.personagemId]), ...(cobranca.deve ? { deve: true } : {}) })
    const falta = cobranca.deve ? ' · precisa derrubar alguém nesta vez' : ''
    gravar(obra, quem, MESTRE, { texto: `${nomeDe(turnos, quem.tokenId)} segue de pé${falta}`, detalhe, dado: cobranca.dado })
  }

  /** A troca de vez: quem sai fecha a conta dele, quem entra paga o turno. Devolve o que vai no Desfazer da vez, sem linha. */
  const quedasNaVez = (sceneKey: string, vez: VezNaQueda): Reversao[] => {
    const partes = fimDaVez(sceneKey, vez)
    comecoDaVez(sceneKey, vez.entra)
    return partes
  }

  const acoes: Pick<BatalhaState, 'responderQueda'> = { responderQueda }
  return { quedasNaVez, acoes }
}

/** O que `criarQueda` devolve. */
export type QuedaDaBatalha = ReturnType<typeof criarQueda>
