// What the rider's clothes and kit are made of. The models carry the big folds; this adds the small sharp creases of shell nylon,
// the way dyed cloth never quite reaches black or full colour, and the powder that sticks to anything facing up.
import * as THREE from "three";
import { hook } from "./atmos.js";

const SOFT = new Set(["jacket", "pants"]), SNOW = new Set(["snow", "skin"]);

const PARS = /* glsl */`
varying vec3 vObj; varying vec3 vObjN;
#ifdef LOP_WEAR
uniform sampler2D uCloth; uniform float uFeet; uniform vec4 uLie; uniform vec2 uWay; uniform float uDeep; uniform mat3 normalMatrix;
float lopAO; float lopWeave; vec3 lopCrease;
// the crumple map read from whichever sides the cloth is turned to. xyz: which way it tips the surface, w: height
vec4 lopCrumple( float per ) {
	vec3 n = normalize( vObjN ), w = pow( abs( n ), vec3( 4.0 ) ), p = vObj / per; w /= w.x + w.y + w.z;
	vec3 a = texture2D( uCloth, p.yz ).xyz, b = texture2D( uCloth, p.xz + 0.37 ).xyz, c = texture2D( uCloth, p.xy + 0.71 ).xyz;
	vec3 s = vec3( 0.0, a.xy - 0.5 ) * w.x + vec3( b.x - 0.5, 0.0, b.y - 0.5 ) * w.y + vec3( c.xy - 0.5, 0.0 ) * w.z;
	return vec4( s - n * dot( s, n ), a.z * w.x + b.z * w.y + c.z * w.z );
}
#endif
`;
const COLOUR = /* glsl */`
	lopAO = vColor.r;
	vec4 lopC = lopCrumple( LOP_WEAR ); lopWeave = lopC.w; lopCrease = lopC.xyz;
	#ifdef LOP_SOFT
		diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.25, 0.6, 0.15 ) ) ), diffuseColor.rgb, 0.8 ) * 0.84 + 0.042;
		diffuseColor.rgb *= 0.97 + 0.06 * lopWeave;
		lopAO *= 0.93 + 0.07 * smoothstep( 0.1, 0.55, lopWeave );
	#else
		diffuseColor.rgb = diffuseColor.rgb * 0.94 + 0.026;
	#endif
	diffuseColor.rgb *= mix( 1.0, lopAO, 0.6 );
`;
const SHAPE = /* glsl */`
	if ( uDeep > 0.02 ) {
		// loose snow closes over the legs and skis in a torn line, never a clean cut
		vec3 at = lopWorld(); float up = at.y - uFeet - dot( uLie.zw, at.xz - uLie.xy );
		float torn = texture2D( uCloth, vObj.xy * 2.3 + at.xz * 0.6 ).z * 0.6 + texture2D( uCloth, vObj.zy * 7.0 + at.zx * 0.9 ).z * 0.4;
		float tips = 0.2 * smoothstep( 0.45, 0.75, dot( uWay, at.xz - uLie.xy ) );	// the ski tips run under the snow, not as two chips lying on it
		if ( up < ( ( torn - 0.22 ) * LOP_TORN + tips ) * uDeep ) discard;
	}
	#ifdef LOP_SOFT
		normal = normalize( normalMatrix * normalize( normalize( vObjN ) + lopCrease * 0.7 ) ) * faceDirection;
		roughnessFactor = clamp( roughnessFactor + ( 0.5 - lopWeave ) * 0.22 - 0.06, 0.4, 1.0 );
	#endif
	{
		// powder: a crust from the knees down, a dusting on whatever faces the sky, caught first in the creases
		float up = ( normal * mat3( viewMatrix ) ).y, low = 1.0 - smoothstep( 0.05, 0.72, lopWorld().y - uFeet );
		float speck = texture2D( uCloth, ( vObj.xy + vObj.zx * 0.7 ) * 9.0 ).z * 0.5 + texture2D( uCloth, ( vObj.yz - vObj.xz * 0.6 ) * 3.1 ).z * 0.5;
		float d = up * 0.5 + ( 0.5 - lopWeave ) * 0.35 + ( speck - 0.5 ) * 1.3 + low * 0.62 - 0.66;
		float dust = smoothstep( 0.0, 0.3, d ) * LOP_DUST;
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.89, 0.93 ), dust );
		roughnessFactor = mix( roughnessFactor, 0.85, dust ); metalnessFactor *= 1.0 - dust;
	}
`;

// Fabric can be shared between riders. Pose and snow contact uniforms cannot.
const fabric = new Map();
function texture(lite) {
  if (!fabric.has(lite)) {
    const url = new URL("../assets/scans/cloth.webp", import.meta.url);
    fabric.set(lite, new THREE.TextureLoader().loadAsync(url.href).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = lite ? 2 : 8;
      return t;
    }));
  }
  return fabric.get(lite);
}

export function cloth(lite) {
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); flat.needsUpdate = true;
  const U = { uCloth: { value: flat }, uFeet: { value: 0 }, uLie: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector2(0, 1) }, uDeep: { value: 0 } };
  const ready = texture(lite).then(t => {
    U.uCloth.value = t;
    flat.dispose();
  }, () => console.warn("the cloth did not load, so the rider wears it plain"));
  function dress(m) {
    const soft = SOFT.has(m.name), glass = m.name === "glass_dark";
    const defines = { LOP_NO_FLOOR: "", LOP_TORN: soft ? "0.24" : "0.09", LOP_WEAR: soft ? "0.36" : "0.2", LOP_DUST: SNOW.has(m.name) || glass ? "0.0" : soft ? "0.82" : "0.6" };
    if (soft) defines.LOP_SOFT = "";
    hook(m, {
      key: "worn|" + soft + "|" + defines.LOP_DUST, defines, uniforms: U,
      patch(sh) {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj; varying vec3 vObjN;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n\tvObj = position; vObjN = normal;");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + PARS)
          .replace("#include <color_fragment>", COLOUR)
          .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + SHAPE)
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;")
          .replace("#include <aomap_fragment>", "{ float lopTo = 0.5 + 0.5 * dot( normal, normalize( ( viewMatrix * vec4( uSunDir.x, -0.15, uSunDir.z, 0.0 ) ).xyz ) ); reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunCol * ( 0.075 * lopTo * lopTo * lopTo ); }\n\treflectedLight.indirectDiffuse *= lopAO;\n\treflectedLight.indirectSpecular *= lopAO;");
      }
    });
  }
  return { U, dress, ready };
}
