/**
 * O acerto no alvo, do golpe da batalha One Piece (saiu de `batalha/golpe.ts`, Fase 3): o dano final na ficha do alvo,
 * o que sai com o dano, a marca, a guarda, o "toma 0" e os cortes do dano. Funções puras sobre a mesa: não leem a store.
 */
import { comOsSegredos, DANO_MAX, type AlvoDoGolpe, type GolpeDaBatalha, type SeloDaBatalha, type TesteNaTela } from '../../../lib/batalha/combate'
import { efeitosDosTestes } from '../../../lib/batalha/efeitoDoTeste'
import { acertoNaMarca, moldeDaMarca, passivaDaMarca, type AcertoNaMarca, type ContextoDoAcerto } from '../../../lib/batalha/marca'
import { soltosPeloDano } from '../../../lib/batalha/agarrao'
import { curaComOsSelos, curaDoDano, curaFixaDoDanoDosSelos } from '../../../lib/batalha/condicoes'
import { nomesDasReducoes, notaDosAcrescimos, porcentoDasReducoes, reducoesDoDano, type ReducaoDoDano } from '../../../lib/batalha/reducaoDoDano'
import { anulacaoNoGolpe, type AnulacaoNoGolpe } from '../../../lib/batalha/anulacaoNoGolpe'
import { ajusteDoRecurso } from '../../../lib/batalha/recursosDaBatalha'
import { cartoesLigados, chavesDoDono, formaQueMarca, idDaChave, marcaDoCartao } from '../../../lib/batalha/mecanicasAMao'
import { guardaNoAlvo, parteDaGuarda } from '../../../lib/batalha/guarda'
import type { MesaDaBatalha } from '../../../lib/batalha/mesa'
import { ajustesDaCura, ajustesDoDano } from '../../../lib/batalha/reacao'
import type { Reversao } from '../../../lib/batalha/registro'
import { tokensCaidos, type AutorDaAcao, type TurnosDaCena } from '../../../lib/batalha/turnos'
import { listaComE } from '../../../lib/batalha/mecanica/doResumo/numerosNaFrase'
import { nomeNaBatalha, ocultoNaBatalha } from '../../../lib/habilidadeOculta'
import { formasAntesDoDano } from '../../../lib/batalha/passivas'
import { efeitosDasFormasLigadas, formaPeloNome } from '../../../lib/batalha/transformacao'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { nomesDosSelos } from '../../../lib/batalha/requisitos/montar'
import type { Personagem } from '../../../lib/personagem'
import { cortesDosSelos, danoPelosCortes } from '../../../regras/batalha/cortesDoDano'
import { ligarFormaPeloGatilho } from '../formaPeloGatilho'
import { saidasNoToken } from '../saidasNoToken'
import { type EfeitoNovo, quemNaFicha, personagemDoTokenNa } from '../cena'
import { mexerNaFicha, type Recusada, reversaoDaFicha } from '../naMesa'

/** O "+40" da cura na tela: só a vida que entrou de verdade. Nada entrou = nenhum efeito. */
export function efeitosDaCura(tokenId: string, entrou: number): EfeitoNovo[] {
  const valor = Math.min(DANO_MAX, Math.round(entrou))
  return valor > 0 ? [{ tipo: 'cura', tokenId, valor }] : []
}

/** As saídas que têm palavra sobre a ficha ("ESQUIVOU"): o número delas aparece mesmo num golpe que não dá dano. */
const SAIDAS_COM_PALAVRA: ReadonlySet<string> = new Set(['critico', 'esquiva', 'contra', 'metade'])

/**
 * O dano final do alvo na ficha dele, com o efeito "dano". Golpe perfurante (Q4) não gasta o Escudo; com `perfuracao`, só
 * aquela porcentagem pula o Escudo. `'recusada'` (bug 11): a mesa não gravou o dano; quem chama para sem linha e sem animação.
 */
