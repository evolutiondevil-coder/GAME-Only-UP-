// The look every realistic map shares, put into the shaders themselves: no
// extra pass over the picture, so it costs a phone next to nothing.
//   colours: the film curve, then a grade (richer colours, deeper contrast,
//     cool shadows and warm lights), its strength by the map;
//   the haze: brighter and warmer towards the sun, and, on the maps down in
//     the land, a thicker mist that lies low over the ground and the water;
//   textures: read a touch sharper than three's default.
// Called once, before the first material of a map is built.
import * as THREE from 'three';

// sat: colour, con: contrast, lift: brightness, cool / warm: the tint of the shadows and the lights,
// sun: how strongly the haze takes the sun's light, mist: { d: thickness, y: the height it lies at, k: how fast it thins above }
// key / fill: the strength of the sun and of the light from the sky, grey: how much colour the sky's light loses,
// ground: the light that comes back up from the land
const LOOKS = {
  tower: { sat: 1.1, con: 0.16, cool: [0.99, 0.995, 1.012], warm: [1.025, 1.0, 0.965], sun: 0.6, lift: 1.12, key: 1.6, fill: 0.86, grey: 0.68, ground: '#a89c8a' },
  city: { sat: 1.1, con: 0.13, cool: [0.99, 0.995, 1.012], warm: [1.03, 1.0, 0.96], sun: 0.6, lift: 1.12, key: 1.55, fill: 1.0, grey: 0.68, ground: '#a39a8e' },
  river: { sat: 1.12, con: 0.14, cool: [0.98, 1.0, 1.02], warm: [1.03, 1.005, 0.965], sun: 0.65, mist: { d: 0.0035, y: 1.5, k: 0.35 }, lift: 1.14, key: 1.5, fill: 0.95, grey: 0.45, ground: '#7f8a5c' },
  jungle: { sat: 1.12, con: 0.14, cool: [0.98, 1.0, 1.02], warm: [1.035, 1.01, 0.95], sun: 0.7, mist: { d: 0.006, y: 1.2, k: 0.3 }, lift: 1.14, key: 1.5, fill: 1.0, grey: 0.45, ground: '#76854e' },
  volcano: { sat: 1.12, con: 0.16, cool: [0.985, 0.99, 1.03], warm: [1.035, 1.0, 0.96], sun: 0.6, lift: 1.14, key: 1.45, fill: 1.0, grey: 0.45, ground: '#8a7a62' },
  sky: { sat: 1.12, con: 0.12, cool: [0.98, 0.995, 1.03], warm: [1.02, 1.0, 0.98], sun: 0.5, lift: 1.16, key: 1.35, fill: 1.1, grey: 0.4, ground: '#c8d0da' },
  town: { sat: 1.08, con: 0.1, cool: [0.96, 0.995, 1.06], warm: [1.05, 1.0, 0.94], sun: 0, lift: 1.15, key: 1.2, fill: 1.15, grey: 0.2, ground: '#2a2c30' },
  peak: { sat: 1.14, con: 0.14, cool: [0.98, 1.0, 1.02], warm: [1.03, 1.005, 0.965], sun: 0.6, lift: 1.14, key: 1.5, fill: 0.98, grey: 0.45, ground: '#8f9a78' },
  market: { sat: 1.13, con: 0.15, cool: [0.985, 0.995, 1.02], warm: [1.025, 1.003, 0.97], sun: 0, lift: 1.1, key: 1.2, fill: 1.0, grey: 0.35, ground: '#a8a49a' },
  station: { sat: 1.08, con: 0.12, cool: [0.97, 0.99, 1.05], warm: [1.03, 1.0, 0.97], sun: 0, lift: 1.08, key: 1.1, fill: 1.0, grey: 0.15, ground: '#3a4458' },
  fair: { sat: 1.14, con: 0.13, cool: [0.97, 0.99, 1.05], warm: [1.04, 1.0, 0.96], sun: 0, lift: 1.08, key: 1.1, fill: 1.0, grey: 0.15, ground: '#4a3a52' },
  book: { sat: 1.12, con: 0.12, cool: [0.985, 0.995, 1.02], warm: [1.025, 1.003, 0.97], sun: 0, lift: 1.1, key: 1.25, fill: 1.0, grey: 0.2, ground: '#e8dcc8' },
  house: { sat: 1.1, con: 0.16, cool: [0.985, 0.995, 1.02], warm: [1.025, 1.0, 0.975], sun: 0, lift: 1.04, key: 1.1, fill: 1.0, grey: 0, ground: '#a08a70' },
  gym: { sat: 1.1, con: 0.16, cool: [0.98, 0.995, 1.03], warm: [1.025, 1.0, 0.975], sun: 0, lift: 1.06, key: 1.1, fill: 1.0, grey: 0, ground: '#5a5a60' },
};
/** the look of the map being played (set by installLook) */
export const LOOK = { ...LOOKS.tower };
const f = (x) => { const s = String(+(+x).toFixed(5)); return /[.e]/.test(s) ? s : s + '.0'; };
const v3 = (a) => `vec3(${a.map(f).join(', ')})`;

export function installLook(map) {
  const L = Object.assign(LOOK, LOOKS[map] || LOOKS.tower), C = THREE.ShaderChunk;
  L.groundC = new THREE.Color(L.ground);

  // ---- colours: after three's own film curve
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment
    .replace('vec3 ACESFilmicToneMapping( vec3 color ) {', 'vec3 filmCurve( vec3 color ) {') + /* glsl */`
vec3 ACESFilmicToneMapping( vec3 color ) {
  color = filmCurve( color * ${f(L.lift)} );
  vec3 g = sqrt( color );
  g = mix( g, g * g * ( 3.0 - 2.0 * g ), ${f(L.con)} );
  float l = dot( g, vec3( 0.299, 0.587, 0.114 ) );
  g = mix( vec3( l ), g, ${f(L.sat)} ) * mix( ${v3(L.cool)}, ${v3(L.warm)}, l );
  g = clamp( g, 0.0, 1.0 );
  return g * g;
}
`;

  // ---- the haze
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying float vFogY;\n#endif\n';
  C.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogY = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;\n#endif\n';
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogY;');
  const M = L.mist;
  C.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	vec3 fogTint = fogColor;
${M ? `	{ // the mist that lies low: as thick as it is halfway between the eye and the point
		float my = max( 0.0, 0.5 * ( vFogY + cameraPosition.y ) - ${f(M.y)} );
		float mist = 1.0 - exp( - vFogDepth * ${f(M.d)} * exp( - my * ${f(M.k)} ) );
		fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - mist * 0.85 );
	}
` : ''}${L.sun ? `	#if ( defined( STANDARD ) || defined( LAMBERT ) ) && NUM_DIR_LIGHTS > 0
	{
		vec3 sc = directionalLights[ 0 ].color;
		float sm = max( sc.r, max( sc.g, sc.b ) );
		float fs = clamp( - dot( normalize( vViewPosition ), directionalLights[ 0 ].direction ), 0.0, 1.0 );
		fogTint = mix( fogTint, sqrt( sc / max( sm, 0.001 ) ), pow( fs, 5.0 ) * ${f(L.sun)} * min( 1.0, sm * 0.5 ) );
	}
	#endif
` : ''}	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint, fogFactor );
#endif
`;

  // ---- textures a touch sharper
  C.map_fragment = C.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, - 0.4 )');
  C.normal_fragment_maps = C.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'texture2D( normalMap, vNormalMapUv, - 0.4 )');
  return L;
}
