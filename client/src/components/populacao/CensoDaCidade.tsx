import { pessoaDoCenso } from '../../regras/populacao/censo'
import { TABELA_DOS_PADROES } from '../../regras/populacao/zonas'
import { quantosComNome } from '../../stores/aventura/seletores'
import { mapObjectKey, mapObjectOf } from '../../lib/mapObjects'
import { framePlace, goToMapObject } from '../../stores/mapObjectNavigation'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { Cidade, Consultado, Zona } from '../../types/populacao'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'
import { acharAFicha, balaoDoAchar, DICA_DO_ACHAR, DICA_DO_CENSO, SEM_CONSULTADOS, quantos } from './rotulosDaPopulacao'

/** Quem o grupo viu por último vem primeiro; empate, quem ganhou nome por último (a ordem do protótipo). */
function naOrdemDaMesa(consultados: readonly Consultado[]): Consultado[] {
  return [...consultados].sort((a, b) => b.vista - a.vista || b.desde - a.desde)
}

/** A lembrança mais nova da pessoa, com a sessão dela; vazia = nada a lembrar. */
function ultimaLembranca(consultado: Consultado): string {
  const nova = consultado.memorias.reduce<Consultado['memorias'][number] | null>((mais, m) => (mais === null || m.sessao >= mais.sessao ? m : mais), null)
  return nova === null || nova.texto.trim() === '' ? '' : `Lembra: ${nova.texto} (sessão ${nova.sessao})`
}

/**
 * A sala da cena aberta que segue a zona (a primeira, na ordem das áreas), com o nome dela. O consultado guarda só a
 * zona, não a sala: o Achar leva à sala da zona aqui. Nenhuma = `null` (o Achar fica cinza, com o motivo).
 */
function salaDaZonaNaCena(gente: MapData['gente'], regions: MapData['regions'], zonaId: string): { id: string; nome: string } | null {
  for (const area of gente ?? []) {
    if (area.zona !== zonaId) continue
    const sala = regions.find((r) => r.id === area.sala && r.room !== undefined)
    if (sala !== undefined) return { id: sala.id, nome: sala.room?.name || 'a sala' }
  }
  return null
}

function PessoaComNome({ cidade, zona, consultado }: { cidade: Cidade; zona: Zona; consultado: Consultado }) {
  // O nome é derivado na hora (semente + zona + n): nunca vem do arquivo. O ofício é o do dia da consulta.
  const pessoa = pessoaDoCenso(cidade, zona, consultado.n)
  const lembra = ultimaLembranca(consultado)
  const gente = useMapStore((s) => s.map.gente)
  const regions = useMapStore((s) => s.map.regions)
  const sala = salaDaZonaNaCena(gente, regions, zona.id)
  // Quem já virou ficha (População, fatia 3) se acha pela ficha; senão, pela sala da zona.
  const fichaId = useMapStore((s) => s.map.tokens.find((t) => t.censo?.zona === zona.id && t.censo.n === consultado.n && t.censo.semente === cidade.semente)?.id)
  const achar = (): void => {
    const ficha = fichaId === undefined ? null : mapObjectOf(useMapStore.getState().map, mapObjectKey('token', fichaId))
    if (ficha !== null) goToMapObject(ficha)
    else if (sala !== null) framePlace(sala.id)
  }
  return (
    <li className="pop-pessoa">
      <span className="pop-ponto" style={{ background: TABELA_DOS_PADROES[zona.padrao].roupa.paleta[0] }} aria-hidden="true" />
      <span className="pop-pessoa__txt">
        <b>{pessoa.nome}</b>
        <small>
          {consultado.oficio} · {zona.nome}
        </small>
        {lembra !== '' && <small className="pop-pessoa__lembra">{lembra}</small>}
      </span>
      {/* O Achar (parte 6, fatia e): a ficha dela, ou o "Enquadrar" da sala da zona nesta cena (seleciona, desliga o Seguir). */}
      <Botao
        tamanho="p"
        disabled={fichaId === undefined && sala === null}
        title={fichaId === undefined ? balaoDoAchar(sala?.nome ?? null, zona.nome) : acharAFicha(pessoa.primeiro)}
        aria-label={`Achar ${pessoa.primeiro} no mapa`}
        aria-describedby="pop-achar-dica"
        onClick={achar}
      >
        Achar
      </Botao>
    </li>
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
          <ul className="pop-pessoas" aria-label="Quem tem nome">
            {comNome.map(({ consultado, zona }) => (
              <PessoaComNome key={`${consultado.zona}:${consultado.n}`} cidade={cidade} zona={zona} consultado={consultado} />
            ))}
          </ul>
          <p className="gr-nota" id="pop-achar-dica">
            {DICA_DO_ACHAR}
          </p>
        </>
      )}
    </>
  )
}