export function danoNoAlvo(
  mesa: MesaDaBatalha,
  alvo: AlvoDoGolpe,
  golpe: Pick<GolpeDaBatalha, 'perfurante' | 'perfuracao'> & Partial<Pick<GolpeDaBatalha, 'curaDoDano' | 'atacantePersonagemId' | 'atacanteTokenId'>>,
  autor: AutorDaAcao,
  selos?: readonly SeloDaBatalha[],
): { partes: Reversao[]; efeito: EfeitoNovo | null } | Recusada {
  if (alvo.danoFinal === undefined || alvo.saida === undefined) return { partes: [], efeito: null }
  const valor = alvo.danoFinal
  const partes = alvo.personagemId === null || valor <= 0 ? null : mexerNaFicha(mesa, alvo.personagemId, (atual, sistema) => ajustesDoDano(atual, sistema, valor, golpe.perfurante, golpe.perfuracao), quemNaFicha(autor))
  if (partes === 'recusada') return partes
  const reversao: Reversao[] = alvo.personagemId === null ? [] : [...reversaoDaFicha(alvo.personagemId, partes)]
  // F2 (fatia C, Bênção de uma Raposa): quem bateu recupera a porcentagem do dano que causou, na mesma linha (o Desfazer tira junto).
  // A cura recusada (a ficha de quem bateu não grava) não derruba o golpe: o dano já valeu.
  const quemBateu = golpe.atacantePersonagemId ?? null
  // CURA REDUZIDA (25/11/2026): a vida que volta para quem bateu também vem cortada pelos selos dele.
  // Pedido de 30/11/2026: e o "recupera N por golpe que acerta" em número dos selos de quem bateu, somado à %.
  const recupera = curaDoDano(valor, golpe.curaDoDano ?? 0) + curaFixaDoDanoDosSelos(selos, golpe.atacanteTokenId ?? '')
  const cura = partes === null || quemBateu === null ? 0 : curaComOsSelos(recupera, selos, golpe.atacanteTokenId ?? '')
  const curou = cura === 0 || quemBateu === null ? null : mexerNaFicha(mesa, quemBateu, (atual, sistema) => ajustesDaCura(atual, sistema, cura), quemNaFicha(autor))
  if (curou !== null && curou !== 'recusada' && quemBateu !== null) reversao.push(...reversaoDaFicha(quemBateu, curou))
  // A animação toca sempre (esquiva também: "ESQUIVOU" sobre a ficha), menos na técnica que não dá dano (a cura, a ajuda):
  // o "0" sobre quem foi curado era lido como erro.
  if (alvo.dano === null && valor === 0 && !SAIDAS_COM_PALAVRA.has(alvo.saida)) return { partes: reversao, efeito: null }
  return { partes: reversao, efeito: { tipo: 'dano', tokenId: alvo.tokenId, valor, saida: alvo.saida } }
}

/** Bug G1-05: o que o "toma 0" e os cortes fizeram no dano que volta ("; Intangível: X tomou 0 de dano", "; Vulnerável +25%"). Nada = vazio. */
export function notaDosCortes(alvo: AlvoDoGolpe): string {
  const { reducao } = alvo
  const corte = reducao === undefined || reducao === 0 ? null : `${alvo.reducaoDe ?? 'forma'} ${reducao > 0 ? '−' : '+'}${Math.abs(reducao)}%`
  const partes = [alvo.disputa ?? '', corte ?? ''].filter((parte) => parte !== '')
  return partes.length === 0 ? '' : `; ${partes.join('; ')}`
}

/** O texto a mais no alvo (o pedaço dele na linha do golpe), depois do que ele já tinha. Vazio = o MESMO alvo. */
export function comNotaNoAlvo(alvo: AlvoDoGolpe, texto: string): AlvoDoGolpe {
  return texto === '' ? alvo : { ...alvo, disputa: alvo.disputa === undefined || alvo.disputa === '' ? texto : `${alvo.disputa}; ${texto}` }
}

/** B34: o trecho que já está no alvo ganha a versão pública, se a ficha é de NPC (a de jogador diz os nomes a todos). */
function comTrechoDaFicha(alvo: AlvoDoGolpe, dele: Personagem, trecho: string, publico: string): AlvoDoGolpe {
  if (dele.tipo !== 'npc' || trecho === '' || trecho === publico) return alvo
  return comOsSegredos(alvo, [{ trecho, publico, de: dele.id }])
}

/** A nota no alvo com a versão pública dela ('' = nada). */
function comNotaDaFicha(alvo: AlvoDoGolpe, dele: Personagem, texto: string, publico: string): AlvoDoGolpe {
  return comTrechoDaFicha(comNotaNoAlvo(alvo, texto), dele, texto, publico)
}

