import pg from "pg";import{config}from"./config.js";const{Pool}=pg;
export const pool=new Pool({connectionString:config.databaseUrl||undefined,ssl:config.databaseSsl?{rejectUnauthorized:false}:undefined,max:12,idleTimeoutMillis:30000,connectionTimeoutMillis:8000});
pool.on("error",e=>console.error("PostgreSQL pool error",e));export const query=(s,p=[])=>pool.query(s,p);
export async function transaction(work){const c=await pool.connect();try{await c.query("BEGIN");const v=await work(c);await c.query("COMMIT");return v;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}}
