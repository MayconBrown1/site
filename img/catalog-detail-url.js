export function validId(id){
  return typeof id==="string" && /^[a-zA-Z0-9_-]{1,150}$/.test(id);
}
export function detailPath(kind,id){
  if((kind!=="curso"&&kind!=="ferramentas") || !validId(id)) return "";
  return "/"+kind+"/produto/?"+new URLSearchParams({id}).toString();
}