/** Os cortes do dano na versão pública: os das condições com o nome (estão na carta), o da forma ligada como "forma" e os outros, "corte". */
function nomesPublicosDosCortes(reducoes: readonly ReducaoDoDano[], dosSelos: readonly ReducaoDoDano[], dele: Personagem, sistema: SistemaDeRpg): string {
  const { formaDaReducao } = efeitosDasFormasLigadas(dele, sistema)
  const forma = formaDaReducao === null ? null : formaPeloNome(dele, sistema, formaDaReducao)
  const aVista = new Set(dosSelos.map((reducao) => reducao.nome))
  const daForma = formaDaReducao !== null && (forma === null || !ocultoNaBatalha(dele, forma)) ? formaDaReducao : null
  return listaComE([...new Set(reducoes.map(({ nome }) => (aVista.has(nome) ? nome : nome === daForma ? 'forma' : 'corte')))])
}

/**
 * E3 (sair ao tomar dano): o golpe deixou dano em `alvo`; os selos dele que saem com o dano dos tipos do golpe (o
 * Confuso com qualquer dano, o Molhado com Fogo) saem ANTES do selo novo do golpe (o Confuso que o golpe põe não sai
 * com o próprio dano), e o texto vai no alvo. Sem dano, ou nada sai: os MESMOS objetos.
 */
export function saidasDoDano(turnos: TurnosDaCena, golpe: Pick<GolpeDaBatalha, 'tipos'>, alvo: AlvoDoGolpe, nomeDoToken: (tokenId: string) => string): { turnos: TurnosDaCena; alvo: AlvoDoGolpe; partes: Reversao[] } {
  const dano = alvo.danoFinal ?? 0
  if (dano <= 0) return { turnos, alvo, partes: [] }
  const saida = saidasNoToken(turnos, alvo.tokenId, { tipo: 'dano', tipos: golpe.tipos ?? [] }, nomeDoToken)
  // Agarrão completo (pedido de 30/11/2026, parte 5): quem segura e tomou o dano forte num golpe só solta (o par sai na gravação).
  const quem = personagemDoTokenNa(saida.turnos)(alvo.tokenId)
  const soltos = quem === null || quem === undefined ? [] : soltosPeloDano(saida.turnos.selos, quem, dano)
  if (soltos.length === 0) return { turnos: saida.turnos, alvo: comNotaNoAlvo(alvo, saida.texto), partes: saida.partes }
  const fora = new Set(soltos.map((selo) => selo.id))
  const texto = `soltou ${soltos.map((selo) => `${nomeDoToken(selo.tokenId)} (${selo.nome} saiu: ${dano} de dano)`).join(', ')}`
  const semOsSoltos: TurnosDaCena = { ...saida.turnos, selos: (saida.turnos.selos ?? []).filter((selo) => !fora.has(selo.id)) }
  const partes = [...saida.partes, ...soltos.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo }))]
  return { turnos: semOsSoltos, alvo: comNotaNoAlvo(comNotaNoAlvo(alvo, saida.texto), texto), partes }
}

export function novoIdDaMarca(): string {
  return `marca_${crypto.randomUUID()}`
}

/**
 * Rework das habilidades (PLANO.md D10): o que as peças de quem atacou dizem da marca deste acerto. A
 * técnica do golpe (`marcaDaTecnica`, o `golpe.marca`) com a peça Marca dá o molde (nome, turnos, quem
 * aproveita, as vezes, se some); a forma ligada com marca marca a cada acerto. Sem ficha, nada.
 */
function marcasDasPecas(atacante: Personagem | undefined, marcaDaTecnica: string | undefined): Pick<ContextoDoAcerto, 'moldeDaTecnica' | 'formaQueMarca'> {
  if (atacante === undefined) return {}
  const daTecnica = marcaDaTecnica === undefined ? undefined : chavesDoDono(atacante).find((chave) => idDaChave(chave) === marcaDaTecnica)
  const pecaDaTecnica = daTecnica === undefined ? null : marcaDoCartao(daTecnica)
  const daForma = formaQueMarca(cartoesLigados(atacante))
  const marcas: Pick<ContextoDoAcerto, 'moldeDaTecnica' | 'formaQueMarca'> = {}
  if (pecaDaTecnica !== null) marcas.moldeDaTecnica = moldeDaMarca(pecaDaTecnica, atacante.id)
  if (daForma !== null) marcas.formaQueMarca = { origem: { id: daForma.cartaoId, nome: daForma.nome }, molde: moldeDaMarca(daForma.marca, atacante.id) }
  return marcas
}

