/**
 * AS PERSONAS DO LABORATÓRIO DE MECÂNICAS (docs/design/laboratorio-de-mecanicas/PLANO.md §2, nasce na L1): as 11
 * personas da fase A como fichas de TESTE, só com o que já dá para montar hoje. Cada etapa L acrescenta a técnica que
 * destravou (a Invocação completa na L2, a reação combinável na L3...). Nunca fichas, mapas ou livros do dono: nomes de
 * persona e condições com id `lab_`.
 *
 * As técnicas saem do Salvar do editor (`cartaoComAMecanica`, o modelo "golpe" com o que cada uma pede), como o mestre
 * as montaria; a Invocação sai como o editor grava a peça (o Tipo pelas peças).
 *
 * Sem Golpe genérico (sobras da L1, 29/11/2026): a reserva de toda persona é o Atacar (sem arma, o dano é a Força), que
 * o app aceita sempre, e a técnica de golpe de cada uma bate mais que a Força dela. O robô do balanceador bate com o
 * golpe mais forte (`golpesNoAlvo` em `lib/treino/robo.ts`): o Golpe livre de 40 de antes ganhava de 7 técnicas, o
 * Atacar do Brakka (Força 60) ganhava do Golpe Sangrento de 55, e o estresse nunca via essas técnicas saírem.
 *
 * Só para teste: o estresse (`estresse.test.ts`), a Arena (`components/arena/arenaComoMesa.test.ts`) e a jornada por
 * cliques (`e2e/helpers/laboratorio.ts`, que grava estas fichas no disco de mentira).
 */
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { CARTOES_DO_KIT_MAGNETICO, fichaComOKitMagnetico } from '../../components/batalha/editor/kitMagnetico'
import { comATecnicaNaForma } from '../../components/batalha/editor/pecas/ligacoes'
import type { CondicaoPropria } from '../../types/map'
import type { Caracteristica } from '../caracteristicas/tipos'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { lerCondicaoPropria } from '../condicoesProprias'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import type { MecanicaV1, ReacaoDaMecanica } from '../batalha/mecanica/modelo'
import { PECA_DE_PARTIDA, type PecaDevolve, type PecaGatilho, type PecaPergunta, type PecaTransformacao } from '../batalha/mecanica/pecas'
import { mecanicaDoModelo, mecanicaDoModeloNovo, type IdDoModelo } from '../batalha/mecanica/modelos'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../batalha/requisitos/modelo'
import { camposComTextoGerado } from '../batalha/mecanica/textoGerado'
import { novoCartao, type CartaoDaFicha, type MecanicaGuardada, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'

export const SISTEMA_DO_LABORATORIO = SISTEMA_ONE_PIECE

/** A condição criada pelo mestre do teste: "Efeito na vez" de 5 (a criada de antes, `regra: 'vida'`, lida como peças). */
const FERIDA_ABERTA_CRUA = { id: 'lab_cond_ferida_aberta', nome: 'Ferida Aberta', cor: '#b8433a', simbolo: 'gota', regra: 'vida', n: 5 }

function lida(cru: Record<string, unknown>): CondicaoPropria {
  const propria = lerCondicaoPropria(cru)
  if (propria === null) throw new Error(`a condição ${String(cru.nome)} não leu`)
  return propria
}

export const FERIDA_ABERTA: CondicaoPropria = lida(FERIDA_ABERTA_CRUA)

/** O catálogo do mestre do laboratório (o que a Arena lê por `catalogoDeCondicoes`). */
export const CONDICOES_DO_LABORATORIO: readonly CondicaoPropria[] = [FERIDA_ABERTA]

/** A técnica pelo Salvar do editor: o modelo (o "golpe", se nada for dito) com o que `mudar` pede. Recusada = erro (é bug da persona). */
export function tecnica(nome: string, dono: Personagem, mudar: (modelo: MecanicaV1) => MecanicaV1, modelo: IdDoModelo = 'golpe'): CartaoDaFicha {
  const doModelo = mecanicaDoModelo(modelo, SISTEMA_DO_LABORATORIO)
  const montado = cartaoComAMecanica(novoCartao(nome), mudar(doModelo), 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

/** O dano fixo do modelo "golpe" trocado por `n`. */
export function comDano(golpe: MecanicaV1, n: number): MecanicaV1['dano'] {
  return golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: String(n) } }
}

/** O golpe simples de uma persona: Ação Simples, sem custo, 1 inimigo. */
function golpeLivre(nome: string, dono: Personagem, dano: number, alcance?: number): CartaoDaFicha {
  return tecnica(nome, dono, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, ...(alcance === undefined ? {} : { alcance }) }, dano: comDano(golpe, dano) }))
}

