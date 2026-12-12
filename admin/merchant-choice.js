const endpoint="https://merchant-feed-brown.brownn.workers.dev/selecionados";
export function merchantChoice({auth,kind,category,box,help}){
 let id=null, initial=false, loading=false, reason="", version=0, accessError="";
 const hint="Só entra na fonte do Google quando você marcar e salvar. O Google busca o arquivo uma vez por dia.";
 async function call(method,query,body){
  await auth.authStateReady();
  const user=auth.currentUser;
  if(!user)throw Object.assign(Error("Sem sessão no painel."),{code:"session"});
  let token;
  try{token=await user.getIdToken();}catch{throw Object.assign(Error("Sessão expirada."),{code:"session"});}
  const r=await fetch(endpoint+(query?"?"+query:""),{method,headers:{"Authorization":"Bearer "+token,...body?{"Content-Type":"application/json"}:{}},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(7000)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(Error(d.error||"Não consegui falar com a integração do Google."),{code:r.status});
  if(method==="GET"&&!Array.isArray(d.ids))throw Error("Resposta inválida da integração.");
  return d;
 }
 function render(){
  box.disabled=loading||!!reason||!!accessError;
  if(reason)box.checked=false;
  help.textContent=reason||(loading?"Conferindo a seleção no Google…":accessError||hint);
 }
 return {
  open(next,why=""){
   const v=++version;
   id=next||null;initial=false;reason=why;accessError="";box.checked=false;loading=true;render();
   call("GET",new URLSearchParams({kind,category})).then(d=>{
    if(v!==version)return;
    initial=Array.isArray(d.ids)&&d.ids.includes(id);
    box.checked=initial;
   }).catch(e=>{
    if(v!==version)return;
    accessError=(e.code==="session"?"O painel não conseguiu confirmar sua sessão.":e.code===401?"A integração não conseguiu validar a sessão do proprietário.":e.code?"A integração respondeu com erro ("+e.code+").":"Não foi possível conectar ao serviço do Google.")+" Você ainda pode salvar o cadastro sem alterar a seleção.";
   }).finally(()=>{if(v===version){loading=false;render();}});
  },
  guard(why=""){reason=why;render();},
  selection(){return !loading&&!accessError?{on:!box.disabled&&box.checked,before:initial}:null;},
  async withdraw(){
   if(!id)return;
   const d=await call("PUT",null,{kind,category,id,selected:false});
   if(d.selected!==false)throw Error("A desmarcação no Google não foi confirmada.");
   initial=false;
  },
  async select(savedId){
   if(!savedId)throw Error("O produto foi salvo, mas o catálogo não retornou o código do cadastro.");
   const d=await call("PUT",null,{kind,category,id:savedId,selected:true});
   if(d.selected!==true)throw Error("A seleção no Google não foi confirmada.");
   initial=true;
  }
 };
}
