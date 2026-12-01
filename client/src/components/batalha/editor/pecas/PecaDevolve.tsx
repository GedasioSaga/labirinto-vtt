import type { ReacaoDaMecanica } from '../../../../lib/batalha/mecanica/modelo'
import { devolveCombinavel, PORCENTO_DO_DEVOLVE_MAX, type DeOndeVolta, type PecaDevolve as Peca, type QuandoVolta } from '../../../../lib/batalha/mecanica/pecas'
import { Caixa, Escolher, Frase, Nota, Numero, Texto } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import { ATRIBUTOS_DAS_PECAS, type OpcaoDaPeca } from './vocabulario'

/** O "Defender segura" de partida, quando a técnica ainda não tem defesa (o `defende` do protótipo). */
const DEFENDE_DE_PARTIDA = 90
const SEM_SOMA = ''
const SOMAS: readonly OpcaoDaPeca<string>[] = [{ valor: SEM_SOMA, rotulo: 'nada' }, ...ATRIBUTOS_DAS_PECAS]

/** L3: como volta: o ÷ de antes, uma parte em %, ou o golpe fora da vez (o revide). */
type ComoVolta = 'divide' | 'porcento' | 'revida'
const COMO_VOLTA: readonly OpcaoDaPeca<ComoVolta>[] = [
  { valor: 'porcento', rotulo: 'uma parte (%)' },
  { valor: 'divide', rotulo: 'o que tomou ÷ N' },
  { valor: 'revida', rotulo: 'um golpe (revida)' },
]
const DE_ONDE: readonly OpcaoDaPeca<DeOndeVolta>[] = [
  { valor: 'golpe', rotulo: 'do golpe inteiro' },
  { valor: 'tomou', rotulo: 'do que tomou' },
  { valor: 'segurou', rotulo: 'do que a defesa segurou' },
]
type QuandoNaTela = QuandoVolta | 'sempre'
const QUANDO: readonly OpcaoDaPeca<QuandoNaTela>[] = [
  { valor: 'sempre', rotulo: 'sempre' },
  { valor: 'desviou', rotulo: 'só se desviar (a defesa anula)' },
  { valor: 'naoDesviou', rotulo: 'só se não desviar' },
]

/**
 * Quanto do golpe a defesa segura, lido da `reacao.defesa` (um lugar só: a peça não guarda cópia).
 * "Fica com X%" = segura 100 − X; anula = 100; nenhuma = 0. A rolagem não vira número: `null`.
 */
function quantoSegura(reacao: ReacaoDaMecanica | undefined): number | null {
  if (reacao === undefined) return DEFENDE_DE_PARTIDA
  switch (reacao.defesa.tipo) {
    case 'fica':
      return 100 - reacao.defesa.porcento
    case 'anula':
      return 100
    case 'nenhuma':
      return 0
    case 'rola':
      return null
  }
}

/** A defesa que segura `segura`% (o resto fica com quem reage). */
function defesaQueSegura(segura: number): ReacaoDaMecanica['defesa'] {
  if (segura >= 100) return { tipo: 'anula' }
  if (segura <= 0) return { tipo: 'nenhuma' }
  return { tipo: 'fica', porcento: 100 - segura }
}

function comoVolta(peca: Peca): ComoVolta {
  if (peca.revida === true) return 'revida'
  return peca.porcento === undefined ? 'divide' : 'porcento'
}

/** L3: a peça com o novo "como volta"; cada opção leva só o que é dela (o "de onde" fica com a parte em %). */
function comOComo(peca: Peca, como: ComoVolta): Peca {
  const { porcento, de, revida: _revida, comReacao, ...resto } = peca
  if (como === 'revida') return { ...resto, revida: true }
  if (como === 'divide') return resto
  return { ...resto, porcento: porcento ?? PORCENTO_DO_DEVOLVE_MAX, de: de ?? 'golpe', ...(comReacao === true ? { comReacao } : {}) }
}

/** L5f (DEV (a)): a parte em % volta como um golpe em quem bateu, que reage a ele; desligado, volta direto. */
function comAReacao(peca: Peca, liga: boolean): Peca {
  const { comReacao: _antes, ...resto } = peca
  return liga ? { ...resto, comReacao: true } : resto
}

function comOQuando(peca: Peca, quando: QuandoNaTela): Peca {
  const { quando: _antes, ...resto } = peca
  return quando === 'sempre' ? resto : { ...resto, quando }
}

