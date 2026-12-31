/** MAIS ESCOLHAS, aba O que acontece: os sete modelos e as frases do pino, com as palavras que se trocam. O motor é o da automação de sempre. */
import { useId, useMemo, useState, type ReactNode } from 'react'
import { SONS_DO_PINO } from '../../regras/automacao/limites'
import { nomeDaPorta } from '../../regras/mundoQueMuda'
import { FAZERES, IDS_DE_FAZER, IDS_DE_QUANDO, QUANDOS, fazerDo, fraseDoPino, idDeFraseLivre, listaDaFrase, oQueFalta, soUmaVez, type Fazer } from '../../regras/pinos/frases'
import { FRASES_DO_PINO_MAX } from '../../regras/pinos/limites'
import { MODELOS } from '../../regras/pinos/modelos'
import { comModelo, comRegra } from '../../regras/pinos/mudar'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { MapData, Pin } from '../../types/map'
import type { EfeitoDaAutomacao } from '../../types/mapa/automacao'
import type { FraseDoPino, QuandoDoPino } from '../../types/mapa/pinosDeIntencao'
import type { MudarOPino } from './AparenciaDoPino'
import { useNomesDaFrase } from './nomesDaFrase'
import { Bloco, BotaoDePino, BotaoDeTraco, Glifo, Liga, Palavra, Traco } from './pecas'

type NomesDoPino = ReturnType<typeof useNomesDaFrase>
/** O valor do som da biblioteca na escolha: os seis de fábrica têm o nome curto deles. */
const DA_BIBLIOTECA = 'biblioteca/'

const VERBO: Partial<Record<Fazer, string>> = { som: 'tocar', item: 'dar', porta: 'abrir', area: 'revelar', cena: 'levar para outra cena' }
const CASAS = [1, 2, 3, 4, 5, 6, 8, 10]
const MINUTOS = [1, 5, 10, 15, 20, 30, 45, 60, 90]
/** Os que cabem mais de uma vez na mesma frase. */
const REPETEM: ReadonlySet<Fazer> = new Set(['som', 'item', 'porta', 'area'])

type Opcoes = readonly (readonly [string, string])[]
const plural = (n: number, um: string): string => `${n} ${um}${n === 1 ? '' : 's'}`

/** As salas e as zonas ocultas da cena, para "ao entrar" e "revelar". */
function lugaresDo(map: MapData): Opcoes {
  const salas = map.regions.filter(({ room }) => room !== undefined && room !== null).map((r): readonly [string, string] => [r.id, `sala ${r.room?.name.trim() || 'sem nome'}`])
  const zonas = (map.concealZones ?? []).map((z): readonly [string, string] => [z.id, `zona ${z.name.trim() || 'oculta'}`])
  return [...salas, ...zonas]
}

function ValorDoQuando({ pin, frase, lugares, aoMudar }: { pin: Pin; frase: FraseDoPino; lugares: Opcoes; aoMudar: (quando: QuandoDoPino) => void }) {
  const pins = useMapStore((s) => s.map.pins)
  const { quando } = frase
  switch (quando.tipo) {
    case 'perto':
      return <Palavra nome="A que distância" valor={String(quando.casas)} opcoes={[['0', 'em cima dele'], ...CASAS.map((c): readonly [string, string] => [String(c), `a ${plural(c, 'casa')}`])]} aoMudar={(v) => aoMudar({ ...quando, casas: Number(v) })} />
    case 'entrar':
      return <Palavra nome="Qual área" valor={quando.area} opcoes={[['', 'escolha a área'], ...lugares]} aoMudar={(area) => aoMudar({ ...quando, area })} />
    case 'depois':
      return (
        <Palavra
          nome="Qual pino"
          valor={quando.pino}
          opcoes={[['', 'escolha o pino'], ...pins.filter(({ id }) => id !== pin.id).map((p): readonly [string, string] => [p.id, p.nome?.trim() || 'pino sem nome'])]}
          aoMudar={(pino) => aoMudar({ ...quando, pino })}
        />
      )
    case 'minutos':
      return <Palavra nome="Quantos minutos" valor={String(quando.minutos)} opcoes={MINUTOS.map((m) => [String(m), plural(m, 'minuto')])} aoMudar={(v) => aoMudar({ ...quando, minutos: Number(v) })} />
    case 'clicar':
    case 'ver':
    case 'mestre':
      return null
  }
}

