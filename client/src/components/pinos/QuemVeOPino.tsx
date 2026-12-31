/** MAIS ESCOLHAS, aba Quem vê: para quem o pino existe, como se acha, a tranca, o que sobra depois de usado e como a mesa está com ele agora. */
import { fraseDeQuem, fraseDoEstado } from '../../regras/pinos/leitura'
import { GRUPOS_DE_PINOS } from '../../regras/pinos/intencoes'
import { LEMBRETE_DO_PINO_MAX } from '../../regras/pinos/limites'
import { comoNovo } from '../../regras/pinos/mesa'
import { comModoDeQuemVe, comRegra, modoDeQuemVe } from '../../regras/pinos/mudar'
import { estadoDoMestre, grupoDoPino } from '../../regras/pinos/quemVe'
import type { Pin } from '../../types/map'
import { corDe, type MudarOPino } from './AparenciaDoPino'
import { Bloco, BotaoDePino, Escolha, Liga, Palavra } from './pecas'
import { usePessoasDaMesa } from './pessoas'

const COMO_ACHA: readonly (readonly [string, string])[] = [
  ['1', 'passar a 1 casa'],
  ['2', 'passar a 2 casas'],
  ['3', 'passar a 3 casas'],
  ['5', 'passar a 5 casas'],
  ['0', 'uma frase fizer aparecer'],
]
const TEXTO_MAX = 60

type Tranca = 'nao' | 'senha' | 'item'
const trancaDo = ({ regra, segredo }: Pin): Tranca => (regra?.pedeItem !== undefined ? 'item' : segredo !== undefined ? 'senha' : 'nao')

/** Uma tranca por vez. A palavra é a fechadura de sempre, no teclado; os volantes seguem na ficha de recursos. */
function comTranca(pin: Pin, tranca: Tranca): Pin {
  const base = comRegra(pin, { pedeItem: tranca === 'item' ? '' : undefined })
  return { ...base, segredo: tranca === 'senha' ? { resposta: '', forma: 'teclado' } : undefined }
}

