# ADR-0002: Protótipo local (sem login e sem servidor) com camada de dados por adaptadores

- **Data:** 2026-11-28
- **Status:** aceita. A escolha entre PGlite e Dexie fica para o P0.
- **Decidido por:** manutenção técnica

## Contexto
É preciso mostrar um protótipo convincente ao coordenador geral **antes** de criar as contas institucionais (Google Cloud, Supabase) e o login. Sem login não existe RLS, então nenhum dado pode ir para um servidor compartilhado. Mesmo assim, a demonstração deve usar as planilhas reais da Crisma.

## Decisão
1. **Fase A (protótipo):** todos os dados ficam **no navegador** (IndexedDB) do computador que está usando, e nada é enviado para servidores.
   - Um aviso fixo informa "Modo demonstração".
   - Um seletor **"Ver como"** simula os perfis (Núcleo, Coordenação geral do grupo, Coordenação de ministério, Servo).
   - "Exportar/Importar tudo" passa os dados de um computador para outro.
2. **Camada de dados com adaptadores** (`app/src/core/dados/`). As telas usam só a interface do módulo. O adaptador `local` serve à fase A, e o adaptador `supabase` (cópia local + atualização incremental por `updated_at` + escrita online) entra na fase B **sem mudar as telas**.
3. **Proposta de armazenamento local: PGlite** (Postgres compilado para WebAssembly, persistido em IndexedDB). Assim, as **mesmas migrations SQL e views** servem no protótipo e no Supabase.
   - **Critério para aceitar no P0:** com ~20 mil pessoas e ~100 mil presenças fictícias, a busca precisa responder em menos de 300 ms e a chamada abrir em menos de 1 s num notebook comum. O tamanho do download inicial deve ser aceitável.
   - **Se não passar:** usar Dexie com schemas Zod, e as migrations SQL são escritas na fase B.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Supabase já na fase A com dados fictícios | Não permitiria demonstrar com dados reais, e exigiria criar contas antes da hora |
| Supabase na fase A com uma senha simples | Sem login individual, o RLS não protege nada, e o repositório é público |
| Protótipo só visual (mock, sem dados) | Não convence nem valida a importação real |

## Consequências
- **Positivas:** demonstração com dados reais e risco zero de vazamento. As contas são criadas só quando o coordenador estiver de acordo. O caminho para a fase B fica pronto.
- **Negativas / riscos:** no protótipo não há compartilhamento entre aparelhos. Os dados de um navegador podem ser apagados se alguém limpar os dados do site, então é preciso exportar regularmente. O PGlite ainda está em versões 0.x (**a validar**).
- **Na fase B:** os dados do protótipo podem ser reimportados das planilhas ou do arquivo "Exportar tudo".

## Como reverter
Trocar o adaptador. Telas e regras de negócio não dependem do armazenamento.

## Atualizações
- **2026-11-29:** o perfil Servo saiu do "Ver como". Os perfis são coordenação geral do grupo, coordenação geral do Fanuel e secretaria.
