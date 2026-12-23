/** Lettering that stays sharp however small the scene behind it is drawn. Words live on layer 1. Normally they are drawn with their scene; when a machine draws its
 *  scenes smaller than the screen, the words go on last instead, straight onto the finished picture at the screen's own resolution.
 *  There they have to do the final pass's work themselves (turn light into screen colour), which is what ink() is for. */
export const onScreen = { value: 0 }; // 0: with the scene. Otherwise: how many times finer the screen is than the scene.
export const ink = /* glsl */ `uniform float uScreen;vec3 ink(vec3 c){return uScreen>.5?pow(clamp(c,0.,1.),vec3(.45454)):c;}float ink(float a){return uScreen>.5?pow(a,.62):a;}`;
