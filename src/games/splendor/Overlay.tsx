import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {Callout, countUp, Label3D, SectionHeader, StepBadge, Subtitles, THEME} from '../../explainer/overlays/Overlays';
import {sceneAt, Timeline} from '../../explainer/timeline';
import {CARD_T, TOKEN_H} from '../../explainer/three/pieces';
import {Choreo, SEAT_POS, deckPos, slotPos} from './choreo';
import {BANK_X, bankZ, COINS, GEM_COLOR, GEM_NAME, NOBLE_Z, nobleX, PLAYER_NOBLE_POS, PLAYER_TOKEN_Z, playerTokenX, RESERVED_POS, TABLEAU_Z, tableauX} from './data';

const Check: React.FC<{size?: number; color?: string}> = ({size = 34, color = '#1f9d6b'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="12" fill={color} />
    <path d="M6.5 12.5l3.5 3.5 7.5-8" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Dot: React.FC<{color: string; size?: number}> = ({color, size = 26}) => (
  <span style={{display: 'inline-block', width: size, height: size, borderRadius: size, background: color, border: '3px solid rgba(255,255,255,0.8)'}} />
);

/** Etiqueta pequeña tipo "nota" (p. ej. "Más adelante en la partida…"). */
const Tag: React.FC<{frame: number; from: number; to: number; text: string; top?: number}> = ({frame, from, to, text, top = 215}) => {
  if (frame < from || frame > to) return null;
  const o = Math.min(interpolate(frame, [from, from + 8], [0, 1], {extrapolateRight: 'clamp'}), interpolate(frame, [to - 8, to], [1, 0], {extrapolateLeft: 'clamp'}));
  return (
    <AbsoluteFill style={{alignItems: 'center', pointerEvents: 'none'}}>
      <div style={{marginTop: top, fontFamily: THEME.font, fontWeight: 700, fontStyle: 'italic', fontSize: 36, color: '#dfe6ff', opacity: o, background: 'rgba(255,255,255,0.08)', padding: '10px 26px', borderRadius: 30}}>{text}</div>
    </AbsoluteFill>
  );
};

type Props = {timeline: Timeline; choreo: Choreo; frame: number; showSubtitles: boolean};

export const SplendorOverlay: React.FC<Props> = ({timeline, choreo, frame, showSubtitles}) => {
  const {scene, local} = sceneAt(timeline, frame);
  const {T, shots} = choreo;
  const L = (p: Omit<React.ComponentProps<typeof Label3D>, 'shots' | 'frame'>) => <Label3D {...p} shots={shots} frame={frame} />;
  const w = choreo.worldAt(frame);
  const tokens = COINS.reduce((a, c) => a + Math.max(0, w.player[c]), 0);
  const over = tokens > 10;

  return (
    <AbsoluteFill>
      <SectionHeader timeline={timeline} frame={frame} scene={scene} local={local} hideOn={['hook']} />

      {/* 1. Gancho */}
      <Callout frame={frame} from={T('hook', 0.05)} to={T('hook', 1) - 2} top={300} sub="EN 1 MINUTO">
        <span style={{letterSpacing: 10}}>SPLENDOR</span>
      </Callout>

      {/* 2. Qué es */}
      <Callout frame={frame} from={T('que_es', 0.15)} to={T('que_es', 1) - 2} top={240} sub="Estrategia · comerciantes de gemas">
        <span style={{fontSize: 80}}>2 – 4 JUGADORES</span>
      </Callout>
      {SEAT_POS.map((p, i) => L({point: [p[0], 0.12, p[2]], text: `J${i + 1}`, from: T('que_es', 0.3 + i * 0.1), to: T('que_es', 1) - 2, offset: [0, -70], size: 30}))}

      {/* 3. Objetivo */}
      <Callout frame={frame} from={T('objetivo', 0.08)} to={T('objetivo', 1) - 2} top={260} sub="PUNTOS DE PRESTIGIO">
        <span style={{fontSize: 190}}>{countUp(frame, T('objetivo', 0.15), T('objetivo', 0.6), 0, 15)}</span>
      </Callout>

      {/* 4. Fichas */}
      {COINS.map((c, i) =>
        L({
          point: [BANK_X, TOKEN_H * 7, bankZ(i)],
          text: GEM_NAME[c],
          from: T('fichas', 0.1 + i * 0.13),
          to: T('fichas', 1) - 2,
          offset: [-250, -30],
          color: c === 'oro' ? '#ffd36b' : '#ffffff',
          size: 34,
          icon: <Dot color={GEM_COLOR[c].fill} />,
        }),
      )}

      {/* 5. Cartas y nobles */}
      {([1, 2, 3] as const).map((lv, i) =>
        L({point: deckPos(lv), text: `Nivel ${['I', 'II', 'III'][lv - 1]}`, from: T('cartas', 0.08 + i * 0.2), to: T('cartas', 0.95), offset: [-40, -120], size: 34}),
      )}
      {L({point: [nobleX(1.5), 0.01, NOBLE_Z], text: 'Nobles · +3 puntos', from: T('cartas', 0.72), to: T('cartas', 1) - 1, offset: [0, -170], color: '#ffd36b', size: 38})}

      {/* 6–9. Acciones */}
      <StepBadge frame={frame} from={T('accion1', 0.02)} to={T('accion1', 1) - 1} step="1 / 4" title="3 fichas distintas" />
      <StepBadge frame={frame} from={T('accion2', 0.02)} to={T('accion2', 1) - 1} step="2 / 4" title="2 fichas iguales" />
      <StepBadge frame={frame} from={T('accion3', 0.02)} to={T('accion3', 1) - 1} step="3 / 4" title="Reservar + oro" />
      <StepBadge frame={frame} from={T('accion4', 0.02)} to={T('accion4', 1) - 1} step="4 / 4" title="Comprar una carta" />
      <Tag frame={frame} from={T('accion1', 0.02)} to={T('accion1', 0.35)} text="Solo UNA acción por turno" top={340} />
      {L({point: [BANK_X, TOKEN_H * 7, bankZ(1)], text: 'Pila con 4 o más', from: T('accion2', 0.12), to: T('accion2', 1) - 2, offset: [-240, -90], size: 34, icon: <Check />})}
      {L({point: RESERVED_POS, text: 'Reservada', from: T('accion3', 0.55), to: T('accion3', 1) - 2, offset: [-40, -150], size: 34})}
      {L({point: [playerTokenX('oro'), TOKEN_H, PLAYER_TOKEN_Z], text: '+1 oro', from: T('accion3', 0.72), to: T('accion3', 1) - 2, offset: [-40, -120], color: '#ffd36b', size: 36})}
      {L({point: slotPos(1, 0), text: 'Costo: 2 zafiros + 1 esmeralda', from: T('accion4', 0.06), to: T('accion4', 0.55), offset: [0, -190], size: 32})}
      {L({point: [tableauX('rojo'), CARD_T, TABLEAU_Z], text: '¡Comprada!', from: T('accion4', 0.8), to: T('accion4', 1) - 1, offset: [200, -60], color: '#9be7c4', size: 34})}

      {/* 10. Bonos */}
      {L({point: [tableauX('rojo'), CARD_T, TABLEAU_Z - 0.06], text: 'Gema permanente', from: T('bonos', 0.06), to: T('bonos', 0.95), offset: [230, -40], color: '#ff9aa8', size: 36})}
      {L({point: slotPos(2, 1), text: '−1 rubí de descuento', from: T('bonos', 0.42), to: T('bonos', 0.95), offset: [40, -170], color: '#ff9aa8', size: 34})}
      {L({point: [slotPos(3, 2)[0] - 0.04, 0.06, slotPos(3, 2)[2] - 0.06], text: 'Puntos', from: T('bonos', 0.66), to: T('bonos', 1) - 1, offset: [120, -110], color: '#ffd36b', size: 36})}

      {/* 11. Nobles */}
      <Tag frame={frame} from={T('nobles', 0.0)} to={T('nobles', 0.3)} text="Más adelante en la partida…" top={215} />
      {L({point: [nobleX(0), 0.01, NOBLE_Z], text: 'Pide 3 + 3 + 3', from: T('nobles', 0.32), to: T('nobles', 0.58), offset: [140, -140], color: '#ffd36b', size: 34, icon: <Check />})}
      <Callout frame={frame} from={T('nobles', 0.8)} to={T('nobles', 1) - 1} top={330} sub="¡Automático!">
        +3
      </Callout>
      {L({point: PLAYER_NOBLE_POS, text: 'Noble', from: T('nobles', 0.85), to: T('nobles', 1) - 1, offset: [0, -120], color: '#ffd36b', size: 30})}

      {/* 12. Límite de fichas */}
      <Tag frame={frame} from={T('limite', 0.0)} to={T('limite', 0.25)} text="Más adelante en la partida…" top={215} />
      <Callout frame={frame} from={T('limite', 0.05)} to={T('limite', 1) - 2} top={300} sub={over ? 'Te pasaste: devuelve 1' : 'Máximo en mano'} accent={over ? '#ff6b6b' : THEME.accent}>
        <span style={{fontSize: 150}}>{Math.round(tokens)} / 10</span>
      </Callout>

      {/* 13. Fin */}
      <Callout frame={frame} from={T('fin', 0.02)} to={T('fin', 0.3)} top={300} sub="¡Alguien llegó a 15!">
        <span style={{fontSize: 170}}>15</span>
      </Callout>
      <Callout frame={frame} from={T('fin', 0.32)} to={T('fin', 0.78)} top={300} sub="Todos juegan el mismo número de turnos">
        <span style={{fontSize: 74}}>SE TERMINA LA RONDA</span>
      </Callout>
      <Callout frame={frame} from={T('fin', 0.8)} to={T('fin', 1) - 1} top={300} sub="Gana quien tenga más puntos">
        <span style={{fontSize: 96}}>¡GANADOR!</span>
      </Callout>
      {SEAT_POS.map((p, i) => L({point: [p[0], 0.12, p[2]], text: `J${i + 1}`, from: T('fin', 0.3 + i * 0.12), to: T('fin', 1) - 2, offset: [0, -70], size: 30, icon: <Check size={28} />}))}

      {/* 14. Cierre */}
      <Callout frame={frame} from={T('cierre', 0.05)} to={timeline.total + 10} top={330} sub="Ya sabes jugar SPLENDOR">
        ¡LISTO!
      </Callout>
      {frame >= T('cierre', 0.2) ? (
        <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 70}}>
          <div style={{fontFamily: THEME.font, fontWeight: 500, fontSize: 24, color: 'rgba(255,255,255,0.55)', textAlign: 'center', opacity: interpolate(frame, [T('cierre', 0.2), T('cierre', 0.35)], [0, 1], {extrapolateRight: 'clamp'})}}>
            Splendor es una marca de Space Cowboys. Video explicativo no oficial.
          </div>
        </AbsoluteFill>
      ) : null}

      {showSubtitles ? <Subtitles scene={scene} local={local} /> : null}
    </AbsoluteFill>
  );
};
