import { randomBytes, randomUUID, createHash } from 'node:crypto';
const sha = token => createHash('sha256').update(token).digest('hex');
const services = ['hotel','air','bus'];
const sameRevision = (row, rev) => typeof rev === 'number' && Number.isSafeInteger(rev) && row.updated_at === rev;

export function publicationHandlers({ client, makeSnapshot, json, readJson }) {
  const withWrite = async (operation) => {
    const tx = await client.transaction('write');
    try {
      const response = await operation(tx);
      if (response.ok) await tx.commit();
      else await tx.rollback();
      return response;
    } finally {
      if (!tx.closed) await tx.rollback();
      tx.close();
    }
  };
  const getLink = async (db, digest) => (await db.execute({
    sql: 'SELECT l.id,l.proposal_id,l.revision,l.expires_at,l.revoked_at,v.public_snapshot,a.option_id,a.accepted_at,a.total_cents,a.publication_id AS accepted_link FROM proposal_publications l JOIN proposal_versions v ON v.proposal_id=l.proposal_id AND v.revision=l.revision LEFT JOIN proposal_acceptances a ON a.proposal_id=l.proposal_id WHERE l.token_digest=?',
    args: [digest],
  })).rows[0];
  const canRead = (row, now) => row && row.revoked_at === null && (row.expires_at > now || row.accepted_link === row.id);
  const parseSnapshot = row => {
    try { const s=JSON.parse(row.public_snapshot); return typeof s.payload==='string' && Array.isArray(s.cents) ? s : null; }
    catch { return null; }
  };
  const acceptance = row => row.accepted_link === row.id
    ? { hotelIndex: Number(row.option_id), acceptedAt: new Date(Number(row.accepted_at)).toISOString(), total: row.total_cents/100 }
    : null;

  return {
    async publish(id, who, request) {
      if (request.method !== 'POST') return json({},405);
      if (typeof makeSnapshot !== 'function') return json({erro:'Publicação não configurada.'},503);
      let data;
      try { data=await readJson(request); } catch { return json({},400); }
      return withWrite(async (tx) => {
        const isAdmin = who.role === 'admin';
        const existing = (await tx.execute({sql:'SELECT owner_id,payload,updated_at FROM bunny_proposals WHERE id=?'+(isAdmin?'':' AND owner_id=?'),args:isAdmin?[id]:[id,who.id]})).rows[0];
        if (!existing) return json({},404);
        if (!sameRevision(existing,data.updated_at)) return json({erro:'Reabra o rascunho antes de gerar o link.'},409);
        if ((await tx.execute({sql:'SELECT proposal_id FROM proposal_acceptances WHERE proposal_id=?',args:[id]})).rows.length) return json({erro:'Esta proposta já foi aceita.'},409);
        const commission = await tx.execute({sql:'SELECT service,kind,amount FROM seller_proposal_commissions WHERE seller_id=?',args:[existing.owner_id]});
        const config = await tx.execute({sql:'SELECT updated_at FROM proposal_workspace_settings WHERE key=?',args:['commission:'+existing.owner_id]});
        if (commission.rows.length!==3 || !config.rows.length || data.commissionUpdatedAt!==new Date(Number(config.rows[0].updated_at)).toISOString()) {
          return json({erro:'Atualize as regras de comissão antes de gerar o link.'},409);
        }
        const rates = Object.fromEntries(services.map(service=>{
          const row=commission.rows.find(x=>x.service===service);
          return [service,{kind:row?.kind,value:Number(row?.amount)/100}];
        }));
        const settings = (await tx.execute({sql:"SELECT value_json FROM proposal_workspace_settings WHERE key='payment_rules'"})).rows[0];
        let snapshot;
        try { snapshot=makeSnapshot(JSON.parse(existing.payload).encoded,rates,settings ? JSON.parse(settings.value_json) : undefined); }
        catch { return json({erro:'Revise as datas, hospedagem e valores do rascunho.'},422); }
        const now=Date.now(), expiry=now+86400000, pub=randomUUID(), token=randomBytes(24).toString('hex');
        const number=(await tx.execute({sql:'SELECT COALESCE(MAX(revision),0)+1 AS n FROM proposal_versions WHERE proposal_id=?',args:[id]})).rows[0].n;
        await tx.execute({sql:'INSERT INTO proposal_versions VALUES (?,?,?,?,?,?)',args:[id,number,who.id,existing.payload,JSON.stringify(snapshot),now]});
        await tx.execute({sql:'UPDATE proposal_publications SET revoked_at=? WHERE proposal_id=? AND revoked_at IS NULL',args:[now,id]});
        await tx.execute({sql:'INSERT INTO proposal_publications VALUES (?,?,?,?,?,?,NULL)',args:[pub,id,number,sha(token),now,expiry]});
        await tx.execute({sql:"INSERT INTO proposal_audit_events VALUES (?,?,?,'publicacao',?)",args:[randomUUID(),who.id,id,now]});
        return json({path:'/p/'+token, expiresAt:new Date(expiry).toISOString()},201);
      });
    },
    async view(token) {
      const now=Date.now();
      const row=await getLink(client,sha(token));
      if (!canRead(row,now)) return json({},404);
      const snapshot=parseSnapshot(row);
      if (!snapshot) return json({},404);
      return json({payload:snapshot.payload,acceptance:acceptance(row),expiresAt:new Date(Number(row.expires_at)).toISOString()});
    },
    async accept(token, request) {
      let input;
      try { input=await readJson(request); } catch { return json({},400); }
      if (input?.agreed!==true || !Number.isSafeInteger(input.hotelIndex) || input.hotelIndex<0 || !Number.isSafeInteger(input.totalCents)) return json({},400);
      return withWrite(async tx => {
        const now=Date.now();
        const row=await getLink(tx,sha(token));
        if (!canRead(row,now)) return json({},404);
        const snapshot=parseSnapshot(row);
        if (!snapshot || snapshot.cents[input.hotelIndex]!==input.totalCents) return json({erro:'O valor não corresponde ao link exibido.'},409);
        const prior=acceptance(row);
        if (prior) return prior.hotelIndex===input.hotelIndex ? json({acceptance:prior}) : json({erro:'Outra opção já foi aceita.'},409);
        if (row.accepted_link) return json({erro:'Esta proposta já foi aceita.'},409);
        await tx.execute({
          sql:"INSERT INTO proposal_acceptances VALUES (?,?,?,?,?,'BRL',?,?)",
          args:[row.proposal_id,row.id,row.revision,String(input.hotelIndex),input.totalCents,row.public_snapshot,now],
        });
        await tx.execute({sql:"INSERT INTO proposal_audit_events (id,proposal_id,event_type,occurred_at) VALUES (?,?,'aceite',?)",args:[randomUUID(),row.proposal_id,now]});
        return json({acceptance:{hotelIndex:input.hotelIndex,acceptedAt:new Date(now).toISOString(),total:input.totalCents/100}},201);
      });
    },
  };
}
