const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {z}=require('zod');
const compile=(path)=>{const r=ts.transpileModule(fs.readFileSync(path,'utf8'),{fileName:path,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}); assert.deepEqual(r.diagnostics.filter(x=>x.category===ts.DiagnosticCategory.Error),[]);return r.outputText;};
const code=compile("src/lib/settings.functions.ts"); compile("src/routes/_authenticated/configuracoes.tsx");
const calls=[];
const auth={
  createUser: async (a)=>(calls.push(['create',a]),{data:{user:{id:'seller'}},error:null}),
  updateUserById: async (id,a)=>(calls.push(['authUpdate',a]),{data:{user:{id}},error:null}),
  getUserById: async()=>({data:{user:{id:'seller',banned_until:'far future',email:'nova@example.test',user_metadata:{name:'Nova pessoa',phone:''},app_metadata:requestUser?{seller_request:true}:{seller_manual_password:true}}},error:null}),
  inviteUserByEmail:async (email,a)=>(calls.push(['invite',email]),{data:{user:{id:'seller'}}}),
  deleteUser:async (id)=>(calls.push(['rollback',id]),{}),
};
let targetAdmin=false; const qs=(table)=>{let selectedRole; const q={select:()=>q,eq:(column,value)=>{if(column==='role')selectedRole=value;return q;},single:async()=>({data:{id:'seller',active:profileActive}}),then:(resolve)=>resolve({data:[]}),maybeSingle:async()=>({data:table==='profiles'?{active:profileActive}:selectedRole==='admin'&&!targetAdmin?null:{user_id:'seller'}}),update:(a)=>(calls.push(['dbUpdate',table,a]),q),insert:a=>(calls.push(['dbInsert',table,a]),Promise.resolve({})),upsert:a=>(calls.push(['dbUpsert',table,a]),Promise.resolve({}))};return q;};
let quotaAllowed=true; let requestUser=false; const sb={auth:{admin:auth},from:qs,rpc:async(name)=>({data:name==='consume_seller_signup_slot'?quotaAllowed:false})};
let isAdmin=true,profileActive=false,role='seller';
const ctx={supabase:{...sb,rpc:async(_,arg)=>({data:arg._role===role})},userId:'owner'};
const localRequire=(name)=>{
 if(name==='zod')return {z};
 if(name==='@tanstack/react-start')return {createServerFn:()=>{let v=x=>x;const b={middleware:()=>b,inputValidator:f=>(v=f,b),handler:f=>async args=>f({...args,data:v(args.data)})};return b;}};
 if(name.endsWith('/commission-rules'))return {commissionsSchema:z.any()};
 if(name.endsWith('/payment-rules'))return {paymentRulesSchema:z.object({})};
 if(name.endsWith('/client.server'))return {supabaseAdmin:sb};
 if(name.endsWith('access.server'))return {assertAdmin:async()=>{if(!isAdmin)throw Error('admin only')}};
 if(name.endsWith('commissions.server'))return {readCommissionSettings:async()=>({})};
 return {};
};
const mod={exports:{}};new Function('require','module','exports',code)(localRequire,mod,mod.exports);
const {createSeller,updateSeller,activateSeller,getAccess,requestSellerAccount,approveSellerRequest}=mod.exports;
const base={name:'Conta Teste',email:'TESTE@EXAMPLE.TEST',phone:'',permissions:{search_hotels:true,search_flights:true,create_proposals:true,manage_transport:true},commissions:{hotel:{kind:'percent',value:0},air:{kind:'percent',value:0},bus:{kind:'percent',value:0}}};
(async()=>{
 await assert.rejects(createSeller({context:ctx,data:base}));
 assert.equal(calls.length,0);
 isAdmin=false;await assert.rejects(createSeller({context:ctx,data:{...base,password:'Example-Password-Test!'}}),/admin only/);assert.equal(calls.length,0);isAdmin=true;
 const saved=await createSeller({context:ctx,data:{...base,password:'Example-Password-Test!'}});
 assert.equal(saved.active,false);
 assert.equal(calls[0][1].email,'teste@example.test');
 assert.equal(calls[0][1].email_confirm,false);
 assert.equal(calls[1][1].ban_duration,'876000h');
 assert.ok(calls.some(x=>x[0]==='dbInsert'&&x[1]==='user_roles'&&x[2].role==='seller'));
 assert.ok(calls.some(x=>x[0]==='dbUpdate'&&x[1]==='profiles'&&x[2].active===false));
 assert.ok(calls.filter(x=>x[0].startsWith('db')).every(x=>!JSON.stringify(x).includes('Example-Password-Test!')));
 assert.equal((await getAccess({context:ctx})).allowed,false);
 profileActive=true;assert.equal((await getAccess({context:ctx})).allowed,true);
 const data={id:'10000000-0000-4000-8000-000000000002',name:base.name,phone:'',active:true,permissions:base.permissions};
 calls.length=0;await updateSeller({context:ctx,data});assert.deepEqual(calls.find(x=>x[0]==='authUpdate')[1],{ban_duration:'none',email_confirm:true});
 calls.length=0;await updateSeller({context:ctx,data:{...data,active:false}});assert.equal(calls[0][1].ban_duration,'876000h');
 calls.length=0; profileActive=false; isAdmin=false;
 await assert.rejects(activateSeller({context:ctx,data:{id:data.id}}),/admin only/); assert.equal(calls.length,0);
 isAdmin=true; targetAdmin=true; await assert.rejects(activateSeller({context:ctx,data:{id:data.id}}),/Somente cadastros/); assert.equal(calls.length,0); targetAdmin=false; await activateSeller({context:ctx,data:{id:data.id}});
 assert.deepEqual(calls.find(x=>x[0]==='authUpdate')[1],{ban_duration:'none',email_confirm:true});
 assert.ok(calls.some(x=>x[0]==='dbUpdate'&&x[1]==='profiles'&&x[2].active===true));
 calls.length=0;await createSeller({context:ctx,data:{...base,active:true,redirectTo:'https://propostabsb.excursaobrasilia.com.br/reset-password'}});assert.equal(calls.filter(x=>x[0]==='invite').length,1);assert.equal(calls.filter(x=>x[0]==='create').length,0);
 const registration={name:'Nova pessoa',email:'nova@example.test',phone:'',password:'Test-Password-For-Seller-2026!'};
 calls.length=0; quotaAllowed=false;
 await assert.rejects(requestSellerAccount({data:registration}),/Não foi possível enviar/); assert.equal(calls.length,0);
 quotaAllowed=true; await requestSellerAccount({data:registration});
 assert.equal(calls[0][1].email_confirm,false); assert.deepEqual(calls[0][1].app_metadata,{seller_request:true});
 assert.ok(calls.every(x=>x[0]==='create'));
 calls.length=0; await assert.rejects(approveSellerRequest({context:ctx,data:{id:data.id,permissions:base.permissions,commissions:base.commissions}}),/não encontrado/);
 assert.equal(calls.length,0); requestUser=true; isAdmin=false;
 await assert.rejects(approveSellerRequest({context:ctx,data:{id:data.id,permissions:base.permissions,commissions:base.commissions}}),/admin only/);
 assert.equal(calls.length,0); isAdmin=true;
 await approveSellerRequest({context:ctx,data:{id:data.id,permissions:base.permissions,commissions:base.commissions}});
 const roleWrite=calls.findIndex(x=>x[0]==='dbInsert'&&x[1]==='user_roles');
 assert.ok(roleWrite>calls.findIndex(x=>x[0]==='authUpdate'&&x[1].email_confirm===true));
 assert.equal(calls[roleWrite][2].role,'seller');
 console.log('PASS: admin-only, inactive by default, seller role, no plain-text DB writes, active/suspend, permissions, single invite, TS and TSX syntax.');
})().catch(e=>{console.error(e);process.exitCode=1;});
