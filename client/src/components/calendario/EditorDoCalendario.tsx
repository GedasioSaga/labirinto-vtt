import { useId, useState, type ReactNode } from 'react'
import { comHojeNaData, dataDoDia, textoDaData, textoDaHora } from '../../regras/calendario/data'
import { comMesAntes, comMesNoFim, comMesTrocado, semMes, type RascunhoDoCalendario } from '../../regras/calendario/editar'
import {
  ANO_DO_CALENDARIO,
  CICLO_DA_LUA,
  DIAS_DO_MES,
  lerCalendario,
  NASCER_DO_SOL,
  NOME_NO_CALENDARIO_MAX,
  POR_DO_SOL,
  SUFIXO_DO_ANO_MAX,
  TETO_DA_SEMANA,
  TETO_DE_ESTACOES,
  TETO_DE_LUAS,
  TETO_DE_MESES,
} from '../../regras/calendario/leitor'
import { comCheiaEm, comNovaEm, diasAteACheia, faseDaLua } from '../../regras/calendario/luas'
import { comModelo, MODELOS_DE_CALENDARIO, novaEstacao, novaLua, novoDiaDaSemana, novoMes } from '../../regras/calendario/modelos'
import type { CalendarioDaCampanha, EstacaoDoCalendario, LuaDoCalendario } from '../../regras/calendario/tipos'
import type { Faixa } from '../../regras/faixa'
import { Botao } from '../grimorio/Botao'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSel, CampoTexto } from '../grimorio/CampoTexto'
import { Dialogo } from '../grimorio/Dialogo'
import { ChevronUpIcon, CloseIcon } from '../icons'
import { DesenhoDaLua } from './DesenhoDaLua'
import { minutoDoCampo, minutoNoCampo } from './horaNoCampo'
import './calendario.css'

const SECOES = [
  { id: 'hoje', nome: 'Hoje' },
  { id: 'meses', nome: 'Meses' },
  { id: 'semana', nome: 'Semana' },
  { id: 'luas', nome: 'Luas' },
  { id: 'estacoes', nome: 'Estações' },
  { id: 'modelos', nome: 'Modelos prontos' },
] as const
type Secao = (typeof SECOES)[number]['id']

const PASSO_DO_SOL_MIN = 15

/** Troca um item da lista, ou o tira com `null`. */
function comItem<T>(lista: readonly T[], qual: number, novo: T | null): T[] {
  return lista.flatMap((item, i) => (i !== qual ? [item] : novo === null ? [] : [novo]))
}

/** O nome na linha, sem rótulo à vista: o cabeçalho da seção já diz o que é. */
function CampoDoNome({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange(valor: string): void }) {
  return <input className="gr-entrada" type="text" autoComplete="off" aria-label={rotulo} maxLength={NOME_NO_CALENDARIO_MAX} value={valor} onChange={(evento) => onChange(evento.target.value)} />
}

function CampoDaCor({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange(valor: string): void }) {
  return <input className="lb-cal__cor" type="color" aria-label={rotulo} title={rotulo} value={valor} onChange={(evento) => onChange(evento.target.value)} />
}

function BotaoDeTirar({ nome, disabled, onClick }: { nome: string; disabled?: boolean; onClick(): void }) {
  return (
    <Botao soIcone tamanho="p" aria-label={`Tirar ${nome}`} title={`Tirar ${nome}`} disabled={disabled} onClick={onClick}>
      <CloseIcon />
    </Botao>
  )
}

/** A hora do sol em minutos, num campo de hora do navegador: hora pela metade não muda nada. */
function CampoDoSol({ rotulo, faixa, valor, onChange }: { rotulo: string; faixa: Faixa; valor: number; onChange(valor: number): void }) {
  const id = useId()
  return (
    <div className="gr-campo">
      <label className="gr-campo__rot" htmlFor={id}>
        {rotulo}
      </label>
      <input
        id={id}
        className="gr-entrada"
        type="time"
        step={PASSO_DO_SOL_MIN * 60}
        min={minutoNoCampo(faixa.minimo)}
        max={minutoNoCampo(faixa.maximo)}
        value={minutoNoCampo(valor)}
        onChange={(evento) => {
          const minuto = minutoDoCampo(evento.target.value)
          if (minuto !== null) onChange(minuto)
        }}
      />
    </div>
  )
}

