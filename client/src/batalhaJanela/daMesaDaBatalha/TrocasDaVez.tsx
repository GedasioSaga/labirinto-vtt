import type { LadoDaMira } from '../../lib/batalha/area'
import { tirouVinte, trilhaDoContra } from '../trilhaDoContra'
import type { CliqueNoMapaDaMesa, ContraNoEspelho, PendenteNoEspelho } from '../tipos'
import { relogio, Relogio, Avatar } from './pecas'
import { type AoLancar, type AoMirar, EscolhaDoGolpe } from './EscolhaDoGolpe'

/**
 * AS TROCAS QUE SEGURAM A VEZ NA MESA (corte da Fase 3 de `MesaDaBatalha.tsx`): a reação que espera (o golpe, quem
 * reage, a régua do d20 e as respostas), os outros pedidos esperando e o contra-ataque (a escolha do golpe de quem
 * tirou 20, ou o abrir mão). Só desenham e devolvem a escolha; quem monta a mesa manda o pedido.
 */

/** A régua do d20 da reação, com os números deste golpe; `rolou` marca onde o dado caiu. Só aparece enquanto há reação. */
function Regua({ danos, rolou }: { danos: { critico: number; cheio: number; metade: number }; rolou: { d20: number; total: number } | null }) {
  const zona = (n: number) => (n === 1 ? 'c' : n >= 20 ? 'k' : n >= 15 ? 'e' : n >= 10 ? 'd' : 't')
  const casa = rolou === null ? null : rolou.d20 === 1 ? 1 : Math.max(1, Math.min(20, rolou.total))
  const zonaDoDado = casa === null ? null : zona(casa)
  const casas = Array.from({ length: 20 }, (_, indice) => indice + 1)
  const descricao = `Reação no d20. 1 natural: crítico, toma ${danos.critico}. Até 9: toma ${danos.cheio}. 10 ou mais: defende, toma ${danos.metade}. 15 ou mais: esquiva. 20 ou mais: contra-ataca.${rolou === null ? '' : ` Saiu ${rolou.d20}, total ${rolou.total}.`}`
  return (
    <div className="mb-regua" data-fim={zonaDoDado === null ? undefined : 'sim'} role="img" aria-label={descricao}>
      <div className="mb-regua__nums" aria-hidden="true">
        {casas.map((n) => (
          <span key={n}>{n === 1 || n === 10 || n === 15 || n === 20 ? n : ''}</span>
        ))}
      </div>
      <div className="mb-regua__trilho" aria-hidden="true">
        {casas.map((n) => (
          <i key={n} data-z={zona(n)} data-on={zonaDoDado === zona(n) ? 'sim' : undefined} data-marca={casa === n ? 'sim' : undefined}>
            {casa === n ? (rolou?.total ?? n) : ''}
          </i>
        ))}
      </div>
      <div className="mb-regua__zonas" aria-hidden="true">
        <span style={{ gridColumn: '2 / 10' }} data-on={zonaDoDado === 't' ? 'sim' : undefined}>
          <b>toma {danos.cheio}</b>2 a 9
        </span>
        <span style={{ gridColumn: '10 / 15' }} data-on={zonaDoDado === 'd' ? 'sim' : undefined}>
          <b>defende: {danos.metade}</b>10 ou mais
        </span>
        <span style={{ gridColumn: '15 / 20' }} data-on={zonaDoDado === 'e' ? 'sim' : undefined}>
          <b>esquiva</b>15 ou mais
        </span>
      </div>
      <div className="mb-regua__pontas" aria-hidden="true">
        <span data-on={zonaDoDado === 'c' ? 'sim' : undefined}>1 é crítico: toma {danos.critico}</span>
        <span data-on={zonaDoDado === 'k' ? 'sim' : undefined}>20 contra-ataca</span>
      </div>
    </div>
  )
}

