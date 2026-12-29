import type { AtributosDaPassivaAMao, DevolveAMao, EfeitoDoGatilhoAMao, ElementoAMao, FormaAMao, GatilhoAMao, InvocacaoAMao, MarcaAMao, MecanicaAMao, MudancaDaResposta, RacaAMao, ResisteAMao, UltraAMao, VoltaDoGolpe } from '../../mecanicasAMao'
import type { OpcaoDaPergunta, PerguntaNaHora } from '../../perguntaNaHora'
import { atributoNoMotor, type CondicaoDaPeca, devolveCombinavel, NOME_DA_FADIGA, nomeDoAtributoDaPeca, PECA_DE_PARTIDA, type PecaDaMecanica, type PecaGatilho, type PecaInvocacao, type PecaMarca, precoDaResposta } from '../pecas'
import { type ArmadilhaDaZonaNoGolpe, type ForaDaVezDoGolpe, type MoverDoGolpe, NOME_DO_SELO_MAX, type SeloDoGolpe, type ZonaDoGolpe } from '../../combate'
import { pedidoDaMarca, textoDoPedidoDaMarca } from '../../comoMarca'
import type { ArmadilhaDaZona, MecanicaV1 } from '../modelo'
import type { FormaDaArea } from '../../area'
import type { SoSe } from '../../requisitos/soSe'
import { cdDoTeste } from '../teste'
import { comOPedidoDaCondicao, diminuiDaPeca } from './selos'

/** Versão 5 (D3): cada peça nova vira campos da linha à mão (`comAPeca`), mais o mover, a zona e a armadilha da linha (parte de `leitura.ts`, que reexporta tudo). */

// ─── Versão 5: cada peça nova vira campos da linha (D3) ────────────────────

/** A chave da pergunta do Imbuir e a resposta que não imbui (o "Não", sempre grátis). */
export const CHAVE_DO_IMBUIR = 'pecaImbuir'
export const RESPOSTA_SEM_IMBUIR = 'nao'
/** A chave da pergunta N (de 1) da Pergunta na hora, e a da pergunta "Marcar?". */
export function chaveDaPerguntaDaPeca(indice: number): string {
  return `pecaPergunta${indice + 1}`
}
export const CHAVE_DA_MARCA = 'pecaMarca'
/**
 * P5 (migração das habilidades): as chaves das 2 perguntas do Selo pelas respostas (uma peça por técnica). A do número vai
 * ao registro como veio ("turnos: 3", `rotulosDasRespostas`), a mesma da tabela à mão.
 */
export const CHAVE_DOS_TURNOS_DO_SELO = 'turnos'
export const CHAVE_DO_ATRIBUTO_DO_SELO = 'pecaSeloAtributo'
/** P6: a chave da pergunta do Imbuir sem ligar (a de todo golpe do dono) e a resposta que imbui. */
export const CHAVE_DO_IMBUIR_SEMPRE = 'pecaImbuirSempre'
export const RESPOSTA_DE_IMBUIR = 'sim'

/** P6: o Imbuir sem ligar como a pergunta de todo golpe ("Imbuir eletricidade? (+20 de dano, -10 SP)"; "Não" é grátis). */
function emTodoGolpeDoImbuir(elemento: ElementoAMao): NonNullable<MecanicaAMao['emTodoGolpe']> {
  const rotulo = elemento.rotulo.trim().toLocaleLowerCase('pt-BR')
  const preco = [elemento.dano === 0 ? '' : `${elemento.dano > 0 ? '+' : ''}${elemento.dano} de dano`, elemento.custoEmSp === 0 ? '' : `-${elemento.custoEmSp} SP`].filter((parte) => parte !== '').join(', ')
  const opcoes: OpcaoDaPergunta[] = [
    { valor: RESPOSTA_SEM_IMBUIR, rotulo: 'Não' },
    { valor: RESPOSTA_DE_IMBUIR, rotulo: 'Sim' },
  ]
  const pergunta: PerguntaNaHora = { chave: CHAVE_DO_IMBUIR_SEMPRE, texto: `Imbuir ${rotulo}?${preco === '' ? '' : ` (${preco})`}`, para: 'quemUsa', tipo: 'opcoes', opcoes }
  return { pergunta, valor: RESPOSTA_DE_IMBUIR, dano: elemento.dano, custoEmSp: elemento.custoEmSp, rotulo, ...(elemento.desvantagemNoAlvo === true ? { desvantagemNoAlvo: true } : {}) }
}
/** P1: por que o host recusa a resposta que a forma ligada veta (a frase do `respostaVetada` da peça). */
export function motivoDaRespostaVetadaDaPeca(resposta: string): string {
  return `Com a forma ligada não dá para responder "${resposta}"`
}
/** As respostas do "Marcar?" que marcam: o "Sim" (paga o SP; a 1ª, a que o NPC e o robô dão) e, na 'ou', o "Sim, pelo teste" (não paga). */
export const RESPOSTA_DE_MARCAR_PAGANDO = 'sim'
export const RESPOSTA_DE_MARCAR_PELO_TESTE = 'teste'
const SIM_E_NAO: readonly OpcaoDaPergunta[] = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' },
]

