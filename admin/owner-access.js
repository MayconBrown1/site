const ownerEmail = "mayconbrown083@gmail.com";
const ownerUid = "V2V9wAwTj9M29hO0wwblfZSLHCm2";
export const isOwnerEmail = email => typeof email === "string" && email.trim().toLowerCase() === ownerEmail;
export const isPrimaryOwner = user => user?.uid === ownerUid && isOwnerEmail(user.email);
const catalogProjects = new Set(["ferramentas-e-utilitarios","matriz-esportes"]);
export const isCatalogOwner = (user, app) => isOwnerEmail(user?.email)
  && catalogProjects.has(app?.options?.projectId);
export function showAdmin() { document.documentElement.removeAttribute("data-admin-pending"); }
export function lockAdmin() {
  if (!document.getElementById("owner-pending-style")) {
    const style = document.createElement("style");
    style.id = "owner-pending-style";
    style.textContent = 'html[data-admin-pending] body{visibility:hidden}html[data-admin-pending]::before{content:"Conferindo acesso ao painel…";display:block;padding:2rem;font:1rem system-ui}';
    document.head.append(style);
  }
  document.documentElement.setAttribute("data-admin-pending", "");
}
export function returnToAdminLogin() {
  lockAdmin();
  const next = location.pathname + location.search;
  location.replace("/admin/login.html?next=" + encodeURIComponent(next));
}
export function adminDestination(next) {
  if (!next?.startsWith("/") || next.startsWith("//")) return "/admin/";
  try {
    const url = new URL(next, location.origin);
    return url.origin === location.origin && !url.username && !url.password ? url.pathname + url.search : "/admin/";
  } catch { return "/admin/"; }
}
