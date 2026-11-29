import React,{createContext,useContext} from 'react';
/**
 * Frame (relative to the entity's Sequence) at which the entity enters the CURRENT scene.
 * Characters that continue across scenes share one Sequence from the start of their continuous span,
 * so scene-local acting (posture changes, contacts) must be timed from this frame instead of from frame 0.
 */
const EntityClockContext=createContext(0);
export const EntityClockProvider:React.FC<{appearFrame:number;children:React.ReactNode}>=({appearFrame,children})=><EntityClockContext.Provider value={appearFrame}>{children}</EntityClockContext.Provider>;
export const useEntityAppearFrame=()=>useContext(EntityClockContext);
