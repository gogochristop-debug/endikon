import {test} from "node:test";
import assert from "node:assert/strict";
import {verifyAccessIdentity as verify} from "../lib/security/cloudflare-access.ts";

const admin={teamDomain:"https://sample.cloudflareaccess.com",audience:"admin",allowedEmail:"admin@example.invalid"};
const staff={...admin,audience:"secretary",allowedEmail:"desk@example.invalid"};
const alg="RSASSA-PKCS1-v1_5";
const pair=await crypto.subtle.generateKey({
  name:alg,hash:"SHA-256",modulusLength:2048,publicExponent:new Uint8Array([1,0,1])
},true,["sign","verify"]);
const key={...await crypto.subtle.exportKey("jwk",pair.publicKey),kid:"fixture"};
const now=Math.floor(Date.now()/1000);
const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
async function token(fields={},header={}){
  const payload=encode({alg:"RS256",kid:key.kid,...header})+"."+
    encode({iss:admin.teamDomain,aud:[admin.audience],email:admin.allowedEmail,exp:now+600,...fields});
  const signature=await crypto.subtle.sign(alg,pair.privateKey,Buffer.from(payload));
  return payload+"."+Buffer.from(signature).toString("base64url");
}
function certificates(t,keys=[key]){
  return t.mock.method(globalThis,"fetch",async()=>Response.json({keys}));
}
test("checks issuer certificate endpoint and handles key rotation",async t=>{
  const fetch=certificates(t,[{...key,kid:"another"},key]);
  assert.equal(await verify(await token(),admin),true);
  const [url,opts]=fetch.mock.calls[0].arguments;
  assert.equal(url,admin.teamDomain+"/cdn-cgi/access/certs");
  assert.equal(opts.redirect,"error");
});
test("distinct staff and admin audiences and identities",async t=>{
  certificates(t);
  const desk=await token({email:staff.allowedEmail,aud:staff.audience});
  assert.equal(await verify(desk,staff),true);
  assert.equal(await verify(desk,admin),false);
  assert.equal(await verify(await token(),staff),false);
  assert.equal(await verify(await token({aud:staff.audience}),staff),false);
  assert.equal(await verify(await token({email:staff.allowedEmail}),staff),false);
});
test("rejects malformed, expired or out-of-scope identities before network access",async t=>{
  const fetch=certificates(t);
  for(const fields of [{exp:now},{exp:"later"},{nbf:now+600},{nbf:null},{iss:"https://other.cloudflareaccess.com"},{aud:[null,"admin"]},{email:null}]){
    assert.equal(await verify(await token(fields),admin),false);
  }
  for(const input of [null,"invalid","x".repeat(16385),await token({},{alg:"none"})]){
    assert.equal(await verify(input,admin),false);
  }
  assert.equal(fetch.mock.callCount(),0);
});
test("rejects missing keys, changed payloads and unavailable certificates",async t=>{
  const input=await token();
  const fetch=certificates(t,[]);
  assert.equal(await verify(input,admin),false);
  fetch.mock.mockImplementation(async()=>Response.json({keys:[key]}));
  const parts=input.split(".");
  parts[1]=(await token({exp:now+777})).split(".")[1];
  assert.equal(await verify(parts.join("."),admin),false);
  fetch.mock.mockImplementation(async()=>{throw Error("offline")});
  assert.equal(await verify(input,admin),false);
});
