shader_type spatial;
render_mode unshaded, cull_disabled;

uniform float length_scale = 1.;
uniform vec3 lagoon : source_color = vec3(.067, .674, .731);
uniform vec3 deep : source_color = vec3(.025, .245, .48);
uniform vec3 gleam : source_color = vec3(.73, .995, .94);

varying vec2 world;
void vertex(){
    world = (MODEL_MATRIX * vec4(VERTEX, 1.)).xz;
}

float hash(vec2 p) {
    vec3 m = fract(p.xyx * vec3(.1031,.11369,.13787));
    m += dot(m, m.yzx + 19.19);
    return fract((m.x + m.y) * m.z);
}
float noise(vec2 uv) {
    vec2 cell = floor(uv);
    vec2 r = smoothstep(vec2(0.),vec2(1.),fract(uv));
    return mix(mix(hash(cell),hash(cell + vec2(1.,0.)),r.x),
        mix(hash(cell + vec2(0.,1.)),hash(cell + 1.),r.x),r.y);
}

void fragment(){
    vec2 p = floor(world / length_scale * 4.) * .25;
    float t = TIME * .62;
    vec2 q = p + vec2(0.,t * 3.);
    float channel = noise(q*.042);
    float waves = noise(q*vec2(.54,.103) + channel + vec2(-t*.46,0.));
    float n = noise(q*vec2(1.02,.25) + waves*.9);
    float b = noise(q*vec2(2.25,.38) - vec2(t*.9,.6));
    float caustic = abs(.45-n) + .08*b;
    float depth = .52+.44*channel+.13*waves-.012*length(p);
    vec3 c = mix(deep, lagoon, clamp(floor(16.*depth)/16.,0.,1.));
    c += vec3(.0,.023,.044)*step(caustic,.082);
    c += vec3(.006,.052,.068)*smoothstep(.55,.59,waves);
    c = mix(c,gleam,step(.79,b)*smoothstep(.59,.72,n)*.87);
    vec2 wake = p * vec2(1.,.305);
    float boat = length(wake);
    c *= 1.0-.39*(1.-smoothstep(3.75,5.7,boat));
    vec2 shadow = (p - vec2(-3.,-2.)) * vec2(.88,.29);
    c *= 1.0-.24*(1.-smoothstep(3.8,4.15,length(shadow)));
    float crest = 4.15 + .64*n + .43*b + max(0.,-p.y - 8.)*.16;
    float waterline = abs(boat-crest);
    float spray = smoothstep(.49,.63,n)*step(waterline, .11+.48*b);
    float trail = abs(abs(p.x)-4.9+min(0.,p.y+4.)*.23 + 1.1*waves);
    spray += step(trail,.7*b)*step(p.y,-4.)*smoothstep(-30.,-10.,p.y)*step(.48,n);
    ALBEDO = mix(c,gleam,clamp(spray,0.,1.));
}
