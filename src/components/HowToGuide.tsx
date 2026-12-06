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
      'Explore the expanded 6-block low-poly 3D neighborhood in first-person or third-person, steer past police alert circles, and defend yourself against Hollow Veil hitmen.',
    steps: [
      {
        heading: 'Walk, Sprint, Jump & Toggle 1P / 3P Camera [V]',
        body: 'Desktop: WASD / Arrow keys + Shift to sprint, and Space to jump over curbs, stairs, and parked cars. Mobile: Push the bottom-left thumb stick to walk, push it to the outer rim to auto-sprint (RUN), and tap JUMP to leap. Press V (or tap 1P/3P) anytime to toggle First-Person vs Third-Person view.',
      },
      {
        heading: 'Stay Armed & Defend the Block ([F] or SHOOT)',
        body: 'As you rebuild your hometown, Hollow Veil cult hitmen spawn on the streets to hunt you. Aim your crosshair and press F (or tap SHOOT on mobile) to fire your equipped sidearm. Upgrade firearms and heal with Trauma Medkits in Supply Drop -> Armory. Hitting 0 HP sends you to Mercy Clinic minus your Carry Bag.',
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
        heading: 'Police Proximity Radius & Direct Bribes (1d, 3d, or 7d)',
        body: 'Patrolling cops detect Carry Bag contraband inside a set proximity circle and flash a red ! above their heads. Walk up to an officer to pay a 1-day, 3-day, or 7-day LTC bribe—paid officers turn sky-blue on your map.',
      },
      {
        heading: 'Tactical Map [M], Carry Bag [B] & Purple Beacon',
        body: 'Tap the radar or Map (M) to pan/zoom the 6-block Tactical Map. Your position is marked with a vibrant purple beacon, and all grow-op sites are marked with pot-leaf icons. Press B for Carry Bag, P for Phone, and Esc for Pause.',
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
    title: 'Carry Bag [B], Buyer Shifts & Direct Sales',
    icon: Coins,
    summary:
      'Pack finished stock from your Growhouse Vault into your 6-slot Carry Bag and hit buyers during their peak Day or Night shifts.',
    steps: [
      {
        heading: 'Growhouse Vault vs 6-Slot Carry Bag [B]',
        body: 'Finished product stays safe inside your Shared Growhouse Vault. Step inside any unlocked growhouse and open Carry Bag [B] (or Processing Bench) to pack up to 6 carry slots (25g flower/oil or 15 edibles per slot) before heading out to sell.',
      },
      {
        heading: '24-Hour Day & Night Shift Multipliers (+15%)',
        body: 'A full day runs on a 24h clock (06:00 AM start). Daytime buyers (Dante & Harbor Syndicate) pay +15% during 05:00 AM–08:00 PM; Night buyers (Vespera & Atelier) pay +15% from 08:00 PM–05:00 AM while night patrols move faster.',
      },
      {
        heading: 'Empty Bag = Clean Patrol Scans',
        body: 'Patrols only detect contraband carried inside your 6-slot Carry Bag (unless Heat hits 60%+). If an officer closes in, you can drop bag slots anytime or return stock to your Vault indoors.',
      },
    ],
  },
  {
    id: 'property',
    shortTitle: '05 · Multi-Site Ops',
    title: 'Childhood House & 12 Rentable Grow Sites',
    icon: Building2,
    summary:
      'Start inside your 2-bay childhood house at 208 Maple Rowhouse, then lease additional basements, abandoned subways, and 2F/3F lofts—all running simultaneously.',
    steps: [
      {
        heading: 'Begin at 208 Maple Rowhouse (2 Starter Bays)',
        body: 'You start inside your childhood rowhouse with 1.50 LTC and 2 rent-free grow bays. Plant both Northern Brick pots, dry and trim your first harvest so Dante texts you to meet near Iron & Brass Surplus, then walk up to any "FOR LEASE" door (or pin GPS via Phone [P] -> Leases) to sign new ops in person.',
      },
      {
        heading: '3 Distinct Options Across All 4 Price Tiers',
        body: 'Each tier offers 3 distinct locations: descend subway stairs into buried transit stations for maximum Stealth, climb exterior steel stairs onto 2F/3F stacked lofts and penthouses for extra bays, or lease convenient street-level units right at their doors.',
      },
      {
        heading: 'Shared Vault & Per-Site Hardware/Crew',
        body: 'Every site keeps its own plants, drying racks, hardware upgrades, and crew running in real time, while finished product flows into your Shared Growhouse Vault ready for quick sales.',
      },
    ],
  },
  {
    id: 'civic',
    shortTitle: '06 · City & LTC',
    title: 'Upgrading 7 Civic Landmarks, 17 Storefronts & Street Works',
    icon: Landmark,
    summary:
      'Acquire signed storefronts, build Parks, Libraries, Schools, Fire Halls, Hospitals, Apartments & Precincts from Lv.1 to Lv.3, and fund street infrastructure at city kiosks.',
    steps: [
      {
        heading: 'Walk Up & Purchase Every Property On-Site',
        body: 'Phone [P] and your PC let you scout listings and drop GPS pins, but every deed, lease, renovation, and civic contract must be signed physically at the building, storefront, or sidewalk kiosk—walk up and press E or Click.',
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