/** A Invocação como o editor grava a peça (o Tipo sai "Ativa"; o menu a reconhece pela peça). */
function invocacao(id: string, nome: string, criatura: string, vida: number, dano: number, max: number): CartaoDaFicha {
  const mecanica: MecanicaGuardada = {
    versao: 5,
    acao: 'simples',
    custos: [],
    alvo: { quem: 'escolha', forma: { tipo: 'um' } },
    teste: { tipo: 'reacao' },
    pecas: [{ tipo: 'invocacao', nome: criatura, vida, dano, casas: 2, max, concentracao: 0, ultra: false, carga: 3 }],
  }
  return { id, nome, campos: camposComTextoGerado({}, mecanica, SISTEMA_DO_LABORATORIO, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

/**
 * L3 (o Devolve combinável): a técnica no lugar da reação, como o editor grava: o modelo "Bloqueio" (20 SP, recarga 2) com a
 * defesa da linha Reação e a peça Devolve o golpe.
 */
export function reacaoQueDevolve(nome: string, dono: Personagem, defesa: ReacaoDaMecanica['defesa'], devolve: Omit<PecaDevolve, 'tipo'>): CartaoDaFicha {
  return tecnica(nome, dono, (bloqueio) => ({ ...bloqueio, reacao: { defesa }, pecas: [{ tipo: 'devolve', ...devolve }] }), 'bloqueio')
}

/** O Revide do Brakka (L3): rola o d20 (Força; 12 ou mais anula) e, se desviar, devolve o golpe inteiro em quem bateu. */
export function revide(dono: Personagem): CartaoDaFicha {
  return reacaoQueDevolve('Revide', dono, { tipo: 'rola', atributos: ['forca'], anulaCom: 12 }, { escolha: false, divide: 7, soma: '', porcento: 100, de: 'golpe', quando: 'desviou' })
}

/**
 * L3 (FORA): o "Comando: Ataque!" da Mira, como o editor grava (o modelo "buff" sem o selo): Ação Bônus, sem custo, em um
 * aliado (a Presa), que age fora da vez na hora, só com o Atacar e de graça. Recarga 2: o robô não o repete toda vez.
 */
export function comandoAtaque(dono: Personagem): CartaoDaFicha {
  return tecnica('Comando: Ataque!', dono, (buff) => ({ ...buff, custos: [], limite: { recarga: 2 }, efeitos: [{ tipo: 'foraDaVez', acao: 'atacar', deGraca: true, de: 'alvo' }] }), 'buff')
}

/**
 * L5 (GAT): a passiva com uma peça Dispara sozinha, como o Salvar do editor grava (a base de toda passiva montada, o Fôlego
 * de Batalha, só com esta peça). Recusada = erro (é bug do caso).
 */
export function passivaComGatilho(nome: string, dono: Personagem, gatilho: Omit<PecaGatilho, 'tipo' | 'n' | 'vezes' | 'pergunta'> & Partial<Pick<PecaGatilho, 'pergunta' | 'n' | 'vezes'>>): CartaoDaFicha {
  const mecanica: MecanicaV1 = { ...mecanicaDoModeloNovo('folegoDeBatalha', SISTEMA_DO_LABORATORIO), pecas: [{ tipo: 'gatilho', n: 2, vezes: 'sempre', pergunta: false, ...gatilho }] }
  const montado = cartaoComAMecanica(novoCartao(nome), mecanica, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

/** A ficha com mais técnicas no fim da aba (o teste que precisa de uma técnica que a persona não tem). */
export const comAs = (personagem: Personagem, cartoes: readonly CartaoDaFicha[]): Personagem => ({ ...personagem, abas: { ...personagem.abas, [ABA_DAS_TECNICAS]: [...(personagem.abas[ABA_DAS_TECNICAS] ?? []), ...cartoes] } })

/** A ficha base da persona: atributos de 20 (mais o que ela pede), a vida e o SP pedidos, sem Escudo. */
function base(nome: string, atributos: Record<string, number>, hp: number, sp = 200): Personagem {
  return ficha(nome, { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20, ...atributos }, { hp, sp, escudo: 0 }, {})
}

export interface PersonaDoLaboratorio {
  ficha: Personagem
  /** O estilo (a tabela do §2 do plano). */
  estilo: string
}

function persona(nome: string, estilo: string, atributos: Record<string, number>, hp: number, cartoes: (dono: Personagem) => CartaoDaFicha[]): PersonaDoLaboratorio {
  const dono = base(nome, atributos, hp)
  return { ficha: comAs(dono, cartoes(dono)), estilo }
}

// ── As técnicas que a L1 prova na Arena ──

export const geomante = persona('Geomante', 'terreno', { espirito: 40, agilidade: 30 }, 500, (dono) => [
  // Onda Sísmica: Mover longe 2 (o empurrão do kit magnético), sem teste para não sair do lugar. 25 de dano: acima da Força 20.
  tecnica('Onda Sísmica', dono, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 25), efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'longe', casas: 2 }] })),
  // Lamaçal: a zona de 2 rodadas em volta de quem usa; o inimigo dentro fica Lento.
  tecnica('Lamaçal', dono, (golpe) => ({
    ...golpe,
    custos: [],
    alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2 } },
    teste: { tipo: 'naoErra' },
    dano: undefined,
    efeitos: [{ tipo: 'zona', rodadas: 2, presa: 'chao', pegas: [{ quem: 'inimigos', condicao: { nome: 'Lento', turnos: 2 } }] }],
  })),
])

/**
 * L3 (GUA): o "Guardado" criado na técnica (a `propria`, como o editor grava): no Dano e cura, 100% do dano que quem tem
 * recebe vai para quem pôs, se estiver a até 1 casa (o interceptar). Positiva, 2 turnos.
 */
export const GUARDADO: CondicaoNaHabilidade = {
  nome: 'Guardado',
  cor: '#4a7fb5',
  simbolo: 'escudo',
  tipo: 'positiva',
  pecas: [{ tipo: 'danoCura', guarda: { porcento: 100, casas: 1 } }],
  prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  saidas: [],
}

/** A Guarda do Bastião (L3, GUA): Ação Simples, sem custo, em um aliado, que fica Guardado (o dano dele vem para o Bastião). */
export function guarda(dono: Personagem): CartaoDaFicha {
  return tecnica('Guarda', dono, (buff) => ({ ...buff, acao: 'simples', custos: [], efeitos: [{ tipo: 'selo', nome: GUARDADO.nome, duracao: 2, propria: GUARDADO }] }), 'buff')
}

// Golpe de Escudo de 40 (era 30, perdia para o Golpe livre de 40): com 30, contra a Clériga que se cura, a luta passava
// das 40 rodadas (3 de 10, no estresse das sobras da L1). L3 (GUA): a Guarda.
export const bastiao = persona('Bastião', 'tanque', { resistencia: 60, agilidade: 10 }, 700, (dono) => [golpeLivre('Golpe de Escudo', dono, 40), guarda(dono)])

/** A Presa, a loba da Mira (a ficha ligada como companion; NPC). */
const presaBase: Personagem = { ...base('Presa', { agilidade: 45, forca: 35 }, 300), tipo: 'npc' }
export const presa: PersonaDoLaboratorio = { ficha: comAs(presaBase, [golpeLivre('Mordida', presaBase, 20)]), estilo: 'companion da Mira' }

const GRUPO_DA_PRESA: Caracteristica = { tipo: 'companion', id: 'lab_grupo_da_presa', nome: 'Loba', limite: 1, ligados: [{ personagemId: presa.ficha.id, modo: 'luta' }] }