/** O que o acerto pede da store para o "toma 0" (pedido de 27/11/2026): quem grava na ficha, o d20 do host e o nome do alvo no registro. */
export interface ContextoDaAnulacao {
  quem: string
  rolarD20: () => number
  nomeDoToken: (tokenId: string) => string
  /** L3 (GUA): a distância entre duas fichas na cena do golpe; `null` = sem posição (a guarda vale). */
  casasEntre: (deTokenId: string, ateTokenId: string) => number | null
  /** Dados 3D, E3: quem junta os testes do "Anula o dano" (o efeito 'teste' de origem 'anular'); ausente = ninguém mostra. */
  anotarTeste?: (teste: TesteNaTela) => void
}

/**
 * L3 do laboratório (GUA): antes dos cortes do alvo, a parte do dano que a guarda dele manda para quem pôs a condição
 * (`guardaNoAlvo`). A parte passa pelo "toma 0" e pelos cortes de quem pôs (`acertoComOsCortes`) e pelo Escudo dele, sem
 * reação, nas partes desta linha (o Desfazer volta os dois); o alvo fica com o resto. A ficha de quem pôs que a mesa
 * recusa = o dano fica todo no alvo. Sem guarda, ou parte 0: o MESMO acerto e nenhum efeito.
 * L5e (GUA (h)): o dano em quem guarda tira dele os selos que saem com dano (`saidasDoDano`, o Dormindo) e anima o dano
 * nele (o efeito "dano" vai em `efeitos`, que quem chama junta aos da linha).
 */
function acertoComAGuarda(mesa: MesaDaBatalha, acerto: AcertoNaMarca, golpe: GolpeDaBatalha, atacante: Personagem | undefined, contexto: ContextoDaAnulacao): { acerto: AcertoNaMarca; efeitos: EfeitoNovo[] } {
  const semGuarda = { acerto, efeitos: [] }
  const { alvo, turnos } = acerto
  const dano = alvo.danoFinal
  if (dano === undefined || dano <= 0) return semGuarda
  const caidos = tokensCaidos(turnos, mesa.personagens(), mesa.sistema())
  const guarda = guardaNoAlvo(turnos.selos, alvo.tokenId, golpe.atacanteTokenId, { cartas: turnos.cartas, caidos, casasEntre: contexto.casasEntre })
  const parte = guarda === null ? 0 : parteDaGuarda(dano, guarda.porcento)
  if (guarda === null || parte <= 0) return semGuarda
  const noGuardiao: AlvoDoGolpe = { tokenId: guarda.tokenId, personagemId: guarda.personagemId, dano: parte, podeReagir: false, saida: 'semReacao', danoFinal: parte }
  const cortado = acertoComOsCortes(mesa, { alvo: noGuardiao, turnos, partes: [] }, golpe, atacante, contexto)
  const valor = cortado.alvo.danoFinal ?? 0
  const tomou = valor <= 0 ? null : mexerNaFicha(mesa, guarda.personagemId, (atual, sistema) => ajustesDoDano(atual, sistema, valor, golpe.perfurante, golpe.perfuracao), contexto.quem)
  if (tomou === 'recusada') return semGuarda
  const saiu = saidasDoDano(cortado.turnos, golpe, { ...cortado.alvo, danoFinal: valor }, contexto.nomeDoToken)
  const partes: Reversao[] = [...acerto.partes, ...cortado.partes, ...(tomou === null ? [] : reversaoDaFicha(guarda.personagemId, tomou)), ...saiu.partes]
  const texto = `${guarda.nome}: ${valor} foi para ${contexto.nomeDoToken(guarda.tokenId)} (${guarda.porcento}% de ${dano}${notaDosCortes(saiu.alvo)})`
  const efeitos: EfeitoNovo[] = valor <= 0 ? [] : [{ tipo: 'dano', tokenId: guarda.tokenId, valor, saida: 'semReacao' }]
  // Os trechos de quem guarda estão dentro deste texto, na linha do alvo.
  const segredos = [...(alvo.segredos ?? []), ...(saiu.alvo.segredos ?? [])]
  const comOResto: AlvoDoGolpe = { ...alvo, danoFinal: dano - parte, ...(segredos.length === 0 ? {} : { segredos }) }
  return { acerto: { turnos: saiu.turnos, partes, alvo: comNotaNoAlvo(comOResto, texto) }, efeitos }
}

