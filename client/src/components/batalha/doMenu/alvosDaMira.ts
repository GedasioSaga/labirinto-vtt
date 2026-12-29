/**
 * OS ALVOS DA MIRA: cada ficha como a mira a lista (`alvoDaMira`, `alvosDoRecorte`), a vida, a cura e a Resiste em cada
 * alvo, quem a ajuda prefere, quem vem marcado ao abrir, quem a área pega (pela grade, em volta do centro) e o alcance
 * do golpe na mira. Saiu de `dadosDoMenu.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como
 * sempre.
 */

import { etiquetasDaFicha } from '../../../lib/batalha/etiquetas'
import { passivasQueAnulamAgora } from '../../../lib/batalha/anulacaoNoGolpe'
import { ALVOS_MAX } from '../../../lib/batalha/combate'
import { motivoDoNaoAlvoNosSelos, seloComBloqueio } from '../../../lib/batalha/condicoes'
import { lerCura } from '../../../lib/batalha/formula'
import { alvoTemOPedido, type AreaAMao, formulaDaCura, ladoVale } from '../../../lib/batalha/mecanicasAMao'
import { notaDaResistenciaNaMira } from '../../../lib/batalha/resiste'
import { resistenciasDaFicha } from '../../../lib/batalha/resisteNaFicha'
import { comOBonusDasPassivas } from '../../../lib/batalha/passivaEnquanto'
import { reducoesDoDano } from '../../../lib/batalha/reducaoDoDano'
import { bonusDaBatalha } from '../../../lib/batalha/selos'
import { DIRECOES, distanciaEntreFichas, pegadaDaCasa, type Direcao, type LadoDaMira, type PegadaNaGrade } from '../../../lib/batalha/area'
import { alcanceDaTabela } from '../../../lib/batalha/alcanceDoCartao'
import { casasDaExplosao, casasDoAlcance } from '../../../lib/batalha/alcance/casas'
import type { FormaDoAlcance } from '../../../lib/batalha/alcance/forma'
import { casasDaFormaDeQuemUsa, fichasNaForma, foraDasCasas, MAPA_SEM_PAREDES, todosForaDasCasas, type CandidatoNaForma, type ForaDasCasas, type GolpeNoAlcance } from '../../../lib/batalha/alcance/quemEntra'
import { motivoDoAlvoDePe } from '../../../lib/batalha/golpe'
import { selosParaOBonus, type CartaParaJogador } from '../../../lib/batalha/vistaDoJogador'
import { numeroDaFicha, type Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { recursoDeVida, recursoDoEscudo, vidaDoPersonagem } from '../../../lib/vidaDaFicha'
import type { CuraNaMira, GolpeNaTela } from './tipos'
import type { AberturaDaMira, AlvoNaMira, CuraNoAlvoDaMira, DadosDoAlvo, EscolhaNoAlcance, GradeDaMira, MiraDoRecorte, VidaNaMira } from './tiposDaMira'
import { danoDaFichaNaMira, marcaNaMira, selosDoDano } from './cortesNaMira'
import { combateDoJogador } from './daVez'

export function curaNoAlvoDaMira(cura: CuraNaMira, alvo: Pick<AlvoNaMira, 'lado' | 'vida'>, carga: number): CuraNoAlvoDaMira {
  const lado = cura.limpeza.ladoDaCura
  if (!ladoVale(lado, alvo.lado !== 'outro')) return { tipo: 'foraDoLado', texto: `sem cura: só nos ${lado === 'inimigos' ? 'inimigos' : 'aliados'}` }
  const vidaDoAlvo = alvo.vida === undefined ? null : { atual: alvo.vida.atual, maximo: alvo.vida.maximo }
  const lida = lerCura(formulaDaCura(cura.limpeza, carga), { personagem: cura.personagem, sistema: cura.sistema, arma: null, vidaDoAlvo, bonusDaBatalha: cura.bonus, acumuladores: cura.acumuladores })
  return lida.tipo === 'valor' ? { tipo: 'cura', valor: lida.valor } : null
}

/** "Ficou da 9b-EMQ" (d): o dano que o host zera neste alvo (o outro lado do "Pega em"), em frase; `null` = pega. */
export function danoForaDoLado(golpe: Pick<GolpeNaTela, 'ladoDoDano'>, alvo: Pick<AlvoNaMira, 'lado'>): string | null {
  if (golpe.ladoDoDano === undefined || ladoVale(golpe.ladoDoDano, alvo.lado !== 'outro')) return null
  return `sem dano: só nos ${golpe.ladoDoDano}`
}

/**
 * U1: a vida que a mira mostra, lida como a regra da cura a lê
 * (`motivoDaCuraSemFerido`: o recurso de vida do sistema), para o "ferido" da
 * tela ser o mesmo da regra. `undefined` = sem ficha, sem sistema ou sem vida.
 */
export function vidaNaMira(personagem: Personagem | null | undefined, sistema: SistemaDeRpg | null): VidaNaMira | undefined {
  const recurso = recursoDeVida(sistema)
  if (personagem === null || personagem === undefined || recurso === null) return undefined
  const vida = vidaDoPersonagem(personagem, recurso)
  if (vida === null) return undefined
  const doEscudo = sistema === null ? null : recursoDoEscudo(sistema)
  const escudo = doEscudo === null ? 0 : Math.round(numeroDaFicha(personagem.recursos, doEscudo.id))
  return escudo > 0 ? { atual: vida.atual, maximo: vida.maximo, escudo } : { atual: vida.atual, maximo: vida.maximo }
}

/**
 * U1: UM alvo da mira, igual em toda entrada. Quem monta diz o lado na luta e
 * o que sabe; daqui saem o caído e o ferido, sempre do mesmo jeito.
 */
export function alvoDaMira(dados: DadosDoAlvo): AlvoNaMira {
  const { vida } = dados
  const caiu = dados.caiu === true || (vida !== undefined && vida.atual <= 0 && dados.segura !== true)
  const alvo: AlvoNaMira = { tokenId: dados.tokenId, nome: dados.nome, lado: dados.lado, caiu, motivo: dados.motivo ?? null, imagem: dados.imagem ?? null, cor: dados.cor ?? null }
  if (vida !== undefined) {
    alvo.vida = vida
    alvo.ferido = vida.atual < vida.maximo
  }
  const selosDoNaoAlvo = (dados.selos ?? []).filter((selo) => seloComBloqueio(selo, 'naoAlvo'))
  if (selosDoNaoAlvo.length > 0) alvo.selosDoNaoAlvo = selosDoNaoAlvo
  const doDano = selosDoDano(dados.selos)
  if (doDano.length > 0) alvo.selosDoDano = doDano
  if (dados.daFicha !== undefined) alvo.daFicha = dados.daFicha
  if (dados.formaAVista !== undefined) alvo.formaAVista = dados.formaAVista
  const marca = marcaNaMira(dados.selos, dados.quemBate)
  if (marca !== undefined) alvo.marca = marca
  if (dados.guarda !== undefined) alvo.guarda = dados.guarda
  // Kit magnético (lacuna 4): o que a mira sabe do alvo para o "só em quem tem o selo ou a etiqueta".
  if (dados.selos !== undefined) alvo.nomesDosSelos = dados.selos.map((selo) => selo.nome)
  if (dados.etiquetas !== undefined) alvo.etiquetas = dados.etiquetas
  if (dados.provocado !== undefined) alvo.provocado = dados.provocado
  if (dados.resistencias !== undefined && Object.keys(dados.resistencias).length > 0) alvo.resistencias = dados.resistencias
  return alvo
}

/**
 * L4 (ACU 2, nº 9b): a nota da Resiste do alvo na mira ("Âncora Magnética: vantagem"), quando o golpe testa uma categoria
 * em que ela vale agora (a imune vence a de vantagem, como no host). `null` = nada a dizer.
 */
export function resistenciaNoAlvoDaMira(golpe: Pick<GolpeNaTela, 'categoriasDoTeste'>, alvo: Pick<AlvoNaMira, 'resistencias'>): string | null {
  const resistencias = alvo.resistencias
  if (golpe.categoriasDoTeste === undefined || resistencias === undefined) return null
  const valem = golpe.categoriasDoTeste.flatMap((categoria) => {
    const resistencia = resistencias[categoria]
    return resistencia === undefined ? [] : [resistencia]
  })
  const vence = valem.find((resistencia) => resistencia.como === 'imune') ?? valem[0]
  return vence === undefined ? null : notaDaResistenciaNaMira(vence)
}

/** As duas cartas são da mesma equipe (o recorte só leva o nome e a cor; duas equipes com os dois iguais contam como uma). */
function mesmaEquipeNaCarta(a: CartaParaJogador['equipe'], b: CartaParaJogador['equipe']): boolean {
  return a !== undefined && b !== undefined && a.nome === b.nome && a.cor === b.cor
}

/** O lado pela conta do host (`ladoNaLuta`); `null` = o estado não traz o lado de nenhuma das duas (o host de antes). */
function ladoQueOHostMandou(carta: Pick<CartaParaJogador, 'ladoNaLuta'>, quemAge: Pick<CartaParaJogador, 'ladoNaLuta'>): 'aliado' | 'outro' | null {
  if (carta.ladoNaLuta === undefined && quemAge.ladoNaLuta === undefined) return null
  return carta.ladoNaLuta === quemAge.ladoNaLuta ? 'aliado' : 'outro'
}

/**
 * U1: o lado de uma carta do RECORTE em relação a quem age, pela regra da
 * luta (`ladoNaBatalha`, a que o host confere), com o que o recorte traz:
 *  - a ficha que age é 'eu', só ela (a outra ficha do mesmo jogador é aliada);
 *  - o lado que o host mandou (`ladoNaLuta`, 10/11/2026) vence o resto: é a
 *    conta que ele confere, e é por ela que o NPC emprestado acha os aliados
 *    DELE. Só uma das duas com lado = a outra não tem lado na luta: o outro
 *    lado. Nenhuma das duas (o host de antes) = as regras abaixo;
 *  - as duas com equipe: a mesma equipe é aliada, outra é o outro lado. É por
 *    aqui que o NPC da equipe dos jogadores (o Tree) vira aliado na tela do
 *    jogador, e que a Arena (tudo "meu" no recorte) separa o Lado A do B;
 *  - sem as duas equipes, ficha de jogador: vale o recorte (os colegas);
 *  - sem as duas equipes, NPC que age (o emprestado, sem equipe): do lado dele
 *    ficam os outros sem equipe que não são do jogador (os outros NPCs).
 */
export function ladoDaCartaNaMira(carta: Pick<CartaParaJogador, 'tokenId' | 'lado' | 'equipe' | 'ladoNaLuta'>, quemAge: Pick<CartaParaJogador, 'tokenId' | 'equipe' | 'ladoNaLuta'>, npcQueAge: boolean): AlvoNaMira['lado'] {
  if (carta.tokenId === quemAge.tokenId) return 'eu'
  const doHost = ladoQueOHostMandou(carta, quemAge)
  if (doHost !== null) return doHost
  if (carta.equipe !== undefined && quemAge.equipe !== undefined) return mesmaEquipeNaCarta(carta.equipe, quemAge.equipe) ? 'aliado' : 'outro'
  if (!npcQueAge) return carta.lado === 'outro' ? 'outro' : 'aliado'
  return carta.lado === 'outro' && carta.equipe === undefined && quemAge.equipe === undefined ? 'aliado' : 'outro'
}

/** L4 (ACU 2, nº 9b): a Resiste que vale agora na ficha do recorte, pelo combate dela em `combates`; sem o combate, nada. */
function resistenciasNoRecorte(ficha: Personagem, carta: Pick<CartaParaJogador, 'selos'>, mira: Pick<MiraDoRecorte, 'combates' | 'sistema'>): Pick<DadosDoAlvo, 'resistencias'> {
  const combate = combateDoJogador(mira.combates?.find((meu) => meu.personagemId === ficha.id), null)
  if (combate === undefined) return {}
  return { resistencias: resistenciasDaFicha(ficha, combate, mira.sistema, carta.selos?.map((selo) => selo.nome)) }
}

/**
 * B33: o que o alvo faz no dano, pelo recorte. Com a ficha na mão (a dela, e na Arena todas), a conta do golpe; o limite que a
 * passiva já gastou não vem no recorte. Sem a ficha, só a forma que a carta mostra: a raça, a Determinação e as passivas do NPC
 * ficam fora sem aviso, porque avisar já contaria o segredo.
 */
function danoNoRecorte(ficha: Personagem | undefined, carta: Pick<CartaParaJogador, 'tokenId' | 'selos' | 'forma'>, { combates, sistema }: Pick<MiraDoRecorte, 'combates' | 'sistema'>): Pick<DadosDoAlvo, 'daFicha' | 'formaAVista'> {
  if (ficha === undefined) return carta.forma === undefined ? {} : { formaAVista: carta.forma }
  if (sistema === null) return {}
  const combate = combateDoJogador(combates?.find((meu) => meu.personagemId === ficha.id), null)
  const nomes = carta.selos?.map((selo) => selo.nome)
  const bonus = () => comOBonusDasPassivas(bonusDaBatalha(selosParaOBonus([carta]), carta.tokenId), ficha, sistema, combate, nomes)
  const daFicha = danoDaFichaNaMira(ficha, sistema, reducoesDoDano(ficha, sistema, combate, nomes), passivasQueAnulamAgora(ficha, sistema, { rodada: null, combate, bonus }))
  return daFicha === undefined ? {} : { daFicha }
}

/**
 * U1: os alvos da mira a partir do RECORTE (o jogador por LAN, a Arena, o
 * site), na ordem das cartas. A mesma montagem do mestre no mapa
 * (`alvoDaMira`): o lado na luta, a vida quando quem olha a tem, o ferido e o
 * caído. A carta do bando vira os invocados dela. O NPC que luta do lado de
 * quem olha chega com a vida na carta (`carta.vida`), e daí o ferido e o caído.
 */
export function alvosDoRecorte(mira: MiraDoRecorte): AlvoNaMira[] {
  const { cartas, quemAge, personagens, sistema, nomeDe, imagemDe } = mira
  const vidaPublica = (tokenId: string): VidaNaMira | undefined => mira.vidaPublica?.(tokenId) ?? undefined
  const fichaDe =(personagemId: string | undefined) => (personagemId === undefined ? undefined : personagens.find((candidato) => candidato.id === personagemId))
  const npcQueAge = fichaDe(quemAge?.personagemId)?.tipo === 'npc'
  const ladoDe = (carta: CartaParaJogador): AlvoNaMira['lado'] => (quemAge === null ? carta.lado : ladoDaCartaNaMira(carta, quemAge, npcQueAge))
  // L6 (PRO): o Provocar forte de quem age (o selo do recorte diz quem ele pode mirar).
  const soMira = quemAge?.selos?.find((selo) => selo.soMira !== undefined)
  const provocadoEm = (tokenId: string): Pick<DadosDoAlvo, 'provocado'> =>
    soMira?.soMira === undefined || tokenId === soMira.soMira.tokenId || tokenId === quemAge?.tokenId ? {} : { provocado: `${soMira.nome}: só mira ${soMira.soMira.nome}` }
  const vistos = new Set<string>()
  const alvos: AlvoNaMira[] = []
  for (const carta of cartas) {
    const { bando } = carta
    // Invocação F3: a carta do bando não é ficha do mapa; os invocados dela são os alvos, do lado e com a cor do dono.
    if (bando !== undefined) {
      const dono = bando.donoTokenId === undefined ? undefined : cartas.find((candidata) => candidata.tokenId === bando.donoTokenId && candidata.bando === undefined)
      // Dono fora da vista: a carta do bando traz o lado dele na luta; sem ele (o host de antes), o lado do recorte.
      const doDono = dono !== undefined ? ladoDe(dono) : ((quemAge === null ? null : ladoQueOHostMandou(carta, quemAge)) ?? carta.lado)
      for (const membro of bando.membros) {
        if (vistos.has(membro.tokenId)) continue
        vistos.add(membro.tokenId)
        alvos.push(alvoDaMira({ tokenId: membro.tokenId, nome: membro.nome.trim() || nomeDe(membro.tokenId), lado: doDono === 'outro' ? 'outro' : 'aliado', imagem: imagemDe(membro.tokenId), cor: dono?.equipe?.cor ?? null, vida: membro.vida ?? vidaPublica(membro.tokenId), ...provocadoEm(membro.tokenId) }))
      }
      continue
    }
    if (vistos.has(carta.tokenId)) continue
    vistos.add(carta.tokenId)
    const ficha = fichaDe(carta.personagemId)
    alvos.push(
      alvoDaMira({
        tokenId: carta.tokenId,
        nome: carta.nome.trim() || nomeDe(carta.tokenId),
        lado: ladoDe(carta),
        caiu: carta.caiu === true,
        ...(carta.dePe === true ? { segura: true } : {}),
        // A carta "outro" do recorte não diz se tem personagem: o host confere.
        motivo: carta.lado !== 'outro' && carta.personagemId === undefined ? MOTIVO_SEM_PERSONAGEM : null,
        // A imagem da carta na faixa: a forma, a foto do token e o retrato (só de ficha que quem olha já tem).
        imagem: imagemDe(carta.tokenId) ?? ficha?.retrato ?? null,
        cor: carta.equipe?.cor ?? null,
        // A ficha inteira (a dele, a do aliado); sem ela, a vida que o host pôs na carta (o NPC que luta do lado dele); sem as duas, a pública (o site).
        vida: vidaNaMira(ficha, sistema) ?? carta.vida ?? vidaPublica(carta.tokenId),
        // Rework das condições (D10): os selos da carta (o nome), para o "Não pode ser alvo" do Invisível. A carta de quem
        // age sem selos é "nenhum", nunca "não sei": a exceção "tenha Haki" (B27) olha as condições de quem bate.
        ...(carta.selos === undefined && carta.tokenId !== quemAge?.tokenId ? {} : { selos: carta.selos ?? [] }),
        // Kit magnético (lacuna 4): as etiquetas só da ficha que quem olha tem (a dele, a do aliado); a do inimigo, o host confere.
        ...(ficha === undefined || ficha === null ? {} : { etiquetas: etiquetasDaFicha(ficha) }),
        // L4 (ACU 2, nº 9b): a Resiste do alvo só com a ficha e o combate dele na mão (na Arena, todos; na LAN, a dele).
        ...(ficha === undefined || ficha === null ? {} : resistenciasNoRecorte(ficha, carta, mira)),
        ...danoNoRecorte(ficha, carta, mira),
        ...provocadoEm(carta.tokenId),
      }),
    )
  }
  return alvos
}

/**
 * Pedido de 09/11/2026 (a Bolha do NPC "não curou nada"): quem a mira da cura
 * marca ao abrir. Antes ela abria só em quem usa, mesmo com a vida cheia, e o
 * Executar gastava o custo sem curar ninguém. Agora: os feridos do lado de
 * quem usa (ele junto), o mais ferido primeiro, até o teto de alvos da técnica.
 * `null` = ninguém ferido, ou a lista não traz a vida: vale a regra de sempre.
 * Quem caiu não entra sozinho (o mestre marca à mão, se a mesa deixar).
 */
export function feridosParaACura(alvos: readonly AlvoNaMira[], teto: number): string[] | null {
  const falta = vidaQueFalta
  const feridos = alvos.filter((alvo) => alvo.lado !== 'outro' && !alvo.motivo && !alvo.caiu && falta(alvo) > 0).sort((a, b) => falta(b) - falta(a))
  return feridos.length === 0 ? null : feridos.slice(0, Math.max(1, teto)).map((alvo) => alvo.tokenId)
}

/** Quanto falta para a vida encher; sem a vida na lista, 0. */
function vidaQueFalta(alvo: AlvoNaMira): number {
  return alvo.vida === undefined ? 0 : Math.max(0, alvo.vida.maximo - alvo.vida.atual)
}

/**
 * Conserto de 09/11/2026 (achado 5): ninguém do lado de quem usa está ferido,
 * e a lista sabe disso (traz a vida). A mira da cura abre sem alvo marcado e
 * diz a frase, em vez de marcar quem usa com a vida cheia. Lista sem a vida (a
 * tela do jogador) = `false`: vale a regra de sempre.
 */
export function semFeridoDoLado(alvos: readonly AlvoNaMira[]): boolean {
  const doLado = alvos.filter((alvo) => alvo.lado !== 'outro' && !alvo.motivo && !alvo.caiu && alvo.vida !== undefined)
  return doLado.length > 0 && doLado.every((alvo) => vidaQueFalta(alvo) === 0)
}

/**
 * A técnica é de ajuda: cura, ou ninguém reage a ela (Buff; a peça "em si" e
 * "nos aliados"). O golpe certo nos inimigos (a peça "não erra", o teste
 * rolado ao usar) também não tem reação, mas é golpe: antes a mira dele abria
 * sem alvo, com os aliados na frente e os inimigos atrás do "mostrar todos".
 */
export function golpeDeAjuda(golpe: Pick<GolpeNaTela, 'cura' | 'reacao' | 'contraInimigos' | 'golpeCerto'>): boolean {
  return golpe.cura === true || (golpe.reacao === 'nunca' && golpe.contraInimigos !== true && golpe.golpeCerto !== true)
}

/**
 * Conserto de 09/11/2026 (a Bolha do Tree): os alvos na ordem da AJUDA. A
 * ordem de sempre (`alvosNaOrdemDaMira`) é a do golpe: inimigos primeiro. Na
 * cura e no Buff, primeiro quem é do lado de quem usa: os feridos (o mais
 * ferido antes), depois o resto do lado, e por último o outro lado. Dentro de
 * cada grupo a ordem que veio se mantém.
 */
export function alvosNaOrdemDaAjuda<T extends AlvoNaMira>(alvos: readonly T[]): T[] {
  const grupo = (alvo: T): number => (alvo.lado === 'outro' ? 2 : vidaQueFalta(alvo) > 0 && !alvo.caiu ? 0 : 1)
  return alvos
    .map((alvo, indice) => ({ alvo, indice }))
    .sort((a, b) => grupo(a.alvo) - grupo(b.alvo) || (grupo(a.alvo) === 0 ? vidaQueFalta(b.alvo) - vidaQueFalta(a.alvo) : 0) || a.indice - b.indice)
    .map(({ alvo }) => alvo)
}

/**
 * U1 (decisão 3 do plano de unificação): o alvo SERVE à técnica, e por isso
 * fica à vista quando a mira abre; o resto vai para trás do "mostrar todos".
 *  - golpe: os inimigos de pé;
 *  - cura: os feridos do lado de quem usa (ele junto). O aliado cuja vida quem
 *    olha não vê (o NPC da equipe, na tela do jogador) fica à vista: pode
 *    estar ferido, e só o host sabe;
 *  - outra ajuda (Buff): o lado de quem usa, de pé.
 */
/**
 * Fase 6 (H14): o caído que o reviver serve: o do lado de quem usa (o contrário de toda outra ajuda). L6c do laboratório
 * (o Erguer): o reviver com o alvo nos inimigos (`contraInimigos`) serve ao INIMIGO caído.
 */
export function caidoQueOReviverServe(golpe: Pick<GolpeNaTela, 'contraInimigos'>, alvo: Pick<AlvoNaMira, 'caiu' | 'lado'>): boolean {
  return alvo.caiu && (golpe.contraInimigos === true ? alvo.lado === 'outro' : alvo.lado !== 'outro')
}

export function alvoServeAoAbrir(golpe: Pick<GolpeNaTela, 'cura' | 'reacao' | 'contraInimigos' | 'golpeCerto' | 'reviver'>, alvo: AlvoNaMira): boolean {
  if (golpe.reviver === true) return !alvo.motivo && caidoQueOReviverServe(golpe, alvo)
  if (alvo.motivo || alvo.caiu) return false
  if (!golpeDeAjuda(golpe)) return alvo.lado === 'outro'
  if (alvo.lado === 'outro') return false
  return golpe.cura !== true || alvo.vida === undefined || vidaQueFalta(alvo) > 0
}

/**
 * U1 (decisão 3): QUEM A MIRA MARCA AO ABRIR, a regra única para toda entrada.
 * Nunca abre marcada num alvo que a regra vai recusar:
 *  - cura: os feridos do lado de quem usa, o mais ferido primeiro, até o teto
 *    da técnica; ninguém ferido = SEM alvo marcado (a mira diz por quê);
 *  - ajuda em quem usa (Buff): a ficha que age;
 *  - técnica sem alvo: ninguém;
 *  - área: quem está nela (a montada, mesmo ninguém);
 *  - golpe: a sugestão do app, ou o primeiro inimigo de pé da lista (o mais
 *    perto); sem inimigo de pé, SEM alvo marcado (nunca um aliado, nunca quem age).
 */
export function marcadosAoAbrirAMira(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[], abertura: AberturaDaMira = {}): string[] {
  const valido = (tokenId: string): boolean => alvos.some((alvo) => alvo.tokenId === tokenId && !alvo.motivo)
  if (golpe.cura === true) return feridosParaACura(alvos, golpe.tetoDeAlvos ?? 1) ?? []
  // Fase 6 (H14): o reviver abre no primeiro caído do lado de quem usa; ninguém caído = ninguém marcado (a mira diz por quê).
  if (golpe.reviver === true) {
    const caido = alvos.find((alvo) => alvoServeAoAbrir(golpe, alvo))
    return caido === undefined ? [] : [caido.tokenId]
  }
  // Fase 6: a área longe só marca depois que quem usa escolhe o centro.
  if (golpe.area?.centro !== undefined) return []
  if (golpe.alvoEmSi === true) {
    const quemUsa = alvos.find((alvo) => alvo.lado === 'eu' && !alvo.motivo)
    return quemUsa === undefined ? [] : [quemUsa.tokenId]
  }
  if (golpe.semAlvo === true) return []
  if (golpe.area !== undefined) {
    const pelaGrade = golpe.areaPelaGrade === true && miraComGrade(alvos)
    // A ajuda que pega quem usa (a Bênção "com ele"): as casas dele acendem no chão, e ele vem marcado como os aliados.
    const comQuemUsa = golpeDeAjuda(golpe)
    const daArea = abertura.daArea ?? (pelaGrade ? alvosNaAreaPelaGrade(golpe.area, alvos, abertura.direcao ?? direcaoDaAreaAoAbrir(golpe.area, alvos), undefined, comQuemUsa) : alvosNaAreaDaMira(golpe.area, alvos, comQuemUsa))
    if (pelaGrade || daArea.length > 0) return daArea.filter(valido).slice(0, ALVOS_MAX)
  }
  const { sugerido } = abertura
  if (sugerido === null) return []
  if (sugerido !== undefined && valido(sugerido)) return [sugerido]
  const primeiro = alvos.find((alvo) => alvoServeAoAbrir(golpe, alvo))
  return primeiro === undefined || golpeDeAjuda(golpe) ? [] : [primeiro.tokenId]
}

/** A ficha sem personagem não é alvo (a store recusa): fica na lista, apagada. */
export const MOTIVO_SEM_PERSONAGEM = 'sem ficha ligada'

/**
 * Fase C do alcance (ALCANCE.md §5): a área de quem usa como a forma do alcance (o raio é o "em
 * volta"); a área longe aqui é medida em volta de quem usa, como antes de escolher o centro.
 */
function formaDaAreaDeQuemUsa(area: AreaAMao): FormaDoAlcance | null {
  return alcanceDaTabela({ area: { forma: area.forma, quem: area.quem } })
}

/** Quem age na grade (a ficha inteira e o mapa da conta, com as paredes que a tela tem); `null` = sem posição. */
function quemAgeNaGrade(alvos: readonly AlvoNaMira[]): GradeDaMira | null {
  return alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade ?? null
}

/** Os alvos que podem entrar numa área (com posição, de pé e com ficha), como candidatos da conta das casas. */
function candidatosDaArea(alvos: readonly AlvoNaMira[]): CandidatoNaForma[] {
  return alvos.flatMap((alvo) => (alvo.motivo || alvo.caiu || alvo.naGrade === undefined ? [] : [{ tokenId: alvo.tokenId, ficha: alvo.naGrade.ficha, inimigo: alvo.lado === 'outro' }]))
}

/**
 * F2 (fatia F, Giro de Pá): quem a área da técnica pega. A frente de quem usa não é conhecida
 * aqui: vale qualquer lado. Fase C do alcance: pelas casas acesas (`lib/batalha/alcance`), com a
 * parede cortando; quem usa só entra com `acendeQuemUsa` (a ajuda que o pega, as casas dele acesas
 * no chão); alvo sem posição fica de fora (quem usa marca à mão).
 */
export function alvosNaAreaDaMira(area: AreaAMao, alvos: readonly AlvoNaMira[], acendeQuemUsa = false): string[] {
  const grade = quemAgeNaGrade(alvos)
  const forma = formaDaAreaDeQuemUsa(area)
  if (grade === null || forma === null) return []
  const casas = casasDaFormaDeQuemUsa(forma, grade.deQuemAge, null, grade.mapa ?? MAPA_SEM_PAREDES, acendeQuemUsa)
  const eu = new Set(alvos.filter((alvo) => alvo.lado === 'eu').map((alvo) => alvo.tokenId))
  return fichasNaForma(casas, candidatosDaArea(alvos), area.quem).filter((tokenId) => acendeQuemUsa || !eu.has(tokenId))
}

/**
 * Construtor C3: quem a área da técnica montada pega, pela grade, com a área virada para
 * `direcao`: a ficha inteira de quem age e a de cada alvo (o token grande entra com qualquer casa
 * dele). Fase C do alcance: pelas casas acesas, com a parede cortando. Quem age só entra com
 * `acendeQuemUsa` (a ajuda que o pega: a Bênção "com ele", as casas dele acesas no chão); alvo sem
 * posição fica de fora (quem usa marca à mão).
 */
export function alvosNaAreaPelaGrade(area: AreaAMao, alvos: readonly AlvoNaMira[], direcao: LadoDaMira, comCondicoes?: FormaDoAlcance, acendeQuemUsa = false): string[] {
  const grade = quemAgeNaGrade(alvos)
  // Fase E do alcance: a mira passa a forma com as condições de quem usa (o host conta com elas).
  const forma = comCondicoes ?? formaDaAreaDeQuemUsa(area)
  if (grade === null || forma === null) return []
  return fichasNaForma(casasDoAlcance({ forma, quemUsa: grade.deQuemAge, direcao, acendeQuemUsa, ...(grade.mapa ?? MAPA_SEM_PAREDES) }), candidatosDaArea(alvos), area.quem)
}

/**
 * Fase 6: quem a área longe pega, em volta de `centro` (a casa escolhida, ou a ficha no centro,
 * que entra): a ficha inteira de cada alvo a até as casas do raio. Quem age entra só na "todos" (a
 * granada aos pés dele pega ele também). Fase C do alcance: quem está atrás de parede, vista do
 * centro, não entra.
 */
export function alvosEmVoltaDoCentro(area: AreaAMao, alvos: readonly AlvoNaMira[], centro: PegadaNaGrade): string[] {
  const raio = area.forma.tipo === 'raio' ? area.forma.casas : 0
  const mapa = quemAgeNaGrade(alvos)?.mapa ?? MAPA_SEM_PAREDES
  const casas = casasDaExplosao({ forma: { tipo: 'ponto', ate: 1, raio }, centro, ...mapa })
  const eu = new Set(alvos.filter((alvo) => alvo.lado === 'eu').map((alvo) => alvo.tokenId))
  return fichasNaForma(casas, candidatosDaArea(alvos), area.quem).filter((tokenId) => area.quem === 'todos' || !eu.has(tokenId))
}

/** Fase 6: a distância do alvo a quem age, da borda da ficha (`null` = sem posição na grade). */
export function distanciaNaMira(alvo: AlvoNaMira): number | null {
  return alvo.naGrade === undefined ? null : distanciaEntreFichas(alvo.naGrade.deQuemAge, alvo.naGrade.ficha)
}

/**
 * Fase 6: por que a mira não deixa marcar `alvo` nesta técnica: o reviver em quem está de pé (a
 * mesma frase do host). `null` = pode. Fase C do alcance: o alvo longe é marcável (as casas só
 * mostram); ao mandar, a mira pede a confirmação (`foraDoAlcanceNaMira`). Rework das condições
 * (D10): o "Não pode ser alvo" (o Invisível) no golpe de alvo escolhido; a área, a ajuda (cura,
 * buff) e quem age em si mesmo pegam, como no host. LC item 1: a área e a ajuda que a condição desliga
 * (`alvoMas`) também não; a área não acende quem tem o motivo (`candidatosDaArea`).
 */
export function motivoDoAlvoNaTecnica(golpe: Pick<GolpeNaTela, 'reviver' | 'area' | 'cura' | 'reacao' | 'contraInimigos' | 'golpeCerto' | 'soContra'>, alvo: AlvoNaMira): string | null {
  if (golpe.reviver === true && !alvo.caiu) return motivoDoAlvoDePe(alvo.nome)
  // Kit magnético (lacuna 4): sem o selo nem a etiqueta pedidos, a mesma regra do host (`alvoTemOPedido`). Sem saber os selos
  // do alvo, ou a etiqueta pedida de quem a mira não vê a ficha: o host confere.
  const pedido = golpe.soContra
  if (pedido !== undefined && alvo.lado !== 'eu' && alvo.nomesDosSelos !== undefined && (pedido.etiqueta === undefined || alvo.etiquetas !== undefined) && !alvoTemOPedido(pedido, alvo.nomesDosSelos, alvo.etiquetas ?? [])) return pedido.motivo
  if (alvo.lado === 'eu') return null
  const proibido = motivoDoNaoAlvoNosSelos(alvo.selosDoNaoAlvo, { area: golpe.area !== undefined, ajuda: golpeDeAjuda(golpe) })
  if (proibido !== null) return proibido
  // L6 (PRO): provocado, quem age só marca quem provocou no golpe de alvo escolhido; a área e a ajuda seguem livres (o host).
  return alvo.provocado !== undefined && golpe.area === undefined && !golpeDeAjuda(golpe) ? alvo.provocado : null
}

/**
 * Fase C do alcance: o golpe sai das casas acesas de quem usa (a mesma conta do host,
 * `foraDasCasas`, com as paredes que a tela tem)? `false` também sem grade ou sem alcance
 * definido. As condições de quem usa ficam para o host (a recusa abre a mesma confirmação).
 */
export function foraDoAlcanceNaMira(golpe: Pick<GolpeNaTela, 'formaDoAlcance'>, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance): boolean {
  return quemSaiDoAlcanceNaMira(golpe, alvos, escolha) !== null
}

/**
 * Fase E do alcance: o que sai das casas acesas (`foraDasCasas`): `'centro'`, o tokenId do
 * primeiro marcado fora, ou `null` (tudo dentro, sem grade ou sem alcance definido). A mira passa
 * a forma já com as condições de quem usa, para a confirmação dizer quem ficou de fora.
 */
export function quemSaiDoAlcanceNaMira(golpe: Pick<GolpeNaTela, 'formaDoAlcance'>, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance): string | 'centro' | null {
  const noAlcance = golpeNoAlcanceDaMira(golpe, alvos, escolha)
  return noAlcance === null ? null : foraDasCasas(noAlcance)
}

/** B27: a mesma conta, com TODOS os marcados que ficam fora (a linha de cada um diz). `null` = sem grade ou sem alcance definido. */
export function quemFicaForaNaMira(golpe: Pick<GolpeNaTela, 'formaDoAlcance'>, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance): ForaDasCasas | null {
  const noAlcance = golpeNoAlcanceDaMira(golpe, alvos, escolha)
  return noAlcance === null ? null : todosForaDasCasas(noAlcance)
}

/** O golpe da mira como a conferência das casas o lê (a forma, a grade e quem está marcado). */
function golpeNoAlcanceDaMira(golpe: Pick<GolpeNaTela, 'formaDoAlcance'>, alvos: readonly AlvoNaMira[], escolha: EscolhaNoAlcance): GolpeNoAlcance | null {
  const grade = quemAgeNaGrade(alvos)
  const forma = golpe.formaDoAlcance
  const quemUsa = alvos.find((alvo) => alvo.lado === 'eu')
  if (grade === null || forma === undefined) return null
  const fichaDe = (tokenId: string): PegadaNaGrade | null => alvos.find((alvo) => alvo.tokenId === tokenId)?.naGrade?.ficha ?? null
  const centro = escolha.ponto !== null ? pegadaDaCasa(escolha.ponto) : escolha.centroId !== null ? fichaDe(escolha.centroId) : null
  const marcados = escolha.marcados.flatMap((tokenId) => {
    const ficha = fichaDe(tokenId)
    return ficha === null ? [] : [{ tokenId, ficha }]
  })
  return { forma, quemUsa: grade.deQuemAge, quemUsaTokenId: quemUsa?.tokenId ?? '', direcao: escolha.direcao, mapa: grade.mapa ?? MAPA_SEM_PAREDES, centro, alvos: marcados }
}

/** Fase C do alcance: a forma só entra no golpe quando há uma (sem alcance definido, nada a conferir). */
export function comAlcance(forma: FormaDoAlcance | null): { formaDoAlcance?: FormaDoAlcance } {
  return forma === null ? {} : { formaDoAlcance: forma }
}

/** Fase C do alcance: o número de casas até o alvo (ou até o centro da área longe); `null` = a forma que sai de quem usa. */
export function ateDoAlvoOuDoCentro(forma: FormaDoAlcance): number | null {
  return forma.tipo === 'alvo' || forma.tipo === 'ponto' || forma.tipo === 'ficha' ? forma.ate : null
}

/** Construtor C3: a área aponta para um lado (linha, quadrado à frente); o raio e o "em volta" não. */
export function areaComFrente(area: AreaAMao): boolean {
  // Fase C do alcance: a cruz pega os quatro lados (não vira); o leque aponta, como a linha.
  return area.forma.tipo !== 'raio' && area.forma.tipo !== 'cruz'
}

/** Construtor C3: alguma ficha da mira tem posição na grade (sem mapa, a Arena: a área não marca nada sozinha). */
export function miraComGrade(alvos: readonly AlvoNaMira[]): boolean {
  return alvos.some((alvo) => alvo.naGrade !== undefined)
}

/**
 * Construtor C3: para onde a área aponta ao abrir a mira: a frente de quem
 * age (a rotação do token) ou, sem ela, o lado que pega mais fichas (no
 * empate, a ordem cima, direita, baixo, esquerda).
 */
export function direcaoDaAreaAoAbrir(area: AreaAMao, alvos: readonly AlvoNaMira[]): Direcao {
  const frente = alvos.find((alvo) => alvo.naGrade !== undefined)?.naGrade?.frente ?? null
  if (frente !== null) return frente
  let melhor: Direcao = 'norte'
  let pegos = -1
  for (const direcao of DIRECOES) {
    const quantos = alvosNaAreaPelaGrade(area, alvos, direcao).length
    if (quantos > pegos) {
      melhor = direcao
      pegos = quantos
    }
  }
  return melhor
}
