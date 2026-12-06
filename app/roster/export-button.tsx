'use client';
import { useState } from 'react';
export default function ExportButton({text}:{text:string}){const [copied,setCopied]=useState(false);return <button className="btn btn-primary" onClick={async()=>{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1800)}}>{copied?'Copied to clipboard':'Copy Poképaste'}</button>}
