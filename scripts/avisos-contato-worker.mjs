/*
MIT License

Copyright (c) Sindre Sorhus <sindresorhus@gmail.com> (https://sindresorhus.com)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

*/
const objectToString = Object.prototype.toString;
const uint8ArrayStringified = '[object Uint8Array]';
const arrayBufferStringified = '[object ArrayBuffer]';

function isType(value, typeConstructor, typeStringified) {
	if (!value) {
		return false;
	}

	if (value.constructor === typeConstructor) {
		return true;
	}

	return objectToString.call(value) === typeStringified;
}

function isUint8Array(value) {
	return isType(value, Uint8Array, uint8ArrayStringified);
}

function isArrayBuffer(value) {
	return isType(value, ArrayBuffer, arrayBufferStringified);
}

function isUint8ArrayOrArrayBuffer(value) {
	return isUint8Array(value) || isArrayBuffer(value);
}

function toUint8ArrayIfArrayBuffer(value) {
	return isArrayBuffer(value) ? new Uint8Array(value) : value;
}

function assertUint8Array(value) {
	if (!isUint8Array(value)) {
		throw new TypeError(`Expected \`Uint8Array\`, got \`${typeof value}\``);
	}
}

function assertUint8ArrayOrArrayBuffer(value) {
	if (!isUint8ArrayOrArrayBuffer(value)) {
		throw new TypeError(`Expected \`Uint8Array\` or \`ArrayBuffer\`, got \`${typeof value}\``);
	}
}

function toUint8Array(value) {
	if (value instanceof ArrayBuffer) {
		return new Uint8Array(value);
	}

	if (ArrayBuffer.isView(value)) {
		return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
	}

	throw new TypeError(`Unsupported value, got \`${typeof value}\`.`);
}

function concatUint8Arrays(arrays, totalLength) {
	if (arrays.length === 0) {
		return new Uint8Array(0);
	}

	totalLength ??= arrays.reduce((accumulator, currentValue) => accumulator + currentValue.byteLength, 0);

	const returnValue = new Uint8Array(totalLength);

	let offset = 0;
	for (let array of arrays) {
		assertUint8ArrayOrArrayBuffer(array);
		array = toUint8ArrayIfArrayBuffer(array);
		returnValue.set(array, offset);
		offset += array.length;
	}

	return returnValue;
}

function areUint8ArraysEqual(a, b) {
	assertUint8ArrayOrArrayBuffer(a);
	assertUint8ArrayOrArrayBuffer(b);
	a = toUint8ArrayIfArrayBuffer(a);
	b = toUint8ArrayIfArrayBuffer(b);

	if (a === b) {
		return true;
	}

	if (a.length !== b.length) {
		return false;
	}

	// eslint-disable-next-line unicorn/no-for-loop
	for (let index = 0; index < a.length; index++) {
		if (a[index] !== b[index]) {
			return false;
		}
	}

	return true;
}

function compareUint8Arrays(a, b) {
	assertUint8ArrayOrArrayBuffer(a);
	assertUint8ArrayOrArrayBuffer(b);
	a = toUint8ArrayIfArrayBuffer(a);
	b = toUint8ArrayIfArrayBuffer(b);

	const length = Math.min(a.length, b.length);

	for (let index = 0; index < length; index++) {
		const diff = a[index] - b[index];
		if (diff !== 0) {
			return Math.sign(diff);
		}
	}

	// At this point, all the compared elements are equal.
	// The shorter array should come first if the arrays are of different lengths.
	return Math.sign(a.length - b.length);
}

const cachedDecoders = {
	utf8: new globalThis.TextDecoder('utf8'),
};

function uint8ArrayToString(array, encoding = 'utf8') {
	assertUint8ArrayOrArrayBuffer(array);
	cachedDecoders[encoding] ??= new globalThis.TextDecoder(encoding);
	return cachedDecoders[encoding].decode(array);
}

function assertString(value) {
	if (typeof value !== 'string') {
		throw new TypeError(`Expected \`string\`, got \`${typeof value}\``);
	}
}

const cachedEncoder = new globalThis.TextEncoder();

function stringToUint8Array(string) {
	assertString(string);
	return cachedEncoder.encode(string);
}

