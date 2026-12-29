// What the trees are made of: bark, snow, and cut-out pictures of real needles and twigs.
// The pictures come from scans (assets/scans/CREDITS.md) and are packed by assets/scans/trees/atlas.py and assets/scans/build.py.
import * as THREE from "three";
import { hook } from "./atmos.js";

// ---------- loading ----------
const at = (file) => new URL(`../assets/scans/${file}.webp`, import.meta.url).href;

function surface(file, lite, colour) {
  return new THREE.TextureLoader().loadAsync(at(file)).then((t) => {
    t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = lite ? 2 : 8;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

function pixels(file) {
  return new THREE.ImageLoader().loadAsync(at(file)).then((img) => {
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, c.width, c.height);
  });
}

// Shrinks a cut-out by halves. Machines that smooth edges draw a thin twig as a faint one (SOFT, below), so plain averages are right.
// Phones cut each pixel in or out, which would thin every twig away to nothing with distance, so there each smaller copy has its
// solidity raised until the same share of it survives the cut as in the full picture. Done apart for the twigs and for the needles.
function cutout(colour, mask, lite) {
  const mips = []; let w = colour.width, h = colour.height, px = new Uint8Array(colour.data.buffer);
  for (let i = 0; i < w * h; i++) px[i * 4 + 3] = mask.data[i * 4];
  const share = (a, from, to, cut) => { let n = 0; for (let i = from; i < to; i++) if (a[i * 4 + 3] >= cut) n++; return n / (to - from); };
  const want = [share(px, 0, w * h / 2, 128), share(px, w * h / 2, w * h, 128)];
  mips.push({ data: px, width: w, height: h });
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), out = new Uint8Array(W * H * 4), dx = w > 1 ? 1 : 0, dy = h > 1 ? 1 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0, r0 = 0, g0 = 0, b0 = 0;
      for (let q = 0; q < 4; q++) {
        const i = ((y * 2 + (q >> 1) * dy) * w + x * 2 + (q & 1) * dx) * 4, s = px[i + 3];
        r += px[i] * s; g += px[i + 1] * s; b += px[i + 2] * s; a += s; r0 += px[i]; g0 += px[i + 1]; b0 += px[i + 2];
      }
      const o = (y * W + x) * 4;
      if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; } else { out[o] = r0 / 4; out[o + 1] = g0 / 4; out[o + 2] = b0 / 4; }
      out[o + 3] = a / 4;
    }
    px = out; w = W; h = H;                                  // the next size down is made from the plain average, not the raised one
    const shown = new Uint8Array(out);
    if (lite && h >= 8) for (let half = 0; half < 2; half++) {
      const from = half * w * h / 2, to = from + w * h / 2; let lo = 1, hi = 129;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (share(out, from, to, m) < want[half]) hi = m; else lo = m; }
      const k = 128 / lo; for (let i = from; i < to; i++) shown[i * 4 + 3] = Math.min(255, out[i * 4 + 3] * k);
    }
    mips.push({ data: shown, width: w, height: h });
  }
  if (lite) mips.shift();                                    // phones start from the half-size picture
  const t = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].height);
  t.mipmaps = mips; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = lite ? 1 : 4; t.needsUpdate = true;
  return t;
}

export function treeTextures(lite) {
  return Promise.all([pixels("sprays"), pixels("sprays_mask"), surface("sprays_shape", lite), surface("birch_bark", lite, true), surface("birch_bark_shape", lite), surface("powder", lite)])
    .then(([c, m, sprayShape, bark, barkShape, powder]) => ({ spray: cutout(c, m, lite), sprayShape, bark, barkShape, powder }));
}

