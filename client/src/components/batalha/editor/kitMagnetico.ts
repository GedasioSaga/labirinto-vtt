import { ETIQUETA_DO_METAL, POLARIZADO } from '../../../lib/batalha/etiquetas'
import { ABA_DAS_TECNICAS } from '../../../lib/batalha/leituraDaFicha'
import type { Custo, DanoDaMecanica, MecanicaV1, Teste } from '../../../lib/batalha/mecanica/modelo'
import { PECA_DE_PARTIDA, type AcumuladorDaPeca, type FamiliaDaPeca, type PecaDaMecanica } from '../../../lib/batalha/mecanica/pecas'
import { cartaoComTextoGerado } from '../../../lib/batalha/mecanica/textoGerado'
import type { AcumuladorDaFicha, Referencia } from '../../../lib/batalha/requisitos/modelo'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { CondicaoPropria } from '../../../types/map'
import { acumuladoresNaFicha, comAcumuladorNovo, comOAcumuladorGravado } from '../acumulador/acumuladoresDaFicha'
import { cartaoComAMecanica } from './gravarNoCartao'
import { comATecnicaNoNivel, comOGastoAte, comOGastoNoNivel } from './pecas/ligacoes'

/**
 * O KIT MAGNÉTICO DE EXEMPLO (pedido de 28/11/2026; docs/explorador/kit-vagn-lacunas.md, itens A a L): o "Punho
 * Magnético" do Vagn montado só com as peças genéricas, para o dono e os outros jogadores partirem dele. Um lugar só:
 * o "Começar de um modelo" do editor (grupo "Kit magnético (exemplo)", `modelosDoEditor.ts`) lê as mecânicas daqui,
 * e os testes de batalha montam a ficha inteira por `fichaComOKitMagnetico`, pelas mesmas funções do Salvar do editor
 * (`cartaoComAMecanica` + `cartaoComTextoGerado`), do "+ Acumulador" e da ligação do requisito A4.
 *
 * Onde mora cada item: A (Carga Magnética) é o acumulador da ficha; B (Polaridade) é a Pergunta do Punho de Massa; D
 * (Campo) e a Proficiência em Fruta são os Valores da ficha do cartão Campo Magnético; E (a CD da fruta) é a fórmula
 * `CD_DA_FRUTA` em cada teste; as condições (Polarizado, Arrastado, Proteção Magnética) são do catálogo da aventura
 * (`CONDICOES_DO_KIT_MAGNETICO`, como o editor de condições as grava).
 */

export type IdDoCartaoDoKit = 'campoMagnetico' | 'alvoPolarizado' | 'ancoraMagnetica' | 'punhoDeMassa' | 'atracaoBrutal' | 'repulsaoViolenta' | 'passoDeTracao' | 'campoDeArrasto' | 'estilhacoGuiado'

/** O gasto da Carga Magnética que o cartão pede (o requisito A4): o nível mínimo e quanto gasta ao usar. */
export interface CargaQueOCartaoPede {
  nivel: number
  /** `tudo` = gasta o nível inteiro; `ate` = quem usa escolhe na hora, do `nivel` até `ate`. Ausente = só pede. */
  gasto?: 'tudo' | { ate: number }
}

export interface CartaoDoKit {
  id: IdDoCartaoDoKit
  nome: string
  /** A dica do botão no "Começar de um modelo". */
  dica: string
  /** A peça que dá a cara no "Começar de um modelo"; ausente = sem peça nova (só a ação, o alvo e os efeitos). */
  familia?: FamiliaDaPeca
  /** A mecânica, com os nomes dos atributos do sistema; `carga` = o acumulador da ficha (no "Começar de", só o nome). */
  mecanica: (sistema: SistemaDeRpg, carga: AcumuladorDaPeca) => MecanicaV1
  /** O requisito A4 da Carga Magnética. Ausente = não pede carga. */
  carga?: CargaQueOCartaoPede
}

