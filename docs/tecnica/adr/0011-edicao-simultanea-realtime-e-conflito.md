# ADR-0011: Edição simultânea na fase B: Realtime onde importa + aviso de conflito

- **Data:** 2026-12-10
- **Status:** aceita (vale a partir da fase B; nada muda no protótipo).
- **Decidido por:** Laura

## Contexto
Na fase B o banco passa a ser compartilhado (Supabase, ADR-0001), e várias coordenações vão mexer nos mesmos dados ao mesmo tempo. O caso mais claro é a montagem da equipe do ano: duas coordenações marcando pessoas e ministérios na aba **Equipe** ao mesmo tempo. Na **Chamada** e no futuro check-in de retiro também há várias pessoas marcando presença juntas.

O plano até aqui (roadmap B2) era cópia local + atualização automática ("Atualizado há 2 min"). Isso basta para a maioria das telas, mas não para essas: quem monta a equipe precisa ver na hora o que a outra pessoa acabou de mudar, e uma gravação não pode apagar a outra sem ninguém perceber.

Restrições: custo zero (plano Free do Supabase), público não técnico (avisos em PT-BR simples, sem "conflito de versão") e manutenção simples por voluntários.

## Decisão
**Realtime só nas telas em que várias pessoas mexem ao mesmo tempo, mais um aviso de conflito em todas as gravações, pela checagem otimista do `updated_at`.**

1. **Supabase Realtime** (assinatura de mudanças no Postgres) apenas em:
   - Equipe (montar a equipe e os ministérios);
   - Chamada;
   - check-in de retiro, quando existir.

   As outras telas continuam com a atualização normal ao abrir ("Atualizado há X min").
2. **Presença** (opcional) na Equipe: mostra quem está com a tela aberta, por exemplo "Ana e João estão montando a equipe agora".
3. **Aviso de conflito (checagem otimista pelo `updated_at`):**
   - o app guarda o `updated_at` da linha quando a pessoa abre a tela;
   - ao salvar, só grava se o `updated_at` no banco ainda for o mesmo (ex.: `update ... where id = $1 and updated_at = $2`; zero linhas alteradas = alguém mudou antes);
   - nesse caso o app **não sobrescreve**. Mostra algo como "Fulana acabou de mudar isso" (o nome vem do `updated_by`) e oferece **ver a versão nova**.
   - **O Realtime mostra o resultado, mas não impede que uma gravação apague a outra.** Quem protege é esta checagem, que vale também nas telas sem Realtime.
4. **RLS também vale para o que chega pelo Realtime.** As mudanças só são entregues a quem pode ler a linha. Por isso, os testes "consegue / não consegue" do B2 cobrem também o **recebimento de mudanças** (ex.: um servo não recebe mudanças de outro grupo).
5. **Acompanhamento dos limites** no painel de saúde técnica (B4): pico de conexões simultâneas e mensagens do mês contra os limites abaixo.

### Limites do plano Free (documentação oficial)
Fontes: [Realtime limits](https://supabase.com/docs/guides/realtime/limits) e [Realtime pricing](https://supabase.com/docs/guides/realtime/pricing) (números levantados em 2026-12-10; reconferir antes do B2, porque os planos mudam).

| Item | Limite no Free |
|---|---|
| Conexões simultâneas (pico, por projeto) | 200. Conta 1 por aparelho com o app aberto, independente de quantos canais ele assina |
| Mensagens por mês | 2 milhões |
| Tamanho de uma mensagem | até 256 KB |
| Presença | 20 mensagens por segundo |
| Passar do limite | no Free não há cobrança: há aviso e prazo para ajustar |

Para o tamanho do Fanuel (algumas dezenas de pessoas com as telas críticas abertas ao mesmo tempo, em dias de montagem, Chamada ou retiro), esses limites parecem folgados. Não há medição real ainda: o painel do B4 vai mostrar.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Realtime em todas as telas | Mais assinaturas, mais estados para tratar em cada tela e mais coisa para um voluntário manter, sem ganho real em telas que uma pessoa só edita por vez |
| Só atualização periódica (sem Realtime) | Não resolve a montagem da equipe a várias mãos: cada um só vê a mudança do outro minutos depois, e as decisões ficam desencontradas |
| Bloquear a tela para uma pessoa só ("fulano está editando") | Atrapalha justamente o uso pretendido (montar juntos) e trava a tela se alguém esquecer o app aberto |

## Consequências
- **Positivas:**
  - quem monta a equipe ou faz a Chamada junto vê as mudanças na hora;
  - nenhuma gravação apaga a outra em silêncio, em nenhuma tela;
  - o custo continua zero, e o Realtime fica restrito a poucas telas.
- **Negativas / riscos:**
  - toda gravação do adaptador Supabase precisa mandar o `updated_at` lido e tratar o "zero linhas alteradas";
  - as tabelas assinadas precisam estar na publicação do Realtime, e as políticas de RLS precisam ser testadas também para o recebimento;
  - perto do limite de conexões, um aparelho a mais pode não receber as mudanças na hora (continua vendo ao abrir de novo).
- **A validar:**
  - se uma mudança entregue a N telas conta como N mensagens. Confirmar no painel de uso do Supabase com duas ou três telas abertas;
  - a pausa do projeto gratuito depois de cerca de 1 semana sem uso, e se o Realtime volta sozinho depois de reativar;
  - se a Presença (item 2) vale o esforço, depois de ver a Equipe em uso real.

## Como reverter
- Sem Realtime: tirar as assinaturas das três telas e deixar só a atualização ao abrir. A checagem pelo `updated_at` continua e já protege as gravações.
- Se os limites do Free apertarem: reduzir as telas assinadas (ex.: só a Equipe) ou passar a Chamada para atualização periódica curta, antes de pensar em plano pago.