// ---------- how each surface of a tree takes the light ----------
// The models carry baked occlusion in their vertex colour: it darkens the crevices and holds back skylight there.
const OCC = /* glsl */`
	float lopAO = vColor.r;
	diffuseColor.rgb *= mix( 1.0, lopAO, 0.4 );
	float lopSnow = 0.0;
`;
// How much of a cut-out is snow travels with its shape. Seen from underneath, a loaded shoot shows its dark needles, not the snow on top.
const SPRAY = /* glsl */`
		vec4 lopShape = texture( normalMap, vNormalMapUv );
		mat3 lopFrame = getTangentFrame( - vViewPosition, normalize( vNormal ), vNormalMapUv );
		lopSnow = lopShape.b;
	if ( ! gl_FrontFacing && vNormalMapUv.y > 0.5 ) { diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.014, 0.026, 0.017 ), lopSnow ); lopSnow = 0.0; }
`;
// Red and green carry the sideways lean of the surface. The upward part is worked out here, which frees blue for something else.
const LEAN = (k) => /* glsl */`
	{
		vec3 lopT = vec3( ( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0 ) * ${k.toFixed(2)}, 1.0 );
		lopT.y = - lopT.y;
		if ( dot( normal, vViewPosition ) < 0.0 ) lopT.xy = - lopT.xy;
		normal = normalize( getTangentFrame( - vViewPosition, normal, vNormalMapUv ) * lopT );
	}
`;
// The same scanned powder that covers the ground, laid over the pillows from three sides.
const POWDER = /* glsl */`
	{
		vec3 wp = lopWorld(), nw = inverseTransformDirection( normal, viewMatrix );
		float px = max( length( dFdx( wp ) ), length( dFdy( wp ) ) ), near = 1.0 - smoothstep( 0.006, 0.03, px );
		vec2 lump = texture2D( uPowderSkin, wp.xz * 0.13 + wp.y * 0.05 ).xy * 2.0 - 1.0;
		nw = normalize( nw - vec3( lump.x, 0.0, lump.y ) * ( 1.0 * nw.y * nw.y * ( 1.0 - smoothstep( 0.05, 0.2, px ) ) ) );
		normal = normalize( ( viewMatrix * vec4( nw, 0.0 ) ).xyz );
		if ( near > 0.0 ) {
			vec3 k = nw * nw; k *= k; k /= k.x + k.y + k.z;
			vec2 a = texture2D( uPowderSkin, wp.zy * 0.62 ).xy * 2.0 - 1.0, b = texture2D( uPowderSkin, wp.xz * 0.62 ).xy * 2.0 - 1.0, c = texture2D( uPowderSkin, wp.xy * 0.62 ).xy * 2.0 - 1.0;
			nw -= ( vec3( 0.0, a.y, a.x ) * k.x + vec3( b.x, 0.0, b.y ) * k.y + vec3( c.x, c.y, 0.0 ) * k.z ) * ( 0.75 * near );
			normal = normalize( ( viewMatrix * vec4( nw, 0.0 ) ).xyz );
		}
	}
`;