/**
 * A peça Invocação como o motor a lê (`InvocacaoAMao`). L2 (versão 8): cada opção nova só vai quando a peça a diz; a
 * peça de antes (v7) sai igual à de sempre (§3.4).
 */
export function invocacaoDaPeca(peca: PecaInvocacao): InvocacaoAMao {
  const invocacao: InvocacaoAMao = { nome: peca.nome, vida: peca.vida, dano: peca.dano, casas: peca.casas, max: peca.max, concentracao: peca.concentracao }
  if (peca.ultra) {
    const ultra: UltraAMao = { carga: peca.carga }
    if (peca.ultraForca !== undefined) ultra.forca = peca.ultraForca
    if (peca.ultraNome !== undefined && peca.ultraNome.trim() !== '') ultra.nome = peca.ultraNome.trim()
    if (peca.ultraImagem !== undefined) ultra.imagem = peca.ultraImagem
    if (peca.ultraTamanho !== undefined) ultra.tamanho = peca.ultraTamanho
    if (peca.ultraTiraComuns === false) ultra.tiraComuns = false
    if (peca.ultraGastaCarga === false) ultra.gastaCarga = false
    invocacao.ultra = ultra
  }
  if (peca.imagem !== undefined) invocacao.imagem = peca.imagem
  if (peca.tamanho !== undefined) invocacao.tamanho = peca.tamanho
  if (peca.porUso !== undefined) invocacao.porUso = peca.porUso
  if (peca.gastaCarga === false) invocacao.gastaCarga = false
  if (peca.reage !== undefined) invocacao.reage = peca.reage.atributo === undefined ? { mod: peca.reage.mod } : { mod: peca.reage.mod, atributo: peca.reage.atributo }
  if (peca.aoNascer !== undefined && peca.aoNascer.length > 0) invocacao.aoNascer = peca.aoNascer
  if (peca.someComODono === true) invocacao.someComODono = true
  if (peca.molde !== undefined) invocacao.molde = peca.molde
  if (peca.molde !== undefined && peca.tecnicas !== undefined) invocacao.tecnicas = peca.tecnicas
  if (peca.comanda === 'dono') invocacao.comanda = 'dono'
  if (peca.nasce === 'colado') invocacao.nasce = 'colado'
  if (peca.dura !== undefined) invocacao.dura = peca.dura
  if (peca.porAtaque === true) invocacao.porAtaque = true
  if (peca.primeiroDano !== undefined) invocacao.primeiroDano = peca.primeiroDano
  return invocacao
}

/** A condição posta por peça, como o golpe a guarda (o nome dá o comportamento, como no selo dos Efeitos). */
export function seloDaCondicao(condicao: CondicaoDaPeca, natureza: 'buff' | 'debuff' = 'debuff'): SeloDoGolpe {
  // LC-2 (nº 5): a variação da peça vai à store como a do selo dos Efeitos (`pedidoComACondicao` a resolve ao pôr).
  // LC-3c (parte 5): a criada na peça também (o mesmo `pedidoComACondicao` a resolve, como a `propria` do selo).
  return comOPedidoDaCondicao({ nome: condicao.nome, turnos: condicao.turnos, natureza, ...(condicao.ajuste === undefined ? {} : { ajuste: condicao.ajuste }), ...(condicao.propria === undefined ? {} : { propria: condicao.propria }) }, condicao)
}

