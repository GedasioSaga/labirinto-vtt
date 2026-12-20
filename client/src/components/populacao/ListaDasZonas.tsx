import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { TABELA_DOS_PADROES, valoresDaZona } from '../../regras/populacao/zonas'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import type { MudancaDaZona } from '../../stores/aventura/estadoDaPopulacao'
import { PADROES_DA_ZONA, type PadraoDaZona } from '../../types/mapa/epoca'
import { USOS_DA_ZONA, type Cidade, type UsoDaZona, type Zona } from '../../types/populacao'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoSeg } from '../grimorio/CampoSeg'
import { CampoSel, CampoTexto } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'
import { ChevronDownIcon } from '../icons'
import { GenteDaZona, OQueFazemDaZona } from './GenteDaZona'
import { ZonaNestaCena } from './ZonaNestaCena'
import { AVISO_DO_TETO_DE_ZONAS, DICA_DO_USO, NOME_DA_HORA, NOME_DO_FAZER, NOME_DO_PADRAO, NOME_DO_USO, SEM_ZONAS, ZONA_SEM_MORADORES, quantos, textoDaHora, textoDaSoma } from './rotulosDaPopulacao'

const OPCOES_DO_USO = USOS_DA_ZONA.map((uso) => ({ valor: uso, rotulo: NOME_DO_USO[uso] }))
const OPCOES_DO_PADRAO = PADROES_DA_ZONA.map((padrao) => ({ valor: padrao, rotulo: NOME_DO_PADRAO[padrao] }))
const PERIODOS = ['dia', 'tarde', 'noite'] as const
const LETRAS_DO_NOME = 60
const PASSO_DA_HORA = 10

/** A cor do ponto da zona: a primeira da roupa do padrão (o que o mapa vai vestir nela). */
export function corDoPadrao(padrao: PadraoDaZona): string {
  return TABELA_DOS_PADROES[padrao].roupa.paleta[0] ?? 'currentColor'
}

/**
 * Campo de nome que escreve na store a cada letra (com a `chave` que junta tudo num passo do desfazer). A store tira
 * o espaço do fim; o campo guarda o que foi digitado e só segue a store quando outra coisa mudou o nome (desfazer).
 */
export function CampoDoNome({ rotulo, valor, onChange }: { rotulo: string; valor: string; onChange: (nome: string) => void }) {
  const [rascunho, setRascunho] = useState(valor)
  const [visto, setVisto] = useState(valor)
  if (valor !== visto) {
    setVisto(valor)
    if (rascunho.trim() !== valor) setRascunho(valor)
  }
  return (
    <CampoTexto
      rotulo={rotulo}
      valor={rascunho}
      maxLength={LETRAS_DO_NOME}
      onChange={(nome) => {
        setRascunho(nome)
        onChange(nome)
      }}
    />
  )
}

/**
 * Apagar em dois cliques (como "Meus jeitos"): o primeiro pergunta na própria ficha, com o que vai junto; o foco vai
 * ao "Manter" e Esc desiste. Desistir devolve o foco ao botão de apagar.
 */
export function ApagarComConfirmacao({ rotulo, pergunta, onApagar }: { rotulo: string; pergunta: string; onApagar: () => void }) {
  const [perguntando, setPerguntando] = useState(false)
  const gatilho = useRef<HTMLButtonElement>(null)
  const manter = useRef<HTMLButtonElement>(null)
  const desistiu = useRef(false)
  useLayoutEffect(() => {
    if (perguntando) manter.current?.focus()
    else if (desistiu.current) gatilho.current?.focus()
    desistiu.current = false
  }, [perguntando])
  const desistir = () => {
    desistiu.current = true
    setPerguntando(false)
  }
  if (!perguntando) {
    return (
      <Botao ref={gatilho} variante="perigo" tamanho="p" onClick={() => setPerguntando(true)}>
        {rotulo}
      </Botao>
    )
  }
  const teclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key !== 'Escape') return
    evento.stopPropagation()
    desistir()
  }
  return (
    <div className="pop-confirma" role="group" aria-label={rotulo} onKeyDown={teclar}>
      <p className="pop-confirma__txt">{pergunta}</p>
      <Acoes>
        <Botao variante="perigo" tamanho="p" onClick={onApagar}>
          Apagar
        </Botao>
        <Botao ref={manter} tamanho="p" onClick={desistir}>
          Manter
        </Botao>
      </Acoes>
    </div>
  )
}

