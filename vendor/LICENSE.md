# lamejs (`lame.js`)

`@breezystack/lamejs`, a JavaScript build of the LAME MP3 encoder, unmodified. Licensed under the LGPL 3.0.
Source: https://github.com/gideonstele/lamejs . LAME: https://lame.sourceforge.io

It is loaded only on a device whose owner has opened an AI account, to store AI speech as MP3.

# Anthropic SDK (`anthropic.js`)

`@anthropic-ai/sdk` 1.25.0, bundled for the browser and otherwise unmodified. Licensed under the Apache License 2.0.
Source: https://github.com/anthropics/anthropic-sdk-typescript

Made with esbuild 0.28.2 from the single line `export { default as Anthropic } from '@anthropic-ai/sdk';`:

    esbuild entry.mjs --bundle --format=iife --global-name=AnthropicSDK --platform=browser --target=safari16.4 --minify --legal-comments=inline --outfile=anthropic.js

It is loaded only on a device whose owner has saved a Claude key.

The full licence texts are in `anthropic.LICENSE.txt`, together with those of the small packages inside the bundle: `@opentelemetry/api`, `@stablelib/base64`, `standardwebhooks` and `fast-sha256`.

# Firebase JavaScript SDK (`firebase.js`)

`firebase` 13.5.1 (Auth and Firestore Lite), bundled for the browser and otherwise unmodified. Licensed under the Apache License 2.0.
Source: https://github.com/firebase/firebase-js-sdk

Made with esbuild 0.28.2 from these lines:

    export { initializeApp } from 'firebase/app';
    export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
    export { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp, runTransaction, Bytes, connectFirestoreEmulator } from 'firebase/firestore/lite';

    esbuild entry.mjs --bundle --format=iife --global-name=FirebaseSDK --platform=browser --target=safari16.4 --minify --legal-comments=inline --outfile=firebase.js

It is loaded only on the login page and on a device that has logged in. The full licence texts are in `firebase.LICENSE.txt`.