interface SecaoProps {
  rascunho: RascunhoDoCalendario
  /** O dia da agenda em que a mesa está: as luas contam por ele. */
  diaDaMesa: number
  onMudar(rascunho: RascunhoDoCalendario): void
}

function SecaoHoje({ rascunho, onMudar }: SecaoProps) {
  const { calendario, hoje } = rascunho
  const comHoje = (mudou: Partial<RascunhoDoCalendario['hoje']>) => onMudar({ ...rascunho, hoje: { ...hoje, ...mudou } })
  return (
    <>
      <p className="gr-nota">A data em que a mesa está agora. O começo da campanha se acerta sozinho.</p>
      <div className="lb-cal__duas">
        <CampoNum rotulo="Dia" valor={hoje.dia} min={1} max={calendario.meses[hoje.mes].dias} onChange={(dia) => comHoje({ dia })} />
        <CampoSel
          rotulo="Mês"
          opcoes={calendario.meses.map(({ nome }, i) => ({ valor: String(i), rotulo: nome === '' ? `Mês ${i + 1}` : nome }))}
          valor={String(hoje.mes)}
          onChange={(valor) => comHoje({ mes: Number(valor), dia: Math.min(hoje.dia, calendario.meses[Number(valor)].dias) })}
        />
        <CampoNum rotulo="Ano" valor={hoje.ano} min={ANO_DO_CALENDARIO.minimo} max={ANO_DO_CALENDARIO.maximo} onChange={(ano) => comHoje({ ano })} />
        <CampoTexto
          rotulo="Depois do ano"
          valor={(calendario.sufixoDoAno ?? '').trimStart()}
          maxLength={SUFIXO_DO_ANO_MAX - 1}
          placeholder="da Terceira Era"
          // O espaço entre o ano e o texto entra sozinho.
          onChange={(texto) => onMudar({ ...rascunho, calendario: { ...calendario, sufixoDoAno: ` ${texto.trimStart()}` } })}
        />
        {calendario.semana.length > 0 && (
          <CampoSel
            rotulo="Dia da semana"
            opcoes={calendario.semana.map((nome, i) => ({ valor: String(i), rotulo: nome === '' ? `Dia ${i + 1}` : nome }))}
            valor={String(Math.min(hoje.semana, calendario.semana.length - 1))}
            onChange={(valor) => comHoje({ semana: Number(valor) })}
          />
        )}
      </div>
    </>
  )
}

function SecaoMeses({ rascunho, onMudar }: SecaoProps) {
  const { meses } = rascunho.calendario
  return (
    <>
      <p className="gr-nota">
        {meses.length === 1 ? '1 mês' : `${meses.length} meses`}, {meses.reduce((soma, { dias }) => soma + dias, 0)} dias no ano. Festa que não é de mês nenhum entra como um mês curto.
      </p>
      <ol className="lb-cal__lista">
        {meses.map((mes, i) => (
          <li key={i} className="lb-cal__linha">
            <Botao soIcone tamanho="p" aria-label={`Subir ${mes.nome}`} title="Subir" disabled={i === 0} onClick={() => onMudar(comMesAntes(rascunho, i))}>
              <ChevronUpIcon />
            </Botao>
            <CampoDoNome rotulo={`Nome do ${i + 1}º mês`} valor={mes.nome} onChange={(nome) => onMudar(comMesTrocado(rascunho, i, { ...mes, nome }))} />
            <CampoNum rotulo="Dias" nome={`os dias de ${mes.nome}`} valor={mes.dias} min={DIAS_DO_MES.minimo} max={DIAS_DO_MES.maximo} onChange={(dias) => onMudar(comMesTrocado(rascunho, i, { ...mes, dias }))} />
            <BotaoDeTirar nome={mes.nome} disabled={meses.length === 1} onClick={() => onMudar(semMes(rascunho, i))} />
          </li>
        ))}
      </ol>
      <Botao disabled={meses.length >= TETO_DE_MESES} onClick={() => onMudar(comMesNoFim(rascunho, novoMes(rascunho.calendario)))}>
        Pôr um mês
      </Botao>
    </>
  )
}

