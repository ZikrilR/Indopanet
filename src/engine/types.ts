export type FlowUnits = 'LPS' | 'LPM' | 'MLD' | 'CMH' | 'CMD' | 'CFS' | 'GPM' | 'MGD' | 'IMGD' | 'AFD';
export type HeadlossFormula = 'H-W' | 'D-W' | 'C-M';
export type NodeType = 'junction' | 'reservoir' | 'tank';
export type LinkType = 'pipe' | 'pump' | 'valve';
export type ValveType = 'PRV' | 'PSV' | 'PBV' | 'FCV' | 'TCV' | 'GPV';
export type PipeStatus = 'Open' | 'Closed' | 'CV';
export type PumpModeType = '1-point' | '3-point' | 'constant-power' | 'custom-curve';
export type ChemicalSourceType = 'CONCEN' | 'MASS' | 'SETPOINT' | 'FLOWPACED';
export type PatternCategory = 'demand' | 'reservoir' | 'pump' | 'energy' | 'source';
export type ElevationUnit = 'm' | 'ft';
export type AssetSelectionItem = { kind: 'node' | 'link' | 'customer'; id: string };

export type BasemapStyle =
  | 'carto-light'
  | 'carto-dark'
  | 'osm'
  | 'satellite'
  | 'satellite-hybrid'
  | 'topo'
  | 'cad-grid';

export type MapTool =
  | 'select'
  | 'select-area'
  | 'trace'
  | 'junction'
  | 'reservoir'
  | 'tank'
  | 'pipe'
  | 'pump'
  | 'valve'
  | 'customer-point'
  | 'survey-polyline';

export type AreaSelectionMode = 'rectangle' | 'polygon' | 'freehand';
export type TraceMode = 'boundary' | 'upstream' | 'downstream';
export type SymbologyScaleScope = 'current-step' | 'all-steps';
export type ElevationSourceId = 'copernicus-open-meteo' | 'srtm-regional' | 'user-dem' | 'local-datum';

export interface CustomMapLayer {
  id: string;
  name: string;
  kind: 'xyz' | 'geojson';
  url?: string;
  geojson?: Record<string, unknown>;
  opacity: number;
  visible: boolean;
}

export interface UserDemLayerConfig {
  enabled: boolean;
  fileName?: string;
  unit: ElevationUnit;
  offsetM: number;
  width?: number;
  height?: number;
  bounds?: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  noDataValue?: number;
  values?: number[];
}

export type NodeColorBy =
  | 'none'
  | 'pressure'
  | 'head'
  | 'elevation'
  | 'demand'
  | 'actualDemand'
  | 'waterAge'
  | 'quality';

export type LinkColorBy =
  | 'none'
  | 'flow'
  | 'velocity'
  | 'unitHeadloss'
  | 'diameter'
  | 'roughness'
  | 'status';

export type NodeLabelBy =
  | 'none'
  | 'id'
  | 'elevation'
  | 'pressure'
  | 'head'
  | 'demand'
  | 'waterAge'
  | 'quality';

export type LinkLabelBy =
  | 'none'
  | 'id'
  | 'diameter'
  | 'length'
  | 'roughness'
  | 'flow'
  | 'velocity'
  | 'unitHeadloss'
  | 'status';

export type SymbologyRangeMode =
  | 'pretty'
  | 'quantile'
  | 'equal'
  | 'jenks'
  | 'manual'
  | 'continuous';

export type SymbologyPaletteMode = 'continuous' | 'diverging';
export type NodeSizeMode = 'uniform' | '1-20' | '2-14' | '4-24';

export type ColorRampId =
  | 'yl-gn-bu'
  | 'ice-teal'
  | 'epanet-jet'
  | 'viridis'
  | 'plasma'
  | 'amber-crimson'
  | 'diverging-rd-bu'
  | 'diverging-br-bg';

export type ZonePaletteId =
  | 'spectrum-10'
  | 'pastel-soft'
  | 'tableau-10'
  | 'ocean-emerald'
  | 'warm-terracotta';

