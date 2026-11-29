import React, {useContext} from "react";
export const OrganOpacity = React.createContext(1);

type Props = {
  color: string;
  activity?: number;
  roughness?: number;
  opacity?: number;
};

export const AnatomyMaterial: React.FC<Props> = ({
  color,
  activity = 0,
  roughness = 0.55,
  opacity = 1,
}) => {
  const alpha = opacity * useContext(OrganOpacity);
  return (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      metalness={0.02}
      emissive={color}
      emissiveIntensity={0.03 + activity * 0.25}
      transparent={alpha < 1}
      opacity={alpha}
      depthWrite={alpha >= 1}
    />
  );
};