const miraBase: Personagem = { ...base('Mira', { agilidade: 50, carisma: 40 }, 500), caracteristicas: [GRUPO_DA_PRESA] }
export const mira: PersonaDoLaboratorio = {
  ficha: comAs(miraBase, [
    // Comando: Morder: a condição criada do catálogo ("Ferida Aberta", Efeito na vez 5) no inimigo, sem errar. 25 de dano: acima da Força 20.
    tecnica('Comando: Morder', miraBase, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 25), efeitos: [{ tipo: 'selo', nome: FERIDA_ABERTA.nome, duracao: 3 }] })),
    comandoAtaque(miraBase),
  ]),
  estilo: 'domadora',
}

// ── As outras personas da fase A (o que já dá para montar hoje) ──

export const kael = persona('Kael', 'invocador de armaduras', { espirito: 50 }, 500, () => [invocacao('lab_tec_armadura_viva', 'Armadura Viva', 'Armadura', 150, 40, 1)])
export const morvath = persona('Morvath', 'necromante', { espirito: 45 }, 450, (dono) => [invocacao('lab_tec_erguer_esqueleto', 'Erguer Esqueleto', 'Esqueleto', 80, 20, 3), golpeLivre('Toque Gélido', dono, 30)])
export const yume = persona('Yume', 'ilusionista', { carisma: 50, agilidade: 40 }, 450, (dono) => [
  tecnica('Lâmina Ilusória', dono, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 25), efeitos: [{ tipo: 'selo', nome: 'Confuso', duracao: 2 }] })),
])
// Força 40: sem técnica de dano, a reserva dela é o Atacar, e com a Força 20 de todos a luta contra a Yume e contra o
// Bastião passava das 40 rodadas (7 de 10 em cada par, no estresse das sobras da L1). 40 é o dano do Golpe de antes.
export const cleriga = persona('Clériga', 'cura e luz', { espirito: 50, forca: 40 }, 500, (dono) => [
  // Luz Sagrada: o modelo "cura" do editor (com o custo de SP dele) curando 40. Sem custo, o estresse da L1 achou a
  // cura sem fim empatando a luta com o robô além das 40 rodadas (10 de 10 contra o Bastião).
  tecnica('Luz Sagrada', dono, (cura) => ({ ...cura, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: '40' }, emQuem: 'alvo' }] }), 'cura'),
])
export const sombra = persona('Sombra', 'assassino', { agilidade: 60, forca: 40 }, 450, (dono) => [
  // 45 de dano: acima da Força 40 dela.
  tecnica('Toxina Cumulativa', dono, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 45), efeitos: [{ tipo: 'selo', nome: 'Envenenado', duracao: 3 }] })),
])
// 70 de dano: acima da Força 60 dele (com 55, o Atacar sem arma ganhava sempre).
// L3: o Revide (o Devolve combinável no d20).
export const brakka = persona('Brakka', 'berserker', { forca: 60 }, 600, (dono) => [golpeLivre('Golpe Sangrento', dono, 70), revide(dono)])
export const lyra = persona('Lyra', 'maga de fogo e gelo', { espirito: 60 }, 450, (dono) => [
  tecnica('Sangue em Chamas', dono, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 35), efeitos: [{ tipo: 'selo', nome: 'Queimando', duracao: 2 }] })),
])
export const rosa = persona('Rosa', 'atiradora', { percepcao: 60, agilidade: 40 }, 450, (dono) => [golpeLivre('Tiro Certeiro', dono, 45, 8)])

/** As 11 personas da fase A, na ordem do plano (a Presa fica de fora: é companion da Mira). */
export const PERSONAS: readonly PersonaDoLaboratorio[] = [kael, morvath, yume, mira, bastiao, cleriga, geomante, sombra, brakka, lyra, rosa]

/**
 * L4 (ACU, o pedido do dono de 27-28/11): o Vagn do kit magnético, fora das 11 personas (o estresse e o balanceador não o
 * veem; só a jornada da pergunta do acumulador). O Soco Magnético (Ação Livre, até 12 casas: a Arena põe os lados longe, não erra, 25) leva a Carga Magnética:
 * sobe 1 ao acertar, no máximo 1 por rodada (o chip "1/1 nesta rodada"), só com Sim na pergunta "O alvo tem algo
 * magnético?" (o NPC responde Não).
 */
export const CARGA_DO_VAGN: AcumuladorDaFicha = {
  v: VERSAO_DO_ACUMULADOR,
  id: 'acu_carga_magnetica',
  nome: 'Carga Magnética',
  maximo: 3,
  sobe: [{ quando: 'acerta', quanto: 1, porRodada: 1, pergunta: { texto: 'O alvo tem algo magnético?', padrao: false } }],
  desce: [{ quando: 'fimDaBatalha' }],
  ganho: { ganho: 'nada' },
}
const vagnBase = base('Vagn', { forca: 40 }, 500)
const socoMagnetico = tecnica('Soco Magnético', vagnBase, (golpe) => ({ ...golpe, acao: 'livre', custos: [], alvo: { ...golpe.alvo, alcance: 12 }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 25) }))
export const vagn: PersonaDoLaboratorio = { ficha: comAs(vagnBase, [{ ...socoMagnetico, acumulador: { ...CARGA_DO_VAGN } }]), estilo: 'kit magnético (a pergunta do acumulador)' }

/** As fichas que vão para o disco de mentira da jornada: as personas, a Presa e o Vagn (L4 ACU). */
// L5 (GAT): a jornada da Arena. O Ragnar (berserker) com a Sede de Sangue (ao derrubar: cura 30 e age fora da vez), ferido
// (500 de 600) para a cura aparecer, e o Golpe Sangrento de longe (12 casas: na Arena ninguém precisa andar). O Recruta é o
// alvo que cai num golpe. Fora das PERSONAS: o estresse e o balanço de sempre não mudam.
const ragnarBase = base('Ragnar', { forca: 60 }, 600)
export const ragnar: PersonaDoLaboratorio = {
  ficha: { ...comAs(ragnarBase, [golpeLivre('Golpe Sangrento', ragnarBase, 70, 12), passivaComGatilho('Sede de Sangue', ragnarBase, { quando: 'aoDerrubar', efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 30, turnos: 1 }, { tipo: 'foraDaVez', acao: 'qualquer', deGraca: false }] })]), recursos: { ...ragnarBase.recursos, hp: 500 } },
  estilo: 'berserker (os gatilhos novos)',
}
const recrutaBase = base('Recruta', { agilidade: 1, resistencia: 1 }, 40)
export const recruta: PersonaDoLaboratorio = { ficha: comAs(recrutaBase, [golpeLivre('Soco', recrutaBase, 5)]), estilo: 'o alvo que cai num golpe' }