function SecaoSemana({ rascunho, onMudar }: SecaoProps) {
  const { calendario } = rascunho
  const { semana } = calendario
  const comSemana = (nova: string[]) => onMudar({ ...rascunho, calendario: { ...calendario, semana: nova } })
  return (
    <>
      <p className="gr-nota">{semana.length === 0 ? 'Sem semana: a data sai só com o dia e o mês.' : `Semana de ${semana.length} ${semana.length === 1 ? 'dia' : 'dias'}, na ordem.`}</p>
      <ol className="lb-cal__lista lb-cal__lista--duas">
        {semana.map((dia, i) => (
          <li key={i} className="lb-cal__linha">
            <CampoDoNome rotulo={`${i + 1}º dia da semana`} valor={dia} onChange={(nome) => comSemana(comItem(semana, i, nome))} />
            <BotaoDeTirar nome={dia} onClick={() => comSemana(comItem(semana, i, null))} />
          </li>
        ))}
      </ol>
      <Botao disabled={semana.length >= TETO_DA_SEMANA} onClick={() => comSemana([...semana, novoDiaDaSemana(calendario)])}>
        Pôr um dia
      </Botao>
    </>
  )
}

function SecaoLuas({ rascunho, diaDaMesa, onMudar }: SecaoProps) {
  const { calendario } = rascunho
  const { luas } = calendario
  const comLuas = (novas: LuaDoCalendario[]) => onMudar({ ...rascunho, calendario: { ...calendario, luas: novas } })
  return (
    <>
      <p className="gr-nota">{luas.length === 0 ? 'Sem lua: a noite é sempre a mesma.' : 'A lua mais cheia clareia a noite das cenas externas.'}</p>
      <ul className="lb-cal__lista">
        {luas.map((lua, i) => {
          const comLua = (nova: LuaDoCalendario | null) => comLuas(comItem(luas, i, nova))
          const faltam = diasAteACheia(lua, diaDaMesa)
          return (
            <li key={lua.id} className="lb-cal__cartao">
              <div className="lb-cal__linha">
                <DesenhoDaLua className="lb-cal__lua" fase={faseDaLua(lua, diaDaMesa).nome} cor={lua.cor} />
                <CampoDoNome rotulo={`Nome da ${i + 1}ª lua`} valor={lua.nome} onChange={(nome) => comLua({ ...lua, nome })} />
                <CampoDaCor rotulo={`Cor da ${lua.nome}`} valor={lua.cor} onChange={(cor) => comLua({ ...lua, cor })} />
                <BotaoDeTirar nome={lua.nome} onClick={() => comLua(null)} />
              </div>
              <div className="lb-cal__duas">
                {/* A volta mais curta não pode deixar a lua fora dela: a próxima cheia é que manda. */}
                <CampoNum rotulo="Volta inteira" unidade="dias" valor={lua.ciclo} min={CICLO_DA_LUA.minimo} max={CICLO_DA_LUA.maximo} onChange={(ciclo) => comLua(comCheiaEm({ ...lua, ciclo }, diaDaMesa, Math.min(faltam, ciclo - 1)))} />
                <CampoNum rotulo="Próxima cheia" unidade={faltam === 0 ? 'hoje' : 'dias'} valor={faltam} min={0} max={lua.ciclo - 1} onChange={(dias) => comLua(comCheiaEm(lua, diaDaMesa, dias))} />
              </div>
            </li>
          )
        })}
      </ul>
      <Botao disabled={luas.length >= TETO_DE_LUAS} onClick={() => comLuas([...luas, comNovaEm(novaLua(calendario), diaDaMesa)])}>
        Pôr uma lua
      </Botao>
    </>
  )
}