export const NOME_DO_KIT_MAGNETICO = 'Kit magnético (exemplo)'
export const NOME_DA_CARGA = 'Carga Magnética'
/** L7f: a etiqueta do metal e o Polarizado moram em `lib/batalha/etiquetas.ts` (o host do "há metal ali?" lê de lá). */
export { ETIQUETA_DO_METAL, POLARIZADO }
export const VALOR_DO_CAMPO = 'Campo'
export const VALOR_DA_PROFICIENCIA = 'Proficiência em Fruta'
/** As condições do catálogo que o kit põe (o nome liga o selo à condição criada). */
export const ARRASTADO = 'Arrastado'
export const PROTECAO_MAGNETICA = 'Proteção Magnética'
/** A condição do puxão (LC-3): a Marca x1 com vantagem, só de quem pôs, só corpo a corpo, 1 turno. */
export const PUXADO = 'Puxado'

const CARGA_MAXIMA = 3
const DANO_POR_CARGA = 10
const CAMPO_DE_PARTIDA = 2
const PROFICIENCIA_DE_PARTIDA = 1
const COLISAO = 10

function nomeDoAtributo(sistema: SistemaDeRpg, id: string): string {
  const nome = sistema.atributos.find((atributo) => atributo.id === id)?.nome.trim()
  return nome === undefined || nome === '' ? id : nome
}

/** A CD da fruta (item E): a Proficiência é um valor da ficha, então evoluir é mudar um número num lugar só. */
export function cdDaFruta(sistema: SistemaDeRpg): string {
  return `10 + ${VALOR_DA_PROFICIENCIA} + mod(${nomeDoAtributo(sistema, 'espirito')})`
}

function custoEmSp(sp: number): readonly Custo[] {
  return [{ recurso: 'sp', quanto: { fixo: sp }, quando: 'aoUsar' }]
}

function danoDe(formula: string): DanoDaMecanica {
  return { base: { formula }, multiplicadores: { concentracao: true, surpresa: true } }
}

/** O alvo testa o atributo contra a CD da fruta; passou = nada. `contra deslocamento`: a Âncora de quem testa vale aqui. */
function testeDaFruta(sistema: SistemaDeRpg, atributo: string): Teste {
  return { tipo: 'resistencia', alvo: { atributo }, cd: { formula: cdDaFruta(sistema) }, sePassar: 'nada', contra: 'deslocamento' }
}

/** A passiva sem golpe: em quem usa, não erra, só as peças. */
function passiva(pecas: readonly PecaDaMecanica[]): MecanicaV1 {
  return { versao: 6, uso: 'passiva', acao: 'livre', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas }
}

/** A área do Campo em volta de quem usa: raio pelo valor da ficha, com o de partida de reserva. */
function noCampo(mudar: Partial<MecanicaV1['alvo']> = {}): MecanicaV1['alvo'] {
  return { quem: 'inimigos', forma: { tipo: 'raio', casas: CAMPO_DE_PARTIDA }, areaDoValor: VALOR_DO_CAMPO, ...mudar }
}

