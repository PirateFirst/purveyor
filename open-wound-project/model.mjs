// Open Wound Project demo domain. No identity, addresses, text notes, photos, or payments.
const freeze = value => {
  if (value && typeof value === 'object') {
    for (const member of Object.values(value)) freeze(member);
    Object.freeze(value);
  }
  return value;
};
export const fixtures = freeze({
  people: {
    river: {name:'River',alias:'River',region:'coast',asset:'portrait-river.svg',needs:['kit','transport','care']},
    sage: {name:'Sage',alias:'Sage',region:'forest',asset:'portrait-sage.svg',needs:['nutrition','clothing','admin']},
    willow: {name:'Willow',alias:'Willow',region:'forest',asset:'portrait-river.svg',needs:['kit','nutrition','care']},
    ash: {name:'Ash',alias:'Ash',region:'coast',asset:'portrait-sage.svg',needs:['transport','clothing','admin']},
  },
  caregivers: {mara:{name:'Mara'},leo:{name:'Leo'}},
  animals: {
    sol:{name:'Sol',region:'coast',asset:'animal.svg'},
    fern:{name:'Fern',region:'forest',asset:'animal.svg'},
  },
  records: {
    observation:['comfort','swelling','mobility'],
    measurement:['outline'],
    intervention:['dressing','supplies','transport'],
    milestone:['firstReview','steadyProgress','returnVisit'],
    appointment:['checkIn','followUp'],
    photo:['illustration'],
    referral:['clinic','outreach'],
  },
  contributions:['kit','nutrition','transport','care','clothing','admin'],
  products: {
    inner:{priceCents:2500,thresholdCents:10000,asset:'purveyor-coast.svg',category:'destinations',baseline:[{patronId:'iris',amountCents:4000},{patronId:'rowan',amountCents:3500}]},
    headliner:{priceCents:4000,thresholdCents:24000,asset:'purveyor-stage.svg',category:'mxtmverse',baseline:[{patronId:'rowan',amountCents:8000},{patronId:'moss',amountCents:6000}]},
    cenote:{priceCents:5000,thresholdCents:30000,asset:'purveyor-cenote.svg',category:'destinations',baseline:[{patronId:'moss',amountCents:12000},{patronId:'iris',amountCents:9000}]},
    coterie:{priceCents:3000,thresholdCents:15000,asset:'purveyor-stage.svg',category:'creators',baseline:[{patronId:'iris',amountCents:7000},{patronId:'moss',amountCents:4000}]},
    remote:{priceCents:1800,thresholdCents:9000,asset:'purveyor-stage.svg',category:'privileges',baseline:[{patronId:'rowan',amountCents:3600},{patronId:'iris',amountCents:1800}]},
    placement:{priceCents:7500,thresholdCents:45000,asset:'purveyor-coast.svg',category:'partners',baseline:[{patronId:'moss',amountCents:15000},{patronId:'rowan',amountCents:7500}]},
  },
  patrons:{harbor:{name:'Harbor'},iris:{name:'Iris'},rowan:{name:'Rowan'},moss:{name:'Moss'},
  },
  slots: {
    canopy:{nights:2,capacity:2,asset:'sanctuary.svg'},
    coast:{nights:3,capacity:1,asset:'sanctuary.svg'},
  },
});
export const roles = Object.freeze(['beneficiary','caregiver','contributor','organization','veterinary']);
const today='2026-12-21';
const has=(x,k)=>typeof k==='string' && Object.hasOwn(x,k);
const fail=code=>{throw new Error(code);};
const copy=x=>JSON.parse(JSON.stringify(x));
const person=(id,caregiver=null,events=[],published=null)=>({id,caregiver,consent:{story:!!published,photo:false},events,published});
export const initialState=()=>({
  version:1, nextId:11,
  people:{
    river:person('river','mara',[
      {id:'e1',kind:'observation',code:'comfort',day:'2026-12-06'},
      {id:'e2',kind:'measurement',code:'outline',day:'2026-12-06',lengthMm:26,widthMm:13},
      {id:'e3',kind:'intervention',code:'dressing',day:'2026-12-08'},
      {id:'e4',kind:'milestone',code:'firstReview',day:'2026-12-16'},
      {id:'e5',kind:'appointment',code:'checkIn',day:'2026-12-24'},
    ],'e4'),
    sage:person('sage','leo',[
      {id:'e6',kind:'observation',code:'mobility',day:'2026-12-07'},
      {id:'e7',kind:'intervention',code:'supplies',day:'2026-12-09'},
      {id:'e8',kind:'milestone',code:'steadyProgress',day:'2026-12-18'},
    ],'e8'),
  },
  animals:{sol:{id:'sol',events:[{id:'e9',kind:'intake',code:'rescue',day:'2026-12-12'}],supported:false}},
  orders:[], campaignReviews:{},
  contributions:[{id:'c10',kind:'care',code:'kit',personId:'river'}],
});
const policy=freeze({
  register:{roles:['beneficiary','caregiver'],keys:['personId']},
  assign:{roles:['caregiver','organization'],keys:['personId','caregiverId']},
  consent:{roles:['beneficiary'],keys:['personId','kind','allow']},
  record:{roles:['caregiver'],keys:['personId','kind','code','day','lengthMm','widthMm']},
  publish:{roles:['beneficiary'],keys:['personId','eventId']},
  contribute:{roles:['contributor','organization'],keys:['personId','code']},
  reserve:{roles:['contributor','organization'],keys:['personId','slot']},
  registerAnimal:{roles:['veterinary','organization'],keys:['animalId']},
  supportAnimal:{roles:['veterinary','contributor','organization'],keys:['animalId']},
  checkout:{roles:['contributor','organization'],keys:['productId','quantity','patronId','requestId']},
  campaignReview:{roles:['organization'],keys:['productId','approve']},
  allocate:{roles:['organization'],keys:['orderId','amountCents']},
  delete:{roles:['beneficiary'],keys:['personId']},
  reset:{roles,keys:[]},
});
function date(day){
  if (typeof day!=='string' || !/^(202[6-7])-\d{2}-\d{2}$/.test(day)) fail('invalid_day');
  const parsed=new Date(day+'T00:00:00.000Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10)!==day) fail('invalid_day');
  return day;
}
function measurement(n){if (!Number.isInteger(n) || n<1 || n>200) fail('invalid_measurement'); return n;}
function checkPerson(state,id){
  if (!has(fixtures.people,id) || !has(state.people,id)) fail('invalid_person');
  return state.people[id];
}
function visibleProfile(state,id){
  if (!has(fixtures.people,id) || !has(state.people,id)) return null;
  const p=state.people[id];
  const entry=p.consent.story && p.events.find(e=>e.id===p.published && e.kind==='milestone');
  if (!entry) return null;
  const f=fixtures.people[id];
  return {personId:id,alias:f.alias,region:f.region,asset:f.asset,needs:[...f.needs],milestone:{id:entry.id,kind:entry.kind,code:entry.code,day:entry.day}};
}
export function apply(state, role, action, data={}){
  if (!has(policy,action) || !policy[action].roles.includes(role)) fail('not_allowed');
  if (!data || ![Object.prototype,null].includes(Object.getPrototypeOf(data)) ||
      Reflect.ownKeys(data).some(k=>!policy[action].keys.includes(k))) fail('synthetic_only');
  if (action==='reset') return initialState();
  const n=copy(state);
  const id=data.personId;
  const pid=prefix=>prefix+n.nextId++;
  const emit=(kind,code,more)=>n.contributions.push({id:pid('c'),kind,code,...more});
  switch(action){
    case 'register':
      if (!has(fixtures.people,id)) fail('invalid_person');
      if (has(n.people,id)) fail('already_registered');
      n.people[id]=person(id);
      break;
    case 'assign':
      if (!has(fixtures.caregivers,data.caregiverId)) fail('invalid_caregiver');
      checkPerson(n,id).caregiver=data.caregiverId;
      break;
    case 'consent':{
      const p=checkPerson(n,id);
      if (!has(p.consent,data.kind) || typeof data.allow!=='boolean') fail('invalid_consent');
      p.consent[data.kind]=data.allow;
      if (!data.allow && data.kind==='story') p.published=null;
      // Existing synthetic photo-type events stay private, never included in the public projection.
      break;
    }
    case 'record':{
      const p=checkPerson(n,id);
      if (!p.caregiver) fail('no_caregiver');
      const {kind,code}=data;
      if (!has(fixtures.records,kind) || !fixtures.records[kind].includes(code)) fail('invalid_record');
      if (kind==='photo' && !p.consent.photo) fail('photo_consent_required');
      const event={id:pid('e'),kind,code,day:date(data.day??today)};
      if (kind==='measurement'){
        event.lengthMm=measurement(data.lengthMm);
        event.widthMm=measurement(data.widthMm);
      } else if ('lengthMm' in data || 'widthMm' in data) fail('invalid_record');
      p.events.push(event);
      p.events.sort((a,b)=>a.day.localeCompare(b.day));
      break;
    }
    case 'publish':{
      const p=checkPerson(n,id);
      if (!p.consent.story) fail('story_consent_required');
      if (!p.events.some(e=>e.id===data.eventId && e.kind==='milestone')) fail('invalid_milestone');
      p.published=data.eventId;
      break;
    }
    case 'contribute':{
      const profile=role==='organization' ? (checkPerson(n,id),fixtures.people[id]) : visibleProfile(n,id);
      if (!profile) fail('story_not_visible');
      if (!profile.needs.includes(data.code)) fail('invalid_contribution');
      emit('care',data.code,{personId:id});
      break;
    }
    case 'reserve':{
      if (!has(fixtures.slots,data.slot)) fail('invalid_slot');
      if (role==='organization') checkPerson(n,id);
      else if (!visibleProfile(n,id)) fail('story_not_visible');
      const slot=data.slot;
      if (n.contributions.some(c=>c.kind==='stay' && c.personId===id && c.slot===slot)) fail('already_reserved');
      if (n.contributions.filter(c=>c.kind==='stay' && c.slot===slot).length>=fixtures.slots[slot].capacity) fail('no_availability');
      emit('stay','night',{personId:id,slot});
      break;
    }
    case 'registerAnimal':{
      const {animalId}=data;
      if (!has(fixtures.animals,animalId)) fail('invalid_animal');
      if (has(n.animals,animalId)) fail('already_registered');
      n.animals[animalId]={id:animalId,events:[{id:pid('e'),kind:'intake',code:'rescue',day:today}],supported:false};
      break;
    }
    case 'supportAnimal':{
      const {animalId}=data;
      if (!has(fixtures.animals,animalId) || !has(n.animals,animalId)) fail('invalid_animal');
      if (n.animals[animalId].supported) fail('already_supported');
      n.animals[animalId].supported=true;
      n.animals[animalId].events.push({id:pid('e'),kind:'support',code:'vet',day:today});
      emit('vet','vet',{animalId});
      break;
    }
    case 'checkout':{
      const {productId,quantity,patronId='harbor'}=data;
      if (!has(fixtures.products,productId)) fail('invalid_product');
      if (!has(fixtures.patrons,patronId)) fail('invalid_patron');
      if (!Number.isInteger(quantity) || quantity<1 || quantity>5) fail('invalid_quantity');
      let requestId;
      if ('requestId' in data){
        if (typeof data.requestId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId)) fail('invalid_request_id');
        requestId=data.requestId.toLowerCase();
        const prior=n.orders.find(o=>o.requestId===requestId);
        if (prior){
          if (prior.productId!==productId || prior.quantity!==quantity || prior.patronId!==patronId) fail('request_conflict');
          return state;
        }
      }
      // A threshold is a review milestone, never a cap or entitlement.
      n.orders.push({id:pid('o'),productId,quantity,patronId,grossCents:fixtures.products[productId].priceCents*quantity,currency:'USD',allocationCents:null,...(requestId?{requestId}:{})});
      break;
    }
    case 'campaignReview':{
      const {productId,approve}=data;
      if (typeof approve!=='boolean') fail('invalid_approval');
      if (approve && !campaign(n,productId).crossed) fail('threshold_not_met');
      if (!has(fixtures.products,productId)) fail('invalid_product');
      n.campaignReviews??={};
      n.campaignReviews[productId]=approve;
      break;
    }
    case 'allocate':{
      const entry=n.orders.find(o=>o.id===data.orderId);
      if (!entry) fail('invalid_order');
      if (entry.allocationCents!==null) fail('already_allocated');
      if (!campaign(n,entry.productId).approved) fail('campaign_approval_required');
      const {amountCents}=data;
      if (!Number.isInteger(amountCents) || amountCents<1 || amountCents>entry.grossCents) fail('invalid_allocation');
      entry.allocationCents=amountCents;
      break;
    }
    case 'delete':
      checkPerson(n,id);
      delete n.people[id];
      // Delete the identifier but retain simulated anonymous inventory/impact totals.
      n.contributions=n.contributions.map(c=>{
        if (c.personId!==id) return c;
        const {personId,...anonymous}=c;
        return anonymous;
      });
      break;
  }
  return n;
}
export const publicFeed = state=>Object.keys(state.people)
  .map(id=>visibleProfile(state,id)).filter(Boolean)
  .sort((a,b)=>b.milestone.day.localeCompare(a.milestone.day));
