// Run inside the app container. No customer data or credentials are printed.
const base = (process.env.FREELLMAPI_BASE_URL || "http://freellmapi:3001/v1").replace(/\/$/, "");
const key = process.env.FREELLMAPI_API_KEY?.trim();
if (!key) throw new Error("FREELLMAPI_API_KEY ausente no container.");
const primary = process.env.FREELLMAPI_IMAGE_MODEL?.trim() || "gemini-3.6-flash";
const fallback = (process.env.FREELLMAPI_IMAGE_FALLBACK_MODELS ?? "gemini-3.5-flash").split(",").map(s=>s.trim()).filter(Boolean);
const chain = process.env.FREELLMAPI_IMAGE_VISION_CHAIN?.trim();
const models = [...new Set([primary,...fallback].slice(0,chain?2:3).concat(chain?[chain]:[]))];
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKElEQVR4nO3NMQEAAAjDMMC/ZzDBvlRA01vZJvwHAAAAAAAAAAAAbx2jxAE/i2AjOgAAAABJRU5ErkJggg==";
for (const model of models) {
  const start=Date.now();
  try {
    const r=await fetch(base+"/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},signal:AbortSignal.timeout(35000),body:JSON.stringify({model,messages:[{role:"user",content:[{type:"text",text:"Identify the solid color of this image. Return JSON with color equal to red, green or blue."},{type:"image_url",image_url:{url:image}}]}],response_format:{type:"json_schema",json_schema:{name:"vision_check",strict:true,schema:{type:"object",properties:{color:{type:"string",enum:["red","green","blue"]}},required:["color"],additionalProperties:false}}}})});
    const data=await r.json().catch(()=>({}));
    const e=data.error??{};
    const msg=typeof e.message==="string"?e.message:"";
    const safeCode=typeof e.code==="string"&&/^[a-z0-9_-]{1,80}$/i.test(e.code)?e.code:null;
    const reason=r.ok?"success":r.status===429?"quota/cooldown":r.status===401?"invalid_key":r.status===403?"permission":/no_vision_model|no.*vision|no.*key/i.test(safeCode+" "+msg)?"vision_or_key":/timeout|aborted/i.test(msg)?"upstream_timeout":"provider_error";
    let valid=false;
    try {valid=JSON.parse(data.choices?.[0]?.message?.content??"null")?.color==="red";} catch {}
    console.log(JSON.stringify({model,status:r.status,reason,code:safeCode,visionJsonCorrect:valid,elapsedMs:Date.now()-start,retryAfter:r.headers.get("retry-after")}));
    if(r.status===401||r.status===403) break;
  } catch(e) {console.log(JSON.stringify({model,reason:e?.name==="TimeoutError"||e?.name==="AbortError"?"timeout":"connection_error",elapsedMs:Date.now()-start}));}
}
