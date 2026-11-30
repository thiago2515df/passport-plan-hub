// Run inside the app container. No customer data or credentials are printed.
const base = (process.env.FREELLMAPI_BASE_URL || "http://freellmapi:3001/v1").replace(/\/$/, "");
const key = process.env.FREELLMAPI_API_KEY?.trim();
if (!key) throw new Error("FREELLMAPI_API_KEY ausente no container.");
const primary = process.env.FREELLMAPI_IMAGE_MODEL?.trim() || "gemini-3.6-flash";
const fallback = (process.env.FREELLMAPI_IMAGE_FALLBACK_MODELS ?? "gemini-3.5-flash").split(",").map(s=>s.trim()).filter(Boolean);
const chain = process.env.FREELLMAPI_IMAGE_VISION_CHAIN?.trim();
const models = [...new Set([primary,...fallback].slice(0,chain?2:3).concat(chain?[chain]:[]))];
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKElEQVR4nO3NMQEAAAjDMMC/ZzDBvlRA01vZJvwHAAAAAAAAAAAAbx2jxAE/i2AjOgAAAABJRU5ErkJggg==";
// Probe text first, then vision, then structured vision only if the earlier steps work.
const schema={type:"json_schema",json_schema:{name:"vision_check",strict:true,schema:{type:"object",properties:{color:{type:"string",enum:["red","green","blue"]}},required:["color"],additionalProperties:false}}};
function signals(msg) {
  // Report only known indicators, never raw responses, keys, or customer information.
  const patterns={
    provider_key_invalid:/API_KEY_INVALID|API key not valid|API key expired|invalid api key/i,
    provider_permission:/PERMISSION_DENIED|permission denied|not authorized|API_KEY_SERVICE_BLOCKED/i,
    model_not_found:/NOT_FOUND|model_not_found|model.*not supported/i,
    schema_unsupported:/response.?schema|response.?format|responseMimeType|json.schema|structured.output/i,
    image_invalid:/invalid.*image|image.*invalid|unsupported.*image|inline.?data/i,
    quota:/RESOURCE_EXHAUSTED|rate.limit|quota|cooldown/i,
    timeout:/timeout|timed out|aborted/i,
    no_vision:/no_vision_model|no vision.capable model/i,
    other_routes_missing_key:/skipped.*no key|no key configured/i,
    invalid_argument:/INVALID_ARGUMENT|HTTP 400/i,
    region:/location is not supported|region.*not supported/i,
  };
  return Object.entries(patterns).filter(([,p])=>p.test(msg)).map(([name])=>name);
}
async function probe(model,stage) {
  const start=Date.now();
  const content=stage==="text"?"Reply only OK":[{type:"text",text:stage==="vision"?"What solid color is the image? Reply only red, green or blue.":"Identify the solid color. Return JSON with color equal to red, green or blue."},{type:"image_url",image_url:{url:image}}];
  try {
    const r=await fetch(base+"/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},signal:AbortSignal.timeout(35000),body:JSON.stringify({model,messages:[{role:"user",content}],...(stage==="json"?{response_format:schema}:{})})});
    const data=await r.json().catch(()=>({})), e=data.error??{};
    const value=data.choices?.[0]?.message?.content;
    let correct=false;
    if(typeof value==="string"){
      if(stage==="json"){try{correct=JSON.parse(value)?.color==="red";}catch{}}
      else correct=value.trim().toLowerCase()===(stage==="text"?"ok":"red");
    }
    const code=typeof e.code==="string"&&/^[a-z0-9_-]{1,80}$/i.test(e.code)?e.code:null;
    console.log(JSON.stringify({model,stage,status:r.status,code,signals:signals(typeof e.message==="string"?e.message:""),correct,elapsedMs:Date.now()-start}));
    return {ok:r.ok&&correct,status:r.status};
  } catch(e){console.log(JSON.stringify({model,stage,reason:e?.name==="TimeoutError"||e?.name==="AbortError"?"timeout":"connection_error",elapsedMs:Date.now()-start}));return {ok:false,status:0};}
}
for(const model of models){
  const textResult=await probe(model,"text");
  if(textResult.status===401||textResult.status===403)break;
  if(!textResult.ok)continue;
  const visionResult=await probe(model,"vision");
  if(visionResult.status===401||visionResult.status===403)break;
  if(!visionResult.ok)continue;
  const jsonResult=await probe(model,"json");
  if(jsonResult.status===401||jsonResult.status===403)break;
  if(jsonResult.ok){console.log("MODELO APROVADO: "+model);break;}
}
