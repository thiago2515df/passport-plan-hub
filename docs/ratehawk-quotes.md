# RateHawk no sistema de propostas

O botão RateHawk substitui a opção de busca Booking.com no editor, para desktop e celular.
As propostas existentes, Airbnb e PassHub foram preservados. Nenhum endpoint de reserva é chamado.

## Homologação

- Configure no ambiente do servidor (nunca com prefixo VITE) `RATEHAWK_MODE=sandbox`,
  `RATEHAWK_SANDBOX_KEY_ID` e `RATEHAWK_SANDBOX_API_KEY`. Não comite o arquivo de configuração.
- A busca usa a hospedagem de teste Conrad Los Angeles e os quartos/datas do formulário.
  Usa cURL, conforme a consulta que passou na VPS. A imagem Docker inclui cURL.
- Escolha a tarifa no sandbox e abra **Ver como aparece para o cliente**. A visualização é privada,
  usa o mesmo componente da proposta e mostra um valor didático em reais (não é conversão da tarifa).
  Não envia o link, não confirma nem permite adicionar tarifa fictícia a uma proposta real.

## Uso real (pendente de acesso de produção)

- Só após aprovação da RateHawk, use `RATEHAWK_MODE=live` e as credenciais
  `RATEHAWK_LIVE_KEY_ID` e `RATEHAWK_LIVE_API_KEY`, separadas das de sandbox.
- `RATEHAWK_LIVE_CATALOG` recebe JSON de hotéis previamente verificados, por rótulo de destino.
  Exemplo estrutural (não é um catálogo válido): `{"Cidade, UF":[{"hid":123,"name":"Hotel Exemplo","address":"Endereço conferido"}]}`.
  A consulta é limitada a esse catálogo; não consulta todos os hotéis da cidade nem sincroniza conteúdo.
- Antes da primeira proposta real, verifique ocupação por quarto, valores em BRL, impostos e disponibilidade no fornecedor.
  Confirme o total no editor. A reserva continua manual.
- Não publicar a partir de uma revisão que faça o leitor local de passagens voltar à API antiga.
  Conferir a versão implantada e integrar esta alteração ao fluxo vigente antes de publicar.


## Fotos

Sincronize as fotos do hotel de teste uma vez, fora da busca, com
`python3 scripts/sync_ratehawk_sandbox_photos.py <sandbox.env> <photos.env>`.
Carregue o arquivo de saída como env_file do serviço app. Só URLs do CDN RateHawk são exibidas.
Em produção guarde as fotos no campo `photos` de cada hotel do catálogo sincronizado.
