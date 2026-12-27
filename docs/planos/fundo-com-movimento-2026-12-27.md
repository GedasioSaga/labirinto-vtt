# Fundo com movimento (F6 + F12, 0.6.65).** Só li código; nada foi rodado. "DC" = decisão do Claude. Caminhos a partir de `client/src/`.
**Mudou desde o plano V4:** o fundo já é ladrilho no Pixi (`pixi/fundoDaCena.ts`), então o risco "quadro 2D com desfoque" acabou. A arte já nasceu para correr no comprimento, com o veículo na linha do meio.

**1. O que o dono vai ver e ouvir**
1. (jogador) No convés, com o navio andando, o mar corre da proa para a popa; em duas fotos seguidas, a mesma espuma aparece mais atrás.
2. (jogador) O navio para, e o mar vai freando até ficar só no balanço dele, sem tranco.
3. (jogador) Numa cena parada com fundo Nuvens ou Estrelas, as nuvens passam devagar e algumas estrelas brilham mais e menos.
4. (mestre) Na ficha do navio, "Viagem: Rápido" faz o mar correr na tela dele e na dos jogadores, sem ninguém arrastar nada.
5. (os dois) Andando, ouve-se a água no casco e o motor baixinho; parou, o som some junto com o movimento.

**2. Como a cena de dentro sabe**
- **Quem mede:** `stores/viagemStore.ts` compara a posição de cada veículo com porta (`veiculosComPorta`) a cada mudança do mapa; a conta pura fica em `regras/veiculo/viagem.ts`. Entra na cena servida como os rastros (`mundoComOsRastros`), e o editor lê a mesma store.
- **Força (DC):** parado, devagar ou rápido. Automático: 12 casas ou mais nos últimos 6 s = rápido; menos = devagar; 6 s sem passo = parado. Troca no máximo a cada 2 s. Salto de mais de 12 casas de uma vez (desfazer, teleporte) não conta.
- **Lado (DC):** o fundo corre sempre da frente para trás do veículo; o rumo na bússola NÃO vai pela rede (o V4 previa 8 direções; não serve para nada aqui e contaria a rota). O mestre diz para onde aponta a frente no mapa de dentro (nasce Direita); as outras três giram o ladrilho (`tileRotation`). Ré só em veículo com corpo que anda mais de 120° contra a própria frente.
- **Rede:** mensagem nova `veiculo.viagem`: ritmo 0/1/2, ré, três forças e o tipo de som. Só para quem está dentro, só quando muda, até 200 bytes e 1 a cada 2 s. Nunca nome, id, lugar, cena, rumo ou piloto. Não pode ir em `vista.predio`: ela é reenviada inteira, com a imagem do retrato (até 9 MB). Entra em `NADA_ACESO`, para a volta da queda.
- **Sem tranco:** copiar `novoRitmo/andarRitmo` do protótipo (1,5 s, sem quina na velocidade). Cada tela soma a própria distância. Quem entra ou volta já nasce no ritmo certo.
- **Mestre arrasta:** conta igual (`moveTokenLive` muda o mapa durante o arrasto). **Ninguém pilota:** parado, salvo patrulha ou ritmo na mão. **Pausa** (cena de dentro ou de fora): para em 1,5 s e volta sozinho depois. **Batalha:** fundo e som seguem; o balanço desliga, para não atrapalhar a mira.

**3. A vida de cada fundo parado** (casas por segundo, força 100%; nasce em 50%)
Três jeitos, sem shader (DC): **deriva** (o ladrilho anda), **folha de cima** (segundo ladrilho transparente, meia resolução) e **respirar** (folhas que trocam de opacidade).
- Mar: base deriva 0,1; folha nova de espuma a 0,24, com sobe e desce de 0,12 casa a cada 9 s.
- Mar de tempestade: base 0,25, espuma 0,5, sobe e desce de 0,25 a cada 6 s. Sem relâmpago.
- Rio: três folhas novas de fios de corrente se revezam a cada 3 s; margem, pedras e plantas não mexem.
- Fundo do mar: a rede de luz sai do desenho, vira folha e deriva 0,12; areia e coral parados.
- Nuvens: base 0,12 e folha nova de nuvem rala a 0,3.
- Estrelas: céu parado; duas folhas com as 64 estrelas grandes variam até 35%, em 5 e 7 s. Nunca apagam nem piscam juntas.
- Campo, Cidade, Trilhos: folha única de sombra de nuvem a 0,3. Casas, trilhos e lampiões não mexem.
- Mata: a mesma sombra a 0,2. As copas não balançam (pediria desenho novo).
- Deserto: folha nova de areia soprada a 0,6, bem fraca. As dunas não andam.
- Neve: a mesma folha soprada, em branco, a 0,5. Floco caindo continua em "Ambiente da cena".
- Túnel: a luz dos lampiões respira 6% a cada 3 s, com fases diferentes; pedra parada.
- Túnel congelado: igual, 4% a cada 5 s, em azul.
- Ponte sobre o abismo: a bruma sai do desenho e deriva 0,15; ponte e agulhas paradas.

Barato (deriva ou folha comum): Mar, Tempestade, Nuvens, Campo, Mata, Cidade, Trilhos, Deserto, Neve. Pede separar ou desenhar: Rio, Fundo do mar, Estrelas, Ponte e os dois Túneis.

