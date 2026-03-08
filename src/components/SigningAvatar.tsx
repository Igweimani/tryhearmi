import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

// ─────────────────────────────────────────────────────────────────────────────
// Gesture system
// ─────────────────────────────────────────────────────────────────────────────
type GestureState = "idle" | "signing-slow" | "signing-fast" | "emphasis" | "question" | "greeting";

function getGestureFromTranscript(text: string): GestureState {
  if (!text) return "idle";
  const lower = text.toLowerCase();
  if (lower.includes("hello") || lower.includes("hi ") || lower.includes("hey")) return "greeting";
  if (lower.includes("?") || lower.includes("what") || lower.includes("how") || lower.includes("where")) return "question";
  if (lower.includes("!") || lower.includes("very") || lower.includes("please") || lower.includes("important")) return "emphasis";
  const wordCount = text.split(" ").length;
  if (wordCount > 8) return "signing-fast";
  return "signing-slow";
}

// ─────────────────────────────────────────────────────────────────────────────
// Avatar body — upper body only, camera framed to show head+shoulders+hands
// Uses inline <meshStandardMaterial> to avoid R3F function-component ref warnings
// ─────────────────────────────────────────────────────────────────────────────
function AvatarBody({ gesture, isActive }: { gesture: GestureState; isActive: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftHandRef = useRef<THREE.Mesh>(null);
  const rightHandRef = useRef<THREE.Mesh>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);
  const smoothedParams = useRef({ armSwing: 0.05, forearmBend: 0.2, handRot: 0.05 });

  const gestureParams = useMemo(() => ({
    idle:           { speed: 0.4,  armSwing: 0.05, forearmBend: 0.2,  handRot: 0.05, bodyBob: 0.004, headNod: 0.015 },
    "signing-slow": { speed: 1.0,  armSwing: 0.55, forearmBend: 0.85, handRot: 0.6,  bodyBob: 0.018, headNod: 0.035 },
    "signing-fast": { speed: 2.0,  armSwing: 0.72, forearmBend: 1.05, handRot: 0.85, bodyBob: 0.03,  headNod: 0.05  },
    emphasis:       { speed: 1.4,  armSwing: 0.88, forearmBend: 1.25, handRot: 1.0,  bodyBob: 0.04,  headNod: 0.07  },
    question:       { speed: 0.8,  armSwing: 0.45, forearmBend: 0.9,  handRot: 0.7,  bodyBob: 0.012, headNod: 0.06  },
    greeting:       { speed: 1.8,  armSwing: 1.1,  forearmBend: 0.6,  handRot: 1.15, bodyBob: 0.035, headNod: 0.09  },
  }), []);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const t = timeRef.current;
    const p = gestureParams[gesture];
    const speed = p.speed;

    // Smooth parameter interpolation to avoid jitter on gesture change
    const lerpFactor = 1 - Math.exp(-delta * 4);
    smoothedParams.current.armSwing += (p.armSwing - smoothedParams.current.armSwing) * lerpFactor;
    smoothedParams.current.forearmBend += (p.forearmBend - smoothedParams.current.forearmBend) * lerpFactor;
    smoothedParams.current.handRot += (p.handRot - smoothedParams.current.handRot) * lerpFactor;
    const { armSwing, forearmBend, handRot } = smoothedParams.current;

    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(t * speed * 0.9) * p.bodyBob;
    }
    if (headRef.current) {
      headRef.current.rotation.x = Math.sin(t * speed * 0.7) * p.headNod;
      headRef.current.rotation.z = Math.sin(t * speed * 0.4) * 0.018;
    }

    if (!isActive) {
      if (leftArmRef.current) {
        leftArmRef.current.rotation.z = 0.15 + Math.sin(t * 0.4) * 0.02;
        leftArmRef.current.rotation.x = 0;
      }
      if (rightArmRef.current) {
        rightArmRef.current.rotation.z = -0.15 - Math.sin(t * 0.4) * 0.02;
        rightArmRef.current.rotation.x = 0;
      }
      if (leftForearmRef.current) leftForearmRef.current.rotation.x = 0.08;
      if (rightForearmRef.current) rightForearmRef.current.rotation.x = 0.08;
      return;
    }

    // ASL-inspired arm motions with smooth blending
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = -0.6 + Math.sin(t * speed) * armSwing * 0.5;
      leftArmRef.current.rotation.z = 0.3 + Math.cos(t * speed * 0.8) * armSwing * 0.4;
      leftArmRef.current.rotation.y = Math.sin(t * speed * 0.6) * 0.18;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = -0.55 + Math.cos(t * speed) * armSwing * 0.5;
      rightArmRef.current.rotation.z = -0.3 - Math.sin(t * speed * 0.8) * armSwing * 0.4;
      rightArmRef.current.rotation.y = Math.cos(t * speed * 0.6) * 0.18;
    }
    if (leftForearmRef.current) {
      leftForearmRef.current.rotation.x = 0.5 + Math.cos(t * speed * 1.2) * forearmBend * 0.4;
      leftForearmRef.current.rotation.y = Math.sin(t * speed) * 0.28;
    }
    if (rightForearmRef.current) {
      rightForearmRef.current.rotation.x = 0.5 + Math.sin(t * speed * 1.2) * forearmBend * 0.4;
      rightForearmRef.current.rotation.y = Math.cos(t * speed) * 0.28;
    }
    if (leftHandRef.current) {
      leftHandRef.current.rotation.z = Math.sin(t * speed * 1.5) * handRot * 0.4;
      leftHandRef.current.rotation.x = Math.cos(t * speed * 0.9) * 0.22;
    }
    if (rightHandRef.current) {
      rightHandRef.current.rotation.z = Math.cos(t * speed * 1.5) * handRot * 0.4;
      rightHandRef.current.rotation.x = Math.sin(t * speed * 0.9) * 0.22;
    }
  });

  // Skin and clothing colors
  const skin = "#C68B6B";
  const shirt = "#2A8E8E";
  const shirtDark = "#1A7070";

  return (
    // Positioned so upper body (torso→head) is centered in camera at y=0..0.9
    <group ref={groupRef} position={[0, -0.65, 0]}>
      {/* Torso */}
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.72, 0.88, 0.36]} />
        <meshStandardMaterial color={shirt} />
      </mesh>
      {/* Collar */}
      <mesh position={[0, 0.95, 0.03]}>
        <boxGeometry args={[0.5, 0.14, 0.3]} />
        <meshStandardMaterial color={shirtDark} />
      </mesh>
      {/* Neck */}
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.2, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Head */}
      <mesh ref={headRef} position={[0, 1.38, 0]}>
        <sphereGeometry args={[0.29, 24, 24]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Eyes */}
      <mesh position={[-0.1, 1.44, 0.26]}>
        <sphereGeometry args={[0.036, 8, 8]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      <mesh position={[0.1, 1.44, 0.26]}>
        <sphereGeometry args={[0.036, 8, 8]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      {/* Eye shine */}
      <mesh position={[-0.09, 1.455, 0.292]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.11, 1.455, 0.292]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* Mouth */}
      <mesh position={[0, 1.28, 0.27]}>
        <boxGeometry args={[0.1, 0.026, 0.01]} />
        <meshStandardMaterial color="#8B5E52" />
      </mesh>

      {/* ── Left Arm ── */}
      <group ref={leftArmRef} position={[-0.46, 0.9, 0]}>
        <mesh position={[-0.13, -0.19, 0]} rotation={[0, 0, 0.15]}>
          <cylinderGeometry args={[0.07, 0.065, 0.43, 12]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <group ref={leftForearmRef} position={[-0.22, -0.42, 0]}>
          <mesh position={[0, -0.17, 0]}>
            <cylinderGeometry args={[0.06, 0.055, 0.36, 12]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <mesh ref={leftHandRef} position={[0, -0.38, 0]}>
            <boxGeometry args={[0.12, 0.14, 0.06]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          {([-0.04, -0.013, 0.018, 0.05] as number[]).map((x, i) => (
            <mesh key={i} position={[x, -0.48, 0]}>
              <boxGeometry args={[0.022, 0.065, 0.048]} />
              <meshStandardMaterial color={skin} />
            </mesh>
          ))}
        </group>
      </group>

      {/* ── Right Arm ── */}
      <group ref={rightArmRef} position={[0.46, 0.9, 0]}>
        <mesh position={[0.13, -0.19, 0]} rotation={[0, 0, -0.15]}>
          <cylinderGeometry args={[0.07, 0.065, 0.43, 12]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <group ref={rightForearmRef} position={[0.22, -0.42, 0]}>
          <mesh position={[0, -0.17, 0]}>
            <cylinderGeometry args={[0.06, 0.055, 0.36, 12]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <mesh ref={rightHandRef} position={[0, -0.38, 0]}>
            <boxGeometry args={[0.12, 0.14, 0.06]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          {([-0.04, -0.013, 0.018, 0.05] as number[]).map((x, i) => (
            <mesh key={i} position={[x, -0.48, 0]}>
              <boxGeometry args={[0.022, 0.065, 0.048]} />
              <meshStandardMaterial color={skin} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main exported signing avatar component
// Camera framed to show upper body: head + shoulders + hands
// ─────────────────────────────────────────────────────────────────────────────
interface Props {
  isActive: boolean;
  transcript: string;
}

export default function SigningAvatar({ isActive, transcript }: Props) {
  const gesture = getGestureFromTranscript(transcript);

  return (
    <div className="w-full" style={{ height: 260 }}>
      <Canvas
        camera={{ position: [0, 0.6, 2.6], fov: 48 }}
        style={{ background: "hsl(186, 72%, 97%)" }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 5, 4]} intensity={1.1} castShadow />
        <directionalLight position={[-2, 3, -1]} intensity={0.4} />
        <pointLight position={[0, 2, 2]} intensity={0.5} color="#d4f5f5" />
        <AvatarBody gesture={isActive ? gesture : "idle"} isActive={isActive} />
      </Canvas>
    </div>
  );
}
