/**
 * O TRABALHADOR: roda fora da página para ela nunca travar. Um deles ergue o mundo, acha caminhos e corta a folha da
 * jogadora; os outros pintam os azulejos. É o mesmo arquivo para todos; quem decide o papel é a tarefa.
 *
 * `self` e `postMessage` são os do worker: o tsconfig só traz a lib DOM, e as chamadas usadas aqui têm a mesma forma nos dois.
 */
import { MINIATURA_ALTURA_PX, MINIATURA_LARGURA_PX, MINIATURA_SUPERAMOSTRA, QUALIDADE_DO_WEBP } from '../lib/medidasDaMiniatura'
import { ALT, LARG } from '../regras/mundo/base'
import { acharCaminho, porQueNaoVai } from '../regras/mundo/caminhos'
import { chaoDoGrupo } from '../regras/mundo/conhecido'
import { folhaDaJogadora, mundoDaFolha } from '../regras/mundo/folha'
import { folhaDoFio, folhaParaOFio } from '../regras/mundo/folhaNoFio'
import { erguerMundo, fazerMundo, lembrar, mundoDeAntes, vestirMundo } from '../regras/mundo/mundo'
import type { Lembranca, Mundo, ReceitaDoMundo } from '../regras/mundo/tipos'
import { criarPapelEmBranco, papelDaBeira } from './papelEmBranco'
import { novaTela, pincelDe } from './pintor/cores'
import { criarPintor } from './pintor/pintor'
import type { Azulejo, NomeDaTarefa, Pedido, Resposta, Tarefas } from './trabalho'

const GUARDADOS = 2
const pintor = criarPintor(), erguidos: { chave: string; mundo: Mundo }[] = []
let cena = -1, antes: { chave: string; mundo: Lembranca } | null = null

const chaveLimpa = (r: ReceitaDoMundo): string => JSON.stringify([r.semente, r.escolhas])
/** O mundo sem desenho serve a todos os traços seguintes: só o primeiro deles paga a conta. */
function doMundoLimpo(r: ReceitaDoMundo): Lembranca {
  const chave = chaveLimpa(r)
  if (antes?.chave !== chave) antes = { chave, mundo: mundoDeAntes(r) }
  return antes.mundo
}
/** Os últimos mundos ficam guardados: desfazer e refazer voltam na hora. */
function mundoPronto(receita: ReceitaDoMundo): Mundo {
  const gestos = receita.gestos ?? [], chave = JSON.stringify([receita.semente, receita.escolhas, gestos]), i = erguidos.findIndex((e) => e.chave === chave)
  const e = i >= 0 ? erguidos.splice(i, 1)[0] : { chave, mundo: erguerMundo(receita, gestos.length ? doMundoLimpo(receita) : null) }
  // O mundo que acabou de nascer sem desenho já é o de antes do primeiro traço: guardá-lo poupa erguê-lo outra vez.
  if (i < 0 && !gestos.length) antes = { chave: chaveLimpa(receita), mundo: lembrar(vestirMundo(e.mundo)) }
  erguidos.unshift(e)
  erguidos.length = Math.min(erguidos.length, GUARDADOS)
  return vestirMundo(e.mundo, receita.ajustes)
}