function ValorDoFazer({ efeito, map, nomes, lugares, aoMudar }: { efeito: EfeitoDaAutomacao; map: MapData; nomes: NomesDoPino; lugares: Opcoes; aoMudar: (efeito: EfeitoDaAutomacao, chave?: string) => void }): ReactNode {
  switch (efeito.tipo) {
    case 'som':
      return (
        <Palavra
          nome="Qual som"
          valor={efeito.daBiblioteca === true ? `${DA_BIBLIOTECA}${efeito.valor}` : efeito.valor}
          opcoes={[
            ...Object.entries(SONS_DO_PINO),
            ...nomes.sons.map(({ id, nome }): readonly [string, string] => [`${DA_BIBLIOTECA}${id}`, `“${nome}”`]),
            // O som que saiu da biblioteca segue escrito na frase até o mestre trocar.
            ...(efeito.daBiblioteca === true && !nomes.sons.some(({ id }) => id === efeito.valor) ? [[`${DA_BIBLIOTECA}${efeito.valor}`, 'um som que saiu da biblioteca'] as const] : []),
          ]}
          aoMudar={(valor) => aoMudar(valor.startsWith(DA_BIBLIOTECA) ? { ...efeito, valor: valor.slice(DA_BIBLIOTECA.length), daBiblioteca: true } : { ...efeito, valor, daBiblioteca: undefined })}
        />
      )
    case 'darItem':
      return <ItemDaFrase efeito={efeito} itens={nomes.itens} aoMudar={(valor, itemId) => aoMudar({ ...efeito, valor, itemId }, 'item')} />
    case 'porta': {
      const portas = map.walls.filter(({ door }) => door !== null).map((w): readonly [string, string] => [w.id, nomeDaPorta(map, w).toLowerCase()])
      return <Palavra nome="Qual porta" valor={efeito.alvo} opcoes={[['', portas.length === 0 ? 'esta cena não tem porta' : 'escolha a porta'], ...portas]} aoMudar={(alvo) => aoMudar({ ...efeito, alvo })} />
    }
    case 'revelar':
      return <Palavra nome="Qual área" valor={efeito.alvo} opcoes={[['', 'escolha a área'], ...lugares]} aoMudar={(alvo) => aoMudar({ ...efeito, alvo })} />
    default:
      return null
  }
}

/** Um nome escrito na hora ou uma coisa do Acervo: escrever o nome de uma já a escolhe, com a imagem e a ficha dela. */
function ItemDaFrase({ efeito, itens, aoMudar }: { efeito: Extract<EfeitoDaAutomacao, { tipo: 'darItem' }>; itens: NomesDoPino['itens']; aoMudar: (valor: string, itemId: string | undefined) => void }) {
  const lista = useId()
  const doAcervo = efeito.itemId === undefined ? undefined : itens.find(({ id }) => id === efeito.itemId)
  return (
    <>
      <input
        className="pn-palavra pn-palavra--texto"
        aria-label="Nome do item"
        placeholder="nome, ou uma coisa do Acervo"
        list={lista}
        value={doAcervo?.nome ?? efeito.valor}
        onChange={(e) => aoMudar(e.target.value, itens.find(({ nome }) => nome === e.target.value)?.id)}
      />
      {doAcervo !== undefined && <small className="pn-gr-nota">do Acervo</small>}
      <datalist id={lista}>
        {itens.map(({ id, nome }) => (
          <option key={id} value={nome} />
        ))}
      </datalist>
    </>
  )
}

export interface FrasesDoPinoProps {
  pin: Pin
  mudar: MudarOPino
  /** Roda a frase com a sala aberta, ou mostra na Visão de jogador com ela fechada. Ausente = sem o botão. */
  aoExperimentar?: (pinId: string, fraseId: string) => void
  salaAberta: boolean
}