/**
 * O que a zona vale: uso, padrão, o que fazem, a % por hora e, desde a parte 6 (fatia b), a gente das salas dela (a
 * gente por sala, o liga, o senta, o susto e o balanço, em `GenteDaZona.tsx`), todos editáveis.
 */
function CorpoDaZona({ cidade, zona, id }: { cidade: Cidade; zona: Zona; id: string }) {
  const valores = valoresDaZona(zona)
  const hora = valores.porHora
  const editar = (mudanca: MudancaDaZona, chave?: string) => useAdventureStore.getState().editarZona(cidade.id, zona.id, mudanca, chave)
  const comNome = cidade.consultados.filter((c) => c.zona === zona.id).length
  const nome = zona.nome || NOME_DO_USO[zona.uso]
  return (
    <div className="pop-zona__corpo" id={id}>
      {zona.moradores === 0 && (
        <p className="pop-zona__vazia" role="note">
          {ZONA_SEM_MORADORES}
        </p>
      )}
      <CampoDoNome rotulo="Nome" valor={zona.nome} onChange={(n) => editar({ nome: n }, `zona:${zona.id}:nome`)} />
      <CampoSel rotulo="Uso" opcoes={OPCOES_DO_USO} valor={zona.uso} onChange={(uso) => editar({ uso })} />
      <Nota>{DICA_DO_USO[zona.uso]}</Nota>
      <CampoSeg rotulo="Padrão" opcoes={OPCOES_DO_PADRAO} valor={zona.padrao} onChange={(padrao) => editar({ padrao })} />
      <OQueFazemDaZona cidade={cidade} zona={zona} />
      <CampoLiga rotulo="Muda com a hora" ajuda="Desligada, a mesma gente o dia todo." ligado={hora.ligada} onChange={(ligada) => editar({ porHora: { ...hora, ligada } })} />
      {hora.ligada &&
        PERIODOS.map((p) => (
          <CampoFaixa
            key={p}
            rotulo={NOME_DA_HORA[p]}
            valor={hora[p]}
            min={0}
            max={100}
            passo={PASSO_DA_HORA}
            unidade="%"
            onChange={(v) => editar({ porHora: { ...hora, [p]: v } }, `zona:${zona.id}:hora:${p}`)}
          />
        ))}
      {zona.porHora !== undefined && <Nota ir={{ rotulo: 'Voltar à do uso', onClick: () => editar({ porHora: null }) }}>A % por hora é só desta zona.</Nota>}
      <GenteDaZona cidade={cidade} zona={zona} />
      <ZonaNestaCena zona={zona} />
      <ApagarComConfirmacao
        rotulo="Apagar zona"
        pergunta={`Apagar ${nome}? ${comNome > 0 ? `Leva junto ${quantos(comNome, 'pessoa com nome', 'pessoas com nome')}. ` : ''}Dá para desfazer.`}
        onApagar={() => useAdventureStore.getState().apagarZona(cidade.id, zona.id)}
      />
    </div>
  )
}

function ZonaDaLista({ cidade, zona, aberta, focar, onAlternar }: { cidade: Cidade; zona: Zona; aberta: boolean; focar: boolean; onAlternar: () => void }) {
  const corpoId = useId()
  const cabecalho = useRef<HTMLButtonElement>(null)
  const valores = valoresDaZona(zona)
  // "Abrir na População" (fatia c): a zona pedida chega aberta, com o foco no cabeçalho e rolada até a vista.
  useLayoutEffect(() => {
    if (!focar) return
    cabecalho.current?.focus()
    cabecalho.current?.scrollIntoView({ block: 'nearest' })
  }, [focar])
  return (
    <li className="pop-zona">
      <button ref={cabecalho} type="button" className="pop-zona__cab" aria-expanded={aberta} aria-controls={aberta ? corpoId : undefined} onClick={onAlternar}>
        <span className="pop-ponto" style={{ background: corDoPadrao(zona.padrao) }} aria-hidden="true" />
        <span className="pop-zona__txt">
          <b>{zona.nome || NOME_DO_USO[zona.uso]}</b>
          <small>
            {NOME_DO_USO[zona.uso]} · {NOME_DO_PADRAO[zona.padrao].toLowerCase()}
          </small>
          <small className="pop-zona__hora">
            {NOME_DO_FAZER[valores.fazer]} · {textoDaHora(valores.porHora)}
          </small>
        </span>
        <span className="pop-zona__num">
          {zona.moradores.toLocaleString('pt-BR')}
          <small>{zona.moradores === 1 ? 'morador' : 'moradores'}</small>
        </span>
        <span className="pop-zona__seta" aria-hidden="true">
          <ChevronDownIcon />
        </span>
      </button>
      {aberta && <CorpoDaZona cidade={cidade} zona={zona} id={corpoId} />}
    </li>
  )
}