// A twig thinner than a pixel covers part of it: hand that share to the edge smoothing, not an all-or-nothing cut that leaves black specks.
const SOFT = /* glsl */`
	{
		vec2 lopTexel = fwidth( vMapUv ) * vec2( textureSize( map, 0 ) );
		float a = diffuseColor.a, crisp = clamp( ( a - 0.5 ) / max( fwidth( a ), 0.0001 ) + 0.5, 0.0, 1.0 );
		a = mix( crisp, min( a * 1.8, 1.0 ), smoothstep( 0.6, 1.4, max( lopTexel.x, lopTexel.y ) ) );
		a += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) * 0.22 * step( 0.02, a ) * step( a, 0.98 );
		if ( a < 0.2 ) { discard; return; }
		diffuseColor.a = a;
	}
`;
// Snow sticks to wood where a storm leaves it: on top of whatever lies flat, plastered down the windward side, and banked round the foot.
const FOOT_V = /* glsl */`
	#ifdef USE_INSTANCING
	{
		vec3 at = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz - instanceMatrix[ 3 ].xyz;
		vLopUp = at.y - dot( lopSlope.xy, at.xz ) - lopSlope.z; vLopLie = vec3( - lopSlope.x, 1.0, - lopSlope.y );
	}
	#else
		vLopUp = 9.0; vLopLie = vec3( 0.0, 1.0, 0.0 );
	#endif
`;
const STUCK = /* glsl */`
	{
		vec3 wp = lopWorld(), nw = inverseTransformDirection( normal, viewMatrix );
		vec2 on = vec2( wp.x * 0.8 + wp.z * 0.6, wp.y );
		float fine = texture2D( uPowderSkin, on * 1.7 ).b - 0.5, broad = texture2D( uPowderSkin, on * vec2( 0.31, 0.17 ) ).b - 0.5;
		float top = smoothstep( 0.30, 0.62, nw.y + fine * 0.5 );
		float torn = texture2D( uPowderSkin, vec2( on.x * 0.83, on.y * 0.47 ) + 0.37 ).b - 0.5;
		float wind = smoothstep( 0.74, 0.90, dot( nw, vec3( -0.62, 0.12, -0.775 ) ) + fine * 0.55 + broad * 1.1 + torn * 1.0 );
		float foot = 1.0 - smoothstep( 0.02, 0.16, vLopUp + fine * 0.12 - 0.22 * max( 0.0, 0.6 + broad * 1.6 + fine * 0.8 + 0.7 * dot( nw, vec3( -0.62, 0.0, -0.775 ) ) ) );
		if ( foot > 0.5 ) discard;	// buried: the ground itself shows here, so the drift round the trunk is the same snow as the rest
		lopSnow = max( max( top, wind ) * 0.94, foot );
		#ifdef LOP_BIRCH
		{	// the pale paper has aged unevenly: weathered grey patches, and dark pores and scars that run round the trunk
			float aged = texture2D( uPowderSkin, on * vec2( 0.21, 0.13 ) + 0.61 ).b, pore = texture2D( uPowderSkin, vec2( on.x * 0.55, wp.y * 4.6 ) ).b, scar = texture2D( uPowderSkin, vec2( on.x * 0.23, wp.y * 1.3 ) + 0.19 ).b;
			float l = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( l ) * vec3( 0.74, 0.72, 0.70 ), 0.75 * smoothstep( 0.46, 0.62, aged ) );
			diffuseColor.rgb *= pow( clamp( l * 1.35, 0.0, 1.0 ), 0.7 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.05, 0.042, 0.038 ), max( 0.75 * smoothstep( 0.60, 0.68, pore ), 0.85 * smoothstep( 0.64, 0.72, scar ) ) );
		}
		#endif
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.87, 0.90, 0.935 ), lopSnow );
		roughnessFactor = mix( roughnessFactor, 0.65, lopSnow );
		lopAO = mix( mix( lopAO, max( lopAO, 0.8 ), lopSnow ), 0.88, foot );
		normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( normalize( vLopLie ), 0.0 ) ).xyz ), foot ) );
	}
`;

// Twigs are the most redrawn thing in the picture, layer over layer, so each one is lit the short way: the sky from its own
// direction without a separate glint, and the shadow map read at four points where the ground reads sixteen.
const SKY_ONLY = /* glsl */`
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
`;
// Most of a cut-out is the empty air between its twigs. Everything that compares neighbouring pixels is worked out before the cut, so
// that the graphics chip can drop an empty pixel there and then, rather than light it first and throw it away after.
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error("three.js shader code is not the version this was written for: " + a); return s.replace(a, b); };
const EARLY = (f, soft) => {
  f = "#undef texture2D\n#define texture2D( s, uv ) textureLod( s, uv, 0.0 )\n" + f;
  f = swap(f, "#include <map_fragment>", "diffuseColor *= texture( map, vMapUv );");
  if (!soft) f = swap(f, "#include <alphatest_fragment>", "if ( diffuseColor.a < alphaTest ) { discard; return; }");
  f = swap(f, "#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize( vNormal ), nonPerturbedNormal = normal;");
  f = swap(f, "#include <normal_fragment_maps>", /* glsl */`
		{	// a cut-out keeps the lean it was built with, whichever side you look at
			vec3 lopT = vec3( ( lopShape.xy * 2.0 - 1.0 ) * vec2( 0.9, - 0.9 ), 1.0 );
			if ( dot( normal, vViewPosition ) < 0.0 ) lopT.xy = - lopT.xy;
			normal = normalize( lopFrame * lopT );
		}`);
  const dxy = "vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );";
  f = swap(f, "#include <lights_physical_fragment>", swap(THREE.ShaderChunk.lights_physical_fragment, dxy, "vec3 dxy = vec3( 0.0 );"));
  f = swap(f, "#include <shadowmap_pars_fragment>", QUICK_SHADE);
  return swap(f, "#include <lights_fragment_maps>", SKY_ONLY);
};
const ONE = "shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );";
const QUICK_SHADE = "#undef SHADOWMAP_TYPE_PCF_SOFT\n" + THREE.ShaderChunk.shadowmap_pars_fragment.replace(ONE, /* glsl */`
			vec2 lopAt = shadowCoord.xy * shadowMapSize - 0.5, lopF = fract( lopAt ), lopTx = 1.0 / shadowMapSize, lopUv = ( floor( lopAt ) + 0.5 ) * lopTx;
			shadow = mix(
				mix( texture2DCompare( shadowMap, lopUv, shadowCoord.z ), texture2DCompare( shadowMap, lopUv + vec2( lopTx.x, 0.0 ), shadowCoord.z ), lopF.x ),
				mix( texture2DCompare( shadowMap, lopUv + vec2( 0.0, lopTx.y ), shadowCoord.z ), texture2DCompare( shadowMap, lopUv + lopTx, shadowCoord.z ), lopF.x ), lopF.y );
`);
if (!QUICK_SHADE.includes("lopAt")) throw new Error("three.js shadow code is not the version this was written for");

