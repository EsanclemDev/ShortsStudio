import React from 'react';
import {Color,type WebGLProgramParametersWithUniforms} from 'three';
import {shadeColor} from './Appearance';

/** Surface families of the realistic character (appearance.realism): each one gets its own physically based look. */
export type SurfaceKind='skin'|'cloth'|'eye'|'glint';

/**
 * Static material parameters per surface (no time dependence: the render stays deterministic).
 * - skin: soft fresnel rim tinted warm (fake subsurface: light bleeding through the silhouette) plus a reddish sheen.
 * - cloth/hair: velvet-like sheen so folds catch the rim lights of the cinematic look.
 * - eye: glossy clearcoat cornea.
 */
export const SURFACE={
 skin:{roughness:.55,sheen:.35,sheenRoughness:.5,clearcoat:0,rim:{color:'#ff8a66',power:2.4,strength:.32}},
 cloth:{roughness:.86,sheen:1,sheenRoughness:.55,clearcoat:0,rim:{color:'#ffffff',power:3,strength:.1}},
 eye:{roughness:.18,sheen:0,sheenRoughness:1,clearcoat:1,rim:{color:'#ffffff',power:4,strength:0}},
} as const;

/** GLSL injected before dithering: additive fresnel rim (view space), opaque-safe and alpha-preserving. */
export const RIM_GLSL='float rimF=pow(1.0-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.0,1.0),uRimPower);\ngl_FragColor.rgb+=uRimColor*rimF*uRimStrength;\n#include <dithering_fragment>';

export const surfaceKind=(color:string,skinColors:readonly string[],eyeColors:readonly string[]):SurfaceKind=>
 color==='#ffffff'?'glint':skinColors.includes(color)?'skin':eyeColors.includes(color)?'eye':'cloth';

export const RealisticMaterial:React.FC<{color:string,kind:SurfaceKind,opacity:number}>=({color,kind,opacity})=>{
 const transparent=opacity<1;
 const s=SURFACE[kind==='glint'?'eye':kind];
 const onBeforeCompile=React.useCallback((shader:WebGLProgramParametersWithUniforms)=>{
  shader.uniforms.uRimColor={value:new Color(s.rim.color)};
  shader.uniforms.uRimPower={value:s.rim.power};
  shader.uniforms.uRimStrength={value:s.rim.strength};
  shader.fragmentShader='uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',RIM_GLSL);
 },[s]);
 if(kind==='glint')return <meshBasicMaterial color={color} transparent={transparent} opacity={opacity} depthWrite={!transparent} toneMapped={false}/>;
 return <meshPhysicalMaterial key={kind} color={color} roughness={s.roughness} sheen={s.sheen} sheenRoughness={s.sheenRoughness} sheenColor={kind==='skin'?'#ff9c80':shadeColor(color,1.35)} clearcoat={s.clearcoat} clearcoatRoughness={.08}
  transparent={transparent} opacity={opacity} depthWrite={!transparent} onBeforeCompile={onBeforeCompile} customProgramCacheKey={()=>'realistic-'+kind}/>;
};