function SecaoEstacoes({ rascunho, onMudar }: SecaoProps) {
  const { calendario } = rascunho
  const { estacoes, meses } = calendario
  const comEstacoes = (novas: EstacaoDoCalendario[]) => onMudar({ ...rascunho, calendario: { ...calendario, estacoes: novas } })
  return (
    <>
      <p className="gr-nota">{estacoes.length === 0 ? `Sem estações: o sol nasce às ${textoDaHora(NASCER_DO_SOL.padrao)} e se põe às ${textoDaHora(POR_DO_SOL.padrao)}.` : 'Cada estação tem o seu nascer e o seu pôr do sol: verão comprido, inverno curto.'}</p>
      <ul className="lb-cal__lista">
        {estacoes.map((estacao, i) => {
          const comEstacao = (nova: EstacaoDoCalendario | null) => comEstacoes(comItem(estacoes, i, nova))
          return (
            <li key={i} className="lb-cal__cartao">
              <div className="lb-cal__linha">
                <CampoDaCor rotulo={`Cor de ${estacao.nome}`} valor={estacao.cor} onChange={(cor) => comEstacao({ ...estacao, cor })} />
                <CampoDoNome rotulo={`Nome da ${i + 1}ª estação`} valor={estacao.nome} onChange={(nome) => comEstacao({ ...estacao, nome })} />
                <BotaoDeTirar nome={estacao.nome} onClick={() => comEstacao(null)} />
              </div>
              <div className="lb-cal__quatro">
                <CampoNum rotulo="Começa no dia" valor={estacao.dia} min={1} max={meses[estacao.mes].dias} onChange={(dia) => comEstacao({ ...estacao, dia })} />
                <CampoSel
                  rotulo="do mês"
                  opcoes={meses.map(({ nome }, m) => ({ valor: String(m), rotulo: nome === '' ? `Mês ${m + 1}` : nome }))}
                  valor={String(estacao.mes)}
                  onChange={(valor) => comEstacao({ ...estacao, mes: Number(valor), dia: Math.min(estacao.dia, meses[Number(valor)].dias) })}
                />
                <CampoDoSol rotulo="Sol nasce" faixa={NASCER_DO_SOL} valor={estacao.nascer} onChange={(nascer) => comEstacao({ ...estacao, nascer })} />
                <CampoDoSol rotulo="Sol se põe" faixa={POR_DO_SOL} valor={estacao.por} onChange={(por) => comEstacao({ ...estacao, por })} />
              </div>
            </li>
          )
        })}
      </ul>
      <Botao disabled={estacoes.length >= TETO_DE_ESTACOES} onClick={() => comEstacoes([...estacoes, novaEstacao(calendario)])}>
        Pôr uma estação
      </Botao>
    </>
  )
}

