import jwt from "jsonwebtoken";import{config}from"../config.js";
export function auth(req,res,next){const h=req.headers.authorization||"";if(!h.startsWith("Bearer "))return res.status(401).json({error:"Authentication required"});try{const p=jwt.verify(h.slice(7),config.jwtSecret);req.user={id:Number(p.sub),email:p.email,role:p.role,name:p.name};next();}catch{return res.status(401).json({error:"Session expired. Sign in again."});}}
export function owner(req,res,next){if(req.user?.role!=="owner")return res.status(403).json({error:"Owner permission required"});next();}
