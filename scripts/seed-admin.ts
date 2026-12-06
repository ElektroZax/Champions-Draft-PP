import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { hash } from 'bcryptjs';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key) throw new Error('Set Supabase URL and service role key');
const db=createClient(url,key,{auth:{persistSession:false}});
async function main(){const username=process.env.ADMIN_USERNAME||'admin';const password=process.env.ADMIN_INITIAL_PASSWORD;if(!password)throw new Error('Set ADMIN_INITIAL_PASSWORD explicitly; do not commit it');const password_hash=await hash(password,12);const {data:existing}=await db.from('players').select('id').eq('username',username).maybeSingle();if(existing){console.log('Admin already exists; refusing to overwrite credentials.');return;}const {error}=await db.from('players').insert({username,password_hash,role:'admin',status:'approved',credits:0,must_change_password:true});if(error)throw error;console.log(`Created admin ${username}. Change the initial password on first login.`)}
main().catch(e=>{console.error(e);process.exit(1)});