/** A zona nova: nome, uso e padrão. Enter no nome cria; sem nome, a zona leva o nome do uso. */
function NovaZona({ cidadeId }: { cidadeId: string }) {
  const tituloId = useId()
  const [nome, setNome] = useState('')
  const [uso, setUso] = useState<UsoDaZona>('moradia')
  const [padrao, setPadrao] = useState<PadraoDaZona>('medio')
  const [noTeto, setNoTeto] = useState(false)
  const criar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    const id = useAdventureStore.getState().criarZona(cidadeId, { nome: nome.trim() === '' ? NOME_DO_USO[uso] : nome, uso, padrao })
    setNoTeto(id === null)
    if (id !== null) setNome('')
  }
  return (
    <form className="pop-nova" aria-labelledby={tituloId} onSubmit={criar}>
      <h4 className="pop-subtitulo" id={tituloId}>
        Zona nova
      </h4>
      <CampoTexto rotulo="Nome" valor={nome} onChange={setNome} placeholder={`Ex.: ${NOME_DO_USO[uso]}`} maxLength={LETRAS_DO_NOME} />
      <CampoSel rotulo="Uso" opcoes={OPCOES_DO_USO} valor={uso} onChange={setUso} />
      <Nota>{DICA_DO_USO[uso]}</Nota>
      <CampoSeg rotulo="Padrão" opcoes={OPCOES_DO_PADRAO} valor={padrao} onChange={setPadrao} />
      <Botao variante="latao" tamanho="p" tipo="submit">
        Criar zona
      </Botao>
      {noTeto && (
        <p className="gr-nota" role="status">
          {AVISO_DO_TETO_DE_ZONAS}
        </p>
      )}
    </form>
  )
}

/**
 * AS ZONAS DA CIDADE (B3): cada uma com uso, padrão, o que fazem, % por hora e o número de moradores dela; uma aberta
 * por vez para editar. Decisão do número (19/12, do Claude): a zona que nasce depois leva a parte que teria se a cidade
 * fosse repartida hoje, então a soma pode passar do total; a linha discreta diz quando difere (conta só na tela).
 */
export function ListaDasZonas({ cidade }: { cidade: Cidade }) {
  const [aberta, setAberta] = useState<string | null>(null)
  const [focada, setFocada] = useState<string | null>(null)
  const pedida = useLivroDoMestreStore((s) => s.zonaPedida)
  // A zona pedida pela sala ("Abrir na População", fatia c): esta cidade a abre e limpa o pedido.
  useEffect(() => {
    if (pedida === null || !cidade.zonas.some((z) => z.id === pedida)) return
    setAberta(pedida)
    setFocada(pedida)
    useLivroDoMestreStore.getState().zonaAtendida()
  }, [pedida, cidade.zonas])
  const soma = cidade.zonas.reduce((total, z) => total + z.moradores, 0)
  return (
    <>
      {cidade.zonas.length === 0 ? (
        <p className="pop-vazio">{SEM_ZONAS}</p>
      ) : (
        <ul className="pop-zonas" aria-label={`Zonas de ${cidade.nome || 'a cidade'}`}>
          {cidade.zonas.map((zona) => (
            <ZonaDaLista
              key={zona.id}
              cidade={cidade}
              zona={zona}
              aberta={aberta === zona.id}
              focar={focada === zona.id}
              onAlternar={() => {
                setFocada(null)
                setAberta((atual) => (atual === zona.id ? null : zona.id))
              }}
            />
          ))}
        </ul>
      )}
      {cidade.zonas.length > 0 && soma !== cidade.moradores && <p className="gr-nota pop-soma">{textoDaSoma(soma, cidade.moradores)}</p>}
      <NovaZona cidadeId={cidade.id} />
    </>
  )
}