/** O selo de atributos do cartão (o nome do cartão, até o teto do nome do selo), com a natureza pelo sinal. */
function seloDeAtributos(nome: string, turnos: number | null, mods: readonly { atributo: string; valor: number }[]): SeloDoGolpe {
  const natureza = mods.every((mod) => mod.valor > 0) ? 'buff' : 'debuff'
  return { nome: nome.slice(0, NOME_DO_SELO_MAX).trim() || 'Selo', turnos, natureza, mods: mods.map((mod) => ({ alvo: atributoNoMotor(mod.atributo), delta: mod.valor })) }
}

/**
 * As respostas do "Marcar?" pelo que a peça pede (`pedidoDaMarca`, pedido de 27/11/2026, "e/ou"): o "Sim" de
 * quem paga (o SP sai com a técnica; na 'e' é pagar E ter passado no teste), o "Sim, pelo teste" da 'ou' (não
 * paga) e o "Não". Sem SP nem teste, o Sim e o Não de sempre.
 */
function opcoesDoMarcar(peca: PecaMarca): readonly OpcaoDaPergunta[] {
  const pedido = pedidoDaMarca(peca.paga, peca.teste, peca.como)
  const teste = `passou no teste de ${nomeDoAtributoDaPeca(peca.teste)}`
  const sp = `paga ${peca.paga} SP`
  switch (pedido) {
    case 'nada':
      return SIM_E_NAO
    case 'ou':
      return [{ valor: RESPOSTA_DE_MARCAR_PAGANDO, rotulo: `Sim, ${sp}` }, { valor: RESPOSTA_DE_MARCAR_PELO_TESTE, rotulo: `Sim, ${teste}` }, { valor: 'nao', rotulo: 'Não' }]
    default:
      return [{ valor: RESPOSTA_DE_MARCAR_PAGANDO, rotulo: `Sim, ${textoDoPedidoDaMarca(pedido, sp, teste)}` }, { valor: 'nao', rotulo: 'Não' }]
  }
}

/** L3 (FORA): o efeito como o golpe o leva; 'qualquer' = sem "só isto". */
export function foraDaVezDaLinha(efeito: Extract<MecanicaV1['efeitos'][number], { tipo: 'foraDaVez' }>): ForaDaVezDoGolpe {
  const fora: ForaDaVezDoGolpe = { de: efeito.de }
  if (efeito.acao !== 'qualquer') fora.so = efeito.acao
  if (efeito.deGraca) fora.deGraca = true
  return fora
}

function marcaDaPeca(peca: PecaMarca): MarcaAMao {
  // Migração das habilidades (rodada 3): a marca "até ser usada" nasce sem turnos (`criarMarca`: o selo não vence; sai no golpe que a usa).
  const marca: MarcaAMao = { selo: { nome: peca.nome, turnos: peca.ateUsada === true ? null : peca.turnos, natureza: 'debuff' }, vezes: peca.vezes, soDoDono: peca.quem === 'dono', some: peca.some, quando: peca.quando }
  if (peca.quando === 'pergunta') marca.pergunta = { chave: CHAVE_DA_MARCA, texto: 'Marcar?', para: 'quemUsa', tipo: 'opcoes', opcoes: opcoesDoMarcar(peca) }
  // O SP e o teste vão sempre: na técnica só o "Marcar?" os cobra (`custoDaMarca`); na passiva (pedido de 27/11/2026)
  // a pergunta "Marcar?" depois do acerto pede os dois em qualquer "quando" (`passivaDaMarca`).
  if (peca.paga > 0) marca.custoEmSp = peca.paga
  if (peca.teste !== '') marca.teste = peca.teste
  // Migração das habilidades (M1): a CD do teste da passiva (a batalha rola d20 + o atributo contra ela).
  if (peca.cd !== undefined) marca.cd = peca.cd
  if (peca.como !== undefined) marca.como = peca.como
  // Kit magnético (lacuna 6): a vantagem e o "só em" da marca.
  if (peca.vantagem === true) marca.vantagem = true
  if (peca.so !== undefined) marca.so = peca.so
  // Condições personalizáveis (§1 linha 3): a caixa "Desvia com desvantagem"; ausente (a peça de antes) = o nome decide (D2, `criarMarca`).
  if (peca.desvDesv !== undefined) marca.desvDesv = peca.desvDesv
  return marca
}

