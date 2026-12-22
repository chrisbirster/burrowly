export async function api<T>(path:string, body?:unknown):Promise<T>{
  const response=await fetch("/api"+path,{method:body===undefined?"GET":"POST",credentials:"same-origin",headers:body===undefined?{}:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  if(!response.ok)throw new Error(response.status===429?"Too many requests. Please wait and try again.":response.status===401?"Invalid or expired link. Request a new one.":"Something went wrong. Please try again.");
  return response.json() as Promise<T>;
}
export type Account={id:string;email:string};
