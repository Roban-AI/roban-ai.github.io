# Three.js browser subset

`three-0.181.0.min.js` contains the official **Three.js r181 / 0.181.0** code,
tree-shaken and bundled as a classic browser IIFE. It exposes `window.THREE`.
This format keeps HTTP and direct `file://` previews working without module
fetches, a package install, or a runtime CDN. It is loaded only by pages using
the decorative ambient scene. No library source was hand-modified.

The runtime is 502,616 bytes before HTTP compression. The MIT license is retained
in `three-LICENSE.txt` and the inline bundle license comments.

## Sources and verification

Official tagged sources:

- https://github.com/mrdoob/three.js/tree/r181
- https://raw.githubusercontent.com/mrdoob/three.js/r181/build/three.module.js
- https://raw.githubusercontent.com/mrdoob/three.js/r181/build/three.core.js
- https://raw.githubusercontent.com/mrdoob/three.js/r181/LICENSE

SHA-256:

| File | SHA-256 |
| --- | --- |
| `build/three.module.js` | `99b94b6829da8e751ef48147e3a7eebae861bd4087dbcb7c3a85af03a4210933` |
| `build/three.core.js` | `03fb6e9fa08628385a9096948593251ae473239c7039496d7c280cba73d84631` |
| `LICENSE` | `bfe119ea4fd413f5f7ca3fcd63adb0c4a073ed39daa2fe7d3e6b769e21272601` |
| `three-0.181.0.min.js` | `be4e57c6b51a119121027469bd21ae7ddf8d8d0842588be9964fc36d4b2d5f46` |

## Rebuild

Download the three tagged source files above into a temporary directory outside
the checkout, naming them `three.module.js`, `three.core.js`, and `LICENSE`.
Create this `entry.js` beside them:

```js
export {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry,
  Float32BufferAttribute, LineBasicMaterial, Line, PointsMaterial,
  Points, Color, Vector3, SRGBColorSpace, ShaderMaterial
} from './three.module.js';
```

Run from that temporary directory (adjust the output path to the checkout):

```sh
npx --yes esbuild@0.25.9 entry.js --bundle --format=iife --global-name=THREE \
  --minify --legal-comments=inline --target=es2020 \
  --outfile=/absolute/path/to/checkout/assets/vendor/three-0.181.0.min.js
```

Keep the official `LICENSE` unchanged as `three-LICENSE.txt`. Check source and
bundle hashes when upgrading; rerun browser motion/fallback checks after any
library change. Modern `WebGLRenderer` needs WebGL 2. Pages remain fully readable
when that decorative enhancement is unavailable.

## hls.js light build

`hls-1.5.20.light.min.js` contains the official **hls.js v1.5.20** light bundle (`dist/hls.light.min.js`, MSE/fMP4 adaptive bitrate engine without unnecessary legacy demuxers) paired with its official Apache-2.0 license in `hls-LICENSE.txt`. It exposes `window.Hls` for adaptive HLS video playback without relying on a runtime CDN.

- Package: `https://registry.npmjs.org/hls.js/-/hls.js-1.5.20.tgz`
- `dist/hls.light.min.js` SHA-256: `4a582e5e99d6a424c5f50b5e716d70dc256cd9b6c264cdba95c5ea2a4df9328a`
- `LICENSE` (`hls-LICENSE.txt`) SHA-256: `ca8773cf798c7ed997d4dd7c8e23c348699f8d5b7462636694cc14de6cda12db`
