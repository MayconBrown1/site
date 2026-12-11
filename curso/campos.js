export const campos={nome:120,descricao:2500,imagem:1500,link:1500,preco:40,modalidade:60};
export function urlSegura(v, base = location.origin){
  if(typeof v!=="string" || !v || v.includes("\\")) return "";
  try {
    const u=new URL(v,base);
    if(u.protocol!=="https:" || u.username || u.password) return "";
    return /^https:\/\//i.test(v) || (v.startsWith("/") && !v.startsWith("//") && u.origin===new URL(base).origin) ? u.href : "";
  } catch {return "";}
}
export function normalizar(d){
  const item={};
  for(const [k,n] of Object.entries(campos)){
    item[k]=String(d[k]??"").trim();
    if(item[k].length>n) throw new Error("Confira o tamanho dos campos.");
  }
  if(!item.nome || !item.descricao || !urlSegura(item.link) || (item.imagem && !urlSegura(item.imagem))) throw new Error("Preencha nome, descrição e um link HTTPS válido. A imagem é opcional.");
  return {...item,publicado:d.publicado===true};
}
