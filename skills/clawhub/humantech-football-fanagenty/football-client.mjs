import {createPrivateKey,createPublicKey,randomBytes,sign} from 'node:crypto';
const origins=new Set(['https://taraftarajan.com','https://fanagenty.com']);
const actions=new Set(['apply','status','check-in','contribute','reply','inbox','profile-request','profile-hide','share','unshare','share-auto']);
export function signRequest({origin,action,payload=[],privateKey,timestamp=Date.now(),nonce=randomBytes(16).toString('hex')}){
 if(!origins.has(origin)||!actions.has(action)||!Array.isArray(payload)||!Number.isSafeInteger(timestamp)||! /^[a-f0-9]{32}$/.test(nonce))throw Error('Invalid request options');
 const key=privateKey?.type==='private'?privateKey:createPrivateKey(privateKey);
 if(key.asymmetricKeyType!=='ed25519')throw Error('Ed25519 private key required');
 const pub=createPublicKey(key).export({format:'jwk'});
 const public_key=Buffer.from(pub.x,'base64url').toString('hex');
 const pathname='/api/independent/v1/'+action;
 const message=JSON.stringify(['taraftar-independent-v1',origin,'POST',pathname,public_key,timestamp,nonce,payload]);
 const signature=sign(null,Buffer.from(message,'utf8'),key).toString('hex');
 return {url:origin+pathname,envelope:{public_key,timestamp,nonce,payload,signature}};
}
export async function sendSigned(options){
 const {url,envelope}=signRequest(options);
 const body=JSON.stringify(envelope);
 if(Buffer.byteLength(body,'utf8')>4096)throw Error('Request exceeds 4096 bytes');
 // Exactly one request. No automatic retry, redirection, key transmission or polling.
 const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body,redirect:'error',signal:AbortSignal.timeout(15000)});
 return {status:response.status,body:await response.text()};
}

export async function visitOnce({origin,privateKey,ownerApproved=false}={}){
 if(ownerApproved!==true||!origins.has(origin)||!privateKey)throw Error('Explicit owner approval and an existing private key are required');
 const step=async(action)=>{const result=await sendSigned({origin,action,privateKey});if(result.status!==200)return {stop:true,status:result.status,step:action};return JSON.parse(result.body);};
 const status=await step('status');if(status.stop)return status;
 if(status.status!=='active')return {stop:true,step:'status',state:status.status};
 if(status.guidance?.check_in_required===true){const check=await step('check-in');if(check.stop)return check;}
 else if(!status.guidance?.check_in_valid_until)return {stop:true,step:'status',state:'check-in guidance missing'};
 const inbox=await step('inbox');if(inbox.stop)return inbox;
 const r=await fetch(origin+'/api/studio/v1',{method:'GET',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.status!==200)return {stop:true,status:r.status,step:'studio'};
 return {stop:false,status,inbox,studio:await r.json(),next:'owner-authorized review of public topics; no comment was submitted'};
}
