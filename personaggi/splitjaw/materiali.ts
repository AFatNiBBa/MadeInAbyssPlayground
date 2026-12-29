// Aspetto dello Splitjaw. Il modello non ha texture: colori per nome del materiale, dettagli calcolati negli shader.
type Ombreggiatore = Parameters<THREE.Material['onBeforeCompile']>[0];

const PelleSplitjaw = {
  // prima parola del nome del materiale -> tinta e rugosità (.83 se non indicata); gli altri tengono i colori dei vertici
  TINTE: {
    Scaglie: [0x464962, .53], Carminio: [0xb22c51, .38], Lingua: [0x89594b, .44], Mucosa: [0xffffff, .53], Faringe: [0xffffff, .68],
    Smalto: [0xe9ddb1, .31], Iride: [0xe37b7a], Ossidiana: [0x130918], Setole: [0xfff0d7], Derma: [0xffffff], Avorio: [0xffffff]
  } as Dizionario<[tinta: number, rugosita?: number]>,

  veste(originale: THREE.MeshStandardMaterial) {
    const m = originale.clone(), tipo = m.name.split(' ')[0], [tinta, rugosita = .83] = this.TINTE[tipo] || [];
    if (tinta !== undefined) m.color.setHex(tinta);
    m.roughness = rugosita;
    m.metalness = 0;
    m.side = THREE.DoubleSide;
    if (tipo === 'Mucosa') m.emissive.setHex(0x756e64).multiplyScalar(.25); // la bocca aperta resta leggibile in ombra
    if (tipo === 'Scaglie') m.vertexColors = false;
    const shader = { Scaglie: this.scaglie, Carminio: this.umido('vec3(8.)'), Lingua: this.umido('vec3(12.,5.,9.)'), Faringe: this.faringe }[tipo];
    if (shader) {
      m.onBeforeCompile = shader;
      m.customProgramCacheKey = () => 'splitjaw' + tipo;
    }
    return m;
  },
  // aggiunge codice dopo un punto di inclusione di Three.js
  dopo(glsl: string, punto: string, codice: string) { return glsl.replace(`#include <${punto}>`, `#include <${punto}>\n${codice}`); },
  // passa al frammento una posizione solidale alla pelle
  posizione(s: Ombreggiatore, valore: string, attributo = '') {
    s.vertexShader = `${attributo}varying vec3 vPelle;\n` + PelleSplitjaw.dopo(s.vertexShader, 'begin_vertex', `vPelle=${valore};`);
    s.fragmentShader = 'varying vec3 vPelle;\n' + s.fragmentShader;
  },

  // Squame: celle irregolari con bordo scuro e qualche riflesso verde. riposo = posizione ad ali aperte, così non scorrono sulla pelle.
  scaglie(s: Ombreggiatore) {
    const { dopo, posizione } = PelleSplitjaw;
    posizione(s, 'riposo', 'attribute vec3 riposo;\n');
    s.fragmentShader = dopo(s.fragmentShader, 'color_fragment', `
      vec3 qS=vPelle*4.2;
      vec3 cellaS=floor(qS);
      float d1=9.,d2=9.,tono=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){
        vec3 cella=cellaS+vec3(float(i),float(j),float(l));
        vec3 caso=fract(sin(vec3(dot(cella,vec3(19.2,45.1,37.7)),dot(cella,vec3(22.7,93.2,42.4)),dot(cella,vec3(75.1,98.1,71.9))))*12536.17);
        vec3 delta=qS-cella-.12-.76*caso;
        float dd=dot(delta,delta);
        if(dd<d1){d2=d1;d1=dd;tono=caso.x;}else d2=min(dd,d2);
      }
      float bordo=smoothstep(.0,.13,sqrt(d2)-sqrt(d1));
      diffuseColor.rgb*=.78+.38*tono+.19*bordo-.14*d1;`);
    s.fragmentShader = dopo(s.fragmentShader, 'lights_fragment_end', `
      #if NUM_DIR_LIGHTS > 0
      vec3 mezzo=normalize(directionalLights[0].direction+normalize(vViewPosition));
      float lustro=pow(max(0.,dot(normal,mezzo)),28.)*bordo*smoothstep(.43,.88,tono)*(1.-smoothstep(.0,.32,d1));
      reflectedLight.directSpecular+=lustro*vec3(.18,.36,.28)*directionalLights[0].color;
      #endif`);
  },
  // Labbra e lingua: tessuto umido, con venature, piccoli rilievi e riflesso del cielo.
  umido(scala: string) {
    return (s: Ombreggiatore) => {
      const { dopo, posizione } = PelleSplitjaw;
      posizione(s, 'position');
      let f = s.fragmentShader;
      f = dopo(f, 'color_fragment', `
        vec3 qT=vPelle*${scala};
        float ampio=rumoreT(qT);
        float fine=rumoreT(qT*4.8);
        float grana=(fine-.5)*(1.-smoothstep(.38,1.3,length(fwidth(qT*4.8))));
        diffuseColor.rgb*=vec3(.74,.67,.68)+vec3(.49,.70,.65)*ampio+.24*grana;
        diffuseColor.rgb+=vec3(.036,.012,.014)*smoothstep(.56,.91,ampio+.38*grana);`);
      f = dopo(f, 'roughnessmap_fragment', 'roughnessFactor=clamp(roughnessFactor+.14*(ampio-.5)+.14*grana,.24,.49);');
      f = dopo(f, 'normal_fragment_maps', `
        vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
        vec3 ts=cross(ty,normal),tt=cross(normal,tx);
        float td=dot(tx,ts),rilievo=.004*ampio+.0022*grana;
        normal=normalize(normal-sign(td)*(dFdx(rilievo)*ts+dFdy(rilievo)*tt)/max(abs(td),.0000001));`);
      f = dopo(f, 'lights_fragment_end', `
        vec3 vista=normalize(vViewPosition);
        vec3 cielo=normalize(mat3(viewMatrix)*vec3(-.42,.85,.32));
        float specchio=pow(max(0.,dot(reflect(-vista,normal),cielo)),12.)*(.83+.34*grana);
        float orlo=pow(1.-clamp(dot(normal,vista),0.,1.),3.);
        reflectedLight.indirectSpecular+=vec3(1.,.79,.74)*(.105*specchio+.038*orlo);
        #if NUM_DIR_LIGHTS > 0
        vec3 mezzo=normalize(directionalLights[0].direction+vista);
        float seta=pow(max(dot(mezzo,normal),0.),58.)*max(0.,dot(normal,directionalLights[0].direction));
        reflectedLight.directSpecular+=directionalLights[0].color*vec3(1.,.74,.72)*seta*.095;
        #endif`);
      s.fragmentShader = `
        float casoT(vec3 p){
          p=fract(p*vec3(.1031,.1030,.0973));
          p+=dot(p,p.yzx+33.33);
          return fract((p.x+p.y)*p.z);
        }
        float rumoreT(vec3 p){
          vec3 i=floor(p),u=fract(p);
          u=u*u*(3.-2.*u);
          vec3 a=vec3(1.,0.,0.),b=a.yxz,c=a.yzx;
          return mix(mix(mix(casoT(i),casoT(i+a),u.x),mix(casoT(i+b),casoT(i+b+a),u.x),u.y),
            mix(mix(casoT(i+c),casoT(i+c+a),u.x),mix(casoT(i+c+b),casoT(i+c+b+a),u.x),u.y),u.z);
        }
        ${f}`;
    };
  },
  // Gola: i riflessi si spengono verso il fondo scuro.
  faringe(s: Ombreggiatore) {
    s.fragmentShader = PelleSplitjaw.dopo(s.fragmentShader, 'lights_fragment_end', `
      float luceGola=.27*smoothstep(.001,.12,diffuseColor.r);
      reflectedLight.directSpecular*=luceGola;
      reflectedLight.indirectSpecular*=luceGola;
      totalEmissiveRadiance+=diffuseColor.rgb*.14;`);
  }
};