export const available = (state, slot)=>has(fixtures.slots,slot)
  ? Math.max(0,fixtures.slots[slot].capacity-state.contributions.filter(c=>c.kind==='stay'&&c.slot===slot).length)
  : 0;
export function impact(state){
  return {
    milestones:Object.values(state.people).flatMap(p=>p.events).filter(e=>e.kind==='milestone').length,
    carePackages:state.contributions.filter(c=>c.kind==='care'&&c.code==='kit').length,
    nights:state.contributions.filter(c=>c.kind==='stay').reduce((n,c)=>n+(fixtures.slots[c.slot]?.nights??0),0),
    professionalServices:state.contributions.filter(c=>c.kind==='care'&&['care','admin'].includes(c.code)).length,
    vetSupports:state.contributions.filter(c=>c.kind==='vet').length,
    organizations:2,
    contributions:state.contributions.length
  };
}
export function campaign(state,productId){
  if (!has(fixtures.products,productId)) fail('invalid_product');
  const product=fixtures.products[productId], totals=new Map();
  for(const {patronId,amountCents} of product.baseline) {
    totals.set(patronId,(totals.get(patronId)??0)+amountCents);
  }
  for(const order of state.orders) {
    if (order.productId===productId && has(fixtures.patrons,order.patronId)) {
      totals.set(order.patronId,(totals.get(order.patronId)??0)+order.grossCents);
    }
  }
  const sorted=Array.from(totals).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  let rank=0,last=-1;
  const standings=sorted.map(([patronId,amountCents],i)=>{
    if (amountCents!==last) rank=i+1;
    last=amountCents;
    return {patronId,name:fixtures.patrons[patronId].name,amountCents,rank};
  });
  const totalCents=standings.reduce((sum,p)=>sum+p.amountCents,0);
  const crossed=totalCents>=product.thresholdCents;
  const approved=crossed&&state.campaignReviews?.[productId]===true;
  const status=state.campaignReviews?.[productId]===false?'declined':approved?'approved':crossed?'awaiting_review':'collecting';
  return {productId,thresholdCents:product.thresholdCents,totalCents,remainingCents:Math.max(0,product.thresholdCents-totalCents),crossed,open:true,approved,status,standings};
}
export function funding(state){
  const orders=state.orders.map(o=>({...o}));
  return {
    orders,grossCents:orders.reduce((sum,o)=>sum+o.grossCents,0),
    allocatedCents:orders.reduce((sum,o)=>sum+(o.allocationCents??0),0),
    pendingOrders:orders.filter(o=>o.allocationCents===null).length,
    rate:null,currency:'USD'
  };
}
export const exportDemo = state=>JSON.stringify({demo:true,...state},null,2);
