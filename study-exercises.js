// The daily page is allowed extra practice beyond a chapter's core
// questions. Extra practice never changes the mark required for advancement.
window.LessonPractice=(()=>{
  'use strict';
  const grammar=new Map(),reading=new Map(),variants=new Map();
  const get=id=>grammar.get(id)||reading.get(id);
  const key=id=>Books.ourQuestion(id)?.book||get(id)?.book;
  const level=id=>grammar.has(id)||Books.grammar.has(id)?'grammar':'reading';
  const units=new Map();
  const ids=(u,s)=>units.get(u.id)?.[s]||[];
  // Each hand-authored question points back to an existing voiced example.
  // [word ID or null for a classroom model, translation override, Korean
  // prompt, answer, two foils, explanation, ...contextual grammar clozes]
  function build(){
    const samples=new Map([...NIKL_ROWS,...BOOK_WORDS].map(r=>[r[0],r[13]]));
    for(const [book,first] of Object.entries(STUDY_COMPANIONS)){
      const u=Books.units.get(book),i=u.models?2*u.models[4]:0;
      const model=u.models||u.response;
      const row={reading:[],grammar:[]};
      units.set(book,row);
      // Keep a stable ID and link to the actual passage instead of copying
      // its text. Separate clozes can test different parts of one passage.
      function cloze(source,[hi,d1,d2,why,occurrence=1]){
        const {passage,zh}=source;
        const gid=book+'c'+row.grammar.length;
        const pos=passage.split(hi,occurrence).join(hi).length;
        const sentence=passage.slice(0,pos)+'___'+passage.slice(pos+hi.length);
        grammar.set(gid,{id:gid,book,source:source.id,pattern:'语境填空 · '+hi,zh,attach:why,
          examples:[{ko:passage,hi,zh}],choices:[hi,d1,d2]});
        variants.set(gid,[{gid,sentence,answer:hi,distractors:[d1,d2],zh,why}]);
        row.grammar.push(gid);
      }
      const list=[first,...STUDY_PASSAGES[book]||[]];
      list.forEach(([ref,translation,prompt,a,b,c,explain,...drills],index)=>{
        const passage=!index&&window.STUDY_LINES?.[book]||(ref?samples.get(ref):model[i]),zh=translation||model[i+1];
        const id=book+'x'+(index||''),answer=(13*u.index+book.charCodeAt(0)+u.t.l+1+index*2)%3;
        const options=[b,c];options.splice(answer,0,a);
        const r={id,book,ref,band:'daily',title:u.zh+' · '+(ref?'词句精读':'情境精读')+(list.length>1?' '+(index+1):''),
          level:Books.label(u),passage,zh,choices:[a,b,c],questions:[{promptKo:prompt||'위 글의 내용과 같은 것을 고르십시오.',
            promptZh:prompt?'根据上文选出合适的答案。':'选择与上文内容相符的一项。',options,answer,explain}]};
        reading.set(id,r);row.reading.push(id);
        for(const drill of drills)cloze(r,drill);
      });
      if(STUDY_GAPS[book])cloze(Books.reading.get(book+'r'),STUDY_GAPS[book]);
    }
  }
  build();
  // A handbook link can teach the same construction or contrast a similar
  // expression. Offer the contrast last and show the author's explanation.
  function link(u,id){
    const matching=Books.ids(u,'grammar').filter(k=>BookGrammar.handbook(k)?.id===id);
    const key=matching.find(k=>!BOOK_COMPARISONS[k])||matching[0];
    return key?{key,note:BOOK_COMPARISONS[key]}:null;
  }
  function related(u,s){
    if(s!=='grammar')return ids(u,s);
    const refs=[...new Set(Books.ids(u,'grammar').map(k=>BookGrammar.handbook(k)?.id).filter(Boolean))];
    return [...refs.filter(id=>!link(u,id).note),...ids(u,s),...refs.filter(id=>link(u,id).note)];
  }
  function fill(u,s,held,extra,quantity,assignment,log,seen){
    const used=new Set([...held,...extra].map(t=>t.id));
    const core=Books.ids(u,s);
    const ids=[...related(u,s),...core].filter(id=>!used.has(id));
    ids.sort((a,b)=>Number(log.has(a))-Number(log.has(b))||(seen.get(b)??9999)-(seen.get(a)??9999));
    for(const id of ids){
      if(held.length>=quantity)break;
      held.push(assignment(id));
    }
    return held;
  }
  return {grammar,reading,variants,get,key,level,ids,link,related,fill};
})();
