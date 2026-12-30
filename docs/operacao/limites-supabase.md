# Limites do Supabase e como acompanhar

> Camada 2 (operação). Vale a partir da **fase B**. Hoje não há o que acompanhar: os dados ficam em cada computador.
> Limites consultados em **2026-12-30** no plano gratuito. Eles mudam: confira de novo antes da fase B.

## Limites do plano gratuito

| O quê | Limite | Ficar atenta a partir de |
|---|---|---|
| Tamanho do banco (**Database size**) | 500 MB por projeto | 350 MB |
| Tráfego (**Egress**) | 5 GB por mês | 3,5 GB |
| Arquivos guardados no Supabase | 1 GB | não usar: fotos e comprovantes ficam no Drive |
| Projetos ativos | 2 | — |
| Funções de servidor | 500 mil chamadas | — |
| Telas abertas ao mesmo tempo (Realtime) | 200, e 2 milhões de mensagens por mês ([ADR-0011](../tecnica/adr/0011-edicao-simultanea-realtime-e-conflito.md)) | — |

Os valores de "ficar atenta" são uma proposta nossa (70% do limite), não do Supabase.

**Também vale saber:**
- O projeto **pausa depois de 1 semana sem uso**. Atenção nas férias.
- **Não há backup automático.** O backup semanal do [roadmap](../roadmap.md) é obrigatório.
- Passando dos 500 MB (média do período), o Supabase pode **recusar os pedidos** até liberar espaço, mudar o plano ou virar o ciclo de cobrança.
- Uma consulta devolve no máximo **1.000 linhas** por padrão. Um retiro grande chega nisso: o app precisa buscar em partes.
- Consulta de quem está logado é interrompida depois de **8 segundos**.

## Rotina de acompanhamento

### 1. Olhar o painel (uma vez por mês)
1. Entrar no Supabase e abrir a organização do Fanuel.
2. Abrir **Usage**.
3. Comparar **Database size** e **Egress** com a tabela acima. O caminho exato na tela é **a validar** quando a conta existir.

Olhar também **na semana seguinte a cada retiro**: o tráfego pode subir de uma vez.

### 2. Aviso automático por e-mail (a fazer na fase B)
A documentação do Supabase só descreve o aviso enviado **depois** que o limite passa. Para saber antes:
- a rotina do backup semanal (GitHub Actions, no repositório privado) mede o tamanho do banco;
- passando de 350 MB, ela termina com falha, e o GitHub manda e-mail a quem cuida do sistema;
- o registro da rotina mostra só o tamanho, nunca dados.

Isso cobre o tamanho. Ler o tráfego automaticamente é **a validar**.

### 3. Painel dentro do app (fase B4)
"Saúde técnica", já previsto no [roadmap](../roadmap.md).

## Se chegar perto do limite
- **Tamanho:** primeiro apagar o que é antigo e só serve para "Desfazer importação". Depois, enxugar as respostas de formulários antigos. Os dois precisam ser construídos antes; nada disso existe hoje.
- **Tráfego:** procurar a tela que baixa dados demais. Em 2026-12-30, as mais pesadas eram a busca de irmãos e repetidos, Inscrições e a página do retiro.
- **Se não bastar:** avaliar o plano pago.

## De onde vem a estimativa
Medição de 2026-12-30 com **dados inventados**, num banco no computador (PGlite), não no Supabase.

Volume usado, estimado pela coordenação:
- cerca de 3 mil pessoas novas por ano;
- 9 retiros por ano (2 de cada grupo com retiro e 1 de servos), somando cerca de 6,5 mil inscrições de participantes e servos.

| Em 10 anos | Tamanho |
|---|---|
| Dados do app | cerca de 325 MB |
| Com a base de um projeto vazio (40 a 60 MB) | cerca de 375 MB |
| Com o histórico de alterações (chute, ainda não existe) | 415 a 485 MB |
| Com chamada das células, escalas e orçamento (chute, ainda não existem) | 100 a 200 MB a mais |

Somando tudo, o limite de 500 MB chegaria em **uns 7 a 9 anos**.

| O que baixa de uma vez, com 30 mil pessoas | Peso |
|---|---|
| Busca de irmãos e repetidos (também ao abrir uma ficha) | 10 MB |
| Página de um retiro de 1.000 pessoas | 1 MB |
| Inscrições da Crisma | 1 MB |
| Cópia do banco inteiro | 455 MB |

Se o Supabase comprime o envio (o que reduziria bastante esses pesos) é **a validar**.

## Fontes
- [Preços](https://supabase.com/pricing)
- [Tamanho do banco](https://supabase.com/docs/guides/platform/database-size)
- [Tráfego](https://supabase.com/docs/guides/platform/manage-your-usage/egress)
- [Tempo máximo das consultas](https://supabase.com/docs/guides/database/postgres/timeouts)
- [Limite de linhas](https://supabase.com/docs/reference/javascript/v1/select)