function SecaoModelos({ rascunho, diaDaMesa, onMudar }: SecaoProps) {
  return (
    <>
      <p className="gr-nota">Troca meses, semana, luas e estações pelos do modelo. Só vale quando você guardar.</p>
      <ul className="lb-cal__lista">
        {MODELOS_DE_CALENDARIO.map((modelo) => (
          <li key={modelo.id}>
            <button
              type="button"
              className="lb-cal__modelo"
              onClick={() => {
                const calendario = comModelo(rascunho.calendario, modelo)
                const { ano, mes, dia, semana } = calendario.inicio
                onMudar({ calendario: { ...calendario, luas: calendario.luas.map((lua) => comNovaEm(lua, diaDaMesa)) }, hoje: { ano, mes, dia, semana } })
              }}
            >
              <b>{modelo.nome}</b>
              <span>{modelo.resumo}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

const CORPO_DA_SECAO: Readonly<Record<Secao, (props: SecaoProps) => ReactNode>> = {
  hoje: SecaoHoje,
  meses: SecaoMeses,
  semana: SecaoSemana,
  luas: SecaoLuas,
  estacoes: SecaoEstacoes,
  modelos: SecaoModelos,
}

/** O calendário do rascunho como vai ao disco: a mesma leitura do arquivo tira a linha sem nome e acerta o que passou da faixa. */
function prontoParaGuardar({ calendario, hoje }: RascunhoDoCalendario, diaDaMesa: number): CalendarioDaCampanha | undefined {
  const lido = lerCalendario(calendario)
  if (lido === undefined || lido.meses.length !== calendario.meses.length) return undefined
  return comHojeNaData(lido, diaDaMesa, { ...hoje, semana: Math.min(hoje.semana, Math.max(0, lido.semana.length - 1)) })
}

export interface EditorDoCalendarioProps {
  aberto: boolean
  calendario: CalendarioDaCampanha
  diaDaMesa: number
  onGuardar(calendario: CalendarioDaCampanha): void
  onApagar(): void
  onFechar(): void
}

/**
 * EDITAR O CALENDÁRIO: um rascunho com seis seções. Nada muda na mesa até "Guardar"; trocar de modelo por engano se desfaz com
 * "Cancelar". A data de hoje fica parada enquanto os meses mudam, e quem anda é o começo da campanha.
 */
export function EditorDoCalendario({ aberto, onFechar, ...resto }: EditorDoCalendarioProps) {
  // Um rascunho por abertura: na saída a janela ainda está montada, e reabrir ali traria de volta o que o "Cancelar" jogou fora.
  const [abertura, setAbertura] = useState({ aberto, vez: 0 })
  if (abertura.aberto !== aberto) setAbertura({ aberto, vez: aberto ? abertura.vez + 1 : abertura.vez })
  return (
    <Dialogo aberto={aberto} titulo="Calendário da campanha" descricao="Os meses, a semana, as luas e as estações do seu mundo." classe="lb-cal" onFechar={onFechar}>
      <Rascunho key={abertura.vez} onFechar={onFechar} {...resto} />
    </Dialogo>
  )
}

function Rascunho({ calendario, diaDaMesa, onGuardar, onApagar, onFechar }: Omit<EditorDoCalendarioProps, 'aberto'>) {
  const [rascunho, setRascunho] = useState<RascunhoDoCalendario>(() => {
    const { ano, mes, dia, semana } = dataDoDia(calendario, diaDaMesa)
    return { calendario, hoje: { ano, mes, dia, semana: semana ?? 0 } }
  })
  const [secao, setSecao] = useState<Secao>('hoje')
  const [apagando, setApagando] = useState(false)
  const pronto = prontoParaGuardar(rascunho, diaDaMesa)
  const Corpo = CORPO_DA_SECAO[secao]
  return (
    <>
      <div className="gr-dlg-duas">
        <nav className="gr-nav-vertical" aria-label="Partes do calendário">
          {SECOES.map(({ id, nome }) => (
            <button key={id} type="button" aria-current={id === secao} onClick={() => setSecao(id)}>
              {nome}
            </button>
          ))}
        </nav>
        <div className="lb-cal__secao" data-gr-foco="">
          <Corpo rascunho={rascunho} diaDaMesa={diaDaMesa} onMudar={setRascunho} />
        </div>
      </div>
      <div className="lb-cal__pe">
        <p className="lb-cal__resultado" role="status">
          {pronto === undefined ? 'Todo mês precisa de um nome.' : `Hoje: ${textoDaData(pronto, diaDaMesa)}`}
        </p>
        <div className="gr-acoes">
          {apagando ? (
            <>
              <Botao variante="perigo" onClick={onApagar}>
                Apagar mesmo
              </Botao>
              <Botao variante="fantasma" onClick={() => setApagando(false)}>
                Não apagar
              </Botao>
            </>
          ) : (
            <Botao variante="fantasma" title="A agenda volta ao Dia N e aos quatro apitos. Os eventos ficam." onClick={() => setApagando(true)}>
              Apagar calendário
            </Botao>
          )}
          <span className="lb-cal__vao" />
          <Botao variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primario"
            disabled={pronto === undefined}
            onClick={() => {
              if (pronto !== undefined) onGuardar(pronto)
            }}
          >
            Guardar
          </Botao>
        </div>
      </div>
    </>
  )
}
