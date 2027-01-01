/* Pure review helpers; no network, identity inference or persistence. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ReviewCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  const normalize=v=>String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en-US').trim().replace(/\s+/g,' ');
  function cleanNames(names){
    if(!Array.isArray(names))return [];
    const seen=new Set();
    return names.filter(n=>typeof n==='string').map(n=>n.trim().replace(/\s+/g,' ')).filter(n=>{
      const key=normalize(n);if(!key||seen.has(key)||n.length>120)return false;seen.add(key);return true;
    });
  }
  const confirmedNames=(id,{people={},reviewed={},conflicts={}})=>reviewed[id]===true&&!conflicts[id]?cleanNames(people[id]):[];
  const matches=(names,q)=>{const words=normalize(q).split(' ').filter(Boolean);return words.length===0||cleanNames(names).some(n=>words.every(w=>normalize(n).includes(w)))};
  function selectPhotos(items,{groups=[],covers={},hidden={},mode='curated',query='',names=()=>[],status=()=>'',reviewFilter='all',filterType='all'}={}){
    const matchesList=items.filter(p=>(filterType==='all'||(p.filename||'').toLowerCase().includes('template')===(filterType==='strips'))&&(reviewFilter==='all'||status(p)===reviewFilter)&&matches(names(p),query));
    if(!groups.length||mode==='all')return matchesList;
    const byId=new Map(matchesList.map(p=>[p.id,p]));
    return groups.filter(g=>mode==='hidden'?hidden[g.representative]:!hidden[g.representative]).flatMap(g=>{
      const preferred=g.members.includes(covers[g.representative])?covers[g.representative]:g.representative;
      return [byId.get(preferred)||g.members.map(id=>byId.get(id)).find(Boolean)].filter(Boolean);
    });
  }
  const fileStem=p=>String(p.filename||p.id).replace(/\.[^.]+$/,'');
  // Validates the actual response before offering a native file save.
  function imageType(bytes){
    const b=new Uint8Array(bytes);
    if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
    if(b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'image/webp';
    return '';
  }
  function downloadPlan(p,{highReady=false,previewReady=false}={}){
    const v=p.variants||{},stem=fileStem(p);
    if(highReady&&v.download)return {url:v.download,filename:stem+'-gallery.jpg',label:'Download JPEG',detail:[p.downloadWidth&&p.downloadHeight?p.downloadWidth+' × '+p.downloadHeight:'',p.downloadBytes?Math.round(p.downloadBytes/1024)+' KB':'','gallery-quality JPEG (not original)'].filter(Boolean).join(' · ')};
    if(previewReady&&v.thumbnail)return {url:v.thumbnail,filename:stem+'-preview.webp',label:'Download small WebP preview',detail:'High-resolution JPEG unavailable · small WebP preview'};
    return null;
  }
  function shareTarget(href,path,knownIds){
    if(!['#/','#/album','#/guests','#/photobooth','#/film'].includes(path)){
      if(!path.startsWith('#/photo/'))throw Error('Unsupported share destination');
      const id=decodeURIComponent(path.slice(8));
      if(!knownIds.has(id))throw Error('Unknown photograph');
      path='#/photo/'+encodeURIComponent(id);
    }
    const u=new URL(href);if(!['https:','http:','file:'].includes(u.protocol))throw Error('Unsupported URL');
    u.search='';u.hash=path.slice(1);return u.href;
  }
  // Exports from others are treated as review proposals, not identity evidence.
  function mergeReview(current,incoming,photos,groups){
    if(!['sanjuli-guest-review-v1','sanjuli-guest-review-v2'].includes(incoming?.format))throw Error('Unknown review format');
    for(const key of ['people','representatives','reviewed','hiddenGroups','conflicts','suggestions'])if(incoming[key]!=null&&(typeof incoming[key]!=='object'||Array.isArray(incoming[key])))throw Error('Invalid '+key);
    const out=JSON.parse(JSON.stringify(current)), byId=new Set(photos.map(p=>p.id)), byGroup=new Map(groups.map(g=>[g.representative,g]));let issues=0,skipped=0;
    for(const [id,value] of Object.entries(incoming.people||{})){
      if(!byId.has(id)||!Array.isArray(value)||value.some(n=>typeof n!=='string')){skipped++;continue}
      const names=cleanNames(value),local=out.people[id],eq=JSON.stringify(cleanNames(local).map(normalize).sort())===JSON.stringify(names.map(normalize).sort());
      if(Array.isArray(local)&&!eq){out.conflicts[id]={...out.conflicts[id],local,incoming:names};issues++}
      else {out.people[id]=local??names;if(incoming.reviewed?.[id]===true)out.reviewed[id]=true}
    }
    for(const [id,rep] of Object.entries(incoming.representatives||{})){
      if(!byGroup.get(id)?.members.includes(rep)){skipped++;continue}
      if(out.representatives[id]&&out.representatives[id]!==rep){out.conflicts[id]={...out.conflicts[id],localCover:out.representatives[id],incomingCover:rep};issues++}
      else out.representatives[id]=rep;
    }
    for(const [id,value] of Object.entries(incoming.hiddenGroups||{})){
      if(!byGroup.has(id)||typeof value!=='boolean'){skipped++;continue}
      if(id in out.hiddenGroups&&out.hiddenGroups[id]!==value){out.conflicts[id]={...out.conflicts[id],localHidden:out.hiddenGroups[id],incomingHidden:value};issues++}
      else out.hiddenGroups[id]=value;
    }
    for(const [id,c] of Object.entries(incoming.conflicts||{})){
      if(!byId.has(id)||!c||typeof c!=='object'||Array.isArray(c)){skipped++;continue}
      const allowed={};
      for(const k of ['local','incoming'])if(Array.isArray(c[k]))allowed[k]=cleanNames(c[k]);
      for(const k of ['localCover','incomingCover'])if(byGroup.get(id)?.members.includes(c[k]))allowed[k]=c[k];
      for(const k of ['localHidden','incomingHidden'])if(byGroup.has(id)&&typeof c[k]==='boolean')allowed[k]=c[k];
      if(Object.keys(allowed).length)out.conflicts[id]={...allowed,...out.conflicts[id]};
    }
    for(const [id,names] of Object.entries(incoming.suggestions||{})){
      if(!byId.has(id)||!Array.isArray(names)){skipped++;continue}
      if(!out.reviewed[id])out.suggestions[id]=cleanNames([...(out.suggestions[id]||[]),...cleanNames(names)]);
    }
    return {state:out,issues,skipped};
  }
  return {normalize,cleanNames,confirmedNames,matches,selectPhotos,downloadPlan,imageType,shareTarget,mergeReview};
});
