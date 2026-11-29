import { DANO_MAX, NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX } from '../../../lib/batalha/combate'
import { CASAS_DO_MOVER_MAX } from '../../../lib/batalha/mecanica/pecas'
import { TESTE_DO_TIPO_DE_PARTIDA, type MoverDaMecanica, type TesteDoTipo } from '../../../lib/batalha/mecanica/modelo'
import type { FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import { CampoDaCd } from './BlocoDoTeste'
import { CampoInteiro, Escolha, Marcar, Texto, type Opcao } from './controles'
import { PedidoDaCondicaoNoBloco } from './PilhasEForca'

/**
 * Kit magnético (docs/design/kit-magnetico/PLANO.md E3): o efeito Mover no bloco "O que deixa": quem anda (o alvo, ou
 * quem usa até o alvo), puxa ou empurra, quantas casas, o teste do alvo (sempre contra deslocamento), o dano ao bater
 * em parede ou ficha e a condição que o puxado ganha ao chegar colado. A mesma peça que o motor executa
 * (`stores/batalha/selos.ts`, `moverNoAcerto`) e que o resumo escreve (`fraseDoMover`).
 */

export type MoverDaPeca = { tipo: 'mover' } & MoverDaMecanica

type QuemAnda = MoverDaMecanica['quem'] | 'puxa' | 'empurra'

const QUEM_ANDA: readonly Opcao<QuemAnda>[] = [
  { valor: 'puxa', rotulo: 'Puxa o alvo (para perto de quem usa)' },
  { valor: 'empurra', rotulo: 'Empurra o alvo (para longe)' },
  { valor: 'quemUsa', rotulo: 'Quem usa anda até o alvo' },
]

/** O Mover de partida: puxa 1 casa, sem teste. */
export const MOVER_DE_PARTIDA: MoverDaPeca = { tipo: 'mover', quem: 'alvo', rumo: 'perto', casas: 1 }

/** O dano ao bater de partida (o do kit: 10). */
const COLISAO_DE_PARTIDA = 10

/** O Mover com a escolha "quem anda" trocada; quem usa não tem teste nem condição ao chegar (a leitura recusaria). */
function comQuemAnda(mover: MoverDaPeca, quem: QuemAnda): MoverDaPeca {
  if (quem === 'quemUsa') return { tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: mover.casas, ...(mover.colisao === undefined ? {} : { colisao: mover.colisao }) }
  const rumo = quem === 'puxa' ? 'perto' : 'longe'
  const { aoChegarColado, ...semCondicao } = mover
  return { ...(rumo === 'perto' ? mover : semCondicao), quem: 'alvo', rumo, ...(rumo === 'perto' && aoChegarColado !== undefined ? { aoChegarColado } : {}) }
}

export function PecasDoMover({ mover, ficha, onChange }: { mover: MoverDaPeca; ficha: FichaDaPrevia; onChange: (mover: MoverDaPeca) => void }) {
  const quem: QuemAnda = mover.quem === 'quemUsa' ? 'quemUsa' : mover.rumo === 'perto' ? 'puxa' : 'empurra'
  const atributos = ficha.sistema.atributos
  const teste = mover.teste
  const trocarTeste = (novo: TesteDoTipo | undefined) => {
    const { teste: _antes, ...semTeste } = mover
    onChange(novo === undefined ? semTeste : { ...semTeste, teste: novo })
  }
  // Kit magnético (item I): a CD por número ou fórmula (a da fruta, com os valores da ficha); a da Concentração fica à parte.
  const cdDeUmValor = teste === undefined || 'porCarga' in teste.cd ? null : teste.cd
  const condicao = mover.aoChegarColado
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo">
      <Escolha<QuemAnda> legenda="Quem anda" opcoes={QUEM_ANDA} valor={quem} onChange={(novo) => onChange(comQuemAnda(mover, novo))} />
      <CampoInteiro rotulo="Até" valor={mover.casas} minimo={1} maximo={CASAS_DO_MOVER_MAX} depois={mover.casas === 1 ? 'casa' : 'casas'} onChange={(casas) => onChange({ ...mover, casas })} />
      {mover.quem === 'alvo' && (
        <Marcar
          rotulo="Com teste: o alvo testa para não ser movido (contra deslocamento)"
          marcado={teste !== undefined}
          bloqueio={teste === undefined && atributos.length === 0 ? 'O sistema da ficha não tem atributos para testar.' : null}
          onChange={(sim) => trocarTeste(sim ? { atributo: atributos.some((atributo) => atributo.id === TESTE_DO_TIPO_DE_PARTIDA.atributo) ? TESTE_DO_TIPO_DE_PARTIDA.atributo : (atributos[0]?.id ?? TESTE_DO_TIPO_DE_PARTIDA.atributo), cd: TESTE_DO_TIPO_DE_PARTIDA.cd } : undefined)}
        />
      )}
      {mover.quem === 'alvo' && teste !== undefined && (
        <>
          <Escolha legenda="O alvo testa" opcoes={atributos.map((atributo) => ({ valor: atributo.id, rotulo: atributo.nome }))} valor={teste.atributo} onChange={(atributo) => trocarTeste({ ...teste, atributo })} />
          {cdDeUmValor === null ? (
            <p className="lb-field__hint">A CD deste teste muda com a Concentração: o editor mostra só a CD de um valor.</p>
          ) : (
            <CampoDaCd rotulo="Contra CD" numero={cdDeUmValor} ficha={ficha} onChange={(cd) => trocarTeste({ ...teste, cd })} />
          )}
        </>
      )}
      <Marcar
        rotulo="Dano ao bater em parede ou ficha (em cada um)"
        marcado={mover.colisao !== undefined}
        onChange={(sim) => {
          const { colisao: _antes, ...semColisao } = mover
          onChange(sim ? { ...semColisao, colisao: COLISAO_DE_PARTIDA } : semColisao)
        }}
      />
      {mover.colisao !== undefined && <CampoInteiro rotulo="Dano" valor={mover.colisao} minimo={1} maximo={DANO_MAX} depois="em quem anda e em quem é batido" onChange={(colisao) => onChange({ ...mover, colisao })} />}
      {mover.quem === 'alvo' && mover.rumo === 'perto' && (
        <Marcar
          rotulo="Chegando colado, o alvo fica com uma condição"
          marcado={mover.aoChegarColado !== undefined}
          onChange={(sim) => {
            const { aoChegarColado: _antes, ...semCondicao } = mover
            onChange(sim ? { ...semCondicao, aoChegarColado: { nome: 'Puxado', turnos: 1 } } : semCondicao)
          }}
        />
      )}
      {condicao !== undefined && (
        <>
          <Texto rotulo="Condição" valor={condicao.nome} maximo={NOME_DO_SELO_MAX} placeholder="Ex.: Puxado" onChange={(nome) => onChange({ ...mover, aoChegarColado: { nome, turnos: condicao.turnos } })} />
          {/* Os turnos mudam só os turnos: o pedido (pilhas, força, só o nome) fica. */}
          <CampoInteiro rotulo="Por" valor={condicao.turnos} minimo={1} maximo={TURNOS_DO_SELO_MAX} depois="turnos dele" onChange={(turnos) => onChange({ ...mover, aoChegarColado: { ...condicao, turnos } })} />
          <PedidoDaCondicaoNoBloco condicao={condicao} onChange={(aoChegarColado) => onChange({ ...mover, aoChegarColado })} />
        </>
      )}
      <p className="lb-field__hint">
        {mover.quem === 'quemUsa'
          ? 'Quem usa anda casa por casa até o alvo, sem atravessar parede nem ficha, e não gasta os blocos da vez. Sem mapa (Arena, treino), o registro avisa e o mestre move.'
          : 'O app move a ficha casa por casa (na diagonal quando estão na diagonal), parando antes de parede, ficha ou borda. Sem mapa (Arena, treino), o registro avisa e o mestre move.'}
      </p>
    </div>
  )
}
