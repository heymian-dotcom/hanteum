'use strict';
// Writes the content security policy into index.html. Run it after every change of
// that file:  node scripts/release.cjs     To check only:  node scripts/release.cjs --check
//
// Only scripts of this repository and Google's login may run, and the page may talk only to the services
// named here. Text from a model, a backup or a synced record can then never become code
// or carry a key away. The one script that stands inside the page is named by its hash.
// The other files are not pinned: they come from the same place as the page itself.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
// The page of Google's login window stands under the address of the Firebase project.
const login=/authDomain:'([a-z0-9.-]+)'/.exec(fs.readFileSync(path.resolve(__dirname,'..','firebase-config.js'),'utf8'))[1];
const file=path.resolve(__dirname,'..','index.html'),before=fs.readFileSync(file,'utf8');
const inline=[...before.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'");
if(inline.length!==1)throw Error('Expected one script inside index.html, found '+inline.length);
if(/<[^>]+\son[a-z]+\s*=\s*"/i.test(before.replace(/<script>[\s\S]*?<\/script>/,'')))throw Error('An inline event handler would be blocked. Use addEventListener.');
const policy=[
  "default-src 'self'",
  // apis.google.com: the Google login loads its window from there, and only on the login
  // page and on a device that has logged in.
  "script-src 'self' https://apis.google.com "+inline.join(' '),
  "style-src 'self' 'unsafe-inline'", // charts and progress bars carry their size in a style attribute
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  // Cloud sync with GitHub or Supabase, the two AI teachers of the owner, and
  // the Google login with the one document that holds the owner's keys.
  "connect-src 'self' https://api.github.com https://gist.githubusercontent.com https://*.supabase.co https://api.openai.com wss://api.openai.com https://api.anthropic.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com",
  "worker-src 'self'","frame-src https://"+login,"object-src 'none'","base-uri 'none'","form-action 'none'",
].join('; ');
const tag=/<meta http-equiv="Content-Security-Policy" content="[^"]*" \/>/;
if(!tag.test(before))throw Error('Missing content security policy tag');
const after=before.replace(tag,()=>`<meta http-equiv="Content-Security-Policy" content="${policy}" />`);
if(after===before)console.log('Content security policy is up to date');
else if(process.argv.includes('--check')){console.error('Stale content security policy. Run node scripts/release.cjs');process.exitCode=1;}
else{fs.writeFileSync(file,after);console.log('Content security policy written');}
