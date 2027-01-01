// Snow and rock: one surface for the whole mountain, near and far.
// The mesh carries the big shapes. This adds what the mesh is too coarse for: wind ridges, soft lumps, grain,
// the glitter of single crystals, rock breaking through where it is too steep to hold snow, and the two ski tracks.
import * as THREE from "three";
import { hook } from "./atmos.js";

const TRACK_N = 2048, TRACK_Z0 = 40, TRACK_Z1 = 1420;

const PARS = /* glsl */`
uniform sampler2D uTrack; uniform vec2 uTrackZ; uniform float uReveal; uniform float uPartnerZ; uniform float uTrackAmt; uniform float uBoard;
uniform sampler2D uPowder; uniform sampler2D uTrodden; uniform sampler2D uRipple; uniform sampler2D uRock; uniform sampler2D uRockShape; uniform float uScan; uniform vec4 uRider; uniform float uPress;
vec3 lopFacetA; vec3 lopFacetB; float lopDotA; float lopDotB; float lopFacetMix; float lopGlintAmt; float lopAO; float lopSnow;
float lopH1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 lopH3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
// smooth noise that also reports its slope: x is the value, yz the slope
vec3 lopNoise( vec2 x ) {
	vec2 i = floor( x ), f = fract( x );
	vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ), du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 );
	float a = lopH1( i ), b = lopH1( i + vec2( 1.0, 0.0 ) ), c = lopH1( i + vec2( 0.0, 1.0 ) ), d = lopH1( i + vec2( 1.0, 1.0 ) ), k = a - b - c + d;
	return vec3( a + ( b - a ) * u.x + ( c - a ) * u.y + k * u.x * u.y, du * vec2( b - a + k * u.y, c - a + k * u.x ) );
}
// the same in three dimensions, for rock: x is the value, yzw the slope
#ifdef LOP_ROCK
float lopH13( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
vec4 lopNoise3( vec3 x ) {
	vec3 i = floor( x ), f = fract( x );
	vec3 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ), du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 );
	float a = lopH13( i ), b = lopH13( i + vec3( 1.0, 0.0, 0.0 ) ), c = lopH13( i + vec3( 0.0, 1.0, 0.0 ) ), d = lopH13( i + vec3( 1.0, 1.0, 0.0 ) );
	float e = lopH13( i + vec3( 0.0, 0.0, 1.0 ) ), f1 = lopH13( i + vec3( 1.0, 0.0, 1.0 ) ), g = lopH13( i + vec3( 0.0, 1.0, 1.0 ) ), h = lopH13( i + vec3( 1.0 ) );
	float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = - a + b + c - d + e - f1 - g + h;
	return vec4( a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
		du * vec3( k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y ) );
}
#endif
// A scanned surface laid flat on the hill at its true size. at: metres, dx and dy: how far one pixel steps, per: metres to a tile, turn: cos and sin.
// xy is the slope in world directions, z the height from 0 to 1.
vec3 lopScan( sampler2D map, vec2 at, vec2 dx, vec2 dy, float per, vec2 turn ) {
	mat2 m = mat2( turn.x, - turn.y, turn.y, turn.x );
	vec3 t = textureGrad( map, m * at / per, m * dx / per, m * dy / per ).xyz;
	vec2 n = t.xy * 2.0 - 1.0;
	return vec3( - ( n * m ) / sqrt( max( 1.0 - dot( n, n ), 0.12 ) ), t.z );
}
// a crystal flashes when it happens to mirror the light straight at you
float lopGlint( vec3 l, vec3 v ) {
	vec3 h = normalize( l + v );
	float spark = mix( smoothstep( 0.9948, 0.9994, dot( lopFacetA, h ) ) * lopDotA, smoothstep( 0.9948, 0.9994, dot( lopFacetB, h ) ) * lopDotB, lopFacetMix );
	float view = 0.72 + 0.28 * max( dot( v, l ), 0.0 );
	return spark * lopGlintAmt * view;
}
`;

