// Bundles the official Anthropic SDK (Apache 2.0, see claude-sdk/LICENSE) into ../claude-sdk.js, so the app needs no build step and works from its own origin.
// npm install --prefix /tmp/claude-sdk @anthropic-ai/sdk@1.24.0 esbuild && node scripts/build-claude-sdk.cjs /tmp/claude-sdk
const path=require('node:path'),fs=require('node:fs');
const from=path.resolve(process.argv[2]||'.'),modules=path.join(from,'node_modules');
const {version}=JSON.parse(fs.readFileSync(path.join(modules,'@anthropic-ai/sdk/package.json'),'utf8'));
require(path.join(modules,'esbuild')).buildSync({
  entryPoints:[path.join(__dirname,'claude-sdk/entry.mjs')],nodePaths:[modules],
  bundle:true,minify:true,format:'iife',target:'es2020',platform:'browser',legalComments:'none',
  banner:{js:`/*! @anthropic-ai/sdk ${version} | Apache License 2.0, see scripts/claude-sdk/LICENSE | https://github.com/anthropics/anthropic-sdk-typescript */`},
  outfile:path.join(__dirname,'../claude-sdk.js')
});
console.log('claude-sdk.js',version,fs.statSync(path.join(__dirname,'../claude-sdk.js')).size,'bytes');