function base64ToBase64Url(base64) {
	return base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function base64UrlToBase64(base64url) {
	const base64 = base64url.replaceAll('-', '+').replaceAll('_', '/');
	const padding = (4 - (base64.length % 4)) % 4;
	return base64 + '='.repeat(padding);
}

// Reference: https://phuoc.ng/collection/this-vs-that/concat-vs-push/
// Important: Keep this value divisible by 3 so intermediate chunks produce no Base64 padding.
const MAX_BLOCK_SIZE = 65_535;

function uint8ArrayToBase64(array, {urlSafe = false} = {}) {
	assertUint8ArrayOrArrayBuffer(array);
	array = toUint8ArrayIfArrayBuffer(array);

	let base64 = '';

	for (let index = 0; index < array.length; index += MAX_BLOCK_SIZE) {
		const chunk = array.subarray(index, index + MAX_BLOCK_SIZE);
		// Required as `btoa` and `atob` don't properly support Unicode: https://developer.mozilla.org/en-US/docs/Glossary/Base64#the_unicode_problem
		base64 += globalThis.btoa(String.fromCodePoint.apply(undefined, chunk));
	}

	return urlSafe ? base64ToBase64Url(base64) : base64;
}

function base64ToUint8Array(base64String) {
	assertString(base64String);
	return Uint8Array.from(globalThis.atob(base64UrlToBase64(base64String)), x => x.codePointAt(0));
}

function stringToBase64(string, {urlSafe = false} = {}) {
	assertString(string);
	return uint8ArrayToBase64(stringToUint8Array(string), {urlSafe});
}

function base64ToString(base64String) {
	assertString(base64String);
	return uint8ArrayToString(base64ToUint8Array(base64String));
}

const byteToHexLookupTable = Array.from({length: 256}, (_, index) => index.toString(16).padStart(2, '0'));

function uint8ArrayToHex(array) {
	assertUint8ArrayOrArrayBuffer(array);
	array = toUint8ArrayIfArrayBuffer(array);

	// Concatenating a string is faster than using an array.
	let hexString = '';

	// eslint-disable-next-line unicorn/no-for-loop -- Max performance is critical.
	for (let index = 0; index < array.length; index++) {
		hexString += byteToHexLookupTable[array[index]];
	}

	return hexString;
}

const hexToDecimalLookupTable = {
	0: 0,
	1: 1,
	2: 2,
	3: 3,
	4: 4,
	5: 5,
	6: 6,
	7: 7,
	8: 8,
	9: 9,
	a: 10,
	b: 11,
	c: 12,
	d: 13,
	e: 14,
	f: 15,
	A: 10,
	B: 11,
	C: 12,
	D: 13,
	E: 14,
	F: 15,
};

function hexToUint8Array(hexString) {
	assertString(hexString);

	if (hexString.length % 2 !== 0) {
		throw new Error('Invalid Hex string length.');
	}

	const resultLength = hexString.length / 2;
	const bytes = new Uint8Array(resultLength);

	for (let index = 0; index < resultLength; index++) {
		const highNibble = hexToDecimalLookupTable[hexString[index * 2]];
		const lowNibble = hexToDecimalLookupTable[hexString[(index * 2) + 1]];

		if (highNibble === undefined || lowNibble === undefined) {
			throw new Error(`Invalid Hex character encountered at position ${index * 2}`);
		}

		bytes[index] = (highNibble << 4) | lowNibble; // eslint-disable-line no-bitwise
	}

	return bytes;
}

/**
@param {DataView} view
@returns {number}
*/
function getUintBE(view) {
	const {byteLength} = view;

	if (byteLength === 6) {
		return (view.getUint16(0) * (2 ** 32)) + view.getUint32(2);
	}

	if (byteLength === 5) {
		return (view.getUint8(0) * (2 ** 32)) + view.getUint32(1);
	}

	if (byteLength === 4) {
		return view.getUint32(0);
	}

	if (byteLength === 3) {
		return (view.getUint8(0) * (2 ** 16)) + view.getUint16(1);
	}

	if (byteLength === 2) {
		return view.getUint16(0);
	}

	if (byteLength === 1) {
		return view.getUint8(0);
	}
}

/**
@param {Uint8Array | ArrayBuffer} array
@param {Uint8Array | ArrayBuffer} value
@returns {number}
*/
function indexOf(array, value) {
	array = toUint8ArrayIfArrayBuffer(array);
	value = toUint8ArrayIfArrayBuffer(value);

	const arrayLength = array.length;
	const valueLength = value.length;

	if (valueLength === 0) {
		return -1;
	}

	if (valueLength > arrayLength) {
		return -1;
	}

	const validOffsetLength = arrayLength - valueLength;

	for (let index = 0; index <= validOffsetLength; index++) {
		let isMatch = true;
		for (let index2 = 0; index2 < valueLength; index2++) {
			if (array[index + index2] !== value[index2]) {
				isMatch = false;
				break;
			}
		}

		if (isMatch) {
			return index;
		}
	}

	return -1;
}

/**
@param {Uint8Array | ArrayBuffer} array
@param {Uint8Array | ArrayBuffer} value
@returns {boolean}
*/
function includes(array, value) {
	return indexOf(array, value) !== -1;
}

function encodeBase64Url(value) {
    return uint8ArrayToBase64(toUint8Array(value), { urlSafe: true });
}
function objectToBase64Url(obj) {
    return encodeBase64Url(stringToUint8Array(JSON.stringify(obj)));
}

function encodeRecordSize(size) {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, size);
    return bytes;
}
function invariant(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

async function deriveClientKeys(sub) {
    const bytes = base64ToUint8Array(sub.keys.p256dh);
    const authSecretBytes = base64ToUint8Array(sub.keys.auth);
    // ANSI X9.62 point encoding - 0x04 for uncompressed
    invariant(bytes.byteLength === 65 && bytes[0] === 0x04, 'Subscription p256dh is not an uncompressed P-256 point');
    // RFC 8291 §3.2
    invariant(authSecretBytes.byteLength === 16, 'Subscription auth secret is not 16 bytes');
    return {
        publicKeyBytes: bytes,
        publicKey: await crypto.subtle.importKey('raw', bytes, {
            name: 'ECDH',
            namedCurve: 'P-256',
        }, false, []),
        authSecretBytes,
    };
}

function createHMAC(data) {
    const keyPromise = crypto.subtle.importKey('raw', data, {
        name: 'HMAC',
        hash: 'SHA-256',
    }, false, ['sign']);
    return {
        hash: async (input) => {
            const k = await keyPromise;
            return crypto.subtle.sign('HMAC', k, input);
        },
    };
}
async function hkdf(salt, ikm) {
    const prkhPromise = createHMAC(salt)
        .hash(ikm)
        .then((prk) => createHMAC(prk));
    return {
        extract: async (info, len) => {
            const prkh = await prkhPromise;
            // RFC 5869 expand, T(n) = HMAC(prk, T(n-1) || info || n)
            const blocks = await Array.from({ length: Math.ceil(len / 32) }, (_, i) => i).reduce(async (acc, i) => {
                const previous = await acc;
                const hash = await prkh.hash(new Uint8Array([...(previous.at(-1) ?? []), ...info, i + 1]));
                return [...previous, new Uint8Array(hash)];
            }, Promise.resolve([]));
            return concatUint8Arrays(blocks).slice(0, len);
        },
    };
}

// RFC 8291 §3.4
function createKeyInfo(clientPublic, serverPublic) {
    return new Uint8Array([
        ...stringToUint8Array('WebPush: info\0'),
        ...clientPublic,
        ...serverPublic,
    ]);
}
function createInfo(type) {
    return stringToUint8Array(`Content-Encoding: ${type}\0`);
}

async function generateLocalKeys() {
    const keyPair = await crypto.subtle.generateKey({
        name: 'ECDH',
        namedCurve: 'P-256',
    }, false, ['deriveBits']);
    return {
        privateKey: keyPair.privateKey,
        publicKeyBytes: new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey)),
    };
}

