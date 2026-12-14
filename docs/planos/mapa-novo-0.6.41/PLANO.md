# O mapa novo pronto para jogar (0.6.41)

Objetivo do dono em 14/12/2026. Às 11:05 ele trocou o goal por um maior: itens 1 a 6 até 17/12 (este plano), 7 a 9 até 21/12 (`docs/planos/imersao/ROTINA-NO-PROGRAMA.md`) e 10 até 24/12 (os outros protótipos, só depois do sim dele). O texto literal está em `PEDIDOS.md`. O mapa mora fora deste repositório público; aqui só entram as peças, as texturas e os recursos do programa, com nome genérico.

## Itens, prova e ordem

| Item | Prova que aparece na conversa | Depende de |
|---|---|---|
| 1. Arte completa (80 peças) | `montar.cjs` sem a opção de reserva e `conferir-saida.cjs` com 0 jogados fora nas 16 cenas | 46 desenhos, encaixe |
| 2. As 16 cenas no programa | 32 fotos (mestre e jogador) e o veredito do conselho por cena; até 3 voltas | 1 |
| 3. 0.6.41 | teste da campanha inteira verde e suíte com 0 falhas novas | 1, C1 |
| 4. Mapa na cópia da campanha | tempo de abrir cada cena, troca de andar pelo jogador, lista de arquivos antigos iguais antes e depois | 2, 3 |
| 5. Mesa de 4 h | registro por minuto: memória, quadros, tempo de trocar de cena na 1ª e na 4ª hora | 4 |
| 6. Protótipos (canhão, vista, mundo, som pela porta, rotina) | veredito do conselho e caminho de cada um | nada |

Publicar e instalar: só com o ok do dono.

## Como anda

1. **Agora:** consertos do conselho no piloto, protótipos e, na primeira vaga, as 46 peças em três filas (casas, superfícies, canhões e máquinas). Teto de 5 agentes no ar.
2. **C1 no programa** (`docs/planos/imersao/C1-ATMOSFERA.md`): um dono só, porque névoa, luz e objeto usam o mesmo mapa de luz e o mesmo recorte.
3. **Encaixe das 80 peças:** na oficina, e dali um remendo único para a main. Depois dele: tipos, guarda e os testes do catálogo.
4. **Cenas:** montar as 16 sem reserva, ligar a névoa com cor e os alarmes que pulsam onde o projeto do mapa já pede, fotografar, conselho, consertar.
5. **0.6.41 montada** com a suíte inteira e o teste da campanha.
6. **App de prova** com outro identificador e a cópia da campanha, mais o mapa novo na pasta de mapas da cópia.
7. **Mesa de 4 h** no app de prova, com a máquina livre de outro trabalho pesado.

## Regras da prova (da 0.6.40, continuam valendo)

- O app de prova usa as mesmas credenciais do Windows que o app do dono. A cópia nunca leva `nuvem/`, e o build sai sem as variáveis do Google.
- Identificador `com.labirinto.noite…`, versão escrita à mão na configuração.
- Os dados do dono são só leitura. Antes e depois de tudo, conferir que a pasta dele não mudou.
- Ferramentas prontas: `tmp/noite-0640/montar-app.sh`, `montar-copia.cjs` e `provas/medidas.cjs`.

## O que já sabemos que pode falhar

- **Memória:** na 0.6.40, 30 minutos de luta levaram o programa de 1.104 para cerca de 2.060 MB, subindo cada vez mais devagar. O que a página guarda ficou parado em 80 MB, então o que cresce está na parte de imagem ou no processo do navegador embutido. A mesa de 4 h começa por medir isso, e só se conserta se não aguentar.
- **Abrir em 3 s:** a maior cena do piloto respondeu em 2,6 s no navegador de prova, mas as peças só ficaram nítidas aos 11 s. No app instalado ninguém mediu.
- **Camadas de chão:** o pátio usa 23 das 24 permitidas.
