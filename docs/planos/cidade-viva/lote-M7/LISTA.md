# Lote M7: cena de crime (10 objetos)

Lista do desenho da Onda 1 da Cidade viva. Escrita em 17/12/2026, 23:22, pelo W3 da Onda 0, a partir de
`docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md` ("(E) Os lotes modernos"). Pedido do dono (17/12, 22:31):
"quero fazer um de investigação no ano atual". ★ = vai na primeira cena.

## Como se desenha

- 1 desenhista (`designer-opus`, xhigh), em sequência: pasta `a` (itens 1 a 3), `b` (4 a 6) e `c` (7 a 10).
- Só arquivo novo em `client/src/texturas/meioTermo/moveis/` (objeto complexo ganha a pasta `do<Nome>/`). Nada entra
  no catálogo: `lib/mobilia/tipos.ts`, `pecasNovas.ts`, `doGrupoDoObjeto/`, `epocaDoObjeto.ts`, `moveis/index.ts`,
  `moveis/contexto.ts` e `components/icons.tsx` são do integrador, na Onda 3.
- A folha sai por `moveis/folhaDeObjetosNovos.test.ts`, em `tmp/cidade-viva/lote-M7/<letra>/folha.png`, com cada
  objeto como item novo do pedido (`arquivo`, `exporta`, `nome`, `largura`, `altura`, `perfil`, `materiais`, `chao`).
  O tamanho abaixo é a pegada em casas (largura x altura). "Chão: sim" é o `chao: true`: rente, por baixo dos
  outros, como o Sangue no chão.
- Estilo Meio-Termo, arte original. Nenhuma marca real: "POLÍCIA" é palavra comum, e o emblema é inventado.
- Peça que estica segue a cerca de ferro (`lib/mobilia/pecasNovas.ts:330-332`): corre pelo lado maior e, esticada,
  ganha mais peças, nunca peças mais largas.
- Nada embutido: número, texto que muda e efeito viram opção da ficha (quem cria a opção é o integrador). O desenho
  recebe o valor como entrada.
- O sangue não entra em nenhum destes desenhos: ele já é objeto à parte (`sangueNoChao`).
- Categoria de todos: Perícia e laboratório (`periciaELaboratorio`), que nasce na etapa 2 da parte 3 (Onda 2).
- Pronto quando: as 3 folhas gravadas e aceitas pela sessão principal, e nada mudado fora dos arquivos novos de
  `moveis/` e de `tmp/cidade-viva/lote-M7/`.

## A lista

1. **Fita de isolamento** (`fitaDeIsolamento`) ★. A fita zebrada que fecha o local do crime. Tamanho: 2 x 0,3 casas;
   chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: fita amarela com listras pretas diagonais,
   esticada com uma leve barriga entre duas estacas baixas nas pontas; trecho reto pelo lado maior que, esticado,
   ganha uma estaca a cada 2 casas, como a cerca de ferro.
2. **Marcador de prova** (`marcadorDeProva`) ★. A plaquinha numerada que o perito põe ao lado de cada pista.
   Tamanho: 0,4 x 0,4 casa; chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: placa amarela
   dobrada em tenda, com o número preto grande nas duas faces; o número (1 a 20) é entrada do desenho, vinda de uma
   opção da ficha, e a folha mostra o 1, o 7 e o 20.
3. **Contorno de giz** (`contornoDeGiz`) ★. O traço de giz onde o corpo caiu. Tamanho: 1,7 x 1,1 casas; chão: sim.
   Época: moderno. Categoria: Perícia e laboratório. Desenho: linha branca de giz, um pouco falhada, de um corpo
   caído de lado, com um braço dobrado acima da cabeça e as pernas abertas; só o contorno, nada dentro.
4. **Cápsulas no chão** (`capsulasNoChao`) ★. Os estojos vazios que sobram do tiro. Tamanho: 0,8 x 0,5 casa;
   chão: sim. Época: moderno. Categoria: Perícia e laboratório. Desenho: seis cápsulas de latão do mesmo tamanho,
   espalhadas e deitadas em direções diferentes, com um brilho pequeno na boca; nenhuma bala inteira.
5. **Pegadas no chão** (`pegadasNoChao`). Um rastro de passos saindo da cena. Tamanho: 2 x 0,5 casas; chão: sim.
   Época: ambas (serve também à investigação medieval). Categoria: Perícia e laboratório. Desenho: pegadas
   alternadas, esquerda e direita, de sola lisa de bota (sem desenho de tênis, para servir às duas épocas), em barro
   escuro; correm pelo lado maior e, esticadas, ganham mais passos, nunca passos maiores.
6. **Maleta de perícia** (`maletaDePericia`) ★. A maleta aberta do perito, com o material de coleta. Tamanho:
   0,8 x 0,6 casa; chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: maleta de alumínio aberta,
   tampa em pé atrás, bandejas com pincel de pó, frascos, saquinhos de prova e um par de luvas azuis.
7. **Saco mortuário** (`sacoMortuario`). O saco fechado com o corpo dentro. Tamanho: 1,7 x 0,6 casas (a régua do
   Corpo amortalhado); chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: saco preto fosco com o
   volume de um corpo deitado, zíper claro de ponta a ponta no meio e duas alças de cada lado; fechado, nada à
   mostra.
8. **Cavalete "POLÍCIA"** (`cavaleteDePolicia`). A barreira de pé que fecha a passagem. Tamanho: 1,5 x 0,4 casas;
   chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: cavalete de pernas abertas em A; a tábua de
   cima azul com "POLÍCIA" em letra branca e um escudo inventado pequeno numa ponta, a tábua de baixo zebrada em
   branco e vermelho.
9. **Pistola no chão** (`pistolaNoChao`). A arma largada na cena. Tamanho: 0,5 x 0,4 casa; chão: sim. Época:
   moderno. Categoria: Perícia e laboratório. Desenho: pistola preta fosca deitada de lado, genérica (sem modelo nem
   marca que se reconheça), cano apontando para um canto e um brilho leve no ferrolho.
10. **Tripé com flash** (`tripeComFlash`). A câmera do perito num tripé, para fotografar a cena. Tamanho: 0,8 x 0,8
    casa; chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: tripé de três pernas abertas, câmera
    preta no topo e o flash de cabeça quadrada por cima; parado, sem luz e sem piscar (se um dia disparar, vira
    opção liga/desliga, fora deste lote).

Os ids entre crases são sugestão do W3; o integrador confirma ao registrar.