async function getSalt() {
    return crypto.getRandomValues(new Uint8Array(16));
}

const recordSize = 4096;
// RFC 8188 §2.1 header: salt, record size, key id length, key id
const headerSize = 21 + 65;
// a push service only has to accept 4096 octets in total, so the header shares
// the budget with the record. 17 is the padding delimiter plus the GCM tag
const maxPlaintextSize = recordSize - headerSize - 17;
// See https://www.rfc-editor.org/rfc/rfc8291
async function encryptNotification(subscription, plaintext, options = {}) {
    invariant(plaintext.byteLength <= maxPlaintextSize, `Payload is ${plaintext.byteLength} bytes, the maximum is ${maxPlaintextSize}`);
    const clientKeys = await deriveClientKeys(subscription);
    const salt = await getSalt();
    // Local ephemeral keys
    const localKeys = await generateLocalKeys();
    const sharedSecret = await crypto.subtle.deriveBits({
        name: 'ECDH',
        public: clientKeys.publicKey,
    }, localKeys.privateKey, 256);
    // Infos
    const keyInfo = createKeyInfo(clientKeys.publicKeyBytes, localKeys.publicKeyBytes);
    const cekInfo = createInfo('aes128gcm');
    const nonceInfo = createInfo('nonce');
    // Encrypt
    const ikmHkdf = await hkdf(clientKeys.authSecretBytes, sharedSecret);
    const ikm = await ikmHkdf.extract(keyInfo, 32);
    const messageHkdf = await hkdf(salt, ikm);
    const cekBytes = await messageHkdf.extract(cekInfo, 16);
    const nonceBytes = await messageHkdf.extract(nonceInfo, 12);
    const cekCryptoKey = await crypto.subtle.importKey('raw', cekBytes, {
        name: 'AES-GCM',
        length: 128,
    }, false, ['encrypt']);
    const padTo = (options.pad ?? true) ? maxPlaintextSize : plaintext.byteLength;
    // 0x02 delimits the last record, any padding after it is zeroes
    const padded = new Uint8Array(padTo + 1);
    padded.set(plaintext);
    padded[plaintext.byteLength] = 0x02;
    const encrypted = await crypto.subtle.encrypt({
        name: 'AES-GCM',
        iv: nonceBytes,
    }, cekCryptoKey, padded);
    // RFC 8188 §2.1 header, followed by the single record
    return new Uint8Array([
        ...salt,
        ...encodeRecordSize(recordSize),
        localKeys.publicKeyBytes.byteLength,
        ...localKeys.publicKeyBytes,
        ...new Uint8Array(encrypted),
    ]);
}

