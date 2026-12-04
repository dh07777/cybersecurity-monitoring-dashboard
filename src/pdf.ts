import {jsPDF} from 'jspdf';
import type {Alert} from './types';
export function exportPdf(rows:Alert[],meta:{logs:number;conns:number},from:string,to:string):void{
const d=new jsPDF({unit:'pt',format:'a4'});const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),m=40;let y=m;
const line=(t:string,size=10,bold=false):void=>{d.setFont('helvetica',bold?'bold':'normal');d.setFontSize(size);
for(const l of d.splitTextToSize(t,W-2*m) as string[]){if(y>H-m){d.addPage();y=m}d.text(l,m,y);y+=size+4}};
line('Security Report',20,true);line(`Generated: ${new Date().toLocaleString()}`);line(`Range: ${from||'start'} to ${to||'now'}`);
line(`${rows.length} alerts, ${rows.filter(a=>a.origin==='imported').length} imported, ${meta.logs} log entries, ${meta.conns} connections.`);
line('All records are user-entered or imported and have not been verified as live intelligence.');y+=8;line('Summary by severity',14,true);
for(const s of ['critical','high','medium','low'])line(`${s.toUpperCase()}: ${rows.filter(a=>a.severity===s).length} total, ${rows.filter(a=>a.severity===s&&(a.status==='open'||a.status==='investigating')).length} unresolved`);
y+=8;line('Alert detail',14,true);
for(const a of rows){line(`[${a.severity.toUpperCase()}] ${a.title}`,10,true);line(`${a.category} | ${a.status} | ${a.origin} | ${new Date(a.createdAt).toLocaleString()}`,9);if(a.description)line(a.description,9);y+=4}
d.save('security-report.pdf')}
