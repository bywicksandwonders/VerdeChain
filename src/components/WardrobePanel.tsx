import React from 'react';
import { Dices, RotateCcw } from 'lucide-react';
import { ps1Audio } from '../audio/ps1Audio';
import {
  DEFAULT_APPEARANCE,
  EYE_STYLE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  FEMININE_HAIR_STYLES,
  GENDER_OPTIONS,
  GLASSES_OPTIONS,
  HAIR_COLORS,
  HAIR_OR_HAT_OPTIONS,
  MASCULINE_HAIR_STYLES,
  OUTFIT_COLORS,
  randomizeAppearance,
  SKIN_TONES,
} from '../data/appearance';
import { CharacterAppearance, Gender } from '../types/game';
import { CharacterPreviewCanvas } from './CharacterPreviewCanvas';

interface WardrobePanelProps {
  appearance: CharacterAppearance;
  onChange: (next: CharacterAppearance) => void;
}

export const WardrobePanel: React.FC<WardrobePanelProps> = ({ appearance, onChange }) => {
  const isFemale = appearance.gender === 'female';
  const orderedHairIds = isFemale ? FEMININE_HAIR_STYLES : MASCULINE_HAIR_STYLES;
  const hairOptions = [
    ...orderedHairIds
      .map((id) => HAIR_OR_HAT_OPTIONS.find((o) => o.id === id))
      .filter((o): o is (typeof HAIR_OR_HAT_OPTIONS)[number] => Boolean(o)),
    ...HAIR_OR_HAT_OPTIONS.filter((o) => !orderedHairIds.includes(o.id)),
  ];

  const updateField = <K extends keyof CharacterAppearance>(
    key: K,
    value: CharacterAppearance[K]
  ) => {
    ps1Audio.playClick();
    onChange({ ...appearance, [key]: value });
  };

  const handleGenderChange = (gender: Gender) => {
    ps1Audio.playClick();
    const nextHair =
      gender === 'female' && (appearance.hairOrHat === 'buzz' || appearance.hairOrHat === 'short_hair')
        ? 'long_waves'
        : gender === 'male' &&
          (appearance.hairOrHat === 'long_waves' || appearance.hairOrHat === 'bob_cut')
        ? 'beanie'
        : appearance.hairOrHat;
    onChange({
      ...appearance,
      gender,
      hairOrHat: nextHair,
      facialHair: gender === 'female' ? 'none' : appearance.facialHair,
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      {/* Left: 3D Turntable + Quick Actions */}
      <div className="md:col-span-5 space-y-2.5 min-w-0">
        <CharacterPreviewCanvas appearance={appearance} />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              ps1Audio.playClick();
              onChange(randomizeAppearance(appearance.gender));
            }}
            className="py-2 px-2.5 rounded-lg bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Dices className="w-3.5 h-3.5 shrink-0" />
            <span>Randomize</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              ps1Audio.playClick();
              onChange({
                ...DEFAULT_APPEARANCE,
                gender: appearance.gender,
                hairOrHat: isFemale ? 'long_waves' : DEFAULT_APPEARANCE.hairOrHat,
                facialHair: isFemale ? 'none' : DEFAULT_APPEARANCE.facialHair,
              });
            }}
            className="py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Right: Facial Features & Outfit Controls */}
      <div className="md:col-span-7 space-y-3 min-w-0">
        {/* Gender / Body Profile */}
        <div className="p-2.5 rounded-lg border border-slate-800 bg-[#151a24] flex items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-200">Character Frame</div>
          <div className="grid grid-cols-2 gap-1.5 w-44">
            {GENDER_OPTIONS.map((opt) => {
              const active = (appearance.gender || 'male') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleGenderChange(opt.id);
                  }}
                  className={`px-2.5 py-1.5 rounded text-[11px] font-semibold transition-colors ${
                    active
                      ? opt.id === 'female'
                        ? 'bg-purple-600 text-white'
                        : 'bg-[#345D9D] text-white'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Skin Tone */}
        <div className="p-2.5 rounded-lg border border-slate-800 bg-[#151a24] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-200">Skin Tone</span>
            <span className="text-[11px] font-mono text-slate-400 truncate">
              {SKIN_TONES.find((t) => t.hex === appearance.skinTone)?.label || 'Custom'}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {SKIN_TONES.map((tone) => {
              const active = appearance.skinTone === tone.hex;
              return (
                <button
                  key={tone.hex}
                  type="button"
                  title={tone.label}
                  aria-label={`Skin tone ${tone.label}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    updateField('skinTone', tone.hex);
                  }}
                  className={`w-7 h-7 rounded-md border-2 transition-transform ${
                    active
                      ? 'border-emerald-400 scale-110 shadow-md'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                  style={{ backgroundColor: tone.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Hair / Hat Style + Color */}
        <div className="p-2.5 rounded-lg border border-slate-800 bg-[#151a24] space-y-2.5">
          <div className="text-xs font-semibold text-slate-200">Hair & Headwear</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {hairOptions.map((opt) => {
              const active = appearance.hairOrHat === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    updateField('hairOrHat', opt.id);
                  }}
                  className={`px-2 py-1.5 rounded text-[11px] font-medium truncate transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 flex-wrap">
            <span className="text-[11px] text-slate-400">Hair / Hat Color</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {HAIR_COLORS.map((col) => {
                const active = appearance.hairColor === col.hex;
                return (
                  <button
                    key={col.hex}
                    type="button"
                    title={col.label}
                    aria-label={`Hair color ${col.label}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updateField('hairColor', col.hex);
                    }}
                    className={`w-6 h-6 rounded border-2 transition-transform ${
                      active
                        ? 'border-emerald-400 scale-110'
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    style={{ backgroundColor: col.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Eyes & Facial Hair */}
        <div className={`grid grid-cols-1 ${isFemale ? '' : 'sm:grid-cols-2'} gap-2.5`}>
          <div className="p-2.5 rounded-lg border border-slate-800 bg-[#151a24] space-y-2 min-w-0">
            <div className="text-xs font-semibold text-slate-200">Eyes & Brows</div>
            <div className="grid grid-cols-2 gap-1.5">
              {EYE_STYLE_OPTIONS.map((opt) => {
                const active = appearance.eyeStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updateField('eyeStyle', opt.id);
                    }}
                    className={`px-2 py-1.5 rounded text-[11px] font-medium truncate transition-colors ${
                      active
                        ? 'bg-[#345D9D] text-white'
                        : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {!isFemale && (
            <div className="p-2.5 rounded-lg border border-slate-800 bg-[#151a24] space-y-2 min-w-0">
              <div className="text-xs font-semibold text-slate-200">Facial Hair</div>
              <div className="grid grid-cols-2 gap-1.5">
                {FACIAL_HAIR_OPTIONS.map((opt) => {
                  const active = appearance.facialHair === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        updateField('facialHair', opt.id);
                      }}
                      className={`px-2 py-1.5 rounded text-[11px] font-medium truncate transition-colors ${
                        active
                          ? 'bg-[#345D9D] text-white'
                          : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Eyewear & Outfit Jacket Color */}
        <div className="p-2.5 rounded-lg border border-slate-800 bg-[#151a24] space-y-2.5">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-200">Eyewear</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {GLASSES_OPTIONS.map((opt) => {
                const active = appearance.glasses === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updateField('glasses', opt.id);
                    }}
                    className={`px-2 py-1.5 rounded text-[11px] font-medium truncate transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 flex-wrap">
            <span className="text-xs font-semibold text-slate-200">Jacket Color</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {OUTFIT_COLORS.map((col) => {
                const active = appearance.outfitColor === col.hex;
                return (
                  <button
                    key={col.hex}
                    type="button"
                    title={col.label}
                    aria-label={`Jacket color ${col.label}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updateField('outfitColor', col.hex);
                    }}
                    className={`w-6 h-6 rounded border-2 transition-transform ${
                      active
                        ? 'border-emerald-400 scale-110'
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    style={{ backgroundColor: col.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
