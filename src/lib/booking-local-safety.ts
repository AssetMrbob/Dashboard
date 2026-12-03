/** Dev booking QA must use a loopback Supabase API, never a hosted database. */
export function bookingLocalWriteAllowed(env:string|undefined,url:string|undefined){
 if(env!=="development")return true;
 try{const parsed=new URL(url??"");return parsed.protocol==="http:"&&["127.0.0.1","localhost","[::1]"].includes(parsed.hostname)&&!parsed.username&&!parsed.password;}
 catch{return false;}
}