const SURFACE = /* glsl */`
{
	vec3 wp = lopWorld();
	mat3 toView = mat3( viewMatrix );
	vec3 Ng = normalize( normal * toView );
	vec3 toEye = cameraPosition - wp; float dist = length( toEye ); toEye /= dist;
	float fp = uPix * dist / max( dot( toEye, Ng ), 0.1 );   // metres of ground under one pixel
	float near = step( 0.25, vColor.b );                       // 1 on the mountain you ski, 0 on the far ranges
	float groom = near * clamp( ( 1.0 - vColor.b ) * 2.0, 0.0, 1.0 );   // 1 where the piste machine has been, 0.5 where boots and ploughs have packed it
	float ironed = min( 1.0, groom * 2.0 ), comb = clamp( groom * 2.0 - 1.0, 0.0, 1.0 );
	vec2 g = vec2( 0.0 );                                      // extra slope from things smaller than the mesh
	float rough = 0.0, pit = 1.0;                              // pit: how much sky the small hollows can see
	vec2 dx = dFdx( wp.xz ), dy = dFdy( wp.xz );
	vec3 nA = lopNoise( wp.xz * mix( 0.0031, 0.021, near ) ), nB = lopNoise( wp.xz * mix( 0.011, 0.31, near ) + 17.3 );
	float rock = 0.0, proud = 0.5, ice = 0.0;                  // ice: where the wind has scoured the run down to something hard and shiny
#ifndef LOP_ROCK
	ice = near * smoothstep( 0.3, 0.7, vColor.r + ( nB.x - 0.5 ) * 0.35 );
#endif
	vec3 rockCol = vec3( 0.1 ), Nr = Ng, drape = vec3( 0.0 );
#ifdef LOP_ROCK
	vec3 dx3 = dFdx( wp ), dy3 = dFdy( wp );
	float pitch = 1.0 - Ng.y, hold = 1.0, holdAt = mix( 0.15, 0.67, vColor.r );
	// the crags fade in with the slope: a hillside you could ski holds its snow
	float steep = mix( 1.0, smoothstep( 0.1, 0.23, pitch ), near );
	if ( pitch > 0.07 && steep > 0.0 && vColor.r > 0.0 ) {
		const vec3 BEDS = vec3( 1.0, 1.5, 1.0 );
		vec3 dh = vec3( 0.0 ); float h = 0.0, amp = 1.0, a = 8.0, f = 0.024;
		for ( int k = 0; k < 5; k ++ ) {
			float keep = 1.0 - smoothstep( 0.22, 0.5, fp * f );
			if ( keep <= 0.0 ) break;
			vec4 n = lopNoise3( wp * BEDS * f + float( k ) * 19.1 );
			vec3 d = n.yzw * BEDS * ( a * f * keep );
			h += ( n.x - 0.5 ) * amp * keep; dh += d; if ( k < 2 ) drape += d;
			amp *= 0.5; a *= 0.52; f *= 2.13;
		}
		Nr = normalize( Ng - ( dh - Ng * dot( dh, Ng ) ) );
		drape = ( drape - Ng * dot( drape, Ng ) ) * steep; holdAt *= steep;
		proud = clamp( 0.5 + h * 1.1, 0.0, 1.0 );
		hold = Nr.y - ( proud - 0.5 ) * 0.1;
		// warm grey volcanic stone, paler where it stands proud, with a little frost wherever it nearly holds snow
		float bed = lopNoise( vec2( wp.y * 0.55 + h * 4.0, dot( wp.xz, vec2( 0.03, 0.021 ) ) ) ).x;
		rockCol = mix( vec3( 0.062, 0.06, 0.064 ), vec3( 0.2, 0.185, 0.172 ), proud * ( 0.55 + 0.45 * bed ) );
		// the stone's own face, from a scan: read from whichever sides the rock is turned to
		float ws = uScan * near * ( 1.0 - smoothstep( 0.03, 0.14, fp ) );
		if ( ws > 0.0 ) {
			vec3 bw = pow( abs( Nr ), vec3( 5.0 ) ); bw /= bw.x + bw.y + bw.z;
			vec3 c = vec3( 0.0 ), s = vec3( 0.0 ); float hh = 0.0;
			const float PER = 3.4;
			if ( bw.x > 0.08 ) { vec2 a = dx3.zy / PER, b = dy3.zy / PER; vec3 t = textureGrad( uRockShape, wp.zy / PER, a, b ).xyz; c += textureGrad( uRock, wp.zy / PER, a, b ).rgb * bw.x; s += vec3( 0.0, t.y - 0.5, t.x - 0.5 ) * bw.x; hh += t.z * bw.x; }
			if ( bw.y > 0.08 ) { vec2 a = dx3.xz / PER, b = dy3.xz / PER; vec3 t = textureGrad( uRockShape, wp.xz / PER, a, b ).xyz; c += textureGrad( uRock, wp.xz / PER, a, b ).rgb * bw.y; s += vec3( t.x - 0.5, 0.0, t.y - 0.5 ) * bw.y; hh += t.z * bw.y; }
			if ( bw.z > 0.08 ) { vec2 a = dx3.xy / PER, b = dy3.xy / PER; vec3 t = textureGrad( uRockShape, wp.xy / PER, a, b ).xyz; c += textureGrad( uRock, wp.xy / PER, a, b ).rgb * bw.z; s += vec3( t.x - 0.5, t.y - 0.5, 0.0 ) * bw.z; hh += t.z * bw.z; }
			// andesite is grey: keep the scan's pattern and only a breath of its brown
			float lum = dot( c, vec3( 0.3, 0.59, 0.11 ) );
			c = mix( vec3( lum ), c, 0.3 );
			rockCol = mix( rockCol, rockCol * 0.35 + c * 0.62, ws );
			s -= Nr * dot( s, Nr );
			Nr = normalize( Nr + s * ( 2.4 * ws ) );
			hold += ( ( 0.5 - hh ) * 0.16 + s.y * 0.5 ) * ws;      // snow settles into the cracks and on the small ledges
		}
		rockCol = mix( rockCol, vec3( 0.62, 0.65, 0.7 ), 0.3 * smoothstep( holdAt - 0.16, holdAt, hold ) );
	}
	float edge = max( fwidth( hold ) * 0.8, 0.006 );
	rock = 1.0 - smoothstep( holdAt - edge, holdAt + edge, hold );
	// forest on the far hills, below the height where trees give up
	if ( near < 0.5 ) {
		float wood = smoothstep( 0.42, 0.6, nA.x * 0.6 + nB.x * 0.4 + 0.12 ) * ( 1.0 - smoothstep( 150.0, 330.0, wp.y + ( nA.x - 0.5 ) * 160.0 ) ) * ( 1.0 - smoothstep( 0.1, 0.3, 1.0 - Ng.y ) );
		float speck = lopNoise( wp.xz * 0.045 ).x;
		rock = max( rock, wood * ( 0.5 + 0.45 * speck ) );
		rockCol = mix( rockCol, vec3( 0.03, 0.045, 0.05 ), wood );
	}
#endif

	// --- snow detail, each scale fading out before it can shimmer ---
	if ( near > 0.5 ) {
		float w0 = 1.0 - smoothstep( 2.0, 6.0, fp ), w1 = 1.0 - smoothstep( 0.5, 1.7, fp ), w2 = 1.0 - smoothstep( 0.07, 0.22, fp ), w3 = 1.0 - smoothstep( 0.008, 0.026, fp );
		if ( w0 > 0.0 ) {   // drifts the wind has laid across the slope, ten or twenty metres apart
			vec2 a = vec2( 0.085, 0.02 ), b = vec2( -0.012, 0.047 );
			vec3 n = lopNoise( vec2( dot( wp.xz, a ), dot( wp.xz, b ) ) + 3.1 );
			g += ( a * n.y + b * n.z ) * ( 0.75 * w0 );
		}
		if ( w1 > 0.0 ) {   // wind ridges, a couple of metres across and several long
			vec2 a = vec2( 0.4, 0.13 ), b = vec2( -0.05, 0.15 );
			vec3 n = lopNoise( vec2( dot( wp.xz, a ), dot( wp.xz, b ) ) );
			g += ( a * n.y + b * n.z ) * ( 0.26 * w1 );
		}
		float wm = 1.0 - smoothstep( 0.2, 0.7, fp );
		if ( wm > 0.0 ) {   // soft dimples where the snow has slumped or a branch has let its load go: some places many, some none
			vec3 n = lopNoise( wp.xz * vec2( 0.83, 0.71 ) + 13.0 ); float lots = smoothstep( 0.42, 0.75, lopNoise( wp.xz * 0.067 + 88.0 ).x );
			g += n.yz * vec2( 0.83, 0.71 ) * ( ( 0.035 + 0.13 * lots ) * smoothstep( 0.35, 0.7, n.x ) * wm );
		}
		if ( w2 > 0.0 ) { vec3 n = lopNoise( wp.xz * 2.9 + 5.0 ); g += n.yz * ( 0.03 * w2 ); rough += ( n.x - 0.5 ) * 0.16 * w2; }
		// the skin of the snow itself, from a scan of real powder: two lays of it, turned and sized apart and swapped in patches, so no tile shows
		float wn = uScan * ( 1.0 - smoothstep( 0.03, 0.12, fp ) );
		if ( wn > 0.0 ) {
			float patchy = smoothstep( 0.35, 0.65, lopNoise( wp.xz * 0.37 + 9.2 ).x );
			vec3 p = mix( lopScan( uPowder, wp.xz, dx, dy, 2.3, vec2( 0.829, 0.559 ) ), lopScan( uPowder, wp.xz + 0.7, dx, dy, 3.7, vec2( -0.391, 0.921 ) ), patchy );
			g += p.xy * ( 0.5 * wn ); pit *= mix( 1.0, 0.9 + 0.16 * p.z, wn );
			// wind ripples, only where the wind has had a clear run at the slope
			float wr = wn * ( 1.0 - ironed ) * smoothstep( 0.55, 0.82, nB.x * 0.45 + lopNoise( wp.xz * 0.083 + 40.0 ).x * 0.55 ) * ( 0.35 + 0.9 * lopNoise( wp.xz * vec2( 0.43, 0.61 ) + 71.0 ).x );
			if ( wr > 0.0 ) { vec2 bend = ( vec2( lopNoise( wp.xz * 0.13 ).x, lopNoise( wp.xz * 0.17 + 60.0 ).x ) - 0.5 ) * 4.2; vec3 r = mix( lopScan( uRipple, wp.xz + bend, dx, dy, 5.2, vec2( 0.94, 0.342 ) ), lopScan( uRipple, wp.xz + bend * 1.3 + 2.9, dx, dy, 8.3, vec2( 0.81, 0.586 ) ), smoothstep( 0.35, 0.65, lopNoise( wp.xz * 0.11 + 23.0 ).x ) ); g += r.xy * ( 0.2 * wr ); pit *= mix( 1.0, 0.93 + 0.1 * r.z, wr ); }
		}
		if ( groom > 0.0 ) {
			// groomed snow: the wind's work ironed flat, then combed into corduroy straight down the hill
			g *= 1.0 - 0.82 * ironed; rough *= 1.0 - 0.6 * ironed;
			float wc = 1.0 - smoothstep( 0.014, 0.055, fp );
			if ( wc > 0.0 ) {
				float pass = floor( wp.x / 4.6 );
				float worn = lopNoise( vec2( wp.x * 0.9, wp.z * 0.21 ) + 31.0 ).x * 0.6 + lopNoise( wp.xz * vec2( 3.1, 1.3 ) + 8.0 ).x * 0.4;
				float wander = 2.6 * lopNoise( vec2( wp.z * 0.11, pass * 5.3 ) ).x + 0.9 * lopNoise( vec2( wp.z * 0.9, wp.x * 1.7 ) ).x;
				g.x += cos( wp.x * 64.0 + wander + pass * 2.1 ) * ( 0.25 * wc * comb * smoothstep( 0.18, 0.62, worn ) );
				if ( uScan > 0.0 ) { vec3 b = lopScan( uTrodden, wp.xz, dx, dy, 1.7, vec2( 0.31, 0.951 ) ); g += b.xy * ( 0.16 * wc * comb * smoothstep( 0.6, 0.3, worn ) ); }
			}
			// each pass of the machine leans its comb a little differently, which is why a piste shows stripes in low sun
			float wl = 1.0 - smoothstep( 1.0, 3.2, fp );
			if ( wl > 0.0 ) {
				float lane = wp.x / 4.6, lf = fract( lane );
				float tone = lopH1( vec2( floor( lane ), 7.0 ) ) - 0.5;
				g.x += ( tone * 0.09 + ( smoothstep( 0.05, 0.0, lf ) - smoothstep( 0.95, 1.0, lf ) ) * 0.12 ) * wl * comb;
				rough += tone * 0.07 * wl * comb;
			}
			g *= 1.0 - 0.5 * ice;                                 // the comb is worn down where it is scoured
		}
	}

	// stone has no drifts on it: it has corners
	// and snow lying on a crag takes the shape of what is under it
	g = g * ( 1.0 - rock ) + drape.xz * 0.45;

	// --- two ski tracks: never touching, never crossing ---
	float cut = 0.0, churn = 0.0;
	if ( near > 0.5 && uTrackAmt > 0.0 && wp.z > uTrackZ.x && wp.z < max( uReveal, uPartnerZ ) ) {
		float f = clamp( ( wp.z - uTrackZ.x ) * uTrackZ.y, 0.0, 1.0 ) * float( ${TRACK_N - 1} );
		int i = int( f );
		vec4 t = mix( texelFetch( uTrack, ivec2( i, 0 ), 0 ), texelFetch( uTrack, ivec2( min( i + 1, ${TRACK_N - 1} ), 0 ), 0 ), f - float( i ) );
		// Both paths use the same texture and the same snow normal. When the
		// paths cross, shade the closest occupied groove, even after a pass.
		float endZ = uReveal, board = uBoard;
		if ( wp.z < uPartnerZ ) {
			vec4 p = mix( texelFetch( uTrack, ivec2( i, 1 ), 0 ), texelFetch( uTrack, ivec2( min( i + 1, ${TRACK_N - 1} ), 1 ), 0 ), f - float( i ) );
			if ( p.a > 0.0 && ( wp.z >= uReveal || t.a == 0.0 || abs( wp.x - p.x ) < abs( wp.x - t.x ) ) ) {
				t = p; endZ = uPartnerZ; board = 0.0;
			}
		}
		float inv = inversesqrt( 1.0 + t.y * t.y ), d = ( wp.x - t.x ) * inv;
		d += ( ( lopNoise( vec2( wp.z * 0.31, 3.0 ) ).x - 0.5 ) * 0.2 + ( lopNoise( vec2( wp.z * 1.7, 9.0 ) ).x - 0.5 ) * 0.05 ) * ( 1.0 - 0.7 * groom );
		if ( abs( d ) < 4.0 ) {
			float turn = abs( t.z ), start = t.a * ( 1.0 - 0.78 * groom ) * ( 1.0 - smoothstep( endZ - 1.5, endZ, wp.z ) );
			// two skis leave two grooves, a board leaves one wider band
			float gap = ( 0.34 + 0.3 * turn ) * ( 1.0 - board ), hw = 0.5 * mix( 0.12 + 0.3 * pow( turn, 1.2 ), 0.27 + 0.22 * turn, board );
			float uneven = lopNoise( vec2( wp.z * 0.9, step( 0.0, d ) * 4.0 + 21.0 ) ).x * 0.6 + lopNoise( vec2( wp.z * 3.7, step( 0.0, d ) * 4.0 + 33.0 ) ).x * 0.4;
			hw *= mix( 0.75, 1.55, uneven ); gap *= 0.85 + 0.35 * lopNoise( vec2( wp.z * 0.23, 51.0 ) ).x;
			float e = abs( abs( d ) - gap * 0.5 ), q = e / hw, soft = max( fp * 0.7, 0.012 );
			cut = ( 1.0 - smoothstep( hw - soft, hw + soft, e ) ) * min( 1.0, hw / soft ) * start * uTrackAmt;
			// the groove and the little wall of snow pushed up beside it
			float depth = ( 0.03 + 0.1 * turn ) * mix( 1.35, 0.6, uneven ) * start * uTrackAmt * ( 1.0 - smoothstep( hw * 0.5, hw * 2.5, fp ) );
			float dq = q < 1.0 ? 6.0 * q * ( 1.0 - q ) : ( q < 2.0 ? 0.9 * cos( 3.14159 * ( q - 1.0 ) ) * ( 2.0 - q ) : 0.0 );
			float along = dq * depth / hw * sign( abs( d ) - gap * 0.5 ) * sign( d );
			g += vec2( 1.0, - t.y ) * ( inv * along );
			float deepSnow = ( 1.0 - ironed ) * start * uTrackAmt, tw = 0.42 + 0.25 * turn + 0.22 * uneven, td = d / tw;
			if ( deepSnow > 0.0 ) {
				float dent = exp( - td * td );
				g += vec2( 1.0, - t.y ) * ( inv * 2.0 * td / tw * dent * ( 0.075 + 0.08 * turn ) * deepSnow * ( 1.0 - smoothstep( 0.2, 0.6, fp ) ) );
				vec3 c = lopNoise( wp.xz * 4.3 + 6.0 ), c2 = lopNoise( wp.xz * 9.1 + 2.0 );   // crumbled lumps fallen in from its sides
				g += ( c.yz * 0.10 + c2.yz * 0.05 ) * ( smoothstep( 0.12, 0.6, dent ) * deepSnow * ( 1.0 - smoothstep( 0.05, 0.2, fp ) ) );
				pit *= 1.0 - 0.12 * dent * deepSnow;
			}
			// snow thrown to the outside of each turn
			float outside = d * sign( t.z );
			churn = smoothstep( 0.0, 0.5, outside ) * ( 1.0 - smoothstep( 0.8, 0.8 + 2.4 * turn, outside ) ) * turn * start * uTrackAmt;
			// a groove is broken snow, not a ruled line: its floor and lips crumble
			if ( uScan > 0.0 ) { float wk = clamp( cut + 0.8 * smoothstep( 2.4, 1.0, q ) * start * uTrackAmt, 0.0, 1.0 ) * ( 1.0 - smoothstep( 0.02, 0.08, fp ) ); if ( wk > 0.0 ) { vec3 b = lopScan( uTrodden, wp.xz, dx, dy, 0.9, vec2( 0.6, 0.8 ) ); g += b.xy * ( 0.4 * wk ); pit *= mix( 1.0, 0.72 + 0.4 * b.z, wk ); } }
			vec3 n = lopNoise( wp.xz * 7.0 ); g += n.yz * ( 0.1 * churn * ( 1.0 - smoothstep( 0.05, 0.3, fp ) ) );
		}
	}

	// boots and ploughed snow, from a scan of a trodden path
	float wb = uScan * ( ironed - comb ) * ( 1.0 - smoothstep( 0.03, 0.1, fp ) );
	if ( wb > 0.0 ) {
		vec3 b = mix( lopScan( uTrodden, wp.xz, dx, dy, 2.1, vec2( 0.96, 0.28 ) ), lopScan( uTrodden, wp.xz + 3.3, dx, dy, 2.6, vec2( -0.2, 0.98 ) ), smoothstep( 0.4, 0.6, lopNoise( wp.xz * 0.3 + 2.0 ).x ) );
		g += b.xy * ( 0.42 * wb ); pit *= mix( 1.0, 0.76 + 0.34 * b.z, wb );
	}

	// --- other people's tracks where the snow is packed: in pairs, on three bearings, each wandering a little and none of them endless ---
	float trodden = ironed - comb, rut = 0.0;
	if ( trodden > 0.0 ) {
		float wt = ( 1.0 - smoothstep( 0.035, 0.16, fp ) ) * trodden;
		if ( wt > 0.0 ) {
			for ( int k = 0; k < 2; k ++ ) {
				float ang = 0.3 + float( k ) * 1.21;
				vec2 dir = vec2( cos( ang ), sin( ang ) ), across = vec2( - dir.y, dir.x );
				float u = dot( wp.xz, dir ), v = dot( wp.xz, across ) + 4.0 * lopNoise( vec2( u * 0.045, float( k ) * 7.3 ) ).x + 0.7 * lopNoise( vec2( u * 0.33, float( k ) * 5.1 + 2.0 ) ).x;
				float lane = floor( v / 1.9 ), l = v - lane * 1.9;
				float h = lopH1( vec2( lane, float( k ) * 3.1 + 1.0 ) );
				float there = step( 0.5, h ) * smoothstep( 0.5, 0.62, lopNoise( vec2( u * 0.035 + h * 40.0, lane * 0.7 ) ).x ) * wt;
				if ( there > 0.0 ) {
					float dd = l - ( 0.6 + 0.7 * fract( h * 7.0 ) ), e = abs( abs( dd ) - 0.17 ), hw = 0.05, q = e / hw, soft = max( fp * 0.7, 0.01 );
					rut = max( rut, ( 1.0 - smoothstep( hw - soft, hw + soft, e ) ) * min( 1.0, hw / soft ) * there );
					float dq = q < 1.0 ? 6.0 * q * ( 1.0 - q ) : 0.0;
					g += across * ( dq * 0.2 * sign( abs( dd ) - 0.17 ) * sign( dd ) * there * ( 1.0 - smoothstep( hw * 0.5, hw * 2.5, fp ) ) );
				}
			}
		}
	}

	// the dent the rider is pressing into it right now, and the shade under them
	float press = 1.0;
	if ( uPress > 0.0 ) {
		vec2 r = wp.xz - uRider.xy, q = vec2( dot( r, vec2( uRider.w, - uRider.z ) ) / 0.42, dot( r, uRider.zw ) / 1.15 );
		press = 1.0 - 0.45 * uPress * exp( - dot( q, q ) * 1.6 );
	}

	vec3 Nw = normalize( Ng / max( Ng.y, 0.25 ) - vec3( g.x, 0.0, g.y ) );
	lopSnow = 1.0 - rock;
	// packed snow is a shade greyer, and scuffed where people have walked
	float trod = trodden * ( 0.045 + 0.05 * nB.x );
	vec3 snowCol = vec3( 0.9, 0.925, 0.955 ) * ( 1.0 - 0.045 * cut ) * ( 1.0 - 0.05 * churn ) * ( 1.0 - trod ) * ( 1.0 - 0.12 * rut ) * mix( vec3( 1.0 ), vec3( 0.88, 0.94, 0.99 ), ice );
	snowCol *= mix( vec3( 1.0 ), vec3( 0.96, 0.975, 0.995 ), comb );
	snowCol *= mix( 1.0, 0.975, near * ( 1.0 - ironed ) * ( 1.0 - ice ) );
	diffuseColor.rgb = mix( snowCol, rockCol, rock );
	// deep snow is matt, corduroy keeps a dry groove, and a scoured patch catches the light
	float dull = clamp( 0.56 + rough + 0.2 * churn + 0.05 * near * ( 1.0 - ironed ) + 0.1 * near * ( 1.0 - ironed ) * ( 1.0 - ice ) - 0.04 * comb, 0.3, 1.0 );
	roughnessFactor = mix( mix( dull, 0.22 + 0.08 * nB.y * nB.y, ice * ( 1.0 - cut ) * 0.9 ), 0.92, rock );
	normal = normalize( toView * normalize( mix( Nw, Nr, rock ) ) );
	pit = mix( min( pit, 1.0 ), 1.0, max( rock, comb * 0.85 ) );
	lopAO = pit * vColor.g * mix( 1.0, 0.55 + 0.45 * proud, rock ) * ( 1.0 - 0.18 * cut ) * press * ( 1.0 - 0.16 * rut ) * ( 1.0 - 0.06 * comb ) * ( 1.0 - 0.5 * near * lopFloor( wp ).r );

	// --- crystals: one facet per speck of snow about a pixel and a half across, wherever you stand ---
	float cell = max( uPix * dist * 1.6, 0.003 ), lvl = log2( cell ), l0 = floor( lvl ), s0 = exp2( l0 );
	vec3 qa = wp / s0, qb = wp / ( s0 * 2.0 );
	lopFacetMix = lvl - l0;
	lopFacetA = normalize( normal + toView * ( lopH3( floor( qa ) ) * 2.0 - 1.0 ) * 0.72 );
	lopFacetB = normalize( normal + toView * ( lopH3( floor( qb ) + 31.7 ) * 2.0 - 1.0 ) * 0.72 );
	lopDotA = smoothstep( 0.5, 0.22, length( fract( qa ) - 0.5 ) ); lopDotB = smoothstep( 0.5, 0.22, length( fract( qb ) - 0.5 ) );
	lopGlintAmt = lopSnow * 4.7 * ( 1.0 + 0.7 * ice ) * ( 1.0 - 0.42 * ( 1.0 - ironed ) * ( 1.0 - ice ) ) * ( 1.0 - smoothstep( 60.0, 240.0, dist ) ) * near * smoothstep( 0.03, 0.14, dot( toEye, Ng ) );
}
`;