export type ZoneColorBy = 'label' | 'none' | string;
export type ZoneLabelBy = 'none' | 'label' | string;

export interface SymbologyTheme {
  id: string;
  name: string;
  nodeColorBy: NodeColorBy;
  nodeRangeMode: SymbologyRangeMode;
  nodeRamp: ColorRampId;
  nodeClasses?: number;
  nodePaletteMode?: SymbologyPaletteMode;
  nodeReversed?: boolean;
  nodeManualBreaks?: number[];
  nodeManualColors?: string[];
  nodeSizeMode: NodeSizeMode;
  nodeLabelBy: NodeLabelBy;
  linkColorBy: LinkColorBy;
  linkRangeMode: SymbologyRangeMode;
  linkRamp: ColorRampId;
  linkClasses?: number;
  linkPaletteMode?: SymbologyPaletteMode;
  linkReversed?: boolean;
  linkManualBreaks?: number[];
  linkManualColors?: string[];
  linkLabelBy: LinkLabelBy;
}

export interface SensorObservation {
  id: string;
  assetKind: 'node' | 'link';
  assetId: string;
  metric: 'pressure' | 'flow' | 'head' | 'level';
  value: number;
  timestamp: string;
  series?: Array<{ timestamp: string; value: number }>;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface DemandCategory {
  id: string;
  baseDemand: number;
  patternId?: string;
  categoryName?: string;
}

export interface ChemicalSourceConfig {
  type: ChemicalSourceType;
  strength: number;
  patternId?: string;
}

export interface BaseNode {
  id: string;
  type: NodeType;
  lat: number;
  lng: number;
  elevation: number;
  enabled?: boolean;
  description?: string;
  tag?: string;
  initQuality?: number | null;
  chemicalSource?: ChemicalSourceConfig;
  customAttributes?: Record<string, string | number | null>;
}

export interface JunctionNode extends BaseNode {
  type: 'junction';
  baseDemand: number;
  patternId?: string;
  demandCategories?: DemandCategory[];
  emitterCoeff?: number | null;
}

export interface ReservoirNode extends BaseNode {
  type: 'reservoir';
  head: number;
  patternId?: string;
}

export interface TankNode extends BaseNode {
  type: 'tank';
  initLevel: number;
  minLevel: number;
  maxLevel: number;
  diameter: number;
  minVolume: number;
  volumeCurveId?: string;
  canOverflow?: boolean;
  mixingModel?: 'MIXED' | '2COMP' | 'FIFO' | 'LIFO';
  mixingFraction?: number;
  tankKBulk?: number | null;
}

export type NetworkNode = JunctionNode | ReservoirNode | TankNode;

export interface BaseLink {
  id: string;
  type: LinkType;
  fromNode: string;
  toNode: string;
  vertices: LatLngPoint[];
  enabled?: boolean;
  description?: string;
  tag?: string;
  customAttributes?: Record<string, string | number | null>;
}

export interface PipeLink extends BaseLink {
  type: 'pipe';
  length: number;
  diameter: number;
  roughness: number;
  minorLoss: number;
  status: PipeStatus;
  bulkCoeff?: number | null;
  wallCoeff?: number | null;
  installYear?: number | null;
  material?: string;
  leakArea?: number | null;
  leakExpansion?: number | null;
}

export interface PumpLink extends BaseLink {
  type: 'pump';
  pumpType?: PumpModeType;
  curveId?: string;
  power?: number | null;
  designFlow?: number;
  designHead?: number;
  shutoffHead?: number;
  maxFlow?: number;
  maxHead?: number;
  speed: number;
  patternId?: string;
  status: 'Open' | 'Closed';
  efficiency: number;
  efficiencyCurveId?: string;
  energyPrice?: number | null;
  energyPatternId?: string;
}

export interface ValveLink extends BaseLink {
  type: 'valve';
  valveType: ValveType;
  diameter: number;
  setting: number;
  curveId?: string;
  minorLoss: number;
  status: 'Active' | 'Open' | 'Closed';
}

export type NetworkLink = PipeLink | PumpLink | ValveLink;

export interface CustomerDemandItem {
  id: string;
  baseDemand: number; // stored in active flow unit or converted with l/d helper in UI
  demandLpd?: number; // optional explicit l/d for accurate customer demand input
  patternId?: string;
}

export type CustomerAllocationMethod =
  | 'nearest-pipe-split'
  | 'nearest-pipe-endpoint'
  | 'nearest-junction';

export type CustomerAllocationApplyMode =
  | 'link-customers'
  | 'junction-category'
  | 'junction-base-demand';

export interface CustomerAllocationSplit {
  nodeId: string;
  weight: number; // normalized fraction 0..1 summing to 1.0 across active splits
}

export interface CustomerPoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
  enabled?: boolean;
  baseDemand: number;
  patternId?: string;
  demandCategories?: CustomerDemandItem[];
  allocatedPipeId?: string;
  allocatedNodeId?: string;
  allocationSplits?: CustomerAllocationSplit[];
  allocationMethod?: CustomerAllocationMethod;
  allocationDistanceM?: number;
  buildingAreaM2?: number;
  buildingFloors?: number;
  zone?: string;
  customerNumber?: string;
  tariffClass?: string;
  monthlyUsageM3?: number;
  meterStatus?: string;
  customAttributes?: Record<string, string | number | null>;
}

