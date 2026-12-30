import { pessoaDoCenso } from '../../regras/populacao/censo'
import { oficioNaTela } from '../../regras/populacao/oficioNoGenero'
import { TABELA_DOS_PADROES } from '../../regras/populacao/zonas'
import { quantosComNome } from '../../stores/aventura/seletores'
import type { OndeEsta } from '../../regras/populacao/ondeEsta'
import type { Cidade, Consultado, Zona } from '../../types/populacao'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'
import { irAteOLugar, useOndeCadaUmEsta } from './ondeEstao'
import { acharAFicha, acharNaRua, acharOMorador, balaoDoAchar, DICA_DO_ACHAR, DICA_DO_CENSO, SEM_CONSULTADOS, quantos } from './rotulosDaPopulacao'

/** Quem o grupo viu por último vem primeiro; empate, quem ganhou nome por último (a ordem do protótipo). */
function naOrdemDaMesa(consultados: readonly Consultado[]): Consultado[] {
  return [...consultados].sort((a, b) => b.vista - a.vista || b.desde - a.desde)
}

/** A lembrança mais nova da pessoa, com a sessão dela; vazia = nada a lembrar. */
function ultimaLembranca(consultado: Consultado): string {
  const nova = consultado.memorias.reduce<Consultado['memorias'][number] | null>((mais, m) => (mais === null || m.sessao >= mais.sessao ? m : mais), null)
  return nova === null || nova.texto.trim() === '' ? '' : `Lembra: ${nova.texto} (sessão ${nova.sessao})`
}

/** Aonde o Achar leva, ou por que está cinza. */
function balao(onde: OndeEsta | null, primeiro: string, zona: Zona): string {
  const destino = onde?.destino ?? null
  if (onde === null || destino === null) return balaoDoAchar(null, zona.nome)
  if (destino.tipo === 'ficha') return acharAFicha(primeiro)
  if (destino.tipo === 'morador') return acharOMorador(primeiro)
  if (destino.tipo === 'rua') return acharNaRua(zona.nome)
  return balaoDoAchar((onde.lugar.tipo === 'sala' ? onde.lugar.nome : '') || 'a sala', zona.nome)
}

function PessoaComNome({ cidade, zona, consultado, onde }: { cidade: Cidade; zona: Zona; consultado: Consultado; onde: OndeEsta | null }) {
  // O nome é derivado na hora (semente + zona + n): nunca vem do arquivo. O ofício é o do dia da consulta.
  const pessoa = pessoaDoCenso(cidade, zona, consultado.n)
  const lembra = ultimaLembranca(consultado)
  return (
    <li className="pop-pessoa">
      <span className="pop-ponto" style={{ background: TABELA_DOS_PADROES[zona.padrao].roupa.paleta[0] }} aria-hidden="true" />
      <span className="pop-pessoa__txt">
        <b>{pessoa.nome}</b>
        <small>
          {oficioNaTela(pessoa)} · {zona.nome}
        </small>
        {lembra !== '' && <small className="pop-pessoa__lembra">{lembra}</small>}
      </span>
      {/* O Achar (parte 6, fatia e) usa a conta da lista "Onde cada um está": a ficha dela, onde ela anda, ou a sala da zona (B8). */}
      <Botao
        tamanho="p"
        disabled={onde === null || onde.destino === null}
        title={balao(onde, pessoa.primeiro, zona)}
        aria-label={`Achar ${pessoa.primeiro} no mapa`}
        aria-describedby="pop-achar-dica"
        onClick={() => onde !== null && irAteOLugar(onde)}
      >
        Achar
      </Botao>
    </li>
  )
}

/** A lista, com o lugar de cada um agora. À parte para a conta do lugar só rodar quando há alguém com nome. */
function QuemTemNome({ cidade, comNome }: { cidade: Cidade; comNome: readonly { consultado: Consultado; zona: Zona }[] }) {
  const { pessoas } = useOndeCadaUmEsta(cidade)
  const ondeEsta = new Map(pessoas.map((p) => [p.chave, p.onde]))
  return (
    <ul className="pop-pessoas" aria-label="Quem tem nome">
      {comNome.map(({ consultado, zona }) => {
        const chave = `${consultado.zona}:${consultado.n}`
        return <PessoaComNome key={chave} cidade={cidade} zona={zona} consultado={consultado} onde={ondeEsta.get(chave) ?? null} />
      })}
    </ul>
  )
}

/**
 * O CENSO DA CIDADE (B3): o total, quantos têm nome e a lista de quem o grupo já conheceu, com o Achar. Só lê: quem
 * consulta é o "Falo com aquele ali" (B7).
 */
export function CensoDaCidade({ cidade }: { cidade: Cidade }) {
  const zonaPorId = new Map(cidade.zonas.map((z) => [z.id, z]))
  const comNome = naOrdemDaMesa(cidade.consultados).flatMap((c) => {
    const zona = zonaPorId.get(c.zona)
    return zona === undefined ? [] : [{ consultado: c, zona }]
  })
  return (
    <>
      <p className="pop-conta">
        <b>{quantos(cidade.moradores, 'morador', 'moradores')}</b>
        {/* O "·" do plano vira a quebra: no livro estreito, o ponto ficava sozinho no começo da segunda linha. */}
        <span>{quantosComNome(cidade)} com nome</span>
      </p>
      <Nota>{DICA_DO_CENSO}</Nota>
      {comNome.length === 0 ? (
        <p className="pop-vazio">{SEM_CONSULTADOS}</p>
      ) : (
        <>
          <QuemTemNome cidade={cidade} comNome={comNome} />
          <p className="gr-nota" id="pop-achar-dica">
            {DICA_DO_ACHAR}
          </p>
        </>
      )}
    </>
  )
}
