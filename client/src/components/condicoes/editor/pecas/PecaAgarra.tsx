import { DANO_QUE_SOLTA_DE_PARTIDA, DANO_QUE_SOLTA_MAX, NOME_DO_SEGURA_MAX, SEGURA_DE_PARTIDA, type PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { Caixa, Frase, Nota, Numero, Texto, TextoCurto } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'

type PecaDoAgarra = PecaDaCondicaoDa<'agarra'>
type OpcaoDoAgarra = Exclude<keyof PecaDoAgarra, 'tipo'>

/** A peça sem uma opção (desligada). */
function semAOpcao(peca: PecaDoAgarra, opcao: OpcaoDoAgarra): PecaDoAgarra {
  const copia: PecaDoAgarra = { ...peca }
  delete copia[opcao]
  return copia
}

/**
 * AGARRÃO (pedidos do dono de 30/11/2026, partes 2, 4 e 5): o laço entre quem tem a condição e QUEM PÔS. Cada opção liga
 * e desliga sozinha (regra do dono: tudo personalizável): o "Segurando" em quem pôs (as duas ligadas: uma sai, a outra
 * sai), o arrastar ao andar, soltar ao cair e soltar com o dano forte num golpe só (com o número). A regra mora em
 * `lib/batalha/agarrao.ts`; o teste resistido (a Força contra a Força) é da saída, em "Como sai".
 */
export function PecaAgarra({ peca, aoMudar }: PropsDaPecaDaCondicao<'agarra'>) {
  return (
    <>
      <Frase>
        <Texto forte>Agarrão</Texto>
        <Texto>com quem pôs a condição</Texto>
      </Frase>
      <Frase>
        <Caixa rotulo="Quem pôs fica com a condição" marcado={peca.segura !== undefined} onChange={(marcado) => aoMudar(marcado ? { ...peca, segura: SEGURA_DE_PARTIDA } : semAOpcao(peca, 'segura'))} />
        {peca.segura !== undefined && (
          <>
            <TextoCurto rotulo="Nome da condição de quem pôs" valor={peca.segura} maximo={NOME_DO_SEGURA_MAX} placeholder={SEGURA_DE_PARTIDA} onChange={(nome) => aoMudar({ ...peca, segura: nome.trim() === '' ? SEGURA_DE_PARTIDA : nome })} />
            <Texto>(uma sai, a outra sai)</Texto>
          </>
        )}
      </Frase>
      <Frase>
        <Caixa rotulo="Quem pôs anda e arrasta junto" marcado={peca.arrasta === true} onChange={(marcado) => aoMudar(marcado ? { ...peca, arrasta: true } : semAOpcao(peca, 'arrasta'))} />
      </Frase>
      <Frase>
        <Caixa rotulo="Solta se quem pôs cair" marcado={peca.soltaAoCair === true} onChange={(marcado) => aoMudar(marcado ? { ...peca, soltaAoCair: true } : semAOpcao(peca, 'soltaAoCair'))} />
      </Frase>
      <Frase>
        <Caixa rotulo="Solta se quem pôs tomar" marcado={peca.soltaComDano !== undefined} onChange={(marcado) => aoMudar(marcado ? { ...peca, soltaComDano: DANO_QUE_SOLTA_DE_PARTIDA } : semAOpcao(peca, 'soltaComDano'))} />
        {peca.soltaComDano !== undefined && (
          <>
            <Numero rotulo="Dano que solta" valor={peca.soltaComDano} minimo={1} maximo={DANO_QUE_SOLTA_MAX} onChange={(soltaComDano) => aoMudar({ ...peca, soltaComDano })} />
            <Texto>ou mais de dano num golpe</Texto>
          </>
        )}
      </Frase>
      <Nota>Posta pelo mestre (sem quem pôs), nada disso vale. O arrastar vale na Arena; no mapa da aventura o mestre ainda move o agarrado à mão.</Nota>
    </>
  )
}
