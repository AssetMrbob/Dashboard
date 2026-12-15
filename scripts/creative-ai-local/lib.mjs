import { createHmac } from "node:crypto"; import { execFileSync } from "node:child_process";
/** Rahasia acak per jalannya run.sh; hanya untuk cluster lokal sementara. */
export const DIR=process.env.CAI_DIR; export const SECRET=process.env.CAI_JWT;
const b=(x)=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url");
export const jwt=(c)=>{const h=b({alg:"HS256",typ:"JWT"})+"."+b({exp:Math.floor(Date.now()/1000)+86400,...c});return h+"."+createHmac("sha256",SECRET).update(h).digest("base64url")};
export const sql=(q)=>execFileSync("psql",["-X","-h",DIR+"/pg","-p","54329","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-At","-q","-c",q],{encoding:"utf8"}).trim();
export const people=Object.fromEntries(sql("select nickname||'|'||id from profiles").split("\n").map(x=>x.split("|")));
export const sessionOf=(n)=>{const id=people[n];const t=jwt({sub:id,role:"authenticated",aud:"authenticated",email:n+"@x.test"});return{access_token:t,token_type:"bearer",expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,refresh_token:"r-"+n,user:{id,aud:"authenticated",role:"authenticated",email:n+"@x.test",app_metadata:{},user_metadata:{},created_at:"2026-01-01T00:00:00Z"}}};
export const cookieOf=(n)=>({name:"sb-127-auth-token",value:"base64-"+b(JSON.stringify(sessionOf(n)))});
