# 信号機ライブラリ

日本の交通信号機の図鑑項目と、写真で形状を確認した Three.js アセットを検索・比較する静的サイトです。図鑑項目の有無と、3D が利用可能かどうかは別に管理しています。

| 区分 | 個別ページ |
| --- | ---: |
| 横型 | 658 |
| 縦型 | 397 |
| 矢印 | 425 |
| 歩行者 | 237 |
| 合計 | 1,717 |

13メーカーのグループに集約し、個体に記載された社名も保持します。62件を試作し、1,655件は未制作です。完成認定したモデルはありません。筐体は画像推定、レンズ径は図鑑の公称値です。歩行者用は開口と絶対寸法も仮値です。公式図面や現物を使った寸法保証、実物の安全性や視認性の評価には使えません。

![閲覧画面](reports/viewer.png)

## 光学ユニット

「点灯状態」の **レンズを拡大比較** から灯色・方向ごとに8条件を比較できます。LEDの発光位置や透過窓の輪郭は筐体から分離し、同一の灯色と開口に限り実験用に交換できます。写真による推定と未確認事項は [光学系の検証とAPI](docs/optics.md)、[比較シート](reports/optical-comparison.md)、[全件の調査索引](reports/optical-index.json) に記録しました。調査写真を含むシートは手元の survey/cache/comparisons にあります。

![光学比較](reports/optics-viewer.png)

## 電球式とLED式の点滅

「点灯状態」から **電球式とLED式の点滅を比較** を開くと、黄と赤を同じ周期で再生できます。点灯指令と実際の発光強度の違いをスロー再生と一時停止で観察できます。[映像との比較・応答時間・設定方法](docs/response.md)

## 開く

Node.js 24 を使用しました。通常の表示には同梱の Three.js r180 を使います。外部 CDN は不要です。

```powershell
npm.cmd start
```