function gatilhoDaPeca(peca: PecaGatilho, nomeDoCartao: string): GatilhoAMao {
  const efeitos = peca.efeitos.map((efeito): EfeitoDoGatilhoAMao => {
    switch (efeito.tipo) {
      case 'atributo':
        return { tipo: 'selo', em: 'dono', selo: seloDeAtributos(nomeDoCartao, efeito.turnos, [{ atributo: efeito.atributo, valor: efeito.valor }]) }
      case 'recuperar':
        return { tipo: 'recupera', recurso: efeito.recurso, valor: efeito.valor, turnos: efeito.turnos }
      case 'escudo':
        return { tipo: 'escudo', valor: efeito.valor }
      // Mecânica 16: o "até tirarem" do gatilho põe o selo sem turnos (o prazo da peça não vale).
      case 'condSi':
        return { tipo: 'selo', em: 'dono', selo: efeito.ateTirar === true ? { ...seloDaCondicao(efeito.condicao), turnos: null } : seloDaCondicao(efeito.condicao) }
      case 'condAlvo':
        return { tipo: 'selo', em: 'alvo', selo: efeito.ateTirar === true ? { ...seloDaCondicao(efeito.condicao), turnos: null } : seloDaCondicao(efeito.condicao) }
      case 'aviso':
        return { tipo: 'aviso', texto: efeito.texto }
      case 'anula': {
        const { tipo: _tipo, ...regra } = efeito
        return { tipo: 'anula', regra }
      }
      case 'foraDaVez': {
        const fora: Extract<EfeitoDoGatilhoAMao, { tipo: 'foraDaVez' }> = { tipo: 'foraDaVez' }
        if (efeito.acao !== 'qualquer') fora.so = efeito.acao
        if (efeito.deGraca) fora.deGraca = true
        return fora
      }
    }
  })
  const gatilho: GatilhoAMao = { quando: peca.quando, n: peca.n, efeitos }
  if (peca.vezes === 'umaPorBatalha') gatilho.umaPorBatalha = true
  if (peca.vezes === 'umaPorRodada') gatilho.umaPorRodada = true
  if (peca.pergunta) gatilho.pergunta = true
  if (peca.ficaCom !== undefined) gatilho.ficaCom = peca.ficaCom
  // Kit magnético (E2): o "só em" do gatilho de golpe (o disparo confere nos fatos do golpe).
  if (peca.se !== undefined) gatilho.se = peca.se
  // L4 (SOS 1): o "Enquanto", conferido no disparo com o retrato do dono.
  if (peca.soSe !== undefined) gatilho.enquanto = peca.soSe
  // L5 (GAT): o "de quem", conferido no disparo.
  if (peca.deQuem !== undefined) gatilho.deQuem = peca.deQuem
  return gatilho
}

/** O gatilho que é o "avisa o mestre quando o dono cai, uma vez por batalha" de sempre (`avisoAoCair`). */
function avisoAoCairDe(peca: PecaGatilho): string | null {
  const [efeito, ...outros] = peca.efeitos
  const soAviso = efeito !== undefined && efeito.tipo === 'aviso' && outros.length === 0
  return soAviso && peca.quando === 'aoCair' && peca.vezes === 'umaPorBatalha' && !peca.pergunta && peca.ficaCom === undefined ? efeito.texto : null
}

