// Runtime-independent request validation; tests use the same code as the edge function.
export const MAX_PHOTO = 512 * 1024;
export const MAX_BODY = 740 * 1024;

export async function readLimited(request) {
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) throw new RangeError('body');
  if (!request.body) throw new TypeError('body');
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if(done) break;
      total += value.byteLength;
      if(total > MAX_BODY) { await reader.cancel(); throw new RangeError('body'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const data = new Uint8Array(total);
  let offset=0;
  for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}

export function validateSubmission(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('shape');
  const string = (name,min,max) => {
    if (typeof value[name] !== 'string') throw new TypeError(name);
    const text=value[name].trim();
    if(text.length<min || text.length>max) throw new RangeError(name);
    return text;
  };
  const category=string('category',1,20);
  if(!['correction','photo','story'].includes(category)) throw new TypeError('category');
  const location=string('location',1,80);
  if(!/^(other|(?:senior|junior|spot):[a-z0-9-]+)$/.test(location)) throw new TypeError('location');
  const details=string('details',4,2000);
  const year=string('observed',0,4);
  const observed=year ? Number(year) : null;
  if(year && (!/^\d{4}$/.test(year) || observed<1900 || observed>2100)) throw new TypeError('observed');
  const source=string('source',0,500);
  if(source) {
    const url=new URL(source);
    if(!['https:','http:'].includes(url.protocol) || url.username || url.password) throw new TypeError('source');
  }
  const token=string('token',1,2048);
  if(value.consent!==true) throw new TypeError('consent');
  const encoded=string('photo',0,Math.ceil(MAX_PHOTO/3)*4);
  let photo=null;
  if(encoded) {
    if(encoded.length%4!==0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new TypeError('photo');
    const binary=atob(encoded);
    if(binary.length>MAX_PHOTO || binary.length<12) throw new RangeError('photo');
    photo=Uint8Array.from(binary,c=>c.charCodeAt(0));
    // A basic container check, not a malware scan or full JPEG decoder.
    if(photo[0]!==255 || photo[1]!==216 || photo[2]!==255 || photo.at(-2)!==255 || photo.at(-1)!==217)
      throw new TypeError('not jpeg');
  }
  return { row:{p_category:category,p_location:location,p_observed:observed,p_details:details,p_source:source||null,p_consent:true},token,photo };
}

export function validChallenge(result,hostname) {
  return result?.success===true && result.hostname===hostname && result.action==='community';
}