/**
 * L5c (GAT, a Pele de Pedra do Kael): a Pedra é a forma à mão da aba Transformações (Livre, leva 50% menos de dano); a Pele
 * de Pedra, a passiva com o "Ao ser atingido (antes do dano)" que liga a Pedra de graça, e o mesmo golpe já sai cortado.
 */
export const NOME_DA_PEDRA = 'Pedra'
export const PEDRA: CartaoDaFicha = { ...novoCartao(NOME_DA_PEDRA), id: 'lab_forma_pedra', campos: { acao: 'Livre', danoRecebido: '-50%' } }

/** A ficha com a Pele de Pedra e a forma Pedra (o Kael do plano; o teste, o robô e a jornada). */
export function comAPeleDePedra(dono: Personagem): Personagem {
  const pele = passivaComGatilho('Pele de Pedra', dono, { quando: 'aoSerAtingido', efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: NOME_DA_PEDRA }, deGraca: true }] })
  const comPele = comAs(dono, [pele])
  return { ...comPele, abas: { ...comPele.abas, transformacoes: [...(comPele.abas.transformacoes ?? []), PEDRA] } }
}

// L5c: o Kael da jornada da Arena com a Pele de Pedra. Outro nome e fora das PERSONAS: o Kael de sempre (o estresse, o
// balanço) não muda, e a Arena não mostra dois "Kael".
const kaelDePedraBase = base('Kael de Pedra', { espirito: 50 }, 500)
export const kaelDePedra: PersonaDoLaboratorio = { ficha: comAPeleDePedra(kaelDePedraBase), estilo: 'invocador de armaduras (a Pele de Pedra)' }

/**
 * L10b (FRM, o Urso do Kael): a forma montada como o Salvar do editor a grava ("Ligar e manter", Ação Livre, sem custo,
 * até desligar, sem Fadiga), com as partes que o teste pede.
 */
export function formaMontada(nome: string, dono: Personagem, partes: Partial<PecaTransformacao>): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const peca: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 0, mods: [], naoErra: false, fadiga: false, ...partes }
  const montado = cartaoComAMecanica(novoCartao(nome), { ...base, uso: 'manter', acao: 'livre', custos: [], limite: {}, pecas: [peca] }, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

/** O Urso do plano (L10, teste 1): ao ligar, o Rugido (Amedrontado nos inimigos a até 2 casas); Escudo 150; acaba quando zera. */
export const PARTES_DO_URSO: Partial<PecaTransformacao> = { aoLigar: { casas: 2, quem: 'inimigos', condicao: { nome: 'Amedrontado', turnos: 2 } }, escudo: 150, acabaQuando: { escudoZerou: true } }

// L10b: o Kael da jornada da Arena com o Urso. Outro nome e fora das PERSONAS: o Kael de sempre (o estresse, o balanço) não
// muda, e a Arena não mostra dois "Kael".
const kaelFeraBase = base('Kael Fera', { espirito: 50 }, 500)
export const kaelFera: PersonaDoLaboratorio = { ficha: { ...kaelFeraBase, abas: { ...kaelFeraBase.abas, transformacoes: [formaMontada('Urso', kaelFeraBase, PARTES_DO_URSO)] } }, estilo: 'invocador de armaduras (vira Urso)' }

// Transformações (M2, docs/design/transformacoes/PLANO.md): o Kael Dragão da jornada da forma em níveis pelo editor. Grupo
// Dragão: Fogo 1 e Fogo 2 (Ligar e manter, ação livre); o Sopro pede "Numa forma Fogo 1"; a Patada não pede nada. Outro nome
// e fora das PERSONAS, como o Kael Fera: o estresse e o balanço não mudam.
const kaelDragaoBase = base('Kael Dragão', { espirito: 50 }, 500)
const FOGO_1 = formaMontada('Fogo 1', kaelDragaoBase, { grupo: 'Dragão' })
const FOGO_2 = formaMontada('Fogo 2', kaelDragaoBase, { grupo: 'Dragão' })
const SOPRO = comATecnicaNaForma(tecnica('Sopro', kaelDragaoBase, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 40) })), { id: FOGO_1.id, nome: FOGO_1.nome }, true)
const PATADA = tecnica('Patada', kaelDragaoBase, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 20) }))
const kaelDragaoComAsTecnicas = comAs(kaelDragaoBase, [SOPRO, PATADA])
export const kaelDragao: PersonaDoLaboratorio = { ficha: { ...kaelDragaoComAsTecnicas, abas: { ...kaelDragaoComAsTecnicas.abas, transformacoes: [FOGO_1, FOGO_2] } }, estilo: 'forma em níveis (Fogo 1 e Fogo 2)' }

// L10 ("Ficou da L10" (b)): a Lyra da jornada do editor (PCU), com 35 de vida e o Pacto Variável de respostas de graça; o
// mestre põe o preço em HP no editor, por cliques. Outro nome e fora das PERSONAS, como o Kael Fera.
const PACTO_DE_GRACA: PecaPergunta = { tipo: 'pergunta', npc: 'primeira', perguntas: [{ texto: 'Quanto você paga?', respostas: [{ nome: 'Fraco', dano: 20, perfuracao: 0 }, { nome: 'Forte', dano: 100, perfuracao: 0 }] }] }
const lyraDoPactoBase = base('Lyra do Pacto', { espirito: 50 }, 35)
export const lyraDoPacto: PersonaDoLaboratorio = {
  ficha: comAs(lyraDoPactoBase, [tecnica('Pacto Variável', lyraDoPactoBase, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30), pecas: [PACTO_DE_GRACA] }))]),
  estilo: 'paga o golpe com a vida (o Pacto Variável)',
}

