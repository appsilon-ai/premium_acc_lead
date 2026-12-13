/* Public customer-payable reward policy only. Never substitute agency margin or promo maximum. */
(function(root){
const catalog=[['meta','Meta','overseas'],['google','Google Ads','overseas'],['tiktok','TikTok','domestic'],['naver','NAVER','domestic'],['kakao','Kakao','domestic'],['toss','Toss Ads','domestic'],['daangn','당근','domestic'],['x','X (구 Twitter)','overseas'],['bing','Bing','overseas'],['linkedin','LinkedIn Ads','overseas'],['pinterest','Pinterest','overseas'],['snapchat','Snapchat Ads','overseas'],['youtube','YouTube','overseas'],['line','LINE Ads','overseas'],['amazon','Amazon Ads','overseas'],['reddit','Reddit Ads','overseas'],['apple','Apple Search Ads','overseas'],['yahoo','Yahoo DSP','overseas'],['kt','KT TOWNBOARD','domestic'],['focus','포커스미디어','domestic'],['unity','Unity Ads','overseas'],['mediameet','MEDIAMEET','domestic']];
const policies=Object.fromEntries(catalog.map(([id,name,region])=>[id,{id,name,region,status:'unverified',currency:null,periodMonths:null,tiers:[],source:null}]));

// Latest supplied v2.0 (2026-12-13), REVIEW DRAFT; DOCX paragraph references below. Whole-period, non-progressive tiers.
const source='APPSILON 계약서 v2.0 (2026-12-13, 검토안·서명용 확정본 아님)';
function verify(id,currency,periodMonths,bounds,rates,lines,scope='계정별'){
 policies[id]={...policies[id],status:'verified',currency,periodMonths,source:source+' · '+lines,scope,
 tiers:rates.map((rate,i)=>({min:i?bounds[i-1]:0,minExclusive:i>1,max:i<bounds.length?bounds[i]:null,maxExclusive:i===0,rate:rate/100,rateBps:Math.round(rate*100)}))};
}
verify('meta','USD',3,[70000,250000,750000,1000000],[.5,1.5,2,2.5,2.7],'213–231');
for(const [id,lines] of [['x','255–273'],['bing','331–349']])verify(id,'USD',3,[70000,250000,750000,1000000],[1,1.5,2,2.5,3],lines);
verify('tiktok','KRW',3,[300000000,1000000000,2000000000],[5.5,7.5,9,9.5],'274–285','한국 송출 · 고객사 전체 계정의 분기 유효 실적 합산 (계정별 중복 집계 금지)');
verify('toss','KRW',1,[50000000,150000000,300000000,600000000],[12,13,14.5,15.5,17],'286–299');
verify('daangn','KRW',1,[30000000,60000000,100000000,200000000],[10,11,12,12.5,13],'302–317');
policies.daangn.tiers[3].maxExclusive=true;policies.daangn.tiers[4].minExclusive=false;
for(const id of ['naver','kakao'])verify(id,'KRW',1,[30000000,60000000,100000000,200000000],[12,12.5,13,14,14.25],'318–330');

// Owner-confirmed on 2026-12-13: campaign-level payout, within60 days after execution; no monthly/quarterly pooling.
for(const id of ['kt','focus','mediameet'])policies[id]={...policies[id],status:'verified',currency:'KRW',periodMonths:null,periodKind:'campaign',scope:'집행 단위(캠페인)별 · 서로 다른 캠페인 합산 금지',payoutTiming:'집행 후 60일 이내',source:'사용자 명시 지급률 승인 (2026-12-13) · 계약표와 별도 근거',tiers:[{min:0,minExclusive:false,max:null,maxExclusive:false,rate:.15,rateBps:1500}]};
// Exact base-10 integer arithmetic, including exponent notation; no binary multiply.
function decimalReward(spend,rateBps,currency){
 const [mantissa,expText]=String(spend).toLowerCase().split('e');
 const [whole,fraction='']=mantissa.split('.');const exponent=Number(expText||0)-fraction.length;
 let numerator=BigInt(whole+fraction)*BigInt(rateBps),denominator=10000n;
 if(exponent>=0)numerator*=10n**BigInt(exponent);else denominator*=10n**BigInt(-exponent);
 if(currency==='KRW')return Number(numerator/denominator);
 const cents=(numerator*100n*2n+denominator)/(denominator*2n);return Number(cents)/100;
}
function calculate({media,qualifiedSpend,accountSpends,currency,periodMonths}){
 const policy=policies[media];
 if(!policy)return {status:'unknown_media',amount:null};
 if(policy.status!=='verified'||!policy.source||!policy.tiers.length)return {status:'policy_confirmation_required',amount:null,policy};
 if(accountSpends!==undefined){
   if(media!=='tiktok'||qualifiedSpend!==undefined||!Array.isArray(accountSpends)||!accountSpends.length)return {status:'invalid_basis',amount:null,policy};
   const seen=new Set();let total=0n;
   for(const row of accountSpends){if(!row||typeof row.accountId!=='string'||!row.accountId.trim()||seen.has(row.accountId.trim())||!Number.isSafeInteger(row.qualifiedSpend)||row.qualifiedSpend<0)return {status:'invalid_basis',amount:null,policy};seen.add(row.accountId.trim());total+=BigInt(row.qualifiedSpend);}
   if(total>BigInt(Math.floor(Number.MAX_SAFE_INTEGER/100)))return {status:'invalid_basis',amount:null,policy};qualifiedSpend=Number(total);
 }
 if(!Number.isFinite(qualifiedSpend)||qualifiedSpend<0||currency!==policy.currency||periodMonths!==policy.periodMonths)return {status:'invalid_basis',amount:null,policy};
 if(qualifiedSpend>Number.MAX_SAFE_INTEGER/100)return {status:'invalid_basis',amount:null,policy};
 const tier=policy.tiers.find(t=>(t.minExclusive?qualifiedSpend>t.min:qualifiedSpend>=t.min)&&(t.max===null||(t.maxExclusive?qualifiedSpend<t.max:qualifiedSpend<=t.max)));
 if(!tier)return {status:'tier_confirmation_required',amount:null,policy};
 return {status:'conditional_estimate',amount:decimalReward(qualifiedSpend,tier.rateBps,currency),rate:tier.rate,currency,periodMonths,policy};
}
function feeSavings({media,monthlySpendKrw,invoiceTransition=false}){
 const policy=policies[media];
 if(!policy||!Number.isFinite(monthlySpendKrw)||monthlySpendKrw<0)return {status:'invalid_basis',amount:null};
 if(policy.region!=='overseas'||!invoiceTransition)return {status:'not_applicable',amount:null};
 return {status:'example',amount:Math.round(monthlySpendKrw*0.05*12),rate:0.05,currency:'KRW'};
}
root.PartnerRewardPolicy={policies,calculate,feeSavings};
})(globalThis);
