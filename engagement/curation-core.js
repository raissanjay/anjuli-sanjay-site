(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.CurationCore=a})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const valid=new Set(['keep','hide']);
 function apply(items,groups,state={},mode='curated',queryMatch=()=>true){
  const by=new Map(items.map(p=>[p.id,p])),dec=state.decisions||{},covers=state.covers||{},hidden=state.hiddenGroups||{};
  const accepted=id=>by.has(id)&&dec[id]!=='hide'&&queryMatch(by.get(id));
  if(mode==='all') {const hiddenIds=new Set(groups.filter(g=>hidden[g.representative]).flatMap(g=>g.members));return items.filter(p=>!hiddenIds.has(p.id)&&accepted(p.id))}
  if(!groups.length)return items.filter(p=>accepted(p.id));
  return groups.flatMap(g=>{
   if(hidden[g.representative])return [];
   const ids=g.members.filter(accepted);
   const explicit=ids.filter(id=>dec[id]==='keep');
   if(explicit.length)return explicit.map(id=>by.get(id));
   // An explicitly hidden cover is never silently replaced by another near duplicate.
   const pref=g.members.includes(covers[g.representative])?covers[g.representative]:g.representative;
   if(dec[pref]==='hide')return [];
   return [by.get(accepted(pref)?pref:ids[0])].filter(Boolean);
  });
 }
 function validate(data,items,groups){
  if(!data||!['sanjuli-private-review-v1','sanjuli-guest-review-v2','sanjuli-guest-review-v1'].includes(data.format))throw Error('Unsupported review format');
  const all=new Map(items.map(p=>[p.id,p])),gs=new Map(groups.map(g=>[g.representative,g])),out={decisions:{},people:{},reviewed:{},covers:{},hiddenGroups:{},conflicts:{}};
  for(const [k,v] of Object.entries(data.decisions||{}))if(all.get(k)?.collection==='guests'&&valid.has(v))out.decisions[k]=v;
  for(const [k,v] of Object.entries(data.people||{}))if(['guests','photobooth'].includes(all.get(k)?.collection)&&Array.isArray(v)&&v.every(n=>typeof n==='string'))out.people[k]=v;
  for(const [k,v] of Object.entries(data.reviewed||{}))if(['guests','photobooth'].includes(all.get(k)?.collection)&&v===true)out.reviewed[k]=v;
  for(const [k,v] of Object.entries(data.covers||data.representatives||{}))if(gs.get(k)?.members.includes(v))out.covers[k]=v;
  for(const [k,v] of Object.entries(data.hiddenGroups||{}))if(gs.has(k)&&typeof v==='boolean')out.hiddenGroups[k]=v;
  for(const [k,v] of Object.entries(data.conflicts||{}))if(all.has(k)&&v&&typeof v==='object')out.conflicts[k]=v;
  return out;
 }
 return {apply,validate};
});