/**
 * L6 (PRO): o Provocado criado na técnica. O forte é o bloqueio "Só mira quem pôs" (o golpe de alvo escolhido em outro é
 * recusado); o leve é o Ataca com desvantagem "contra quem não é quem pôs". Negativas, 2 turnos.
 */
export const PROVOCADO: CondicaoNaHabilidade = {
  nome: 'Provocado',
  cor: '#c0533a',
  simbolo: 'escudo',
  tipo: 'negativa',
  pecas: [{ tipo: 'bloqueio', itens: { soMiraQuemPos: true } }],
  prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  saidas: [],
}
export const PROVOCADO_LEVE: CondicaoNaHabilidade = { ...PROVOCADO, nome: 'Provocado (leve)', pecas: [{ tipo: 'ataque', faz: 'desvantagem', naoQuemPos: true }] }

/**
 * O Provocar do Bastião (L6, PRO): Ação Simples, sem custo, não erra, até 12 casas (na Arena ninguém precisa andar), 45 de
 * dano (acima do Golpe de Escudo: o robô o usa) e o Provocado.
 */
export function provocar(dono: Personagem, condicao: CondicaoNaHabilidade = PROVOCADO): CartaoDaFicha {
  return tecnica('Provocar', dono, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 12 }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 45), efeitos: [{ tipo: 'selo', nome: condicao.nome, duracao: 2, propria: condicao }] }))
}

/** L6 (ACO): a Inspirar Pressa da Clériga (+1 Simples) e a Lentidão (−1 Bônus), condições de 1 turno (a próxima vez). */
export const PRESSA: CondicaoNaHabilidade = { nome: 'Pressa', cor: '#d9a441', simbolo: 'gota', tipo: 'positiva', pecas: [{ tipo: 'acoes', simples: 1 }], prazo: { modo: 'turnos', n: 1, deNovo: 'renova' }, saidas: [] }
export const LENTIDAO: CondicaoNaHabilidade = { nome: 'Lentidão', cor: '#5b6c8f', simbolo: 'gota', tipo: 'negativa', pecas: [{ tipo: 'acoes', bonus: -1 }], prazo: { modo: 'turnos', n: 1, deNovo: 'renova' }, saidas: [] }

/** A Inspirar Pressa (Ação Simples, sem custo, em um aliado; a Bônus o One Piece só dá por extra): a Pressa na próxima vez dele. */
export function inspirarPressa(dono: Personagem): CartaoDaFicha {
  return tecnica('Inspirar Pressa', dono, (buff) => ({ ...buff, acao: 'simples', custos: [], efeitos: [{ tipo: 'selo', nome: PRESSA.nome, duracao: 1, propria: PRESSA }] }), 'buff')
}

// L6: o Bastião da jornada da Arena com o Provocar. Outro nome e fora das PERSONAS: o Bastião de sempre (o estresse, o
// balanço, a Guarda) não muda.
const bastiaoProvocadorBase = base('Bastião Provocador', { resistencia: 60, agilidade: 10 }, 700)
export const bastiaoProvocador: PersonaDoLaboratorio = { ficha: comAs(bastiaoProvocadorBase, [golpeLivre('Golpe de Escudo', bastiaoProvocadorBase, 40), provocar(bastiaoProvocadorBase)]), estilo: 'tanque (o Provocar)' }

/**
 * L6 (LAD): o Encantado e o Erguido criados na técnica, com o bloqueio "Luta por quem pôs" (quem tem fica do lado de quem
 * pôs). O Encantado dura 2 turnos; o Erguido, até o mestre tirar (a batalha inteira).
 */
export const ENCANTADO: CondicaoNaHabilidade = {
  nome: 'Encantado',
  cor: '#b05fc4',
  simbolo: 'gota',
  tipo: 'negativa',
  pecas: [{ tipo: 'bloqueio', itens: { lutaPorQuemPos: true } }],
  prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  saidas: [],
}
export const ERGUIDO: CondicaoNaHabilidade = { ...ENCANTADO, nome: 'Erguido', cor: '#5f6b7a', prazo: { modo: 'batalha', deNovo: 'renova' } }

/** O Encantar da Yume (L6, LAD): o modelo Debuff (Ação Simples, recarga 2), sem custo, não erra, até 12 casas, com o Encantado. */
export function encantar(dono: Personagem): CartaoDaFicha {
  const cartao = tecnica('Encantar', dono, (debuff) => ({ ...debuff, custos: [], alvo: { ...debuff.alvo, alcance: 12 }, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: ENCANTADO.nome, duracao: 2, propria: ENCANTADO }] }), 'debuff')
  // O Tipo escrito ("Debuff") sai das peças, como o Salvar do editor grava: é por ele que o robô a lê como Debuff.
  return cartao.mecanica === undefined ? cartao : { ...cartao, campos: camposComTextoGerado(cartao.campos, cartao.mecanica, SISTEMA_DO_LABORATORIO, 'tecnica') }
}

/** O Erguer do Morvath (L6, LAD): o modelo Reviver (25% da vida, 1 vez por batalha), sem custo, no INIMIGO caído, com o Erguido. */
export function erguer(dono: Personagem): CartaoDaFicha {
  return tecnica('Erguer', dono, (reviver) => ({ ...reviver, custos: [], alvo: { ...reviver.alvo, quem: 'inimigos', alcance: 12 }, efeitos: [...reviver.efeitos, { tipo: 'selo', nome: ERGUIDO.nome, duracao: 'ateTirar', propria: ERGUIDO }] }), 'reviver')
}

// L6 (LAD): a Yume da jornada da Arena com o Encantar. Outro nome e fora das PERSONAS: a Yume de sempre não muda.
const yumeEncantadoraBase = base('Yume Encantadora', { carisma: 50, agilidade: 40 }, 450)
export const yumeEncantadora: PersonaDoLaboratorio = { ficha: comAs(yumeEncantadoraBase, [golpeLivre('Lâmina Ilusória', yumeEncantadoraBase, 25, 12), encantar(yumeEncantadoraBase)]), estilo: 'ilusionista (o Encantar)' }

