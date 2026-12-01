import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  Coins,
  FlaskConical,
  Landmark,
  Navigation,
  Sprout,
} from 'lucide-react';

interface HowToGuideProps {
  compact?: boolean;
}

type GuideSectionId =
  | 'basics'
  | 'growing'
  | 'processing'
  | 'selling'
  | 'property'
  | 'civic';

interface GuideSection {
  id: GuideSectionId;
  shortTitle: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  steps: Array<{ heading: string; body: string }>;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'basics',
    shortTitle: '01 · Controls',
    title: '1st / 3rd Person View, Look & 6-Block District',
    icon: Navigation,
    summary:
      'Explore the expanded 6-block low-poly 3D neighborhood in first-person or third-person, read building signage, and dodge patrolling police cones.',
    steps: [
      {
        heading: 'Walk, Sprint & Toggle 1P / 3P Camera [V]',
        body: 'Desktop: WASD / Arrow keys + Shift to sprint. Mobile: Push the bottom-left thumb stick to walk, or push it to the outer rim to auto-sprint (RUN). Press V (or tap 1P/3P) anytime to toggle First-Person vs Third-Person view.',
      },
      {
        heading: 'Look & Camera Rotation (Mouse or Touch Swipe)',
        body: 'Desktop: Click the viewport for FPS mouse look (Esc releases) or drag anytime. Mobile: Swipe anywhere on the open right/center screen with your right thumb to look around smoothly while walking.',
      },
      {
        heading: 'Aim Crosshair & Act (Click / E / Tap ACT)',
        body: 'Point at any grow bay, bench, PC, doorway, buyer, civic lot, or signed storefront and press E, Click, tap directly on the object in 3D, or press the mobile ACT button.',
      },
      {
        heading: 'Bribe Patrolling Officers Directly (E / Tap / ACT)',
        body: 'Walk up to any patrolling police officer on the street and interact to slip them LTC hush money. Paid-off officers turn sky-blue on your map, lower city heat by 18%, and ignore you for 2 days.',
      },
      {
        heading: 'Tactical Map [M], District Tasks & Street Radar',
        body: 'Tap the radar (or press M) to open the 6-block Tactical District Map with sectors and GPS waypoints. After your first sale, your HUD swaps to collapsible District Tasks with bonus LTC & Heat perks. Press P / Phone button for Phone and Esc / Pause for Pause.',
      },
    ],
  },
  {
    id: 'growing',
    shortTitle: '02 · Growing',
    title: 'Planting, One-Time Watering & Strains',
    icon: Sprout,
    summary:
      'Step inside your rented facility and cultivate cannabis bays with minimal busywork.',
    steps: [
      {
        heading: 'Order Pots, Soil & Seeds',
        body: 'Open Phone (P) -> Supply Drop (or your Workstation PC inside the room) to order Grow Pots, Living Coco-Loam Soil, and cultivar seeds in LTC.',
      },
      {
        heading: 'Four-Step Bay Setup',
        body: 'Keep the Smart tool selected and Click / press E on a bay to: (1) Place Pot -> (2) Fill Soil -> (3) Plant Seed -> (4) Water once.',
      },
      {
        heading: 'Water Once Per Grow',
        body: 'Watering a newly planted seedling once to 100% carries it all the way to harvest without repetitive re-watering. Upgrading to Drip Irrigation or Hydro waters every planted bay automatically.',
      },
      {
        heading: 'Switch Strains Anytime',
        body: 'Inside the grow room, click the "Strain: ..." switcher button right above the dock (even while controls are hidden) to cycle cultivars before planting.',
      },
    ],
  },
  {
    id: 'processing',
    shortTitle: '03 · Processing',
    title: 'Drying, Trimming, Curing & Extracts',
    icon: FlaskConical,
    summary:
      'Turn harvested wet buds into Dried Flower, Cured Top-Shelf, Rosin Oil, and Artisanal Edibles.',
    steps: [
      {
        heading: 'Hang & Trim Wet Buds',
        body: 'Harvest ready colas, then use the Processing & Extraction Bench (Click / E) to hang wet bud on the rack. Once dry, trim it into Dried Flower plus bonus Sugar Trim.',
      },
      {
        heading: 'Cure for +55% Margin',
        body: 'Install the UV-Glass Curing Jar Rack in Supply Drop -> Gear to convert Dried Flower into high-value Cured Top-Shelf.',
      },
      {
        heading: 'Press Rosin Oil & Bake Edibles',
        body: 'Buy the Hydraulic Rosin Press to turn leftover Sugar Trim into solventless Oil, or install the Infusion Kitchen to craft high-margin Edibles.',
      },
    ],
  },
  {
    id: 'selling',
    shortTitle: '04 · Direct Sales',
    title: 'Instant Direct Sales to Buyers',
    icon: Coins,
    summary:
      'Skip waiting on contracts—sell any flower, cured jar, rosin oil, or edible directly whenever you want.',
    steps: [
      {
        heading: 'Sell Anything Anytime (Direct Route)',
        body: 'Open Phone [P] -> Encrypted -> select an unlocked buyer (Dante is unlocked from Day 1) -> use "Direct Drop · Sell Any Stash Now" to sell Dried Flower, Cured Flower, Rosin Oil, or Edibles immediately for peer-to-peer LTC.',
      },
      {
        heading: 'Walk Up to Street Distributors',
        body: 'Each buyer also hangs out at a marked alley spot across the 6-block neighborhood—walk up and press E or Click to open their direct counter right away.',
      },
      {
        heading: 'Watch Police Sightlines While Carrying',
        body: 'Carrying packaged stash outside makes patrolling police cones turn amber/red. Keep Heat down with carbon scrubbers, storefronts, and Metro Precinct payroll upgrades.',
      },
    ],
  },
  {
    id: 'property',
    shortTitle: '05 · Multi-Site Ops',
    title: 'Owning Multiple Grow Sites Simultaneously',
    icon: Building2,
    summary:
      'Lease new facilities across the city without losing older rooms—run all 4 grow operations at once.',
    steps: [
      {
        heading: 'Open Leases (Phone, PC, or Any Locked Door)',
        body: 'Walk up to any leasable facility doorway on the street or open Phone [P] -> Leases to unlock additional properties with LTC deposits.',
      },
      {
        heading: 'All Sites Run Concurrently',
        body: 'Tier 1: Sub-Level Basement (4 bays, 1 crew) -> Tier 2: Backroom Lockup (8 bays, 2 crew, unlocks Vespera Club) -> Tier 3: Suburban Warehouse (12 bays, 4 crew, unlocks Harbor Syndicate) -> Tier 4: Hydroponic Bunker (16 bays, 6 crew, unlocks Atelier Net).',
      },
      {
        heading: 'Shared Stash & Per-Site Hardware/Crew',
        body: 'Every site keeps its own plants, drying racks, hardware upgrades, and crew running in real time, while seeds, soil, pots, and finished product flow through one shared empire stash.',
      },
    ],
  },
  {
    id: 'civic',
    shortTitle: '06 · City & LTC',
    title: 'Upgrading 7 Civic Landmarks, 9 Shops & Precinct Cover',
    icon: Landmark,
    summary:
      'Buy 9 signed storefronts, build and expand Parks, Libraries, Schools, Fire Halls, Hospitals, Apartments & Precincts from Lv.1 to Lv.3, and cut police Heat.',
    steps: [
      {
        heading: 'Walk Up & Upgrade Every Signed Building & Civic Lot',
        body: 'Walk up to any of the 25 interactive properties—all 9 storefronts, 7 civic landmarks (Park, Public Library, School, Fire Station, Police Precinct, Hospital, Apartments), and 9 building exteriors—and press E or Click to buy or upgrade from Lv.1 to Lv.3.',
      },
      {
        heading: 'Metro Precinct & District Tasks Lower Heat',
        body: 'Funding Metro Community Precinct puts enforcement on your civic payroll—dropping Heat by -16 / -28 / -42, cutting patrol suspicion and bribe costs, and raising the Raid Threshold. Completing District Tasks unlocks extra LTC and permanent Heat perks.',
      },
      {
        heading: 'Trace Every LTC in ChainFlow & Electrum',
        body: 'All wallets and transactions are an authentic local SPV simulation (no real-world LTC keys or bank accounts). Inspect UTXOs in Electrum-LTC and downstream spending ripples in ChainFlow.',
      },
    ],
  },
];

export const HowToGuide: React.FC<HowToGuideProps> = ({ compact = false }) => {
  const [activeId, setActiveId] = useState<GuideSectionId>('basics');
  const active = GUIDE_SECTIONS.find((s) => s.id === activeId) || GUIDE_SECTIONS[0];
  const ActiveIcon = active.icon;

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      {!compact && (
        <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5 truncate">
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">Field Guide & Directions</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Controls, cultivation, property tiers, selling & city economy
            </div>
          </div>
        </div>
      )}

      {/* Section Switcher */}
      <div className="px-3 py-2 border-b border-slate-800 bg-[#131720] flex items-center gap-1.5 flex-wrap shrink-0">
        {GUIDE_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const isSel = sec.id === activeId;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveId(sec.id)}
              className={`px-2.5 py-1.5 rounded text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isSel
                  ? 'bg-[#345D9D] text-white'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{sec.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-3.5 space-y-3">
        <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24] space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <ActiveIcon className="w-4 h-4 shrink-0" />
            <span>{active.title}</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">{active.summary}</p>
        </div>

        <div className="space-y-2">
          {active.steps.map((step, idx) => (
            <div
              key={step.heading}
              className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                <span className="font-mono tabular-nums text-[11px] text-blue-400">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{step.heading}</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