// VAPID is always ES256, see RFC 8292 §2
async function sign(payload, key) {
    const headerStr = objectToBase64Url({
        typ: 'JWT',
        alg: 'ES256',
    });
    const payloadStr = objectToBase64Url({
        iat: Math.floor(Date.now() / 1000),
        ...payload,
    });
    const dataStr = `${headerStr}.${payloadStr}`;
    const signature = await crypto.subtle.sign({
        name: 'ECDSA',
        hash: 'SHA-256',
    }, key, stringToUint8Array(dataStr));
    return `${dataStr}.${encodeBase64Url(signature)}`;
}

async function vapidHeaders(subscription, vapid) {
    invariant(vapid.subject, 'Vapid subject is empty');
    invariant(vapid.privateKey, 'Vapid private key is empty');
    invariant(vapid.publicKey, 'Vapid public key is empty');
    const endpoint = new URL(subscription.endpoint);
    // RFC 8030 §2 push resources are https
    invariant(endpoint.protocol === 'https:', `Subscription endpoint is not https: ${endpoint.protocol}`);
    const vapidPublicKeyBytes = base64ToUint8Array(vapid.publicKey);
    const publicKey = await crypto.subtle.importKey('jwk', {
        kty: 'EC',
        crv: 'P-256',
        x: encodeBase64Url(vapidPublicKeyBytes.slice(1, 33)),
        y: encodeBase64Url(vapidPublicKeyBytes.slice(33, 65)),
        d: vapid.privateKey,
    }, {
        name: 'ECDSA',
        namedCurve: 'P-256',
    }, false, ['sign']);
    const jwt = await sign({
        aud: endpoint.origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: vapid.subject,
    }, publicKey);
    // RFC 8292 §3.1
    return {
        headers: {
            authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
        },
    };
}

async function buildPushPayload(message, subscription, vapid) {
    const { headers } = await vapidHeaders(subscription, vapid);
    const body = await encryptNotification(subscription, stringToUint8Array(
    // if its a primitive, convert to string, otherwise stringify
    typeof message.data === 'string' || typeof message.data === 'number'
        ? message.data.toString()
        : JSON.stringify(message.data)), {pad:false});
    return {
        headers: {
            ...headers,
            ttl: (message.options?.ttl || 60).toString(),
            ...(message.options?.urgency && {
                urgency: message.options.urgency,
            }),
            ...(message.options?.topic && {
                topic: message.options.topic,
            }),
            'content-encoding': 'aes128gcm',
            'content-length': body.byteLength.toString(),
            'content-type': 'application/octet-stream',
        },
        method: 'post',
        body,
    };
}

