import { useId } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { PecasDoEfeito } from '../../types/map'
import { NOME_DA_CURA_REDUZIDA } from '../../lib/batalha/condicoes'
import { resumoDoEfeitoDoItem } from '../../lib/batalha/mecanica/resumoDoItem'
import { dicaDaCondicaoDoItem } from '../../lib/condicoes/dicaDaPecaDoItem'
import { legadoDaPecaDoItem, pecaDoItemSoComACondicao, type PecaDoItemQuePoe } from '../../lib/condicoes/legado'
import type { PrazoDaCondicao } from '../../lib/condicoes/modelo'
import { condicaoDoSeletor, HabilidadeDoEditor, turnosDaCondicao, useCatalogoDoSeletor, type CatalogoDoSeletor } from '../batalha/editor/pecas/condicoesNoSeletor'
import { PedidoDaCondicaoNoBloco } from '../batalha/blocos/PilhasEForca'
import type { CondicaoDaPeca } from '../../lib/batalha/mecanica/pecas'
import { SeletorDeCondicao } from '../batalha/blocos/SeletorDeCondicao'
import { avisoDaPeca, MolduraDaPeca } from '../batalha/editor/pecas/MolduraDaPeca'
import { RegraDeAntes } from '../batalha/editor/pecas/RegraDeAntes'
import { entradaDaPeca } from '../batalha/editor/pecas/registro'
import type { MecanicaV1 } from '../../lib/batalha/mecanica/modelo'
import { DURACAO_DA_PECA_MAX, duracaoDoTexto, TURNOS_DA_PECA } from '../../lib/itens/modelo'
import {
  CASAS_DO_ITEM_MAX,
  danoExtraDobra,
  DURACOES_NO_EDITOR,
  mecanicaDoBloco,
  motivoDasPecasDeAtributo,
  NUMERO_DO_ITEM_MAX,
  pecaNovaDoItem,
  PECAS_DE,
  PECAS_POR_BLOCO_MAX,
  pecasCabemNaTela,
  pecasDoItemGuardadas,
  pecasDoItemLidas,
  ROTULO_DA_PECA,
  type DuracaoNoEditor,
  type OndeDaPeca,
  type PecaDeAtributo,
  type PecaDoItem,
} from '../../lib/itens/editorDoItem'
import { CampoInteiro } from '../batalha/blocos/controles'
import { CloseIcon } from '../icons'
import { CampoEscolha, Secao } from './campos'

