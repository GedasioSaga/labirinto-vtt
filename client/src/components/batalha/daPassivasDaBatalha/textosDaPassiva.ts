import { temEscolha, variantesDe } from '../../../lib/batalha/escolhaEEvolucao'
import { CAMPO_DO_EFEITO, type LeituraDoCusto } from '../../../lib/batalha/leituraDaFicha'
import { gatilhosDaPassiva, type EstadoDaPassiva, type PassivaNaTira } from '../../../lib/batalha/passivas'
import { textoDoCusto, type OpcaoNaTela } from '../dadosDoMenu'
import type { AlvoDaPassiva } from './tipos'

/**
 * OS TEXTOS DA PASSIVA NA TELA (corte da Fase 3 de `PassivasDaBatalha.tsx`): o estado, o que ela faz, quando dispara,
 * o custo, o nome curto e se o Ativar pergunta algo. Contas puras, sem React; o papel, a lista e os lembretes leem daqui.
 */

export const ROTULO_DO_ESTADO: Record<EstadoDaPassiva, string> = { ativa: 'Ativa', pronta: 'Pronta', espera: 'Espera', sempre: 'Sempre' }

/** A ordem dos alvos na escolha: oponentes primeiro, depois aliados, o dono por último. */
const ORDEM_DO_LADO: Record<AlvoDaPassiva['lado'], number> = { outro: 0, aliado: 1, eu: 2 }

/** C5: o corte do que a passiva faz na tira (duas linhas na largura do menu). */
const RESUMO_NA_TIRA_MAX = 110

// ───────────────────────────────────────────────────────────────────────────
// Textos
// ───────────────────────────────────────────────────────────────────────────

/** "Até desligar", "2 turnos". */
export function textoDosTurnos(turnos: number | null): string {
  return turnos === null ? 'até desligar' : `${turnos} ${turnos === 1 ? 'turno' : 'turnos'}`
}

/** A linha de baixo da passiva: o estado e o porquê ("Pronta · Rodada 3", "Espera · ao acertar dois disparos"). */
export function detalheDaPassiva(passiva: PassivaNaTira): string {
  switch (passiva.estado) {
    case 'ativa':
      return passiva.porTurno === null ? 'Ativa · desligue quando quiser' : 'Ativa · o efeito a cada turno lembra no começo da vez'
    case 'sempre':
      // E5 (D6): a passiva montada com gatilho dispara sozinha (ou pergunta antes) quando ele acontece.
      return gatilhosDaPassiva(passiva.cartao).length > 0 ? `Dispara sozinha · ${passiva.textoDoGatilho}` : 'Vale sempre · não lembra'
    case 'pronta':
    case 'espera':
      return `${ROTULO_DO_ESTADO[passiva.estado]} · ${passiva.textoDoGatilho}`
  }
}

/** O campo que não diz nada: vazio, "-" ou só "Passiva". */
export function semTexto(texto: string): boolean {
  return texto === '' || texto === '-' || texto.toLowerCase() === 'passiva'
}

/**
 * C5: o que a passiva faz: o Efeito da ficha; quando ele só diz "Passiva"
 * (a Fortaleza da May), os extras ("Regeneração de Juggernaut: ...") e, sem
 * eles, a Descrição (as Mecânicas gerais da fruta do Vagn). Nada = ''.
 */
export function textoDaPassiva(passiva: PassivaNaTira): string {
  const { campos, extras } = passiva.cartao
  const efeito = (campos[CAMPO_DO_EFEITO] ?? '').trim()
  if (!semTexto(efeito)) return efeito
  const dosExtras = extras
    .filter((extra) => !semTexto(extra.valor.trim()))
    .map((extra) => (extra.nome.trim() === '' ? extra.valor.trim() : `${extra.nome.trim()}: ${extra.valor.trim()}`))
    .join(' · ')
  if (dosExtras !== '') return dosExtras
  const descricao = (campos.descricao ?? '').trim()
  return semTexto(descricao) ? '' : descricao
}

/** C5: o que a passiva faz, para a tira (a tira corta em duas linhas; o papel tem o texto inteiro). Sem texto na ficha = `null`. */
export function resumoDaPassiva(passiva: PassivaNaTira): string | null {
  const texto = textoDaPassiva(passiva)
  if (texto === '') return null
  return texto.length <= RESUMO_NA_TIRA_MAX ? texto : `${texto.slice(0, RESUMO_NA_TIRA_MAX).trimEnd()}…`
}

/** Quantas letras do começo bastam para dizer que dois textos são o mesmo. */
const COMECO_COMPARADO = 32

function mesmoComeco(a: string, b: string): boolean {
  const corte = (texto: string) => texto.replace(/\s+/g, ' ').trim().slice(0, COMECO_COMPARADO).toLowerCase()
  return corte(a) !== '' && corte(a) === corte(b)
}