/** Os cartões na ordem do Salvar: o Campo Magnético primeiro (as CDs dos outros leem os valores dele). */
export const CARTOES_DO_KIT_MAGNETICO: readonly CartaoDoKit[] = [
  {
    id: 'campoMagnetico',
    nome: 'Campo Magnético',
    dica: 'Passiva com os Valores da ficha: Campo 2 e Proficiência em Fruta 1 (o kit lê daqui)',
    familia: 'valor',
    mecanica: () =>
      passiva([
        {
          tipo: 'valor',
          valores: [
            { nome: VALOR_DO_CAMPO, n: CAMPO_DE_PARTIDA },
            { nome: VALOR_DA_PROFICIENCIA, n: PROFICIENCIA_DE_PARTIDA },
          ],
        },
      ]),
  },
  {
    id: 'alvoPolarizado',
    nome: 'Alvo Polarizado',
    dica: 'Passiva: ao acertar corpo a corpo, pergunta e deixa o alvo Polarizado até o fim da sua próxima vez (um alvo por vez)',
    familia: 'gatilho',
    mecanica: () => passiva([{ ...PECA_DE_PARTIDA.gatilho, quando: 'aoAcertar', vezes: 'sempre', pergunta: true, se: { em: 'corpo' }, efeitos: [{ tipo: 'condAlvo', condicao: { nome: POLARIZADO, turnos: 1 } }] }]),
  },
  {
    id: 'ancoraMagnetica',
    nome: 'Âncora Magnética',
    dica: 'Passiva: com Carga Magnética 1 ou mais, vantagem contra deslocamento, desarme e derrubar',
    familia: 'resiste',
    mecanica: (_sistema, carga) => passiva([{ tipo: 'resiste', contra: ['deslocamento', 'desarme', 'derrubar'], como: 'vantagem', enquanto: { acumulador: carga, nivel: 1 } }]),
  },
  {
    id: 'punhoDeMassa',
    nome: 'Punho de Massa',
    dica: 'Corpo a corpo; gasta de 1 a 3 Cargas (+10 cada); a Polaridade puxa ou empurra 1 casa (teste de Força)',
    familia: 'pergunta',
    carga: { nivel: 1, gasto: { ate: CARGA_MAXIMA } },
    mecanica: (sistema) => ({
      versao: 6,
      acao: 'simples',
      custos: custoEmSp(10),
      limite: { recarga: 3 },
      alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: 1, corpoACorpo: true },
      teste: { tipo: 'reacao' },
      dano: danoDe(`${nomeDoAtributo(sistema, 'forca')} + ${nomeDoAtributo(sistema, 'espirito')}`),
      efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'longe', casas: 1, teste: { atributo: 'forca', cd: { formula: cdDaFruta(sistema) }, contra: 'deslocamento' } }],
      pecas: [
        {
          tipo: 'pergunta',
          npc: 'primeira',
          perguntas: [
            {
              texto: 'Polaridade',
              respostas: [
                { nome: 'Atração', dano: 0, perfuracao: 0, mover: { rumo: 'perto', casas: 1 } },
                { nome: 'Repulsão', dano: 0, perfuracao: 0, mover: { rumo: 'longe', casas: 1 } },
              ],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'atracaoBrutal',
    nome: 'Atração Brutal',
    dica: 'Área do Campo: puxa 2 casas (teste de Força), colisão 10; deixa Puxado (o próximo corpo a corpo de quem puxou sai com vantagem)',
    mecanica: (sistema) => ({
      versao: 6,
      acao: 'simples',
      custos: custoEmSp(15),
      limite: { recarga: 1 },
      alvo: noCampo(),
      teste: testeDaFruta(sistema, 'forca'),
      efeitos: [
        { tipo: 'mover', quem: 'alvo', rumo: 'perto', casas: 2, colisao: COLISAO },
        { tipo: 'selo', nome: PUXADO, duracao: 1, natureza: 'debuff' },
      ],
    }),
  },
  {
    id: 'repulsaoViolenta',
    nome: 'Repulsão Violenta',
    dica: 'Área do Campo, só em quem é Polarizado ou Metálico: empurra 2 casas (teste de Força), colisão 10',
    mecanica: (sistema) => ({
      versao: 6,
      acao: 'simples',
      custos: custoEmSp(15),
      limite: { recarga: 1 },
      alvo: noCampo({ exigeSelo: POLARIZADO, exigeEtiqueta: ETIQUETA_DO_METAL }),
      teste: testeDaFruta(sistema, 'forca'),
      efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'longe', casas: 2, colisao: COLISAO }],
    }),
  },
  {
    id: 'passoDeTracao',
    nome: 'Passo de Tração',
    dica: 'Ação de Movimento: anda pelo chão até a casa escolhida a até 3 casas, que precisa de metal (uma ficha Polarizada ou Metálica, ou um objeto Metálico do mapa, nela ou colado nela)',
    // L7f (MOV): a casa escolhida pelo chão com o "há metal ali?" (versão 14); o alcance da mira = as casas do andar (a
    // casa a 4 ficaria sem andar). Escolher a casa do metal anda até colar nele. As técnicas J já gravadas seguem iguais.
    mecanica: () => ({
      versao: 14,
      acao: 'movimento',
      custos: custoEmSp(10),
      limite: { recarga: 1 },
      alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 1, centro: 'ponto' }, alcance: 3 },
      teste: { tipo: 'naoErra' },
      efeitos: [{ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 3, ate: 'casa', pelo: 'chao', metal: true }],
    }),
  },
  {
    id: 'campoDeArrasto',
    nome: 'Campo de Arrasto',
    dica: 'Pede Carga 1: zona do Campo por 2 rodadas; inimigo testa Espírito ou fica Arrastado; aliado fica com a Proteção Magnética',
    carga: { nivel: 1 },
    mecanica: (sistema) => ({
      versao: 6,
      acao: 'simples',
      custos: custoEmSp(20),
      limite: { recarga: 2 },
      alvo: noCampo(),
      teste: { tipo: 'naoErra' },
      efeitos: [
        {
          tipo: 'zona',
          rodadas: 2,
          presa: 'chao',
          pegas: [
            { quem: 'inimigos', condicao: { nome: ARRASTADO, turnos: 2 }, teste: { atributo: 'espirito', cd: { formula: cdDaFruta(sistema) } } },
            { quem: 'aliados', condicao: { nome: PROTECAO_MAGNETICA, turnos: 2 } },
          ],
        },
      ],
    }),
  },
  {
    id: 'estilhacoGuiado',
    nome: 'Estilhaço Guiado',
    dica: 'À distância (4 casas): pode gastar até 2 Cargas (+10 cada), escolhidas na hora',
    carga: { nivel: 0, gasto: { ate: 2 } },
    mecanica: (sistema) => ({
      versao: 6,
      acao: 'simples',
      custos: custoEmSp(20),
      limite: { recarga: 2 },
      alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: 4 },
      teste: { tipo: 'reacao' },
      dano: danoDe(`${nomeDoAtributo(sistema, 'espirito')} + 20`),
      efeitos: [],
    }),
  },
]

