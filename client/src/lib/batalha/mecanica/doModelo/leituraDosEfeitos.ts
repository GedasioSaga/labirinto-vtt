import { CASAS_DO_INVOCADO_MAX, CASAS_DO_MOVER_MAX, CHAVES_DA_CONDICAO_DA_PECA, CHAVES_DO_PEDIDO_DA_CONDICAO, type CondicaoDaPeca, lerEscolhaDaPeca, lerPedidoDaCondicao, type PedidoDaCondicaoPosta } from '../pecas'
import { DANO_MAX, MODS_POR_SELO_MAX, NOME_DO_GOLPE_MAX, NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX } from '../../combate'
import { gatilhoLido } from '../../../itens/pecasDoItem'
// Condições personalizáveis (E2): só funções (nenhuma chamada no topo do módulo), então o ciclo condicoes ↔ mecanica não pesa na carga.
import { lerAjusteDaCondicao } from '../../../condicoes/leitura'
import { lerCondicaoNaHabilidade } from '../../../condicoes/variacao'
import { aindaNaoRoda, curaPelaParte, inteiro, LADOS_DO_EFEITO, lista, nomeDoSeloDoEfeito, numero, numeroSimples, PecaTorta, porcentoDaCura, registro, soChaves, texto, torta, umDe } from './leitor'
import { type AcaoForaDaVez, type AlcanceDoSelo, type AlvoDaMecanica, type ArmadilhaDaZona, ATRIBUTO_MAX, type BandoDoErguido, CASAS_MAX, centroDaArea, CURAS_NO_ALVO_MAX, DANO_CONTRA_O_SELO_MAX, DISPAROS_DA_ARMADILHA_MAX, type DrenoNoFimDaVez, type Efeito, EFEITOS_QUE_AINDA_NAO_RODAM, type MecanicaV2, type ModDaPeca, NOMES_QUE_TIRA_MAX, type PegaDaZonaDaMecanica, PEGAS_DA_ZONA_MAX, type PorTurnoDoSelo, type QuemOAlvoPega, type RegraDoSelo, RODADAS_DA_ZONA_MAX, SELOS_NO_GOLPE_MAX, testeRolado, TEXTO_A_MAO_MAX, VALES_DO_ALCANCE, type VoltaDoReviver } from './tipos'
import { testeDoTipo } from './leituraDaReacaoEDoTipo'

/** A leitura dos efeitos (selo, mover, zona, reviver, fora da vez...) e as conferências que cruzam efeito, alvo e teste. */

/** Versão 7 (D6): as pilhas, a força e o "só o nome" da condição posta, pelo leitor das peças (`lerPedidoDaCondicao`). */
function pedidoNaCondicao(peca: Record<string, unknown>, onde: string): PedidoDaCondicaoPosta {
  const lido = lerPedidoDaCondicao(peca, onde)
  return lido.ok ? lido.pedido : torta(lido.motivo)
}

/** E3: a condição que o puxado ganha ao chegar colado (o nome e os turnos, como na peça). Versão 7: com o pedido. */
function condicaoAoChegar(valor: unknown, onde: string): CondicaoDaPeca {
  const ondeDela = `${onde} (condição ao chegar colado)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, CHAVES_DA_CONDICAO_DA_PECA, ondeDela)
  return { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${ondeDela} (nome)`), turnos: inteiro(peca.turnos, 1, TURNOS_DO_SELO_MAX, `${ondeDela} (turnos)`), ...pedidoEAjusteNaCondicao(peca, ondeDela) }
}

/** LC-2 (nº 5): o pedido e o "Ajustar" da condição posta (a da zona e a do puxão), pelos leitores das peças. LC-3c: e a criada (`propria`). */
function pedidoEAjusteNaCondicao(peca: Record<string, unknown>, onde: string): PedidoDaCondicaoPosta & Pick<CondicaoDaPeca, 'ajuste' | 'propria'> {
  const pedido = pedidoNaCondicao(peca, onde)
  const escolha = lerEscolhaDaPeca(peca, pedido, onde)
  if (!escolha.ok) torta(escolha.motivo)
  return { ...pedido, ...escolha.escolha }
}