/**
 * Pedido de 27/11/2026 (Intangível): o acerto que não tira nada. O dano final fica 0, o texto "Intangível: X
 * tomou 0 de dano" vai no alvo, o uso do limite fica no combate do dono e o SP sai da ficha dele (o Desfazer
 * da linha devolve os dois). `null` = a mesa recusou cobrar o SP: o dano segue como sempre.
 */
function acertoAnulado(mesa: MesaDaBatalha, acerto: AcertoNaMarca, dele: Personagem, anulacao: Extract<AnulacaoNoGolpe, { anulou: true }>, quem: string): AcertoNaMarca | null {
  const personagemId = dele.id
  const partes: Reversao[] = [...acerto.partes]
  let turnos = acerto.turnos
  if (anulacao.paga > 0) {
    const paga = anulacao.paga
    const pagou = mexerNaFicha(
      mesa,
      personagemId,
      (atual, sistemaDaMesa) => {
        const ajuste = ajusteDoRecurso(atual, sistemaDaMesa, 'sp', -paga)
        return ajuste === null ? [] : [ajuste]
      },
      quem,
    )
    if (pagou === 'recusada') return null
    partes.push(...reversaoDaFicha(personagemId, pagou))
  }
  if (anulacao.combate !== null) {
    partes.push({ tipo: 'combate', personagemId, antes: turnos.combate?.[personagemId] ?? null, depois: anulacao.combate })
    turnos = { ...turnos, combate: { ...(turnos.combate ?? {}), [personagemId]: anulacao.combate } }
  }
  // Pedido de 28/11/2026: o corte em parte deixa o resto do dano (`anulacao.dano`), que segue pelos cortes do dano.
  return { turnos, partes, alvo: comNotaDaFicha({ ...acerto.alvo, danoFinal: anulacao.dano }, dele, anulacao.texto, anulacao.textoPublico ?? anulacao.texto) }
}

/**
 * R1 (lote de 01/11): o alvo resolvido passa pela marca ANTES do dano na
 * ficha (o dobro sai no número do dano e no texto). A passiva de marca é a do
 * personagem de quem atacou; a técnica que marca é a do golpe (`golpe.marca`).
 * Pedido de 27/11/2026: depois da marca e antes das reduções, o "toma 0" (`anulacaoNoGolpe`).
 */
export function acertoComMarca(mesa: MesaDaBatalha, turnos: TurnosDaCena, golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, contexto: ContextoDaAnulacao): AcertoNaMarca & { efeitos: EfeitoNovo[] } {
  const sistema = mesa.sistema()
  const atacante = golpe.atacantePersonagemId === null ? undefined : mesa.personagens().find((personagem) => personagem.id === golpe.atacantePersonagemId)
  const daPassiva = sistema === null || atacante === undefined ? null : passivaDaMarca(atacante, sistema)
  const passiva = daPassiva?.cartao ?? null
  // Pedido de 27/11/2026: a passiva montada com a peça Marca "quando o dono acerta" pergunta em todo acerto (a de texto e a "à distância", só no tiro).
  const pecaDaPassiva = daPassiva?.leitura.peca
  const passivaEmTodoAcerto = pecaDaPassiva !== undefined && pecaDaPassiva.quando !== 'tiro'
  const tecnicaQueMarca = golpe.marca === undefined ? null : { id: golpe.marca, nome: golpe.nome }
  // Rework das habilidades (PLANO.md D10): a peça Marca da técnica (o molde dela) e a forma ligada de quem atacou que marca a cada acerto.
  const acerto = acertoNaMarca(turnos, golpe, alvo, { linhaId: golpe.linhaId, novoId: novoIdDaMarca, passiva, passivaEmTodoAcerto, tecnicaQueMarca, ...marcasDasPecas(atacante, golpe.marca) })
  // Dados 3D, E3: os testes do "Anula o dano" (de quem guarda e do alvo) saem antes do dano deles, num efeito só.
  const testesDoAnula: TesteNaTela[] = []
  const comOsTestes: ContextoDaAnulacao = { ...contexto, anotarTeste: (teste) => { testesDoAnula.push(teste) } }
  // L3 (GUA): depois da marca e antes dos cortes do alvo, a parte da guarda vai para quem pôs (L5e: com a animação do dano nele).
  const guardado = acertoComAGuarda(mesa, acerto, golpe, atacante, comOsTestes)
  const cortado = acertoComOsCortes(mesa, guardado.acerto, golpe, atacante, comOsTestes)
  return { ...cortado, efeitos: [...efeitosDosTestes('anular', testesDoAnula), ...guardado.efeitos] }
}