/**
 * A Carga Magnética (item A) por cima do acumulador de partida: até 3, sobe 1 ao acertar golpe corpo a corpo em alvo
 * Metálico (no máximo 1 por rodada), zera no fim da batalha, +10 de dano por Carga gasta. `inicial` = o nível com que
 * a batalha começa (ausente = 0).
 */
export function definicaoDaCarga(partida: AcumuladorDaFicha, inicial?: number): AcumuladorDaFicha {
  const { inicial: _antes, ...semInicial } = partida
  return {
    ...semInicial,
    ...(inicial === undefined || inicial <= 0 ? {} : { inicial: Math.min(inicial, CARGA_MAXIMA) }),
    nome: NOME_DA_CARGA,
    maximo: CARGA_MAXIMA,
    sobe: [{ quando: 'acerta', quanto: 1, se: { em: 'corpo', etiqueta: ETIQUETA_DO_METAL, etiquetaEm: 'alvo' }, porRodada: 1 }],
    desce: [{ quando: 'fimDaBatalha' }],
    ganho: { ganho: 'dano', cada: DANO_POR_CARGA },
    bonusPor: 'gasto',
  }
}

/**
 * As condições do kit como o editor de condições as grava (o catálogo da aventura). Arrastado: ataca com desvantagem
 * com arma Metálico e anda a metade com algo Metálico equipado. Proteção Magnética: o golpe à distância Metálico não
 * faz dano (o projétil fica suspenso). Polarizado: sem peça (a Repulsão e o Passo de Tração pedem o nome), até o fim
 * da próxima vez de quem pôs e num alvo por vez (lacunas 7 e 8). Puxado (LC-3): a Marca x1 que o próximo golpe corpo a
 * corpo de quem pôs aproveita com vantagem (o alvo reage com desvantagem) e sai com ele; 1 turno.
 */
