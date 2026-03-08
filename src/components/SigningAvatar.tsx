import { useRef, useEffect, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef as useThreeRef } from "react";
import * as THREE from "three";

// ─────────────────────────────────────────────────────────────────────────────
// Gesture system: maps transcript words/phrases to gesture states.
// This is the modular layer — replace with a real ASL engine later.
// ─────────────────────────────────────────────────────────────────────────────
type GestureState = "idle" | "signing-slow" | "signing-fast" | "emphasis" | "question" | "greeting";

function getGestureFromTranscript(text: string): GestureState {
  const lower = text.toLowerCase();
  if (!text) return "idle";
  if (lower.includes("hello") || lower.includes("hi") || lower.includes("hey")) return "greeting";
  if (lower.includes("?") || lower.includes("what") || lower.includes("how") || lower.includes("where") || lower.includes("when") || lower.includes("why") || lower.includes("who")) return "question";
  if (lower.includes("!") || lower.includes("very") || lower.includes("really") || lower.includes("please") || lower.includes("important")) return "emphasis";
  const wordCount = text.split(" ").length;
  if (wordCount > 8) return "signing-fast";
  return "signing-slow";
}

// ─────────────────────────────────────────────────────────────────────────────
// Avatar body parts — a simple humanoid built from Three.js primitives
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
  const gesturePhaseRef = useRef(0);

  // Gesture parameters per state
  const gestureParams = useMemo(() => ({
    idle:          { speed: 0.4,  armSwing: 0.05, forearmBend: 0.2,  handRot: 0.05, bodyBob: 0.005, headNod: 0.02 },
    "signing-slow":{ speed: 1.0,  armSwing: 0.55, forearmBend: 0.85, handRot: 0.6,  bodyBob: 0.02,  headNod: 0.04 },
    "signing-fast":{ speed: 2.2,  armSwing: 0.75, forearmBend: 1.1,  handRot: 0.9,  bodyBob: 0.035, headNod: 0.06 },
    emphasis:      { speed: 1.4,  armSwing: 0.9,  forearmBend: 1.3,  handRot: 1.1,  bodyBob: 0.05,  headNod: 0.08 },
    question:      { speed: 0.8,  armSwing: 0.45, forearmBend: 0.95, handRot: 0.75, bodyBob: 0.015, headNod: 0.07 },
    greeting:      { speed: 1.8,  armSwing: 1.1,  forearmBend: 0.6,  handRot: 1.2,  bodyBob: 0.04,  headNod: 0.1  },
  }), []);

  useFrame((_, delta) => {
    timeRef.current += delta;
    gesturePhaseRef.current += delta;
    const t = timeRef.current;
    const p = gestureParams[gesture];
    const speed = p.speed;

    // Body gentle bob
    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(t * speed * 0.9) * p.bodyBob;
    }

    // Head nod
    if (headRef.current) {
      headRef.current.rotation.x = Math.sin(t * speed * 0.7) * p.headNod;
      headRef.current.rotation.z = Math.sin(t * speed * 0.4) * 0.02;
    }

    if (!isActive) {
      // Gentle idle for both arms
      if (leftArmRef.current) leftArmRef.current.rotation.z = 0.15 + Math.sin(t * 0.4) * 0.03;
      if (rightArmRef.current) rightArmRef.current.rotation.z = -0.15 - Math.sin(t * 0.4) * 0.03;
      if (leftForearmRef.current) leftForearmRef.current.rotation.x = 0.1;
      if (rightForearmRef.current) rightForearmRef.current.rotation.x = 0.1;
      return;
    }

    // ── ASL-inspired signing motions ──────────────────────────────────────────
    // Left arm
    if (leftArmRef.current) {
      // Raise and swing
      leftArmRef.current.rotation.x = -0.6 + Math.sin(t * speed) * p.armSwing * 0.5;
      leftArmRef.current.rotation.z = 0.3 + Math.cos(t * speed * 0.8) * p.armSwing * 0.4;
      leftArmRef.current.rotation.y = Math.sin(t * speed * 0.6) * 0.2;
    }

    // Right arm — offset phase for alternating hand pattern typical of signing
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = -0.55 + Math.cos(t * speed) * p.armSwing * 0.5;
      rightArmRef.current.rotation.z = -0.3 - Math.sin(t * speed * 0.8) * p.armSwing * 0.4;
      rightArmRef.current.rotation.y = Math.cos(t * speed * 0.6) * 0.2;
    }

    // Forearms — bending & extending
    if (leftForearmRef.current) {
      leftForearmRef.current.rotation.x = 0.5 + Math.cos(t * speed * 1.2) * p.forearmBend * 0.4;
      leftForearmRef.current.rotation.y = Math.sin(t * speed) * 0.3;
    }
    if (rightForearmRef.current) {
      rightForearmRef.current.rotation.x = 0.5 + Math.sin(t * speed * 1.2) * p.forearmBend * 0.4;
      rightForearmRef.current.rotation.y = Math.cos(t * speed) * 0.3;
    }

    // Hands — rotation simulates handshape changes
    if (leftHandRef.current) {
      leftHandRef.current.rotation.z = Math.sin(t * speed * 1.5) * p.handRot * 0.4;
      leftHandRef.current.rotation.x = Math.cos(t * speed * 0.9) * 0.25;
    }
    if (rightHandRef.current) {
      rightHandRef.current.rotation.z = Math.cos(t * speed * 1.5) * p.handRot * 0.4;
      rightHandRef.current.rotation.x = Math.sin(t * speed * 0.9) * 0.25;
    }
  });

  // Color palette — calm teal tones
  const skinColor = "#C68B6B";
  const torsoColor = "#2A8E8E";
  const pantsColor = "#2D3748";
  const accentColor = "#1A7070";

  return (
    <group ref={groupRef} position={[0, -1.5, 0]}>
      {/* Torso */}
      <mesh position={[0, 1.3, 0]}>
        <boxGeometry args={[0.7, 0.85, 0.35]} />
        <meshStandardMaterial color={torsoColor} />
      </mesh>
      {/* Collar */}
      <mesh position={[0, 1.7, 0.02]}>
        <boxGeometry args={[0.5, 0.15, 0.3]} />
        <meshStandardMaterial color={accentColor} />
      </mesh>

      {/* Neck */}
      <mesh position={[0, 1.85, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.22, 12]} />
        <meshStandardMaterial color={skinColor} />
      </mesh>

      {/* Head */}
      <mesh ref={headRef} position={[0, 2.15, 0]}>
        <sphereGeometry args={[0.28, 24, 24]} />
        <meshStandardMaterial color={skinColor} />
      </mesh>
      {/* Eyes */}
      <mesh position={[-0.09, 2.2, 0.25]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      <mesh position={[0.09, 2.2, 0.25]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>
      {/* Mouth */}
      <mesh position={[0, 2.05, 0.26]}>
        <boxGeometry args={[0.1, 0.025, 0.01]} />
        <meshStandardMaterial color="#8B5E52" />
      </mesh>

      {/* Hips */}
      <mesh position={[0, 0.82, 0]}>
        <boxGeometry args={[0.72, 0.22, 0.38]} />
        <meshStandardMaterial color={pantsColor} />
      </mesh>

      {/* Legs */}
      <mesh position={[-0.18, 0.35, 0]}>
        <boxGeometry args={[0.27, 0.65, 0.28]} />
        <meshStandardMaterial color={pantsColor} />
      </mesh>
      <mesh position={[0.18, 0.35, 0]}>
        <boxGeometry args={[0.27, 0.65, 0.28]} />
        <meshStandardMaterial color={pantsColor} />
      </mesh>
      {/* Feet */}
      <mesh position={[-0.18, 0.02, 0.04]}>
        <boxGeometry args={[0.22, 0.12, 0.32]} />
        <meshStandardMaterial color="#2D2D2D" />
      </mesh>
      <mesh position={[0.18, 0.02, 0.04]}>
        <boxGeometry args={[0.22, 0.12, 0.32]} />
        <meshStandardMaterial color="#2D2D2D" />
      </mesh>

      {/* ── Left Arm ── */}
      <group ref={leftArmRef} position={[-0.45, 1.65, 0]}>
        {/* Upper arm */}
        <mesh position={[-0.12, -0.18, 0]} rotation={[0, 0, 0.15]}>
          <cylinderGeometry args={[0.07, 0.065, 0.42, 12]} />
          <meshStandardMaterial color={skinColor} />
        </mesh>
        {/* Forearm */}
        <group ref={leftForearmRef} position={[-0.2, -0.4, 0]}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.06, 0.055, 0.38, 12]} />
            <meshStandardMaterial color={skinColor} />
          </mesh>
          {/* Hand */}
          <mesh ref={leftHandRef} position={[0, -0.38, 0]}>
            <boxGeometry args={[0.11, 0.13, 0.055]} />
            <meshStandardMaterial color={skinColor} />
          </mesh>
          {/* Fingers hint */}
          {[-0.04, -0.01, 0.02, 0.05].map((x, i) => (
            <mesh key={i} position={[x, -0.47, 0]}>
              <boxGeometry args={[0.02, 0.06, 0.045]} />
              <meshStandardMaterial color={skinColor} />
            </mesh>
          ))}
        </group>
      </group>

      {/* ── Right Arm ── */}
      <group ref={rightArmRef} position={[0.45, 1.65, 0]}>
        {/* Upper arm */}
        <mesh position={[0.12, -0.18, 0]} rotation={[0, 0, -0.15]}>
          <cylinderGeometry args={[0.07, 0.065, 0.42, 12]} />
          <meshStandardMaterial color={skinColor} />
        </mesh>
        {/* Forearm */}
        <group ref={rightForearmRef} position={[0.2, -0.4, 0]}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.06, 0.055, 0.38, 12]} />
            <meshStandardMaterial color={skinColor} />
          </mesh>
          {/* Hand */}
          <mesh ref={rightHandRef} position={[0, -0.38, 0]}>
            <boxGeometry args={[0.11, 0.13, 0.055]} />
            <meshStandardMaterial color={skinColor} />
          </mesh>
          {/* Fingers hint */}
          {[-0.04, -0.01, 0.02, 0.05].map((x, i) => (
            <mesh key={i} position={[x, -0.47, 0]}>
              <boxGeometry args={[0.02, 0.06, 0.045]} />
              <meshStandardMaterial color={skinColor} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main signing avatar component
// ─────────────────────────────────────────────────────────────────────────────
interface Props {
  isActive: boolean;
  transcript: string;
}

export default function SigningAvatar({ isActive, transcript }: Props) {
  const gesture = getGestureFromTranscript(transcript);

  return (
    <div className="w-full" style={{ height: 240 }}>
      <Canvas
        camera={{ position: [0, 0.5, 3.5], fov: 50 }}
        style={{ background: "hsl(186 72% 97%)" }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 5, 3]} intensity={1.0} />
        <directionalLight position={[-2, 2, -2]} intensity={0.3} />
        <pointLight position={[0, 3, 2]} intensity={0.4} color="#d4f5f5" />
        <AvatarBody gesture={isActive ? gesture : "idle"} isActive={isActive} />
      </Canvas>
    </div>
  );
}