/**
 * L5c do laboratório (GAT, a Pele de Pedra do Kael): o "Ao ser atingido (antes do dano)" com o "Liga a forma X" liga a forma
 * do alvo aqui, antes do "toma 0" e dos cortes, e o mesmo golpe já lê o "-50% recebido" dela. A forma que a ficha não tem,
 * ou já ligada, não faz nada (é o limite natural: liga uma vez e fica até desligar). As partes vão na linha do golpe (o
 * Desfazer desliga junto) e o "Pele de Pedra: Pedra ligou" vai no pedaço do alvo (o de um NPC, "mudou de forma" para quem não
 * lê a ficha dele). B26: a mesa sem as passivas que disparam sozinhas não liga nenhuma.
 */
function acertoComAFormaDoGatilho(mesa: MesaDaBatalha, acerto: AcertoNaMarca, dele: Personagem, sistema: SistemaDeRpg, { quem, casasEntre }: Pick<ContextoDaAnulacao, 'quem' | 'casasEntre'>): { acerto: AcertoNaMarca; dele: Personagem } {
  if (mesa.semPassivasQueDisparam === true) return { acerto, dele }
  let atual = acerto
  let ficha = dele
  for (const gatilho of formasAntesDoDano(dele, sistema)) {
    const forma = formaPeloNome(ficha, sistema, gatilho.forma)
    if (forma === null) {
      // L5d ("Ficou da L5c" (h)): a ficha sem a forma do gatilho: o golpe passa inteiro e a linha diz por quê.
      atual = { ...atual, alvo: comNotaDaFicha(atual.alvo, dele, `${gatilho.nome}: sem a forma ${gatilho.forma}`, '') }
      continue
    }
    if (ficha.cartoesAtivos.includes(forma.id)) continue
    const ligada = ligarFormaPeloGatilho(mesa, atual.turnos, ficha.id, forma, { quem, pagar: !gatilho.deGraca, casasEntre })
    if (ligada === null) continue
    mesa.passivaDisparou?.(dele.id, gatilho.cartaoId)
    ficha = mesa.personagens().find((personagem) => personagem.id === dele.id) ?? ficha
    const ligou = `${nomeNaBatalha(ficha, forma, 'a forma')} ligou`
    atual = { ...atual, turnos: ligada.turnos, partes: [...atual.partes, ...ligada.partes], alvo: comNotaDaFicha(atual.alvo, dele, `${gatilho.nome}: ${ligou}${ligada.notas.map((nota) => ` · ${nota}`).join('')}`, 'mudou de forma') }
  }
  return { acerto: atual, dele: ficha }
}

/** O que os cortes do dano leem do golpe: o nome e os tipos (as exceções) e quem bate (o dano causado dele). */
type GolpeDosCortes = Pick<GolpeDaBatalha, 'nome' | 'atacanteTokenId'> & Partial<Pick<GolpeDaBatalha, 'tipos'>>

/**
 * Depois da marca: o "toma 0" (`anulacaoNoGolpe`) e os cortes do dano que o alvo recebe e que quem bate causa.
 * Bug G1-05 (28/11/2026): o dano que volta (o Devolve o golpe e o rebate) passa por aqui também, sem a marca.
 */
