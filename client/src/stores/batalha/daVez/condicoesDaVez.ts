/**
 * As condições na vez, da batalha One Piece (saiu de `batalha/vez.ts`, Fase 3): o que a condição de cada selo faz sozinha
 * no fim da vez de quem sai e no começo da vez de quem entra (os efeitos, o gatilho "Depois de X turnos", o teste para
 * sair e o lembrete "Tentar sair"), numa linha do mestre com Desfazer.
 */
import { bonusDaBatalhaNaCena } from '../../../lib/batalha/passivaEnquanto'
import { combateVazio, type SeloDaBatalha, type TesteNaTela } from '../../../lib/batalha/combate'
import { efeitosDosTestes, testeDeSair } from '../../../lib/batalha/efeitoDoTeste'
import { comBandosEmDia } from '../../../lib/batalha/invocacao'
import { catalogoDaMesa } from '../../../lib/batalha/mesa'
import { criarSelo, entradaDoSelo, novoIdDeSelo, ondeNaVez, quedaEmNumeros } from '../../../lib/batalha/selos'
import {
  efeitosDaVez,
  ehLembreteDaSaida,
  gatilhosDaVez,
  lembreteDaSaida,
  quantoDoEfeito,
  saidasPagandoDe,
  testesDoFimDaVez,
  passaDoResistido,
  textoDeQuemPos,
  chaveDaSaida,
  pedidoDaPecaDoGatilho,
  type DisparoDoSelo,
  type EfeitoDoSelo,
} from '../../../lib/batalha/condicoesNaVez'
import { selosQueALimpezaTira } from '../../../lib/batalha/debuffs'
import { modificadorDoTeste } from '../../../lib/batalha/marca'
import { ajustesDoRecursoDaCura } from '../../../lib/batalha/curaDoRecurso'
import { recursoDoEscudo } from '../../../lib/batalha/leituraDaFicha'
import { valorDoRank, type Ajuste } from '../../../lib/ajusteDaFicha'
import { numeroDaFicha } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { PecaDoGatilho } from '../../../lib/itens/modelo'
import { fraseDaPecaDoGatilho } from '../../../lib/condicoes/gatilho'
import { ajusteDoRecurso, maximoDoRecurso, numeroDoRecurso } from '../../../lib/batalha/recursosDaBatalha'
import { chavesDoDono, idDaChave } from '../../../lib/batalha/mecanicasAMao'
import { curaComOsSelos, notaDosSelosNaCura, selosQueSaemCom, textoDasSaidasDoSelo, vezEmNumeros, type AcontecimentoDaSaida } from '../../../lib/batalha/condicoes'
import { ajustesDaCura, ajustesDoDano } from '../../../lib/batalha/reacao'
import type { Reversao } from '../../../lib/batalha/registro'
import {
  type AutorDaAcao,
  type CartaDaOrdem,
} from '../../../lib/batalha/turnos'
import type { Personagem } from '../../../lib/personagem'
import {
  MESTRE,
  comMudanca,
  type EfeitoNovo,
  comEfeitos,
  quemNaFicha,
  nomeDoTokenNa,
  nomeDoBandoNa,
  partesDosLembretes,
} from '../cena'
import { mexerNaFicha, semOsCaidos, textoDosQueSairam, reversaoDaFicha } from '../naMesa'
import type { NucleoDaBatalha } from '../nucleo'
import { comPilhasDaMesa, pedidoComACondicao, quemPosDoSelo, type SelosDaBatalha } from '../selos'


/** O que as condições na vez pedem de `criarVez`: o núcleo da store e, dos selos, o estouro das pilhas e o atributo de quem pôs. */
export interface ContextoDasCondicoesDaVez {
  nucleo: NucleoDaBatalha
  fatiaDosSelos: Pick<SelosDaBatalha, 'estouroDasPilhas' | 'atributoDeQuemPos'>
}