function treeMaterial(name, color, rough, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: true, side: o.two ? THREE.DoubleSide : THREE.FrontSide, map: o.map || null, normalMap: o.shape || null });
  m.name = name;
  if (o.cut) { m.alphaTest = o.soft ? 0.3 : 0.5; m.alphaToCoverage = !!o.soft; m.shadowSide = THREE.DoubleSide; }
  return hook(m, {
    key: "tree:" + name, defines: name === "bark_birch" ? { LOP_NO_FLOOR: "", LOP_BIRCH: "" } : { LOP_NO_FLOOR: "" }, uniforms: o.powder || o.wood ? { uPowderSkin: { value: o.powder || o.wood } } : null,
    patch(sh) {
      let f = sh.fragmentShader
        .replace("#include <color_fragment>", OCC + (o.cut ? SPRAY : ""))
        .replace("#include <aomap_fragment>", `reflectedLight.indirectDiffuse *= lopAO${o.snow ? " * uShade" : o.cut || o.wood ? " * mix( vec3( 1.0 ), uShade, lopSnow )" : ""};\n\treflectedLight.indirectSpecular *= lopAO;`);
      if (o.shape && !o.cut) f = f.replace("#include <normal_fragment_maps>", LEAN(1.9));
      if (o.powder) f = f.replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\nuniform sampler2D uPowderSkin;").replace("#include <normal_fragment_maps>", POWDER);
      if (o.cut) f = EARLY(f, o.soft);
      if (o.soft) f = f.replace("#include <alphatest_fragment>", SOFT);
      if (o.wood) {
        f = f.replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\nuniform sampler2D uPowderSkin; varying float vLopUp; varying vec3 vLopLie;").replace("#include <clearcoat_normal_fragment_begin>", STUCK + "#include <clearcoat_normal_fragment_begin>");
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 lopSlope; varying float vLopUp; varying vec3 vLopLie;").replace("#include <project_vertex>", "#include <project_vertex>" + FOOT_V);
      }
      sh.fragmentShader = f;
    }
  });
}

export function treeMaterials(T, lite) {
  return {
    snow: treeMaterial("snow", new THREE.Color().setRGB(0.9, 0.925, 0.955), 0.62, { snow: true, powder: lite ? null : T.powder }),
    needles: treeMaterial("needles", new THREE.Color("#1a3226"), 0.82, { two: true }),
    bark_dark: treeMaterial("bark_dark", new THREE.Color("#7a6d62"), 0.9, { two: true, wood: T.powder }),
    bark_birch: treeMaterial("bark_birch", new THREE.Color(1, 1, 1), 0.78, { map: T.bark, shape: T.barkShape, wood: T.powder }),
    spray: treeMaterial("spray", new THREE.Color(1, 1, 1), 0.8, { two: true, cut: true, soft: !lite, map: T.spray, shape: T.sprayShape })
  };
}
