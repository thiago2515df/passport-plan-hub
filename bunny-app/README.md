# Novo núcleo de acesso — Sistema de Propostas na Bunny

Primeira etapa do novo sistema independente, sem migração de dados ou uso de Supabase. Implementa login de equipe com Better Auth, sessões, controle de acesso por vendedor, administrador, bloqueio de usuário e criação/consulta de rascunhos privados por API.

`npm ci --ignore-scripts` e `npm test`: executa autenticação e persistência contra um SQLite temporário usando o driver libSQL. A suíte confirma que cadastro público está fechado, sessão é exigida, o dono é determinado no servidor, um vendedor não acessa a proposta de outro, desativação bloqueia sessão existente e ação de outra origem é rejeitada.

Este módulo ainda não está exposto por servidor HTTP e não está pronto para operação. O próximo passo é ligar a interface, escrever o provisionamento seguro de admins, validar o driver contra um banco Bunny dedicado, implementar fluxo de divulgação e aceite, anexos privados na Bunny Storage, recuperação de credenciais, trilha de auditoria e backups/restauração. Antes de publicação: HTTPS, origem explícita, cookie seguro, proxy autorizado sanitizando cabeçalhos de IP e limites de requisições efetivos. Não usar credenciais reais para testes locais, não reusar a tabela/dados do piloto anterior, não migrar CRM e não dividir containers com produção.
