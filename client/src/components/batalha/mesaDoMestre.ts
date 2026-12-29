import type { InvocadoNaBatalha, SaidaDaReacao } from '../../lib/batalha/combate'
import { mudancasDoAlcanceDeQuemAge } from '../../lib/batalha/alcance/doGolpe'
import type { MapaDoAlcance } from '../../lib/batalha/alcance/quemEntra'
import { mapaDaMiraDaFicha } from '../../lib/batalha/alcance/segmentos'
import { muralhasDasZonas } from '../../lib/batalha/zona'
import type { CondicaoPropria, MapData } from '../../types/map'
import { equipeDe, ladoNaBatalha, quemLutaPeloDono, type Equipe } from '../../lib/batalha/equipes'
import { acoesDoInvocado, comunsQueSaem, membrosDoBando } from '../../lib/batalha/invocacao'
import type { BatalhaEmTurnos } from '../../lib/batalha/ponte'
import { passivasQueAnulamAgora } from '../../lib/batalha/anulacaoNoGolpe'
import { reducoesDoDanoNaCena } from '../../lib/batalha/reducaoDoDano'
import { bonusDaBatalhaNaCena } from '../../lib/batalha/passivaEnquanto'
import { chavesDoDono, saidasTiradasDoDono, saidasTiradasPeloAtacante } from '../../lib/batalha/mecanicasAMao'
import { distanciaEntreFichas } from '../../lib/batalha/area'
import { guardaNoAlvo } from '../../lib/batalha/guarda'
import { selosDoToken } from '../../lib/batalha/selos'
import { motivoDaProvocacao, provocacaoDe } from '../../lib/batalha/condicoes'
import { etiquetasDaFicha } from '../../lib/batalha/etiquetas'
import { resistenciasDaFicha } from '../../lib/batalha/resisteNaFicha'
import { seguraDePe, tokensCaidos, type CartaDaOrdem, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { imagemDaCartaDoMestre, recursosDaCarta } from './dadosDaFaixa'
import { nomeDoBando } from './dadosDaInvocacao'
import type { AlvoDoDano } from './DarDanoDialog'
import { MOTIVO_SEM_PERSONAGEM, alvoDaMira, alvosNaOrdemDaMira, golpesDeAtaque, golpesDeHabilidade, posicoesDaTela, vidaNaMira, type AlvoNaMira, type DadosDoAlvo } from './dadosDoMenu'
import { danoDaFichaNaMira } from './doMenu/cortesNaMira'
import type { MembroNaVez, PendenciaNaTela } from './InvocacoesDoMestre'
import { contextoDosRequisitos, nomesDosSelos, retratoDoDono } from '../../lib/batalha/requisitos/montar'
import { soSeVale, type SoSe } from '../../lib/batalha/requisitos/soSe'

/**
 * A MESA COMO O MESTRE A LÊ (U4 do plano de unificação do combate,
 * 10/11/2026): o que a aba Batalha do mapa e a Arena de testes leem para
 * montar a tela de quem opera tudo (a mira do mestre, a vez do bando, o Dar
 * dano, as invocações esperando). Antes morava só em `BatalhaDoMestre.tsx`,
 * preso às stores do mapa, e a Arena não tinha como mostrar o bando.
 *
 * Só leitura, sem store: quem monta (`useMesa` no mapa, a sessão na Arena)
 * passa as fichas, os personagens e as equipes de agora.
 */
export interface MesaDoMestre {
  cena: Pick<BatalhaEmTurnos, 'turnos'> | undefined
  /** Construtor C3: `size` e `rotation` para a área montada marcar pela grade (o token grande, a frente). */
  fichas: readonly { id: string; name: string; image?: string | null; imageData?: string | null; x?: number; y?: number; size?: number; rotation?: number }[]
  /** C4: o lado da casa (px), para a ordem dos alvos por distância. */
  tamanhoDaCasa?: number
  /** LC-3 (nº 15): as condições criadas do mestre, para o "Ao acertar" da bala na mira. Ausente = só as de fábrica. */
  criadas?: readonly CondicaoPropria[]
  /** Fase C do alcance: o mapa da cena, para as paredes da conta das casas acesas (a Arena não tem: só a distância). */
  mapa?: MapData
  /**
   * A conta das casas quando não há `mapa` (a Arena: a grade dela, sem parede), como o `gradeSemMapa` do
   * `BatalhaDoJogador`. Sem nenhum dos dois, a mira do mestre (a vez do bando) não põe casa nenhuma no chão.
   */
  gradeSemMapa?: MapaDoAlcance
  personagens: readonly Personagem[]
  equipes: readonly Equipe[] | undefined
  sistema: SistemaDeRpg | null
  /** Achado 4: o nome de cada ficha com o número dos repetidos ("Urso 1", "Urso 2"), pela ordem do mapa. */
  rotulos: ReadonlyMap<string, string>
}

const SEM_INVOCADOS: readonly InvocadoNaBatalha[] = []

/**
 * L4 (SOS 3; 9b-SOS (a)): o "só se" de um alvo na prévia da mira do mestre, pelo retrato do mestre com só esse alvo (o
 * mesmo componente do host), com a pegada e a frente das fichas da tela (`posicoesDaTela`), como o host passa em
 * `stores/batalha/golpe.ts`: o "pelas costas" liga na prévia. Ficha sem frente ou mesa sem grade = "não sei".
 */
export function soSeNoAlvoDoMestre(mesa: MesaDoMestre, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null): ((soSe: SoSe, tokenId: string) => boolean) | undefined {
  const { sistema } = mesa
  if (personagem === null || sistema === null) return undefined
  const personagemDoToken = (tokenId: string) => turnos.cartas.find((daOrdem) => daOrdem.tokenId === tokenId)?.personagemId
  const posicoes = posicoesDaTela(mesa.fichas, mesa.tamanhoDaCasa)
  return (soSe, alvo) => soSeVale(soSe, contextoDosRequisitos({ personagem, sistema, tokenId: carta.tokenId, cartaId: carta.id, turnos, personagens: mesa.personagens, personagemDoToken, visao: 'tudo', autorEhMestre: true, alvos: [alvo], ...posicoes }))
}

/** O nome da ficha no mapa, com o número quando o nome repete (achado 4); ficha sem nome usa o da carta. */
export function nomeDaFicha(mesa: MesaDoMestre, tokenId: string, carta?: CartaDaOrdem): string {
  const noMapa = mesa.fichas.find((ficha) => ficha.id === tokenId)?.name.trim()
  return (noMapa ? mesa.rotulos.get(tokenId) : undefined) || noMapa || carta?.nome?.trim() || 'Ficha'
}

/**
 * O lado de um personagem na mira do mestre: a equipe dele (o invocado conta
 * como o dono). Sem equipe cadastrada, os jogadores de um lado e os NPCs do
 * outro; sem isso, tudo era "outro" e o aliado do lobo ou do NPC da vez vinha
 * no meio dos inimigos. Construtor C3 (revisão): é a mesma regra que o host
 * confere na área "aliados" da técnica montada (`ladoNaBatalha`).
 */
function ladoDoPersonagem(mesa: MesaDoMestre, personagemId: string | null): string | null {
  return ladoNaBatalha(personagemId, { equipes: mesa.equipes, personagens: mesa.personagens, invocados: mesa.cena === undefined ? SEM_INVOCADOS : quemLutaPeloDono(mesa.cena.turnos) })
}

/** O HP de um invocado (a ficha temporária dele); sem ficha ou sem vida, `null`. */
function vidaDoInvocado(mesa: MesaDoMestre, invocado: InvocadoNaBatalha): { atual: number; maximo: number } | null {
  const personagem = mesa.personagens.find((candidato) => candidato.id === invocado.personagemId)
  const vida = personagem === undefined ? undefined : recursosDaCarta(personagem, mesa.sistema).find((recurso) => recurso.tom === 'vida')
  return vida === undefined ? null : { atual: vida.atual, maximo: vida.maximo }
}

/** L4 (ACU 2, nº 9b): a Resiste da ficha que vale agora, com o combate, os selos e a ordem da cena (o mestre vê a ficha). */
function resistenciasNaOrdem(mesa: MesaDoMestre, personagem: Personagem, tokenId: string): DadosDoAlvo['resistencias'] {
  const turnos = mesa.cena?.turnos
  return resistenciasDaFicha(personagem, turnos?.combate?.[personagem.id], mesa.sistema, nomesDosSelos(turnos?.selos, tokenId), turnos)
}

/** B33: o que a ficha do alvo faz no dano agora (o mestre a tem na mão, a do invocado também), pela leitura do golpe. */
function danoNaOrdem({ cena, sistema }: MesaDoMestre, personagem: Personagem | undefined, tokenId: string): Pick<DadosDoAlvo, 'daFicha'> {
  if (cena === undefined || sistema === null || personagem === undefined) return {}
  const { turnos } = cena
  const passivas = passivasQueAnulamAgora(personagem, sistema, { rodada: turnos.rodada, combate: turnos.combate?.[personagem.id], bonus: () => bonusDaBatalhaNaCena(turnos, tokenId, personagem, sistema) })
  const daFicha = danoDaFichaNaMira(personagem, sistema, reducoesDoDanoNaCena(personagem, sistema, turnos, tokenId), passivas)
  return daFicha === undefined ? {} : { daFicha }
}

/** Os alvos da mira do mestre: uma por ficha na ordem, do ponto de vista de quem age. A carta do bando vira os invocados dela. */
export function alvosDaOrdem(mesa: MesaDoMestre, cartas: readonly CartaDaOrdem[], quemAge: CartaDaOrdem): AlvoNaMira[] {
  const caidos = tokensCaidos({ cartas, quedas: mesa.cena?.turnos.quedas }, mesa.personagens, mesa.sistema)
  const ladoDeQuem = ladoDoPersonagem(mesa, quemAge.personagemId)
  const invocados = mesa.cena?.turnos.invocados ?? SEM_INVOCADOS
  // L6 (PRO): o Provocar forte de quem age: os outros alvos levam o motivo (a mira os apaga no golpe de alvo escolhido).
  const provocacao = provocacaoDe(mesa.cena?.turnos.selos, quemAge.tokenId)
  const motivoDoProvocar = provocacao === null ? null : motivoDaProvocacao(provocacao, mesa.personagens.find((personagem) => personagem.id === provocacao.personagemId)?.nome ?? null)
  const provocadoEm = (tokenId: string, personagemId: string | null): Pick<DadosDoAlvo, 'provocado'> =>
    motivoDoProvocar === null || provocacao === null || tokenId === quemAge.tokenId || personagemId === provocacao.personagemId ? {} : { provocado: motivoDoProvocar }
  // B33: a guarda que vale no golpe de quem age, com a distância pelas fichas da tela, como o golpe a conta.
  const posicoes = posicoesDaTela(mesa.fichas, mesa.tamanhoDaCasa)
  const casasEntre = (deTokenId: string, ateTokenId: string): number | null => {
    const [de, ate] = [posicoes?.pegadaDoToken(deTokenId) ?? null, posicoes?.pegadaDoToken(ateTokenId) ?? null]
    return de === null || ate === null ? null : distanciaEntreFichas(de, ate)
  }
  const doGolpeEm = (tokenId: string): Pick<DadosDoAlvo, 'quemBate' | 'guarda'> => {
    const guarda = guardaNoAlvo(mesa.cena?.turnos.selos, tokenId, quemAge.tokenId, { cartas, caidos, casasEntre })
    return { quemBate: quemAge.personagemId, ...(guarda === null ? {} : { guarda: { nome: guarda.nome, porcento: guarda.porcento } }) }
  }
  const vistos = new Set<string>()
  const alvos: AlvoNaMira[] = []
  for (const carta of cartas) {
    if (carta.bando !== undefined) {
      // Invocação: o invocado não tem carta; é alvo como qualquer ficha, da equipe do dono.
      for (const invocado of membrosDoBando({ invocados }, carta)) {
        if (vistos.has(invocado.tokenId)) continue
        vistos.add(invocado.tokenId)
        const equipeDoDono = equipeDe(invocado.donoPersonagemId, mesa.equipes)
        const ficha = mesa.fichas.find((candidata) => candidata.id === invocado.tokenId)
        alvos.push(
          alvoDaMira({
            tokenId: invocado.tokenId,
            nome: ficha?.name.trim() || invocado.nome,
            lado: invocado.tokenId === quemAge.tokenId ? 'eu' : ladoDeQuem !== null && ladoDoPersonagem(mesa, invocado.donoPersonagemId) === ladoDeQuem ? 'aliado' : 'outro',
            imagem: ficha?.imageData ?? null,
            cor: equipeDoDono?.cor ?? null,
            // U1: o mestre vê a vida de todos, o invocado também (o caído sai dela).
            vida: vidaDoInvocado(mesa, invocado) ?? undefined,
            // Rework das condições (D10, PENDENCIAS nº 11): os selos dele, para o "Não pode ser alvo" do Invisível.
            selos: selosDoToken(mesa.cena?.turnos.selos, invocado.tokenId),
            ...danoNaOrdem(mesa, mesa.personagens.find((candidato) => candidato.id === invocado.personagemId), invocado.tokenId),
            ...doGolpeEm(invocado.tokenId),
            ...provocadoEm(invocado.tokenId, invocado.personagemId),
          }),
        )
      }
      continue
    }
    if (vistos.has(carta.tokenId)) continue
    vistos.add(carta.tokenId)
    const equipeDaCarta = carta.personagemId === null ? null : (equipeDe(carta.personagemId, mesa.equipes) ?? null)
    const personagem = carta.personagemId === null ? undefined : mesa.personagens.find((candidato) => candidato.id === carta.personagemId)
    const forma = carta.personagemId === null ? undefined : mesa.cena?.turnos.formas?.[carta.personagemId]
    // U1: a mesma montagem de toda entrada (`alvoDaMira`): o lado na luta, a vida, o ferido e o caído.
    alvos.push(
      alvoDaMira({
        tokenId: carta.tokenId,
        nome: nomeDaFicha(mesa, carta.tokenId, carta),
        lado: carta.tokenId === quemAge.tokenId ? 'eu' : ladoDeQuem !== null && ladoDoPersonagem(mesa, carta.personagemId) === ladoDeQuem ? 'aliado' : 'outro',
        caiu: caidos.has(carta.tokenId),
        ...(seguraDePe(mesa.cena?.turnos.quedas, carta.personagemId) ? { segura: true } : {}),
        motivo: carta.personagemId === null ? MOTIVO_SEM_PERSONAGEM : null,
        // A mesma imagem da carta na faixa (`faixaDoMestre`): a forma, o retrato que a ficha dá ao token, a foto dele, o retrato.
        imagem: imagemDaCartaDoMestre(forma, personagem, mesa.fichas.find((ficha) => ficha.id === carta.tokenId)),
        cor: equipeDaCarta?.cor ?? null,
        // Pedido de 09/11 (a Bolha): a vida de cada um, para a mira da cura abrir nos feridos (lida como a regra da cura a lê).
        vida: vidaNaMira(personagem, mesa.sistema),
        // Rework das condições (D10, PENDENCIAS nº 11): os selos da ficha, para o "Não pode ser alvo" do Invisível ficar
        // cinza também na mira do mestre (e na janela da batalha, que monta por aqui); antes só a do jogador sabia.
        selos: selosDoToken(mesa.cena?.turnos.selos, carta.tokenId),
        // Kit magnético (lacuna 4): o mestre vê a ficha, então as etiquetas dela (o "só em quem é Metálico").
        ...(personagem === undefined ? {} : { etiquetas: etiquetasDaFicha(personagem) }),
        // L4 (ACU 2, nº 9b): a Resiste que vale agora na ficha (a Âncora com Carga 1 ou mais), para a nota da mira.
        ...(personagem === undefined ? {} : { resistencias: resistenciasNaOrdem(mesa, personagem, carta.tokenId) }),
        ...danoNaOrdem(mesa, personagem, carta.tokenId),
        ...doGolpeEm(carta.tokenId),
        ...provocadoEm(carta.tokenId, carta.personagemId),
      }),
    )
  }
  // Fase C do alcance: as paredes no piso de quem age, as mesmas que o host usa para o mestre. Sem mapa (a Arena),
  // a grade dela: sem isso a mira da vez do bando nunca publicava as casas na store do chão.
  const ficha = mesa.mapa?.tokens.find((token) => token.id === quemAge.tokenId)
  // L7 (MUR): no mapa da aventura, a Muralha "passagem e visão" da cena também é parede (a mesma conta do host). A Arena
  // já a põe no `gradeSemMapa` dela (`TelaDaArena.tsx`).
  const mapa = mesa.mapa === undefined ? mesa.gradeSemMapa : ficha === undefined ? undefined : mapaDaMiraDaFicha(mesa.mapa, ficha, muralhasDasZonas(mesa.cena?.turnos.zonas))
  // Fase E do alcance: as condições de quem age (Ofuscado, Mira Firme) entram na conta da mira, como no host; o item 35
  // das transformações soma o Alcance das formas ligadas da ficha dele.
  const deQuemAge = quemAge.personagemId === null ? null : (mesa.personagens.find((candidato) => candidato.id === quemAge.personagemId) ?? null)
  return alvosNaOrdemDaMira(alvos, mesa.fichas, quemAge.tokenId, mesa.tamanhoDaCasa, mapa, mudancasDoAlcanceDeQuemAge(mesa.cena?.turnos.selos, quemAge.tokenId, deQuemAge, mesa.sistema))
}

/**
 * Invocação F3: um invocado na vez do bando, com a economia dele e os golpes
 * da ficha temporária (o "Golpe" com o dano dele; sem técnica, o Atacar).
 */
function membroNaVez(mesa: MesaDoMestre, turnos: TurnosDaCena, bando: CartaDaOrdem, invocado: InvocadoNaBatalha): MembroNaVez {
  const personagem = mesa.personagens.find((candidato) => candidato.id === invocado.personagemId) ?? null
  const acoes = acoesDoInvocado(turnos, bando.id, invocado)
  const combate = turnos.combate?.[invocado.personagemId]
  // L4 (9b-SOS (e)): com o Muda atributo das passivas do invocado, como no golpe do host.
  const bonus = bonusDaBatalhaNaCena(turnos, invocado.tokenId, personagem, mesa.sistema)
  const habilidades = personagem !== null && mesa.sistema !== null ? golpesDeHabilidade(personagem, mesa.sistema, combate, acoes, null, bonus, undefined, (turnos.selos ?? []).filter((selo) => selo.tokenId === invocado.tokenId)) : []
  const ficha = mesa.fichas.find((candidata) => candidata.id === invocado.tokenId)
  const quemAge: CartaDaOrdem = { id: bando.id, tokenId: invocado.tokenId, personagemId: invocado.personagemId, nome: invocado.nome }
  const soSeDoMembro = soSeNoAlvoDoMestre(mesa, turnos, quemAge, personagem)
  return {
    tokenId: invocado.tokenId,
    nome: ficha?.name.trim() || invocado.nome,
    imagem: ficha?.imageData ?? null,
    vida: vidaDoInvocado(mesa, invocado),
    acoes,
    golpes: habilidades.length > 0 ? habilidades : golpesDeAtaque(personagem, mesa.sistema, combate, acoes, bonus, undefined, mesa.criadas),
    alvos: alvosDaOrdem(mesa, turnos.cartas, quemAge),
    ...(invocado.erguido === undefined ? {} : { erguido: true as const }),
    // L4 (9b-SOS (b)): o "Só se" de cada alvo na prévia da mira do invocado, com o retrato dele.
    ...(soSeDoMembro === undefined ? {} : { soSeNoAlvo: soSeDoMembro }),
  }
}

/**
 * Invocação F3: a vez da carta do bando como o `PainelDoBando` a mostra: o
 * nome ("Lobos de Ryoko"), a cor da equipe do dono e cada invocado em campo.
 */
export function vezDoBandoNaTela(mesa: MesaDoMestre, turnos: TurnosDaCena, carta: CartaDaOrdem, donoTokenId: string): { nome: string; cor: string | null; membros: MembroNaVez[] } {
  const cartaDoDono = turnos.cartas.find((candidata) => candidata.tokenId === donoTokenId && candidata.bando === undefined)
  const equipeDoDono = cartaDoDono === undefined || cartaDoDono.personagemId === null ? null : equipeDe(cartaDoDono.personagemId, mesa.equipes)
  const membros = membrosDoBando(turnos, carta)
  return {
    nome: nomeDoBando(membros, nomeDaFicha(mesa, donoTokenId, cartaDoDono), carta.nome ?? 'Bando'),
    cor: equipeDoDono?.cor ?? null,
    membros: membros.map((invocado) => membroNaVez(mesa, turnos, carta, invocado)),
  }
}

/** Invocação F3: as pendências que esperam o mestre pôr no mapa ("Ryoko invocou 1 Lobo"), como a lista as mostra. */
export function pendenciasDeInvocacaoNaTela(mesa: MesaDoMestre, turnos: TurnosDaCena): PendenciaNaTela[] {
  return (turnos.invocacoes ?? []).map((pendente) => {
    const saem = comunsQueSaem(turnos, pendente)
    return {
      id: pendente.id,
      dono: nomeDaFicha(mesa, pendente.donoTokenId),
      nome: pendente.nome,
      rotulo: pendente.rotulo,
      ultra: pendente.ultra,
      numeros: pendente.numeros,
      sugeridos: pendente.sugeridos,
      imagem: pendente.imagem,
      saem: saem.length,
      nomeDosQueSaem: saem[0]?.nome ?? null,
    }
  })
}

/** Quem reage ou quem atacou, na caixa da reação do mestre: a ficha e o token dela. */
export interface FichaNaReacao {
  personagem: Personagem
  tokenId: string
}

/**
 * L4 (9b-SOS (e)): as saídas da reação que as raças tiram na caixa do mestre: a de quem reage (o ogro só Defende ou
 * Recebe) e a de quem atacou (quem ele acerta não desvia), cada uma com o "Enquanto" conferido no retrato de agora do
 * dono, com o combate, os selos e a ordem: a mesma leitura do host (`stores/batalha/golpe.ts`, `daRaca`).
 */
export function saidasTiradasPelasRacas(turnos: TurnosDaCena, sistema: SistemaDeRpg | null, deQuemReage: FichaNaReacao | undefined, doAtacante: FichaNaReacao | undefined): { doDono: SaidaDaReacao[]; peloAtacante: SaidaDaReacao[] } {
  const retrato = (ficha: FichaNaReacao) => retratoDoDono(ficha.personagem, sistema, turnos.combate?.[ficha.personagem.id], nomesDosSelos(turnos.selos, ficha.tokenId), turnos)
  return {
    doDono: deQuemReage === undefined ? [] : saidasTiradasDoDono(chavesDoDono(deQuemReage.personagem), retrato(deQuemReage)),
    peloAtacante: doAtacante === undefined ? [] : saidasTiradasPeloAtacante(chavesDoDono(doAtacante.personagem), retrato(doAtacante)),
  }
}

/**
 * Os alvos do "Dar dano" do mestre: uma ficha por carta. A carta do bando não
 * é ficha (a store recusa): o dano vai em cada invocado dele, pelo nome do
 * token. `aberto` = a ficha de onde a janela abriu; pela carta do bando, ela
 * começa no primeiro invocado dele.
 */
export function alvosDoDarDano(mesa: MesaDoMestre, turnos: TurnosDaCena, aberto: string | null): { alvos: AlvoDoDano[]; inicial: string | null } {
  const vistos = new Set<string>()
  const invocados = turnos.invocados ?? SEM_INVOCADOS
  // Conserto das fichas F1 (S4): Resiliente e Determinação de quem leva o dano, no aviso da janela.
  const reducoesDaCarta = (carta: CartaDaOrdem) => {
    const personagem = carta.personagemId === null ? undefined : mesa.personagens.find((candidato) => candidato.id === carta.personagemId)
    // L4 (9b-SOS (e)): com o combate, os selos e a ordem (o "Enquanto a técnica X ligada"), como o host desconta.
    return personagem === undefined || mesa.sistema === null ? [] : reducoesDoDanoNaCena(personagem, mesa.sistema, turnos, carta.tokenId)
  }
  const doBando = (carta: CartaDaOrdem): AlvoDoDano[] => membrosDoBando({ invocados }, carta).map((invocado) => ({ tokenId: invocado.tokenId, nome: mesa.fichas.find((ficha) => ficha.id === invocado.tokenId)?.name.trim() || invocado.nome }))
  const alvos = turnos.cartas
    .flatMap((carta): AlvoDoDano[] => (carta.bando === undefined ? [{ tokenId: carta.tokenId, nome: nomeDaFicha(mesa, carta.tokenId, carta), reducoes: reducoesDaCarta(carta) }] : doBando(carta)))
    .filter((alvo) => !vistos.has(alvo.tokenId) && vistos.add(alvo.tokenId))
  const cartaDoBando = turnos.cartas.find((carta) => carta.bando !== undefined && carta.tokenId === aberto)
  return { alvos, inicial: cartaDoBando === undefined ? aberto : (doBando(cartaDoBando)[0]?.tokenId ?? null) }
}
