/**
 * O núcleo da store da batalha One Piece, que toda fatia de `stores/batalha/` recebe: ler e gravar a
 * cena, avisar quem caiu, os lembretes depois do dano, a revelação ao usar e o Desfazer de uma linha.
 */
import { bonusDaBatalhaNaCena } from '../../lib/batalha/passivaEnquanto'
import type { StoreApi } from 'zustand/vanilla'
import { acumuladoresComODono, acumuladoresDoPersonagem, comOEventoNosAcumuladores, eventoNosAcumuladores, type EventoDoAcumulador } from '../../lib/batalha/acumuladorNaBatalha'
import { combateVazio, CONTRAS_MAX, NOME_DO_SELO_MAX, type CombateDoPersonagem, type GolpeDaBatalha, type SeloDaBatalha, type SeloDoGolpe, type SoForaDaVez, type UltimaAcaoDoRastro } from '../../lib/batalha/combate'
import { etiquetasDaFicha } from '../../lib/batalha/etiquetas'
import { acertouOAlvo, alvosResolvidosAgora, chaveDaVezDe, comAcaoNoRastro, comDanoNoRastro, comGolpeNoRastro, comQueda, comReacaoNoRastro, esquivouDeVerdade } from '../../lib/batalha/rastro'
import type { AcumuladorDaFicha, Referencia } from '../../lib/batalha/requisitos/modelo'
import type { FatosDoGolpe } from '../../lib/batalha/valeEm'
import { comBandosEmDia } from '../../lib/batalha/invocacao'
import { agarroesEmDia, textoDosPares, textoDosSoltos, type ContextoDoAgarrao } from '../../lib/batalha/agarrao'
import { novoIdDeLinha, textoDaLinha } from '../../lib/batalha/registro'
import { textoDoPermitido } from '../../lib/batalha/foraDaVez'
import { recursoDeVida, vidaDoPersonagem } from '../../lib/vidaDaFicha'
import { recursoDoCusto, recursoDoEscudo, tecnicaPorId } from '../../lib/batalha/leituraDaFicha'
import { ajustesDoCusto, textoDoGolpe } from '../../lib/batalha/golpe'
import { avisoAoCairDe, mecanicaDoCartao } from '../../lib/batalha/mecanicasAMao'
import { pecasDoCartao } from '../../lib/batalha/mecanica/leitura'
import { GATILHOS_DE_PERTO } from '../../lib/batalha/mecanica/pecas'
import type { Casa } from '../../lib/batalha/blocos'
import { chaveDoLimite, comLembrada, comLembreteDoGatilho, comLembretesDoMomento, custoDaPassiva, disparosDosGatilhos, type VizinhancaDoGatilho, lembreteDoDisparo, quandoDoGatilho, semLembretes, type DisparoDoGatilho, type EventoDoGatilho, type TurnosComLembretes } from '../../lib/batalha/passivas'
import { comSeloNovo, criarSelo, entradaDoSelo, novoIdDeSelo, ondeNaVez, textoDoSeloComMods } from '../../lib/batalha/selos'
import { fichasNaAura, mudancaDasAuras, temAura, type FichaNaAura, type MesmoLadoNaLuta } from '../../lib/batalha/aura'
import { distanciaEntreFichas, pegadaDaCasa, pegadaDaFicha } from '../../lib/batalha/area'
import { armadilhaDepoisDoDisparo, armadilhaPega, danoDoDisparo, entradasNaZona, fichasDentroDaZona, mudancaDasZonas, temPegaSemTeste, testesDaFicha, textoDaZonaNascida, zonaNascida, zonasComANova, zonasQueAcabam } from '../../lib/batalha/zona'
import type { ArmadilhaDaZonaNoGolpe, PegaDaZonaNoGolpe, TesteDoSeloNoGolpe, ZonaDaBatalha } from '../../lib/batalha/combate'
import { ajustesDoDano } from '../../lib/batalha/reacao'
import { quemUsaVence, rolarDisputa, textoDaDisputa } from '../../lib/batalha/disputa'
import { TEXTO_DO_ALVO_SEM_FICHA } from '../../lib/batalha/disputaNoUso'
import { disputaDoTesteDoSelo } from '../../lib/batalha/mecanica/teste'
import { disputaComAResistencia, textoDaResistencia } from '../../lib/batalha/resiste'
import { efeitosDosTestes, testeDaDisputa } from '../../lib/batalha/efeitoDoTeste'
import type { TesteNaTela } from '../../lib/batalha/combate'
import { resistenciaDaFicha } from '../../lib/batalha/resisteNaFicha'
import { nomesDosSelos } from '../../lib/batalha/requisitos/montar'
import { mesmoLadoNaBatalha, quemLutaPeloDono } from '../../lib/batalha/equipes'
import { ajusteDoRecurso } from '../../lib/batalha/recursosDaBatalha'
import { curaComOsSelos, vezEmNumeros } from '../../lib/batalha/condicoes'
import { catalogoDaMesa, type MesaDaBatalha } from '../../lib/batalha/mesa'
import { marcarDesfeita, nomeDoAutor, semOContraGasto, semARecargaNasVezes, semOGastoNaFotoDaVez, type Reversao } from '../../lib/batalha/registro'
import { contraGanhoAgora, type AutorDaAcao, type TurnosDaCena } from '../../lib/batalha/turnos'
import { motivoDoOcultoParaJogador, nomeNaBatalha, revelacaoAoUsar } from '../../lib/habilidadeOculta'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { DependenciasDaBatalha, BatalhaDaCena, BatalhaState } from './tipos'
import { comAVezDeAgora } from '../../lib/batalha/requisitos/ajuda'
import { type EfeitoNovo, type FichasDaMesa, fichasDaMesa, type LinhaNova, comMudanca, comEfeitos, nomeDoTokenNa, nomeDoBandoNa, linhaAtualizada, personagemDoTokenNa, MESTRE, quemNaFicha } from './cena'
import { atributoDeAgora, comPilhasDaMesa, condicaoDoPedido, criarSeloComACondicao, pedidoComACondicao, selosDaEntrada, textoDosTrocados } from './selos'
import type { CondicaoPropria } from '../../types/map'
import { desfazerReversao, devolverFichasDaAcao, reacoesComTecnicaDe, contrasDaReversao } from './desfazer'
import { mexerNaFicha, reversaoDaFicha, semOsDaFormaDesligada } from './naMesa'
import { chamarInvocacaoPeloGatilho, ligarFormaPeloGatilho, tecnicaSemAlvoPeloNome } from './formaPeloGatilho'
import { comAMudancaDoMaximo, formaPeloNome, mudancasDosMaximos, type SelosECartas } from '../../lib/batalha/transformacao'

/** L5 (GAT): a marca do evento que veio de um golpe fora da vez (o literal `true`, sem conversão). */
const FORA_DA_VEZ: { foraDaVez: true } = { foraDaVez: true }
/** L5d: o `estouroDasPilhas` da fatia dos selos, como o núcleo o chama (a pega da aura e da zona). */
export type EstouroDasPilhasNoNucleo = (
  turnos: TurnosDaCena,
  selos: readonly SeloDaBatalha[],
  onde: { tokenId: string; personagemId: string | null },
  autor: AutorDaAcao,
) => { selos: SeloDaBatalha[]; partes: Reversao[]; notas: string[] } | null

/**
 * L5e (L5a (b)): o golpe fora da vez da fatia do golpe, como o núcleo o chama: a técnica `cartaoId` de quem está em `tokenId`,
 * nele mesmo, pela ação guardada `contraDe` (a carta do dono, de graça se ela diz). `false` = recusada (a ação fica guardada).
 */
export type TecnicaForaDaVezNoNucleo = (sceneKey: string, pedido: { contraDe: string; cartaoId: string; tokenId: string }) => boolean

/** REQUISITOS B3: um golpe que a linha lançou (`antes` `null`) ou resolveu (alvo a alvo), para o rastro de quem atacou. */
export interface GolpeNaLinha {
  antes: GolpeDaBatalha | null
  depois: GolpeDaBatalha
}

/** As partes soltas da reversão (a composta aberta). */
function partesSoltas(reversao: Reversao): Reversao[] {
  return reversao.tipo === 'composta' ? reversao.partes.flatMap(partesSoltas) : [reversao]
}

/** A primeira ficha do personagem na ordem (a original antes da extra). */
function tokenDoPersonagem(turnos: TurnosDaCena, personagemId: string): string | null {
  const dele = turnos.cartas.filter((carta) => carta.personagemId === personagemId)
  return (dele.find((carta) => carta.extra === undefined) ?? dele[0])?.tokenId ?? null
}

/**
 * Rework das habilidades (PLANO.md D7, E5): a técnica "Ligar e manter" que ligou põe no dono o selo
 * `ligada` (natureza "passiva", `donoId` + `cartaoId`): aparece nas passivas ativas e sai quando ela
 * para (`custoDaMantidaNaVez` tira os selos do cartão). Já tem, ou não é "manter": `null`.
 */
function comOSeloDaLigada(turnos: TurnosDaCena, personagem: Personagem, sistema: SistemaDeRpg, cartaoId: string, criadas: readonly CondicaoPropria[]): { turnos: TurnosDaCena; parte: Reversao } | null {
  const achada = tecnicaPorId(personagem, sistema, cartaoId)
  if (achada === null || pecasDoCartao(achada.cartao)?.uso !== 'manter') return null
  if ((turnos.selos ?? []).some((selo) => selo.ligada === true && selo.donoId === personagem.id && selo.cartaoId === cartaoId)) return null
  const tokenId = tokenDoPersonagem(turnos, personagem.id)
  if (tokenId === null) return null
  const nome = nomeNaBatalha(personagem, achada.cartao, 'a técnica')
  const pedido: SeloDoGolpe = { nome: nome.slice(0, NOME_DO_SELO_MAX), turnos: null, natureza: 'passiva', cartaoId }
  const selo: SeloDaBatalha = { ...criarSeloComACondicao(tokenId, pedido, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), origem: nome }, criadas, personagem.id), donoId: personagem.id, ligada: true }
  const selos = comSeloNovo(turnos.selos, selo)
  return selos === null ? null : { turnos: { ...turnos, selos }, parte: { tipo: 'selo', seloId: selo.id, antes: null } }
}

/**
 * Transformações (M2b, D1 "também o máximo de HP e SP"): leva às fichas da mesa o que mudou na queda dos máximos entre
 * `antes` e `depois` (`undefined` = sem batalha). O selo entrou: o máximo cai e o atual acima é cortado; saiu (por
 * qualquer caminho): o máximo volta, o atual fica. Sem selo de máximo = nada (`mudancasDosMaximos` nem conta).
 * O `gravarCena` e o fim da batalha (`fimDaBatalhaNasFichas`) passam por aqui.
 */
export function maximosDaFadigaEmDia(mesa: MesaDaBatalha, antes: SelosECartas | undefined, depois: SelosECartas | undefined): void {
  const mudancas = mudancasDosMaximos(antes, depois)
  if (mudancas.length === 0) return
  const sistema = mesa.sistema()
  if (sistema === null) return
  for (const mudanca of mudancas) mesa.ajustarPersonagem(mudanca.personagemId, (atual) => comAMudancaDoMaximo(atual, sistema, mudanca))
}