export interface PipeLibraryItem {
  id: string;
  name: string;
  material: string;
  diameter: number;
  roughness: number;
  roughnessDW?: number;
  roughnessCM?: number;
  minRoughness?: number;
  installYear?: number | null;
  leakArea?: number | null;
  leakExpansion?: number | null;
}

export interface PumpLibraryItem {
  id: string;
  name: string;
  pumpType: PumpModeType;
  curveId?: string;
  powerKw?: number;
  shutoffHead?: number;
  designFlow?: number;
  designHead?: number;
  maxFlow?: number;
  maxHead?: number;
  efficiency: number;
  description: string;
}

export type CustomAttributeTarget =
  | 'all'
  | 'node'
  | 'link'
  | 'junction'
  | 'pipe'
  | 'pump'
  | 'valve'
  | 'reservoir'
  | 'tank'
  | 'customer-point';

export interface CustomAttributeDef {
  id: string;
  name: string;
  appliesTo: CustomAttributeTarget;
  type: 'text' | 'number';
  defaultValue: string | number | null;
  unit?: string;
  nullable?: boolean;
}

export interface Pattern {
  id: string;
  description: string;
  category?: PatternCategory;
  multipliers: number[];
}

export type CurveType = 'PUMP' | 'EFFICIENCY' | 'VOLUME' | 'HEADLOSS';

export interface CurvePoint {
  x: number;
  y: number;
}

export interface Curve {
  id: string;
  curveType: CurveType;
  description: string;
  points: CurvePoint[];
}

export interface ControlRule {
  id: string;
  enabled: boolean;
  text: string;
}

export interface SelectionSetRecord {
  id: string;
  name: string;
  items: Array<{ kind: 'node' | 'link' | 'customer'; id: string }>;
  createdAt: string;
}