export function acertoComOsCortes(mesa: MesaDaBatalha, acertoDoGolpe: AcertoNaMarca, golpe: GolpeDosCortes, atacante: Personagem | undefined, contexto: ContextoDaAnulacao): AcertoNaMarca {
  const sistema = mesa.sistema()
  const { alvo } = acertoDoGolpe
  // R6: a forma ligada do alvo que reduz o dano recebido (Resiliente: -20%), depois do dobro da marca.
  // S4: e a Determinação (rank 4+, HP abaixo da metade), uma depois da outra.
  const fichaDoAlvo = alvo.personagemId === null || sistema === null ? undefined : mesa.personagens().find((personagem) => personagem.id === alvo.personagemId)
  const { danoFinal } = acertoDoGolpe.alvo
  if (fichaDoAlvo === undefined || sistema === null || danoFinal === undefined || danoFinal <= 0) return acertoDoGolpe
  // L5c (a Pele de Pedra): a forma que o "Ao ser atingido (antes do dano)" liga entra antes dos cortes; o golpe já sai com ela.
  const { acerto, dele } = acertoComAFormaDoGatilho(mesa, acertoDoGolpe, fichaDoAlvo, sistema, contexto)
  // Fase 5: e o selo montado com regra de dano recebido (−20% a menos, +50% a mais), por último.
  // Rework das condições (E3): o dano de um tipo só pelos tipos do golpe (Congelado: Impacto +50%) e o dano causado de quem bate (Amedrontado −20%).
  // Pedido de 30/11/2026 (o Dano e cura em número): e, depois das %, o que os selos somam ("recebe +10", "causa −5").
  const { doAlvo: dosSelosDoAlvo, deQuemBate, acrescimos } = cortesDosSelos({ selos: acerto.turnos.selos, alvoTokenId: alvo.tokenId, atacanteTokenId: golpe.atacanteTokenId, tipos: golpe.tipos })
  const doAlvo = [...reducoesDoDano(dele, sistema, acerto.turnos.combate?.[dele.id], nomesDosSelos(acerto.turnos.selos, alvo.tokenId), acerto.turnos), ...dosSelosDoAlvo]
  // Pedido de 27/11/2026: a raça com 100%, a condição Intangível e o "Anula o dano" da passiva, pela mesma função.
  const anulacao = anulacaoNoGolpe({ turnos: acerto.turnos, golpe, alvoTokenId: alvo.tokenId, alvo: dele, sistema, ...(atacante === undefined ? {} : { atacante }), reducoes: doAlvo, nomeDoAlvo: contexto.nomeDoToken(alvo.tokenId), rolarD20: contexto.rolarD20, dano: danoFinal, semPassivas: mesa.semPassivasQueDisparam === true })
  for (const teste of anulacao?.testes ?? []) contexto.anotarTeste?.(teste)
  const anulado = anulacao !== null && anulacao.anulou ? acertoAnulado(mesa, acerto, dele, anulacao, contexto.quem) : null
  if (anulado !== null && anulacao?.anulou === true && anulacao.passiva !== undefined) mesa.passivaDisparou?.(dele.id, anulacao.passiva)
  // Pedido de 28/11/2026: o "anula só uma parte" deixa o resto, que passa pelos cortes do dano como o golpe inteiro passaria.
  if (anulado !== null && (anulado.alvo.danoFinal ?? 0) <= 0) return anulado
  // A fonte que tentou e não valeu deixa o porquê no alvo ("Corpo de Fumaça não anulou: o golpe tem Haki").
  const comMotivo: AcertoNaMarca = anulado ?? (anulacao !== null && !anulacao.anulou ? { ...acerto, alvo: comNotaDaFicha(acerto.alvo, dele, anulacao.texto, anulacao.textoPublico ?? anulacao.texto) } : acerto)
  const danoQueFica = comMotivo.alvo.danoFinal ?? danoFinal
  const reducoes = [...doAlvo, ...deQuemBate]
  if (reducoes.length === 0 && acrescimos.length === 0) return comMotivo
  let reduzido: AlvoDoGolpe = { ...comMotivo.alvo, danoFinal: danoPelosCortes(danoQueFica, { reducoes, acrescimos }) }
  if (reducoes.length > 0) reduzido.reducao = porcentoDasReducoes(reducoes)
  // Só a forma: o registro segue "(forma −20%)", como antes.
  if (dosSelosDoAlvo.length > 0 || deQuemBate.length > 0 || reducoes.some((reducao) => reducao.nome === 'Determinação')) {
    const reducaoDe = nomesDasReducoes(reducoes)
    reduzido = comTrechoDaFicha({ ...reduzido, reducaoDe }, dele, reducaoDe, nomesPublicosDosCortes(reducoes, [...dosSelosDoAlvo, ...deQuemBate], dele, sistema))
  }
  return { ...comMotivo, alvo: comNotaNoAlvo(reduzido, notaDosAcrescimos(acrescimos)) }
}