/** A peça vira os campos da linha (D3): os de sempre quando já existem, os novos quando não. */
export function comAPeca(linha: MecanicaAMao, peca: PecaDaMecanica, mecanica: MecanicaV1): void {
  switch (peca.tipo) {
    case 'pergunta': {
      // L10 (PCU): a resposta que custa diz o preço no rótulo ("Forte (+20 HP)") e o leva para a mira apagar a que não cabe.
      // P1 (migração das habilidades): a pergunta de escolha de quem usa (o robô Esperto pesa a fórmula que ela troca).
      const perguntas = peca.perguntas.map((pergunta, i): PerguntaNaHora => ({ chave: chaveDaPerguntaDaPeca(i), texto: pergunta.texto, para: 'quemUsa', tipo: 'opcoes', opcoes: pergunta.respostas.map((resposta) => (resposta.custo === undefined ? { valor: resposta.nome, rotulo: resposta.nome } : { valor: resposta.nome, rotulo: `${resposta.nome} (+${precoDaResposta(resposta.custo)})`, custo: resposta.custo })), ...(pergunta.escolha === true ? { escolha: true } : {}) }))
      const mudam = peca.perguntas.flatMap((pergunta, i) =>
        pergunta.respostas.flatMap((resposta): MudancaDaResposta[] => {
          const muda: MudancaDaResposta = { chave: chaveDaPerguntaDaPeca(i), valor: resposta.nome }
          if (resposta.dano !== 0) muda.soma = resposta.dano
          if (resposta.condicao !== undefined) muda.selo = seloDaCondicao(resposta.condicao)
          if (resposta.perfuracao === 100) muda.perfurante = true
          else if (resposta.perfuracao > 0) muda.perfuracao = resposta.perfuracao
          if (resposta.bate !== undefined) muda.bate = resposta.bate
          // Kit magnético (E3): na pergunta que move em alguma resposta, a resposta que não move tira o Mover (`null`).
          if (pergunta.respostas.some((outra) => outra.mover !== undefined)) muda.mover = resposta.mover === undefined ? null : { rumo: resposta.mover.rumo, casas: resposta.mover.casas }
          // L10 (PCU): o preço da resposta, cobrado com a técnica (`custoDaPergunta`).
          if (resposta.custo !== undefined) muda.custo = { recurso: resposta.custo.recurso, valor: resposta.custo.valor }
          // P1: a fórmula do dano no lugar da da técnica (a mesma `MudancaDaResposta.dano` da tabela à mão).
          if (resposta.formula !== undefined) muda.dano = resposta.formula
          return Object.keys(muda).length > 2 ? [muda] : []
        }),
      )
      // P1: a resposta que a forma ligada veta (uma por técnica: a leitura recusa a 2ª).
      peca.perguntas.forEach((pergunta, i) => {
        for (const resposta of pergunta.respostas) {
          if (resposta.naoValeCom !== undefined) linha.respostaVetada = { chave: chaveDaPerguntaDaPeca(i), valor: resposta.nome, formaId: resposta.naoValeCom, motivo: motivoDaRespostaVetadaDaPeca(resposta.nome) }
        }
      })
      linha.perguntas = [...(linha.perguntas ?? []), ...perguntas]
      if (mudam.length > 0) linha.respostasMudam = [...(linha.respostasMudam ?? []), ...mudam]
      if (peca.npc === 'primeira') linha.npcRespondeAPrimeira = true
      return
    }
    case 'imbuir': {
      const elementos = peca.elementos.map((elemento, i): ElementoAMao => {
        const lido: ElementoAMao = { valor: elemento.id === 'proprio' ? `proprio${i + 1}` : elemento.id, rotulo: elemento.nome, dano: elemento.dano, custoEmSp: elemento.sp }
        if (elemento.condicao !== undefined) lido.selo = seloDaCondicao(elemento.condicao)
        if (elemento.desvantagem) lido.desvantagemNoAlvo = true
        return lido
      })
      // Sem elemento ligado, não pergunta nada (o resumo diz).
      if (elementos.length === 0) return
      // P6 (migração das habilidades): sem ligar, a pergunta de todo golpe do dono (o mesmo `emTodoGolpe` da tabela à mão).
      const [unico] = elementos
      if (peca.sempre === true && unico !== undefined) {
        linha.emTodoGolpe = emTodoGolpeDoImbuir(unico)
        return
      }
      const opcoes: OpcaoDaPergunta[] = [{ valor: RESPOSTA_SEM_IMBUIR, rotulo: 'Não' }, ...elementos.map((elemento) => ({ valor: elemento.valor, rotulo: elemento.rotulo }))]
      linha.imbuir = { pergunta: { chave: CHAVE_DO_IMBUIR, texto: 'Imbuir?', para: 'quemUsa', tipo: 'opcoes', opcoes }, elementos, ...(peca.valeEm === undefined ? {} : { valeEm: peca.valeEm }) }
      return
    }
    case 'gatilho': {
      const aviso = avisoAoCairDe(peca)
      if (aviso !== null && linha.avisoAoCair === undefined) linha.avisoAoCair = aviso
      else linha.gatilhos = [...(linha.gatilhos ?? []), gatilhoDaPeca(peca, linha.nome)]
      return
    }
    case 'raca': {
      const raca: RacaAMao = {}
      if (peca.corta) raca.reducao = { nome: linha.nome, porcento: peca.cortaPorcento }
      if (peca.soma && peca.somaEm === 'corpo') raca.somaCorpoACorpo = peca.somaValor
      if (peca.soma && peca.somaEm === 'fisico') raca.somaNosFisicos = peca.somaValor
      if (peca.naoDesvia && peca.naoDesviaQuem === 'dono') raca.soDefende = true
      if (peca.naoDesvia && peca.naoDesviaQuem === 'alvo') raca.alvoNaoDesvia = true
      if (peca.soSe !== undefined) raca.enquanto = peca.soSe
      linha.raca = raca
      return
    }
    case 'transformacao': {
      const forma: FormaAMao = { acoesAMais: peca.acoes, danoRecebido: peca.danoRecebido, deslocamento: peca.deslocamento, deslocamentoMax: peca.deslocamentoMax }
      if (peca.grupo.trim() !== '') forma.grupo = peca.grupo.trim()
      // D10: a marca da forma é a da peça Marca de partida (só o dono aproveita, o dobro, some no golpe). Condições
      // personalizáveis (§1 linha 5): com `marcaComo`, as opções da peça Marca no lugar das de partida.
      if (peca.marca) forma.marca = marcaDaPeca(peca.marcaComo === undefined ? PECA_DE_PARTIDA.marca : { ...PECA_DE_PARTIDA.marca, ...peca.marcaComo })
      // §1 linha 6: a condição que vem quando a forma acaba (`fadigaCond`; ausente = a Fadiga). Os números próprios valem com ela.
      const nomeDaFadiga = peca.fadigaCond ?? NOME_DA_FADIGA
      // Transformações (M1, D1): a Fadiga que tira X% de todos os atributos; o motor faz a conta com a ficha ao acabar.
      if (peca.fadiga && peca.fadigaPorcento !== undefined) {
        forma.fadiga = { nome: nomeDaFadiga, turnos: peca.fadigaTurnos, natureza: 'debuff' }
        forma.fadigaPorcento = peca.fadigaPorcento
        if (peca.fadigaMaximos === true) forma.fadigaMaximos = true
      } else if (peca.fadiga && peca.fadigaMods.length > 0) forma.fadiga = seloDeAtributos(nomeDaFadiga, peca.fadigaTurnos, peca.fadigaMods)
      else if (peca.fadiga) forma.fadiga = { nome: nomeDaFadiga, turnos: peca.fadigaTurnos, natureza: 'debuff' }
      // L10b (FRM): as partes novas vão como gravadas (o motor as lê em stores/batalha/formas.ts).
      if (peca.aoLigar !== undefined) forma.aoLigar = peca.aoLigar
      if (peca.escudo !== undefined) forma.escudo = peca.escudo
      // M3 (D3): o Escudo pelo atributo; o motor lê o valor na ficha quando a forma liga (`escudoDaFormaAoLigar`).
      if (peca.escudoDe !== undefined) forma.escudoDe = peca.escudoDe
      if (peca.acabaQuando !== undefined) forma.acabaQuando = peca.acabaQuando
      if (peca.aoAcabar !== undefined) forma.aoAcabar = peca.aoAcabar
      // M1 (D12): o Desfazer fica bloqueado até o fim da batalha.
      if (peca.travada === true) forma.travada = true
      // M2 (D5): sem recurso, desce e cobra a Parte de baixo.
      if (peca.semRecurso !== undefined) forma.semRecurso = peca.semRecurso
      // M4 (D8, D7): a aura da forma e quem controla vão como gravados (a tela lê em `tokensComAsAurasDasFormas`, o motor em `controleDaForma`).
      if (peca.aura !== undefined) forma.aura = peca.aura
      if (peca.controle !== undefined) forma.controle = peca.controle
      if (peca.atacaAliados === true) forma.atacaAliados = true
      linha.forma = forma
      if (peca.dura > 0) linha.duraVezesDoDono = peca.dura
      if (mecanica.limite.overload === true && peca.naoErra) linha.golpesSaoOverload = true
      return
    }
    case 'dePe':
      linha.dePe = peca
      return
    case 'diminui':
      linha.diminui = diminuiDaPeca(peca)
      return
    case 'marca':
      linha.marca = marcaDaPeca(peca)
      return
    case 'invocacao':
      linha.invocacao = invocacaoDaPeca(peca)
      return
    case 'devolve': {
      // P10 (migração das habilidades): o rebate vai ao campo da tabela à mão (`rebate`, que o motor joga na saída Contra), e
      // sem o `devolve` (a peça de rebate não divide nem escolhe). A soma é o atributo da peça, como a fórmula da tabela ("Força").
      if (peca.doQueChega !== undefined) {
        const perto: FormaDaArea | undefined = peca.doQueChega.perto === undefined ? undefined : { ...peca.doQueChega.perto }
        linha.rebate = { soma: peca.soma === '' ? '0' : nomeDoAtributoDaPeca(peca.soma), ...(perto === undefined ? {} : { perto }) }
        return
      }
      const devolve: DevolveAMao = { escolha: peca.escolha, divididoPor: peca.divide }
      if (peca.soma !== '') devolve.soma = nomeDoAtributoDaPeca(peca.soma)
      // L3: a peça nova leva a volta inteira (a de antes segue pelo ÷ de sempre).
      if (devolveCombinavel(peca)) {
        const volta: VoltaDoGolpe = { divididoPor: peca.divide, de: peca.de ?? 'tomou', quando: peca.quando ?? 'sempre', revida: peca.revida === true }
        if (peca.porcento !== undefined) volta.porcento = peca.porcento
        if (devolve.soma !== undefined) volta.soma = devolve.soma
        if (peca.comReacao === true) volta.comReacao = true
        devolve.volta = volta
      }
      linha.devolve = devolve
      return
    }
    // Kit magnético (E3): a Resiste da passiva, com o nome da técnica para o registro ("resiste com vantagem (Âncora)").
    case 'resiste': {
      const resiste: ResisteAMao = { nome: linha.nome, contra: peca.contra, como: peca.como }
      // L4 (SOS 1): o `enquanto` de antes (acumulador no nível) é o estado "contador" do mesmo componente do "Enquanto".
      const deAntes: SoSe = peca.enquanto === undefined ? [] : [{ id: 's0', tipo: 'contador', acumulador: { ...peca.enquanto.acumulador }, nivel: peca.enquanto.nivel }]
      const enquanto = [...deAntes, ...(peca.soSe ?? [])]
      if (enquanto.length > 0) resiste.enquanto = enquanto
      if (peca.testaSempre !== undefined) resiste.testaSempre = { atributoId: atributoNoMotor(peca.testaSempre.atributo), cd: peca.testaSempre.cd }
      linha.resiste = resiste
      return
    }
    // P5 (migração das habilidades): as 2 perguntas, o selo montado com elas, o "só nos aliados" e o Atacar reforçado,
    // nos MESMOS campos da tabela à mão (o motor os acha pelo cartão: `seloDaMecanica`, `ataqueComOSelo`).
    case 'seloPelasRespostas': {
      const turnos: PerguntaNaHora = { chave: CHAVE_DOS_TURNOS_DO_SELO, texto: `Quantos turnos dura ${peca.nome}?`, para: 'quemUsa', tipo: 'numero', minimo: peca.turnos.minimo, maximo: peca.turnos.maximo }
      const atributo: PerguntaNaHora[] =
        peca.atributo === undefined ? [] : [{ chave: CHAVE_DO_ATRIBUTO_DO_SELO, texto: `Qual atributo ganha ${peca.nome}?`, para: 'quemUsa', tipo: 'opcoes', opcoes: peca.atributo.opcoes.map((id) => ({ valor: atributoNoMotor(id), rotulo: nomeDoAtributoDaPeca(id) })) }]
      linha.perguntas = [...(linha.perguntas ?? []), turnos, ...atributo]
      linha.seloDasRespostas = { nome: peca.nome, natureza: peca.natureza, turnosDe: CHAVE_DOS_TURNOS_DO_SELO, ...(peca.atributo === undefined ? {} : { mod: { atributoDe: CHAVE_DO_ATRIBUTO_DO_SELO, formula: peca.atributo.formula } }) }
      if (peca.soNosAliados === true) linha.seloSoNosAliados = true
      const reforco = peca.reforcaOAtacar
      if (reforco !== undefined) linha.ataqueBasico = { enquanto: peca.nome, golpes: reforco.golpes, soma: reforco.formula, selo: seloDaCondicao(reforco.condicao) }
      return
    }
    // O "Muda atributo" já virou selo dos Efeitos na leitura do motor (`pecasParaOMotor`, golpe.ts). L4 (SOS 1): na
    // passiva, ele soma no dono enquanto o "Enquanto" valer (`bonusDasPassivas`), sem selo.
    case 'status':
      if (mecanica.uso === 'passiva') {
        const atributos: AtributosDaPassivaAMao = { nome: linha.nome, mods: peca.itens.map((item) => ({ alvo: atributoNoMotor(item.atributo), delta: item.valor })) }
        if (peca.soSe !== undefined) atributos.enquanto = peca.soSe
        linha.atributosDaPassiva = atributos
      }
      return
  }
}