[ローカルビューア](http://127.0.0.1:4173/) を開きます。ファイルの直接起動には対応しません。別ポートは PowerShell で `$env:PORT=4174` を設定します。

- 検索欄でメーカー、旧社名、型式、和暦・西暦、図鑑コード、ID、北海道、試作、自転車、経過時間などを検索できます。横の絞り込みボタンから「3Dあり」を選べます。
- 「比較」で2～4件を選びます。表示中の名称を押して操作対象を変えます。一覧で再選択すると比較から外れます。「実寸比」で各カメラの縮尺が揃います。寸法は庇と突起を除く幅・高さ・奥行です。
- 「GLB出力」は対象の現在の点灯状態を静的に書き出します。プログラムや点滅制御、バンプ表現は含みません。Three.js 用の動作は下記の API で制御します。
- 天候と日付・時刻・方位は照明、背景、明るさの比較用です。天文計算や雨粒の落下は行いません。汚れと退色は塗装の粗さ・明度・色、着雪は庇と上面の簡易形状で表します。

### 公開とローカル調査

`npm.cmd run build` は公開用ファイルを `dist/` に出力します。このディレクトリだけを GitHub Pages などへ置けます。サイトは相対パスに対応します。自動公開は行いません。

オーナーの許可に基づく調査用の原本は `survey/cache/`、追加の私有資料は `survey/inbox/` に置きます。いずれも Git 管理・配布から除外します。原本がある環境で `npm.cmd run survey` を実行すると、ローカル限定で「手元の参考資料を開く」が表示されます。ポートが使用中なら別ポートを設定してください。動画は自動再生しません。対象の HTML、写真、動画、投稿者の文章は公開ファイルにコピーしないでください。

## 取得資料を確認する

`survey/cache/catalog.csv` に1,717項目を1件1行で整理しています。空欄は未確認・該当なしを含みます。写真・動画の保存数は照合時点の値です。全件取得処理の終了時に自動で再集計します。両CSVは UTF-8 BOM 付きで、資料原本とともに Git 管理から除外しています。

[ローカルの取得状況](http://127.0.0.1:4173/reports/collection.html) で個別ページ、画像、動画の保存件数を確認できます。欠落した資料のIDを選ぶと該当項目が開きます。この集計画面は調査用です。配布用ZIPには含めていません。

原本の保存先は `survey/cache/photos/` です。動画も同じフォルダーに入ります。取得が終わるまでは末尾に `.tmp` が付きます。個別ページに紐づいた全資料は `survey/cache/media.csv` からIDで絞り込めます。画像種別はファイル名からの推定で、幅・高さ・ハッシュは読み込めた画像のみ記載します。動画の転送状況は [取得件数](reports/acquisition.json) と `survey/cache/videos.log` で確認できます。時刻は UTC で記録します。

画像14,214件中14,169件を保存し、全画像を縮小デコードして照合しました。個別ページの写真は5項目で計6件が欠けています。残る39件の画像エラーは一覧等でのみ参照されているものです。詳しくは [資料の欠落](reports/missing-sources.json) をご覧ください。

動画は2ファイルまで同時転送し、HTTP 403・429・503、新規動画開始時の空き容量2 GiB未満、または `survey/cache/pause` の検出で後続の取得を止めます。新規取得の再開には現在の処理が終了していることを確認してください。停止原因を解消してから `node scripts/archive.mjs --authorized --videos` を実行すると、保存済みと失敗記録のあるURLを除いて続きを取得します。中断した動画はファイルの先頭から再取得します。

## 他の Three.js プロジェクトで使う

`src`、`data`、`survey/measurements` の相対関係を保持し、アプリの import map で `three` と `three/addons/` を同じリビジョンに揃えます。ブラウザでの利用を想定しています。Node の単体テストでは Canvas を必要とするテクスチャは作りません。

```js
import {listModels, getModel, createTrafficSignal, createSignalBatch, createSelections} from './src/runtime/index.js'

const all = await listModels()
const ready = await listModels({maker:'京三製作所', kind:'vertical', available:true})
const selected = await getModel('v_ky23mlae1')
const signal = await createTrafficSignal({
  modelId: selected.id, lod:1, state:'green', weathering:0.2
})
scene.add(signal.object3D)
signal.setState('red', 0)
signal.update(0.5)
const anchors = signal.getAnchors()
const bytes = await signal.exportGLB()
signal.dispose()
```

単位は m。Y 上、+Z 正面、X 左右、原点は筐体中心。寸法台帳は mm です。アンカーはローカル座標の推定点で、標準支柱との嵌合は未検証です。未制作 ID や灯器に非対応の状態は例外になります。

| 種類 | 状態・操作 |
| --- | --- |
| 車両 | green, yellow, red, yellow-flash, red-flash, off |
| 歩行者 | walk, walk-flash, stop, off。対応個体で setCountdown(0～8) |
| 矢印 | left, straight, right, up-left, up-right, down-left から実装個体にある方向。複数は配列で指定。消灯は off |
| 懸垂 | n_nw0spvx4_2 の setFace(0, 'red', 'stop') で面別に制御。正面が0、+Y周り90度刻み。全体の setState で面別指定を解除 |

`signal.update(seconds)` に同じ時計の経過秒数を毎フレーム渡して通常切替と点滅を進めます。電球は消灯後も短時間発光します。経過表示は残り目盛を外から指定します。信号サイクルや交差点の安全制御は内蔵していません。

```js
const choices = createSelections()
await choices.set('intersection-12', 'v_kyt14mssk2')
const saved = choices.save()
await choices.restore(saved)

const batch = await createSignalBatch({modelId:choices.get('intersection-12'),lod:2}, [
  {position:[0,5.1,0], yaw:0, state:'red'},
  {position:[10,5.1,3], yaw:Math.PI, state:'yellow-flash'}
])
scene.add(batch.object3D)
batch.setState(0, 'green')
batch.update(0.75)
batch.dispose()
```

LOD 0 は細部、1 は街路、2 は遠距離です。距離区分はホスト側が選びます。バッチは同型・同一仕上げを近い地区ごとにまとめ、領域単位のフラスタムカリングを使います。通常生成時は静的メッシュ、素材、光学テクスチャを共有し、発光材のみ個体別に複製します。解放には必ず dispose を使ってください。

## sapporocity-map

[対象リポジトリ](https://github.com/htt1230/sapporocity-map) のローカル b63ed59 を読み、既存ファイルはそのままにしています。接続点は [設計メモ](docs/plan.md) を参照してください。照明制御を受けるには支柱を作成した後、既存の灯器を生成する前に以下と同等の分岐を追加します。非同期のため、呼び出し元からも await してください。灯器を二重に生成しないでください。

```js
import {facilityModels, mountSignal, createLibraryController} from './src/runtime/sapporo.js'
const library = await facilityModels()
models.push(...library)
if (library.some(m => m.id === item.modelId && m.kind === item.kind)) {
  const handle = await mountSignal(placement, item, lamps.lenses, {height, scale})
  handles.push(handle)
}
// すべての灯器を登録してから一度だけ作成
const updateLights = createLibraryController(data, lamps.lenses, buttons, createSignalController)
```

`placement` は地盤高と方位を設定済みの Group です。毎フレーム updateLights(seconds) を呼びます。createSignalController は既存灯器の制御を担当します。矢印・残り目盛はハンドルから別途制御してください。再構築時は古いコントローラを止めて各ハンドルを解放します。地図本体での統合動作は未検証です。

## 再生成と確認

開発用依存関係は `npm.cmd ci --cache .npm-cache` で準備します。ブラウザ検証には Chrome 系ブラウザが必要です。自動検出できない場合は CHROME_PATH で実行ファイルを指定します。

| コマンド | 用途 |
| --- | --- |
| npm run collect | 許諾のある環境でのみ実行。図鑑の索引と詳細、関連画像と動画を収集。既存ファイルを再利用 |
| node scripts/archive.mjs --authorized | 作成済み manifest から欠けたファイルの取得を再開。実行中の処理と重複起動しない |
| npm run audit | 保存件数を再集計。失敗ログのある項目は --retry を指定した再取得時のみ再試行 |
| node scripts/check-media.mjs | 個体別に保存数とリンク切れを照合 |
| node scripts/check-images.mjs | 未検査画像の縮小デコード、画像サイズ、SHA-256、同一ファイルを照合 |
| node scripts/check-videos.mjs | 保存済みMP4・MOVのコンテナ構造と時間、MPG先頭部を点検。結果は reports/videos.json に記録 |
| node scripts/check-response.mjs --dist | 点滅比較、残光、周期設定、モバイル表示を確認 |
| node scripts/index-evidence.mjs | 手元の掲載ページ、画像台帳から個別の資料一覧、media.csv、製造年月の要照合一覧を更新 |
| node scripts/check-survey.mjs | 手元の資料の表示、欠落の表示、部分取得を確認 |
| node scripts/validate.mjs --dist | 配布フォルダーを独立して起動し、通常表示と調査用データの分離を検査 |
| npm run catalog | 手元の資料、測定台帳、進捗から公開カタログと監査表を更新 |
| npm run queue | 未制作項目をメーカー、分類、世代の順でグループ化 |
| npm test | モデル、LOD、独立点灯、座標、選択の復元、地図接続を検査 |
| npm run render | サムネイルと7方向の画像を未生成分のみ作成 |
| npm run render -- --force v_ky23mlae1 | 指定モデルを更新後に再描画 |
| npm run compare | 画像で読んだ比率との偏差、再確認点を集計 |
| npm run validate | ブラウザ操作、GLB、300基描画、モバイル表示を検証 |

`reports/acquisition.json` は取得状況、`survey/cache/failed.json` は失敗したファイル、`survey/cache/manifest.json` はページ別の画像・動画 URL です。6件の一覧リンクが開けませんでした。別経路を含め個別ページは1,717件すべてを取得しました。重複する図鑑コードがあるため詳細ページの basename を個体 ID としています。個別ページの見出しとリストの表記が異なる場合は両方を保存しています。

- [出典一覧](data/sources.json) と [個体別の観測](data/variants.json)
- [寸法根拠](data/dimensions.json) と [進捗上書き](survey/metadata/progress.json)
- [未制作一覧](reports/pending.json)、[世代別作業一覧](reports/queue.json)、[要照合項目](reports/catalog-audit.json)
- [比較記録](reports/comparison.md)、[検証結果](reports/validation.md)、[取得できなかった資料](reports/missing-sources.json)

主資料は [signal-Z.com 交通信号機図鑑](https://sig-nal-z.com/sig_cole/s_colect.html) です。[サイトポリシー](https://sig-nal-z.com/caution.html) に従い調査原本と配布物を分離しています。Three.js のライセンスは [vendor/three/LICENSE](vendor/three/LICENSE) にあります。