// L6c (LAD): o Morvath da jornada do Erguer, com o Erguer. Outro nome e fora das PERSONAS: o Morvath de sempre não muda.
const morvathErguedorBase = base('Morvath Erguedor', { espirito: 45 }, 450)
export const morvathErguedor: PersonaDoLaboratorio = { ficha: comAs(morvathErguedorBase, [golpeLivre('Toque Gélido', morvathErguedorBase, 30), erguer(morvathErguedorBase)]), estilo: 'necromante (o Erguer)' }

// ── L7 (MOV): os rumos novos do Mover, com outros nomes e fora das PERSONAS (as de sempre não mudam) ──

/** A Substituição da Yume (L7, MOV): Ação Simples, sem custo, num aliado a até 12 casas: os dois trocam de lugar. */
export function substituicao(dono: Personagem): CartaoDaFicha {
  return tecnica('Substituição', dono, (buff) => ({ ...buff, acao: 'simples', custos: [], alvo: { ...buff.alvo, alcance: 12 }, efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'perto', casas: 12, ate: 'troca' }] }), 'buff')
}

/** O Salto Ilusório da Yume (L7, MOV): sem dano, a casa escolhida (a área de 1 casa "em volta de uma casa") a até 4 casas. */
export function saltoIlusorio(dono: Personagem): CartaoDaFicha {
  return tecnica('Salto Ilusório', dono, (golpe) => ({
    ...golpe,
    custos: [],
    alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 1, centro: 'ponto' }, alcance: 4 },
    teste: { tipo: 'naoErra' },
    dano: undefined,
    efeitos: [{ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 4, ate: 'casa' }],
  }))
}

/** O Vórtice do Geomante (L7, MOV): raio 2 "em volta de uma casa" a até 8 casas, 10 de dano, puxa 3 casas para o centro. */
export function vortice(dono: Personagem): CartaoDaFicha {
  return tecnica('Vórtice', dono, (golpe) => ({
    ...golpe,
    custos: [],
    alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2, centro: 'ponto' }, alcance: 8 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 10),
    efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'perto', casas: 3, de: 'centro' }],
  }))
}

/** O Resgate do Bastião (L7, MOV): Ação Simples, sem custo, num aliado a até 6 casas, puxado até 5 casas para perto dele. */
export function resgate(dono: Personagem): CartaoDaFicha {
  return tecnica('Resgate', dono, (buff) => ({ ...buff, acao: 'simples', custos: [], alvo: { ...buff.alvo, alcance: 6 }, efeitos: [{ tipo: 'mover', quem: 'alvo', rumo: 'perto', casas: 5 }] }), 'buff')
}

/** A Muralha do Geomante (L7, MUR): a linha de 3 à frente vira parede por 2 rodadas, sem pega; `visao` = a Muralha Alta, que tapa a mira também. */
export function muralha(dono: Personagem, nome: string, bloqueia: 'passagem' | 'visao'): CartaoDaFicha {
  return tecnica(nome, dono, (golpe) => ({
    ...golpe,
    custos: [],
    // "Inclui diagonal": a Muralha também sai na diagonal (a zona guarda a diagonal da linha).
    alvo: { quem: 'todos', forma: { tipo: 'linha', casas: 3, diagonal: true } },
    teste: { tipo: 'naoErra' },
    dano: undefined,
    efeitos: [{ tipo: 'zona', rodadas: 2, presa: 'chao', pegas: [], bloqueia }],
  }))
}

const yumeSubstitutaBase = base('Yume Substituta', { carisma: 50, agilidade: 40 }, 450)
export const yumeSubstituta: PersonaDoLaboratorio = { ficha: comAs(yumeSubstitutaBase, [golpeLivre('Lâmina Ilusória', yumeSubstitutaBase, 25, 12), substituicao(yumeSubstitutaBase), saltoIlusorio(yumeSubstitutaBase)]), estilo: 'ilusionista (a Substituição e o Salto)' }
/** A cópia ilusória da Yume: no laboratório, uma ficha aliada (a Invocação dela é o fluxo do Kael, provado na L2). */
const copiaBase = base('Cópia Ilusória', { carisma: 50, agilidade: 40 }, 100)
export const copiaIlusoria: PersonaDoLaboratorio = { ficha: comAs(copiaBase, [golpeLivre('Lâmina Ilusória', copiaBase, 10)]), estilo: 'a cópia da Yume' }
const geomanteDoVorticeBase = base('Geomante do Vórtice', { espirito: 40, agilidade: 30 }, 500)
export const geomanteDoVortice: PersonaDoLaboratorio = { ficha: comAs(geomanteDoVorticeBase, [golpeLivre('Pedrada', geomanteDoVorticeBase, 25), vortice(geomanteDoVorticeBase)]), estilo: 'terreno (o Vórtice)' }
const bastiaoDoResgateBase = base('Bastião do Resgate', { resistencia: 60, agilidade: 10 }, 700)
export const bastiaoDoResgate: PersonaDoLaboratorio = { ficha: comAs(bastiaoDoResgateBase, [golpeLivre('Golpe de Escudo', bastiaoDoResgateBase, 40), resgate(bastiaoDoResgateBase)]), estilo: 'tanque (o Resgate)' }
const geomanteDaMuralhaBase = base('Geomante da Muralha', { espirito: 40, agilidade: 30 }, 500)
export const geomanteDaMuralha: PersonaDoLaboratorio = {
  ficha: comAs(geomanteDaMuralhaBase, [golpeLivre('Pedrada', geomanteDaMuralhaBase, 25), muralha(geomanteDaMuralhaBase, 'Muralha de Pedra', 'passagem'), muralha(geomanteDaMuralhaBase, 'Muralha Alta', 'visao')]),
  estilo: 'terreno (a Muralha)',
}

/**
 * A Sentinela do Bastião (L7, PER): a passiva com o Dispara sozinha "quando um inimigo foge de perto (até 1 casa)", 1 vez
 * por rodada, que age fora da vez só com o Atacar, de graça (o ataque de oportunidade).
 */
