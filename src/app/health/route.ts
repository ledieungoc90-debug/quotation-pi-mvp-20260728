import { NextResponse } from "next/server";import{migrate,sqlite}from"@/db/client";
export async function GET(){try{migrate();sqlite.prepare("SELECT 1").get();return NextResponse.json({status:"ok"});}catch{return NextResponse.json({status:"error"},{status:503});}}
