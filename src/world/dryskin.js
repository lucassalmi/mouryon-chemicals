export function dryShader(mat, uDry) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDry = uDry;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDryP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDryP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vDryP;
      uniform float uDry;
      vec3 dryHash(vec3 p) {
        p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
        return fract(sin(p) * 43758.5453);
      }
      vec2 dryCells(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        float a = 8.0, b = 8.0, id = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 g = vec3(float(x), float(y), float(z)), h = dryHash(i + g);
          float d = length(g + h - f);
          if (d < a) { b = a; a = d; id = h.x; } else if (d < b) b = d;
        }
        return vec2(b - a, id);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 big = dryCells(vDryP / 0.022), fine = dryCells(vDryP / 0.009);
        float front = uDry * 1.5 - (0.5 - vDryP.x * 3.5) * 0.55 - big.y * 0.25;
        float k = smoothstep(0.0, 0.25, front);
        vec3 crust = mix(vec3(0.17, 0.135, 0.06), vec3(0.30, 0.25, 0.12), big.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, crust, k * 0.84);
        float crack = (1.0 - smoothstep(0.015, 0.085, big.x)) + 0.55 * (1.0 - smoothstep(0.02, 0.1, fine.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.016, 0.008), clamp(crack, 0.0, 1.0) * k);
        diffuseColor.rgb *= 1.0 + 0.35 * k * smoothstep(0.1, 0.2, big.x) * (1.0 - smoothstep(0.2, 0.34, big.x));
        vec3 e = vec3(abs(vDryP.x) - 0.038, (vDryP.y - 1.695) * 1.5, 0.0);
        float eyes = (1.0 - smoothstep(0.022, 0.042, length(e))) * step(0.1, vDryP.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.035, 0.025), eyes * uDry * 0.75);
        vec2 m = vec2(vDryP.x / 0.042, (vDryP.y - 1.592) / 0.016);
        float lips = (1.0 - smoothstep(0.7, 1.15, length(m))) * step(0.1, vDryP.z);
        vec3 lipCol = mix(vec3(0.30, 0.20, 0.18), vec3(0.05, 0.012, 0.01), 1.0 - smoothstep(0.03, 0.14, dryCells(vDryP * vec3(220.0, 60.0, 90.0)).x));
        diffuseColor.rgb = mix(diffuseColor.rgb, lipCol, lips * uDry);
      }`);
  };
  mat.customProgramCacheKey = () => 'moruyon-ressecado';
  mat.needsUpdate = true;
}
