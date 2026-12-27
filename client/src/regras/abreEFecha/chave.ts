/**
 * A CHAVE DA GRADE, DA JAULA E DO PORTÃO (ideia 8). `false` = os objetos são só enfeite, como antes: sem a seção "Abre e fecha", sem as
 * versões novas, sem alvo no "Ao acionar", sem marca no fio, e nenhum mapa grava o formato 15 nem é lido como dele. Onde ela corta:
 * `pecaQueAbre` (`tabela.ts`), `lib/mobilia/versoes.ts`, os desenhos das versões, `formato15.ts` e `lib/formatoDosArquivos.ts`.
 * Ao ligar: o "14" de `lib/versaoDoFormato.automacao.test.ts` vira 15, o retrato de `lib/doMobilia/mobilia.caracterizacao.test.ts` muda só na jaula,
 * no portão e na comporta, e as frases de `components/aoAcionar/rotulosDoAoAcionar.ts` ganham "uma grade, uma jaula".
 */
export const GRADES_QUE_ABREM: boolean = false