export function FrasesDoPino({ pin, mudar, aoExperimentar, salaAberta }: FrasesDoPinoProps) {
  const frases = pin.regra?.frases ?? []
  const [aberta, setAberta] = useState<string | null>(frases.length === 1 ? frases[0].id : null)
  const map = useMapStore((s) => s.map)
  const nomes = useNomesDaFrase()
  const lugares = useMemo(() => lugaresDo(map), [map])
  const trocar = (id: string, muda: (frase: FraseDoPino) => FraseDoPino, chave?: string): void =>
    mudar((p) => comRegra(p, { frases: (p.regra?.frases ?? []).map((f) => (f.id === id ? muda(f) : f)) }), chave === undefined ? undefined : `pino-frase:${pin.id}:${id}:${chave}`)
  const maisUma = (): void => {
    const id = idDeFraseLivre(frases)
    setAberta(id)
    mudar((p) => comRegra(p, { frases: [...(p.regra?.frases ?? []), { id, ligada: true, quando: { tipo: 'clicar' }, lista: listaDaFrase([FAZERES.cartao.novo]) }] }))
  }
  return (
    <>
      <Bloco nome="Começar de um modelo">
        <div className="pn-modelos">
          {MODELOS.map(({ id, nome, icone }) => (
            <button
              key={id}
              type="button"
              className="pn-modelo"
              onClick={() => {
                mudar((p) => comModelo(p, id))
                setAberta('f1')
                useToastStore.getState().push('info', `${nome}: as frases dele foram trocadas. Ctrl+Z volta.`)
              }}
            >
              <Glifo id={icone} />
              <span>{nome}</span>
            </button>
          ))}
        </div>
      </Bloco>
      <Bloco nome="As frases deste pino">
        {frases.length === 0 && <p className="pn-gr-nota">Nenhuma frase: o pino só fica ali. Escolha um modelo em cima ou escreva a primeira.</p>}
        {frases.map((frase) => (
          <Frase
            key={frase.id}
            pin={pin}
            frase={frase}
            map={map}
            nomes={nomes}
            lugares={lugares}
            aberta={aberta === frase.id}
            aoAbrir={() => setAberta(aberta === frase.id ? null : frase.id)}
            trocar={(muda, chave) => trocar(frase.id, muda, chave)}
            aoApagar={() => mudar((p) => comRegra(p, { frases: (p.regra?.frases ?? []).filter(({ id }) => id !== frase.id) }))}
            aoExperimentar={aoExperimentar}
            salaAberta={salaAberta}
          />
        ))}
        {frases.length < FRASES_DO_PINO_MAX && (
          <BotaoDePino mini traco="mais" onClick={maisUma}>
            Mais uma frase
          </BotaoDePino>
        )}
      </Bloco>
    </>
  )
}

interface FraseProps extends Omit<FrasesDoPinoProps, 'mudar'> {
  frase: FraseDoPino
  map: MapData
  nomes: NomesDoPino
  lugares: Opcoes
  aberta: boolean
  aoAbrir: () => void
  trocar: (muda: (frase: FraseDoPino) => FraseDoPino, chave?: string) => void
  aoApagar: () => void
}

