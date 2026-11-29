import React,{useMemo,useRef} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {validateMechanism,mechanismState} from './MechanismRig';
import {useCurrentFrame,useVideoConfig} from 'remotion';
import {validateComponent} from './ComponentSchema';
import {validateAnimation,sampleAnimation} from './ComponentAnimation';
import {ComponentRenderer} from './ComponentRenderer';
import {entityProps} from '../director/schemas/EntitySchema';
export const GeneratedEntity:React.FC<ReturnType<typeof entityProps.generated.parse>>=p=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig();
 const model=useMemo(()=>validateComponent(p.component),[p.component]);
 if(model.id!==p.componentId||model.version!==p.version)throw new Error('Generated component identity mismatch');
 const clip=useMemo(()=>p.animationId?validateAnimation(p.animation,model):undefined,[p.animationId,p.animation,model]);
 if(clip&&clip.id!==p.animationId)throw new Error('Generated animation identity mismatch');
 const mechanism=useMemo(()=>p.mechanism?validateMechanism(p.mechanism,model):undefined,[p.mechanism,model]);
 const gl=useThree(x=>x.gl);if(mechanism?.cutaway&&!gl.localClippingEnabled)gl.localClippingEnabled=true;
 const local=useMemo(()=>new THREE.Plane(),[]),world=useMemo(()=>[new THREE.Plane()],[]),root=useRef<THREE.Group>(null);
 const t=frame/fps*(p.animationSpeed??1),shown=clip?sampleAnimation(model,clip,t):model;
 const state=mechanism?mechanismState(model,mechanism,t):undefined;
 if(state?.cut)local.set(new THREE.Vector3(...state.cut.normal),state.cut.constant);
 // Clip plane is defined in component space and projected to world space right before each clipped mesh draws.
 const onClipRender=()=>{const g=root.current;if(!g)return;g.updateWorldMatrix(true,false);world[0].copy(local).applyMatrix4(g.matrixWorld);};
 return <group position={p.position} rotation={p.rotation} scale={p.scale??1}><group ref={root} position={p.normalization?.offset} scale={p.normalization?.scale??1}><ComponentRenderer component={shown} overrides={state?.overrides} clippingPlanes={state?.cut?world:undefined} onClipRender={onClipRender}/></group></group>;
};
