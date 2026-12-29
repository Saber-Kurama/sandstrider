// Wind sculpts a long windward face and a steeper lee below each dune crest.
// The identical height field drives the sand mesh, riders and camera.
export function altitude(x,z){
 const u=.031*x+.009*z+1.09*Math.sin(.022*z-.004*x)+.84*Math.sin(.011*z+.008*x)
 const v=.018*x-.038*z+1.27*Math.sin(.018*x+.007*z)
 const a=6.4+1.48*Math.sin(z*.024+x*.013)+1.07*Math.sin(z*.023-x*.011)
 return 8*Math.sin(x*.008-z*.006)+6*Math.cos(z*.012+x*.009)
  +a*(Math.sin(u)+.305*Math.sin(2*u-.24)+.09*Math.sin(3*u-.4))
  +2.32*Math.sin(v)+.72*Math.sin(2*v)
  +.41*Math.sin(.083*x+.023*z+1.48*Math.sin(.045*z))
}
