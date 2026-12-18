import React from 'react';

export type HydraulicSymbolType =
  | 'junction'
  | 'reservoir'
  | 'tank'
  | 'pipe'
  | 'pump'
  | 'valve';

export interface HydraulicIconProps {
  className?: string;
}

/**
 * Junction (Simpul Pertemuan): central node ring with 4 orthogonal conduit stubs.
 */
export const JunctionIcon: React.FC<HydraulicIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="12" cy="12" r="3.5" />
    <path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21" />
  </svg>
);

/**
 * Reservoir (Sumber Reservoir): open-top hydraulic basin with wavy water surface.
 */
export const ReservoirIcon: React.FC<HydraulicIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M4 5.5v12.5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V5.5" />
    <path d="M4.2 10.8c1.9-1.3 3.4-1.3 5.2 0s3.3 1.3 5.2 0 3.3-1.3 5.2 0" />
    <path d="M8 15h8" />
  </svg>
);

/**
 * Tank (Tangki): elevated storage tank on braced support legs with water level wave.
 */
export const TankIcon: React.FC<HydraulicIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <rect x="5.5" y="4" width="13" height="8" rx="1.5" />
    <path d="M5.7 8.4c2-.9 4.1.9 6.3 0s4.2-.9 6.3 0" />
    <path d="M8 12l-2 8M16 12l2 8M6.8 16.5h10.4" />
  </svg>
);

/**
 * Pipe (Pipa): dual-wall pipeline conduit connecting two end nodes with center flange.
 */
export const PipeIcon: React.FC<HydraulicIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="4.8" cy="12" r="2.2" />
    <circle cx="19.2" cy="12" r="2.2" />
    <path d="M7 9.8h10M7 14.2h10M12 8.2v7.6" />
  </svg>
);

/**
 * Pump (Pompa): ISO/EPANET centrifugal pump volute with tangential discharge & flow arrow.
 */
export const PumpIcon: React.FC<HydraulicIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="10.5" cy="13.5" r="6.2" />
    <path d="M10.5 7.3H19.5v3.2h-3.6" />
    <path d="M9 10.7l4.6 2.8-4.6 2.8z" />
  </svg>
);

/**
 * Valve (Katup): opposing-triangle control valve body with stem and handwheel actuator.
 */
export const ValveIcon: React.FC<HydraulicIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M4 9l8 5.2L4 19.5V9zM20 9l-8 5.2 8 5.3V9z" />
    <path d="M12 14.2V6M8.2 6h7.6" />
  </svg>
);

export const HydraulicAssetIcon: React.FC<{
  assetType: HydraulicSymbolType;
  className?: string;
}> = ({ assetType, className = 'w-4 h-4' }) => {
  switch (assetType) {
    case 'junction':
      return <JunctionIcon className={className} />;
    case 'reservoir':
      return <ReservoirIcon className={className} />;
    case 'tank':
      return <TankIcon className={className} />;
    case 'pipe':
      return <PipeIcon className={className} />;
    case 'pump':
      return <PumpIcon className={className} />;
    case 'valve':
      return <ValveIcon className={className} />;
  }
};
