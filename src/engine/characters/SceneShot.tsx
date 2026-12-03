import React,{createContext,useContext} from 'react';
import type {ShotBefore} from '../director/timeline/Continuity';
/**
 * Frames an entity stays in the CURRENT scene, counted from its appear frame (useEntityAppearFrame): the shot length.
 * A character continuous across scenes shares one Sequence for its whole span, so the Sequence duration is not the shot.
 * `before`: frames and visible gait (implicit walk/run or explicit locomotion at its last frame, if any) of each EARLIER scene of that continuous span, in order (undefined/empty = the span starts here), so
 * cyclic acting (the gait phase) is integrated across cuts instead of restarting at every scene.
 * Undefined = not provided (the character falls back to the rest of its Sequence).
 */
const SceneShotContext=createContext<{frames?:number;before?:ShotBefore[]}>({});
export const SceneShotProvider:React.FC<{frames:number;before?:ShotBefore[];children:React.ReactNode}>=({frames,before,children})=><SceneShotContext.Provider value={{frames,before}}>{children}</SceneShotContext.Provider>;
export const useSceneShotFrames=()=>useContext(SceneShotContext).frames;
export const useSceneShotBefore=()=>useContext(SceneShotContext).before;