**4. Desempenho**
- **Corrida, força 100%:** 5 casas/s na água e no céu, 15 em terra e túnel. No recomendado (60%): navio 1,1 e 3; trem 3,2 e 9. Acima de 2,4 casas/s em terra, entra por cima a folha borrada no comprimento, como no protótipo, senão os dormentes tremem.
- **Tela parada:** hoje desenha 2 vezes por segundo; com vida passa a 20, e correndo, todo quadro. Usar `app.ticker` e mexer só no ladrilho a cada 50 ms (molde de `pixi/estrelasDosItens.ts`), nunca `desenho.relogio`, que redesenha sempre. Estimativa pela medida de novembro: 35 a 80 ms de processador por segundo.
- **Não anima:** aba escondida, "Mostrar no meu mapa" desligado, ou Chão cobrindo tudo o que está na tela.
- **Metas (1920 x 1080, produção, mapa 200 x 200):** p95 do trabalho do quadro sobe até 3 ms; intervalo p95 até 33,4 ms; nenhuma tarefa de 200 ms; placa até 2 ms por quadro (falta escolher como medir) e 30 MB por fundo.
- **Máquina fraca (DC):** p95 acima de 33,4 ms por 3 s desce um degrau: tira as folhas, para a vida, corre a 30 por segundo. Não sobe de novo até trocar de cena.
- **Movimento reduzido, modo leve ou "Efeitos do mapa" desligado:** fundo parado; ficam o som e a frase "Andando devagar" na linha do lugar da jogadora.

**5. Opções, cada uma num lugar só**
- **Cena › Fundo da cena:** "O fundo se mexe" (liga, 0 a 100%, nasce 50%) e, só em mapa de dentro, "Frente do veículo". Um botão leva à ficha do veículo.
- **Ficha › Veículo › Mapa de dentro › Viagem:** Automático, Parado, Devagar, Rápido; Paisagem (60%), Balanço (30%) e Som (50%), cada um com liga e força. Sem fundo na cena, botão "Escolher o fundo".
- **Jogadora:** sem chave nova. "Efeitos do mapa" vale para o fundo, "Efeitos do corpo" para o balanço, "Efeitos de sala" para o som.
- **Arquivo:** ausente = de fábrica, então mapa de hoje grava igual e já ganha vida. Valor mudado pede o **formato 16** (o 15 já é da grade).

**6. Sons e balanço**
- Copiar do protótipo os laços sem emenda `casco`, `mar`, `maquina`, `roda` e o `tac`. Água = casco + mar + máquina; trilhos = roda + tac; túneis = o mesmo, abafado; terra = máquina baixa; nuvens = avião, o único som novo. Os 10 sons prontos de objeto não servem.
- Só tocam andando; o volume segue o ritmo. Meta: até -26 LUFS e pico até -12 dBFS em 50%, com `.wav` entregue.
- Balanço de 1 a 3 px pela conta do protótipo, somado em `corpoNaCamera.ts`; o fundo balança metade do mapa. Nunca no editor do mestre.

**7. Fatias (um dono, em sequência; começa depois do commit do "fundo no lugar do escuro")**
- **A. Motor e três fundos vivos** (Mar, Nuvens, Estrelas), com liga, força e degraus. Pronto: 20 ± 2 desenhos/s parado, até 3 com a vida desligada, emenda de 0 px em 60 s, p95 na meta.
- **B. Corre**, nos 15 fundos, com Automático e na mão. Pronto: começa até 0,5 s após o passo; para entre 6 e 8 s depois do último; velocidade nunca salta mais de 5% por quadro; isca em cada campo aparece em 0 mensagens; 0 mensagens a quem está na rua.
- **C. Som, balanço e troca de fundo em 0,9 s.** Pronto: balanço até 3 px, 0 na batalha e no movimento reduzido; som na meta, sem clique na emenda.
- **D. Os outros 12 vivos.** Pronto: folha dos 15 com 4 quadros cada; nenhum claro acima de 2 por segundo.
- Se apertar, A + B já são a 0.6.65. Quem faz: A e D `designer-opus`; B e C `programador`, com o painel no `programador-frontend`; outro agente confere.

**8. Riscos e o que ficou fora**
- **Ordem das folhas:** com o fundo no lugar do escuro, a mistura é por trás, então a folha de cima entra ANTES da base, e só com transparência comum (somar luz pintaria por cima do mapa). Pega-se na fatia A.
- **Segredo:** sala secreta e vazio têm de seguir iguais ponto a ponto, também com o fundo andando. Testes de imagem e "Exportar imagem" precisam do tempo congelado em zero.
- **Enjoo:** as forças são as recomendadas do protótipo; o dono ajusta jogando a versão.
- **Fora de propósito:** espuma abrindo no casco e esteira (o app não sabe a forma do casco no mapa dele), postes e sombras passando no chão, curva sentida por dentro, só nas janelas, troca automática campo/túnel (F6 da ferrovia), as três "Vistas do alto", a tela da TV e o celular.

**Próximo passo:** `designer-opus` na fatia A, com as seções 3, 4 e 8. Arquivos novos: `pixi/fundo/movimentoDoFundo.ts` (conta pura) e `lib/vista/fundos/folhasDeCima.ts`. Atualizar os `CLAUDE.md` de `pixi/`, `net/` e `player/`: o de `pixi/` ainda diz que tela parada com fundo não redesenha.