/** As condições na vez presas ao núcleo da store e aos selos. */
export function criarCondicoesDaVez({ nucleo, fatiaDosSelos }: ContextoDasCondicoesDaVez) {
  const { mesa, deps, mesaDoRpg, cenaDe, gravarCena, avisarQuemCaiu, lembrarDepoisDoDano, rastrear } = nucleo
  const { estouroDasPilhas, atributoDeQuemPos } = fatiaDosSelos
  /**
   * REWORK DAS CONDIÇÕES (PLANO.md E5): o que a condição de cada selo faz sozinha na vez, numa linha do mestre
   * com Desfazer, depois do prazo (`lib/batalha/condicoesNaVez.ts` diz o quê; aqui se grava):
   *  - fim da vez de quem saiu: os Efeitos na vez do fim, o gatilho "Depois de X turnos" (a conta da ficha;
   *    os selos que o prazo acabou de tirar contam esta última vez), o teste para sair (d20 + o modificador
   *    do rank, como a marca) e o lembrete "Tentar sair" que ele não respondeu sai;
   *  - começo da vez de quem entra: os Efeitos na vez do começo (a 1ª vida fixa tirada fica no "Aplicar /
   *    pular" de sempre) e o lembrete "Tentar sair" de cada selo que sai pagando.
   * A vida tirada dispara as saídas "ao tomar dano" e a vida dada, as "ao receber cura" (não do próprio selo).
   * Devolve o que mudou sem linha (a conta do gatilho, o lembrete): vai no Desfazer da vez.
   */
  const condicoesDaVez = (sceneKey: string, sai: CartaDaOrdem | null, entra: CartaDaOrdem | null, acabaram: readonly SeloDaBatalha[], autor: AutorDaAcao, rodadaQueSai: number): Reversao[] => {
    const cena = cenaDe(sceneKey)
    const { personagens, sistema } = mesaDoRpg()
    if (cena === undefined || sistema === null) return []
    const quem = quemNaFicha(autor)
    const nomeDe = nomeDoTokenNa(cena.turnos, personagens)
    const criadas = catalogoDaMesa(mesa)
    const partes: Reversao[] = []
    const textos: string[] = []
    const tokenIds = new Set<string>()
    const efeitos: EfeitoNovo[] = []
    let novos = cena.turnos
    const fichaDe = (personagemId: string): Personagem | undefined => mesa.personagens().find((candidato) => candidato.id === personagemId)
    const hpDe = (personagemId: string): number => {
      const ficha = fichaDe(personagemId)
      return ficha === undefined ? 0 : numeroDoRecurso(ficha, sistema, 'hp')
    }
    const escudoDe = (personagemId: string): number => {
      const ficha = fichaDe(personagemId)
      const escudo = recursoDoEscudo(sistema)
      return ficha === undefined || escudo === null ? 0 : numeroDaFicha(ficha.recursos, escudo.id)
    }
    /** Grava os ajustes na ficha (com o Desfazer); `false` = nada mudou ou a ficha recusou. */
    const naFicha = (personagemId: string, ajustes: (atual: Personagem, sistemaDaMesa: SistemaDeRpg) => readonly Ajuste[]): boolean => {
      const feito = mexerNaFicha(mesa, personagemId, ajustes, quem)
      if (feito === null || feito === 'recusada' || feito.length === 0) return false
      partes.push(...reversaoDaFicha(personagemId, feito))
      return true
    }
    const tirarSelos = (saem: readonly SeloDaBatalha[]): void => {
      if (saem.length === 0) return
      const ids = new Set(saem.map((selo) => selo.id))
      novos = { ...novos, selos: (novos.selos ?? []).filter((selo) => !ids.has(selo.id)) }
      partes.push(...saem.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo })))
    }
    /** As saídas "ao tomar dano" e "ao receber cura" dos selos de `tokenId` (fora o selo que causou). */
    const sairCom = (tokenId: string, acontecimento: AcontecimentoDaSaida, fonteId: string | null): void => {
      const saem = selosQueSaemCom(novos.selos, tokenId, acontecimento).filter((selo) => selo.id !== fonteId)
      if (saem.length === 0) return
      tirarSelos(saem)
      textos.push(textoDasSaidasDoSelo(saem, acontecimento, nomeDe(tokenId)))
      tokenIds.add(tokenId)
    }
    /** Quem pôs o selo (o "quem pôs ganha"): o dono da passiva, o da marca, ou o dono do cartão que o pôs. */
    const quemPos = (selo: SeloDaBatalha): CartaDaOrdem | undefined => {
      const cartaoId = selo.cartaoId
      // Kit magnético (PLANO.md E1): quem pôs a condição (`posPor`) vem primeiro.
      const donoId = selo.posPor ?? selo.donoId ?? selo.marcaDe ?? (cartaoId === undefined ? undefined : personagens.find((candidato) => chavesDoDono(candidato).some((chave) => idDaChave(chave) === cartaoId))?.id)
      return donoId === undefined ? undefined : novos.cartas.find((carta) => carta.personagemId === donoId && carta.extra === undefined)
    }
    /** Vida tirada de quem tem o selo: o dano na tela, a linha e as saídas "ao tomar dano". Devolve o que saiu da vida. */
    const tirarVida = (personagemId: string, tokenId: string, quanto: number, direto: boolean, fonteId: string | null): { perdeu: number; segurou: number } => {
      const [vidaAntes, escudoAntes] = [hpDe(personagemId), escudoDe(personagemId)]
      if (!naFicha(personagemId, (atual, sistemaDaMesa) => ajustesDoDano(atual, sistemaDaMesa, quanto, direto))) return { perdeu: 0, segurou: 0 }
      const perdeu = Math.max(0, vidaAntes - hpDe(personagemId))
      const segurou = Math.max(0, escudoAntes - escudoDe(personagemId))
      if (perdeu > 0) efeitos.push({ tipo: 'dano', tokenId, valor: perdeu, saida: 'direto' })
      if (perdeu + segurou > 0) sairCom(tokenId, { tipo: 'dano', tipos: [] }, fonteId)
      return { perdeu, segurou }
    }
    /** Vida dada a quem tem o selo, cortada pela Cura reduzida dos selos dele; devolve o que entrou e a nota do corte. */
    const darVida = (personagemId: string, tokenId: string, quanto: number, fonteId: string | null): { ganhou: number; corte: string } => {
      const antes = hpDe(personagemId)
      const cura = curaComOsSelos(quanto, novos.selos, tokenId)
      if (cura <= 0 || !naFicha(personagemId, (atual, sistemaDaMesa) => ajustesDaCura(atual, sistemaDaMesa, cura))) return { ganhou: 0, corte: '' }
      const ganhou = Math.max(0, hpDe(personagemId) - antes)
      const corte = ganhou > 0 ? notaDosSelosNaCura(novos.selos, tokenId) : ''
      if (ganhou > 0) sairCom(tokenId, { tipo: 'cura' }, fonteId)
      return { ganhou, corte }
    }
    /** Um Efeito na vez em quem tem o selo, com o pedaço da linha. */
    const aplicarEfeito = (carta: CartaDaOrdem, personagemId: string, { selo, efeito }: EfeitoDoSelo): void => {
      const ficha = fichaDe(personagemId)
      if (ficha === undefined) return
      const { tokenId } = carta
      const atual = efeito.recurso === 'vida' ? hpDe(personagemId) : efeito.recurso === 'sp' ? numeroDoRecurso(ficha, sistema, 'sp') : escudoDe(personagemId)
      // O Escudo não tem máximo: a % do máximo dele é a da vida máxima, como no boneco do protótipo.
      const maximo = maximoDoRecurso(ficha, sistema, efeito.recurso === 'sp' ? 'sp' : 'hp')
      const quanto = quantoDoEfeito(efeito, maximo, atual)
      if (quanto <= 0) return
      const deQuem = `${selo.nome} em ${nomeDe(tokenId)}`
      const pilhas = (selo.pilhas ?? 1) > 1 ? ` (${selo.pilhas ?? 1} pilhas)` : ''
      tokenIds.add(tokenId)
      if (efeito.faz === 'da') {
        if (efeito.recurso === 'vida') {
          const { ganhou, corte } = darVida(personagemId, tokenId, quanto, selo.id)
          textos.push(`${deQuem}: ${ganhou === 0 ? 'vida já cheia' : `+${ganhou} HP${corte}`}${pilhas}`)
          return
        }
        const recurso = efeito.recurso === 'sp' ? 'sp' : 'escudo'
        const antes = recurso === 'sp' ? numeroDoRecurso(ficha, sistema, 'sp') : escudoDe(personagemId)
        naFicha(personagemId, (agora, sistemaDaMesa) => ajustesDoRecursoDaCura(agora, sistemaDaMesa, recurso, quanto))
        const depois = fichaDe(personagemId)
        const ganhou = depois === undefined ? 0 : (recurso === 'sp' ? numeroDoRecurso(depois, sistema, 'sp') : escudoDe(personagemId)) - antes
        textos.push(`${deQuem}: ${ganhou <= 0 ? `${recurso === 'sp' ? 'SP já cheio' : 'sem Escudo para dar'}` : `+${ganhou} ${recurso === 'sp' ? 'SP' : 'de Escudo'}`}${pilhas}`)
        return
      }
      let tirado = 0
      if (efeito.recurso === 'vida') {
        const { perdeu, segurou } = tirarVida(personagemId, tokenId, quanto, efeito.direto === true, selo.id)
        tirado = perdeu + segurou
        textos.push(`${deQuem}: ${tirado === 0 ? 'nada a tirar' : `-${perdeu} HP${segurou > 0 ? ` (o Escudo segura ${segurou})` : ''}`}${pilhas}`)
      } else if (efeito.recurso === 'sp') {
        const antes = numeroDoRecurso(ficha, sistema, 'sp')
        naFicha(personagemId, (agora, sistemaDaMesa) => {
          const ajuste = ajusteDoRecurso(agora, sistemaDaMesa, 'sp', -quanto)
          return ajuste === null ? [] : [ajuste]
        })
        const depois = fichaDe(personagemId)
        tirado = Math.max(0, antes - (depois === undefined ? antes : numeroDoRecurso(depois, sistema, 'sp')))
        textos.push(`${deQuem}: ${tirado === 0 ? 'sem SP para tirar' : `-${tirado} SP`}${pilhas}`)
      } else {
        const escudo = recursoDoEscudo(sistema)
        const antes = escudoDe(personagemId)
        if (escudo !== null && antes > 0) naFicha(personagemId, () => [{ parte: 'recurso', chave: escudo.id, valor: Math.max(0, antes - quanto) }])
        tirado = Math.max(0, antes - escudoDe(personagemId))
        textos.push(`${deQuem}: ${tirado === 0 ? 'sem Escudo para tirar' : `-${tirado} de Escudo`}${pilhas}`)
      }
      // "Quem pôs ganha" (o roubo): o que saiu de verdade, na vida ou no SP de quem pôs a condição.
      const dono = efeito.rouba === true && efeito.recurso !== 'escudo' && tirado > 0 ? quemPos(selo) : undefined
      if (dono === undefined || dono.personagemId === null) return
      const donoId = dono.personagemId
      tokenIds.add(dono.tokenId)
      if (efeito.recurso === 'vida') {
        const { ganhou, corte } = darVida(donoId, dono.tokenId, tirado, null)
        textos.push(`${nomeDe(dono.tokenId)} ganha ${ganhou} HP${corte} (${selo.nome})`)
      } else {
        const fichaAntes = fichaDe(donoId)
        const spAntes = fichaAntes === undefined ? 0 : numeroDoRecurso(fichaAntes, sistema, 'sp')
        naFicha(donoId, (agora, sistemaDaMesa) => ajustesDoRecursoDaCura(agora, sistemaDaMesa, 'sp', tirado))
        const fichaDoDono = fichaDe(donoId)
        const ganhou = fichaDoDono === undefined ? 0 : numeroDoRecurso(fichaDoDono, sistema, 'sp') - spAntes
        textos.push(`${nomeDe(dono.tokenId)} ganha ${Math.max(0, ganhou)} SP (${selo.nome})`)
      }
    }
    /**
     * L5c ("Ficou da L5b" (a)): a condição que o gatilho da vez põe e que juntou N pilhas estoura NA HORA (a mesma regra do
     * acerto e do mestre, `estouroDasPilhas` da fatia dos selos), não no fim da vez seguinte. O texto vai junto da peça.
     */
    const estourouNaHora = (carta: CartaDaOrdem, personagemId: string): string => {
      const estouro = estouroDasPilhas(novos, novos.selos ?? [], { tokenId: carta.tokenId, personagemId }, autor)
      if (estouro === null) return ''
      novos = { ...novos, selos: estouro.selos }
      partes.push(...estouro.partes)
      return ` (${estouro.notas.join('; ')})`
    }
    /** A condição que o gatilho põe em quem o tem, pelo caminho do "Pôr selo" (a condição do nome congelada, contra, pilhas). */
    const porDoGatilho = (carta: CartaDaOrdem, personagemId: string, peca: Extract<PecaDoGatilho, { tipo: 'condicao' }>, disparou: SeloDaBatalha): string => {
      const dele = fichaDe(personagemId)
      // L5d (sobra da AGR nº 2): quem pôs a condição do gatilho é quem pôs a que disparou; o Efeito na vez pelo atributo
      // de quem pôs vira número com a ficha dele (sem quem pôs, segue sem número, como antes).
      const quemPos = quemPosDoSelo(disparou)
      const deQuemPos = atributoDeQuemPos(novos, quemPos)
      // PENDENCIAS nº 5: o número próprio da peça do gatilho vence (D4), como no acerto do item.
      const pedido = pedidoDaPecaDoGatilho(peca, criadas)
      const resolvido = vezEmNumeros(quedaEmNumeros(pedidoComACondicao(pedido, criadas, quemPos), (atributo) => (dele === undefined ? 0 : valorDoRank(dele, atributo))), deQuemPos)
      const selo = criarSelo(carta.tokenId, resolvido, { id: novoIdDeSelo(), rodada: novos.rodada, ...ondeNaVez(novos), origem: disparou.nome })
      // PENDENCIAS nº 5: pôr de novo pelo gatilho recalcula as pilhas, como o golpe.
      const entrada = entradaDoSelo(novos.selos, selo, { comPilhas: comPilhasDaMesa(criadas, null, deQuemPos) })
      switch (entrada.tipo) {
        case 'entrou':
          novos = { ...novos, selos: entrada.selos }
          partes.push({ tipo: 'selo', seloId: selo.id, antes: null }, ...entrada.apagados.map((apagado): Reversao => ({ tipo: 'selo', seloId: apagado.id, antes: apagado })))
          return estourouNaHora(carta, personagemId)
        case 'renovou':
        case 'pilha':
          novos = { ...novos, selos: entrada.selos }
          partes.push({ tipo: 'selo', seloId: entrada.antes.id, antes: entrada.antes, editado: true })
          return estourouNaHora(carta, personagemId)
        case 'barrado':
          return ` (${peca.nome} não pega: ${entrada.por.nome})`
        default:
          return ` (${peca.nome} não coube)`
      }
    }
    /** As peças do gatilho que disparou, em quem tem o selo (a vida direto, como o gatilho da ficha). */
    const aplicarDisparoDoSelo = (carta: CartaDaOrdem, personagemId: string, disparo: DisparoDoSelo): void => {
      const notas: string[] = []
      for (const peca of disparo.pecas) {
        if (peca.tipo === 'dano' && peca.valor > 0) tirarVida(personagemId, carta.tokenId, peca.valor, true, null)
        else if (peca.tipo === 'curar' && peca.fixo > 0) {
          const { corte } = darVida(personagemId, carta.tokenId, peca.fixo, null)
          if (corte !== '') notas.push(corte.trim())
        } else if (peca.tipo === 'condicao') {
          const nota = porDoGatilho(carta, personagemId, peca, disparo.selo)
          if (nota !== '') notas.push(nota.trim())
        } else if (peca.tipo === 'tirar') {
          const quais = peca.nome === null ? undefined : { nomes: [peca.nome] }
          tirarSelos(selosQueALimpezaTira(novos.selos, carta.tokenId, quais).filter((selo) => selo.id !== disparo.selo.id))
        }
      }
      textos.push(`${disparo.selo.nome} de ${nomeDe(carta.tokenId)} disparou: ${disparo.pecas.map(fraseDaPecaDoGatilho).join(', ')}${disparo.saiu ? `; ${disparo.selo.nome} saiu` : ''}${notas.length === 0 ? '' : ` ${notas.join(' ')}`}`)
      tokenIds.add(carta.tokenId)
    }
    /** O lembrete "Tentar sair" fora do combate de `personagemId` (a vez dele acabou); só tira, sem linha. */
    const semOsLembretesDeSair = (personagemId: string): void => {
      const antes = novos.combate?.[personagemId]
      const ficam = (antes?.lembretes ?? []).filter((lembrete) => !ehLembreteDaSaida(lembrete))
      if (antes === undefined || ficam.length === (antes.lembretes ?? []).length) return
      const depois = { ...antes, lembretes: ficam }
      partes.push({ tipo: 'combate', personagemId, antes, depois })
      novos = { ...novos, combate: { ...(novos.combate ?? {}), [personagemId]: depois } }
    }

    // ── Fim da vez de quem saiu ──
    if (sai !== null && sai.personagemId !== null) {
      const personagemId = sai.personagemId
      for (const efeito of efeitosDaVez(novos.selos, sai.tokenId, 'fim')) aplicarEfeito(sai, personagemId, efeito)
      // Bug de 28/11/2026: uma vez por VEZ (o "Dar a vez" que devolve a vez à mesma carta não conta de novo).
      const contados = gatilhosDaVez(novos.selos, acabaram, sai.tokenId, { rodada: rodadaQueSai, cartaId: sai.id })
      if (contados.contados.length + contados.sairam.length > 0) {
        novos = { ...novos, selos: contados.selos }
        partes.push(...contados.contados.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo, editado: true })))
        partes.push(...contados.sairam.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo })))
      }
      for (const disparo of contados.disparos) aplicarDisparoDoSelo(sai, personagemId, disparo)
      const testesDoFim: TesteNaTela[] = []
      for (const teste of testesDoFimDaVez(novos.selos, sai.tokenId)) {
        const ficha = fichaDe(personagemId)
        if (ficha === undefined || !(novos.selos ?? []).some((selo) => selo.id === teste.selo.id)) continue
        const d20 = deps.rolarD20()
        const modificador = modificadorDoTeste(ficha, sistema, teste.atributo, bonusDaBatalhaNaCena(novos, sai.tokenId, ficha, sistema))
        const total = d20 + modificador
        // Agarrão completo (parte 3): o teste resistido contra o atributo de quem pôs, quando ele está na luta; senão a CD.
        const quemPos = teste.contra === undefined || teste.selo.posPor === undefined ? undefined : fichaDe(teste.selo.posPor)
        const tokenDeQuemPos = quemPos === undefined ? undefined : novos.cartas.find((candidata) => candidata.personagemId === quemPos.id)?.tokenId
        const contra = teste.contra
        const atributoDeQuemPos = contra === undefined ? '' : (sistema.atributos.find((candidato) => candidato.id === contra)?.nome ?? contra)
        const resistido =
          quemPos === undefined || tokenDeQuemPos === undefined || contra === undefined
            ? null
            : { rotulo: `${atributoDeQuemPos} de ${quemPos.nome}`, d20: deps.rolarD20(), modificador: modificadorDoTeste(quemPos, sistema, contra, bonusDaBatalhaNaCena(novos, tokenDeQuemPos, quemPos, sistema)), atributo: atributoDeQuemPos }
        const passou = resistido === null ? total >= teste.cd : passaDoResistido(total, resistido)
        const atributo = sistema.atributos.find((candidato) => candidato.id === teste.atributo)?.nome ?? teste.atributo
        // Dados 3D, E2: o teste do fim da vez vai como 'teste' de quem está preso (antes 'reacao' sem golpe: "Esquivou").
        testesDoFim.push(testeDeSair({ tokenId: sai.tokenId, atributo }, { d20, modificador, total, passou }, teste.cd, resistido === null ? null : { tokenId: tokenDeQuemPos ?? null, rolagem: resistido }))
        const contraQuem = resistido === null ? `CD ${teste.cd}` : textoDeQuemPos(resistido)
        textos.push(`${teste.selo.nome} em ${nomeDe(sai.tokenId)}: teste de ${atributo} ${d20} ${modificador < 0 ? '-' : '+'} ${Math.abs(modificador)} = ${total} contra ${contraQuem}, ${passou ? 'passou e saiu' : 'não passou'}`)
        tokenIds.add(sai.tokenId)
        if (passou) tirarSelos([teste.selo])
      }
      // D-2: um efeito para os testes do fim da vez (nada mais entra em `efeitos` dentro do laço: a ordem é a de antes).
      efeitos.push(...efeitosDosTestes('fimDaVez', testesDoFim))
      semOsLembretesDeSair(personagemId)
    }

    // ── Começo da vez de quem entra ──
    if (entra !== null && entra.personagemId !== null) {
      const personagemId = entra.personagemId
      for (const efeito of efeitosDaVez(novos.selos, entra.tokenId, 'comeco')) aplicarEfeito(entra, personagemId, efeito)
      // A chuva de fogo (mecânica 7, 15/12/2026) e as pedras do vulcão: quem começa a vez a céu aberto perde o "Dano a céu aberto" da cena.
      // A lava em que ela está (31/12/2026) vem depois, na linha dela.
      const doLugar = [mesa.danoDoCeu?.(sceneKey, entra.tokenId), { dano: mesa.danoDaLava?.(sceneKey, entra.tokenId) ?? 0, de: 'Lava' }]
      for (const daqui of doLugar) {
        if (daqui === undefined || daqui.dano <= 0) continue
        const { perdeu, segurou } = tirarVida(personagemId, entra.tokenId, daqui.dano, false, null)
        tokenIds.add(entra.tokenId)
        textos.push(`${daqui.de} em ${nomeDe(entra.tokenId)}: ${perdeu + segurou === 0 ? 'nada a tirar' : `-${perdeu} HP${segurou > 0 ? ` (o Escudo segura ${segurou})` : ''}`}`)
      }
      // D8: "Tentar sair" de cada selo que sai pagando, na vez dele (o jogador dono o vê na tira, o mestre na faixa).
      const antes = novos.combate?.[personagemId] ?? null
      const base = antes ?? combateVazio()
      const jaTem = new Set((base.lembretes ?? []).map((lembrete) => lembrete.chave))
      const lembretes = (novos.selos ?? [])
        .filter((selo) => selo.tokenId === entra.tokenId && selo.daPastilha !== true && saidasPagandoDe(selo).length > 0 && !jaTem.has(chaveDaSaida(selo.id)))
        .map((selo) => lembreteDaSaida(selo, novos.rodada))
      if (lembretes.length > 0) {
        const depois = { ...base, lembretes: [...(base.lembretes ?? []), ...lembretes] }
        partes.push({ tipo: 'combate', personagemId, antes, depois })
        novos = { ...novos, combate: { ...(novos.combate ?? {}), [personagemId]: depois } }
      }
    }

    if (partes.length === 0 && textos.length === 0) return []
    const atual = cenaDe(sceneKey) ?? cena
    if (textos.length === 0) {
      gravarCena(sceneKey, comMudanca(atual, novos, null))
      return partes
    }
    const danos = efeitos.filter((efeito) => efeito.tipo === 'dano')
    const rastreado = rastrear(sceneKey, novos, danos, partes)
    partes.push(...rastreado.partes)
    const caidos = semOsCaidos(mesa, sceneKey, rastreado.turnos)
    partes.push(...caidos.partes)
    const semCaidos = caidos.partes.length === 0 ? caidos.turnos : comBandosEmDia(caidos.turnos, nomeDoBandoNa(caidos.turnos, mesa.personagens()))
    const lembrados = lembrarDepoisDoDano(semCaidos)
    partes.push(...partesDosLembretes(lembrados))
    const linha = comMudanca(atual, lembrados.turnos, { tipo: danos.length > 0 ? 'dano' : 'acao', texto: `Condições na vez: ${textos.join(' · ')}${textoDosQueSairam(caidos.nomes)}`, autor: MESTRE, tokenIds: [...tokenIds], reversao: { tipo: 'composta', partes } })
    gravarCena(sceneKey, efeitos.length === 0 ? linha : { ...linha, efeitos: comEfeitos(atual.efeitos, efeitos) })
    if (danos.length > 0) avisarQuemCaiu(sceneKey, autor)
    return []
  }

  return { condicoesDaVez }
}
