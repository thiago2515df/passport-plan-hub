# Retenção do Arquivo de propostas (Supabase)

- Aprovadas não são alvo da rotina.
- Criadas/aguardando expiram 24 horas após a criação, mesmo se enviadas depois.
- Arquivadas e canceladas são excluídas 120 horas após o início do relógio de arquivo. Registros já arquivados ou cancelados recebem cinco dias completos a partir da primeira checagem da regra.
- Esta mudança apaga registros do banco, não arquivos de buckets, cópias de segurança ou outras tabelas independentes.

## Implantação coordenada

1. Verifique projeto alvo, versão ativa, existência da tabela de aceites e restrições de status. Faça a prévia de contagem por status e idade, sem alterar registros. Não use as credenciais do projeto da Bunny.
2. Valide a migração e a versão da aplicação em um Supabase de teste com dados sintéticos. A versão nova usa a função SQL, então a migração precisa preceder a ativação. Garanta que instâncias antigas não continuem executando a regra de 30 dias após a troca.
3. Para funcionar sem visitas ao site, habilite [Supabase Cron](https://supabase.com/docs/guides/cron) e configure um único agendamento, após validação e troca da aplicação. Execute a seguir **somente no projeto autorizado**:

```sql
select cron.schedule(
  'proposal-retention-5-days',
  '* * * * *',
  $job$select public.maintain_proposal_retention();$job$
);
```

4. Verifique a execução no painel Cron e o comportamento com uma proposta fictícia: link público vencido, item na aba Arquivo e exclusão apenas depois do prazo. Pause o agendamento se houver falha; não reverta o aplicativo para código que retoma a limpeza antiga sem avaliar o impacto. Desagendar não recupera registros já excluídos.