/**
 * C5: na tira, o gatilho que é o próprio efeito não se repete: o estado já
 * está no canto ("ESPERA") e o resumo, logo abaixo, mostra o efeito.
 */
export function detalheNaTira(passiva: PassivaNaTira, resumo: string | null): string {
  const esperaOuPronta = passiva.estado === 'pronta' || passiva.estado === 'espera'
  const repete = esperaOuPronta && resumo !== null && mesmoComeco(passiva.textoDoGatilho, resumo)
  const motivo = passiva.motivo !== null && passiva.estado !== 'ativa' ? passiva.motivo : null
  return [repete ? null : detalheDaPassiva(passiva), motivo].filter(Boolean).join(' · ')
}

/**
 * Quando a passiva dispara, em português simples, e a ressalva ao lado. O
 * requisito costuma ser o próprio Efeito ("Ao atingir inimigos..."): com o
 * texto já na carta (`naTela`), ele não se repete.
 */
export function quandoDispara(passiva: PassivaNaTira, naTela: string): { texto: string; nota: string | null } {
  const jaAconteceu = passiva.estado === 'pronta' ? 'já aconteceu' : null
  switch (passiva.gatilho.tipo) {
    case 'inicio':
      return { texto: 'No início do combate', nota: jaAconteceu }
    case 'rodada':
      return { texto: `A partir da rodada ${passiva.gatilho.rodada}`, nota: jaAconteceu }
    case 'vida':
      return { texto: `Com a vida abaixo de ${passiva.gatilho.abaixoDe}%`, nota: jaAconteceu }
    case 'requisito':
      return { texto: mesmoComeco(passiva.gatilho.texto, naTela) ? 'Na condição do texto' : passiva.gatilho.texto, nota: 'o app não confere: veja na mesa' }
    case 'sempre':
      // E5 (D6): a montada com gatilho diz quando dispara; o disparo sai no registro, com Desfazer.
      if (gatilhosDaPassiva(passiva.cartao).length > 0) return { texto: passiva.textoDoGatilho, nota: 'sai no registro, com Desfazer' }
      return { texto: 'Vale sempre', nota: passiva.estado === 'ativa' ? null : 'sem lembrete: ative quando quiser' }
  }
}

/** O custo da passiva na tira e no papel: o da marca ("30 SP ou teste de Percepção (CD 15)", conserto de 27/11/2026) ou o lido do campo Custo. */
export function custoNaTira(passiva: Pick<PassivaNaTira, 'custo' | 'marca'>): string | null {
  return passiva.marca ?? textoDoCusto(passiva.custo)
}

/** O que o Ativar cobra, com o que já foi digitado: "30 SP", "? SP" (falta dizer quanto); `null` = não gasta nada. */
export function gastoDoAtivar(custo: LeituraDoCusto, digitado: number | null): string | null {
  if (custo.tipo === 'nada') return null
  if (custo.tipo === 'valor') return custo.valor > 0 ? textoDoCusto(custo) : null
  if (digitado === null) return `? ${custo.recurso.toUpperCase()}`
  return digitado > 0 ? textoDoCusto({ tipo: 'valor', recurso: custo.recurso, valor: digitado, porTurno: false }) : null
}

/** O nome no lembrete, sem o "(Passiva)" que a ficha costuma pôr: a faixa é de uma linha. */
export function nomeCurto(passiva: PassivaNaTira): string {
  return passiva.nome.replace(/\s*\([^)]*\)/g, '').trim() || passiva.nome
}

/** Ativar pergunta algo antes (oponente, custo que a ficha não fecha, a opção "um ou outro")? Senão o lembrete ativa num clique. */
export function precisaPerguntar(passiva: PassivaNaTira): boolean {
  return passiva.alvo === 'oponente' || passiva.custo.tipo === 'pergunta' || temEscolha(passiva.cartao)
}

/** Tipos de habilidade F4: as opções da passiva para os chips (o selo de cada uma o painel lê na hora); uma só = `null`. */
export function opcoesDaPassiva(passiva: PassivaNaTira): OpcaoNaTela[] | null {
  const variantes = variantesDe(passiva.cartao)
  if (variantes.length < 2) return null
  return variantes.map((variante) => ({ chave: variante.chave, rotulo: variante.rotulo, texto: variante.texto, principal: variante.principal, dano: null, selo: null }))
}

export function alvosOrdenados(alvos: readonly AlvoDaPassiva[]): AlvoDaPassiva[] {
  return [...alvos].sort((a, b) => ORDEM_DO_LADO[a.lado] - ORDEM_DO_LADO[b.lado])
}