export function createSnow(opts = {}) {
  // the skier's line as a strip of numbers the snow can read, one set per step down the hill:
  // where the line runs, which way it is heading, how hard the turn is, and whether the skis were on the snow at all
  const data = new Float32Array(TRACK_N * 4 * 2);
  const track = new THREE.DataTexture(data, TRACK_N, 2, THREE.RGBAFormat, THREE.FloatType);
  track.minFilter = track.magFilter = THREE.NearestFilter; track.needsUpdate = true;
  const U = { uTrack: { value: track }, uTrackZ: { value: new THREE.Vector2(TRACK_Z0, 1 / (TRACK_Z1 - TRACK_Z0)) }, uReveal: { value: TRACK_Z0 }, uPartnerZ: { value: TRACK_Z0 }, uTrackAmt: { value: 1 }, uBoard: { value: 0 }, uScan: { value: 0 }, uRider: { value: new THREE.Vector4(0, 0, 0, 1) }, uPress: { value: 0 } };
  // real surfaces, scanned (see assets/scans/CREDITS.md). Until they arrive the snow draws without them.
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); flat.needsUpdate = true;
  const loader = new THREE.TextureLoader();
  const scan = (name, file, colour) => {
    U[name] = { value: flat };
    return loader.loadAsync(new URL(`../assets/scans/${file}.webp`, import.meta.url).href).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = opts.lite ? 2 : 8;
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      U[name].value = t;
    });
  };
  const wantRock = !!opts.rock;
  U.uRock = { value: flat }; U.uRockShape = { value: flat };
  const scans = [scan("uPowder", "powder"), scan("uTrodden", "trodden"), scan("uRipple", "ripples")];
  if (wantRock) scans.push(scan("uRock", "rock", true), scan("uRockShape", "rock_shape"));
  const ready = Promise.all(scans)
    .then(() => { U.uScan.value = 1; }, (e) => { console.warn("scanned surfaces did not load, drawing without them: " + (e && e.message || e)); });
  // the game draws the line as the skier makes it
  const SCALE = (TRACK_N - 1) / (TRACK_Z1 - TRACK_Z0);
  let dirty = false;
  function makeLine(row, end) {
    const samples = data.subarray(row * TRACK_N * 4, (row + 1) * TRACK_N * 4);
    let lf = -1, lx = 0, ls = 0, lt = 0, la = 0;
    function set(i, x, s, t, a) {
      const j = i * 4;
      samples[j] = x; samples[j + 1] = s; samples[j + 2] = t; samples[j + 3] = a;
    }
    function clear() {
      for (let i = 3; i < samples.length; i += 4) samples[i] = 0;
      lf = -1;
      end.value = TRACK_Z0;
      dirty = true;
    }
    function put(z, x, slope, turn, a) {
      const f = (z - TRACK_Z0) * SCALE;
      if (f < 0 || f > TRACK_N - 1) return;
      if (lf < 0 || f < lf || f - lf > 8) {
        // A new line, or a re-entry from a different trail.
        set(Math.floor(f), x, slope, turn, 0);
        a = 0;
      } else {
        for (let i = Math.floor(lf) + 1; i <= f; i++) {
          const k = (i - lf) / (f - lf);
          set(i, lx + (x - lx) * k, ls + (slope - ls) * k, lt + (turn - lt) * k, la + (a - la) * k);
        }
      }
      lf = f; lx = x; ls = slope; lt = turn; la = a;
      end.value = z;
      dirty = true;
    }
    return { clear, put };
  }
  const player = makeLine(0, U.uReveal), partner = makeLine(1, U.uPartnerZ);
  const line = {
    z0: TRACK_Z0, z1: TRACK_Z1, put: player.put, partner,
    clear() { player.clear(); partner.clear(); },
    flush() { if (dirty) { track.needsUpdate = true; dirty = false; } }
  };
  const defines = { LOP_AFTER_DIRECT: "reflectedLight.directSpecular += directLight.color * lopGlint( directLight.direction, geometryViewDir );" };
  if (wantRock) defines.LOP_ROCK = "";
  const material = hook(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true }), {
    key: wantRock ? "snow-rock" : "snow", uniforms: U, defines,
    patch(sh) {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + PARS)
        .replace("#include <color_fragment>", "")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + SURFACE)
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= lopAO * mix( vec3( 1.0 ), uShade, lopSnow );\n\treflectedLight.indirectSpecular *= lopAO;");
    }
  });
  return { material, U, line, ready };
}
