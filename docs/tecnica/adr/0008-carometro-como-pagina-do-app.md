# ADR-0008: Carômetro como página do app, sem Apps Script

- **Data:** 2026-12-03
- **Status:** aceita. Substitui o "Gerar carômetro" via Apps Script do roadmap (seção 2.4).
- **Decidido por:** Laura

## Contexto
O roadmap previa um botão "Gerar carômetro": o app montaria a lista e um Apps Script geraria um Slides/PDF com as fotos. O motivo era não mostrar fotos dentro do app, já que ler o Drive pela API, com o login de cada pessoa, exige permissões "restritas" do Google e um processo de verificação. Isso trazia manutenção extra (script, planilha-modelo, limites de execução para ~750 fotos) e um documento que fica velho assim que alguém troca de casa.

## Decisão
- O carômetro é uma **página do app** (`/g/:grupo/carometro`), com as pessoas do grupo no ano, separadas por casa, salinha, célula ou em ordem alfabética, e com busca e impressão pelo navegador.
- **As fotos vêm direto do Drive, como miniatura** (`https://drive.google.com/thumbnail?id=<id>&sz=w320`), numa `<img>`. O navegador usa o login do Google da própria pessoa: quem tem acesso à pasta de fotos vê a foto; quem não tem recebe erro e vê a inicial do nome.
- O banco guarda só `pessoas.foto_drive_id`. O app nunca baixa nem guarda a imagem, e não usa a API do Drive nem a chave da conta de serviço para fotos.
- **Quem vê as fotos é decidido no Drive** (compartilhamento da pasta de uploads do Form), não no app.
- **Serve para qualquer lista de pessoas**, não só para o grupo: separar por casa, salinha, célula ou ministério (servos), e **Ver no carômetro** a partir da lista de Pessoas filtrada e dos Filtros do Núcleo (`/nucleo/carometro`). A lista escolhida vai no estado da navegação, não no endereço, para não deixar códigos de pessoas no histórico nem em links.
- Exportar para Slides fica para depois, se alguém pedir.

## Prova de conceito (2026-12-03, fotos fictícias)
- Chrome no Mac, logado com acesso à pasta: 41 arquivos (40 fotos e 1 código inválido) repetidos em 750 cartões, cada um pedindo um tamanho diferente. Todas as fotos válidas carregaram, todas de uma vez, em 2,5 s. O código inválido virou inicial.
- A página de teste não foi mantida no repositório.

## Consequências
- **Positivas:** nada de Apps Script, planilha-modelo ou limites de execução. O carômetro está sempre atualizado. A permissão fica onde a foto está (Drive).
- **Negativas:** o endereço `drive.google.com/thumbnail` não é uma API documentada; o Google pode mudar. Bloqueio de cookies de terceiros pode impedir a foto de carregar. Nos dois casos, a página continua funcionando, com iniciais.
- **A validar:** Safari do iPhone (bloqueia cookies de terceiros por padrão), Chrome do Android, Edge, app instalado, e uma conta sem acesso à pasta. Se algum falhar, o plano B é buscar as miniaturas pela API do Drive (`thumbnailLink`), que exige a chave ou o login com permissão de leitura do Drive.

## Atualização (2026-12-28)
O carômetro do grupo deixou de ser uma página separada: são as telas **Participantes** e **Servos** em **Fotos**, com os mesmos filtros da lista. O do Núcleo continua em `/nucleo/carometro`. A forma de carregar as fotos não mudou.
