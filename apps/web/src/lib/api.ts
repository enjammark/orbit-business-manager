const base=(import.meta.env.VITE_API_URL||"http://localhost:4000").replace(/\/$/,"");
const tokenKey="orbit.accessToken";
export const getToken=()=>localStorage.getItem(tokenKey);
export const setToken=(v:string)=>localStorage.setItem(tokenKey,v);
export const clearToken=()=>localStorage.removeItem(tokenKey);
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const headers=new Headers(options.headers||{});if(options.body&&!headers.has("Content-Type"))headers.set("Content-Type","application/json");
 const token=getToken();if(token)headers.set("Authorization","Bearer "+token);
 let response:Response;try{response=await fetch(base+"/api"+path,{...options,headers});}catch{throw new Error("Cannot reach the API. Check the server and API URL.");}
 const body=await response.json().catch(()=>({}));if(!response.ok){if(response.status===401)clearToken();throw new Error(body.error||"Request failed ("+response.status+")");}return body as T;
}
