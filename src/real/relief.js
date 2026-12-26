// The relief of a painted picture (book, supermarket, fairground, station): its
// light parts stand out of the surface. `tx` is the picture, tx.a how strong.
//
// The slope is held (at most about 30 degrees): a thin line that is a pixel or
// two wide would otherwise turn half its pixels one way and half the other, and
// look like a jagged seam that shimmers as one walks (as if two surfaces lay in
// one another).
export const RELIEF = `{
    float hh = dot(tx.rgb, vec3(0.3, 0.55, 0.15)) * tx.a, far = 1.0 - smoothstep(9.0, 26.0, vViewPosition.z);
    if (far > 0.0 && tx.a > 0.0) {
      vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
      vec2 dh = vec2(dFdx(hh), dFdy(hh)) * 0.055; vec2 sl = dh / max(vec2(length(sx), length(sy)), vec2(1e-5));
      dh *= far / (1.0 + length(sl) * 1.7);
      float det = dot(sx, r1);
      normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
    }
  }`;
