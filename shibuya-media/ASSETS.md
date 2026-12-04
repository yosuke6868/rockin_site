# Shibuya walk assets

- `street-surfaces.webp` packs resized, color-adjusted diffuse textures from [Asphalt Track](https://polyhaven.com/a/asphalt_track) and [Concrete Pavers](https://polyhaven.com/a/concrete_pavers), distributed by Poly Haven under its [CC0 asset license](https://polyhaven.com/license).
- `walk-icon.png` is an original icon for this site.
- Both assets are served from the site's own Worker. There are no third-party image requests on the walk.


## Japanese announcements

`walk-voice-*-ja.mp3` are original fictional announcements rendered for this
project using [Kokoro-82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M) (Apache
2.0 model), its `jf_alpha` voice, and [Misaki](https://github.com/hexgrad/misaki)
for Japanese pronunciation. Only the rendered audio is shipped. To regenerate,
use [the build script](../scripts/generate-shibuya-narration.py) with Kokoro v1.0's
[`model_quantized.onnx` and `jf_alpha.bin`](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX)
as `model.onnx` and `jf_alpha.bin`, plus the upstream Kokoro `config.json`.

The `--street` switch builds the fictional candidate speech and the pink truck's
song. The latter uses the requested lyric fragment with an original melody,
vocal arrangement and accompaniment. It does not sample the original commercial.

## センター街画質試作

`center-pilot.webp` はこの試作用に生成した架空の店舗（ラーメン店・レコード店・喫茶店）の室内、煉瓦、コンクリート、シャッターの素材です。実在する店の写真は使用していません。1024 × 512 のアトラスにまとめ、WebGLとCanvasで共有しています。

`cross-campaign.webp` はスクランブル交差点の架空広告用に生成した、夜の赤い傘のイメージです。日本語の広告コピーはブラウザ側で重ね、画像が取得できないときは自前の図柄に切り替わります。
