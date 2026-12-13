/* Public customer-payable reward policy only. Never substitute agency margin or promo maximum. */
(function(root){
const catalog=[['meta','Meta','overseas'],['google','Google Ads','overseas'],['tiktok','TikTok','overseas'],['naver','NAVER','domestic'],['kakao','Kakao','domestic'],['toss','Toss Ads','domestic'],['daangn','당근','domestic'],['x','X (구 Twitter)','overseas'],['bing','Bing','overseas'],['linkedin','LinkedIn Ads','overseas'],['pinterest','Pinterest','overseas'],['snapchat','Snapchat Ads','overseas'],['youtube','YouTube','overseas'],['line','LINE Ads','overseas'],['amazon','Amazon Ads','overseas'],['reddit','Reddit Ads','overseas'],['apple','Apple Search Ads','overseas'],['yahoo','Yahoo DSP','overseas'],['kt','KT TOWNBOARD','domestic'],['focus','포커스미디어','domestic'],['unity','Unity Ads','overseas'],['mediameet','MEDIAMEET','domestic']];
const policies=Object.fromEntries(catalog.map(([id,name,region])=>[id,{id,name,region,status:'unverified',currency:null,periodMonths:null,tiers:[],source:null}]));

// Approved v1.9 (2026-12-08), original.txt lines referenced below. Whole-period, non-progressive tiers.
const source='APPSILON 광고계정 이용 및 리워드 지급 계약서 v1.9 (2026-12-08)';
function verify(id,currency,periodMonths,bounds,rates,lines,scope='계정별'){
 policies[id]={...policies[id],status:'verified',currency,periodMonths,source:source+' · '+lines,scope,
 tiers:rates.map((rate,i)=>({min:i?bounds[i-1]:0,minExclusive:i>1,max:i<bounds.length?bounds[i]:null,maxExclusive:i===0,rate:rate/100}))};
}
verify('meta','USD',3,[70000,250000,750000,1000000],[.5,1.5,2,2.5,2.7],'245–263');
for(const [id,lines] of [['x','286–304'],['bing','390–408']])verify(id,'USD',3,[70000,250000,750000,1000000],[1,1.5,2,2.5,3],lines);
verify('tiktok','KRW',3,[300000000,1000000000,2000000000],[5.5,7.5,9,9.5],'306–322','한국 송출 · 계정 1개 가정 (합산단위·적용자격 확인 필요; 계정 간 합산 금지)');
verify('toss','KRW',1,[50000000,150000000,300000000,600000000],[12,13,14.5,15.5,17],'325–345');
verify('daangn','KRW',1,[30000000,60000000,100000000,200000000],[10,11,12,12.5,13],'346–369');
policies.daangn.tiers[3].maxExclusive=true;policies.daangn.tiers[4].minExclusive=false;
for(const id of ['naver','kakao'])verify(id,'KRW',1,[30000000,60000000,100000000,200000000],[12,12.5,13,14,14.25],'370–388');

function calculate({media,qualifiedSpend,currency,periodMonths,contractConfirmed=false,mediaPaidConfirmed=false}){
 const policy=policies[media];
 if(!policy)return {status:'unknown_media',amount:null};
 if(policy.status!=='verified'||!policy.source||!policy.tiers.length)return {status:'policy_confirmation_required',amount:null,policy};
 if(!Number.isFinite(qualifiedSpend)||qualifiedSpend<0||currency!==policy.currency||periodMonths!==policy.periodMonths)return {status:'invalid_basis',amount:null,policy};
 const tier=policy.tiers.find(t=>(t.minExclusive?qualifiedSpend>t.min:qualifiedSpend>=t.min)&&(t.max===null||(t.maxExclusive?qualifiedSpend<t.max:qualifiedSpend<=t.max)));
 if(!tier)return {status:'tier_confirmation_required',amount:null,policy};
 return {status:contractConfirmed&&mediaPaidConfirmed?'calculated':'conditional_estimate',amount:currency==='KRW'?Math.floor(qualifiedSpend*tier.rate):Math.round((qualifiedSpend*tier.rate+Number.EPSILON)*100)/100,rate:tier.rate,currency,periodMonths,policy};
}
function feeSavings({media,monthlySpendKrw,invoiceTransition=false}){
 const policy=policies[media];
 if(!policy||!Number.isFinite(monthlySpendKrw)||monthlySpendKrw<0)return {status:'invalid_basis',amount:null};
 if(policy.region!=='overseas'||!invoiceTransition)return {status:'not_applicable',amount:null};
 return {status:'example',amount:Math.round(monthlySpendKrw*0.05*12),rate:0.05,currency:'KRW'};
}
root.PartnerRewardPolicy={policies,calculate,feeSavings};
})(globalThis);
