# ADR-0018: Supabase da fase B numa conta pessoal

- **Data:** 2026-12-30
- **Status:** aceita
- **Decidido por:** a usuária (quem cuida do sistema)

## Contexto
O roadmap dizia que nada seria criado como conta pessoal e que as contas da fase B seriam criadas com o coordenador geral. Isso deixava a fase B esperando por outra pessoa.

## Decisão
- A conta do Supabase da fase B é criada numa **conta pessoal**. Criar as contas deixa de depender do coordenador geral.
- Os dois projetos ficam numa **organização própria do Fanuel**, nunca misturados com projetos pessoais.
- Desde o início há um **segundo Owner**.
- A passagem para outra conta segue [mudar-supabase-de-conta.md](../../operacao/mudar-supabase-de-conta.md).

Substitui, só para o Supabase, a regra "nada é criado como pessoal" da seção 2.5 do roadmap.

## Alternativas consideradas
- **Esperar a conta do Fanuel, criada com o coordenador geral:** atrasa a fase B.
- **Criar um e-mail dedicado para ser o dono:** não depende de ninguém, mas é mais uma conta para guardar e recuperar. Continua possível depois, como novo Owner.

## Consequências
- A fase B pode começar sem esperar.
- Os 2 projetos gratuitos ocupam a cota inteira da conta pessoal, e também a do segundo Owner.
- Risco de o sistema depender de uma pessoa. Reduzido pelo segundo Owner, pela verificação em 2 passos e pelos backups ([riscos](../../operacao/contas-e-acessos.md#risco-de-depender-de-uma-conta-só)).
- A conta pessoal passa a responder por dados de um grupo da igreja, inclusive de menores. Convém a coordenação saber e concordar (e revisar na parte jurídica da LGPD).
