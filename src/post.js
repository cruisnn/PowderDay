import * as THREE from 'three';

// Bright extraction precedes the display transform. A small dual-filter pyramid
// keeps the bloom footprint wide without blurring the actual slope.
export function post(renderer, mobile) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const target = (depthBuffer = false) => new THREE.WebGLRenderTarget(1, 1, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer,
    samples: depthBuffer && !mobile ? 4 : 0
  });
  const frame = target(true), bright = target(), blur = target();
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  function pass(fragment, texture) {
    return new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { source: { value: texture }, glow: { value: blur.texture },
        delta: { value: new THREE.Vector2() }, toneMappingExposure: { value: .93 } },
      vertexShader: 'varying vec2 st; void main(){ st=uv; gl_Position=vec4(position,1.); }',
      fragmentShader: `varying vec2 st; uniform sampler2D source, glow; uniform vec2 delta;
        vec3 tap(float x,float y){ return texture2D(source,st+vec2(x,y)*delta).rgb; }
        ${fragment}`
    });
  }
  const extract = pass(`void main(){
    vec3 c = (tap(-1.,1.)+tap(1.,1.)+tap(1.,-1.)+tap(-1.,-1.))*.25;
    gl_FragColor = vec4(c*smoothstep(2.4,4.2,max(max(c.r,c.g),c.b)),1.);
  }`, frame.texture);
  const spread = pass(`void main(){
    vec3 c = tap(0.,0.)*4.+tap(-1.,-1.)+tap(1.,1.)+tap(-1.,1.)+tap(1.,-1.);
    gl_FragColor = vec4(c*.125,1.);
  }`, bright.texture);
  const output = pass(`
    #include <tonemapping_pars_fragment>
    void main(){
      vec3 c = tap(0.,0.) + .3*texture2D(glow,st).rgb;
      c = ACESFilmicToneMapping(max(c,vec3(0.)));
      c = mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.11);
      vec2 p = (st-.5)*vec2(1.16,1.);
      c *= 1.-.17*smoothstep(.15,.55,dot(p,p));
      gl_FragColor = linearToOutputTexel(vec4(c,1.));
      gl_FragColor.rgb += (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)*.009;
    }`, frame.texture);
  function paint(material, buffer) {
    screen.material = material;
    renderer.setRenderTarget(buffer);
    renderer.render(screen, lens);
  }
  return {
    resize(w, h, compact) {
      frame.samples = compact || mobile ? 0 : 4;
      frame.setSize(w,h);
      bright.setSize(Math.ceil(w/4), Math.ceil(h/4));
      blur.setSize(Math.ceil(w/8), Math.ceil(h/8));
      extract.uniforms.delta.value.set(1/w, 1/h);
      spread.uniforms.delta.value.set(1.45/bright.width, 1.45/bright.height);
    },
    render(scene, camera) {
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      paint(extract, bright);
      paint(spread, blur);
      paint(output, null);
    }
  };
}