interface Feito<T extends NomeDaTarefa> { volta: Tarefas[T]['volta']; leva?: Transferable[] }
const comoAzulejo = (tela: OffscreenCanvas): { volta: Azulejo; leva: Transferable[] } => { const imagem = tela.transferToImageBitmap(); return { volta: { imagem }, leva: [imagem] } }
const TAREFAS: { [T in NomeDaTarefa]: (manda: Tarefas[T]['manda']) => Feito<T> | Promise<Feito<T>> } = {
  mundo: ({ receita }) => ({ volta: mundoPronto(receita) }),
  caminhos: ({ receita, a, b, modos }) => {
    const mundo = mundoPronto(receita), volta: Tarefas['caminhos']['volta'] = { achados: {}, porQue: {} }
    for (const m of modos) { const pts = acharCaminho(mundo, mundo, a, b, m); volta.achados[m] = pts; if (!pts) volta.porQue[m] = porQueNaoVai(mundo, a, b, m) }
    return { volta }
  },
  folha: async ({ receita, conhecido, ...resto }) => { const mundo = mundoPronto(receita); return { volta: await folhaParaOFio(folhaDaJogadora(mundo, { ...resto, chao: chaoDoGrupo(mundo, { conhecido: conhecido && [...conhecido] }) })) } },
  desdobrar: async ({ fio }) => {
    const f = await folhaDoFio(fio), brasoes: Record<number, string> = {}
    f.reinos.forEach((r, i) => { if (r.brasao) brasoes[i] = r.brasao })
    return { volta: { mundo: mundoDaFolha(f), estilo: f.estilo, ligas: f.ligas, brasoes } }
  },
  letras: async ({ enderecos }) => {
    const { fonts } = self as unknown as { fonts: FontFaceSet } // no worker a lista de letras mora no próprio `self`, e a lib DOM só a conhece em `document`
    await Promise.all(Object.entries(enderecos).map(async ([nome, url]) => { fonts.add(await new FontFace(nome, `url(${url})`).load()) }))
    return { volta: null }
  },
  cena: (c) => {
    if (c.mundo) pintor.trocarMundo(c.mundo, c.soNomes)
    pintor.trocarEstilo(c.estilo, c.ligas, c.fotos)
    cena = c.cena
    return { volta: null }
  },
  azulejo: (p) => (p.cena === cena ? comoAzulejo(pintor.pintar(p.x, p.y, p.lado, p.lado, p.nivel, p.escala)) : { volta: null }),
  pecas: (p) => (p.cena === cena ? comoAzulejo(pintor.folhaDasPecas(p.escala, p.noPapel)) : { volta: null }),
  rotulos: (p) => ({ volta: p.cena === cena ? pintor.rotulosDo(p.nivel) : null }),
  miniatura: async ({ receita, estilo, ligas }) => {
    pintor.trocarMundo(fazerMundo(receita))
    pintor.trocarEstilo(estilo, ligas, {})
    // A folha é mais larga que 4:3: a altura cabe inteira, e as pontas saem por igual.
    const w = MINIATURA_LARGURA_PX * MINIATURA_SUPERAMOSTRA, h = MINIATURA_ALTURA_PX * MINIATURA_SUPERAMOSTRA, largura = (ALT * w) / h, t = novaTela(MINIATURA_LARGURA_PX, MINIATURA_ALTURA_PX), g = pincelDe(t)
    g.imageSmoothingQuality = 'high'
    g.drawImage(pintor.pintar((LARG - largura) / 2, 0, w, h, 0, w / largura), 0, 0, t.width, t.height)
    return { volta: await t.convertToBlob({ type: 'image/webp', quality: QUALIDADE_DO_WEBP }) }
  },
  /** Junta os azulejos da imagem grande e a grava aqui: na página, gravar o PNG segurava a tela por dois segundos. */
  juntar: async ({ largura, altura, partes, dela }) => {
    const t = novaTela(largura, altura), g = pincelDe(t), e = largura / LARG
    for (const p of partes) { g.drawImage(p.imagem, p.x, p.y); p.imagem.close() }
    if (dela) { criarPapelEmBranco()(g, papelDaBeira(dela.beira), largura, altura, { e, ox: 0, oy: 0, z: 1 }, 1); g.drawImage(dela.pecas, 0, 0, largura, altura); dela.pecas.close() }
    return { volta: await t.convertToBlob({ type: 'image/png' }) }
  },
}
const fazer = <T extends NomeDaTarefa>(tarefa: T, manda: Tarefas[T]['manda']): Feito<T> | Promise<Feito<T>> => TAREFAS[tarefa](manda)
const responder = (r: Resposta, transfer: Transferable[] = []): void => self.postMessage(r, { transfer })

self.addEventListener('message', async ({ data }: MessageEvent<Pedido>) => {
  try {
    const { volta, leva } = await fazer(data.tarefa, data.manda)
    responder({ id: data.id, volta }, leva)
  } catch (e) {
    responder({ id: data.id, erro: e instanceof Error ? e.message : String(e) })
  }
})
