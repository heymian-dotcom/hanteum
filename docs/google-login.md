# Google 登入同同步：上線前要做嘅嘢（交俾 Antigravity）

한틈 同 `optcg-mobile`、`ptcg-jp` 共用 Firebase project `bright-rig-p3zd3`，有自己獨立嘅資料庫 `hanteum-db`，唔會掂到其他 app。

## v28：更新資料庫規則

學習進度而家直接存入 Google 帳戶，要多開一個位置 `progress/{uid}`。程式同規則已經寫好、測試好，喺分支 `claude/gallant-heisenberg-co7yy9`。**要先發佈規則，再合併**，次序反轉都唔會唔見進度，但係同步會顯示「规则还没有更新」。

可以成段貼俾 Antigravity：

> 喺 `heymian-dotcom/hanteum` 嘅分支 `claude/gallant-heisenberg-co7yy9` 做以下嘢，Firebase project 係 `bright-rig-p3zd3`。
>
> 1. 喺倉庫根目錄發佈規則：`npx firebase-tools deploy --only firestore --project bright-rig-p3zd3`。`firebase.json` 只指向 `hanteum-db`，唔好改或者刪 `optcg-pocket-db` 同其他資料庫。
> 2. 檢查線上 `hanteum-db` 嘅規則同 `firebase/firestore.rules` 一樣，入面有 `aiVaults` 同 `progress` 兩段，唔係測試模式。
> 3. 開 PR 由 `claude/gallant-heisenberg-co7yy9` 去 `main`，然後合併。唔好 force push。
>
> 過程唔需要任何 OpenAI、Claude 或 GitHub 密鑰，亦唔好問用戶攞。

## 第一次設定（已經做咗，留返做記錄）

1. 建立資料庫：`npx firebase-tools firestore:databases:create hanteum-db --location asia-northeast1 --project bright-rig-p3zd3`。
2. 發佈規則，同上面一樣。
3. Firebase Console → Authentication → Settings → Authorized domains，**加入** `heymian-dotcom.github.io`。唔好用 API 覆蓋成個清單，否則另外兩個 app 會登入唔到。

## 合併之後，擁有者自己做一次

1. 打開 <https://heymian-dotcom.github.io/hanteum/#ai>，撳「用 Google 账户登录」。
2. 部機有舊帳戶，就輸入一次舊密碼，撳「搬进 Google 账户」。唔記得密碼就撳「不要了，直接清除」，再貼一次密鑰。
3. 其他手機同電腦，登入同一個 Google 帳戶就得。

## 出錯嗰陣

| 畫面 | 原因 |
| --- | --- |
| Firebase 还没有允许这个网址登录 | 第一次設定嘅第 3 步未做，或者未生效，等一兩分鐘 |
| 存密钥的数据库还没有设定好 | 第一次設定嘅第 1 或第 2 步未做 |
| Firebase 的规则还没有更新 | v28 嘅規則未發佈 |
| Firebase 还没有开启 Google 登录 | Authentication → Sign-in method 嘅 Google 被關咗 |
| 登录窗口被浏览器拦住了 | 再撳一次，或者允許彈出視窗 |

如果 `firebase-config.js` 嘅 `apiKey` 喺 Google Cloud 設咗 HTTP referrer 限制，要加入 `https://heymian-dotcom.github.io/*`。

## 點樣保護密鑰

- 規則喺 `firebase/firestore.rules`：每個 Google 帳戶只可以讀寫自己嗰一份 `aiVaults/{uid}`，冇人可以列出或者睇其他人嘅。陌生人登入，只會見到自己嘅空帳戶，用唔到你條 key。
- 學習進度放喺 `progress/{uid}`，同樣只有本人讀到。入面係壓縮過嘅學習紀錄，冇密鑰。
- 密鑰嗰份只收加密過嘅內容，所以 Console、備份同記錄唔會直接見到密鑰。加密用嘅鎖匙由帳戶編號計出嚟，**唔係第二重鎖**：入到你 Google 帳戶，或者管理到呢個 Firebase project 嘅人，就攞得到密鑰。請開兩步驗證，兩家都設每月上限。
- 裝置上面密鑰只喺記憶體，冇存低。退出登入就冇。
- `firebase-config.js` 入面嗰啲值係用嚟指明邊個 project，本身會公開，唔係密碼。GitHub 可能會提示「Google API key」，呢個係正常。
- 改規則之後，發佈之前用官方模擬器驗證（要 Java）：

  ```
  npx firebase-tools emulators:exec --project demo-hanteum --only auth,firestore "node scripts/firestore-rules.cjs"
  ```

- 想轉用另一個 Firebase project，改 `firebase-config.js` 同 `.firebaserc`，再行 `node scripts/release.cjs`。
