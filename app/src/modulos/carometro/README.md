# Módulo Carômetro

Foto, nome e apelido das pessoas do grupo no ano, ou de uma lista escolhida, separados por salinha, célula, ministério, ordem alfabética ou casa. Decisão: [ADR-0008](../../../../docs/tecnica/adr/0008-carometro-como-pagina-do-app.md).

## Quem usa
Todos os perfis que veem o grupo. As fotos só carregam para quem tem acesso à pasta de fotos no Drive.

## Telas
- `/g/:grupo/carometro` (`Carometro.tsx`): o grupo no ano, ou a lista filtrada em **Pessoas** (**Ver no carômetro**).
- `/nucleo/carometro`: o resultado de **Filtros** do Núcleo, com pessoas de qualquer grupo. Sem lista, mostra como chegar. Manual: [Como ver o carômetro](../../../../docs/manual/ver-o-carometro.md).

## Dados
O enquadramento de cada foto (`FotoAjuste`: zoom 1 a 4, posição 0 a 100) fica em `pessoas.foto_zoom`, `foto_x`, `foto_y`, gravado por `Repositorio.ajustarFoto(id, ajuste | null)`. Trocar ou remover a foto zera o ajuste (gatilho `pessoas_foto_ajuste`).

`Repositorio.carometro(grupo, ano)` → `PessoaCarometro[]`. As pessoas são as mesmas de `pessoasDoGrupo`, com apelido, `fotoDriveId`, casa, salinha e célula do ano. `Repositorio.carometroDePessoas(ids, ano)`: casa, salinha, célula e ministérios em qualquer grupo no ano (o primeiro, em ordem alfabética, se houver mais de um).

A lista escolhida (`ListaEscolhida`: ids, origem e separação sugerida) vai em `location.state`, nunca no endereço.

## Regras (`regras.ts`)
1. **Quem aparece:** turma sem quem saiu (padrão), equipe, ou os dois. Quem só foi a um retiro não entra. Com lista escolhida, aparecem exatamente as pessoas da lista.
2. **Ministério:** quem serve em mais de um aparece em cada um (inclui a Coordenação).
3. **Separar por:** só aparecem as divisões que alguém tem. A ordem é salinha, célula, ministério, alfabética e, por último, casa (importa pouco para o grupo); o padrão é a primeira que existir. Não segue a divisão da chamada. Quem não tem a divisão fica numa seção "Sem casa" (ou salinha, ou célula), no fim.
4. Seções e nomes em ordem alfabética, com números em ordem numérica (Célula 2 antes de Célula 10).
5. **Foto:** `<img src="https://drive.google.com/thumbnail?id=<id>&sz=w320" loading="lazy">`, carregada com o login do Google do navegador. Em erro (sem acesso, arquivo apagado, cookies bloqueados), aparece a inicial. O app não baixa nem guarda a imagem.
6. **Ajuste da foto** (`AjustarFoto.tsx`): só quem edita fichas, pelo botão **Ajustar fotos** ou na ficha. É aplicado por CSS (`object-position` e `scale`); o arquivo no Drive não muda. O enquadramento é manual: não há detecção de rosto.
7. **Molduras iguais:** a imagem é posicionada por cima da moldura 4×5, então o formato do arquivo não muda o tamanho do cartão (na tela e na impressão).
8. **Busca e filtros** começam recolhidos; ficam abertos quando não há ninguém na lista.
9. **Impressão:** o botão carrega antes as fotos ainda não vistas (são `loading="lazy"`), esperando no máximo 30 s, e chama `window.print()`; pelo menu do navegador essa espera não acontece. O CSS de impressão mostra só a capa (`CapaImpressao.tsx`, na cor do grupo) e as seções, cada uma numa página nova. Em retrato, 3 colunas com foto de 52,8 mm de largura, o que dá 3 fileiras em A4 e Carta.

## A validar
Arrastar e aproximar com os dedos em celular de verdade. Impressão com fotos reais do Drive.
Fotos no Safari do iPhone, no Chrome do Android e no Edge (só testado no Chrome do Mac).
