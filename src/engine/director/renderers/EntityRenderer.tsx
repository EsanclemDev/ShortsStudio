import React from 'react';
import {Sequence} from 'remotion';
import {ENTITY_REGISTRY} from '../registry/EntityRegistry';
import {toFrame, resolveFrame} from '../timeline/TimelineEngine';
import {ContactShadow} from '../../lighting/ContactShadow';
import {EntityClockProvider} from '../timeline/EntityClock';
import {SceneShotProvider} from '../../characters/SceneShot';
import type {ShotBefore} from '../timeline/Continuity';
type ResolvedEntity = ReturnType<typeof resolveFrame>['entities'][number];
export const EntityRenderer: React.FC<{entity:ResolvedEntity;fps:number;sceneDuration:number;offset?:number;continuousStart?:number;continuousEnd?:number;continuousBefore?:ShotBefore[]}> = ({entity,fps,sceneDuration,offset=0,continuousStart,continuousEnd,continuousBefore}) => {
  const start=toFrame(entity.start??0,fps);
  const end=entity.end===undefined?sceneDuration:toFrame(entity.end,fps);
  const entry=ENTITY_REGISTRY[entity.type];
  const position=entity.props.position as [number,number,number]|undefined;
  return <Sequence from={continuousStart??offset+start} durationInFrames={(continuousEnd??offset+end)-(continuousStart??offset+start)} layout="none">
    <EntityClockProvider appearFrame={continuousStart===undefined?0:Math.max(0,offset+start-continuousStart)}><SceneShotProvider frames={end-start} before={continuousBefore}>{entry.render(entity.props)}</SceneShotProvider></EntityClockProvider>
    {/* cartoon3d draws its own contact shadow, which follows the body's lateral (bedside) shift */}
    {entity.type==='character' && entity.props.visualStyle!=='cartoon3d' && <ContactShadow position={[position?.[0]??0,(position?.[1]??0)+.015,position?.[2]??0]} size={Number(entity.props.size??4)*.55} opacity={.6*Number(entity.props.opacity??1)}/>}
  </Sequence>;
};