const SITE='https://mayconbrown.com.br';
const project='mayconbrown-bda8c';
const OWNER='V2V9wAwTj9M29hO0wwblfZSLHCm2';
const JST='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const originHeaders={'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS',Vary:'Origin','Cache-Control':'no-store'};
const allowedHosts=['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','push.apple.com','notify.windows.com'];
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const utf=s=>new TextEncoder().encode(s);
const resp=(s)=>new Response(null,{status:s,headers:originHeaders});
let cache;
export function supportedPushEndpoint(value){
  try {
    const u=new URL(value);
    return value.length<=2000 && u.protocol==='https:' && !u.username && !u.password && !u.port && !u.hash
      && allowedHosts.some(h=>u.hostname===h||(h==='notify.windows.com'&&u.hostname.endsWith('.'+h))||(h==='push.apple.com'&&u.hostname.endsWith('.'+h)));
  } catch {return false;}
}
async function owner(req, net){
  try {
    const auth=req.headers.get('Authorization')||'';
    if(!auth.startsWith('Bearer ')||auth.length>4500)return false;
    const t=auth.slice(7).split('.');
    if(t.length!==3)return false;
    const decoder=new TextDecoder(), [head,payload,sig]=t;
    const h=JSON.parse(decoder.decode(bytes(head))), p=JSON.parse(decoder.decode(bytes(payload)));
    const now=Math.floor(Date.now()/1000);
    if(h.alg!=='RS256'||typeof h.kid!=='string'||p.aud!==project||p.iss!=='https://securetoken.google.com/'+project||p.sub!==OWNER||
       ![p.exp,p.auth_time,p.iat].every(Number.isFinite)||p.exp<=now||p.iat>now+30||p.auth_time>now+30)return false;
    if(!cache||Date.now()>=cache.until||!cache.keys.some(k=>k.kid===h.kid)){
      const r=await net(JST);
      if(!r.ok)return false;
      const {keys}=await r.json(); if(!Array.isArray(keys))return false;
      cache={keys,until:Date.now()+Math.min(300,Number(r.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]??0))*1000};
    }
    const key=cache.keys.find(k=>k.kid===h.kid&&k.kty==='RSA');
    if(!key)return false;
    const prov=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',prov,bytes(sig),utf(head+'.'+payload));
  } catch{return false;}
}
export async function deliver(device, env, net){
  if(!supportedPushEndpoint(device.endpoint))return 410;
  const encrypted=await buildPushPayload({data:{kind:'contact',v:1}, options:{ttl:300,urgency:'normal'}},
    {endpoint:device.endpoint,expirationTime:null,keys:{auth:device.auth,p256dh:device.p256dh}},
    {subject:'https://mayconbrown.com.br',privateKey:JSON.parse(env.VAPID_PRIVATE_JWK).d,publicKey:env.VAPID_PUBLIC_KEY});
  const headers=new Headers(encrypted.headers);
  headers.delete('content-length');
  const r=await net(device.endpoint,{method:'POST',headers,body:encrypted.body,redirect:'manual'});
  return r.status;
}
// Generate the signing key inside the isolated database. It never leaves the
// service as a file or response. Use externally managed secrets if provided.
let keyLoad;
async function pushConfig(env){
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_JWK) return env;
  if (!env.DB) throw new Error('Database unavailable');
  const material=await (keyLoad??=(async()=>{
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS push_vapid_key (id INTEGER PRIMARY KEY CHECK(id=1), public_key TEXT NOT NULL, private_jwk TEXT NOT NULL)').run();
    const read=()=>env.DB.prepare('SELECT public_key, private_jwk FROM push_vapid_key WHERE id=1').first();
    let k=await read();
    if (!k){
      const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'}, true, ['sign','verify']);
      const raw=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
      const pub=btoa(String.fromCharCode(...raw)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const priv=JSON.stringify({d:(await crypto.subtle.exportKey('jwk',pair.privateKey)).d});
      await env.DB.prepare('INSERT OR IGNORE INTO push_vapid_key(id,public_key,private_jwk) VALUES (1,?,?)').bind(pub,priv).run();
      k=await read();
    }
    if (!k) throw new Error('Key unavailable');
    return k;
  })().catch(e=>{keyLoad=undefined;throw e;}));
  return {DB:env.DB,VAPID_PUBLIC_KEY:material.public_key,VAPID_PRIVATE_JWK:material.private_jwk};
}
export function buildRelay({net=(...args)=>fetch(...args),verify=owner,push=deliver}={}){
 return {async fetch(req,env,ctx){
  const path=new URL(req.url).pathname;
  if(path==='/estado' && req.method==='GET') {
    try {
      const cfg=await pushConfig(env);
      return Response.json({ready:true,publicKey:cfg.VAPID_PUBLIC_KEY},{headers:originHeaders});
    }catch{return Response.json({ready:false},{status:503,headers:originHeaders});}
  }
  if(!['/dispositivos','/avisar'].includes(path))return resp(404);
  if(req.headers.get('Origin')!==SITE)return resp(403);
  if(req.method==='OPTIONS')return resp(204);
  if(!env.DB)return resp(503);
  try{
   if(path==='/dispositivos'){
    if(!['POST','DELETE'].includes(req.method))return resp(405);
    if(!await verify(req,net))return resp(401);
    const input=await req.text();if(input.length>4000)return resp(413);
    const {subscription}=JSON.parse(input);
    const endpoint=subscription?.endpoint;
    if(typeof endpoint!=='string'||!supportedPushEndpoint(endpoint))return resp(400);
    // Keep the endpoint and encryption keys; never store contact message data.
    if(req.method==='DELETE')await env.DB.prepare('DELETE FROM devices WHERE endpoint=?').bind(endpoint).run();
    else {
     const {p256dh,auth}=subscription.keys??{};
     if(typeof p256dh!=='string'||typeof auth!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(auth)||bytes(p256dh)[0]!==4)return resp(400);
     const r=await env.DB.prepare('INSERT INTO devices(endpoint,created,p256dh,auth) SELECT ?,?,?,? WHERE (SELECT count(*) FROM devices)<12 OR EXISTS(SELECT 1 FROM devices WHERE endpoint=?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth').bind(endpoint,Date.now(),p256dh,auth,endpoint).run();
     if(!r.meta.changes&&!await env.DB.prepare('SELECT endpoint FROM devices WHERE endpoint=?').bind(endpoint).first())return resp(409);
    }
    return resp(204);
   }
   if(req.method!=='POST')return resp(405);
   const raw=await req.text();
   if(raw.length>70)return resp(400);
   const {id}=JSON.parse(raw);
   if(typeof id!=='string'||!/^[a-zA-Z0-9]{20}$/.test(id))return resp(400);
   const proof=await net('https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/contactPushSignals/'+id);
   if(!proof.ok){console.info('Sinal de contato indisponível:',proof.status);return resp(proof.status===403||proof.status===404?404:503);}
   const date=Date.parse((await proof.json()).fields?.issuedAt?.timestampValue??'');
   if(!Number.isFinite(date)||date>Date.now()+30000||date<Date.now()-600000)return resp(404);
   const sent=await env.DB.prepare('INSERT OR IGNORE INTO notified(id,issued) SELECT ?,? WHERE (SELECT count(*) FROM notified WHERE issued>?)<10').bind(id,date,Date.now()-60000).run();
   if(!sent.meta.changes)return resp(204);
   const cfg=await pushConfig(env);
   ctx.waitUntil((async()=>{
    const {results}=await env.DB.prepare('SELECT endpoint,p256dh,auth FROM devices LIMIT 12').bind().all();
    await Promise.allSettled(results.map(async(device)=>{
      const {endpoint}=device;
      const code=await push(device,cfg,net).catch(()=>0);
      console.info('Resultado da entrega do aviso:',code);
      if(code===404||code===410)await env.DB.prepare('DELETE FROM devices WHERE endpoint=?').bind(endpoint).run();
    }));
    await env.DB.prepare('DELETE FROM notified WHERE issued<?').bind(Date.now()-86400000).run();
   })());
   return resp(204);
  }catch{return resp(503);}
 }};
}
export default buildRelay();