function Frase({ pin, frase, map, nomes, lugares, aberta, aoAbrir, trocar, aoApagar, aoExperimentar, salaAberta }: FraseProps) {
  const falta = oQueFalta(frase, pin, map)
  const { efeitos } = frase.lista
  const usados = new Set(efeitos.map(fazerDo))
  const comEfeitos = (novos: EfeitoDaAutomacao[], chave?: string): void => trocar((f) => ({ ...f, lista: { ...f.lista, efeitos: novos } }), chave)
  return (
    <section className="pn-frase" data-ligada={frase.ligada ? '' : undefined} data-aberta={aberta}>
      <div className="pn-frase__topo">
        <button type="button" className="pn-frase__lida" aria-expanded={aberta} onClick={aoAbrir}>
          {fraseDoPino(frase, map, nomes)}
        </button>
        <button type="button" role="switch" className="pn-chavinha" aria-checked={frase.ligada} aria-label="Frase ligada" onClick={() => trocar((f) => ({ ...f, ligada: !f.ligada }))}>
          <span className="pn-gr-liga__trilho" />
        </button>
      </div>
      {falta !== null && frase.ligada && <p className="pn-frase__falta">{falta}</p>}
      {aberta && (
        <div className="pn-frase__miolo">
          <div className="pn-frase__quando">
            <span>Quando</span>
            <Palavra nome="Quando" valor={frase.quando.tipo} opcoes={IDS_DE_QUANDO.map((id) => [id, QUANDOS[id].nome])} aoMudar={(v) => trocar((f) => ({ ...f, quando: QUANDOS[IDS_DE_QUANDO.find((id) => id === v) ?? 'clicar'].novo }))} />
            <ValorDoQuando pin={pin} frase={frase} lugares={lugares} aoMudar={(quando) => trocar((f) => ({ ...f, quando }))} />
          </div>
          <ul className="pn-frase__lista">
            {efeitos.map((efeito, i) => {
              const fazer = fazerDo(efeito)
              const nome = fazer === null ? 'outra ação' : FAZERES[fazer].nome
              const trocarEste = (novo: EfeitoDaAutomacao, chave?: string): void => comEfeitos(efeitos.map((e, k) => (k === i ? novo : e)), chave)
              return (
                <li key={`${i}-${efeito.tipo}`} className="pn-fazer" data-ligado={efeito.ligado ? '' : undefined}>
                  <button type="button" role="switch" className="pn-fazer__liga" aria-checked={efeito.ligado} aria-label={nome} onClick={() => trocarEste({ ...efeito, ligado: !efeito.ligado })}>
                    {efeito.ligado && <Traco nome="certo" />}
                  </button>
                  {fazer !== null && <Glifo id={FAZERES[fazer].icone} />}
                  <span className="pn-fazer__frase">
                    <span>{(fazer === null ? undefined : VERBO[fazer]) ?? nome}</span>
                    <ValorDoFazer efeito={efeito} map={map} nomes={nomes} lugares={lugares} aoMudar={trocarEste} />
                  </span>
                  <BotaoDeTraco mini nome="Tirar da frase" traco="fechar" onClick={() => comEfeitos(efeitos.filter((_, k) => k !== i))} />
                </li>
              )
            })}
          </ul>
          <Palavra
            nome="Mais uma coisa"
            valor=""
            opcoes={[['', '+ e também…'], ...IDS_DE_FAZER.filter((id) => !usados.has(id) || REPETEM.has(id)).map((id): readonly [string, string] => [id, FAZERES[id].nome])]}
            aoMudar={(v) => {
              const id = IDS_DE_FAZER.find((outro) => outro === v)
              if (id !== undefined) comEfeitos([...efeitos, { ...FAZERES[id].novo }])
            }}
          />
          <div className="pn-frase__pe">
            <Liga rotulo="Só uma vez" ligada={soUmaVez(frase)} aoMudar={(v) => trocar((f) => ({ ...f, lista: { ...f.lista, deNovo: v ? 'nada' : 'repete' } }))} />
            <Liga rotulo="Para todos na cena" ligada={frase.paraTodos === true} aoMudar={(v) => trocar((f) => ({ ...f, paraTodos: v ? true : undefined }))} />
          </div>
          <div className="pn-frase__acoes">
            {aoExperimentar !== undefined && (
              <BotaoDePino mini traco="tocar" disabled={falta !== null || !frase.ligada || !efeitos.some(({ ligado }) => ligado)} onClick={() => aoExperimentar(pin.id, frase.id)}>
                {salaAberta ? 'Fazer agora' : 'Experimentar'}
              </BotaoDePino>
            )}
            <span className="pn-vao" />
            <BotaoDeTraco mini nome="Apagar a frase" traco="lixo" onClick={aoApagar} />
          </div>
        </div>
      )}
    </section>
  )
}
