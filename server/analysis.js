import { z } from 'zod';
export const fields = ['Scope','Features','Design','Audience','Timeline','Budget','Content ownership','Acceptance criteria'];
const item = z.object({field:z.enum(fields),title:z.string().min(1).max(160),detail:z.string().max(600),status:z.enum(['confirmed','unclear','missing']),evidence:z.string().max(500)});
export const schema=z.object({requirements:z.array(item).min(1).max(40),questions:z.array(z.string().min(1).max(300)).max(20)});
// Prefer a false "unclear" over inventing ownership. Only count an explicit
// actor-to-content assignment; a logo or a request for help is insufficient.
export function hasExplicitContentAssignment(quote) {
  if (/[?]/.test(quote) || /\b(?:need(?:s)? help|help (?:with|us|me)|not sure|not yet|tbd|to be confirmed|will not|won't|cannot|can't|do not|don't|does not|doesn't|no content|no photos|if|unless|maybe|might|but|however)\b/i.test(quote)) return false;
  const actor='(?:we|i|the client|client|our team|the team|our agency|the agency|the designer|the developer|the freelancer|the customer)';
  const content='(?:content|copy|text|photos?|photographs?|images?|descriptions?|assets|imagery|product information)';
  const assignment=new RegExp(`\\b${actor}\\s+(?:(?:will|shall|must)\\s+)?(?:provide|supply|create|write|deliver|produce|prepare)\\b[^.!?;]{0,100}\\b${content}\\b`,'i');
  const responsibility=new RegExp(`\\b${actor}\\s+(?:is|are|am)\\s+responsible\\s+for\\s+(?:providing|supplying|creating|writing|producing|preparing)?\\s*[^.!?;]{0,60}\\b${content}\\b`,'i');
  return assignment.test(quote)||responsibility.test(quote);
}
export function validate(raw,request,answers='') {
  const data=schema.parse(raw);
  data.requirements=data.requirements.map(r=>{
    const quote=r.evidence.trim();
    const origin=quote && request.includes(quote)?'request':quote && answers.includes(quote)?'clarification':null;
    if(r.status==='missing') return {...r,evidence:'',origin:null,detail:'To be confirmed'};
    if(!origin) return {...r,status:'unclear',evidence:'',origin:null,detail:'Needs review: no exact supporting quote was found.'};
    if(r.field==='Content ownership' && r.status==='confirmed' && !hasExplicitContentAssignment(quote)) return {...r,status:'unclear',title:'Content responsibility',detail:'Who supplies or creates the remaining content needs confirmation.',evidence:quote,origin};
    return {...r,title:r.status==='confirmed'?r.field:r.title,detail:r.status==='confirmed'?'Explicit source statement; review its meaning with the client.':r.detail,evidence:quote,origin};
  });
  for(const field of fields) if(!data.requirements.some(r=>r.field===field)) data.requirements.push({field,title:field,detail:'To be confirmed',status:'missing',evidence:'',origin:null});
  const confirmed=data.requirements.filter(r=>r.status==='confirmed' && r.evidence);
  const uniqueConfirmed=confirmed.filter((r,i)=>confirmed.findIndex(x=>x.evidence===r.evidence&&x.origin===r.origin)===i);
  const unresolved=fields.filter(field=>!resolved(data.requirements,field));
  const prompts={'Scope':'What pages and purchase flow are required?','Features':'Which features and integrations are required?','Design':'What design references and style requirements should be used?','Audience':'Who is the intended audience?','Timeline':'What is the exact deadline?','Budget':'What is the approved budget?','Content ownership':'Who will provide the content and assets?','Acceptance criteria':'What acceptance criteria determine completion?'};
  data.questions=[...unresolved.map(f=>prompts[f]),...data.questions.filter(q=>!unresolved.some(f=>prompts[f].toLowerCase()===q.toLowerCase()))].slice(0,20);
  data.summary=['Confirmed source details:',...(uniqueConfirmed.length?uniqueConfirmed.map(r=>`- ${r.evidence} (${r.origin==='request'?'original request':'client clarification'})`):['- None verified.']), '', 'To be confirmed:',...(unresolved.length?unresolved.map(x=>`- ${x}: To be confirmed`):['- Review all details with the client.'])].join('\n');
  data.deliverables=[...new Set(confirmed.filter(r=>['Scope','Features'].includes(r.field)).map(r=>r.evidence))];
  data.readiness=readiness(data.requirements);
  return data;
}
function resolved(items,field){const matching=items.filter(r=>r.field===field);return matching.some(r=>r.status==='confirmed'&&r.evidence)&&matching.every(r=>r.status==='confirmed'&&r.evidence);}
export function readiness(items){const confirmed=fields.filter(f=>resolved(items,f)).length;return {confirmed,total:fields.length,score:Math.round(100*confirmed/fields.length)};}
export function score(items){return readiness(items).score;}
export function demo(request,answers=''){
  const source=request+(answers?'\n'+answers:'');
  const patterns=[['Scope',/\b(e-commerce website|website|web app|application|platform)\b/i],['Features',/\b(login|payment|booking|dashboard|checkout|search)\b/i],['Design',/\b(modern|design)\b/i],['Audience',/\b(customers|students|businesses)\b/i],['Timeline',/\b(quickly|asap|urgent)\b/i],['Budget',/\b(budget)\b/i],['Content ownership',/\b(content|logo)\b/i],['Acceptance criteria',/\b(acceptance criteria)\b/i]];
  const requirements=patterns.map(([field,re])=>{const m=source.match(re);const conservative=['Design','Timeline','Budget','Content ownership','Acceptance criteria'].includes(field);return {field,title:field,detail:m?(conservative?'Mentioned but details need agreement.':`Mentioned: ${m[0]}`):'To be confirmed',status:m?(conservative?'unclear':'confirmed'):'missing',evidence:m?.[0]||''};});
  return validate({requirements,questions:requirements.filter(r=>r.status!=='confirmed').map(r=>`What are the agreed details for ${r.field.toLowerCase()}?`)},request,answers);
}
