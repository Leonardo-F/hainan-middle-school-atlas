import assert from 'node:assert/strict';
import {test} from 'node:test';
import {liveCommunity} from '../js/features/community.js';
import {MAX_BODY,readLimited,validateSubmission,validChallenge} from '../supabase/functions/community-submit/validate.mjs';
const base={category:'correction',location:'other',observed:'2016',details:'校园建筑的资料',source:'https://example.com/photo',consent:true,token:'a-token',photo:''};
test('web submission is disabled by default and offline, HTTPS and exact endpoint required',()=>{
  const config={enabled:true,endpoint:'https://example.supabase.co/functions/v1/community-submit',turnstileSiteKey:'example_sitekey'};
  assert(liveCommunity(config,'https:'));
  assert(!liveCommunity(config,'file:'));
  assert(!liveCommunity({...config,enabled:false},'https:'));
  assert(!liveCommunity({...config,endpoint:'https://example.supabase.co.evil.test/functions/v1/community-submit'},'https:'));
});
test('submission validation rejects unsafe and malformed fields',()=>{
  assert.equal(validateSubmission(base).row.p_observed,2016);
  for(const patch of [{consent:false},{category:'admin'},{location:'../../'},{observed:'no'},{source:'javascript:alert(1)'},{details:'   '},{photo:'not jpeg'},{token:''}])
    assert.throws(()=>validateSubmission({...base,...patch}));
  assert(!validChallenge({success:true,hostname:'evil',action:'community'},'leonardo-f.github.io'));
  assert(!validChallenge({success:true,hostname:'leonardo-f.github.io',action:'other'},'leonardo-f.github.io'));
  assert(validChallenge({success:true,hostname:'leonardo-f.github.io',action:'community'},'leonardo-f.github.io'));
});
test('body size is enforced before JSON parsing, even without Content-Length',async()=>{
  const request=new Request('https://example.com',{method:'POST',body:JSON.stringify(base)});
  assert.deepEqual(await readLimited(request),base);
  const huge=new Request('https://example.com',{method:'POST',body:'A'.repeat(MAX_BODY+1)});
  await assert.rejects(readLimited(huge),RangeError);
});