/** As peças de um bloco ("Ao acertar" ou "Ao usar"), a mesma linguagem das técnicas. */
export function PecasDoBloco({
  onde,
  guardadas,
  item,
  condicoes,
  sistema,
  onMudar,
}: {
  onde: OndeDaPeca
  guardadas: PecasDoEfeito | undefined
  item: ItemDoCatalogo
  condicoes: readonly string[]
  sistema: SistemaDeRpg
  onMudar: (pecas: PecasDoEfeito | undefined) => void
}) {
  // Bug de 28/11/2026: o hook vem antes do retorno antecipado (o efeito que a tela não mostra), na mesma ordem a cada render.
  const catalogo = useCatalogoDoSeletor()
  const titulo = onde === 'uso' ? 'Ao usar' : 'Ao acertar'
  const sub = onde === 'uso' ? 'O que acontece com quem recebe.' : 'As mesmas peças das técnicas: condição com duração, dano extra, empurrão, atributos. Dano, ação e alcance não se repetem aqui.'
  const cabe = pecasCabemNaTela(guardadas)
  const pecas = pecasDoItemLidas(guardadas)
  const mecanica = mecanicaDoBloco(guardadas, onde)
  const motivoDoMotor = motivoDasPecasDeAtributo(guardadas, onde)
  const trocar = (lista: readonly PecaDoItem[]) => onMudar(pecasDoItemGuardadas(lista, onde, guardadas))
  const mudarUma = (indice: number, peca: PecaDoItem) => trocar(pecas.map((atual, i) => (i === indice ? peca : atual)))
  if (!cabe && guardadas !== undefined) {
    return (
      <Secao titulo={titulo} sub={sub}>
        <p className="lb-edi-nota">{resumoDoEfeitoDoItem({ mecanica: guardadas, gasta: 'um', onde: 'sempre' }, sistema)}</p>
        <p className="lb-field__hint">Este efeito tem peças que esta tela ainda não mostra. Para não perder nada, ele fica como está.</p>
      </Secao>
    )
  }
  const opcoesDeCondicao = (nome: string) => (condicoes.includes(nome) ? condicoes : [nome, ...condicoes]).map((valor) => ({ valor, rotulo: valor }))
  return (
    <Secao titulo={titulo} sub={sub}>
      {pecas.length === 0 ? (
        <p className="lb-edi-nota">{onde === 'uso' ? 'Nenhum efeito: usar não gasta, e o mestre narra o que acontece.' : 'Nenhum efeito extra. O dano já está em cima.'}</p>
      ) : (
        <ul className="lb-edi-pecas">
          {pecas.map((peca, indice) => {
            if (peca.tipo === 'status' || peca.tipo === 'diminui') {
              return (
                <li key={indice}>
                  <PecaDeAtributoDoItem peca={peca} mecanica={mecanica} onMudar={(nova) => mudarUma(indice, nova)} onTirar={() => trocar(pecas.filter((_, i) => i !== indice))} />
                </li>
              )
            }
            const dobra = danoExtraDobra(item, peca)
            return (
              <li key={indice} className="lb-edi-peca" data-erro={dobra ? '' : undefined}>
                <div className="lb-edi-peca__campos">
                  {peca.tipo === 'condicao' && <PecaCondicaoDoItem peca={peca} onde={onde} catalogo={catalogo} nomeDoItem={item.nome} onMudar={(nova) => mudarUma(indice, nova)} />}
                  {peca.tipo === 'dano' && <CampoInteiro rotulo="Mais dano extra" valor={peca.valor} minimo={1} maximo={NUMERO_DO_ITEM_MAX} onChange={(valor) => mudarUma(indice, { tipo: 'dano', valor })} />}
                  {peca.tipo === 'empurrar' && <CampoInteiro rotulo="O alvo é empurrado" valor={peca.casas} minimo={1} maximo={CASAS_DO_ITEM_MAX} depois={peca.casas === 1 ? 'casa para trás' : 'casas para trás'} onChange={(casas) => mudarUma(indice, { tipo: 'empurrar', casas })} />}
                  {peca.tipo === 'curar' && <CampoInteiro rotulo="Cura" valor={peca.fixo} minimo={1} maximo={NUMERO_DO_ITEM_MAX} depois="de vida" onChange={(fixo) => mudarUma(indice, { tipo: 'curar', fixo })} />}
                  {peca.tipo === 'tirar' && (
                    <CampoEscolha
                      rotulo="Tira"
                      valor={peca.nome ?? ''}
                      opcoes={[{ valor: '', rotulo: 'as condições ruins' }, ...opcoesDeCondicao(peca.nome ?? condicoes[0] ?? NOME_DA_CURA_REDUZIDA)]}
                      onMudar={(nome) => mudarUma(indice, { tipo: 'tirar', nome: nome === '' ? null : nome })}
                    />
                  )}
                </div>
                <button type="button" className="lb-iconbtn lb-iconbtn--sm" aria-label={`Tirar ${ROTULO_DA_PECA[peca.tipo]}`} onClick={() => trocar(pecas.filter((_, i) => i !== indice))}>
                  <CloseIcon size={14} />
                </button>
                {dobra && (
                  <p className="lb-edi-peca__erro" role="alert">
                    Repete o dano de cima ({peca.tipo === 'dano' ? peca.valor : ''}). Assim o dano contaria duas vezes, então esta peça fica fora até você mudar o número.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <div className="lb-edi-mais" role="group" aria-label="Pôr efeito">
        <span className="lb-label">+ Efeito:</span>
        {PECAS_DE[onde].map((tipo) => {
          // As peças das técnicas entram uma vez só no mesmo bloco (a mesma regra do leitor delas).
          const jaTem = (tipo === 'status' || tipo === 'diminui') && pecas.some((peca) => peca.tipo === tipo)
          return (
            <button key={tipo} type="button" className="lb-btn lb-btn--compact" disabled={pecas.length >= PECAS_POR_BLOCO_MAX || jaTem} onClick={() => trocar([...pecas, pecaNovaDoItem(tipo, condicoes)])}>
              {tipo === 'status' || tipo === 'diminui' ? entradaDaPeca(tipo).nome : ROTULO_DA_PECA[tipo]}
            </button>
          )
        })}
      </div>
      {motivoDoMotor !== null && (
        <p className="lb-field__error" role="alert">
          Assim a batalha não aplica o Muda atributo e o Diminui atributo ({motivoDoMotor}). Ajuste as peças antes de salvar.
        </p>
      )}
      {onde === 'acerto' && pecas.some((peca) => peca.tipo === 'empurrar') && <p className="lb-field__hint">O empurrão fica guardado; a mesa passa a mover o token quando a batalha ler os itens novos.</p>}
    </Secao>
  )
}

/** O prazo da condição no "Quanto tempo dura" do item (D6: o padrão é o dela); o item guarda até 10 turnos (`TURNOS_DA_PECA`) ou o fim da batalha. */
function duracaoDoItem(prazo: PrazoDaCondicao, antes: DuracaoNoEditor): DuracaoNoEditor {
  if (prazo.modo === 'ateTirar' || prazo.modo === 'batalha') return 'fim'
  const turnos = turnosDaCondicao(prazo, DURACAO_DA_PECA_MAX)
  return TURNOS_DA_PECA.find((opcao) => opcao === turnos) ?? antes
}

/** As peças de atributo não mexem no que mora fora delas (os usos por batalha, a reação): a mecânica do item fica como está. */
function semMudarAMecanica(): void {}

/**
 * Pedido de 27/11/2026 ("os itens eles conseguem dar e diminuir status?"): o Muda atributo e o Diminui
 * atributo no item com a MESMA moldura, o mesmo corpo (o componente do registro das técnicas) e o mesmo
 * aviso (`avisoDaPeca`) do editor de habilidades. `mecanica` = a do bloco, como a técnica passa a dela.
 */
function PecaDeAtributoDoItem({ peca, mecanica, onMudar, onTirar }: { peca: PecaDeAtributo; mecanica: MecanicaV1; onMudar: (peca: PecaDeAtributo) => void; onTirar: () => void }) {
  const aviso = avisoDaPeca(peca, mecanica)
  if (peca.tipo === 'status') {
    const entrada = entradaDaPeca('status')
    const Corpo = entrada.Componente
    return (
      <MolduraDaPeca entrada={entrada} aviso={aviso} onTirar={onTirar}>
        <Corpo peca={peca} mecanica={mecanica} aoMudar={onMudar} aoMudarAMecanica={semMudarAMecanica} />
      </MolduraDaPeca>
    )
  }
  const entrada = entradaDaPeca('diminui')
  const Corpo = entrada.Componente
  return (
    <MolduraDaPeca entrada={entrada} aviso={aviso} onTirar={onTirar}>
      <Corpo peca={peca} mecanica={mecanica} aoMudar={onMudar} aoMudarAMecanica={semMudarAMecanica} />
    </MolduraDaPeca>
  )
}

/** LC-3c (nº 5 no item): a peça do item como a condição de peça das técnicas (os turnos não contam no pedido). */
function condicaoDaPecaDoItem(peca: PecaDoItemQuePoe): CondicaoDaPeca {
  return { nome: peca.nome, turnos: typeof peca.duracao === 'number' ? peca.duracao : 1, ...(peca.pilhas === undefined ? {} : { pilhas: peca.pilhas }), ...(peca.forca === undefined ? {} : { forca: peca.forca }), ...(peca.ajuste === undefined ? {} : { ajuste: peca.ajuste }) }
}

/** A peça do item com o pedido novo (pilhas, força, ajuste) no lugar do de antes; o nome, a duração e o gatilho ficam. */
function pecaDoItemComOPedido(peca: PecaDoItemQuePoe, condicao: CondicaoDaPeca): PecaDoItemQuePoe {
  const { pilhas: _pilhas, forca: _forca, ajuste: _ajuste, ...sem } = peca
  return { ...sem, ...(condicao.pilhas === undefined ? {} : { pilhas: condicao.pilhas }), ...(condicao.forca === undefined ? {} : { forca: condicao.forca }), ...(condicao.ajuste === undefined ? {} : { ajuste: condicao.ajuste }) }
}

/**
 * A peça Condição do item (rework das condições, E7, D4 e D6): escolhe QUAL condição, do catálogo, e por
 * quanto tempo; a regra é da condição, com a frase curta dela. O `n` e o gatilho próprios de antes
 * continuam valendo e ficam à vista em "Regra própria (de antes)"; número novo se põe na condição.
 *
 * Pedido de 29/11: escolhe pelo seletor com as pastilhas (o do selo da técnica), sem o "Outro nome" nem o
 * "Nenhuma", como o `<select>` de antes; o nome guardado fora do catálogo fica no botão até escolherem outra. O
 * rótulo fica ao lado do seletor, e não em volta: dentro de um `<label>`, o clique numa linha do painel voltaria
 * ao botão e o abriria de novo.
 */
function PecaCondicaoDoItem({ peca, onde, catalogo, nomeDoItem, onMudar }: { peca: PecaDoItemQuePoe; onde: OndeDaPeca; catalogo: CatalogoDoSeletor; nomeDoItem: string; onMudar: (peca: PecaDoItemQuePoe) => void }) {
  const id = useId()
  const condicao = peca.nome.trim() === '' ? null : condicaoDoSeletor(catalogo, peca.nome)
  const dica = condicao === null ? 'Fora do catálogo: o mestre narra.' : dicaDaCondicaoDoItem(condicao.montada, peca.ajuste, catalogo.contexto)
  const legado = legadoDaPecaDoItem(peca, condicao === null ? null : condicao.regra)
  const naLista = catalogo.opcoes.find((opcao) => opcao.nome === peca.nome)
  return (
    <>
      <div className="lb-field">
        <label className="lb-label" htmlFor={id} id={`${id}-rotulo`}>
          {onde === 'uso' ? 'Quem recebe fica' : 'Quem é atingido fica'}
        </label>
        <SeletorDeCondicao
          id={id}
          rotuloId={`${id}-rotulo`}
          catalogo={catalogo}
          escolhida={naLista}
          propria={undefined}
          foraDaLista={peca.nome.trim() === '' ? undefined : peca.nome}
          onEscolher={(opcao) => {
            // A condição nova traz o prazo dela; o número de antes era da outra condição e sai; o gatilho de antes fica.
            onMudar({ tipo: 'condicao', nome: opcao.nome, duracao: duracaoDoItem(opcao.condicao.montada.prazo, peca.duracao), ...(peca.gatilho === undefined ? {} : { gatilho: peca.gatilho }) })
          }}
        />
      </div>
      <CampoEscolha
        rotulo="Quanto tempo dura"
        valor={String(peca.duracao)}
        opcoes={DURACOES_NO_EDITOR.map((opcao) => ({ valor: String(opcao.duracao), rotulo: opcao.rotulo }))}
        onMudar={(texto) => {
          // De 1 a 10 turnos (as opções de `DURACOES_NO_EDITOR`): o "4 turnos" não pode virar "até o fim da batalha".
          onMudar({ ...peca, duracao: duracaoDoTexto(texto) })
        }}
      />
      <span className="lb-field__hint">
        {dica}
      </span>
      {legado !== null && (
        <RegraDeAntes legado={legado} nome={peca.nome} catalogo={catalogo} onUsarSoACondicao={() => onMudar(pecaDoItemSoComACondicao(peca))} onVirou={(nome) => onMudar({ ...pecaDoItemSoComACondicao(peca), nome })} />
      )}
      {/* LC-3c (nº 5 no item): pilhas, força e "Ajustar só neste item", como na técnica; com a regra de antes (o `n`), só depois de resolvê-la (uma coisa, um lugar). */}
      {legado === null && condicao !== null && (
        <HabilidadeDoEditor value={{ nome: nomeDoItem, quemEdita: 'mestre' }}>
          <PedidoDaCondicaoNoBloco condicao={condicaoDaPecaDoItem(peca)} noItem onChange={(nova) => onMudar(pecaDoItemComOPedido(peca, nova))} />
        </HabilidadeDoEditor>
      )}
    </>
  )
}