/** A troca que espera: o golpe lançado, quem reage (com o tempo), a régua do d20 e as respostas do mestre. */
export function TrocaDaReacao({ item, agora, ocupado, desligado, onResponder }: { item: PendenteNoEspelho; agora: number; ocupado: boolean; desligado: boolean; onResponder: (chave: string) => void }) {
  const golpe = item.golpe
  const quem = golpe?.alvo ?? item.quem
  return (
    <div className="mb-troca" data-entra>
      {golpe !== null ? (
        <p className="mb-troca__golpe">
          <span>
            <b>{golpe.nome}</b> de {golpe.de} em {golpe.alvo}
          </span>
          {golpe.chega !== null && <span>chega {golpe.chega}</span>}
        </p>
      ) : (
        <p className="mb-troca__golpe">
          <span>
            <b>{item.titulo}</b>
          </span>
        </p>
      )}
      <div className="mb-espera">
        <p>{item.doMestre ? (golpe !== null ? `A reação de ${quem} é sua` : 'A resposta é sua') : golpe !== null ? `Esperando ${quem} reagir` : `Esperando ${item.quem}`}</p>
        {!item.doMestre && item.desde !== null && <Relogio desde={item.desde} agora={agora} rotulo="Tempo de espera" />}
      </div>
      {golpe?.rolou != null && (
        <p className="mb-troca__dado">
          <span className="mb-dado" data-pop>
            {golpe.rolou.d20}
          </span>
          Saiu {golpe.rolou.d20}, total {golpe.rolou.total}.
        </p>
      )}
      {item.nota !== null && <p className="mb-nota">{item.nota}</p>}
      {golpe?.danos != null && <Regua danos={golpe.danos} rolou={golpe.rolou} />}
      {item.respostas.length > 0 && (
        <div className="mb-troca__acoes">
          {item.respostas.map((resposta, indice) => (
            <button
              key={resposta.chave}
              type="button"
              className={indice === 0 && item.doMestre ? 'mb-bt' : 'mb-bt mb-bt--fantasma'}
              disabled={ocupado || desligado || resposta.bloqueio !== null}
              title={resposta.bloqueio ?? undefined}
              onClick={() => onResponder(resposta.chave)}
            >
              {resposta.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** O que espera e ficou para depois (o "Seguir sem esperar" ou a fila do Dragon Ball): uma linha por pedido, com as respostas. */
export function AindaEsperando({ itens, agora, ocupado, desligado, onResponder, titulo }: { itens: readonly PendenteNoEspelho[]; agora: number; ocupado: boolean; desligado: boolean; onResponder: (item: PendenteNoEspelho, chave: string) => void; titulo: string }) {
  if (itens.length === 0) return null
  return (
    <section className="mb-ainda" aria-label={titulo}>
      <h3>{titulo}</h3>
      <ul>
        {itens.map((item) => (
          <li key={item.id}>
            <span>
              {item.titulo}
              <small>
                {item.quem}
                {item.desde !== null && ` · ${relogio(item.desde, agora)}`}
              </small>
            </span>
            {item.ativa &&
              item.respostas.map((resposta) => (
                <button key={resposta.chave} type="button" className="mb-bt mb-bt--p mb-bt--fantasma" disabled={ocupado || desligado || resposta.bloqueio !== null} title={resposta.bloqueio ?? undefined} onClick={() => onResponder(item, resposta.chave)}>
                  {resposta.rotulo}
                </button>
              ))}
          </li>
        ))}
      </ul>
    </section>
  )
}

interface ContraProps {
  contra: ContraNoEspelho
  agora: number
  ocupado: boolean
  desligado: boolean
  menuDoMapa?: { aberto: boolean; onAlternar: () => void }
  onContra: AoLancar
  onAbrirMao: () => void
  onMira?: AoMirar
  ladoNoMapa: LadoDaMira | null
  cliqueNoMapa: CliqueNoMapaDaMesa | null
}

/** O contra-ataque: a única hora em que a ação não é de quem tem a vez. Quem tirou 20 escolhe o golpe; depois a vez volta. */
export function TrocaDoContra({ contra, agora, ocupado, desligado, menuDoMapa, onContra, onAbrirMao, onMira, ladoNoMapa, cliqueNoMapa }: ContraProps) {
  const passos = trilhaDoContra(contra)
  return (
    <div className="mb-troca" data-contra data-entra>
      <ol className="mb-trilha" aria-label="Ordem desta troca">
        <li data-e="feito">{passos[0]}</li>
        <li data-e="agora" aria-current="step">
          {passos[1]}
        </li>
        <li data-e="depois">{passos[2]}</li>
      </ol>
      <h3 className="mb-contra__titulo">Contra-ataque</h3>
      <div className="mb-contra__quem">
        <Avatar nome={contra.quem} cor={null} grande />
        <b>{contra.doMestre ? `${contra.quem} age agora` : `${contra.quem} escolhe o golpe`}</b>
        {/* L7g: o dado só no 20 na reação; o gatilho e a técnica que dá a ação não rolaram nada. */}
        {tirouVinte(contra) && (
          <span className="mb-dado" data-pop aria-label="Tirou 20 na reação">
            20
          </span>
        )}
      </div>
      {contra.doMestre ? (
        <>
          <EscolhaDoGolpe
            key={contra.golpeId}
            chave={`contra-${contra.golpeId}`}
            golpes={contra.golpes}
            alvos={contra.alvos}
            sugestao={{ golpe: null, alvo: contra.alvoSugerido }}
            verbo="Contra-atacar com"
            ocupado={ocupado}
            desligado={desligado}
            onLancar={onContra}
            menuDoMapa={menuDoMapa}
            onMira={onMira}
            ladoNoMapa={ladoNoMapa}
            cliqueNoMapa={cliqueNoMapa}
          />
          <div className="mb-troca__acoes">
            <button type="button" className="mb-bt mb-bt--fantasma" disabled={ocupado || desligado} onClick={onAbrirMao} title="O contra-ataque vira o movimento: arraste a ficha no mapa, se quiser.">
              Abrir mão (mover)
            </button>
          </div>
        </>
      ) : (
        <div className="mb-espera">
          <p className="mb-nota">A escolha do golpe é na tela do jogador. Depois a vez volta para {contra.de}.</p>
          {contra.desde !== null && <Relogio desde={contra.desde} agora={agora} rotulo="Tempo de espera" />}
        </div>
      )}
    </div>
  )
}
