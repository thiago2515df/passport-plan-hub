# Piloto interno: propostas + Bunny Database

Usa a interface de cliente do Passport Plan Hub. O botão administrativo cria só uma proposta fictícia, fixa. Não importa dados, não usa Supabase, CRM ou fornecedores, não envia nada e não aceita reservas.

## Teste em uma VPS separada da produção por processo
1. Use o banco vazio de teste **sistema-proposta**, com um token **daquele banco**, com permissão de gravação. Não use a chave da conta Bunny, não compartilhe o token e não altere o token de leitura usado antes.
2. Em um terminal interativo: `python3 server.py`. Informe a URL e o token só nesse terminal. A senha temporária gerada é para a tela do piloto, não é o token do banco.
3. O piloto só escuta em `127.0.0.1:3817`. Não abra porta no firewall, não altere Nginx e não publique DNS. De outra janela no seu computador, utilize o mesmo usuário/host/porta SSH do painel da Hostinger, acrescentando antes do destino `-N -L 3817:127.0.0.1:3817`. Se já houver acesso por encaminhamento local, use-o.
4. Com o túnel aberto, abra `http://127.0.0.1:3817`. Informe a senha temporária, clique em **Criar proposta fictícia** e em **Abrir a visão do cliente**. O banco só recebe a tabela `bunny_pilot_proposals_v1` e a proposta sintética.
5. Ctrl+C encerra o processo e o túnel. O ambiente de produção não precisa ser reiniciado.

Para reconstruir a interface em um checkout com dependências: `vite build --config pilots/bunny/vite.config.mjs`. O teste local `node pilots/bunny/test-ui.mjs` usa SQLite temporário e verifica autorização, criação, leitura na tela original e ausência de edição na visão visitante. Isso não substitui a validação na VPS com o banco remoto.
