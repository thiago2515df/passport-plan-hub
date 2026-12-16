# Sistema de Propostas na Bunny — base de teste do zero

Escopo: cópia independente do Sistema de Propostas. Não trazer clientes, propostas, credenciais, domínio, configurações de cobrança ou CRM existentes. Nada de reservar, emitir, enviar ou cobrar neste ambiente.

## Verificado
- O piloto dedicado gravou e leu uma proposta fictícia pela VPS, no Bunny Database.
- O código completo original compila sem conexão com serviços externos. A base de isolamento nesta branch acrescenta links de teste, bloqueio dos endereços de produção conhecidos e não reaproveita sessão web do projeto Supabase original.
- Isso não é a versão completa da aplicação em Bunny. As funções atuais ainda usam a API do Supabase; a configuração de staging não substitui essas funções.
- Não executar `docker compose up` com o arquivo de produção. Ele usa nomes fixos de containers, portas compartilhadas, variáveis de produção e rede externa do CRM. O Dockerfile de produção também tem variáveis de build com valores padrão do Supabase original.

## Próximos marcos e condições de aceite
1. Container independente e privado, sem DNS de produção, com variáveis de teste explícitas e saída de rede limitada. Rodar primeiro na VPS conhecida ou, se o objetivo incluir hospedagem Bunny, em Magic Containers separados. Hospedar o app e hospedar o banco são decisões distintas.
2. Login novo com contas fictícias e permissões verificadas no servidor. Testar administrador, vendedor e visitante; vendedor A não pode ler/alterar proposta de B, inclusive por chamada direta. Recuperação de senha apenas para endereços de teste autorizados.
3. Persistência das propostas em SQLite/libSQL: reimplementar regras PostgreSQL e APIs de armazenamento atrás do servidor; manter links de teste, rascunho, edição, expiração, versões e aceite idempotente. Aceite fictício não pode reservar ou cobrar. Testar gravação/leitura após reiniciar somente o container de teste, concorrência e estados.
4. Anexos e marca em armazenamento separado; nunca expor bilhetes privados no link público. Usar imagens de teste, sem chamadas a fornecedores, WhatsApp, CRM ou emissão.
5. Comparar custos, tempo de resposta e restauração. Não aprovar migração real só porque o teste sintético de leitura/gravação funciona.

O repositório contém 19 arquivos SQL de alterações incrementais; não é um esquema inicial SQLite reutilizável. As telas usam autenticação do Supabase, regras de acesso, funções de aceite/visualização e arquivos em buckets de marca e bilhetes. Migrar só tabelas daria uma cópia que compila, mas não funciona com segurança de ponta a ponta.