/** E3: o Mover (quem anda, para onde, quantas casas, o teste, a colisão e a condição do puxão). */
function moverLido(peca: Record<string, unknown>, onde: string): Extract<Efeito, { tipo: 'mover' }> {
  soChaves(peca, ['tipo', 'quem', 'rumo', 'casas', 'teste', 'colisao', 'aoChegarColado', 'ate', 'pelo', 'metal', 'de'], onde)
  const quem = umDe(peca.quem ?? 'alvo', ['alvo', 'quemUsa'] as const, `${onde} (quem anda)`)
  const rumo = umDe(peca.rumo, ['longe', 'perto'] as const, `${onde} (para longe ou para perto)`)
  const lido: Extract<Efeito, { tipo: 'mover' }> = { tipo: 'mover', quem, rumo, casas: inteiro(peca.casas, 1, CASAS_DO_MOVER_MAX, `${onde} (casas)`) }
  // L7 (MOV): a troca é do alvo (o teste é dele); a casa escolhida é de quem usa; o centro, do alvo que puxa ou empurra.
  if (peca.ate !== undefined) {
    lido.ate = umDe(peca.ate, ['troca', 'casa'] as const, `${onde} (troca de lugar ou casa escolhida)`)
    if (lido.ate === 'troca' && (quem !== 'alvo' || rumo !== 'perto')) torta(`${onde}: na troca de lugar, quem anda é o alvo, "para perto"`)
    if (lido.ate === 'casa' && (quem !== 'quemUsa' || rumo !== 'perto')) torta(`${onde}: até a casa escolhida, quem anda é quem usa, "para perto"`)
  }
  if (peca.pelo !== undefined) {
    if (lido.ate !== 'casa') torta(`${onde}: "pelo chão" só vale até a casa escolhida`)
    lido.pelo = umDe(peca.pelo, ['chao'] as const, `${onde} (pelo chão)`)
  }
  if (peca.metal !== undefined) {
    if (lido.ate !== 'casa') torta(`${onde}: "há metal ali?" só vale até a casa escolhida`)
    if (peca.metal !== true) torta(`${onde}: "há metal ali?" é true ou fica de fora`)
    lido.metal = true
  }
  if (peca.de !== undefined) {
    if (quem !== 'alvo' || lido.ate !== undefined) torta(`${onde}: "a partir do centro da área" só vale no alvo que é puxado ou empurrado`)
    lido.de = umDe(peca.de, ['centro'] as const, `${onde} (a partir do centro da área)`)
  }
  if (peca.teste !== undefined) {
    if (quem === 'quemUsa') torta(`${onde}: o teste é do alvo que é movido`)
    lido.teste = testeDoTipo(peca.teste, onde)
  }
  if (peca.colisao !== undefined) lido.colisao = inteiro(peca.colisao, 1, DANO_MAX, `${onde} (dano ao bater)`)
  if (peca.aoChegarColado !== undefined) {
    if (quem === 'quemUsa' || rumo !== 'perto' || lido.ate !== undefined) torta(`${onde}: a condição ao chegar colado só vale no puxão`)
    lido.aoChegarColado = condicaoAoChegar(peca.aoChegarColado, onde)
  }
  return lido
}

/** E4: uma pega da zona (quem pega, a condição com os turnos e o teste opcional). */
function pegaDaZonaLida(valor: unknown, indice: number, onde: string): PegaDaZonaDaMecanica {
  const ondeDela = `${onde} (pega ${indice + 1})`
  const peca = registro(valor, ondeDela)
  soChaves(peca, ['quem', 'condicao', 'teste'], ondeDela)
  const pega: PegaDaZonaDaMecanica = { quem: umDe(peca.quem, ['inimigos', 'aliados', 'todos'] as const, `${ondeDela} (quem pega)`), condicao: condicaoDaPega(peca.condicao, ondeDela) }
  if (peca.teste !== undefined) pega.teste = testeDoTipo(peca.teste, ondeDela)
  return pega
}

/** E4: a condição da pega (o nome e os turnos, como na peça). Versão 7: com o pedido. */
function condicaoDaPega(valor: unknown, onde: string): CondicaoDaPeca {
  const ondeDela = `${onde} (condição)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, CHAVES_DA_CONDICAO_DA_PECA, ondeDela)
  return { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${ondeDela} (nome)`), turnos: inteiro(peca.turnos, 1, TURNOS_DO_SELO_MAX, `${ondeDela} (turnos)`), ...pedidoEAjusteNaCondicao(peca, ondeDela) }
}

/** E4: a Zona no chão (as rodadas, presa ou não, e 1 ou 2 pegas). */
function zonaLida(peca: Record<string, unknown>, onde: string): Extract<Efeito, { tipo: 'zona' }> {
  soChaves(peca, ['tipo', 'rodadas', 'presa', 'pegas', 'bloqueia', 'armadilha', 'gira', 'paredes'], onde)
  const pegas = lista(peca.pegas, PEGAS_DA_ZONA_MAX, `${onde} (pegas)`).map((pega, indice) => pegaDaZonaLida(pega, indice, onde))
  const bloqueia = peca.bloqueia === undefined ? undefined : umDe(peca.bloqueia, ['passagem', 'visao'] as const, `${onde} (a Muralha barra a passagem, ou a passagem e a visão)`)
  const armadilha = peca.armadilha === undefined ? undefined : armadilhaLida(peca.armadilha, onde)
  // L7 (MUR): a Muralha pode ser só a parede, sem pega. L8 (ARM): e a armadilha, só o dano.
  if (pegas.length === 0 && bloqueia === undefined && armadilha === undefined) torta(`${onde}: a zona precisa de pelo menos uma pega (quem pega qual condição)`)
  const zona: Extract<Efeito, { tipo: 'zona' }> = { tipo: 'zona', rodadas: inteiro(peca.rodadas, 1, RODADAS_DA_ZONA_MAX, `${onde} (rodadas)`), presa: umDe(peca.presa ?? 'chao', ['chao', 'quemUsa'] as const, `${onde} (no chão ou com quem usa)`), pegas }
  if (bloqueia !== undefined) zona.bloqueia = bloqueia
  if (armadilha !== undefined) zona.armadilha = armadilha
  // Versão 17 (Fila 8).
  if (peca.gira !== undefined) {
    if (peca.gira !== true || zona.presa !== 'quemUsa') torta(`${onde}: virar com a ficha só vale na zona presa a quem usa, sim ou ausente`)
    zona.gira = true
  }
  if (peca.paredes !== undefined) {
    if (peca.paredes !== true) torta(`${onde}: parar na parede é sim ou ausente`)
    zona.paredes = true
  }
  return zona
}