export function sentinela(dono: Personagem): CartaoDaFicha {
  return passivaComGatilho('Sentinela', dono, { quando: 'inimigoSai', n: 1, vezes: 'umaPorRodada', efeitos: [{ tipo: 'foraDaVez', acao: 'atacar', deGraca: true }] })
}

// L7 (PER): o Bastião da Sentinela. Outro nome e fora das PERSONAS, como o do Resgate: o estresse segue igual.
const bastiaoSentinelaBase = base('Bastião Sentinela', { resistencia: 60, agilidade: 10 }, 700)
export const bastiaoSentinela: PersonaDoLaboratorio = { ficha: comAs(bastiaoSentinelaBase, [golpeLivre('Golpe de Escudo', bastiaoSentinelaBase, 40), sentinela(bastiaoSentinelaBase)]), estilo: 'tanque (a Sentinela)' }

/**
 * L7e ("Ficou da L7d" (b)): a Sentinela que deixa QUALQUER ação fora da vez. A do Bastião Sentinela deixa só o Atacar, e a
 * Mão nua não confere o alcance: com esta, o ataque de oportunidade sai com a técnica corpo a corpo (o Golpe de Escudo), e a
 * mira prova que não cai no "Fora do alcance" em quem fugiu.
 */
export function sentinelaDeQualquerAcao(dono: Personagem): CartaoDaFicha {
  return passivaComGatilho('Sentinela', dono, { quando: 'inimigoSai', n: 1, vezes: 'umaPorRodada', efeitos: [{ tipo: 'foraDaVez', acao: 'qualquer', deGraca: true }] })
}

// L7e: o Bastião Vigia. Outro nome e fora das PERSONAS, como o Sentinela: o estresse segue igual.
const bastiaoVigiaBase = base('Bastião Vigia', { resistencia: 60, agilidade: 10 }, 700)
export const bastiaoVigia: PersonaDoLaboratorio = { ficha: comAs(bastiaoVigiaBase, [golpeLivre('Golpe de Escudo', bastiaoVigiaBase, 40), sentinelaDeQualquerAcao(bastiaoVigiaBase)]), estilo: 'tanque (a Sentinela de qualquer ação)' }

/** L4 (9b-SOS (a)): a Punhalada, 45 de dano, x2 "só se pelas costas do alvo" (o multiplicador extra com o "Só se"). */
export function punhalada(dono: Personagem): CartaoDaFicha {
  return tecnica('Punhalada', dono, (golpe) => {
    const dano = comDano(golpe, 45)
    if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
    return { ...golpe, custos: [], dano: { ...dano, multiplicadores: { ...dano.multiplicadores, extra: [{ nome: 'Pelas costas', vezes: 2, soSe: [{ id: 's1', tipo: 'alvoDeCostas' }] }] } } }
  })
}

// L4 (9b-SOS (a)): a Sombra da jornada "pelas costas" da Arena. Outro nome e fora das PERSONAS: a Sombra de sempre (o
// estresse, o balanço) não muda.
const sombraDaPunhaladaBase = base('Sombra da Punhalada', { agilidade: 60, forca: 40 }, 450)
export const sombraDaPunhalada: PersonaDoLaboratorio = { ficha: comAs(sombraDaPunhaladaBase, [punhalada(sombraDaPunhaladaBase)]), estilo: 'assassino (a Punhalada)' }

/**
 * "Ficou da 9b-EMQ" (e): a Luz Sagrada de raio 1 de verdade (3x3 em volta de quem usa), que pega todos e não erra: 30 de
 * dano só nos inimigos, cura 40 só nos aliados e o Ofuscado (2 rodadas) só nos inimigos (o "Pega em" do selo).
 */
export function luzSagradaDeRaio1(dono: Personagem): CartaoDaFicha {
  return tecnica('Luz Sagrada', dono, (golpe) => {
    const dano = comDano(golpe, 30)
    if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
    return {
      ...golpe,
      custos: [],
      alvo: { quem: 'todos', forma: { tipo: 'quadrado', lado: 3, centro: 'si' } },
      teste: { tipo: 'naoErra' },
      dano: { ...dano, lado: 'inimigos' },
      efeitos: [
        { tipo: 'cura', recurso: 'hp', quanto: { formula: '40' }, emQuem: 'alvo', lado: 'aliados' },
        { tipo: 'selo', nome: 'Ofuscado', duracao: 2, natureza: 'debuff', lado: 'inimigos' },
      ],
    }
  })
}

// "Ficou da 9b-EMQ" (e): a Clériga da jornada da Luz Sagrada na Arena. Outro nome e fora das PERSONAS: a Clériga de
// sempre (o estresse, o balanço) não muda.
const clerigaDaLuzBase = base('Clériga da Luz', { espirito: 50, resistencia: 30 }, 500)
export const clerigaDaLuz: PersonaDoLaboratorio = { ficha: comAs(clerigaDaLuzBase, [luzSagradaDeRaio1(clerigaDaLuzBase)]), estilo: 'curandeira (a Luz Sagrada de raio 1)' }

/**
 * O Ricochete da Rosa (L8, SAL): o tiro de 40 (alcance 8) que salta 1 vez para o inimigo mais perto do alvo, a até 3
 * casas e à vista dele, com 50% e a reação do alvo novo; para se o 1º alvo não for acertado.
 */
export function ricochete(dono: Personagem): CartaoDaFicha {
  return tecnica('Ricochete', dono, (golpe) => {
    const dano = comDano(golpe, 40)
    return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1, paraSeErrar: true } } } }) }
  })
}

// L8 (SAL): a Rosa do Ricochete. Outro nome e fora das PERSONAS, como a Sentinela: o estresse segue igual.
const rosaDoRicocheteBase = base('Rosa do Ricochete', { percepcao: 60, agilidade: 40 }, 450)
export const rosaDoRicochete: PersonaDoLaboratorio = { ficha: comAs(rosaDoRicocheteBase, [golpeLivre('Tiro Certeiro', rosaDoRicocheteBase, 45, 8), ricochete(rosaDoRicocheteBase)]), estilo: 'atiradora (o Ricochete)' }