/**
 * DEVOLVE O GOLPE (`corpoDevolve` do protótipo; só no lugar da reação): defende uma parte do golpe (a `reacao.defesa` da
 * mecânica) e devolve em quem bateu. L3 (o Devolve combinável): o que volta é uma parte em % do golpe inteiro, do que tomou
 * ou do que a defesa segurou, o ÷ de antes, ou um golpe fora da vez; e quando volta (sempre, só se desviar, só se não).
 * Com "duas saídas", quem reage escolhe na hora; a peça de antes (sem as opções novas) lê como sempre.
 */
export function PecaDevolve({ peca, mecanica, aoMudar, aoMudarAMecanica }: PropsDaPeca<'devolve'>) {
  const segura = quantoSegura(mecanica.reacao)
  const combinavel = devolveCombinavel(peca)
  const como = comoVolta(peca)
  const gravarDefesa = (novo: number) => {
    const reacao: ReacaoDaMecanica = mecanica.reacao === undefined ? { defesa: defesaQueSegura(novo) } : { ...mecanica.reacao, defesa: defesaQueSegura(novo) }
    aoMudarAMecanica({ ...mecanica, reacao })
  }
  const soma = <Escolher rotulo="Soma qual atributo" valor={peca.soma} opcoes={SOMAS} onChange={(nova) => aoMudar({ ...peca, soma: nova })} />
  return (
    <>
      <Frase>
        <Caixa
          rotulo={combinavel ? 'Duas saídas na hora: só defender, ou defender e devolver' : 'Duas saídas na hora: defender, ou tomar o golpe inteiro e devolver'}
          marcado={peca.escolha}
          onChange={(escolha) => aoMudar({ ...peca, escolha })}
        />
      </Frase>
      <Frase sub>
        <Texto forte>Defender</Texto>
        {segura === null ? (
          <Texto>rola a defesa como está na linha Reação</Texto>
        ) : (
          <>
            <Texto>segura</Texto>
            <Numero rotulo="Porcentagem defendida" valor={segura} minimo={0} maximo={100} onChange={gravarDefesa} />
            <Texto>% do golpe</Texto>
          </>
        )}
      </Frase>
      <Frase sub>
        <Texto forte>{peca.escolha ? (combinavel ? 'ou defender e devolver' : 'ou devolver') : 'E devolve'}</Texto>
        <Escolher rotulo="O que volta" valor={como} opcoes={COMO_VOLTA} onChange={(novo) => aoMudar(comOComo(peca, novo))} />
        {como === 'porcento' && (
          <>
            <Numero rotulo="Quanto volta (%)" valor={peca.porcento ?? PORCENTO_DO_DEVOLVE_MAX} minimo={1} maximo={PORCENTO_DO_DEVOLVE_MAX} onChange={(porcento) => aoMudar({ ...peca, porcento })} />
            <Texto>%</Texto>
            <Escolher rotulo="De onde volta" valor={peca.de ?? 'golpe'} opcoes={DE_ONDE} onChange={(de) => aoMudar({ ...peca, de })} />
            <Texto>mais</Texto>
            {soma}
          </>
        )}
        {como === 'divide' && (
          <>
            <Texto>÷</Texto>
            <Numero rotulo="Divide por" valor={peca.divide} minimo={1} maximo={20} onChange={(divide) => aoMudar({ ...peca, divide })} />
            <Texto>mais</Texto>
            {soma}
          </>
        )}
        <Texto>{como === 'revida' ? 'em quem bateu, fora da vez (ele reage ao golpe)' : 'em quem bateu'}</Texto>
      </Frase>
      {como === 'porcento' && (
        <Frase sub>
          <Caixa rotulo="Quem bateu reage: a parte volta como um golpe fora da vez" marcado={peca.comReacao === true} onChange={(liga) => aoMudar(comAReacao(peca, liga))} />
        </Frase>
      )}
      <Frase sub>
        <Texto forte>Quando volta</Texto>
        <Escolher rotulo="Quando volta" valor={peca.quando ?? 'sempre'} opcoes={QUANDO} onChange={(quando) => aoMudar(comOQuando(peca, quando))} />
      </Frase>
      {mecanica.reacao?.devolve !== undefined && <p className="lb-pc__alerta">A linha Reação ainda tem o devolver de antes: tire-o lá (Passar para a peça), senão a técnica fica inválida ao salvar.</p>}
      {mecanica.reacao === undefined && <Nota>A defesa mora na Reação da técnica: mudar o número aqui muda lá.</Nota>}
    </>
  )
}
