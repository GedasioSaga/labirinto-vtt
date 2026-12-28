/**
 * Os golpes sem resposta, da batalha One Piece (saiu de `batalha/golpe.ts`, Fase 3): o alvo que não respondeu vira "Não
 * reagiu" sozinho, na virada ou quando há golpes demais esperando.
 */
import type { AlvoDoGolpe, GolpeDaBatalha } from '../../../lib/batalha/combate'
import { efeitosDoLote, type TesteDaOrigem } from '../../../lib/batalha/efeitoDoTeste'
import { resolverAlvo, textosDoGolpe } from '../../../lib/batalha/golpe'
import { golpeComOAlvo } from '../../../lib/batalha/marca'
import { saidaDoPassar } from '../../../lib/batalha/reacao'
import { novoIdDeLinha, type Reversao } from '../../../lib/batalha/registro'
import type { TurnosDaCena } from '../../../lib/batalha/turnos'
import { MESTRE, type LinhaNova, comMudanca, type EfeitoNovo, comEfeitos, nomeDoTokenNa, linhaAtualizada, partesDosLembretes } from '../cena'
import { comOSelado } from '../selos'
import { acertoComMarca, danoNoAlvo, saidasDoDano } from './acertoNoAlvo'
import { comGolpe } from './listaDeGolpes'
import type { BaseDoGolpe } from './base'