/** O Ricochete Guiado (L8c): o mesmo Ricochete (1 salto, até 3 casas, 50%, para se errar), com "quem usa escolhe" ligado. */
export function ricocheteGuiado(dono: Personagem): CartaoDaFicha {
  return tecnica('Ricochete Guiado', dono, (golpe) => {
    const dano = comDano(golpe, 40)
    return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1, paraSeErrar: true, escolhe: true } } } }) }
  })
}

// L8c: a Rosa Guiada, com o Ricochete Guiado. Outro nome e fora das PERSONAS, como a Rosa do Ricochete: o estresse segue igual.
const rosaGuiadaBase = base('Rosa Guiada', { percepcao: 60, agilidade: 40 }, 450)
export const rosaGuiada: PersonaDoLaboratorio = { ficha: comAs(rosaGuiadaBase, [ricocheteGuiado(rosaGuiadaBase)]), estilo: 'atiradora (o Ricochete Guiado)' }

/**
 * A Runa Explosiva da Lyra (L8, ARM): a armadilha de 50 num raio 1 em volta de uma casa a até 6 (a área "em volta de uma
 * casa"), que fica 3 rodadas e some no 1º disparo; quem pisa testa Agilidade CD 13 e, passando, toma a metade. O golpe
 * não tira o dano na hora: o dano é da armadilha. `escondida` = só a Lyra (e o mestre) a veem.
 */
export function runaExplosiva(dono: Personagem, escondida = false): CartaoDaFicha {
  return tecnica(escondida ? 'Runa Oculta' : 'Runa Explosiva', dono, (golpe) => ({
    ...golpe,
    custos: [],
    alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: 6 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 50),
    efeitos: [{ tipo: 'zona', rodadas: 3, presa: 'chao', pegas: [], armadilha: { quem: 'inimigos', disparos: 1, teste: { atributo: 'agilidade', cd: { fixo: 13 } }, ...(escondida ? { escondida: true } : {}) } }],
  }))
}

// L8 (ARM): a Lyra da Runa. Outro nome e fora das PERSONAS, como a Rosa do Ricochete: o estresse segue igual.
const lyraDaRunaBase = base('Lyra da Runa', { espirito: 60 }, 450)
export const lyraDaRuna: PersonaDoLaboratorio = { ficha: comAs(lyraDaRunaBase, [golpeLivre('Fagulha', lyraDaRunaBase, 25, 6), runaExplosiva(lyraDaRunaBase), runaExplosiva(lyraDaRunaBase, true)]), estilo: 'maga (a Runa Explosiva)' }

/**
 * L4 (ACU 1 a 3, nº 9b): o kit magnético como o mestre o monta (`fichaComOKitMagnetico`), com a Carga com que a batalha
 * começa. `alcanceDoPunho` = o Punho de Massa de longe (a Arena põe os lados longe; sem o corpo a corpo), com os mesmos
 * requisitos da Carga (gasta de 1 a 3, +10 cada).
 */
function comOKitMagnetico(dono: Personagem, cargaInicial: number, alcanceDoPunho?: number): Personagem {
  const kit = fichaComOKitMagnetico(dono, SISTEMA_DO_LABORATORIO, { cargaInicial })
  if (typeof kit === 'string') throw new Error(kit)
  if (alcanceDoPunho === undefined) return kit.personagem
  const doKit = CARTOES_DO_KIT_MAGNETICO.find((cartao) => cartao.id === 'punhoDeMassa')
  const punho = kit.cartoes.get('punhoDeMassa')
  if (doKit === undefined || punho === undefined) throw new Error('o kit perdeu o Punho de Massa')
  const deLonge = tecnica(punho.nome, kit.personagem, () => {
    const mecanica = doKit.mecanica(SISTEMA_DO_LABORATORIO, kit.carga)
    const { corpoACorpo: _perto, ...alvo } = mecanica.alvo
    return { ...mecanica, alvo: { ...alvo, alcance: alcanceDoPunho } }
  })
  const comACarga: CartaoDaFicha = { ...deLonge, id: punho.id, ...(punho.requisitos === undefined ? {} : { requisitos: punho.requisitos }) }
  const tecnicas = kit.personagem.abas[ABA_DAS_TECNICAS] ?? []
  return { ...kit.personagem, abas: { ...kit.personagem.abas, [ABA_DAS_TECNICAS]: tecnicas.map((cartao) => (cartao.id === punho.id ? comACarga : cartao)) } }
}

// L4 (ACU 1 a 3, nº 9b): a Ferra (o kit com Carga 3, o Punho de Massa de longe: Força 40 + Espírito 20 = 60) contra o Lastro
// (o kit com Carga 1: a Âncora Magnética vale contra o empurrão do Punho). Fora das PERSONAS: o estresse segue igual.
const ferraBase = base('Ferra', { forca: 40, espirito: 20 }, 500)
export const ferra: PersonaDoLaboratorio = { ficha: comOKitMagnetico(ferraBase, 3, 12), estilo: 'kit magnético (o Punho de Massa que gasta Cargas)' }
const lastroBase = base('Lastro', { forca: 30, resistencia: 30 }, 600)
export const lastro: PersonaDoLaboratorio = { ficha: comOKitMagnetico(lastroBase, 1), estilo: 'kit magnético (a Âncora com Carga 1)' }

export const FICHAS_DO_LABORATORIO: readonly Personagem[] = [...PERSONAS.map((uma) => uma.ficha), presa.ficha, vagn.ficha, ragnar.ficha, recruta.ficha, kaelDePedra.ficha, bastiaoProvocador.ficha, yumeEncantadora.ficha, morvathErguedor.ficha, yumeSubstituta.ficha, copiaIlusoria.ficha, geomanteDoVortice.ficha, bastiaoDoResgate.ficha, geomanteDaMuralha.ficha, bastiaoSentinela.ficha, rosaDoRicochete.ficha, lyraDaRuna.ficha, rosaGuiada.ficha, kaelFera.ficha, kaelDragao.ficha, lyraDoPacto.ficha, bastiaoVigia.ficha, sombraDaPunhalada.ficha, clerigaDaLuz.ficha, ferra.ficha, lastro.ficha]
