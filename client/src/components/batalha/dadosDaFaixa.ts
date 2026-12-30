import { maximoComposto } from '../../lib/ajusteDaFicha'
import { equipeDe, quemDaAEquipeNaCarta, quemLutaPeloDono, type Equipe } from '../../lib/batalha/equipes'
import { recursoDoEscudo } from '../../lib/batalha/leituraDaFicha'
import { equipamentoNoAcervo } from '../../lib/batalha/municoesDoAcervo'
import { bonusDaRoupa } from '../../lib/mochila/bonusDaRoupa'
import { membrosDoBando } from '../../lib/batalha/invocacao'
import { escudoMaisAlto, nomeDoAutor, podeDesfazer, type LinhaDoRegistro, type LinhaParaJogador, type VidaNaLinha } from '../../lib/batalha/registro'
import type { FormaNaBatalha, NaturezaDoSelo } from '../../lib/batalha/combate'
import { lembreteDoSelo, type SeloPeloNome } from '../../lib/batalha/condicoes'
import { condicaoDaFabricaDoSelo } from '../../lib/condicoes/fabrica'
import { fraseCurta } from '../../lib/condicoes/frasesDaCondicao'
import type { TipoDaCondicao } from '../../lib/condicoes/modelo'
import { selosDoToken, textoDoSelo, textoDosMods } from '../../lib/batalha/selos'
import { selosEmPilulas, type SeloDeUmaPilula } from '../../lib/batalha/selosDaMesmaPilula'
import { aparenciaDaForma, nomeDaFormaLigada } from '../../lib/batalha/transformacao'
import { proximaCarta, tokensCaidos, turnoNoM, type CartaDaOrdem, type DuracaoDaExtra, type TurnoNoM, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { CartaParaJogador, EstadoParaJogador } from '../../lib/batalha/vistaDoJogador'
import { retratoNoToken } from '../../lib/mudarFicha'
import { numeroDaFicha, type Personagem } from '../../lib/personagem'
import type { RecursoDoSistema, SistemaDeRpg, TomDoRecurso } from '../../lib/sistemaDeRpg'
import { recursoDeVida } from '../../lib/vidaDaFicha'
import { nomeDoBando } from './dadosDaInvocacao'
import { nomesNumerados } from './nomesNumerados'
import { reducoesDoDano, type ReducaoDoDano } from '../../lib/batalha/reducaoDoDano'
import { recursosDaVida, vidasDaLinha, type LeitorDasVidas } from '../../regras/batalha/vidasNoRegistro'
import { combateDoJogador } from './dadosDoMenu'

/**
 * L4 (9b-SOS (e)): as reduções do dano na tela do jogador (o "Me dar dano", o aviso da reação), com o combate dele e os
 * selos que a carta traz no recorte, para o "Enquanto" da raça (o Escudo, os acumuladores, "com o selo X"). A ordem
 * não vem ao jogador (o recorte não diz quem pôs cada selo): o "Enquanto a técnica X ligada" fica "não sei" na prévia,
 * como em todo o menu dele (`contextoDoMenuDoJogador`); o host desconta com a ordem (`reducoesDoDanoNaCena`).
 */
export function reducoesNoRecorte(personagem: Personagem, sistema: SistemaDeRpg, estado: Pick<EstadoParaJogador, 'cartas' | 'meus'>, tokenId: string): ReducaoDoDano[] {
  const combate = combateDoJogador(estado.meus?.find((meu) => meu.personagemId === personagem.id), null)
  const carta = estado.cartas.find((daOrdem) => daOrdem.tokenId === tokenId)
  const selos = carta === undefined ? undefined : (carta.selos ?? []).map((selo) => selo.nome)
  return reducoesDoDano(personagem, sistema, combate, selos)
}

/**
 * O QUE A FAIXA DA ORDEM MOSTRA (F1 da batalha One Piece, seção 4 do plano):
 * as cartas, a vez, a próxima, "Rodada R · Turno N/M" e o "Depois", já
 * recortados para quem olha. Puro: quem monta (App do mestre, Session do
 * jogador) lê a store ou a conexão e passa o resultado às telas de
 * `components/batalha/`, que só desenham.
 *
 * O recorte do jogador já veio do host (`vistaParaJogador`): aqui só se junta
 * o número da vida, que ele lê do personagem que já tem (o dele e o do
 * aliado). Carta "outro" nunca mostra número (decisão 1).
 */

/** Um recurso de atual e máximo na carta (HP, SP). */
export interface RecursoNaCarta {
  id: string
  rotulo: string
  tom: TomDoRecurso
  atual: number
  maximo: number
}

/** `numeros`: HP/SP com os pontos. `oculta`: "Vida oculta" (NPC ou outra equipe, para o jogador). `sem`: ficha sem personagem ou sistema sem vida. */
export type VidaNaCarta = 'numeros' | 'oculta' | 'sem'

export interface DadosDaCarta {
  /** Id da carta na ordem (a extra tem o seu). */
  id: string
  /**
   * Sobra nº 3 da AGR (na L6 do laboratório): a Arena ligou o "Recupera tudo a cada rodada" desta ficha (ou da luta
   * inteira): a carta mostra a marca e o leitor de tela diz. Ausente = desligado (fora da Arena, sempre).
   */
  recupera?: true
  tokenId: string
  nome: string
  /** Foto pequena da ficha ou retrato do personagem; `null` = iniciais. */
  imagem: string | null
  /** Cor da equipe (`--lado`); `null` = sem equipe. */
  cor: string | null
  equipe: string | null
  vida: VidaNaCarta
  recursos: readonly RecursoNaCarta[]
  caiu: boolean
  extra: DuracaoDaExtra | null
  /** Só o mestre: o d20 do desempate. */
  d20: number | null
  /** Só o mestre: o grupo de empate do "Eu decido". */
  empate: number | null
  /** Abre o perfil; `null` = a carta não abre nada para quem olha. */
  personagemId: string | null
  /** A carta é do jogador que olha (o perfil dele é a ficha de sempre). */
  minha: boolean
  npc: boolean
  /** F2: a concentração guardada (0 a 3). Só o mestre e o dono veem. Ausente = 0. */
  carga?: number
  /** F3: o nome da forma ativada pelo menu e ainda ligada ("Punho Negro"): contorno roxo e o nome na carta. */
  forma?: string | null
  /** F3: os selos da ficha ("ATORDOADO 2"). Para todos que veem a carta (Q5). */
  selos?: readonly SeloNaCarta[]
  /** Invocação F3: a carta é a do BANDO ("Lobos de Ryoko"): os invocados, cada um com a vida quando quem olha pode ver. */
  bando?: { membros: readonly MembroNaCarta[] }
  /**
   * C10 (lote de 01/11): o Escudo atual, junto do HP e do SP. Ausente (ou 0) = a
   * linha some; volta quando algo recupera o Escudo. O jogador só recebe o dele
   * e o de aliado (o host corta o de NPC).
   */
  escudo?: number
  /** C10: o cheio da barra do Escudo, o maior que ele teve na batalha (`escudoMaisAlto`). Ausente = o atual (barra cheia). */
  escudoMax?: number
  /** Itens refeitos, decisão 8: a CA da roupa vestida (o sistema não tem CA própria). Só o mestre vê; ausente (ou 0) = a linha some. */
  ca?: number
  /** COMPANION: o nome do dono ("Companion de Aira"). Ausente = não é companion. */
  companionDe?: string
}

/** Invocação F3: um invocado na carta do bando. `vida` `null` = quem olha não vê (lado oposto). */
export interface MembroNaCarta {
  tokenId: string
  nome: string
  imagem: string | null
  vida: { atual: number; maximo: number } | null
}

/** "Lobo 2": o nome e o número do membro (o que separa um do outro). */
const NOME_COM_NUMERO = /^(.*\S)(\s+\d+)$/

/**
 * S1 (sobras do S0): o nome do membro em duas partes, para a carta cortar só a
 * primeira com reticências e deixar o número ("1", "2") inteiro, como o
 * `NomeDoMembro` do painel do bando. O espaço antes do número fica no `numero`
 * (o texto lido continua o mesmo). `null` = o nome não termina em número.
 */
export function partesDoNomeDoMembro(nome: string): { base: string; numero: string } | null {
  const partes = NOME_COM_NUMERO.exec(nome)
  return partes === null ? null : { base: partes[1], numero: partes[2] }
}

/** F3: um selo como a carta o mostra. `id` só no mestre (clicar edita ou tira). */
export interface SeloNaCarta {
  id: string | null
  nome: string
  turnos: number | null
  /** "Atordoado 2"; "Cego" (até tirar). */
  texto: string
  /** Tipos de habilidade F2: a cor da pílula (buff verde, debuff roxo, passiva dourada); ausente = condição, a de sempre. */
  natureza?: Exclude<NaturezaDoSelo, 'condicao'>
  /** Tipos de habilidade F2: o que o selo soma ("FOR +20, Dano +30"); vazio = nada. */
  mods: string
  /** Rework das condições (E3): as pilhas, de 2 em diante ("Envenenado ×2"); ausente = 1. */
  pilhas?: number
  /** Rework das condições (E3): a frase da condição de fábrica do nome ("Na vez dele, só Passar a vez..."); ausente = selo comum. */
  frase?: string
  /** Rework das condições (E9): negativa ou positiva (o triângulo na pílula e a palavra no título); ausente = selo comum. Hoje só o recorte do jogador traz. */
  tipo?: TipoDaCondicao
  /** O que o selo só lembra ao mestre (`lembreteDoSelo`: a nota da condição criada, ou o lembrete pelo nome); ausente = nada. */
  lembrete?: string
}

/** Um selo como a store (mestre) ou o recorte (jogador) o guardam: só o que a pílula lê. */
interface SeloLido extends SeloDeUmaPilula {
  id?: string
  tipo?: TipoDaCondicao
  /** LC item 2: a regra congelada (a nota da condição criada) e o "só o nome"; o recorte do jogador não os traz. */
  regras?: SeloPeloNome['regras']
  semRegra?: true
}

/** Quantas frases de condição a memória da pílula guarda (o nome do selo é digitado à vontade). */
const FRASES_NA_MEMORIA_MAX = 256
const FRASE_DO_NOME = new Map<string, string | null>()

/** A frase curta da condição de fábrica do nome do selo (a mesma dos seletores), com memória; `null` = selo comum. */
function fraseDoSelo(nome: string): string | null {
  const lembrada = FRASE_DO_NOME.get(nome)
  if (lembrada !== undefined) return lembrada
  const condicao = condicaoDaFabricaDoSelo(nome)
  const frase = condicao === null ? null : fraseCurta(condicao) || null
  if (FRASE_DO_NOME.size >= FRASES_NA_MEMORIA_MAX) FRASE_DO_NOME.clear()
  FRASE_DO_NOME.set(nome, frase)
  return frase
}

/** As cartas do mesmo token mostram os mesmos selos (a extra também). */
function selosNaCarta(selos: readonly SeloLido[] | undefined, sistema: SistemaDeRpg | null): SeloNaCarta[] {
  // D33: o efeito que nasceu em partes (o Cansaço do Overload) é uma pílula só.
  return selosEmPilulas(selos ?? []).map((selo) => {
    const pilhas = selo.pilhas !== undefined && selo.pilhas > 1 ? selo.pilhas : null
    const naCarta: SeloNaCarta = { id: selo.id ?? null, nome: selo.nome, turnos: selo.turnos, texto: pilhas === null ? textoDoSelo(selo) : `${textoDoSelo(selo)} ×${pilhas}`, mods: textoDosMods(selo.mods, sistema) }
    if (selo.natureza !== undefined && selo.natureza !== 'condicao') naCarta.natureza = selo.natureza
    if (pilhas !== null) naCarta.pilhas = pilhas
    if (selo.tipo !== undefined) naCarta.tipo = selo.tipo
    const frase = fraseDoSelo(selo.nome)
    if (frase !== null) naCarta.frase = frase
    const lembrete = lembreteDoSelo(selo)
    if (lembrete !== null) naCarta.lembrete = lembrete
    return naCarta
  })
}

const NOME_DA_NATUREZA: Record<Exclude<NaturezaDoSelo, 'condicao'>, string> = { buff: 'Buff', debuff: 'Debuff', passiva: 'Passiva' }
const NOME_DO_TIPO: Record<TipoDaCondicao, string> = { negativa: 'Negativa', positiva: 'Positiva' }

/** "Buff · Fúria: FOR +20, 2 turnos"; "Cego: até o mestre tirar". O título da pílula e o que o leitor de tela diz. */
export function textoLongoDoSelo(selo: SeloNaCarta): string {
  // Tipos de habilidade F3: a pílula dourada sem turnos fica até o dono desligar a passiva.
  const ateTirar = selo.natureza === 'passiva' ? 'até desligar' : 'até o mestre tirar'
  const duracao = selo.turnos === null ? ateTirar : `${selo.turnos} ${selo.turnos === 1 ? 'turno' : 'turnos'}`
  const corpo = `${selo.nome}${selo.pilhas === undefined ? '' : ` (${selo.pilhas} pilhas)`}: ${selo.mods === '' ? duracao : `${selo.mods}, ${duracao}`}`
  // E9: o tipo da condição vence o nome da natureza no texto (a cor da pílula segue a da natureza).
  const rotulo = selo.tipo !== undefined ? NOME_DO_TIPO[selo.tipo] : selo.natureza === undefined ? null : NOME_DA_NATUREZA[selo.natureza]
  const comNatureza = rotulo === null ? corpo : `${rotulo} · ${corpo}`
  // Rework das condições (E3): a frase da condição (o que ela faz), depois do prazo.
  const comFrase = selo.frase === undefined ? comNatureza : `${comNatureza} · ${selo.frase}`
  // F2 (fatia A): o selo que só lembra o mestre (Ferido por prata) diz o quê. LC item 2: a nota da condição criada também.
  return selo.lembrete === undefined ? comFrase : `${comFrase} · ${selo.lembrete}`
}

export interface DadosDaFaixa {
  cartas: readonly DadosDaCarta[]
  vez: string | null
  proxima: string | null
  rodada: number
  turno: TurnoNoM
  minhaVez: boolean
  /** Jogador: a vez é de uma carta que ele não vê. */
  vezForaDaVista: boolean
  /** L6e (g2), jogador: a vez é de ficha dele encantada por outro, e o mestre a comanda até o prazo. */
  vezDoMestre?: true
  /** "Depois: Bruno" (mestre) ou "Você joga em 2 turnos" (jogador); `null` = nada a dizer. */
  depois: string | null
}

/** A ficha como a faixa a lê: o pedaço do `Token` que importa. */
export interface FichaNaFaixa {
  id: string
  name: string
  /** O arquivo que o mestre escolheu para o token: com ele, a foto não segue o retrato da ficha (`retratoNoToken`). */
  image?: string | null
  imageData?: string | null
  /** Jogador: a imagem que o recorte pendurou no token (forma ou retrato da ficha), a mesma que o mapa dele mostra. */
  fotoDaForma?: string
  characterId?: string | null
}

/**
 * A imagem da carta para o MESTRE, na faixa e na mira (`mesaDoMestre`): a
 * forma ligada na batalha; depois o retrato da ficha que o token mostra (a
 * foto segue a ficha, levantamento de 25/11/2026, achado 13); a foto do token;
 * e, sem token, o retrato.
 */
export function imagemDaCartaDoMestre(forma: FormaNaBatalha | undefined, personagem: Personagem | undefined, ficha: FichaNaFaixa | undefined): string | null {
  const daFicha = ficha === undefined ? null : retratoNoToken(ficha, personagem)
  return aparenciaDaForma(forma, personagem) ?? daFicha ?? ficha?.imageData ?? personagem?.retrato ?? null
}

/** Quantos recursos a carta mostra: HP e SP, como no protótipo. */
const RECURSOS_NA_CARTA = 2
const ORDEM_DO_TOM: Record<TomDoRecurso, number> = { vida: 0, energia: 1, neutro: 2 }
const NOME_SEM_FICHA = 'Ficha'

/** Os recursos de atual e máximo do sistema, vida primeiro, energia depois. */
export function recursosQueAparecem(sistema: SistemaDeRpg | null): RecursoDoSistema[] {
  if (sistema === null) return []
  return sistema.recursos
    .filter((recurso) => recurso.atualEMaximo === true)
    .sort((a, b) => ORDEM_DO_TOM[a.tom] - ORDEM_DO_TOM[b.tom])
    .slice(0, RECURSOS_NA_CARTA)
}

/** C10: o Escudo atual da ficha (o mestre vê todos) e o cheio da barra (o maior na batalha); sem Escudo no sistema ou 0 = ausente. */
function escudoDaFicha(personagem: Personagem | undefined, sistema: SistemaDeRpg | null, registro: readonly Pick<LinhaDoRegistro, 'reversao' | 'desfeita'>[]): { escudo?: number; escudoMax?: number } {
  const escudo = sistema === null ? null : recursoDoEscudo(sistema)
  if (personagem === undefined || escudo === null) return {}
  const lido = numeroDaFicha(personagem.recursos, escudo.id)
  return comEscudo(Number.isFinite(lido) && lido > 0 ? Math.round(lido) : undefined, escudoMaisAlto(registro, personagem.id, escudo.id))
}

/** HP/SP do personagem com o máximo efetivo (base + modificador + cartões), a mesma conta da ficha. */
export function recursosDaCarta(personagem: Personagem, sistema: SistemaDeRpg | null): RecursoNaCarta[] {
  const saida: RecursoNaCarta[] = []
  for (const recurso of recursosQueAparecem(sistema)) {
    const maximo = maximoComposto(personagem, recurso.id).total
    if (!Number.isFinite(maximo) || maximo < 1) continue
    const lido = numeroDaFicha(personagem.recursos, recurso.id)
    const atual = Math.min(maximo, Math.max(0, Number.isFinite(lido) ? lido : 0))
    saida.push({ id: recurso.id, rotulo: recurso.nome, tom: recurso.tom, atual, maximo })
  }
  return saida
}

/** Decisão 8 dos itens: a CA que a roupa vestida dá (Acervo de agora, senão a cópia da vaga). 0 = a linha some. */
function caDaRoupa(personagem: Personagem | undefined): { ca?: number } {
  if (personagem === undefined) return {}
  const { ca } = bonusDaRoupa(personagem.mochila, equipamentoNoAcervo)
  return ca === 0 ? {} : { ca }
}

/** O Escudo que vai na carta: zerado some; o cheio só quando passa do atual (senão a barra está cheia). */
function comEscudo(escudo: number | undefined, maximo: number | undefined): { escudo?: number; escudoMax?: number } {
  if (escudo === undefined || escudo <= 0) return {}
  return maximo === undefined || maximo <= escudo ? { escudo } : { escudo, escudoMax: Math.round(maximo) }
}

function porId<T extends { id: string }>(lista: readonly T[]): Map<string, T> {
  const mapa = new Map<string, T>()
  for (const item of lista) if (!mapa.has(item.id)) mapa.set(item.id, item)
  return mapa
}

export interface EntradaDoMestre {
  turnos: TurnosDaCena
  /** As fichas da cena aberta. */
  fichas: readonly FichaNaFaixa[]
  personagens: readonly Personagem[]
  equipes: readonly Equipe[] | undefined
  sistema: SistemaDeRpg | null
  /** O registro da cena: o cheio da barra do Escudo sai dele. Ausente (Arena) = a barra cheia no atual. */
  registro?: readonly Pick<LinhaDoRegistro, 'reversao' | 'desfeita'>[]
}

/** A faixa como o MESTRE a vê: tudo, com d20, empate e os números de todos. */
export function faixaDoMestre({ turnos, fichas, personagens, equipes, sistema, registro = [] }: EntradaDoMestre): DadosDaFaixa {
  const fichaPorId = porId(fichas)
  const personagemPorId = porId(personagens)
  const caidos = tokensCaidos(turnos, personagens, sistema)
  // Achado 4 (09/11): as fichas de mesmo nome com número, pela ordem do mapa ("Urso 1", "Urso 2"), como na lista de quem entra e na mira.
  const rotulos = nomesNumerados(fichas.map((ficha) => ({ id: ficha.id, nome: ficha.name })))
  const lutamPeloDono = quemLutaPeloDono(turnos)
  const cartas = turnos.cartas.map((carta): DadosDaCarta => {
    if (carta.bando !== undefined) return cartaDoBandoNoMestre(carta, turnos, { fichaPorId, personagemPorId, equipes, sistema })
    const ficha = fichaPorId.get(carta.tokenId)
    const personagem = carta.personagemId === null ? undefined : personagemPorId.get(carta.personagemId)
    // L6c (d): o encantado e o erguido mostram o lado em que lutam agora (o de quem os pôs), não o da montagem.
    const doLado = carta.personagemId === null ? null : quemDaAEquipeNaCarta(carta.personagemId, carta.tokenId, turnos.selos, lutamPeloDono)
    const equipe = doLado === null ? null : equipeDe(doLado, equipes)
    const recursos = personagem === undefined ? [] : recursosDaCarta(personagem, sistema)
    // F3: a forma ativada pelo menu (só enquanto o cartão segue ligado) e a imagem dela, que vence a foto.
    const forma = carta.personagemId === null ? undefined : turnos.formas?.[carta.personagemId]
    return {
      id: carta.id,
      tokenId: carta.tokenId,
      nome: (ficha?.name.trim() ? rotulos.get(carta.tokenId) : undefined) || carta.nome?.trim() || personagem?.nome || NOME_SEM_FICHA,
      imagem: imagemDaCartaDoMestre(forma, personagem, ficha),
      forma: nomeDaFormaLigada(forma, personagem),
      selos: selosNaCarta(selosDoToken(turnos.selos, carta.tokenId), sistema),
      cor: equipe?.cor ?? null,
      equipe: equipe?.nome ?? null,
      vida: recursos.length > 0 ? 'numeros' : 'sem',
      recursos,
      caiu: caidos.has(carta.tokenId),
      extra: carta.extra?.duracao ?? null,
      d20: turnos.d20[carta.id] ?? null,
      empate: turnos.empates[carta.id] ?? null,
      personagemId: personagem === undefined ? null : personagem.id,
      minha: false,
      npc: personagem?.tipo === 'npc',
      carga: carta.personagemId === null ? 0 : (turnos.combate?.[carta.personagemId]?.carga ?? 0),
      ...escudoDaFicha(personagem, sistema, registro),
      ...caDaRoupa(personagem),
      ...companionNoMestre(turnos, carta.tokenId, personagemPorId),
    }
  })
  const proxima = proximaCarta(turnos, caidos)
  const daProxima = proxima === null || proxima.id === turnos.vez ? null : (cartas.find((carta) => carta.id === proxima.id) ?? null)
  return {
    cartas,
    vez: turnos.vez,
    proxima: daProxima?.id ?? null,
    rodada: turnos.rodada,
    turno: turnoNoM(turnos),
    minhaVez: false,
    vezForaDaVista: false,
    depois: daProxima === null ? null : `Depois: ${daProxima.nome}`,
  }
}

/**
 * O tipo de quem joga a carta, no painel da vez do mestre ("NPC", "jogador" ou "sem ficha"). L6i (a): a carta do bando não
 * tem ficha própria, mas não é "sem ficha": o `npc` dela vem do dono (`cartaDoBandoNoMestre`).
 */
export function tipoDaCartaNoMestre(carta: Pick<DadosDaCarta, 'npc' | 'personagemId' | 'bando'>): 'NPC' | 'jogador' | 'sem ficha' {
  if (carta.npc) return 'NPC'
  return carta.personagemId === null && carta.bando === undefined ? 'sem ficha' : 'jogador'
}

/** COMPANION: "Companion de Aira" na carta do mestre (o dono pela lista da batalha). */
function companionNoMestre(turnos: TurnosDaCena, tokenId: string, personagemPorId: ReadonlyMap<string, Personagem>): Pick<DadosDaCarta, 'companionDe'> {
  const companion = turnos.companions?.find((candidato) => candidato.tokenId === tokenId)
  const dono = companion === undefined ? undefined : personagemPorId.get(companion.donoPersonagemId)
  return dono === undefined ? {} : { companionDe: dono.nome }
}

/**
 * Invocação F3: a carta do bando no mestre: os invocados com a vida (o mestre
 * vê tudo), o nome "Lobos de Ryoko" e a cor da equipe do dono.
 */
function cartaDoBandoNoMestre(
  carta: CartaDaOrdem,
  turnos: TurnosDaCena,
  mesa: { fichaPorId: ReadonlyMap<string, FichaNaFaixa>; personagemPorId: ReadonlyMap<string, Personagem>; equipes: readonly Equipe[] | undefined; sistema: SistemaDeRpg | null },
): DadosDaCarta {
  const membros = membrosDoBando(turnos, carta).map((invocado): MembroNaCarta => {
    const ficha = mesa.fichaPorId.get(invocado.tokenId)
    const personagem = mesa.personagemPorId.get(invocado.personagemId)
    const vida = personagem === undefined ? undefined : recursosDaCarta(personagem, mesa.sistema).find((recurso) => recurso.tom === 'vida')
    return { tokenId: invocado.tokenId, nome: ficha?.name.trim() || invocado.nome, imagem: ficha?.imageData ?? null, vida: vida === undefined ? null : { atual: vida.atual, maximo: vida.maximo } }
  })
  const donoTokenId = carta.bando?.donoTokenId ?? ''
  const doDono = turnos.cartas.find((candidata) => candidata.tokenId === donoTokenId && candidata.bando === undefined)
  const donoNome = mesa.fichaPorId.get(donoTokenId)?.name.trim() || doDono?.nome?.trim() || (doDono?.personagemId == null ? undefined : mesa.personagemPorId.get(doDono.personagemId)?.nome) || null
  const equipe = doDono?.personagemId == null ? null : equipeDe(doDono.personagemId, mesa.equipes)
  // L6i (a): o tipo é o do dono (o bando do Morvath Erguedor do mestre é NPC na Mesa), não o de uma carta sem ficha.
  const donoEhNpc = doDono?.personagemId == null ? false : mesa.personagemPorId.get(doDono.personagemId)?.tipo === 'npc'
  return {
    id: carta.id,
    tokenId: carta.tokenId,
    nome: nomeDoBando(membros, donoNome, carta.nome ?? 'Bando'),
    imagem: membros[0]?.imagem ?? null,
    cor: equipe?.cor ?? null,
    equipe: equipe?.nome ?? null,
    vida: 'sem',
    recursos: [],
    caiu: false,
    extra: null,
    d20: turnos.d20[carta.id] ?? null,
    empate: turnos.empates[carta.id] ?? null,
    personagemId: null,
    minha: false,
    npc: donoEhNpc,
    bando: { membros },
  }
}

export interface EntradaDoJogador {
  estado: EstadoParaJogador
  /** As fichas da tela dele (só a foto pequena atravessa o recorte). */
  fichas: readonly FichaNaFaixa[]
  /** Os personagens dele e os dos aliados (`batalha.aliados`). */
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
}

/**
 * A carta caiu, na vista do jogador? O host marca `caiu` na ficha dele e na do aliado jogador; o NPC aliado
 * só traz a `vida` (U, 45289b57): vida 0 também é caído (T3, 10/11).
 */
function caiuNaVista(carta: CartaParaJogador): boolean {
  return carta.caiu === true || (carta.vida?.atual === 0 && carta.dePe !== true)
}

/** Quantos turnos faltam para a próxima carta dele que não caiu, contando só as que ele vê. */
function turnosAteAMinha(estado: EstadoParaJogador): number | null {
  const { cartas } = estado
  if (cartas.length === 0) return null
  const daVez = estado.vez === null ? -1 : cartas.findIndex((carta) => carta.id === estado.vez)
  // Vez escondida: a última carta que ele vê e que já jogou é a de número `turno.n`.
  const base = daVez >= 0 ? daVez : estado.turno.n - 1
  for (let passo = 1; passo <= cartas.length; passo += 1) {
    const carta = cartas[(((base + passo) % cartas.length) + cartas.length) % cartas.length]
    if (carta !== undefined && carta.lado === 'eu' && carta.caiu !== true) return passo
  }
  return null
}

/** A vida que o host pôs na própria carta (só a de quem é dela), como a barra a mostra. */
function vidaNaPropriaCarta({ lado, vida }: CartaParaJogador, sistema: SistemaDeRpg | null): RecursoNaCarta[] {
  const recurso = sistema === null ? null : recursoDeVida(sistema)
  if (lado !== 'eu' || vida === undefined || recurso === null || !(vida.maximo > 0)) return []
  return [{ id: recurso.id, rotulo: recurso.nome, tom: recurso.tom, atual: Math.min(vida.maximo, Math.max(0, vida.atual)), maximo: vida.maximo }]
}

function cartaDoJogador(carta: CartaParaJogador, ficha: FichaNaFaixa | undefined, personagem: Personagem | undefined, sistema: SistemaDeRpg | null, aparencia: string | undefined, retrato: string | undefined): DadosDaCarta {
  // A ficha do companion só chega na vez dele: até lá vale a vida que veio na carta, e sem ela "sem vida na ficha" seria mentira.
  const recursos = personagem === undefined ? vidaNaPropriaCarta(carta, sistema) : carta.lado !== 'outro' ? recursosDaCarta(personagem, sistema) : []
  const naoSabe = carta.lado === 'outro' || (personagem === undefined && carta.personagemId !== undefined)
  const vida: VidaNaCarta = recursos.length > 0 ? 'numeros' : naoSabe ? 'oculta' : 'sem'
  return {
    id: carta.id,
    tokenId: carta.tokenId,
    nome: carta.nome.trim() || NOME_SEM_FICHA,
    // F3: a imagem da forma (o host só manda a de cartão ligado) vence a foto e o retrato; depois a que o mapa dele mostra
    // (forma ou retrato da ficha, achado 13); C8/C9: por último, o retrato do colega que o host manda.
    imagem: aparencia ?? ficha?.fotoDaForma ?? ficha?.imageData ?? (carta.lado === 'outro' ? null : (personagem?.retrato ?? null)) ?? retrato ?? null,
    forma: carta.forma ?? null,
    selos: selosNaCarta(carta.selos, sistema),
    cor: carta.equipe?.cor ?? null,
    equipe: carta.equipe?.nome ?? null,
    vida,
    recursos,
    caiu: caiuNaVista(carta),
    extra: carta.extra ?? null,
    d20: null,
    empate: null,
    personagemId: carta.lado === 'outro' ? null : (carta.personagemId ?? null),
    minha: carta.lado === 'eu',
    npc: false,
    // C10: o host só manda o Escudo da ficha dele e do aliado.
    ...(carta.lado === 'outro' ? {} : comEscudo(carta.escudo, carta.escudoMax)),
  }
}

/** Invocação F3: a carta do bando no jogador: a vida só vem do lado do dono (o host corta); a cor é a do dono. */
function cartaDoBandoNoJogador(carta: CartaParaJogador, estado: EstadoParaJogador, fichaPorId: ReadonlyMap<string, FichaNaFaixa>): DadosDaCarta {
  const bando = carta.bando ?? { membros: [] }
  const membros = bando.membros.map((membro): MembroNaCarta => ({ tokenId: membro.tokenId, nome: membro.nome.trim() || NOME_SEM_FICHA, imagem: fichaPorId.get(membro.tokenId)?.imageData ?? null, vida: membro.vida ?? null }))
  const doDono = bando.donoTokenId === undefined ? undefined : estado.cartas.find((candidata) => candidata.tokenId === bando.donoTokenId && candidata.bando === undefined)
  const donoNome = bando.donoTokenId === undefined ? null : fichaPorId.get(bando.donoTokenId)?.name.trim() || doDono?.nome.trim() || null
  return {
    id: carta.id,
    tokenId: carta.tokenId,
    nome: nomeDoBando(membros, donoNome, carta.nome),
    imagem: membros[0]?.imagem ?? null,
    cor: doDono?.equipe?.cor ?? null,
    equipe: doDono?.equipe?.nome ?? null,
    vida: 'sem',
    recursos: [],
    caiu: false,
    extra: null,
    d20: null,
    empate: null,
    personagemId: null,
    minha: false,
    npc: false,
    bando: { membros },
  }
}

/** A faixa como o JOGADOR a vê: o recorte do host com a vida dele e a dos aliados. */
export function faixaDoJogador({ estado, fichas, personagens, sistema }: EntradaDoJogador): DadosDaFaixa {
  const fichaPorId = porId(fichas)
  const personagemPorId = porId(personagens)
  const cartas = estado.cartas.map((carta) => {
    if (carta.bando !== undefined) return cartaDoBandoNoJogador(carta, estado, fichaPorId)
    const dados = cartaDoJogador(
      carta,
      fichaPorId.get(carta.tokenId),
      carta.personagemId === undefined ? undefined : personagemPorId.get(carta.personagemId),
      sistema,
      estado.aparencias?.[carta.tokenId],
      estado.retratos?.[carta.tokenId],
    )
    // F2: a carga só do que é dele (o recorte não manda a dos outros).
    const meu = carta.lado === 'eu' ? estado.meus?.find((combate) => combate.personagemId === carta.personagemId) : undefined
    const comCarga = meu === undefined ? dados : { ...dados, carga: meu.carga }
    return carta.companionDe === undefined ? comCarga : { ...comCarga, companionDe: carta.companionDe }
  })
  let depois: string | null = null
  if (!estado.minhaVez) {
    const faltam = turnosAteAMinha(estado)
    if (faltam !== null) depois = `Você joga em ${faltam} ${faltam === 1 ? 'turno' : 'turnos'}`
    else if (cartas.some((carta) => carta.minha && carta.caiu)) depois = 'Você caiu'
  }
  const faixa: DadosDaFaixa = {
    cartas,
    vez: estado.vez,
    proxima: estado.proxima,
    rodada: estado.rodada,
    turno: estado.turno,
    minhaVez: estado.minhaVez,
    vezForaDaVista: estado.vezForaDaVista,
    depois,
  }
  if (estado.vezDoMestre === true) faixa.vezDoMestre = true
  return faixa
}

/** O token da carta da vez que o jogador vê (o anel no mapa dele); `null` fora de batalha, sem vez ou vez fora da vista. */
export function vezTokenIdDoJogador(estado: EstadoParaJogador | undefined): string | null {
  if (estado === undefined || estado.vez === null) return null
  return estado.cartas.find((carta) => carta.id === estado.vez)?.tokenId ?? null
}

/** Uma linha do registro como a tela mostra, igual para os dois lados. */
export interface LinhaNaTela {
  id: string
  rodada: number
  autor: string
  texto: string
  /** Quem desfez; `null` = a linha vale. */
  desfeitaPor: string | null
  podeDesfazer: boolean
  /** O HP e o Escudo antes e depois ("Ilo HP 450 → 190"). Ausente = a linha não mexeu em vida que quem olha possa ver. */
  vidas?: readonly VidaNaLinha[]
}

/**
 * Como o MESTRE lê as vidas das linhas: todo mundo, com o nome da carta ("Urso 2"). A mesma ficha em dois bonecos divide
 * a vida, então ali vale o nome dela, e não o de um deles. Quem não tem carta (o invocado do bando) vai com o nome da ficha.
 */
export function leitorDoMestre(cartas: readonly Pick<DadosDaCarta, 'personagemId' | 'tokenId' | 'nome'>[], personagens: readonly Personagem[], sistema: SistemaDeRpg | null): LeitorDasVidas {
  return {
    recursos: recursosDaVida(sistema),
    nomeDe: (personagemId) => {
      const daFicha = cartas.filter((carta) => carta.personagemId === personagemId)
      const umBonecoSo = daFicha.length > 0 && daFicha.every((carta) => carta.tokenId === daFicha[0].tokenId)
      return (umBonecoSo ? daFicha[0].nome : personagens.find((personagem) => personagem.id === personagemId)?.nome) ?? daFicha[0]?.nome ?? NOME_SEM_FICHA
    },
  }
}

/** O registro inteiro do mestre, a mais nova em cima. O mestre desfaz qualquer linha que ainda vale. */
export function linhasDoMestre(registro: readonly LinhaDoRegistro[], leitor?: LeitorDasVidas): LinhaNaTela[] {
  const saida: LinhaNaTela[] = []
  for (let i = registro.length - 1; i >= 0; i -= 1) {
    const linha = registro[i]
    if (linha === undefined) continue
    const vidas = leitor === undefined ? [] : vidasDaLinha(linha, leitor)
    saida.push({
      id: linha.id,
      rodada: linha.rodada,
      autor: nomeDoAutor(linha.autor),
      texto: linha.texto,
      desfeitaPor: linha.desfeita?.por ?? null,
      podeDesfazer: podeDesfazer(linha, { tipo: 'mestre' }, false),
      ...(vidas.length === 0 ? {} : { vidas }),
    })
  }
  return saida
}

/** O recorte do jogador (da mais velha à mais nova, como o host manda), virado: a mais nova em cima. */
export function linhasDoJogador(registro: readonly LinhaParaJogador[]): LinhaNaTela[] {
  const saida: LinhaNaTela[] = []
  for (let i = registro.length - 1; i >= 0; i -= 1) {
    const linha = registro[i]
    if (linha === undefined) continue
    saida.push({ id: linha.id, rodada: linha.rodada, autor: linha.autor, texto: linha.texto, desfeitaPor: linha.desfeita?.por ?? null, podeDesfazer: linha.podeDesfazer, ...(linha.vidas === undefined ? {} : { vidas: linha.vidas }) })
  }
  return saida
}

/**
 * Conserto das fichas F1 (bug 7): a vez que acabou de mudar na tela do mestre
 * ainda não "assentou"; o clique no "Passar a vez" dentro deste prazo não vale
 * (o segundo clique do duplo clique, ou o clique que chegou junto com o
 * "Encerrar a vez" do jogador, quando a tela já trocou e o mestre não viu).
 */
export const VEZ_ASSENTANDO_MS = 500

/** A vez mostrada, como o "Passar a vez" a manda; sem vez (antes de começar) = `undefined`: o clique começa a batalha. */
export function vezMostrada(turnos: Pick<TurnosDaCena, 'vez' | 'rodada'>): { cartaId: string; rodada: number } | undefined {
  return turnos.vez === null ? undefined : { cartaId: turnos.vez, rodada: turnos.rodada }
}

/** O clique no "Passar a vez" vale: a vez mostrada está na tela há `VEZ_ASSENTANDO_MS` (`desde` e `agora` no mesmo relógio, em ms). */
export function cliqueDoPassarVale(desde: number, agora: number): boolean {
  return agora - desde >= VEZ_ASSENTANDO_MS
}