/** L8 (ARM): a armadilha da zona (quem pega, os disparos, escondida e o teste para tomar a metade). */
function armadilhaLida(valor: unknown, onde: string): ArmadilhaDaZona {
  const ondeDela = `${onde} (armadilha)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, ['quem', 'disparos', 'escondida', 'teste'], ondeDela)
  const armadilha: ArmadilhaDaZona = { quem: umDe(peca.quem, ['inimigos', 'aliados', 'todos'] as const, `${ondeDela} (quem pega)`), disparos: inteiro(peca.disparos, 1, DISPAROS_DA_ARMADILHA_MAX, `${ondeDela} (disparos)`) }
  if (peca.escondida !== undefined) {
    if (peca.escondida !== true) torta(`${ondeDela}: "escondida" é true ou fica de fora`)
    armadilha.escondida = true
  }
  if (peca.teste !== undefined) armadilha.teste = testeDoTipo(peca.teste, ondeDela)
  return armadilha
}

/** E4: a zona pede a área da técnica (raio, quadrado, linha, cruz, leque); presa a quem usa, só a área em volta dele. Uma por técnica. */
export function conferirZona(efeitos: readonly Efeito[], alvoLido: AlvoDaMecanica): void {
  const zonas = efeitos.filter((item) => item.tipo === 'zona')
  if (zonas.length > 1) torta('mais de uma zona na mesma técnica')
  const zona = zonas[0]
  if (zona === undefined || zona.tipo !== 'zona') return
  const { forma } = alvoLido
  if (forma.tipo === 'um' || forma.tipo === 'varios') torta('a zona é a área da técnica: escolha uma área (raio, quadrado, linha, cruz ou leque)')
  if (zona.presa === 'quemUsa' && centroDaArea(forma) !== null) torta('a zona que anda com quem usa precisa da área em volta dele')
  if (zona.presa === 'quemUsa' && zona.bloqueia !== undefined) torta('a Muralha fica no chão: não anda com quem usa')
  // L8 (ARM): a armadilha é chão em que se pisa: fica no chão e não é parede.
  if (zona.armadilha !== undefined && zona.presa === 'quemUsa') torta('a armadilha fica no chão: não anda com quem usa')
  if (zona.armadilha !== undefined && zona.bloqueia !== undefined) torta('a armadilha não é Muralha: ninguém pisa na parede')
}

/** L7 (MOV): a casa escolhida é o centro da área "em volta de uma casa"; o "a partir do centro" pede uma área. */
export function conferirMover(efeitos: readonly Efeito[], alvoLido: AlvoDaMecanica): void {
  const mover = efeitos.find((item) => item.tipo === 'mover')
  if (mover === undefined || mover.tipo !== 'mover') return
  const { forma } = alvoLido
  if (mover.ate === 'casa' && centroDaArea(forma) !== 'ponto') torta('a casa escolhida do Mover é o centro da área: escolha uma área "em volta de uma casa" (bloco 4)')
  if (mover.de === 'centro' && (forma.tipo === 'um' || forma.tipo === 'varios')) torta('"a partir do centro da área" pede uma área (raio, quadrado, linha, cruz ou leque)')
}

/**
 * As regras do teste rolado com o resto da mecânica: ajuda não testa, e a CD
 * pela Concentração pede a carga, que o dano sem Concentração não gasta.
 */
export function conferirTeste(mecanica: Pick<MecanicaV2, 'teste' | 'alvo' | 'dano'>): void {
  const { teste: lido } = mecanica
  if (!testeRolado(lido)) return
  if (mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si') torta('teste e disputa não valem em aliado nem em quem usa')
  // P3: sem alvo, não há quem teste.
  if (mecanica.alvo.semAlvo === true) torta('sem alvo não há quem teste: o teste é "reage" ou "não erra"')
  if (lido.tipo === 'resistencia' && 'porCarga' in lido.cd && mecanica.dano !== undefined && !mecanica.dano.multiplicadores.concentracao) {
    torta('a CD pela Concentração precisa do dano que multiplica com a Concentração')
  }
}

/**
 * Construtor C5: o "tira X por vez" do selo, só fixo e direto (o HP pelo
 * lembrete "Aplicar" do mestre). Fase 5: o SP tirado no fim da vez (com o
 * `paraQuemUsa`, o dreno das Chamas Celestes) e o `sinal: 'da'` (regeneração
 * de HP ou SP no fim da vez de quem tem o selo).
 */
function porTurnoDoSelo(valor: unknown, onde: string): PorTurnoDoSelo {
  const peca = registro(valor, `${onde} (por vez)`)
  soChaves(peca, ['recurso', 'quanto', 'direto', 'sinal', 'paraQuemUsa'], `${onde} (por vez)`)
  if (peca.recurso === 'hp' && peca.direto !== true) torta(`${onde}: o selo que tira por vez, por enquanto, só tira HP direto (sem o Escudo)`)
  if (peca.direto !== true) torta(`${onde}: o selo que mexe por vez, por enquanto, só vai direto (sem o Escudo)`)
  const recurso = umDe(peca.recurso, ['hp', 'sp'] as const, `${onde} (recurso por vez)`)
  const quanto = registro(peca.quanto, `${onde} (quanto tira por vez)`)
  if (!('fixo' in quanto)) torta(`${onde}: o quanto tira por vez precisa ser um número fixo`)
  soChaves(quanto, ['fixo'], `${onde} (quanto tira por vez)`)
  const lido: PorTurnoDoSelo = { recurso, quanto: { fixo: inteiro(quanto.fixo, 1, DANO_MAX, `${onde} (quanto tira por vez)`) }, direto: true }
  if (peca.sinal !== undefined) lido.sinal = umDe(peca.sinal, ['tira', 'da'] as const, `${onde} (tira ou dá)`)
  if (peca.paraQuemUsa !== undefined) {
    // O dreno por vez é o das Chamas Celestes: o SP que sai do alvo, no fim da vez dele.
    if (recurso !== 'sp' || lido.sinal === 'da') aindaNaoRoda('dreno por vez que não seja de SP tirado')
    lido.paraQuemUsa = inteiro(peca.paraQuemUsa, 0, DANO_MAX, `${onde} (o que quem usa ganha por vez)`)
  }
  return lido
}

/** P9 (migração das habilidades): os 3 números do dreno no fim da vez (pelo menos um maior que 0). */
function drenoNoFimDaVezLido(valor: unknown, onde: string): DrenoNoFimDaVez {
  const peca = registro(valor, `${onde} (dreno no fim da vez)`)
  soChaves(peca, ['alvoSp', 'donoSp', 'donoHpPorcento'], `${onde} (dreno no fim da vez)`)
  const lido: DrenoNoFimDaVez = {
    alvoSp: inteiro(peca.alvoSp, 0, DANO_MAX, `${onde} (SP que o alvo perde)`),
    donoSp: inteiro(peca.donoSp, 0, DANO_MAX, `${onde} (SP que quem pôs ganha)`),
    donoHpPorcento: inteiro(peca.donoHpPorcento, 0, 100, `${onde} (% do HP máximo que quem pôs perde)`),
  }
  if (lido.alvoSp === 0 && lido.donoSp === 0 && lido.donoHpPorcento === 0) torta(`${onde}: o dreno no fim da vez precisa de pelo menos um número`)
  return lido
}

/** Teto da regra do selo em % (+200 = toma o triplo). */
const REGRA_DO_SELO_MAX = 200

/** Fase 5: a regra própria do selo. Travar e tirar saídas seguem pelo NOME (Atordoado, Aéreo); a peça abre o dano e a cura recebidos. */
function regraDoSelo(valor: unknown, onde: string): RegraDoSelo {
  const peca = registro(valor, `${onde} (regra)`)
  if (peca.trava !== undefined || peca.tiraSaidas !== undefined) aindaNaoRoda('travar ou tirar saídas pela regra do selo (use o nome: Atordoado, Aéreo)')
  soChaves(peca, ['danoRecebido', 'curaRecebida', 'reageComDesvantagem'], `${onde} (regra)`)
  const lida: RegraDoSelo = {}
  if (peca.danoRecebido !== undefined) lida.danoRecebido = inteiro(peca.danoRecebido, -100, REGRA_DO_SELO_MAX, `${onde} (dano recebido %)`)
  if (peca.curaRecebida !== undefined) lida.curaRecebida = inteiro(peca.curaRecebida, -100, REGRA_DO_SELO_MAX, `${onde} (cura recebida %)`)
  // Fase ED4: quem tem o selo rola a reação com desvantagem (o Congelado do tipo do golpe); a batalha lê no selo (`vantagemDaReacao`).
  if (peca.reageComDesvantagem !== undefined) {
    if (peca.reageComDesvantagem !== true) torta(`${onde} (reage com desvantagem): só "sim"`)
    lida.reageComDesvantagem = true
  }
  if ((lida.danoRecebido ?? 0) === 0 && (lida.curaRecebida ?? 0) === 0 && lida.reageComDesvantagem !== true) torta(`${onde}: a regra do selo precisa de um número diferente de 0`)
  return lida
}

/** Versão 3 (fase B do alcance): o selo que muda o alcance. A soma tira ou põe (nunca 0); o teto vai de 1 a `CASAS_MAX`; o escopo é obrigatório. */
function alcanceDoSelo(valor: unknown, onde: string): AlcanceDoSelo {
  const ondeDoAlcance = `${onde} (alcance)`
  const peca = registro(valor, ondeDoAlcance)
  soChaves(peca, ['mexe', 'n', 'vale'], ondeDoAlcance)
  const mexe = umDe(peca.mexe, ['soma', 'teto'] as const, `${ondeDoAlcance} (soma ou máximo)`)
  const n = mexe === 'teto' ? inteiro(peca.n, 1, CASAS_MAX, `${ondeDoAlcance} (máximo)`) : inteiro(peca.n, -CASAS_MAX, CASAS_MAX, `${ondeDoAlcance} (casas a mais ou a menos)`)
  if (n === 0) torta(`${onde}: o selo que soma no alcance precisa de um número diferente de 0`)
  return { mexe, n, vale: umDe(peca.vale, VALES_DO_ALCANCE, `${ondeDoAlcance} (vale para)`) }
}

/** O selo do alcance lido fora da mecânica (o fio do jogador, a tabela de condições), pelas mesmas regras da peça; `null` = torto. */
export function lerAlcanceDoSelo(valor: unknown): AlcanceDoSelo | null {
  try {
    return alcanceDoSelo(valor, 'selo')
  } catch (erro) {
    if (erro instanceof PecaTorta) return null
    throw erro
  }
}

/** Fase 5: os números do selo ("Força +20"); o fixo pode tirar (negativo), a fórmula é lida na ficha de quem usa. */
function modsDoSelo(valor: unknown, onde: string): ModDaPeca[] {
  const mods = lista(valor, MODS_POR_SELO_MAX, `${onde} (números do selo)`).map((item, indice): ModDaPeca => {
    const ondeDoMod = `${onde} (número ${indice + 1})`
    const peca = registro(item, ondeDoMod)
    soChaves(peca, ['alvo', 'delta'], ondeDoMod)
    const alvoDoMod = texto(peca.alvo, ATRIBUTO_MAX, `${ondeDoMod} (o que muda)`)
    const delta = registro(peca.delta, `${ondeDoMod} (quanto)`)
    if (!('fixo' in delta)) return { alvo: alvoDoMod, delta: numeroSimples(delta, DANO_MAX, `${ondeDoMod} (quanto)`) }
    soChaves(delta, ['fixo'], `${ondeDoMod} (quanto)`)
    const fixo = inteiro(delta.fixo, -DANO_MAX, DANO_MAX, `${ondeDoMod} (quanto)`)
    if (fixo === 0) torta(`${ondeDoMod}: o número do selo não pode ser 0`)
    return { alvo: alvoDoMod, delta: { fixo } }
  })
  if (mods.length === 0) torta(`${onde}: o selo com número precisa de pelo menos um`)
  return mods
}

export function efeito(valor: unknown, indice: number): Efeito {
  const onde = `efeito ${indice + 1}`
  const peca = registro(valor, onde)
  const novo = typeof peca.tipo === 'string' && Object.hasOwn(EFEITOS_QUE_AINDA_NAO_RODAM, peca.tipo) ? EFEITOS_QUE_AINDA_NAO_RODAM[peca.tipo] : undefined
  if (novo !== undefined) aindaNaoRoda(novo)
  const tipo = umDe(peca.tipo, ['selo', 'cura', 'tirarSelos', 'dreno', 'reviver', 'mover', 'zona', 'foraDaVez', 'sobeDeParte', 'aMao'] as const, onde)
  switch (tipo) {
    case 'sobeDeParte':
      soChaves(peca, ['tipo'], onde)
      return { tipo }
    case 'mover':
      return moverLido(peca, onde)
    case 'zona':
      return zonaLida(peca, onde)
    case 'selo': {
      soChaves(peca, ['tipo', 'nome', 'duracao', 'natureza', 'porTurno', 'em', 'mods', 'regra', 'alcance', 'pega', 'gatilho', 'ajuste', 'propria', 'lado', 'drenoNoFimDaVez', 'danoDoDonoContra',...CHAVES_DO_PEDIDO_DA_CONDICAO], onde, 'selo')
      const duracao = peca.duracao === 'ateTirar' || peca.duracao === 'proximoGolpe' ? peca.duracao : inteiro(peca.duracao, 1, TURNOS_DO_SELO_MAX, `${onde} (duração)`)
      const lido: Efeito = { tipo, nome: nomeDoSeloDoEfeito(peca.nome, `${onde} (nome do selo)`), duracao }
      if (peca.natureza !== undefined) lido.natureza = umDe(peca.natureza, ['buff', 'debuff'] as const, `${onde} (natureza)`)
      if (peca.porTurno !== undefined) lido.porTurno = porTurnoDoSelo(peca.porTurno, onde)
      // Fase 4: o selo em quem atacou (a reação confere que é dela). Fase 5: em quem usa (a postura); 'alvo' é o de sempre.
      const em = peca.em === undefined ? 'alvo' : umDe(peca.em, ['alvo', 'quemUsa', 'atacante'] as const, `${onde} (em quem)`)
      if (em !== 'alvo') lido.em = em
      if (peca.mods !== undefined) lido.mods = modsDoSelo(peca.mods, onde)
      if (peca.regra !== undefined) lido.regra = regraDoSelo(peca.regra, onde)
      if (peca.alcance !== undefined) lido.alcance = alcanceDoSelo(peca.alcance, onde)
      // Fase ED4: o teste do selo é do alvo acertado; o selo em quem usa ou em quem atacou não tem quem role.
      if (peca.pega !== undefined) {
        if (em !== 'alvo') torta(`${onde}: o teste da condição só vale no selo do alvo`)
        lido.pega = testeDoTipo(peca.pega, onde)
      }
      // L4 (EMQ, nº 9b): o "Pega em" do selo, como a cura e o tirar condições; só no selo do alvo.
      if (peca.lado !== undefined) {
        if (em !== 'alvo') torta(`${onde}: o lado só vale no selo do alvo`)
        lido.lado = umDe(peca.lado, LADOS_DO_EFEITO, `${onde} (em quem)`)
      }
      if (peca.drenoNoFimDaVez !== undefined) {
        // P9 (migração das habilidades): o dreno é de quem tem o selo, no fim da vez dele; um dreno só (o "tira SP por vez" de antes é outro).
        if (em !== 'alvo') torta(`${onde}: o dreno no fim da vez só vale no selo do alvo`)
        if (lido.porTurno?.recurso === 'sp' && lido.porTurno.sinal !== 'da') torta(`${onde}: o dreno no fim da vez não junta com o "tira SP por vez" do selo`)
        lido.drenoNoFimDaVez = drenoNoFimDaVezLido(peca.drenoNoFimDaVez, onde)
      }
      // P11 (migração das habilidades): o reforço do dono é contra quem tem o selo (o alvo); só a passiva o põe (`mecanicaLida`).
      if (peca.danoDoDonoContra !== undefined) {
        if (em !== 'alvo') torta(`${onde}: o dano a mais do dono contra o selo só vale no selo do alvo`)
        lido.danoDoDonoContra = inteiro(peca.danoDoDonoContra, 1, DANO_CONTRA_O_SELO_MAX, `${onde} (dano a mais do dono contra quem tem o selo)`)
      }
      if (peca.gatilho !== undefined) {
        const gatilho = gatilhoLido(peca.gatilho)
        if (gatilho === undefined) torta(`${onde}: o "depois de X turnos" da condição está torto`)
        lido.gatilho = gatilho
      }
      return { ...lido, ...condicaoEscolhidaDoSelo(peca, lido, onde) }
    }
    case 'cura': {
      soChaves(peca, ['tipo', 'recurso', 'quanto', 'emQuem', 'em', 'lado'], onde, 'cura')
      const recurso = umDe(peca.recurso, ['hp', 'sp', 'escudo'] as const, `${onde} (recurso)`)
      const quanto = curaPelaParte(peca.quanto) ? porcentoDaCura(peca.quanto, recurso, onde) : numero(peca.quanto, DANO_MAX, `${onde} (quanto)`)
      const lida: Efeito = { tipo, recurso, quanto, emQuem: umDe(peca.emQuem ?? 'alvo', ['alvo'] as const, `${onde} (em quem)`) }
      // Fase 5: a cura em quem usa (o golpe que cura quem bate); 'alvo' é a de sempre.
      if (peca.em !== undefined && umDe(peca.em, ['alvo', 'quemUsa'] as const, `${onde} (em quem)`) === 'quemUsa') lida.em = 'quemUsa'
      if (lida.em !== undefined && 'porcento' in quanto) aindaNaoRoda('cura pela parte do máximo em quem usa')
      if (peca.lado !== undefined) {
        if (lida.em !== undefined) torta(`${onde}: o lado só vale na cura dos alvos`)
        lida.lado = umDe(peca.lado, LADOS_DO_EFEITO, `${onde} (em quem)`)
      }
      return lida
    }
    case 'tirarSelos': {
      soChaves(peca, ['tipo', 'quais', 'lado'], onde)
      // L4 (EMQ): só nos inimigos (dissipar, apagar o Queimando) ou só nos aliados; ausente = em todos os alvos.
      const lado = peca.lado === undefined ? {} : { lado: umDe(peca.lado, LADOS_DO_EFEITO, `${onde} (em quem)`) }
      if (typeof peca.quais === 'object' && peca.quais !== null) {
        const quais = registro(peca.quais, `${onde} (quais)`)
        soChaves(quais, ['nomes'], `${onde} (quais)`)
        const nomes = lista(quais.nomes, NOMES_QUE_TIRA_MAX, `${onde} (nomes)`).map((nome, indice) => texto(nome, NOME_DO_SELO_MAX, `${onde} (nome ${indice + 1})`))
        if (nomes.length === 0) torta(`${onde}: diga o nome da condição que tira`)
        return { tipo, quais: { nomes }, ...lado }
      }
      return { tipo, quais: umDe(peca.quais, ['negativos', 'positivos', 'todos'] as const, `${onde} (quais)`), ...lado }
    }
    case 'dreno':
      soChaves(peca, ['tipo', 'recurso', 'porcentoDoDano'], onde)
      if (peca.recurso === 'sp') aindaNaoRoda('roubo de SP pelo dano')
      return { tipo, recurso: umDe(peca.recurso, ['hp'] as const, `${onde} (recurso)`), porcentoDoDano: inteiro(peca.porcentoDoDano, 1, 100, `${onde} (parte do dano que volta, %)`) }
    case 'reviver':
      soChaves(peca, ['tipo', 'volta', 'bando'], onde)
      return { tipo, volta: voltaDoReviver(peca.volta, onde), ...(peca.bando === undefined ? {} : { bando: bandoDoErguido(peca.bando, onde) }) }
    case 'foraDaVez': {
      soChaves(peca, ['tipo', 'acao', 'deGraca', 'de'], onde)
      if (typeof peca.deGraca !== 'boolean') torta(`${onde}: diga se a ação fora da vez é de graça`)
      return { tipo, acao: acaoForaDaVez(peca.acao, onde), deGraca: peca.deGraca, de: umDe(peca.de, ['quemUsa', 'alvo'] as const, `${onde} (de quem)`) }
    }
    case 'aMao':
      soChaves(peca, ['tipo', 'texto'], onde)
      return { tipo, texto: texto(peca.texto, TEXTO_A_MAO_MAX, `${onde} (texto)`) }
  }
}

/** L3 (FORA): só o Atacar, só a técnica X (pelo nome) ou qualquer. */
function acaoForaDaVez(valor: unknown, onde: string): AcaoForaDaVez {
  if (typeof valor !== 'object' || valor === null) return umDe(valor, ['qualquer', 'atacar'] as const, `${onde} (o que pode)`)
  const peca = registro(valor, `${onde} (só a técnica)`)
  soChaves(peca, ['tecnica'], `${onde} (só a técnica)`)
  return { tecnica: texto(peca.tecnica, NOME_DO_GOLPE_MAX, `${onde} (o nome da técnica)`) }
}

/** O que a versão 7 acrescenta ao selo: a condição escolhida e o pedido. */
type CondicaoEscolhida = Pick<Extract<Efeito, { tipo: 'selo' }>, 'ajuste' | 'propria' | 'pilhas' | 'forca' | 'semRegra'>

/**
 * Versão 7 (D1, D4, D6): a condição que o selo põe, gravada. Uma só entre a variação, a própria e "só o nome"; a
 * variação e a própria dizem o que a condição faz, então a regra de antes do selo não junta com elas (uma coisa, um
 * lugar); a própria tem o nome do selo; as pilhas pedem a condição que soma pilha, quando dá para saber aqui.
 */
function condicaoEscolhidaDoSelo(peca: Record<string, unknown>, lido: Extract<Efeito, { tipo: 'selo' }>, onde: string): CondicaoEscolhida {
  const escolhida: CondicaoEscolhida = { ...pedidoNaCondicao(peca, onde) }
  if (peca.ajuste !== undefined) escolhida.ajuste = lerAjusteDaCondicao(peca.ajuste) ?? torta(`${onde}: o ajuste da condição (só nesta habilidade) está torto`)
  if (peca.propria !== undefined) {
    const propria = lerCondicaoNaHabilidade(peca.propria) ?? torta(`${onde}: a condição criada na técnica está torta`)
    if (propria.nome !== lido.nome) torta(`${onde}: o selo e a condição criada na técnica têm nomes diferentes`)
    escolhida.propria = propria
  }
  const jeitos = [escolhida.ajuste, escolhida.propria, escolhida.semRegra].filter((jeito) => jeito !== undefined).length
  if (jeitos > 1) torta(`${onde}: a condição é uma só (a ajustada, a criada na técnica ou só o nome)`)
  if ((escolhida.ajuste !== undefined || escolhida.propria !== undefined) && (lido.natureza !== undefined || lido.porTurno !== undefined || lido.mods !== undefined || lido.regra !== undefined || lido.alcance !== undefined)) {
    torta(`${onde}: o que a condição faz mora nela (a ajustada ou a criada), não também na regra do selo`)
  }
  const deNovo = escolhida.propria?.prazo.deNovo ?? escolhida.ajuste?.prazo?.deNovo
  if (escolhida.pilhas !== undefined && deNovo !== undefined && deNovo !== 'pilha') torta(`${onde}: "aplica N pilhas" só vale na condição que soma uma pilha`)
  return escolhida
}

/** Fase 6: a vida com que o caído volta; a parte da vida é só do HP máximo dele, de 1% a 100%. */
function voltaDoReviver(valor: unknown, onde: string): VoltaDoReviver {
  const peca = registro(valor, `${onde} (com quanto volta)`)
  if (!('porcento' in peca)) return numeroSimples(peca, DANO_MAX, `${onde} (com quanto volta)`)
  soChaves(peca, ['porcento', 'de', 'deQuem'], `${onde} (com quanto volta)`)
  if ((peca.de ?? 'hpMaximo') !== 'hpMaximo' || (peca.deQuem ?? 'alvo') !== 'alvo') aindaNaoRoda('reviver com outra parte que não o HP máximo do caído')
  return { porcento: inteiro(peca.porcento, 1, 100, `${onde} (com quanto volta, %)`), de: 'hpMaximo', deQuem: 'alvo' }
}

/** L6g (LAD): o "Entra no bando de quem ergueu" desligado (`false`) ou com as casas por vez (de 0 ao teto do invocado). */
function bandoDoErguido(valor: unknown, onde: string): BandoDoErguido {
  if (valor === false) return false
  const peca = registro(valor, `${onde} (entra no bando de quem ergueu)`)
  soChaves(peca, ['casas'], `${onde} (entra no bando de quem ergueu)`)
  return { casas: inteiro(peca.casas, 0, CASAS_DO_INVOCADO_MAX, `${onde} (casas por vez no bando)`) }
}

/** Fase 6: o reviver pede o alvo caído e o alvo caído pede o reviver; ele não junta com dano, cura ou limpeza (a vida que volta é a dele). */
export function conferirReviver(efeitos: readonly Efeito[], alvoLido: AlvoDaMecanica, temDano: boolean): void {
  const revive = efeitos.filter((item) => item.tipo === 'reviver').length
  if (revive > 1) torta('mais de um efeito "reviver"')
  if (revive === 1 && alvoLido.estado !== 'caido') torta('reviver só vale no alvo caído')
  if (revive === 0 && alvoLido.estado === 'caido') torta('o alvo caído só serve para reviver')
  if (revive === 1 && (temDano || efeitos.some((item) => item.tipo === 'cura' || item.tipo === 'tirarSelos' || item.tipo === 'dreno'))) torta('reviver não junta com dano, cura nem tirar condições')
}

/** Um de cada: selo, cura e tirar selos (a fatia C5 abre mais de um selo). */
export function conferirEfeitos(efeitos: readonly Efeito[], quem: QuemOAlvoPega, temDano: boolean): void {
  for (const tipo of ['tirarSelos', 'dreno', 'foraDaVez', 'sobeDeParte'] as const) {
    if (efeitos.filter((item) => item.tipo === tipo).length > 1) torta(`mais de um efeito "${tipo}"`)
  }
  // P4 (migração das habilidades): subir a Parte é o Ativar da Parte seguinte, no lugar do golpe: o dano e os outros efeitos não rodariam.
  if (efeitos.some((item) => item.tipo === 'sobeDeParte') && (temDano || efeitos.length > 1)) torta('"sobe a Parte da forma" liga a Parte seguinte no lugar do golpe: não junta com dano nem com outro efeito')
  // Fase 5: vários selos no mesmo golpe (até 3, decisão C4); em quem usa, um só.
  const selos = efeitos.filter((item) => item.tipo === 'selo')
  if (selos.length > SELOS_NO_GOLPE_MAX) torta(`mais de ${SELOS_NO_GOLPE_MAX} selos no mesmo golpe`)
  if (selos.filter((item) => item.em === 'quemUsa').length > 1) torta('mais de um selo em quem usa')
  // P9 (migração das habilidades): o motor drena por selo que a técnica pôs em quem sai da vez; com outro selo, drenaria de novo.
  if (selos.some((item) => item.drenoNoFimDaVez !== undefined) && selos.length > 1) torta('o dreno no fim da vez vale na técnica de um selo só')
  // Fase 5: uma cura no alvo e uma em quem usa (o golpe que cura quem bate). Fase 7: no alvo, HP e SP juntos (o Elixir), cada recurso uma vez.
  const curas = efeitos.filter((item) => item.tipo === 'cura')
  const noAlvo = curas.filter((item) => item.em === undefined)
  if (noAlvo.length > CURAS_NO_ALVO_MAX || new Set(noAlvo.map((item) => item.recurso)).size !== noAlvo.length || curas.filter((item) => item.em === 'quemUsa').length > 1) torta('mais de um efeito "cura"')
  // L4 (EMQ): a cura e o tirar condições valem também no inimigo (dissipar, apagar o Queimando); na técnica de ajuda (aliado
  // ou em si) seguem como sempre. Antes daqui, só em quem usa ou num aliado.
  // O roubo de vida sai do dano que o golpe causou.
  if (efeitos.some((item) => item.tipo === 'dreno') && !temDano) torta('roubo de vida precisa de dano')
  // L3 (FORA): "do alvo" é o aliado ou a criatura que a técnica pega (o inimigo reage e não ganha ação).
  if (efeitos.some((item) => item.tipo === 'foraDaVez' && item.de === 'alvo') && quem !== 'aliados') torta('"age fora da vez" do alvo só num aliado (o alvo da técnica)')
}