/** Os golpes sem resposta presos ao núcleo da store e aos selos (o selo do golpe no acerto). */
export function criarGolpesSemResposta({ nucleo, fatiaDosSelos, paraAnular }: Pick<BaseDoGolpe, 'nucleo' | 'fatiaDosSelos' | 'paraAnular'>) {
  const { mesa, mesaDoRpg, cenaDe, gravarCena, avisarQuemCaiu, recusarAcao, lembrarDepoisDoDano, rastrear } = nucleo
  const { seloNoAcerto } = fatiaDosSelos

  /**
   * Conserto das fichas F1 (bug 2, regra P3 do grilling): o alvo que não
   * respondeu vira "Não reagiu" sozinho, como no botão Não reagir do mestre
   * (a marca, o dano na ficha, o selo do golpe). Uma linha "reacao" por golpe
   * diz quem não reagiu e por quê (`porque`); o Desfazer dela devolve o alvo à
   * espera e o dano à ficha (as mesmas partes da reação com técnica). `fecha`
   * escolhe os golpes, lidos da cena de agora. Devolve os ids das linhas
   * escritas, na ordem.
   */
  const fecharGolpesSemResposta = (sceneKey: string, fecha: (golpe: GolpeDaBatalha) => boolean, porque: string): string[] => {
    const ids = (cenaDe(sceneKey)?.turnos.golpes ?? []).filter(fecha).map((golpe) => golpe.id)
    const linhas: string[] = []
    for (const golpeId of ids) {
      const cena = cenaDe(sceneKey)
      const antes = cena?.turnos.golpes?.find((candidato) => candidato.id === golpeId)
      if (cena === undefined || antes === undefined) continue
      let golpe = antes
      let novos: TurnosDaCena = cena.turnos
      const partes: Reversao[] = []
      const efeitos: EfeitoNovo[] = []
      const resolvidos: AlvoDoGolpe[] = []
      const testesDoAcerto: TesteDaOrigem[] = []
      let recusou = false
      for (const esperando of antes.alvos) {
        if (esperando.danoFinal !== undefined) continue
        // Quem já rolou e não escolheu toma o "Passar" (o 1 natural continua crítico): esperar a virada não foge do dado.
        const saida = esperando.rolagem === undefined ? 'naoReagiu' : saidaDoPassar(esperando.rolagem.d20, esperando.rolagem.critaAte)
        const semResposta = resolverAlvo(golpe, esperando.tokenId, saida)
        const semMarca = semResposta.alvos.find((candidato) => candidato.tokenId === esperando.tokenId)
        if (semMarca === undefined) continue
        // R1: a marca antes do dano, como em toda reação.
        const acerto = acertoComMarca(mesa, novos, semResposta, semMarca, paraAnular(MESTRE, novos, sceneKey))
        novos = acerto.turnos
        golpe = golpeComOAlvo(semResposta, acerto.alvo)
        const feito = danoNoAlvo(mesa, acerto.alvo, golpe, MESTRE, novos.selos)
        // Bug 11: dano recusado = este golpe segue esperando (o dano dos outros alvos dele volta); a próxima virada tenta de novo.
        if (feito === 'recusada') {
          recusarAcao(sceneKey, cena, partes, MESTRE)
          recusou = true
          break
        }
        partes.push({ tipo: 'reacaoComTecnica', golpe, tokenId: esperando.tokenId, alvoAntes: esperando }, ...acerto.partes, ...feito.partes)
        efeitos.push(...acerto.efeitos)
        if (feito.efeito !== null) efeitos.push(feito.efeito)
        // Rework das condições (E3): o que sai com o dano, antes do selo novo do golpe.
        const saiuComODano = saidasDoDano(novos, golpe, acerto.alvo, nomeDoTokenNa(novos, mesa.personagens()))
        novos = saiuComODano.turnos
        partes.push(...saiuComODano.partes)
        const noAcerto = seloNoAcerto(sceneKey, novos, golpe, saiuComODano.alvo)
        testesDoAcerto.push(...noAcerto.testes)
        golpe = golpeComOAlvo(golpe, noAcerto.alvo)
        const selado = noAcerto.selado
        if (selado !== null) {
          partes.push(selado.parte)
          novos = comOSelado(novos, selado)
        }
        resolvidos.push(acerto.alvo)
      }
      if (recusou || resolvidos.length === 0) continue
      efeitos.push(...efeitosDoLote(testesDoAcerto))
      novos = { ...novos, golpes: comGolpe(novos.golpes, golpe) }
      // REQUISITOS B3: o golpe fechado e o dano, no rastro.
      const rastreado = rastrear(novos, efeitos, partes, [{ antes, depois: golpe }])
      partes.push(...rastreado.partes)
      novos = rastreado.turnos
      const lembrados = lembrarDepoisDoDano(novos)
      partes.push(...partesDosLembretes(lembrados))
      novos = lembrados.turnos
      const nomeDoToken = nomeDoTokenNa(cena.turnos, mesaDoRpg().personagens)
      const nomes = resolvidos.map((alvo) => nomeDoToken(alvo.tokenId))
      const quem = nomes.length === 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1] ?? ''}`
      // Kit magnético (E2): mais o que os acumuladores com "só em" ou teto fizeram ("Carga Magnética +1 (só nos golpes corpo a corpo)").
      const doAcumulador = rastreado.notas.length === 0 ? '' : ` (${rastreado.notas.join('; ')})`
      const texto = `${quem} não ${nomes.length === 1 ? 'reagiu' : 'reagiram'} ${porque} (${golpe.nome} de ${nomeDoToken(golpe.atacanteTokenId)})${doAcumulador}`
      const linhaId = novoIdDeLinha()
      const linha: LinhaNova = { id: linhaId, tipo: 'reacao', texto, tokenIds: [...new Set([golpe.atacanteTokenId, ...resolvidos.map((alvo) => alvo.tokenId)])], reversao: { tipo: 'composta', partes } }
      const personagemIds = resolvidos.flatMap((alvo) => (alvo.personagemId === null ? [] : [alvo.personagemId]))
      if (personagemIds.length > 0) linha.personagemIds = personagemIds
      // A ficha passa pela aventura no meio: grava sobre a cena de agora, com a ordem calculada daqui.
      const atual = cenaDe(sceneKey) ?? cena
      const comOGolpe = { ...atual, registro: linhaAtualizada(atual.registro, golpe.linhaId, textosDoGolpe(golpe, nomeDoToken), []) }
      gravarCena(sceneKey, { ...comMudanca(comOGolpe, novos, linha), efeitos: comEfeitos(atual.efeitos, efeitos) })
      avisarQuemCaiu(sceneKey, MESTRE)
      linhas.push(linhaId)
    }
    return linhas
  }

  return { fecharGolpesSemResposta }
}