/**
 * O núcleo preso à `mesa` (toda leitura e gravação de ficha passa por ela) e à store do zustand (`set`,
 * `get`). Todo d20 sai de `deps.rolarD20`.
 */
export function criarNucleo(mesa: MesaDaBatalha, deps: DependenciasDaBatalha, set: StoreApi<BatalhaState>['setState'], get: StoreApi<BatalhaState>['getState']) {
  /** O sistema e os personagens da mesa desta store, lidos agora. */
  const mesaDoRpg = (): FichasDaMesa => fichasDaMesa(mesa)

  /** A cena ligada, ou `undefined`. */
  const cenaDe = (sceneKey: string): BatalhaDaCena | undefined => get().cenas[sceneKey]

  /**
   * PENDENCIAS nº 1 (D9): as auras da cena em dia com o lugar das fichas e os selos de agora (`mudancaDasAuras`).
   * Quem entrou no raio ganha a condição (o selo nasce pela condição, como todo selo, e passa pela Contra-condição);
   * quem saiu, ou cujo portador perdeu a condição, perde. Uma linha "selo" diz o que mudou ("Aura de X: Y ganhou Z"),
   * com o Desfazer dos selos; a regra vale de novo na gravação seguinte. O "ao entrar" da condição não roda na pega:
   * o vaivém na borda do raio não repete o efeito. A mesa sem mapa (`posicaoDoToken` ausente: a Arena, o duelo) não
   * tem aura. Nada muda = a MESMA cena.
   */
  /** As fichas da batalha com o lugar delas no mapa (a aura e a zona leem igual); a mesa sem mapa (a Arena, o duelo) = `null`. */
  const fichasNoMapa = (sceneKey: string, turnos: TurnosDaCena): FichaNaAura[] | null => {
    const posicaoDoToken = mesa.posicaoDoToken
    if (posicaoDoToken === undefined) return null
    return fichasNaAura(turnos, (tokenId) => {
      const posicao = posicaoDoToken(sceneKey, tokenId)
      return posicao === null ? null : (posicao.pegada ?? pegadaDaFicha(posicao.casa, mesa.fichaDaCena?.(sceneKey, tokenId)?.size))
    })
  }

  /** O lado da luta (aliados e inimigos) de agora, como a aura e a zona leem. */
  const mesmoLadoDe = (turnos: TurnosDaCena): MesmoLadoNaLuta => {
    const lados = { equipes: mesa.equipes(), personagens: mesaDoRpg().personagens, invocados: quemLutaPeloDono(turnos) }
    return (deQuem, outro) => mesmoLadoNaBatalha(deQuem, outro, lados)
  }

  /**
   * L7 (sobra nº 2 da AGR): o Efeito na vez "pelo atributo de quem pôs" da condição que a aura ou a zona põe vira número
   * com a ficha do portador ou do dono da zona (com os selos dele agora), como o golpe faz (`atributoDeQuemPos` em
   * selos.ts). Sem a ficha (a zona sem dono na luta), o pedido fica como estava.
   */
  const pelaFichaDeQuemPos = (turnos: TurnosDaCena, pedido: SeloDoGolpe, personagemId: string | null, tokenId: string): SeloDoGolpe => {
    const dele = personagemId === null ? undefined : mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
    return dele === undefined ? pedido : vezEmNumeros(pedido, atributoDeAgora(turnos, tokenId, dele, mesaDoRpg().sistema))
  }

  const comAurasEmDia = (sceneKey: string, cena: BatalhaDaCena): BatalhaDaCena => {
    const { turnos } = cena
    if (!temAura(turnos.selos)) return cena
    const fichas = fichasNoMapa(sceneKey, turnos)
    if (fichas === null) return cena
    const { personagens } = mesaDoRpg()
    const mudanca = mudancaDasAuras(turnos.selos, fichas, mesmoLadoDe(turnos))
    if (mudanca.entram.length === 0 && mudanca.saem.length === 0) return cena
    const nomeDe = nomeDoTokenNa(turnos, personagens)
    const personagemDe = personagemDoTokenNa(turnos)
    const criadas = catalogoDaMesa(mesa)
    const saem = new Set(mudanca.saem.map((selo) => selo.id))
    let selos: SeloDaBatalha[] = (turnos.selos ?? []).filter((selo) => !saem.has(selo.id))
    const partes: Reversao[] = []
    const textos: string[] = []
    const tokenIds = new Set<string>()
    for (const selo of mudanca.saem) {
      const portador = selo.daAura === undefined ? undefined : turnos.selos?.find((candidato) => candidato.id === selo.daAura)
      partes.push({ tipo: 'selo', seloId: selo.id, antes: selo })
      textos.push(`${portador === undefined ? 'A aura acabou' : `Aura de ${nomeDe(portador.tokenId)}`}: ${nomeDe(selo.tokenId)} perdeu ${selo.nome}`)
      tokenIds.add(selo.tokenId)
    }
    for (const pega of mudanca.entram) {
      const portadorId = personagemDe(pega.portadorTokenId) ?? null
      const pedido = pelaFichaDeQuemPos(turnos, pedidoComACondicao({ nome: pega.nome, turnos: null, daAura: pega.fonte.id }, criadas, portadorId), portadorId, pega.portadorTokenId)
      const natureza = pedido.regras?.tipo === 'positiva' ? 'buff' : 'debuff'
      const novo = criarSelo(pega.tokenId, { ...pedido, natureza }, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), origem: `Aura de ${nomeDe(pega.portadorTokenId)}` })
      const entrada = entradaDoSelo(selos, novo)
      // Barrada pela Contra-condição de quem está no raio, ou o teto de selos: a pega fica de fora.
      if (entrada.tipo !== 'entrou') continue
      selos = entrada.selos
      partes.push({ tipo: 'selo', seloId: novo.id, antes: null }, ...entrada.apagados.map((apagado): Reversao => ({ tipo: 'selo', seloId: apagado.id, antes: apagado })))
      textos.push(`Aura de ${nomeDe(pega.portadorTokenId)}: ${nomeDe(pega.tokenId)} ganhou ${novo.nome}`)
      tokenIds.add(pega.tokenId)
      // L5d ("Ficou da L5b" (a)), decisão do Claude: a pega da aura não soma pilha (sai junto da aura; somada num selo de
      // outra fonte, a pilha ficaria depois de sair do raio) nem estoura aqui: com o "some", ela entraria de novo na
      // gravação seguinte e estouraria a cada gravação. Segue estourando no fim da vez de quem tem (`gatilhosDaVez`).
    }
    if (textos.length === 0) return cena
    const reversao: Reversao = partes.length === 1 ? partes[0] : { tipo: 'composta', partes }
    return comMudanca(cena, { ...turnos, selos }, { tipo: 'selo', texto: textos.join(' · '), tokenIds: [...tokenIds], reversao })
  }

  /**
   * Kit magnético (PLANO.md E4): as pegas SEM teste das zonas em dia com o lugar das fichas (`mudancaDasZonas`), como a
   * aura: quem está dentro ganha a condição (o selo leva `daZona`), quem saiu (ou a zona acabou) perde. Uma linha "selo"
   * diz o que mudou, com o Desfazer dos selos. A mesa sem mapa não tem zona. Nada muda = a MESMA cena.
   */
  const comZonasEmDia = (sceneKey: string, cena: BatalhaDaCena): BatalhaDaCena => {
    const { turnos } = cena
    if (!temPegaSemTeste(turnos.zonas, turnos.selos)) return cena
    const fichas = fichasNoMapa(sceneKey, turnos)
    if (fichas === null) return cena
    const mudanca = mudancaDasZonas(turnos.zonas, turnos.selos, fichas, mesmoLadoDe(turnos))
    if (mudanca.entram.length === 0 && mudanca.saem.length === 0) return cena
    const nomeDe = nomeDoTokenNa(turnos, mesaDoRpg().personagens)
    const criadas = catalogoDaMesa(mesa)
    const saem = new Set(mudanca.saem.map((selo) => selo.id))
    let selos: SeloDaBatalha[] = (turnos.selos ?? []).filter((selo) => !saem.has(selo.id))
    const partes: Reversao[] = []
    const textos: string[] = []
    const tokenIds = new Set<string>()
    for (const selo of mudanca.saem) {
      const zona = turnos.zonas?.find((candidata) => candidata.id === selo.daZona)
      partes.push({ tipo: 'selo', seloId: selo.id, antes: selo })
      textos.push(`${zona === undefined ? 'A zona acabou' : `${zona.nome}: saiu da zona`}: ${nomeDe(selo.tokenId)} perdeu ${selo.nome}`)
      tokenIds.add(selo.tokenId)
    }
    for (const { zona, pega, tokenId } of mudanca.entram) {
      const pedido = pelaFichaDeQuemPos(turnos, pedidoComACondicao({ ...pega.selo, turnos: null, daZona: zona.id }, criadas, zona.donoPersonagemId), zona.donoPersonagemId, zona.donoTokenId)
      const natureza = pedido.regras?.tipo === 'positiva' ? 'buff' : 'debuff'
      const novo = criarSelo(tokenId, { ...pedido, natureza }, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), origem: zona.nome })
      const entrada = entradaDoSelo(selos, novo)
      // Barrada pela Contra-condição de quem está dentro, ou o teto de selos: a pega fica de fora.
      if (entrada.tipo !== 'entrou') continue
      selos = entrada.selos
      partes.push({ tipo: 'selo', seloId: novo.id, antes: null }, ...entrada.apagados.map((apagado): Reversao => ({ tipo: 'selo', seloId: apagado.id, antes: apagado })))
      textos.push(`${zona.nome}: ${nomeDe(tokenId)} está na zona e ganhou ${novo.nome}`)
      tokenIds.add(tokenId)
      // L5d: como a da aura (decisão do Claude), a pega sem teste não soma pilha nem estoura aqui (entraria de novo a cada
      // gravação depois do "some"); a com teste é um selo comum e estoura na hora (`pegaTestada`).
    }
    if (textos.length === 0) return cena
    const reversao: Reversao = partes.length === 1 ? partes[0] : { tipo: 'composta', partes }
    return comMudanca(cena, { ...turnos, selos }, { tipo: 'selo', texto: textos.join(' · '), tokenIds: [...tokenIds], reversao })
  }

  /**
   * Kit magnético (E4, D7): o teste de uma pega da zona na ficha, pela mesma disputa do teste do selo do golpe, com a
   * resistência dela (a Âncora: vantagem; imune = passou sem rolar). A CD é a de quem usou (a fórmula na ficha dele).
   * `pegou` = falhou (ou sem ficha: o mestre confere, como no Mover).
   */
  const testeDaPega = (turnos: TurnosDaCena, zona: ZonaDaBatalha, teste: TesteDoSeloNoGolpe, ficha: FichaNaAura, anotar: (teste: TesteNaTela) => void): { pegou: boolean; texto: string } => {
    const { personagens, sistema } = mesaDoRpg()
    const resiste = ficha.personagemId === null ? undefined : personagens.find((candidato) => candidato.id === ficha.personagemId)
    const combate = resiste === undefined ? undefined : turnos.combate?.[resiste.id]
    const resistencia = resistenciaDaFicha(resiste, combate, teste.contra, sistema, nomesDosSelos(turnos.selos, ficha.tokenId), turnos)
    if (resistencia?.como === 'imune') return { pegou: false, texto: textoDaResistencia(resistencia) }
    const usa = zona.donoPersonagemId === null ? undefined : personagens.find((candidato) => candidato.id === zona.donoPersonagemId)
    if (resiste === undefined || usa === undefined || sistema === null) return { pegou: true, texto: TEXTO_DO_ALVO_SEM_FICHA }
    const doAlvo = { personagem: resiste, bonus: bonusDaBatalhaNaCena(turnos, ficha.tokenId, resiste, sistema) }
    // L4 (FOR, nº 9b): a CD por fórmula lê o acumulador de quem usa pelo nome.
    const deQuemUsa = { personagem: usa, bonus: bonusDaBatalhaNaCena(turnos, zona.donoTokenId, usa, sistema), acumuladores: turnos.combate?.[usa.id]?.acumuladores }
    const disputa = disputaComAResistencia(disputaDoTesteDoSelo(teste), resistencia)
    const resultado = rolarDisputa(disputa, { testa: doAlvo, usa: deQuemUsa, resiste: deQuemUsa, alvo: doAlvo }, sistema, zona.carga ?? 0, deps.rolarD20)
    // Dados 3D, E3: quem está na zona resiste (o MESMO d20 do texto), para o efeito 'teste' de origem 'zona'.
    const naTela = testeDaDisputa(resultado, disputa, { tokenId: ficha.tokenId, lado: 'alvo', contraTokenId: zona.donoTokenId }, sistema)
    if (naTela !== null) anotar(naTela)
    const atributo = sistema.atributos.find((candidato) => candidato.id === teste.atributoId)?.nome.trim()
    const quem = atributo === undefined || atributo === '' ? teste.atributoId : atributo
    return { pegou: quemUsaVence(resultado, 'alvo'), texto: `${resistencia === null ? '' : `${textoDaResistencia(resistencia)}; `}${quem} ${textoDaDisputa(resultado)}` }
  }

  /**
   * Kit magnético (PLANO.md E4): os testes das pegas COM teste das zonas: em quem entrou desde a última conferência
   * ('entradas': o `dentro` de cada zona anda junto) ou em quem começa a vez dentro (`vezDe`). Falhou = a condição pelos
   * turnos dela (um selo comum, que fica depois de sair); passou = testa de novo na próxima vez dentro; quem já tem a
   * condição não testa. Rola aqui, nunca na gravação de toda cena: o Desfazer de um teste não rola de novo sozinho.
   * Nada a fazer = `null`.
   */
  const testesNasZonas = (sceneKey: string, turnos: TurnosDaCena, quem: 'entradas' | { vezDe: string }): { turnos: TurnosDaCena; partes: Reversao[]; textos: string[]; tokenIds: string[]; disparou: boolean; testes: TesteNaTela[] } | null => {
    const zonas = turnos.zonas ?? []
    if (zonas.length === 0) return null
    const fichas = fichasNoMapa(sceneKey, turnos)
    if (fichas === null) return null
    const mesmoLado = mesmoLadoDe(turnos)
    const nomeDe = nomeDoTokenNa(turnos, mesaDoRpg().personagens)
    const criadas = catalogoDaMesa(mesa)
    let selos: readonly SeloDaBatalha[] = turnos.selos ?? []
    let depois: readonly ZonaDaBatalha[] = zonas
    const partes: Reversao[] = []
    const textos: string[] = []
    const tokenIds = new Set<string>()
    let disparou = false
    // Dados 3D, E3: os testes rolados (as pegas e as armadilhas), na ordem, para o efeito 'teste' da linha.
    const testes: TesteNaTela[] = []
    const anotar = (teste: TesteNaTela): void => {
      testes.push(teste)
    }
    for (const zona of zonas) {
      let testam: FichaNaAura[]
      if (quem === 'entradas') {
        const { entraram, dentro } = entradasNaZona(zona, fichas)
        if (dentro.length !== zona.dentro.length || dentro.some((tokenId) => !zona.dentro.includes(tokenId))) {
          partes.push({ tipo: 'zona', zonaId: zona.id, antes: zona })
          depois = depois.map((candidata) => (candidata.id === zona.id ? { ...zona, dentro } : candidata))
        }
        testam = entraram
      } else {
        testam = fichasDentroDaZona(zona, fichas).filter((ficha) => ficha.tokenId === quem.vezDe)
      }
      // L8 (ARM): a armadilha dispara em quem ela pega, antes das pegas; o último disparo a tira do chão (a zona inteira).
      let armadilha: ArmadilhaDaZonaNoGolpe | null | undefined = zona.armadilha
      for (const ficha of testam) {
        if (armadilha === null) break
        if (armadilha !== undefined && armadilhaPega({ ...zona, armadilha }, ficha, mesmoLado)) {
          const disparo = disparoDaArmadilha({ ...turnos, selos }, zona, armadilha, ficha, anotar)
          partes.push(...disparo.partes)
          armadilha = armadilhaDepoisDoDisparo(armadilha)
          textos.push(`${nomeDe(ficha.tokenId)} pisa na armadilha (${zona.nome}): ${disparo.texto}${armadilha === null ? '; a armadilha some' : ''}`)
          tokenIds.add(ficha.tokenId)
          disparou = true
        }
        for (const pega of testesDaFicha(zona, ficha, selos, mesmoLado)) {
          const posto = pegaTestada({ ...turnos, selos }, zona, pega, ficha, criadas, anotar)
          if (posto === null) continue
          selos = posto.selos
          partes.push(...posto.partes)
          textos.push(`${nomeDe(ficha.tokenId)} ${quem === 'entradas' ? 'na zona' : 'começa a vez na zona'} (${zona.nome}): ${posto.texto}`)
          tokenIds.add(ficha.tokenId)
        }
      }
      if (armadilha !== zona.armadilha) {
        // O Desfazer devolve a zona como era (os disparos e o chão), na mesma linha.
        partes.push({ tipo: 'zona', zonaId: zona.id, antes: zona })
        const disparada = armadilha
        depois = disparada === null || disparada === undefined ? depois.filter((candidata) => candidata.id !== zona.id) : depois.map((candidata) => (candidata.id === zona.id ? { ...candidata, armadilha: disparada } : candidata))
      }
    }
    if (partes.length === 0 && !disparou) return null
    return { turnos: { ...turnos, selos: [...selos], zonas: depois }, partes, textos, tokenIds: [...tokenIds], disparou, testes }
  }

  /**
   * L8 (ARM): um disparo da armadilha na ficha: o teste (a mesma disputa da pega, com a CD de quem pôs) e o dano da técnica
   * de quem pôs, ou a metade para quem passou; o dano comum (sem reação, sem tipo), como a colisão, com o Desfazer junto.
   */
  const disparoDaArmadilha = (turnos: TurnosDaCena, zona: ZonaDaBatalha, armadilha: ArmadilhaDaZonaNoGolpe, ficha: FichaNaAura, anotar: (teste: TesteNaTela) => void): { partes: Reversao[]; texto: string } => {
    const rolado = armadilha.teste === undefined ? null : testeDaPega(turnos, zona, armadilha.teste, ficha, anotar)
    const passou = rolado !== null && !rolado.pegou
    const dano = danoDoDisparo(armadilha, passou)
    const teste = rolado === null ? '' : `${rolado.texto}${passou ? ', toma a metade' : ''}; `
    if (dano <= 0) return { partes: [], texto: `${teste}sem dano` }
    if (ficha.personagemId === null) return { partes: [], texto: `${teste}${dano} de dano (${TEXTO_DO_ALVO_SEM_FICHA})` }
    const feitas = mexerNaFicha(mesa, ficha.personagemId, (atual, sistema) => ajustesDoDano(atual, sistema, dano, false), quemNaFicha(MESTRE))
    if (feitas === null || feitas === 'recusada') return { partes: [], texto: `${teste}${dano} de dano (a ficha não mudou)` }
    return { partes: reversaoDaFicha(ficha.personagemId, feitas), texto: `${teste}${dano} de dano` }
  }

  /** O teste de uma pega e, se pegou, o selo da condição pelos turnos dela (o mesmo caminho do selo da aura). */
  const pegaTestada = (turnos: TurnosDaCena, zona: ZonaDaBatalha, pega: PegaDaZonaNoGolpe, ficha: FichaNaAura, criadas: readonly CondicaoPropria[], anotar: (teste: TesteNaTela) => void): { selos: readonly SeloDaBatalha[]; partes: Reversao[]; texto: string } | null => {
    const teste = pega.teste
    if (teste === undefined) return null
    const rolado = testeDaPega(turnos, zona, teste, ficha, anotar)
    if (!rolado.pegou) return { selos: turnos.selos ?? [], partes: [], texto: `${rolado.texto}, não pegou` }
    const pedido = pelaFichaDeQuemPos(turnos, pedidoComACondicao(pega.selo, criadas, zona.donoPersonagemId), zona.donoPersonagemId, zona.donoTokenId)
    const novo = criarSelo(ficha.tokenId, { ...pedido, natureza: pedido.regras?.tipo === 'positiva' ? 'buff' : 'debuff' }, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), origem: zona.nome })
    // L5d ("Ficou da L5b" (a)): a pega com teste é um selo comum pelos turnos dela: soma pilha como o golpe (`comPilhasDaMesa`) e estoura na hora.
    const gravada = selosDaEntrada(entradaDoSelo(turnos.selos, novo, { comPilhas: comPilhasDaMesa(criadas) }))
    const turnosDoSelo = pega.selo.turnos === null ? '' : ` (${pega.selo.turnos} ${pega.selo.turnos === 1 ? 'turno' : 'turnos'})`
    if (gravada === null) return { selos: turnos.selos ?? [], partes: [], texto: `${rolado.texto}, ${novo.nome} não pegou (barrada)` }
    const estouro = estouroNaPega(turnos, gravada.selos, ficha.tokenId)
    const texto = `${rolado.texto}, ${novo.nome}${turnosDoSelo}`
    if (estouro === null) return { selos: gravada.selos, partes: [gravada.parte], texto }
    return { selos: estouro.selos, partes: [gravada.parte, ...estouro.partes], texto: `${texto} (${estouro.notas.join('; ')})` }
  }

  /**
   * L5d ("Ficou da L5b" (a)): o estouro das pilhas mora na fatia dos selos, que nasce depois do núcleo; a fábrica o liga
   * aqui (`ligarOEstouroDasPilhas`), como a vez já o recebe. Antes de ligar: nada estoura.
   */
  let estouroDasPilhas: EstouroDasPilhasNoNucleo = () => null
  const ligarOEstouroDasPilhas = (estouro: EstouroDasPilhasNoNucleo): void => {
    estouroDasPilhas = estouro
  }
  /**
   * L5e (L5a (b)): a técnica comum sem alvo do "Age fora da vez" do gatilho sai pelo golpe da fatia do golpe, que nasce depois
   * do núcleo; a fábrica a liga aqui, como o estouro das pilhas. Antes de ligar: a ação fica guardada (o menu), como antes.
   */
  let tecnicaForaDaVez: TecnicaForaDaVezNoNucleo = () => false
  const ligarATecnicaForaDaVez = (lancar: TecnicaForaDaVezNoNucleo): void => {
    tecnicaForaDaVez = lancar
  }
  /**
   * L10b (FRM): o "acaba quando" das formas montadas (o Escudo da forma zerou, a saída marcada, o "Enquanto" que deixou de
   * valer) é conferido depois de cada linha que avisa quem caiu; a conferência mora na fatia das formas, que nasce depois do
   * núcleo, e a fábrica a liga aqui. Antes de ligar: nada confere, como antes.
   */
  let formasQueAcabam: (sceneKey: string, autor: AutorDaAcao) => void = () => undefined
  const ligarAsFormasQueAcabam = (conferir: (sceneKey: string, autor: AutorDaAcao) => void): void => {
    formasQueAcabam = conferir
  }
  /** A pega da aura ou da zona que juntou N pilhas em `tokenId` estoura NA HORA (as peças, o "some" ou "continua"), pelo mestre. */
  const estouroNaPega = (turnos: TurnosDaCena, selos: readonly SeloDaBatalha[], tokenId: string): ReturnType<EstouroDasPilhasNoNucleo> =>
    estouroDasPilhas({ ...turnos, selos: [...selos] }, selos, { tokenId, personagemId: personagemDoTokenNa(turnos)(tokenId) ?? null }, MESTRE)

  /**
   * Kit magnético (E4): a Zona do golpe nasce quando ele sai: no chão (na pegada de quem usou, ou no centro escolhido) ou
   * presa a ele; quem já está dentro testa na hora (como quem entra). O Desfazer vai na linha do golpe (as partes). Sem
   * mapa (a Arena, o treino, o duelo), só a nota (D10).
   */
  const comAZonaDoGolpe = (sceneKey: string, turnos: TurnosDaCena, golpe: GolpeDaBatalha): { turnos: TurnosDaCena; partes: Reversao[]; nota: string; testes: readonly TesteNaTela[] } | null => {
    const doGolpe = golpe.zona
    if (doGolpe === undefined) return null
    const fichas = fichasNoMapa(sceneKey, turnos)
    const pegadaDe = (tokenId: string) => fichas?.find((ficha) => ficha.tokenId === tokenId)?.pegada ?? null
    const centro = doGolpe.ponto !== undefined ? pegadaDaCasa(doGolpe.ponto) : doGolpe.centroId !== undefined ? pegadaDe(doGolpe.centroId) : null
    const quem = { id: `zona_${crypto.randomUUID()}`, nome: golpe.nome, donoTokenId: golpe.atacanteTokenId, donoPersonagemId: golpe.atacantePersonagemId, rodada: turnos.rodada, ...(golpe.carga === undefined ? {} : { carga: golpe.carga }) }
    // L7 (MUR): a Muralha não nasce nas casas das fichas de agora.
    const zona = fichas === null ? null : zonaNascida(doGolpe, quem, pegadaDe(golpe.atacanteTokenId), centro, fichas.map((ficha) => ficha.pegada))
    if (zona === null) return { turnos, partes: [], nota: `${golpe.nome}: sem mapa, a zona não fica no chão (o mestre narra)`, testes: [] }
    const { zonas, saiu } = zonasComANova(turnos.zonas, zona)
    const partes: Reversao[] = [{ tipo: 'zona', zonaId: zona.id, antes: null }]
    if (saiu !== null) partes.push({ tipo: 'zona', zonaId: saiu.id, antes: saiu })
    const notas = [textoDaZonaNascida(golpe.nome, doGolpe)]
    const comAZona: TurnosDaCena = { ...turnos, zonas }
    const testes = testesNasZonas(sceneKey, comAZona, 'entradas')
    if (testes === null) return { turnos: comAZona, partes, nota: notas.join('; '), testes: [] }
    return { turnos: testes.turnos, partes: [...partes, ...testes.partes], nota: [...notas, ...testes.textos].join('; '), testes: testes.testes }
  }

  /**
   * Kit magnético (E4): no começo da vez de quem entra, as zonas dele que chegaram na rodada do fim acabam, e quem começa
   * a vez dentro de uma zona com teste testa. Linha própria (o começo da vez a junta no Desfazer da vez).
   */
  const zonasNoComecoDaVez = (sceneKey: string, entra: { tokenId: string } | null, autor: AutorDaAcao): void => {
    const cena = cenaDe(sceneKey)
    if (cena === undefined || entra === null || (cena.turnos.zonas ?? []).length === 0) return
    const { turnos } = cena
    const acabam = zonasQueAcabam(turnos.zonas, entra.tokenId, turnos.rodada)
    const partes: Reversao[] = acabam.map((zona): Reversao => ({ tipo: 'zona', zonaId: zona.id, antes: zona }))
    const textos = acabam.map((zona) => `${zona.nome}: a zona acabou`)
    const fora = new Set(acabam.map((zona) => zona.id))
    const restam = (turnos.zonas ?? []).filter((zona) => !fora.has(zona.id))
    const { zonas: _todas, ...semZonas } = turnos
    let depois: TurnosDaCena = restam.length > 0 ? { ...turnos, zonas: restam } : semZonas
    const testes = testesNasZonas(sceneKey, depois, { vezDe: entra.tokenId })
    if (testes !== null) {
      depois = testes.turnos
      partes.push(...testes.partes)
      textos.push(...testes.textos)
    }
    if (partes.length === 0) return
    const reversao: Reversao = partes.length === 1 ? partes[0] : { tipo: 'composta', partes }
    const linha = comMudanca(cena, depois, { tipo: 'selo', autor, texto: textos.join(' · '), tokenIds: [entra.tokenId, ...(testes?.tokenIds ?? [])], reversao })
    // Dados 3D, E3: quem começou a vez na zona e testou aparece na mesa (o MESMO d20 da linha).
    const efeitosDaZona = efeitosDosTestes('zona', testes?.testes ?? [])
    gravarCena(sceneKey, efeitosDaZona.length === 0 ? linha : { ...linha, efeitos: comEfeitos(cena.efeitos, efeitosDaZona) })
  }

  /**
   * Agarrão completo (pedidos de 30/11/2026, partes 2 e 5): o "Segurando" em quem pôs, o par que sai junto e quem solta ao
   * cair (`agarroesEmDia`, lib/batalha/agarrao.ts). O que mudou entra na linha nova desta gravação (o Desfazer dela devolve
   * tudo junto: o golpe e o "Segurando"); sem linha nova, uma linha "selo" própria. Nada muda = a MESMA cena.
   */
  const comAgarroesEmDia = (cena: BatalhaDaCena, antes: BatalhaDaCena | undefined): BatalhaDaCena => {
    const { turnos } = cena
    if (!(turnos.selos ?? []).some((selo) => selo.posPor !== undefined || selo.ligadoA !== undefined)) return cena
    const { personagens, sistema } = mesaDoRpg()
    const recurso = recursoDeVida(sistema)
    const criadas = catalogoDaMesa(mesa)
    const ctx: ContextoDoAgarrao = {
      tokenDe: (personagemId) => turnos.cartas.find((carta) => carta.personagemId === personagemId)?.tokenId ?? null,
      caiu: (personagemId) => {
        const personagem = personagens.find((candidato) => candidato.id === personagemId)
        const vida = personagem === undefined || recurso === null ? null : vidaDoPersonagem(personagem, recurso)
        return vida !== null && vida.atual <= 0
      },
      criarPar: (agarrado, tokenId, nome) => ({
        ...criarSeloComACondicao(tokenId, { nome, turnos: null }, { id: novoIdDeSelo(), rodada: turnos.rodada, ...ondeNaVez(turnos), ...(agarrado.origem === undefined ? {} : { origem: agarrado.origem }) }, criadas, null),
        ligadoA: agarrado.id,
      }),
    }
    const feito = agarroesEmDia(turnos.selos, ctx, antes?.turnos.selos ?? [])
    if (feito.selos === turnos.selos) return cena
    const partes: Reversao[] = [
      ...feito.editados.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo, editado: true })),
      ...feito.entraram.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: null })),
      ...feito.sairam.map(({ selo }): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo })),
    ]
    const nomeDe = nomeDoTokenNa(turnos, personagens)
    const texto = [...textoDosPares(feito.entraram, nomeDe), ...textoDosSoltos(feito.sairam, nomeDe)].join(' · ')
    const novos: TurnosDaCena = { ...turnos, selos: [...feito.selos] }
    const ultima = cena.registro[cena.registro.length - 1]
    // A linha nova, ou a mesma linha atualizada nesta gravação (o golpe que resolve a reação reescreve a linha dele).
    const nova = ultima !== undefined && antes?.registro[antes.registro.length - 1] !== ultima && ultima.desfeita === undefined
    if (!nova || ultima === undefined) {
      const tokenIds = [...new Set([...feito.entraram, ...feito.sairam.map(({ selo }) => selo)].map((selo) => selo.tokenId))]
      return comMudanca(cena, novos, { tipo: 'selo', texto, tokenIds, reversao: partes.length === 1 ? partes[0] : { tipo: 'composta', partes } })
    }
    const junto = { ...ultima, texto: textoDaLinha(`${ultima.texto} · ${texto}`), reversao: { tipo: 'composta', partes: [ultima.reversao, ...partes] } satisfies Reversao }
    return { ...cena, turnos: novos, registro: [...cena.registro.slice(0, -1), junto] }
  }

  /** Troca a cena (que tem de estar ligada). As auras e as zonas sem teste entram em dia aqui, num lugar só, para todo caminho que muda selo ou ficha (D9). */
  const gravarCena = (sceneKey: string, cena: BatalhaDaCena): void => {
    // M2b (D1): a queda do máximo de HP e SP da Fadiga entra e sai da ficha com o selo dela, num lugar só, por todo caminho.
    maximosDaFadigaEmDia(mesa, cenaDe(sceneKey)?.turnos, cena.turnos)
    // REQUISITOS E (§7.5): passar a vez (ou a rodada) cancela o pedido de ajuda que esperava; num lugar só, para todo caminho que troca a vez.
    const turnos = cena.turnos.pedidosDeAjuda === undefined ? cena.turnos : comAVezDeAgora(cena.turnos, deps.agora === undefined ? Date.now() : deps.agora())
    const comAgarroes = comAgarroesEmDia(turnos === cena.turnos ? cena : { ...cena, turnos }, cenaDe(sceneKey))
    set({ cenas: { ...get().cenas, [sceneKey]: comZonasEmDia(sceneKey, comAurasEmDia(sceneKey, comAgarroes)) } })
  }

  /**
   * D9: o mapa mudou (a ficha andou, entrou ou saiu do mapa): as auras e as zonas da cena em dia. Kit magnético (E4): quem
   * entrou numa zona com teste testa aqui (a linha "selo" com o Desfazer); quem saiu só deixa a conta da zona. Nada muda = nada grava.
   */
  const recalcularAuras = (sceneKey: string): void => {
    const cena = cenaDe(sceneKey)
    if (cena === undefined) return
    let depois = comAurasEmDia(sceneKey, cena)
    const testes = testesNasZonas(sceneKey, depois.turnos, 'entradas')
    if (testes !== null) {
      const reversao: Reversao = testes.partes.length === 1 ? testes.partes[0] : { tipo: 'composta', partes: testes.partes }
      depois = comMudanca(depois, testes.turnos, testes.textos.length === 0 ? null : { tipo: 'selo', texto: testes.textos.join(' · '), tokenIds: testes.tokenIds, reversao })
      // Dados 3D, E3: quem entrou na zona e testou aparece na mesa (o MESMO d20 da linha).
      const efeitosDaZona = efeitosDosTestes('zona', testes.testes)
      if (efeitosDaZona.length > 0) depois = { ...depois, efeitos: comEfeitos(depois.efeitos, efeitosDaZona) }
    }
    depois = comZonasEmDia(sceneKey, depois)
    if (depois !== cena) set({ cenas: { ...get().cenas, [sceneKey]: depois } })
    // L8 (ARM): o dano da armadilha pode derrubar quem pisou: o aviso de quem caiu, como depois do golpe.
    if (testes?.disparou === true) avisarQuemCaiu(sceneKey, MESTRE)
  }

  /** Aplica `mudar` aos turnos da cena; mudou = grava com a linha que `linha` monta. */
  const mudarTurnos = (sceneKey: string, mudar: (turnos: TurnosDaCena) => TurnosDaCena, linha: (antes: TurnosDaCena, depois: TurnosDaCena) => LinhaNova | null): boolean => {
    const cena = cenaDe(sceneKey)
    if (cena === undefined) return false
    const turnos = mudar(cena.turnos)
    if (turnos === cena.turnos) return false
    gravarCena(sceneKey, comMudanca(cena, turnos, linha(cena.turnos, turnos)))
    return true
  }

  /**
   * F2 (fatia B): o aviso ao mestre de quem caiu a 0 com cartão que avisa
   * (Recuperação Espantosa: o mestre decide quando e com quanto HP volta), uma
   * vez por batalha (chave em `lembradas`). Linha própria "acao", cujo
   * Desfazer tira a chave. Nada a avisar: a cena fica como está.
   */
  /** E5 (D6): os eventos dos gatilhos das passivas montadas que o `rastrear` viu, esperando a linha gravar (`avisarQuemCaiu`). */
  let filaDosGatilhos: EventoDoGatilho[] = []

  const avisarQuemCaiu = (sceneKey: string, autor: AutorDaAcao): void => {
    avisarDosCaidos(sceneKey, autor)
    formasQueAcabam(sceneKey, autor)
    // L10e: o "ao acabar" da conferência pode derrubar alguém; o aviso sai já, não na linha seguinte (quem já foi avisado
    // não é avisado de novo: a chave fica em `lembradas`).
    avisarDosCaidos(sceneKey, autor)
    dispararAFila(sceneKey)
  }

  /** O aviso de quem caiu de antes; a passiva montada com o "avisa ao cair" (`avisoAoCair` da peça) também avisa. */
  const avisarDosCaidos = (sceneKey: string, autor: AutorDaAcao): void => {
    const cena = cenaDe(sceneKey)
    const { personagens, sistema } = mesaDoRpg()
    const recurso = sistema === null ? null : recursoDeVida(sistema)
    if (cena === undefined || recurso === null) return
    let novos = cena.turnos
    const partes: Reversao[] = []
    const textos: string[] = []
    const ids = new Set(cena.turnos.cartas.flatMap((carta) => (carta.personagemId === null ? [] : [carta.personagemId])))
    for (const personagemId of ids) {
      const personagem = personagens.find((candidato) => candidato.id === personagemId)
      const vida = personagem === undefined ? null : vidaDoPersonagem(personagem, recurso)
      if (personagem === undefined || vida === null || vida.atual > 0) continue
      const cartoes = Object.values(personagem.abas).flat()
      const aviso = avisoAoCairDe(cartoes.map((cartao) => cartao.id)) ?? avisoMontadoAoCair(cartoes)
      const chave = aviso === null ? null : `${aviso.cartaoId}:caiu`
      const antes = novos.combate?.[personagemId]
      if (aviso === null || chave === null || (antes?.lembradas ?? []).includes(chave)) continue
      const depois: CombateDoPersonagem = { ...(antes ?? combateVazio()), lembradas: [...(antes?.lembradas ?? []), chave] }
      partes.push({ tipo: 'combate', personagemId, antes: antes ?? null, depois })
      novos = { ...novos, combate: { ...(novos.combate ?? {}), [personagemId]: depois } }
      textos.push(`${personagem.nome.trim() || 'A ficha'}: ${aviso.texto}`)
    }
    if (textos.length === 0) return
    gravarCena(sceneKey, comMudanca(cena, novos, { tipo: 'acao', texto: textos.join(' · '), autor, reversao: { tipo: 'composta', partes } }))
  }

  /** O "avisa ao cair" do cartão montado (a tabela à mão acha pelo id; o montado, pelo cartão). */
  const avisoMontadoAoCair = (cartoes: readonly CartaoDaFicha[]): { cartaoId: string; texto: string } | null => {
    for (const cartao of cartoes) {
      const texto = cartao.mecanica === undefined ? undefined : mecanicaDoCartao(cartao)?.avisoAoCair
      if (texto !== undefined) return { cartaoId: cartao.id, texto }
    }
    return null
  }

  /**
   * Bug 11 e L5 (sobra E4 do rework das habilidades, PENDENCIAS linha 82): a ação parou no meio. O que ela gravou nas
   * fichas volta (`devolverFichasDaAcao`), e os eventos que o `rastrear` dela guardou saem da fila: a linha não gravou,
   * então o gatilho não dispara no aviso da próxima ação.
   */
  const recusarAcao = (sceneKey: string, cena: BatalhaDaCena, partes: readonly Reversao[], autor: AutorDaAcao): void => {
    devolverFichasDaAcao(mesa, sceneKey, cena, partes, autor)
    filaDosGatilhos = []
  }

  /** E5 (D6): a fila de eventos dos gatilhos, disparada depois que a linha que os causou gravou. */
  const dispararAFila = (sceneKey: string): void => {
    const fila = filaDosGatilhos
    filaDosGatilhos = []
    if (fila.length > 0) dispararGatilhos(sceneKey, fila)
  }

  /**
   * E5 (mecânica 3, D6): os gatilhos que os eventos disparam. O que pergunta antes vira o lembrete
   * "Ativar / Agora não" de hoje (L5d: dito na linha que o provocou, com o Desfazer dela); o que não pergunta dispara
   * sozinho, numa linha do mestre com Desfazer (`aplicarDisparo`).
   */
  const dispararGatilhos = (sceneKey: string, eventos: readonly EventoDoGatilho[]): void => {
    for (const evento of eventos) {
      const cena = cenaDe(sceneKey)
      if (cena === undefined) return
      for (const disparo of disparosDosGatilhos(evento, cena.turnos, mesaDoRpg(), vizinhancaNaCena(sceneKey, cena.turnos))) {
        if (disparo.gatilho.pergunta === true) lembrarDoDisparo(sceneKey, disparo)
        else aplicarDisparo(sceneKey, disparo, MESTRE)
      }
    }
  }

  /**
   * L7 (PER): a ficha `tokenId` andou pelas `casas` (da de saída à de parada; `somarCaminho`): os gatilhos do "perto"
   * (inimigo entra, inimigo sai) das outras fichas conferem a distância dela a cada uma em cada casa. Sem mapa, nada.
   */
  const pertoDoAndar = (sceneKey: string, tokenId: string, casas: readonly Casa[]): void => {
    const cena = cenaDe(sceneKey)
    const personagemId = cena?.turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId ?? null
    if (cena === undefined || personagemId === null || casas.length < 2 || mesa.posicaoDoToken === undefined) return
    const tamanho = mesa.fichaDaCena?.(sceneKey, tokenId)?.size
    const pegadas = casas.map((casa) => pegadaDaFicha(casa, tamanho))
    const distancias = (donoTokenId: string): readonly number[] | null => {
      const posicao = mesa.posicaoDoToken?.(sceneKey, donoTokenId) ?? null
      if (posicao === null) return null
      const dono = posicao.pegada ?? pegadaDaFicha(posicao.casa, mesa.fichaDaCena?.(sceneKey, donoTokenId)?.size)
      return pegadas.map((pegada) => distanciaEntreFichas(dono, pegada))
    }
    dispararGatilhos(sceneKey, [{ momento: 'andou', alvoTokenId: tokenId, andou: { personagemId, distancias } }])
  }

  /** L3 (GUA) e L5 (GAT): a distância de borda a borda entre duas fichas da cena; a mesa sem mapa (o treino, a Arena) ou a ficha fora dele = `null`. */
  const casasNaCena =
    (sceneKey: string) =>
    (deTokenId: string, ateTokenId: string): number | null => {
      const pegada = (tokenId: string) => {
        const posicao = mesa.posicaoDoToken?.(sceneKey, tokenId) ?? null
        return posicao === null ? null : (posicao.pegada ?? pegadaDaFicha(posicao.casa, mesa.fichaDaCena?.(sceneKey, tokenId)?.size))
      }
      const de = pegada(deTokenId)
      const ate = pegada(ateTokenId)
      return de === null || ate === null ? null : distanciaEntreFichas(de, ate)
    }

  /** L5 (GAT): o que o "de quem" do gatilho lê da luta (o lado, a distância e as criaturas de cada dono). */
  const vizinhancaNaCena = (sceneKey: string, turnos: TurnosDaCena): VizinhancaDoGatilho => {
    const lados = { equipes: mesa.equipes(), personagens: mesaDoRpg().personagens, invocados: quemLutaPeloDono(turnos) }
    return {
      mesmoLado: (personagemId, outroId) => mesmoLadoNaBatalha(personagemId, outroId, lados),
      casasEntre: casasNaCena(sceneKey),
      // As criaturas: os invocados e companions em campo e os companions ligados na ficha do dono (o que luta sem a escolha).
      criaturasDe: (donoPersonagemId) => {
        const dono = lados.personagens.find((personagem) => personagem.id === donoPersonagemId)
        const ligados = (dono?.caracteristicas ?? []).flatMap((caracteristica) => (caracteristica.tipo === 'companion' ? caracteristica.ligados.map((ligado) => ligado.personagemId) : []))
        return new Set([...lados.invocados.filter((ficha) => ficha.donoPersonagemId === donoPersonagemId).map((ficha) => ficha.personagemId), ...ligados])
      },
    }
  }

  /** O lembrete do gatilho que pergunta antes; na "uma por batalha", a chave entra em `lembradas` já (pergunta uma vez só, como hoje). */
  const lembrarDoDisparo = (sceneKey: string, disparo: DisparoDoGatilho): void => {
    const cena = cenaDe(sceneKey)
    if (cena === undefined) return
    const { turnos } = cena
    const antes = turnos.combate?.[disparo.personagemId] ?? null
    const lembrado = comLembreteDoGatilho(antes ?? combateVazio(), lembreteDoDisparo(disparo, turnos.rodada))
    const limite = chaveDoLimite(disparo, turnos.rodada)
    const depois = limite !== null ? comLembrada(lembrado, limite) : lembrado
    const novos: TurnosDaCena = { ...turnos, combate: { ...(turnos.combate ?? {}), [disparo.personagemId]: depois } }
    // L5d (linha 81 do rework das habilidades): o lembrete e a chave da "uma por batalha" entram no registro, junto da
    // linha que provocou o gatilho (a última): o Desfazer dela os tira. Sem linha viva antes, uma linha própria.
    const { personagens, sistema } = mesaDoRpg()
    const dono = personagens.find((candidato) => candidato.id === disparo.personagemId)
    const achada = dono === undefined || sistema === null ? null : tecnicaPorId(dono, sistema, disparo.cartaoId)
    const texto = `${dono === undefined || achada === null ? 'A passiva' : nomeNaBatalha(dono, achada.cartao, 'a passiva')} pergunta: Ativar?`
    const parte: Reversao = { tipo: 'combate', personagemId: disparo.personagemId, antes, depois }
    const ultima = cena.registro[cena.registro.length - 1]
    if (ultima === undefined || ultima.desfeita !== undefined) {
      gravarCena(sceneKey, comMudanca(cena, novos, { tipo: 'habilidade', texto: `${nomeDoTokenNa(turnos, personagens)(disparo.tokenId)}: ${texto}`, tokenIds: [disparo.tokenId], personagemIds: [disparo.personagemId], reversao: parte }))
      return
    }
    const junto = { ...ultima, texto: textoDaLinha(`${ultima.texto} · ${texto}`), reversao: { tipo: 'composta', partes: [ultima.reversao, parte] } satisfies Reversao }
    gravarCena(sceneKey, { ...cena, turnos: novos, registro: [...cena.registro.slice(0, -1), junto] })
  }

  /**
   * E5 (mecânica 3, D6): os efeitos do gatilho, numa linha "habilidade" com Desfazer: o selo no dono ou
   * em quem disparou, o "recupera" (de uma vez, ou por N vezes num selo que regenera), o Escudo, o aviso
   * e, no "Ao cair" com "fica com N", a vida em N. O lembrete sai; a "uma por batalha" fica em
   * `lembradas`. O Ativar do lembrete (a tira) e o disparo sozinho passam por aqui. `false` = nada feito.
   */
  const aplicarDisparo = (sceneKey: string, disparo: DisparoDoGatilho, autor: AutorDaAcao): boolean => {
    const cena = cenaDe(sceneKey)
    const { personagens, sistema } = mesaDoRpg()
    const personagem = personagens.find((candidato) => candidato.id === disparo.personagemId)
    const achada = personagem === undefined || sistema === null ? null : tecnicaPorId(personagem, sistema, disparo.cartaoId)
    if (cena === undefined || personagem === undefined || sistema === null || achada === null) return false
    const { turnos } = cena
    const { personagemId, tokenId } = disparo
    const quem = quemNaFicha(autor)
    const nomeDoToken = nomeDoTokenNa(turnos, personagens)
    const nome = nomeNaBatalha(personagem, achada.cartao, 'a passiva')
    const partes: Reversao[] = []
    const textos: string[] = []
    const tokenIds = new Set<string>([tokenId])
    // O custo da passiva, o mesmo do Ativar de antes (a conversão da E2 guarda o custo igual no texto): sem o recurso, não dispara.
    const custo = custoDaPassiva(achada.cartao, personagem, null)
    const recursoDoGasto = custo.tipo === 'valor' && custo.valor > 0 ? recursoDoCusto(sistema, custo.recurso) : null
    if (custo.tipo === 'valor' && recursoDoGasto !== null && numeroDaFicha(personagem.recursos, recursoDoGasto.id) < custo.valor) return false
    if (custo.tipo === 'valor' && recursoDoGasto !== null) {
      const doCusto = mexerNaFicha(mesa, personagemId, (atual, sistemaDaMesa) => ajustesDoCusto(atual, sistemaDaMesa, custo), quem)
      if (doCusto === 'recusada') return false
      partes.push(...reversaoDaFicha(personagemId, doCusto))
      textos.push(`paga ${custo.valor} ${recursoDoGasto.nome}`)
    }
    const combateAntes = turnos.combate?.[personagemId] ?? null
    const base = combateAntes ?? combateVazio()
    const semOLembrete = semLembretes(base, disparo.cartaoId)
    const limite = chaveDoLimite(disparo, turnos.rodada)
    const combate = limite !== null ? comLembrada(semOLembrete, limite) : semOLembrete
    let novos: TurnosDaCena = combate === base ? turnos : { ...turnos, combate: { ...(turnos.combate ?? {}), [personagemId]: combate } }
    if (combate !== base) partes.push({ tipo: 'combate', personagemId, antes: combateAntes, depois: combate })
    const naFicha = (mudar: Parameters<typeof mexerNaFicha>[2]): boolean => {
      const feito = mexerNaFicha(mesa, personagemId, mudar, quem)
      if (feito === null || feito === 'recusada' || feito.length === 0) return false
      partes.push(...reversaoDaFicha(personagemId, feito))
      return true
    }
    const linhaId = novoIdDeLinha()
    /** L5e: as técnicas sem alvo que saem pelo golpe fora da vez depois que a linha do gatilho grava. */
    const lancarDepois: Parameters<TecnicaForaDaVezNoNucleo>[1][] = []
    /**
     * L5c (a forma ligada pelo gatilho e a invocação chamada sozinha, R0 achado 7): a técnica X que é forma do dono liga
     * agora; a de Invocação chama a 1ª opção dela. O texto do que fez, ou `null` = X não é nenhuma das duas (a ação fica
     * guardada, como a L5a). Pagar = o gatilho sem o "de graça".
     */
    const tecnicaNaHora = (nomeDaTecnica: string, pagar: boolean): string | null => {
      const agora = mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId) ?? personagem
      const forma = formaPeloNome(agora, sistema, nomeDaTecnica)
      if (forma !== null) {
        const nomeDaForma = nomeNaBatalha(agora, forma, 'a forma')
        if (agora.cartoesAtivos.includes(forma.id)) return `${nomeDaForma} já está ligada`
        const ligada = ligarFormaPeloGatilho(mesa, novos, personagemId, forma, { quem, pagar, casasEntre: casasNaCena(sceneKey) })
        if (ligada === null) return `${nomeDaForma} não ligou (sem o recurso)`
        novos = ligada.turnos
        partes.push(...ligada.partes)
        return [`liga ${nomeDaForma}`, ...ligada.notas].join(' · ')
      }
      const chamada = chamarInvocacaoPeloGatilho(mesa, novos, { personagem: agora, tokenId }, { tecnica: nomeDaTecnica, pagar, autor, linhaId })
      if (chamada === null) return null
      novos = chamada.turnos
      partes.push(...chamada.partes)
      return chamada.texto
    }
    // L5 (GAT): o "Age fora da vez" do gatilho: o dono ganha a ação guardada (o contra-ataque de hoje, L3), que o Desfazer
    // da linha tira (a parte "golpe" com o id da ação). O golpe fora da vez não gera outro; o teto das guardadas vale.
    const foraDaVezDoGatilho = (efeito: { so?: SoForaDaVez; deGraca?: true }): string => {
      // M3b-2 (pendência 28, D6): ligar a forma na hora não é agir; o golpe fora da vez que deixou a vida abaixo de N% não
      // segura o Despertar (antes, a "uma por batalha" se gastava aqui e a forma não ligava mais).
      const formaNaHora = typeof efeito.so === 'object' && formaPeloNome(mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId) ?? personagem, sistema, efeito.so.tecnica) !== null
      if (disparo.doForaDaVez === true && !formaNaHora) return 'ninguém age fora da vez: o golpe fora da vez não gera outro'
      // L5c: "só a técnica X" de forma ou de Invocação sai na hora, sem o menu (a forma liga; a invocação vira a pendência).
      const naHora = typeof efeito.so === 'object' ? tecnicaNaHora(efeito.so.tecnica, efeito.deGraca !== true) : null
      if (naHora !== null) return naHora
      const contras = novos.contras ?? []
      if (contras.length >= CONTRAS_MAX) return 'ninguém age fora da vez: ações guardadas demais'
      const golpeId = `gatilho_${novoIdDeLinha()}`
      // L7 (PER): o ataque de oportunidade guarda quem andou (`oportunidade`): o menu o sugere e o golpe o alcança da casa de onde ele saiu.
      const perto = GATILHOS_DE_PERTO.includes(disparo.gatilho.quando) && disparo.alvoTokenId !== undefined ? { oportunidade: disparo.alvoTokenId } : {}
      const contra = contraGanhoAgora(novos, { golpeId, tokenId, personagemId, atacanteTokenId: tokenId, ...perto, origem: nome, ...(efeito.so === undefined ? {} : { so: efeito.so }), ...(efeito.deGraca === true ? { deGraca: efeito.deGraca } : {}) })
      novos = { ...novos, contras: [...contras, contra] }
      partes.push({ tipo: 'golpe', golpeId })
      // L5e (L5a (b)): a técnica comum sem alvo sai na hora, depois desta linha gravar (pela ação guardada que ela dá).
      const semAlvo = typeof efeito.so === 'object' ? tecnicaSemAlvoPeloNome(mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId) ?? personagem, sistema, efeito.so.tecnica) : null
      if (semAlvo !== null) lancarDepois.push({ contraDe: golpeId, cartaoId: semAlvo.id, tokenId })
      return `age fora da vez: ${textoDoPermitido(contra)}`
    }
    // D1 das técnicas de 07/12/2026: o selo do gatilho entra pela mesma entrada do selo da técnica (`entradaDoSelo`): o
    // "um alvo por vez" tira a condição do alvo anterior de quem pôs, e o "se ganhar de novo" e o "impede" valem igual.
    const trocadosNaLinha: string[] = []
    const porSelo = (em: string, pedido: Parameters<typeof criarSelo>[1]): string | null => {
      const criadas = catalogoDaMesa(mesa)
      const doPedido = { ...pedido, cartaoId: disparo.cartaoId }
      const selo: SeloDaBatalha = { ...criarSeloComACondicao(em, doPedido, { id: novoIdDeSelo(), rodada: novos.rodada, ...ondeNaVez(novos), origem: nome }, criadas, personagemId), donoId: personagemId }
      const gravada = selosDaEntrada(entradaDoSelo(novos.selos, selo, { comPilhas: comPilhasDaMesa(criadas, condicaoDoPedido(doPedido, criadas)) }))
      if (gravada === null) return null
      partes.push(gravada.parte)
      novos = { ...novos, selos: gravada.selos }
      tokenIds.add(em)
      const trocados = gravada.trocados ?? []
      for (const trocado of trocados) tokenIds.add(trocado.tokenId)
      if (trocados.length > 0) trocadosNaLinha.push(textoDosTrocados(trocados, nomeDoToken))
      return textoDoSeloComMods(selo, sistema)
    }
    for (const efeito of disparo.gatilho.efeitos) {
      if (efeito.tipo === 'selo') {
        const em = efeito.em === 'dono' ? tokenId : disparo.alvoTokenId
        const naLuta = em !== undefined && novos.cartas.some((carta) => carta.tokenId === em)
        const posto = naLuta ? porSelo(em, efeito.selo) : null
        textos.push(posto === null ? `${efeito.selo.nome}: sem alvo ou sem lugar para o selo` : em === tokenId ? posto : `${posto} em ${nomeDoToken(em ?? tokenId)}`)
      } else if (efeito.tipo === 'recupera' && efeito.turnos > 1) {
        const posto = porSelo(tokenId, { nome: nome.slice(0, NOME_DO_SELO_MAX), turnos: efeito.turnos, natureza: 'buff', regenera: { recurso: efeito.recurso, quanto: efeito.valor } })
        textos.push(posto === null ? `${nome}: sem lugar para o selo` : `+${efeito.valor} ${efeito.recurso === 'hp' ? 'HP' : 'SP'} por vez, ${efeito.turnos} vezes`)
      } else if (efeito.tipo === 'recupera') {
        const quanto = efeito.recurso === 'hp' ? curaComOsSelos(efeito.valor, novos.selos, tokenId) : efeito.valor
        const deu = naFicha((atual, sistemaDaMesa) => {
          const ajuste = ajusteDoRecurso(atual, sistemaDaMesa, efeito.recurso, quanto)
          return ajuste === null ? [] : [ajuste]
        })
        textos.push(deu ? `+${quanto} ${efeito.recurso === 'hp' ? 'HP' : 'SP'}` : `${efeito.recurso === 'hp' ? 'HP' : 'SP'} já cheio`)
      } else if (efeito.tipo === 'escudo') {
        const escudo = recursoDoEscudo(sistema)
        const deu = escudo !== null && naFicha((atual) => [{ parte: 'recurso', chave: escudo.id, valor: numeroDaFicha(atual.recursos, escudo.id) + efeito.valor }])
        textos.push(deu ? `+${efeito.valor} de Escudo` : 'Escudo: o sistema não tem')
      } else if (efeito.tipo === 'aviso') {
        textos.push(efeito.texto)
      } else if (efeito.tipo === 'foraDaVez') {
        textos.push(foraDaVezDoGatilho(efeito))
      }
      // O "Anula o dano" não passa por aqui: vale dentro do golpe, antes do dano (`anulacaoNoGolpe`).
    }
    textos.push(...trocadosNaLinha)
    const ficaCom = disparo.gatilho.quando === 'aoCair' ? disparo.gatilho.ficaCom : undefined
    if (ficaCom !== undefined) {
      const voltou = naFicha((_, sistemaDaMesa) => {
        const vida = recursoDeVida(sistemaDaMesa)
        return vida === null ? [] : [{ parte: 'recurso', chave: vida.id, valor: ficaCom }]
      })
      if (voltou) textos.push(`fica com ${ficaCom} de vida`)
    }
    if (partes.length === 0 && textos.length === 0) return false
    const texto = `${nomeDoToken(tokenId)}: ${nome} (${quandoDoGatilho(disparo.gatilho)})${textos.length === 0 ? '' : ` · ${textos.join(' · ')}`}`
    // A ficha passou pela aventura no meio: grava sobre a cena de agora. `personagemIds` = o dono: a linha da passiva de NPC não sai ao jogador.
    const atual = cenaDe(sceneKey) ?? cena
    // O id da linha é o que a pendência da invocação chamada guarda (o Cancelar do mestre desfaz esta linha).
    gravarCena(sceneKey, comMudanca(atual, novos, { id: linhaId, tipo: 'habilidade', texto, autor, tokenIds: [...tokenIds], personagemIds: [personagemId], reversao: { tipo: 'composta', partes } }))
    revelarAoUsar(personagemId, disparo.cartaoId)
    // Decisão do Claude (L5e): a técnica sai na linha dela, logo abaixo (o Desfazer dela devolve a ação guardada; o desta a tira).
    for (const pedido of lancarDepois) tecnicaForaDaVez(sceneKey, pedido)
    return true
  }

  /** F2 (fatia B): o pedido que saiu e pode ter tirado HP (o Aplicar do Sangramento ou do Queimando, o "a cada turno", o Ajustar) passa pelo aviso de quem caiu. */
  const comAvisoDeQuemCaiu = (sceneKey: string, autor: AutorDaAcao, feito: boolean): boolean => {
    if (feito) avisarQuemCaiu(sceneKey, autor)
    return feito
  }

  /**
   * Fatia C7 (revisão): o cartão oculto que revela ao usar sai revelado depois
   * do uso (golpe, forma, passiva, reação, evolução, contador, marca,
   * invocação). O Desfazer da linha não o esconde de novo. Cartão sem a marca:
   * a ficha fica a mesma e nada grava.
   */
  const revelarAoUsar = (personagemId: string, cartaoId: string): void => {
    mesa.ajustarPersonagem(personagemId, (atual) => revelacaoAoUsar(atual, cartaoId) ?? atual)
  }

  /** Fatia C7 (revisão): o pedido do JOGADOR por um cartão oculto (que ele nem vê) é forjado: recusado em toda rota. */
  const ocultoParaQuemPede = (autor: AutorDaAcao, personagem: Personagem | null | undefined, cartaoId: string): boolean =>
    autor.tipo === 'jogador' && motivoDoOcultoParaJogador(personagem ?? null, cartaoId) !== null

  /**
   * Tipos de habilidade F3: depois de dano ou custo de vida (golpe, reação,
   * Dar dano), os lembretes das passivas de vida baixa. Um ponto só, chamado
   * depois de `danoNoAlvo` e de `darDano`: a ficha já mudou pela mesa, e o
   * gatilho lê a vida de AGORA.
   */
  const lembrarDepoisDoDano = (turnos: TurnosDaCena): TurnosComLembretes => comLembretesDoMomento('dano', turnos, mesaDoRpg())

  /**
   * REQUISITOS, fase B3: o rastro do que a linha fez, chamado nos mesmos pontos do
   * `lembrarDepoisDoDano` (antes dele). O dano vem dos efeitos "dano" da linha (o custo de HP da
   * técnica não é dano: não tem efeito); a queda, da parte "ficha" de quem apanhou que levou o HP de
   * mais de 0 a 0; o acerto e o erro, dos alvos de ataque que os `golpes` resolveram agora. Os
   * acumuladores sobem e descem com isso (`acumuladorNaBatalha.ts`). Devolve os turnos novos e as
   * partes da linha: uma "combate" por personagem que mudou e uma "caiu" por queda.
   */
  const rastrear = (turnos: TurnosDaCena, efeitos: readonly EfeitoNovo[], partes: readonly Reversao[], golpes: readonly GolpeNaLinha[] = []): { turnos: TurnosDaCena; partes: Reversao[]; notas: string[] } => {
    const { personagens, sistema } = mesaDoRpg()
    const vida = sistema === null ? null : recursoDeVida(sistema)
    const doToken = personagemDoTokenNa(turnos)
    const mudados = new Map<string, CombateDoPersonagem>()
    const definicoes = new Map<string, { lista: readonly AcumuladorDaFicha[]; donos: ReadonlyMap<string, Referencia> }>()
    // Kit magnético (E2): as notas do registro das regras com "só em" ou teto ("Carga Magnética não sobe: já subiu 1 nesta rodada").
    const notas: string[] = []
    const combateDe = (personagemId: string): CombateDoPersonagem => mudados.get(personagemId) ?? turnos.combate?.[personagemId] ?? combateVazio()
    const anotar = (personagemId: string, mudar: (combate: CombateDoPersonagem) => CombateDoPersonagem): void => {
      const antes = combateDe(personagemId)
      const depois = mudar(antes)
      if (depois !== antes) mudados.set(personagemId, depois)
    }
    const noAcumulador = (personagemId: string, evento: EventoDoAcumulador): void => {
      let dele = definicoes.get(personagemId)
      if (dele === undefined) {
        const personagem = personagens.find((candidato) => candidato.id === personagemId)
        const comDono = personagem === undefined ? [] : acumuladoresComODono(personagem)
        dele = { lista: comDono.map((item) => item.acumulador), donos: new Map(comDono.map((item) => [item.acumulador.id, item.dono])) }
        definicoes.set(personagemId, dele)
      }
      const { lista, donos } = dele
      if (lista.length === 0) return
      anotar(personagemId, (combate) => {
        const feito = eventoNosAcumuladores(combate, lista, evento, turnos.rodada, donos)
        notas.push(...feito.notas)
        return feito.combate
      })
    }
    // Kit magnético (E2): os fatos do golpe com as etiquetas do alvo dele (a ficha e os itens equipados), para o "só em".
    // G2 (PLANO.md §10): e as da ficha de quem bate, para o "ao receber dano de quem é Metálico".
    const fichaDe = (personagemId: string | null): Personagem | null => (personagemId === null ? null : (personagens.find((candidato) => candidato.id === personagemId) ?? null))
    const fatosNoAlvo = (golpe: GolpeDaBatalha, alvoPersonagemId: string | null): FatosDoGolpe | undefined => {
      if (golpe.fatos === undefined) return undefined
      return { ...golpe.fatos, etiquetasDoAlvo: etiquetasDaFicha(fichaDe(alvoPersonagemId)), etiquetasDeQuemUsa: etiquetasDaFicha(fichaDe(golpe.atacantePersonagemId)) }
    }
    // REQUISITOS C: o SP que a linha tirou (o custo, o gasto do requisito) sobe o acumulador "a cada N SP gastos".
    const sp = sistema === null ? null : recursoDoCusto(sistema, 'sp')
    if (sp !== null) {
      for (const parte of partes.flatMap(partesSoltas)) {
        if (parte.tipo !== 'ficha') continue
        const gasto = parte.partes.reduce((soma, mudou) => (mudou.parte === 'recurso' && mudou.chave === sp.id && mudou.de > mudou.para ? soma + (mudou.de - mudou.para) : soma), 0)
        if (gasto > 0) noAcumulador(parte.personagemId, { quando: 'gastaSp', sp: gasto })
      }
    }
    // O dano: o de verdade (o que esquivou ou contra-atacou não apanhou).
    const apanharam = new Map<string, string>()
    for (const efeito of efeitos) {
      if (efeito.tipo !== 'dano' || !(efeito.valor > 0) || efeito.saida === 'esquiva' || efeito.saida === 'contra') continue
      const personagemId = doToken(efeito.tokenId)
      if (personagemId === undefined || personagemId === null) continue
      const valor = efeito.valor
      anotar(personagemId, (combate) => comDanoNoRastro(combate, valor))
      noAcumulador(personagemId, { quando: 'apanha' })
      if (!apanharam.has(personagemId)) apanharam.set(personagemId, efeito.tokenId)
    }
    const cairam = new Set<string>()
    if (vida !== null) {
      for (const parte of partes.flatMap(partesSoltas)) {
        if (parte.tipo !== 'ficha' || !apanharam.has(parte.personagemId)) continue
        if (parte.partes.some((mudou) => mudou.parte === 'recurso' && mudou.chave === vida.id && mudou.de > 0 && mudou.para <= 0)) cairam.add(parte.personagemId)
      }
    }
    // O golpe: o último ataque, o "acertou na vez", e os acumuladores de quem acerta, esquiva ou derruba.
    const vezDeAgora = chaveDaVezDe(turnos)
    for (const { antes, depois } of golpes) {
      const agora = alvosResolvidosAgora(antes, depois)
      const quem = depois.atacantePersonagemId
      if (agora.length === 0 || quem === null) continue
      anotar(quem, (combate) => comGolpeNoRastro(combate, depois, vezDeAgora))
      for (const alvo of agora) {
        const golpe = fatosNoAlvo(depois, alvo.personagemId)
        const comGolpe = golpe === undefined ? {} : { golpe }
        if (acertouOAlvo(alvo) === true) {
          noAcumulador(quem, { quando: 'acerta', ...comGolpe })
          // Kit magnético (E2): o "apanha" com "só em" sobe aqui, com o golpe que bateu (o laço do dano, sem golpe, só sobe as regras sem filtro).
          if (alvo.personagemId !== null && apanharam.has(alvo.personagemId) && golpe !== undefined) noAcumulador(alvo.personagemId, { quando: 'apanha', golpe, soComFiltro: true })
        } else if (esquivouDeVerdade(alvo) && alvo.personagemId !== null) noAcumulador(alvo.personagemId, { quando: 'esquiva', ...comGolpe })
        if (alvo.personagemId !== null && cairam.has(alvo.personagemId)) noAcumulador(quem, { quando: 'derruba', ...comGolpe })
      }
      // Fase ED4: o "+N se acertar" da técnica, uma vez por golpe: no primeiro alvo que ele acerta (o de antes já resolvido não conta de novo).
      const tecnicaId = depois.tecnicaId
      const jaAcertara = antes !== null && alvosResolvidosAgora(null, antes).some((alvo) => acertouOAlvo(alvo) === true)
      const primeiroAcertado = agora.find((alvo) => acertouOAlvo(alvo) === true)
      const doPrimeiro = primeiroAcertado === undefined ? undefined : fatosNoAlvo(depois, primeiroAcertado.personagemId)
      if (tecnicaId !== undefined && !jaAcertara && primeiroAcertado !== undefined) noAcumulador(quem, { quando: 'acertaComTecnica', tecnica: { id: tecnicaId, nome: depois.nome }, ...(doPrimeiro === undefined ? {} : { golpe: doPrimeiro }) })
    }
    // Rework das habilidades (D6, E5): o que dispara os gatilhos das passivas montadas fica na fila até a linha gravar
    // (`avisarQuemCaiu`): quem acertou ("Ao acertar", com o alvo), quem apanhou ("Ao receber dano", com quem bateu, e
    // "Vida abaixo de N%") e quem caiu ("Ao cair").
    // L5 (GAT): quem bateu derrubou ("Ao derrubar", com o caído) e quem desviou ("Ao esquivar", com quem bateu); cada evento leva a
    // ficha de quem o viveu (a distância do "de quem") e se o golpe já era fora da vez (o "Age fora da vez" não gera outro).
    if (sistema !== null) {
      const quemBateu = new Map<string, { tokenId: string; golpe: FatosDoGolpe | undefined; foraDaVez: boolean }>()
      for (const { antes, depois } of golpes) {
        const quem = depois.atacantePersonagemId
        const fora = depois.contraDe === undefined ? {} : FORA_DA_VEZ
        for (const alvo of alvosResolvidosAgora(antes, depois)) {
          // Kit magnético (E2): o gatilho leva os fatos do golpe (o "só em" do "Ao acertar" e do "Ao receber dano").
          const golpe = fatosNoAlvo(depois, alvo.personagemId)
          const comGolpe = golpe === undefined ? {} : { golpe }
          if (esquivouDeVerdade(alvo) && alvo.personagemId !== null) filaDosGatilhos.push({ momento: 'aoEsquivar', personagemId: alvo.personagemId, tokenId: alvo.tokenId, alvoTokenId: depois.atacanteTokenId, ...comGolpe, ...fora })
          if (acertouOAlvo(alvo) !== true) continue
          if (alvo.personagemId !== null && !quemBateu.has(alvo.personagemId)) quemBateu.set(alvo.personagemId, { tokenId: depois.atacanteTokenId, golpe, foraDaVez: depois.contraDe !== undefined })
          if (quem === null) continue
          filaDosGatilhos.push({ momento: 'aoAcertar', personagemId: quem, tokenId: depois.atacanteTokenId, alvoTokenId: alvo.tokenId, ...comGolpe, ...fora })
          if (alvo.personagemId !== null && cairam.has(alvo.personagemId)) filaDosGatilhos.push({ momento: 'aoDerrubar', personagemId: quem, tokenId: depois.atacanteTokenId, alvoTokenId: alvo.tokenId, ...comGolpe, ...fora })
        }
      }
      for (const [personagemId, tokenId] of apanharam) {
        const atacante = quemBateu.get(personagemId)
        const fora = atacante?.foraDaVez === true ? FORA_DA_VEZ : {}
        filaDosGatilhos.push(atacante === undefined ? { momento: 'aoReceber', personagemId, tokenId } : { momento: 'aoReceber', personagemId, tokenId, alvoTokenId: atacante.tokenId, ...(atacante.golpe === undefined ? {} : { golpe: atacante.golpe }), ...fora })
        filaDosGatilhos.push({ momento: cairam.has(personagemId) ? 'aoCair' : 'vidaAbaixo', personagemId, tokenId, ...fora })
      }
    }
    let novos = turnos
    const novas: Reversao[] = []
    for (const [personagemId, depois] of mudados) {
      novas.push({ tipo: 'combate', personagemId, antes: turnos.combate?.[personagemId] ?? null, depois })
      novos = { ...novos, combate: { ...(novos.combate ?? {}), [personagemId]: depois } }
    }
    for (const personagemId of cairam) {
      const tokenId = apanharam.get(personagemId)
      const comEla = tokenId === undefined ? null : comQueda(novos, tokenId)
      if (comEla === null || tokenId === undefined) continue
      novos = comEla
      novas.push({ tipo: 'caiu', tokenId })
    }
    // D7: a técnica "Ligar e manter" que a linha ligou (nova em `mantidas`) põe o selo `ligada` no dono.
    if (sistema !== null) {
      for (const parte of partes.flatMap(partesSoltas)) {
        if (parte.tipo !== 'combate') continue
        const personagem = personagens.find((candidato) => candidato.id === parte.personagemId)
        const jaEram = new Set(parte.antes?.mantidas ?? [])
        for (const cartaoId of parte.depois.mantidas ?? []) {
          const ligada = personagem === undefined || jaEram.has(cartaoId) ? null : comOSeloDaLigada(novos, personagem, sistema, cartaoId, catalogoDaMesa(mesa))
          if (ligada === null) continue
          novos = ligada.turnos
          novas.push(ligada.parte)
        }
      }
    }
    return { turnos: novos, partes: novas, notas }
  }

  /**
   * REQUISITOS, fase B3: a ação de `personagemId` no rastro (a técnica, o Atacar ou o item; a
   * técnica da reação só entra nas usadas) e o acumulador que sobe ao usar a técnica. `naVez` = a
   * chave da vez dele quando a carta da vez é a dele; senão `null`. Nada mudou = sem parte.
   */
  const anotarAcao = (turnos: TurnosDaCena, personagemId: string, acao: UltimaAcaoDoRastro | { tipo: 'reacao'; cartaoId: string; nome: string }, naVez: string | null): { turnos: TurnosDaCena; partes: Reversao[] } => {
    const antes = turnos.combate?.[personagemId]
    const base = antes ?? combateVazio()
    let depois = acao.tipo === 'reacao' ? comReacaoNoRastro(base, acao.cartaoId, turnos.rodada) : comAcaoNoRastro(base, acao, turnos.rodada, naVez)
    if (acao.tipo === 'cartao' || acao.tipo === 'reacao') {
      const personagem = mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
      const definicoes = personagem === undefined ? [] : acumuladoresDoPersonagem(personagem)
      if (definicoes.length > 0) depois = comOEventoNosAcumuladores(depois, definicoes, { quando: 'usaTecnica', tecnica: { id: acao.cartaoId, nome: acao.nome } }, turnos.rodada)
    }
    if (depois === base) return { turnos, partes: [] }
    return { turnos: { ...turnos, combate: { ...(turnos.combate ?? {}), [personagemId]: depois } }, partes: [{ tipo: 'combate', personagemId, antes: antes ?? null, depois }] }
  }

  /**
   * Reverte a linha e a deixa riscada, sem conferir quem pede (o `desfazer`
   * confere). A reação com técnica desfeita refaz o texto da linha do golpe
   * (o alvo volta a "esperando reação").
   */
  const desfazerLinha = (sceneKey: string, linhaId: string, autor: AutorDaAcao): boolean => {
    const cena = cenaDe(sceneKey)
    const linha = cena?.registro.find((candidata) => candidata.id === linhaId)
    if (cena === undefined || linha === undefined || linha.desfeita !== undefined) return false
    const feito = desfazerReversao(mesa, sceneKey, cena, linha.reversao, autor)
    if (!feito.ok) return false
    const por = `${nomeDoAutor(autor)}${feito.emParte ? ' (em parte)' : ''}`
    // A cena de agora: o Desfazer da ficha passa pela aventura, e a store pode ter mudado no meio.
    const atual = cenaDe(sceneKey) ?? cena
    // F3: o desfazer do MESTRE faz o Judge erguer a carta em todas as telas; o do jogador, não.
    const efeitos = autor.tipo === 'mestre' ? comEfeitos(atual.efeitos, [{ tipo: 'judge', gesto: 'carta' }]) : atual.efeitos
    // Bug 3: a linha de uma vez que já passou: o gasto dela sai também da linha "Vez" que encerrou aquela vez.
    let registro = semOGastoNaFotoDaVez(marcarDesfeita(atual.registro, linhaId, por, Date.now()), linha)
    // Bug 3: a recarga que esta linha pôs sai também das linhas "Vez" que a desceram (a que chegou a 0 voltaria no Desfazer delas).
    registro = semARecargaNasVezes(registro, linha)
    // O contra-ataque que esta linha deu e alguém já gastou: o Desfazer de quem gastou não o devolve mais.
    for (const { golpeId, tokenId } of contrasDaReversao(linha.reversao)) registro = semOContraGasto(registro, golpeId, tokenId)
    const nomeDoToken = nomeDoTokenNa(feito.cena.turnos, mesaDoRpg().personagens)
    for (const parte of reacoesComTecnicaDe(linha.reversao)) {
      // L8c (b): e a linha de cada salto que a reação tinha parado ("não saiu") volta a esperar, como a do golpe.
      for (const id of [parte.golpe.id, ...(parte.saltosParados ?? []).map((parado) => parado.id)]) {
        const voltou = feito.cena.turnos.golpes?.find((golpe) => golpe.id === id)
        if (voltou !== undefined) registro = linhaAtualizada(registro, voltou.linhaId, textoDoGolpe(voltou, nomeDoToken), [])
      }
    }
    // Transformações, rodada 2 (motor-4): a forma que esta linha ligou desligou; os invocados "enquanto a forma" que os
    // ataques seguintes chamaram saem agora (e o "Colocar" deles), sem esperar a próxima vez do dono.
    const semOsDaForma = semOsDaFormaDesligada(mesa, sceneKey, feito.cena.turnos)
    // Invocação: o invocado que saiu ou voltou leva a carta do bando junto (some sem ninguém, volta com o mesmo id).
    const turnos = comBandosEmDia(semOsDaForma, nomeDoBandoNa(semOsDaForma, mesaDoRpg().personagens))
    gravarCena(sceneKey, { ...atual, turnos, regras: feito.cena.regras, registro, efeitos, turnosRev: atual.turnosRev + 1 })
    return true
  }
  return { mesa, deps, set, get, mesaDoRpg, cenaDe, gravarCena, casasNaCena, ligarOEstouroDasPilhas, ligarATecnicaForaDaVez, ligarAsFormasQueAcabam, recalcularAuras, comAZonaDoGolpe, zonasNoComecoDaVez, mudarTurnos, avisarQuemCaiu, recusarAcao, comAvisoDeQuemCaiu, revelarAoUsar, ocultoParaQuemPede, lembrarDepoisDoDano, rastrear, anotarAcao, desfazerLinha, dispararGatilhos, aplicarDisparo, pertoDoAndar }
}

/** O que `criarNucleo` devolve. */
export type NucleoDaBatalha = ReturnType<typeof criarNucleo>