/** Kit magnético (E3): o efeito Mover como o golpe o leva (o teste na forma da disputa, a condição como selo). */
export function moverDaLinha(mover: Extract<MecanicaV1['efeitos'][number], { tipo: 'mover' }>): MoverDoGolpe {
  const lido: MoverDoGolpe = { quem: mover.quem, rumo: mover.rumo, casas: mover.casas }
  if (mover.teste !== undefined) lido.teste = { atributoId: mover.teste.atributo, cd: cdDoTeste(mover.teste.cd), contra: 'deslocamento' }
  if (mover.colisao !== undefined) lido.colisao = mover.colisao
  if (mover.aoChegarColado !== undefined) lido.aoChegarColado = seloDaCondicao(mover.aoChegarColado)
  // L7 (MOV): os rumos novos (a casa e o centro chegam do pedido da mira, no golpe).
  if (mover.ate !== undefined) lido.ate = mover.ate
  if (mover.pelo !== undefined) lido.pelo = mover.pelo
  if (mover.metal === true) lido.metal = true
  if (mover.de !== undefined) lido.de = mover.de
  return lido
}

/** Kit magnético (E4): a Zona como o golpe a leva (a forma da área, o teste na forma da disputa, a condição como selo). */
export function zonaDaLinha(zona: Extract<MecanicaV1['efeitos'][number], { tipo: 'zona' }>, area: NonNullable<MecanicaAMao['area']>): ZonaDoGolpe {
  return {
    rodadas: zona.rodadas,
    presa: zona.presa,
    forma: area.forma,
    longe: area.centro !== undefined,
    ...(zona.bloqueia === undefined ? {} : { bloqueia: zona.bloqueia }),
    // L8 (ARM): o dano entra no golpe (`golpe.ts`), com a ficha de quem pôs; aqui fica 0.
    ...(zona.armadilha === undefined ? {} : { armadilha: armadilhaDaLinha(zona.armadilha) }),
    pegas: zona.pegas.map((pega) => ({
      quem: pega.quem,
      // A pega nos aliados (o Campo Magnético) é positiva: o "tira as negativas" não a leva.
      selo: seloDaCondicao(pega.condicao, pega.quem === 'aliados' ? 'buff' : 'debuff'),
      ...(pega.teste === undefined ? {} : { teste: { atributoId: pega.teste.atributo, cd: cdDoTeste(pega.teste.cd), ...(pega.teste.contra === undefined ? {} : { contra: pega.teste.contra }) } }),
    })),
  }
}

/** L8 (ARM): a armadilha da peça como o golpe a leva (o teste na forma do selo, como o da pega). */
function armadilhaDaLinha(armadilha: ArmadilhaDaZona): ArmadilhaDaZonaNoGolpe {
  const { teste } = armadilha
  return {
    quem: armadilha.quem,
    dano: 0,
    disparos: armadilha.disparos,
    escondida: armadilha.escondida === true,
    ...(teste === undefined ? {} : { teste: { atributoId: teste.atributo, cd: cdDoTeste(teste.cd), ...(teste.contra === undefined ? {} : { contra: teste.contra }) } }),
  }
}