export const CONDICOES_DO_KIT_MAGNETICO: readonly CondicaoPropria[] = [
  { id: 'cond_kit_polarizado', nome: POLARIZADO, cor: '#5b8def', simbolo: 'olho', tipo: 'negativa', pecas: [], prazo: { modo: 'turnos', n: 1, deNovo: 'renova', contaNaVez: 'quemPos', umAlvo: true } },
  {
    id: 'cond_kit_arrastado',
    nome: ARRASTADO,
    cor: '#8a8f98',
    simbolo: 'cruz',
    tipo: 'negativa',
    pecas: [
      { tipo: 'ataque', faz: 'desvantagem', se: { em: 'todo', etiqueta: ETIQUETA_DO_METAL } },
      { tipo: 'deslocamento', porcento: -50, se: { etiqueta: ETIQUETA_DO_METAL } },
    ],
    prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  },
  { id: 'cond_kit_puxado', nome: PUXADO, cor: '#d9534f', simbolo: 'alvo', tipo: 'negativa', pecas: [{ tipo: 'marca', mult: 1, quem: 'quemPos', sai: true, desvDesv: false, vantagem: true, so: { em: 'corpo' } }], prazo: { modo: 'turnos', n: 1, deNovo: 'renova' } },
  { id: 'cond_kit_protecao', nome: PROTECAO_MAGNETICA, cor: '#c9a227', simbolo: 'gota', tipo: 'positiva', pecas: [{ tipo: 'anula', so: { em: 'distancia', etiqueta: ETIQUETA_DO_METAL } }], prazo: { modo: 'turnos', n: 2, deNovo: 'renova' } },
]

/** O cartão com o requisito A4 da Carga, como a peça do Acumulador e os Requisitos gravam. */
function comACargaPedida(cartao: CartaoDaFicha, carga: Referencia, pede: CargaQueOCartaoPede | undefined): CartaoDaFicha {
  if (pede === undefined) return cartao
  const noNivel = comATecnicaNoNivel(cartao, carga, pede.nivel)
  if (pede.gasto === undefined) return noNivel
  if (pede.gasto === 'tudo') return comOGastoNoNivel(noNivel, carga, 'tudo')
  return comOGastoAte(noNivel, carga, pede.gasto.ate)
}

export interface KitNaFicha {
  personagem: Personagem
  /** A Carga Magnética da ficha, como o requisito e a Âncora a apontam. */
  carga: Referencia
  cartoes: ReadonlyMap<IdDoCartaoDoKit, CartaoDaFicha>
}

/**
 * A ficha com o kit inteiro, como o mestre o montaria: o "+ Acumulador" com a Carga Magnética gravada, e cada cartão
 * pelo Salvar do editor (na aba Habilidades, depois dos que a ficha já tem), com o requisito A4 ligado. `cargaInicial`
 * = a Carga com que a batalha começa. Devolve o motivo (texto) quando o editor recusa um cartão.
 */
export function fichaComOKitMagnetico(personagem: Personagem, sistema: SistemaDeRpg, opcoes: { cargaInicial?: number } = {}): KitNaFicha | string {
  const novo = comAcumuladorNovo(personagem)
  const item = acumuladoresNaFicha(novo.personagem).find((candidato) => candidato.acumulador.id === novo.id)
  if (item === undefined) return 'o + Acumulador não criou a Carga Magnética'
  const definicao = definicaoDaCarga(item.acumulador, opcoes.cargaInicial)
  let ficha = comOAcumuladorGravado(novo.personagem, item, definicao)
  const carga: Referencia = { id: definicao.id, nome: definicao.nome }
  const cartoes = new Map<IdDoCartaoDoKit, CartaoDaFicha>()
  // Em ordem, cada um com a ficha que já tem os anteriores: a CD da fruta só fecha com os Valores do Campo Magnético.
  for (const doKit of CARTOES_DO_KIT_MAGNETICO) {
    const base = novoCartao(doKit.nome)
    const montado = cartaoComAMecanica(base, doKit.mecanica(sistema, carga), 'mestre', { personagem: ficha, sistema })
    if (montado === null) return `o editor recusou ${doKit.nome}`
    const cartao = comACargaPedida(cartaoComTextoGerado(base, montado, sistema, 'tecnica'), carga, doKit.carga)
    ficha = { ...ficha, abas: { ...ficha.abas, [ABA_DAS_TECNICAS]: [...(ficha.abas[ABA_DAS_TECNICAS] ?? []), cartao] } }
    cartoes.set(doKit.id, cartao)
  }
  return { personagem: ficha, carga, cartoes }
}
