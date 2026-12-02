import React,{createContext,useContext} from 'react';
/**
 * Frames an entity stays in the CURRENT scene, counted from its appear frame (useEntityAppearFrame): the shot length.
 * A character continuous across scenes shares one Sequence for its whole span, so the Sequence duration is not the shot.
 * Undefined = not provided (the character falls back to the rest of its Sequence).
 */
const SceneShotContext=createContext<number|undefined>(undefined);
export const SceneShotProvider:React.FC<{frames:number;children:React.ReactNode}>=({frames,children})=><SceneShotContext.Provider value={frames}>{children}</SceneShotContext.Provider>;
export const useSceneShotFrames=()=>useContext(SceneShotContext);