export interface MapBookmark {
  id: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export interface ZonePolygon {
  id: string;
  name: string;
  color: string;
  coordinates: LatLngPoint[];
  rings?: LatLngPoint[][];
  attributes?: Record<string, string | number | null>;
}

export interface SimulationOptions {
  flowUnits: FlowUnits;
  pressureUnits?: 'm' | 'kPa' | 'psi';
  headlossFormula: HeadlossFormula;
  statusReport?: 'NO' | 'YES' | 'FULL';
  durationHours: number;
  hydraulicTimestepHours: number;
  patternTimestepHours: number;
  patternStartHours?: number;
  reportTimestepHours?: number;
  reportStartHours?: number;
  qualityTimestepHours?: number;
  ruleTimestepHours?: number;
  startClockTime?: string;
  defaultPatternId?: string;
  demandMultiplier: number;
  demandModel?: 'DDA' | 'PDA';
  minimumPressure?: number;
  requiredPressure?: number;
  pressureExponent?: number;
  emitterExponent?: number;
  backflowAllowed?: boolean;
  specificGravity: number;
  viscosity: number;
  trials: number;
  accuracy: number;
  unbalanced?: 'STOP' | 'CONTINUE';
  extraTrials?: number;
  maxHeadError?: number;
  maxFlowChange?: number;
  statusCheckFreq?: number;
  maxStatusCheck?: number;
  dampingLimit?: number;
  qualityType: 'NONE' | 'AGE' | 'CHEMICAL' | 'TRACE';
  chemicalName: string;
  massUnits?: 'mg/L' | 'ug/L';
  traceNodeId?: string;
  qualityTolerance?: number;
  bulkOrder?: number;
  wallOrder?: number;
  tankOrder?: number;
  defaultBulkCoeff: number;
  defaultWallCoeff: number;
  limitingPotential?: number;
  roughnessCorrelation?: number;
  diffusivity?: number;
  reportEnergy?: boolean;
  energyCostPerKwh: number;
  energyPricePatternId?: string;
  demandCharge?: number;
  pumpEfficiencyDefault: number;
  activeDemandScenarioId?: string;
  demandScenarioMode?: DemandScenarioMode;
  demandIncludeExtraCategories?: boolean;
  demandIncludeCustomerPoints?: boolean;
  demandCategoryMultipliers?: Record<string, number>;
}

export type DemandScenarioMode = 'base' | 'all' | 'custom';

export interface DemandScenarioItem {
  id: string;
  name: string;
  mode: DemandScenarioMode;
  globalMultiplier: number;
  includeExtraCategories: boolean;
  includeCustomerPoints: boolean;
  categoryMultipliers?: Record<string, number>;
  notes?: string;
  createdAt?: string;
}

export interface MapLabelItem {
  id: string;
  lat: number;
  lng: number;
  text: string;
  anchorNodeId?: string;
}

export interface HydraulicNetwork {
  id: string;
  name: string;
  description: string;
  nodes: Record<string, NetworkNode>;
  links: Record<string, NetworkLink>;
  patterns: Record<string, Pattern>;
  curves: Record<string, Curve>;
  controls: ControlRule[];
  rules?: ControlRule[];
  options: SimulationOptions;
  customerPoints?: Record<string, CustomerPoint>;
  pipeLibrary?: PipeLibraryItem[];
  pumpLibrary?: PumpLibraryItem[];
  customAttributes?: CustomAttributeDef[];
  selectionSets?: SelectionSetRecord[];
  bookmarks?: MapBookmark[];
  zones?: ZonePolygon[];
  mapLabels?: MapLabelItem[];
  demandScenarios?: DemandScenarioItem[];
  coordinateBounds?: {
    isSchematic: boolean;
    projectionStatus?: 'wgs84' | 'projected-converted' | 'schematic-grid';
    projectionNote?: string;
    preferredUtmZone?: string;
    displayCrs?: 'WGS84' | 'UTM';
    rawProjectedCoords?: {
      nodes: Record<string, { x: number; y: number }>;
      vertices: Record<string, Array<{ x: number; y: number }>>;
    };
  };
}

export interface NodeResult {
  head: number;
  pressure: number;
  demand: number;
  demandDeficit?: number;
  waterAge: number;
  quality: number;
  tankLevel?: number;
  tankPercent?: number;
}

export interface LinkResult {
  flow: number;
  velocity: number;
  unitHeadloss: number;
  headloss: number;
  frictionFactor: number;
  status: 'Open' | 'Closed' | 'Active' | 'CV-Closed';
  pumpPowerKw?: number;
  pumpEfficiency?: number;
}

export interface TimestepResult {
  timeHours: number;
  timeLabel: string;
  nodes: Record<string, NodeResult>;
  links: Record<string, LinkResult>;
  totalDemand: number;
  totalSupply: number;
  minPressure: number;
  maxPressure: number;
  avgPressure: number;
  maxVelocity: number;
  totalPumpKw: number;
  converged: boolean;
  iterations: number;
  maxHeadError: number;
}

export interface SimulationSummary {
  minPressure: number;
  minPressureNodeId: string;
  maxPressure: number;
  maxPressureNodeId: string;
  maxVelocity: number;
  maxVelocityLinkId: string;
  totalDemandPeak: number;
  totalPumpEnergyKwh: number;
  dailyEnergyCost: number;
  negativePressureNodes: string[];
  convergedAllSteps: boolean;
}

export interface SimulationDiagnosticItem {
  code: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  message: string;
  suggestion: string;
  assetIds: string[];
  rawLine?: string;
}

export interface SimulationResult {
  timesteps: TimestepResult[];
  summary: SimulationSummary;
  warnings: string[];
  diagnostics?: SimulationDiagnosticItem[];
  computeTimeMs: number;
  engineUsed: 'epanet-wasm';
  hasErrors?: boolean;
  reportText: string;
}

export interface FireFlowNodeResult {
  nodeId: string;
  staticPressure: number;
  maxFireFlow: number;
  residualPressure: number;
  limitingNodeId: string;
  limitingPressure: number;
  passed: boolean;
}

export interface ValveCriticalityResult {
  targetLinkId: string;
  targetLabel: string;
  isolatedNodeIds: string[];
  isolatedLinkIds: string[];
  affectedCustomerIds: string[];
  unservedDemand: number;
  percentDemandLost: number;
  severity: 'Rendah' | 'Sedang' | 'Tinggi';
}

export interface CalibrationComparisonRow {
  observationId: string;
  assetKind: 'node' | 'link';
  assetId: string;
  metric: 'pressure' | 'flow' | 'head' | 'level';
  observed: number;
  simulated: number;
  residual: number;
}

export interface CalibrationSuggestion {
  id: string;
  assetKind: 'pipe' | 'network';
  assetId: string;
  parameter: 'roughness' | 'demandMultiplier';
  label: string;
  currentValue: number;
  suggestedValue: number;
  reason: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface CalibrationAnalysis {
  comparisons: CalibrationComparisonRow[];
  mae: number;
  rmse: number;
  correlationR2: number;
  suggestions: CalibrationSuggestion[];
}

export interface LocalProjectRecord {
  id: string;
  name: string;
  description: string;
  basemap: BasemapStyle;
  flowUnits: FlowUnits;
  headlossFormula: HeadlossFormula;
  nodeCount: number;
  linkCount: number;
  inpContent: string;
  gisOverlayGeoJson?: string;
  fileName?: string;
  updatedAt?: string;
}

export interface ScenarioRecord {
  id: string;
  name: string;
  notes: string;
  demandMultiplier: number;
  inpContent: string;
  projectSnapshotJson?: string;
  createdAt: string;
  summary?: SimulationSummary;
}

export interface ReviewIssue {
  id: string;
  category: 'orphan' | 'proximity' | 'crossing' | 'connectivity' | 'attribute';
  severity: 'error' | 'warning';
  title: string;
  detail: string;
  assetKind?: 'node' | 'link' | 'customer';
  assetId?: string;
  secondaryAssetId?: string;
  lat?: number;
  lng?: number;
}

export interface NetworkReviewReport {
  orphans: ReviewIssue[];
  proximity: ReviewIssue[];
  crossingPipes: ReviewIssue[];
  disconnectedSubnets: ReviewIssue[];
  attributeIssues: ReviewIssue[];
  checkedAt: string;
}

export type SrColumnKey =
  | 'id'
  | 'label'
  | 'customerNumber'
  | 'tariffClass'
  | 'monthlyUsageM3'
  | 'baseDemand'
  | 'allocatedNodeId'
  | 'allocatedPipeId'
  | 'zone'
  | 'coords';

export interface CustomerAllocationRule {
  id: string;
  maxDiameterMm: number;
  maxDistanceM: number;
  enabled: boolean;
}
