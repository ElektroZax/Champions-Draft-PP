import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase-admin';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){const auth=req.headers.get('authorization');if(!process.env.CRON_SECRET||auth!==`Bearer ${process.env.CRON_SECRET}`)return NextResponse.json({error:'Unauthorized'},{status:401});const {data,error}=await adminDb.rpc('settle_expired_auctions');if(error)return NextResponse.json({error:error.message},{status:500});return NextResponse.json({settled:data??0});}