export function QuemVeOPino({ pin, mudar }: { pin: Pin; mudar: MudarOPino }) {
  const { pessoas, nomeDe } = usePessoasDaMesa()
  const { regra, segredo } = pin
  const [modo, tranca, estado] = [modoDeQuemVe(pin), trancaDo(pin), estadoDoMestre(pin)]
  const soPara = regra?.soPara ?? []
  return (
    <>
      <p className="pn-resumo">
        {fraseDeQuem(pin, nomeDe)} <span>{fraseDoEstado(pin, nomeDe)}</span>
      </p>
      <Bloco nome="Este pino é para">
        <Escolha
          nome="Quem vê"
          valor={modo}
          opcoes={[
            ['todos', 'Todos'],
            ['alguns', 'Alguns'],
            ['tem', 'Quem tem…'],
            ['mestre', 'Só eu'],
          ]}
          aoMudar={(novo) => mudar((p) => comModoDeQuemVe(p, novo))}
        />
        {modo === 'alguns' &&
          (pessoas.length === 0 ? (
            <p className="pn-gr-nota">Nenhuma ficha de jogador nesta cena. Ponha uma no mapa e marque-a como de jogador.</p>
          ) : (
            <div className="pn-pessoas" style={{ flexWrap: 'wrap' }}>
              {pessoas.map(({ ficha, nome, cor }) => {
                const marcada = soPara.includes(ficha)
                return (
                  <button key={ficha} type="button" className="pn-pessoa" aria-pressed={marcada} style={corDe(cor)} onClick={() => mudar((p) => comRegra(p, { soPara: marcada ? soPara.filter((f) => f !== ficha) : [...soPara, ficha] }))}>
                    <span className="pn-pessoa__ficha">{nome.slice(0, 1)}</span>
                    {nome}
                  </button>
                )
              })}
            </div>
          ))}
        {modo === 'tem' && (
          <label className="pn-gr-campo">
            <span className="pn-gr-campo__rot">Uma perícia ou um item</span>
            <input className="pn-gr-texto" value={regra?.pedeTer ?? ''} maxLength={TEXTO_MAX} placeholder="Percepção, Chave de ferro…" aria-label="Perícia ou item" onChange={(e) => mudar((p) => comRegra(p, { pedeTer: e.target.value }), `pino-tem:${pin.id}`)} />
          </label>
        )}
      </Bloco>
      {modo === 'mestre' ? (
        <p className="pn-gr-nota">Nada deste pino sai do seu computador: nem o nome, nem o lugar.</p>
      ) : (
        <>
          <Bloco nome="Para achar">
            <Liga rotulo="Escondido até alguém achar" ligada={regra?.escondido !== undefined} aoMudar={(v) => mudar((p) => comRegra(p, { escondido: v ? { casas: 2 } : undefined }))} />
            {regra?.escondido !== undefined && (
              <div className="pn-frase__quando pn-frase__quando--solta">
                <span>Acha quem</span>
                <Palavra nome="Como se acha" valor={String(regra.escondido.casas)} opcoes={COMO_ACHA} aoMudar={(v) => mudar((p) => comRegra(p, { escondido: { casas: Number(v) } }))} />
              </div>
            )}
          </Bloco>
          <Bloco nome="Trancado">
            <Escolha
              nome="Tranca"
              valor={tranca}
              opcoes={[
                ['nao', 'Aberto'],
                ['senha', 'Pede uma palavra'],
                ['item', 'Pede um item'],
              ]}
              aoMudar={(nova) => mudar((p) => (trancaDo(p) === nova ? p : comTranca(p, nova)))}
            />
            {tranca === 'item' && (
              <input className="pn-gr-texto" value={regra?.pedeItem ?? ''} maxLength={TEXTO_MAX} placeholder="Chave de ferro" aria-label="Qual item" onChange={(e) => mudar((p) => comRegra(p, { pedeItem: e.target.value }), `pino-tranca:${pin.id}`)} />
            )}
            {tranca === 'senha' && segredo !== undefined && (
              <input className="pn-gr-texto" value={segredo.resposta} maxLength={TEXTO_MAX} placeholder="A palavra que abre" aria-label="Qual palavra" onChange={(e) => mudar((p) => (p.segredo === undefined ? p : { ...p, segredo: { ...p.segredo, resposta: e.target.value, aberta: undefined } }), `pino-tranca:${pin.id}`)} />
            )}
          </Bloco>
          <Bloco nome="Depois de usado">
            <Escolha
              nome="Depois"
              valor={regra?.depois ?? 'fica'}
              opcoes={[
                ['fica', 'Continua'],
                ['lembranca', 'Vira lembrança'],
                ['some', 'Some'],
              ]}
              aoMudar={(v) => mudar((p) => comRegra(p, { depois: v === 'fica' ? undefined : v }))}
            />
          </Bloco>
          <Bloco nome="Na mesa agora">
            <div className="pn-mesa-agora">
              {pessoas.map(({ ficha, nome, cor }) => (
                <div key={ficha} className="pn-mesa-agora__linha">
                  <span className="pn-pessoa__ficha" style={corDe(cor)}>
                    {nome.slice(0, 1)}
                  </span>
                  <span className="pn-fazer__nome">{nome}</span>
                  <span className="pn-mesa-agora__estado">
                    {estado.vistoPor.includes(ficha) ? 'abriu' : estado.achadoPor.includes(ficha) ? 'achou' : 'ainda não abriu'}
                    {pin.mesa?.notas?.[ficha] !== undefined && ` · anotou: “${pin.mesa.notas[ficha]}”`}
                  </span>
                </div>
              ))}
            </div>
            {(estado.usado || estado.vistoPor.length > 0 || estado.achadoPor.length > 0 || estado.resolvido) && (
              <BotaoDePino mini traco="repete" onClick={() => mudar(comoNovo)}>
                Voltar como se ninguém tivesse usado
              </BotaoDePino>
            )}
          </Bloco>
        </>
      )}
      <Bloco nome="Só para você">
        <label className="pn-gr-campo">
          <span className="pn-gr-campo__rot">Um lembrete que ninguém lê</span>
          <input
            className="pn-gr-texto"
            value={regra?.lembrete ?? ''}
            maxLength={LEMBRETE_DO_PINO_MAX}
            placeholder="Ex.: o rosto é o do dono do salão"
            aria-label="Lembrete seu"
            onChange={(e) => mudar((p) => comRegra(p, { lembrete: e.target.value === '' ? undefined : e.target.value }), `pino-lembrete:${pin.id}`)}
          />
        </label>
        <label className="pn-gr-campo">
          <span className="pn-gr-campo__rot">Camada de pinos</span>
          <select className="pn-gr-texto" value={grupoDoPino(pin)} aria-label="Camada de pinos" onChange={(e) => mudar((p) => comRegra(p, { grupo: GRUPOS_DE_PINOS.find(({ id }) => id === e.target.value)?.id }))}>
            {GRUPOS_DE_PINOS.map(({ id, nome }) => (
              <option key={id} value={id}>
                {nome}
              </option>
            ))}
          </select>
        </label>
        <Liga rotulo="Preso no lugar" ligada={pin.locked === true} aoMudar={(v) => mudar((p) => ({ ...p, locked: v ? true : undefined }))} ajuda="Não sai do lugar se você arrastar sem querer." />
      </Bloco>
    </>
  )
}
