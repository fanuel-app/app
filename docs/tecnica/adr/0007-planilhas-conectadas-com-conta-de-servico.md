# ADR-0007: Planilhas conectadas com conta de serviço do Google

- **Data:** 2026-11-29
- **Status:** aceita para a fase A; a chave sai do navegador na fase B. Substitui a ADR-0006.
- **Decidido por:** Laura (conta de serviço) e manutenção técnica

## Contexto
As inscrições, principalmente de retiro, precisam entrar pelo link da planilha e se manter atualizadas, sem baixar arquivo e sem abrir a planilha para todos. A proposta foi usar uma conta de serviço: a planilha é compartilhada só com o e-mail dela.

## Decisão
- O app lê a Sheets API direto do navegador (`app/src/core/google/`), com o escopo `spreadsheets.readonly`. O CORS foi testado em 2026-11-29.
- **A chave não vai para o código, o repositório, o banco nem o "Exportar tudo".** A pessoa escolhe o arquivo no próprio aparelho; guardamos uma `CryptoKey` não exportável no IndexedDB `fanuel-google`.
- O endereço do token é fixo, não vem do arquivo.
- `planilhas_conectadas` guarda o que acompanhar; `planilha_respostas`, só o SHA-256 das respostas tratadas.
- Datas vêm como número, então o país configurado na planilha não troca dia e mês.

## Regras da sincronização (`modulos/pessoas/sincronizar.ts`)
1. Roda ao abrir o app e a cada 5 minutos, com o app visível, para quem edita as pessoas do grupo.
2. Resposta nova entra sozinha. Dúvida de pessoa ou diferença com a ficha espera conferência.
3. Sozinho, o app só completa campo vazio. Os responsáveis do app têm prioridade.
4. Apagar linha na planilha não apaga ninguém (e ainda não avisa).
5. Cada leva vira uma importação que dá para desfazer; o que foi desfeito não volta sozinho.

## Consequências
- **Positivas:** planilha privada; funciona já no protótipo; a chave pode ser cancelada no Google Cloud.
- **Negativas:** quem tem a chave lê **todas** as planilhas compartilhadas com ela, e o acesso não é por pessoa. Usar só em 1 ou 2 aparelhos de confiança, com uma chave por aparelho. Não exportável não protege contra código malicioso rodando na própria página, nem apaga o arquivo baixado.
- Cada aparelho tem a sua cópia até a fase B.
- **Fase B:** a chave vai para segredo de servidor (por exemplo, Edge Function do Supabase); o navegador deixa de usá-la e a sincronização passa a funcionar com o app fechado.
- **A validar:** com conta de serviço e planilha reais; limites de uso da Sheets API; se a organização do Google bloqueia a criação de chaves.
