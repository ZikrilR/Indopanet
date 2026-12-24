export type Language = 'id' | 'en';

export interface TranslationSchema {
  appName: string;
  tagline: string;
  copyright: string;
  common: {
    save: string;
    saveAs: string;
    cancel: string;
    close: string;
    apply: string;
    add: string;
    delete: string;
    edit: string;
    duplicate: string;
    reset: string;
    search: string;
    run: string;
    stop: string;
    export: string;
    import: string;
    yes: string;
    no: string;
    enabled: string;
    disabled: string;
    active: string;
    inactive: string;
    open: string;
    closed: string;
    cv: string;
    none: string;
    back: string;
    next: string;
    finish: string;
    preview: string;
    loading: string;
    all: string;
    selectedOnly: string;
    noData: string;
    confirmDelete: string;
  };
  menu: {
    file: string;
    newProject: string;
    newEmptyProject: string;
    newFromGis: string;
    newFromInp: string;
    openProject: string;
    saveLocal: string;
    saveAs: string;
    importGroup: string;
    importCustomerPoints: string;
    importZones: string;
    importSensorData: string;
    exportGroup: string;
    exportInp: string;
    exportScenarioAsProject: string;
    exportAssetData: string;
    exportSimResults: string;
    recentFiles: string;
    localDrafts: string;
    georeferenceInp: string;
    installPwaApp: string;
    language: string;
    aboutLicense: string;
  };
  toolbar: {
    undo: string;
    redo: string;
    operationalData: string;
    patterns: string;
    curves: string;
    pumpLibrary: string;
    controls: string;
    pipeLibrary: string;
    customAttributes: string;
    allocateCustomers: string;
    tablesAndCharts: string;
    elevationSources: string;
    simulate: string;
    stopSimulation: string;
    simSettings: string;
    simReport: string;
    searchAssetShortcut: string;
    darkMode: string;
    lightMode: string;
  };
  mapTools: {
    select: string;
    selectArea: string;
    selectAreaRect: string;
    selectAreaPolygon: string;
    selectAreaFreehand: string;
    trace: string;
    traceBoundary: string;
    traceUpstream: string;
    traceDownstream: string;
    junction: string;
    reservoir: string;
    tank: string;
    pipe: string;
    pump: string;
    valve: string;
    junctionTip: string;
    reservoirTip: string;
    tankTip: string;
    pipeTip: string;
    pumpTip: string;
    valveTip: string;
    customerPoint: string;
    surveyPolyline: string;
    citySearchPlaceholder: string;
    citySearchNoResult: string;
    cursorElevation: string;
    elevationSourceDem: string;
    elevationSourceUser: string;
    elevationUnavailable: string;
    autoElevation: string;
    autoSplitTip: string;
    chainedDrawTip: string;
  };
  leftPanel: {
    collections: string;
    networkReview: string;
    modelChecks: string;
    scenarios: string;
    selectionSets: string;
    bookmarks: string;
    zones: string;
    addBookmark: string;
    saveSelectionSet: string;
    orphanAssets: string;
    proximityChecks: string;
    crossingPipes: string;
    connectivityTrace: string;
    modelAttributes: string;
    runReview: string;
    noIssuesFound: string;
  };
  rightPanel: {
    assetTab: string;
    mapTab: string;
    noAssetSelected: string;
    multiAssetTitle: string;
    bulkEditTitle: string;
    activeTopology: string;
    activeTopologyDesc: string;
    modelAttributes: string;
    demands: string;
    demandCategories: string;
    addDemandCategory: string;
    head: string;
    energy: string;
    waterQuality: string;
    initialQuality: string;
    chemicalSource: string;
    sourceType: string;
    sourceStrength: string;
    sourcePattern: string;
    leakage: string;
    leakArea: string;
    leakExpansion: string;
    tankModel: string;
    canOverflow: string;
    mixingModel: string;
    pumpCurveSection: string;
    pumpType: string;
    pumpCurve1Point: string;
    pumpCurve3Point: string;
    pumpConstantPower: string;
    pumpCustomCurve: string;
    simResults: string;
    customAttributesSection: string;
    actionsSection: string;
    reverseLink: string;
    redrawPipe: string;
    splitPipe: string;
    connectReconnect: string;
    disconnect: string;
    mergeJunctions: string;
    zoomTo: string;
    pinAsset: string;
    openGraph: string;
    deleteAsset: string;
    symbology: string;
    theme: string;
    nodeSymbology: string;
    linkSymbology: string;
    zoneSymbology: string;
    colorBy: string;
    rangeMode: string;
    ramp: string;
    classesCount: string;
    paletteMode: string;
    paletteContinuous: string;
    paletteDiverging: string;
    reverseColors: string;
    sizeMode: string;
    labelBy: string;
    layers: string;
    basemap: string;
    showBasemap: string;
    showCustomerPoints: string;
    showZones: string;
    showFlowArrows: string;
    userDemTitle: string;
    uploadUserDem: string;
    demOffset: string;
    demUnit: string;
  };
  classification: {
    pretty: string;
    quantile: string;
    equal: string;
    jenks: string;
    manual: string;
    continuous: string;
  };
  operational: {
    patternsTitle: string;
    patternsDesc: string;
    patternCategory: string;
    catDemand: string;
    catReservoir: string;
    catPump: string;
    catEnergy: string;
    catSource: string;
    curvesTitle: string;
    curvesDesc: string;
    invalidCurveBanner: string;
    pumpLibTitle: string;
    pumpLibDesc: string;
    controlsTitle: string;
    controlsBanner: string;
    simpleControls: string;
    ruleControls: string;
    pipeLibTitle: string;
    pipeLibDesc: string;
    customAttrsTitle: string;
    customAttrsDesc: string;
  };
  customerPoints: {
    noneFoundTitle: string;
    noneFoundDesc: string;
    importNow: string;
    wizardTitle: string;
    stepFile: string;
    stepMapping: string;
    stepDemands: string;
    allocationTitle: string;
    scopeTitle: string;
    rulesTitle: string;
    maxDiameter: string;
    maxDistance: string;
    addRule: string;
    executeAllocation: string;
    allocatedCount: string;
    disconnectedNote: string;
  };
  simulation: {
    running: string;
    completed: string;
    aborted: string;
    failed: string;
    engineLabel: string;
    settingsTitle: string;
    tabTimes: string;
    tabDemand: string;
    tabHydraulics: string;
    tabQuality: string;
    tabEnergy: string;
    demandModel: string;
    ddaLabel: string;
    pdaLabel: string;
    reportTitle: string;
    summarySection: string;
    diagnosticsSection: string;
    rawReportSection: string;
    noWarnings: string;
    errors: {
      noNetworkTitle: string;
      noNetworkMsg: string;
      noNetworkFix: string;
      noSourceTitle: string;
      noSourceMsg: string;
      noSourceFix: string;
      negativePressureTitle: string;
      negativePressureMsg: string;
      negativePressureFix: string;
      disconnectedTitle: string;
      disconnectedMsg: string;
      disconnectedFix: string;
      unbalancedTitle: string;
      unbalancedMsg: string;
      unbalancedFix: string;
      pumpHeadTitle: string;
      pumpHeadMsg: string;
      pumpHeadFix: string;
      invalidCurveTitle: string;
      invalidCurveMsg: string;
      invalidCurveFix: string;
      genericWarnTitle: string;
      genericWarnFix: string;
    };
  };
  bottomPanel: {
    tables: string;
    hglProfile: string;
    timeSeries: string;
    fireFlow: string;
    criticality: string;
    calibration: string;
    scripts: string;
    scenarios: string;
    selectInMap: string;
    bulkEditHint: string;
    sensorUploadTitle: string;
    hglTerrainLabel: string;
  };
  georef: {
    title: string;
    subtitle: string;
    modeManual: string;
    modeSinglePoint: string;
    modeDualPoint: string;
    applyTransform: string;
  };
  errorBoundary: {
    title: string;
    defaultMessage: string;
    reloadApp: string;
    resetAutosave: string;
  };
  loadingScreen: {
    ariaLabel: string;
    logoAlt: string;
  };
  helpChrome: {
    ariaLabel: string;
    title: string;
    pwaMode: string;
    webMode: string;
    subtitle: string;
    tocButton: string;
    closeAria: string;
    searchPlaceholder: string;
    clearSearchAria: string;
    navAria: string;
    tocItem: string;
    noResults: string;
    tocEyebrow: string;
    tocHeading: string;
    tocIntro: string;
    showingCountPrefix: string;
    showingCountSuffix: string;
    moduleBadge: string;
    moduleBadgePlural: string;
    openGuide: string;
    stepsCount: string;
    slidesCount: string;
    entriesCount: string;
    menuPathLabel: string;
    part1Title: string;
    whenToOpen: string;
    problemSolved: string;
    finalResult: string;
    part2Title: string;
    clickActionLabel: string;
    systemResponseLabel: string;
    part3Title: string;
    part3Subtitle: string;
    entriesSuffix: string;
    colName: string;
    colTypeStatus: string;
    colExampleEffect: string;
    realExampleLabel: string;
    systemEffectLabel: string;
    optionsCompareLabel: string;
    meaningBehaviorLabel: string;
    whenToChooseLabel: string;
    part4Title: string;
    whyHappensLabel: string;
    quickFixLabel: string;
    fieldTipsTitle: string;
    backToToc: string;
    backToFullToc: string;
    hideMarkers: string;
    showMarkers: string;
    closeZoomAria: string;
    prevSlideAria: string;
    nextSlideAria: string;
    zoomSlideAria: string;
    toggleModulesLabel: string;
    downloadPdfBtn: string;
    downloadingPdf: string;
    pdfReadyToast: string;
    pdfErrorToast: string;
  };
  aiAgent: {
    ariaLabel: string;
    title: string;
    strictScopeLabel: string;
    localCoreBadge: string;
    activeProviderPrefix: string;
    configBtnTitle: string;
    configPanelTitle: string;
    configPanelDesc: string;
    localKeyGuide: string;
    preferredProviderLabel: string;
    providerAuto: string;
    providerGemini: string;
    providerGroq: string;
    providerOpenRouter: string;
    providerCustom: string;
    geminiKeyLabel: string;
    groqKeyLabel: string;
    openRouterKeyLabel: string;
    customEndpointLabel: string;
    customModelLabel: string;
    customKeyLabel: string;
    saveConfigBtn: string;
    clearConfigBtn: string;
    savedNotice: string;
    statusProcessing: string;
    statusAutoSwitch: string;
    errorNonJsonHtml: string;
    errorNonJsonType: string;
    errorEmptyJson: string;
    errorInvalidJson: string;
    errorAllFailed: string;
    errorRequestFailed: string;
    requestCanceled: string;
    clearChat: string;
    closeAgent: string;
    welcomeTitle: string;
    welcomeDesc: string;
    suggestedCommands: string;
    quickPrompt1: string;
    quickPrompt2: string;
    quickPrompt3: string;
    quickPrompt4: string;
    executedTools: string;
    inputAria: string;
    inputPlaceholder: string;
    sendLabel: string;
    sendAria: string;
    stopAria: string;
    feedbackHelpful: string;
    feedbackRetry: string;
    feedbackSavedThanks: string;
    feedbackRetryingPrompt: string;
  };
  mascot: {
    name: string;
    widgetTitle: string;
    widgetAria: string;
    statusWorking: string;
    statusReady: string;
    statusAlert: string;
    statusSad: string;
    statusIdleTag: string;
    loadingDefault: string;
    successDefault: string;
    errorDefault: string;
    sadDefault: string;
    idleTip1: string;
    idleTip2: string;
    idleTip3: string;
    idleTip4: string;
  };
}

export const ID_TRANSLATIONS: TranslationSchema = {
  appName: 'Indopanet',
  tagline: 'Simulasi Hidrolika & Kualitas Air Jaringan Air Minum Indonesia',
  copyright: 'Copyright © ZeecDev (Lisensi MIT Open Source)',
  common: {
    save: 'Simpan',
    saveAs: 'Simpan sebagai...',
    cancel: 'Batal',
    close: 'Tutup',
    apply: 'Terapkan',
    add: 'Tambah',
    delete: 'Hapus',
    edit: 'Ubah',
    duplicate: 'Duplikat',
    reset: 'Atur Ulang',
    search: 'Cari',
    run: 'Jalankan',
    stop: 'Hentikan',
    export: 'Ekspor',
    import: 'Impor',
    yes: 'Ya',
    no: 'Tidak',
    enabled: 'Aktif',
    disabled: 'Nonaktif',
    active: 'Aktif',
    inactive: 'Nonaktif',
    open: 'Terbuka (Open)',
    closed: 'Tertutup (Closed)',
    cv: 'Katup Searah (CV)',
    none: 'Tidak Ada',
    back: 'Kembali',
    next: 'Lanjut',
    finish: 'Selesai',
    preview: 'Pratinjau',
    loading: 'Memuat...',
    all: 'Semua',
    selectedOnly: 'Hanya Aset Terpilih',
    noData: 'Belum ada data',
    confirmDelete: 'Hapus item terpilih?',
  },
  menu: {
    file: 'Berkas',
    newProject: 'Proyek baru',
    newEmptyProject: 'Proyek kosong',
    newFromGis: 'Dari data GIS',
    newFromInp: 'Dari EPANET INP',
    openProject: 'Buka',
    saveLocal: 'Simpan',
    saveAs: 'Simpan sebagai...',
    importGroup: 'Impor',
    importCustomerPoints: 'Titik pelanggan',
    importZones: 'Zona',
    importSensorData: 'Data sensor',
    exportGroup: 'Ekspor',
    exportInp: 'EPANET INP',
    exportScenarioAsProject: 'Skenario sebagai proyek',
    exportAssetData: 'Data aset (GeoJSON / SHP)',
    exportSimResults: 'Hasil simulasi (CSV / XLSX)',
    recentFiles: 'Terbaru',
    localDrafts: 'Manajer Proyek Lokal',
    georeferenceInp: 'Georeferensi Model (.inp)',
    installPwaApp: 'Instal Aplikasi (PWA)',
    language: 'Bahasa: Indonesia',
    aboutLicense: 'Tentang & Lisensi (© ZeecDev)',
  },
  toolbar: {
    undo: 'Urungkan (Ctrl+Z)',
    redo: 'Ulangi (Ctrl+Y)',
    operationalData: 'Data Operasional',
    patterns: 'Pola Waktu',
    curves: 'Kurva',
    pumpLibrary: 'Pustaka Pompa',
    controls: 'Kontrol Operasi',
    pipeLibrary: 'Pustaka Pipa',
    customAttributes: 'Atribut Kustom',
    allocateCustomers: 'Alokasi Titik Pelanggan',
    tablesAndCharts: 'Tabel & Grafik',
    elevationSources: 'Sumber Elevasi (DEM)',
    simulate: 'Simulasikan',
    stopSimulation: 'Hentikan Simulasi',
    simSettings: 'Pengaturan Simulasi',
    simReport: 'Laporan Simulasi',
    searchAssetShortcut: 'Cari Aset (Ctrl+K)',
    darkMode: 'Mode Gelap',
    lightMode: 'Mode Terang',
  },
  mapTools: {
    select: 'Pilih (Esc)',
    selectArea: 'Pilih Area',
    selectAreaRect: 'Pilih Kotak',
    selectAreaPolygon: 'Pilih Poligon',
    selectAreaFreehand: 'Pilih Bebas (Freehand)',
    trace: 'Telusuri Jaringan',
    traceBoundary: 'Telusuri Zona Batas (DMA)',
    traceUpstream: 'Telusuri Hulu (Upstream)',
    traceDownstream: 'Telusuri Hilir (Downstream)',
    junction: 'Junction',
    reservoir: 'Reservoir',
    tank: 'Tangki (Tank)',
    pipe: 'Pipa (Pipe)',
    pump: 'Pompa (Pump)',
    valve: 'Katup (Valve)',
    junctionTip: 'Tambah simpul titik pertemuan & kebutuhan air (2)',
    reservoirTip: 'Tambah sumber air dengan tinggi tekan tetap (3)',
    tankTip: 'Tambah tangki penampung berkapasitas & level air (4)',
    pipeTip: 'Gambar pipa distribusi penghubung antar-simpul (5)',
    pumpTip: 'Pasang pompa pendorong antar-simpul (6)',
    valveTip: 'Pasang katup pengatur tekanan/debit PRV/PSV/FCV (7)',
    customerPoint: 'Titik Pelanggan',
    surveyPolyline: 'Ukur Jarak / Elevasi',
    citySearchPlaceholder: 'Cari Lokasi / Wilayah',
    citySearchNoResult: 'Lokasi tidak ditemukan di Indonesia',
    cursorElevation: 'Elevasi DEM',
    elevationSourceDem: 'DEM Nasional',
    elevationSourceUser: 'DEM Pengguna',
    elevationUnavailable: 'N/A',
    autoElevation: 'Auto-Elevasi Node',
    autoSplitTip: 'Tahan Shift untuk nonaktifkan auto-split pipa',
    chainedDrawTip: 'Tahan Ctrl untuk menggambar pipa berantai',
  },
  leftPanel: {
    collections: 'Koleksi',
    networkReview: 'Tinjauan Jaringan',
    modelChecks: 'Pemeriksaan Model',
    scenarios: 'Skenario',
    selectionSets: 'Set Seleksi',
    bookmarks: 'Penanda Peta (Bookmarks)',
    zones: 'Zona DMA',
    addBookmark: 'Simpan Tampilan Peta',
    saveSelectionSet: 'Simpan Pilihan Saat Ini',
    orphanAssets: 'Aset Terisolasi (Orphan)',
    proximityChecks: 'Pemeriksaan Kedekatan (Proximity)',
    crossingPipes: 'Persilangan Pipa',
    connectivityTrace: 'Konektivitas Sumber',
    modelAttributes: 'Atribut Model',
    runReview: 'Periksa Jaringan Sekarang',
    noIssuesFound: 'Tidak ada masalah ditemukan pada kategori ini.',
  },
  rightPanel: {
    assetTab: 'Aset',
    mapTab: 'Peta & Simbologi',
    noAssetSelected: 'Klik elemen di peta (Junction, Pipa, Tangki, Pompa, Katup, atau Titik Pelanggan) untuk melihat & mengubah properti.',
    multiAssetTitle: 'Beberapa Aset Dipilih',
    bulkEditTitle: 'Edit Massal Aset Terpilih',
    activeTopology: 'Topologi Aktif',
    activeTopologyDesc: 'Sertakan elemen ini dalam kalkulasi simulasi EPANET 2.2',
    modelAttributes: 'Atribut Model',
    demands: 'Kebutuhan Air (Demands)',
    demandCategories: 'Kategori Demand',
    addDemandCategory: 'Tambah Kategori Demand',
    head: 'Tinggi Tekan (Head)',
    energy: 'Energi & Efisiensi',
    waterQuality: 'Kualitas Air',
    initialQuality: 'Kualitas Awal',
    chemicalSource: 'Sumber Injeksi Kimia',
    sourceType: 'Tipe Sumber',
    sourceStrength: 'Kekuatan / Konsentrasi',
    sourcePattern: 'Pola Sumber',
    leakage: 'Kebocoran Pipa (Leakage)',
    leakArea: 'Area Kebocoran (mm²/100m)',
    leakExpansion: 'Ekspansi Kebocoran (mm²/m)',
    tankModel: 'Model Pencampuran & Geometri Tangki',
    canOverflow: 'Tangki dapat meluap (Overflow)',
    mixingModel: 'Model Pencampuran',
    pumpCurveSection: 'Definisi Kurva & Daya Pompa',
    pumpType: 'Mode Pompa',
    pumpCurve1Point: 'Kurva 1-Titik (Design Q, H)',
    pumpCurve3Point: 'Kurva 3-Titik (Shutoff, Design, Max)',
    pumpConstantPower: 'Daya Konstan (Constant Power)',
    pumpCustomCurve: 'Kurva Kustom (Pump Curve)',
    simResults: 'Hasil Simulasi',
    customAttributesSection: 'Atribut Kustom',
    actionsSection: 'Aksi Aset',
    reverseLink: 'Balik Arah',
    redrawPipe: 'Gambar Ulang',
    splitPipe: 'Belah Pipa',
    connectReconnect: 'Sambungkan / Reconnect',
    disconnect: 'Putuskan Sambungan',
    mergeJunctions: 'Gabung Junction',
    zoomTo: 'Fokus ke Peta',
    pinAsset: 'Sematkan',
    openGraph: 'Grafik Waktu',
    deleteAsset: 'Hapus Aset',
    symbology: 'Simbologi',
    theme: 'Tema',
    nodeSymbology: 'Simbologi Node',
    linkSymbology: 'Simbologi Tautan',
    zoneSymbology: 'Simbologi Zona',
    colorBy: 'Warna berdasarkan',
    rangeMode: 'Rentang / Klasifikasi',
    ramp: 'Ramp Warna',
    classesCount: 'Jumlah Kelas',
    paletteMode: 'Mode Palet',
    paletteContinuous: 'Berlanjut (Continuous)',
    paletteDiverging: 'Menyimpang (Diverging)',
    reverseColors: 'Balik Urutan Warna',
    sizeMode: 'Ukuran Node',
    labelBy: 'Label berdasarkan',
    layers: 'Lapisan Peta (Layers)',
    basemap: 'Peta Dasar',
    showBasemap: 'Tampilkan Peta Dasar',
    showCustomerPoints: 'Tampilkan Titik Pelanggan',
    showZones: 'Tampilkan Poligon Zona',
    showFlowArrows: 'Tampilkan Panah Arah Aliran',
    userDemTitle: 'DEM Kustom Pengguna (.asc / .xyz / .csv)',
    uploadUserDem: 'Unggah Berkas DEM',
    demOffset: 'Offset Elevasi',
    demUnit: 'Satuan DEM',
  },
  classification: {
    pretty: 'Jeda Cantik (Pretty Breaks)',
    quantile: 'Kuantil (Equal Count)',
    equal: 'Interval Sama (Equal Intervals)',
    jenks: 'Natural Breaks (Jenks)',
    manual: 'Jeda Manual (Manual Breaks)',
    continuous: 'Gradasi Berlanjut',
  },
  operational: {
    patternsTitle: 'Pola Waktu (Patterns)',
    patternsDesc: 'Atur pengali waktu per langkah Pattern Timestep untuk demand, head reservoir, kecepatan pompa, harga energi, dan injeksi kimia.',
    patternCategory: 'Kategori Pola',
    catDemand: 'Demand',
    catReservoir: 'Head Reservoir',
    catPump: 'Kecepatan Pompa',
    catEnergy: 'Tarif Energi',
    catSource: 'Sumber Kualitas Air',
    curvesTitle: 'Kurva Hidrolika (Curves)',
    curvesDesc: 'Kelola kurva Pompa (H-Q), Efisiensi, Volume Tangki, dan Headloss Katup.',
    invalidCurveBanner: 'Kurva tidak valid: kurva pompa harus memiliki debit menaik dan head menurun secara monotonik.',
    pumpLibTitle: 'Pustaka Pompa (Pump Library)',
    pumpLibDesc: 'Definisi unit pompa standar untuk cepat diterapkan ke jaringan.',
    controlsTitle: 'Kontrol Operasi & Aturan (Controls)',
    controlsBanner: 'Pastikan ID node/link dan format sintaks sesuai standar EPANET 2.2. Gunakan Simple Controls untuk logika ambang sederhana atau Rule-Based Controls untuk kondisi majemuk IF/AND/THEN/ELSE.',
    simpleControls: 'Kontrol Sederhana (Simple)',
    ruleControls: 'Kontrol Berbasis Aturan (Rules)',
    pipeLibTitle: 'Pustaka Pipa (Pipe Library)',
    pipeLibDesc: 'Standar material, diameter, tahun pasang, kekasaran, dan koefisien kebocoran yang sinkron dengan aset pipa.',
    customAttrsTitle: 'Atribut Kustom (Custom Attributes)',
    customAttrsDesc: 'Tambahkan kolom atribut bebas (teks/angka, dapat bernilai null) ke tipe aset pilihan.',
  },
  customerPoints: {
    noneFoundTitle: 'Belum Ada Titik Pelanggan',
    noneFoundDesc: 'Belum ada titik pelanggan (Customer Points) di model saat ini. Impor titik pelanggan dari GeoJSON, Shapefile, DXF, atau CSV terlebih dahulu untuk mengalokasikannya ke pipa dan junction.',
    importNow: 'Impor Titik Pelanggan',
    wizardTitle: 'Wizard Impor Titik Pelanggan',
    stepFile: '1. Pilih Berkas (GeoJSON / SHP / DXF / CSV)',
    stepMapping: '2. Pemetaan Kolom Data',
    stepDemands: '3. Konfigurasi Demand (l/d) & Pola',
    allocationTitle: 'Alokasi Titik Pelanggan ke Jaringan',
    scopeTitle: 'Cakupan Aset Pipa',
    rulesTitle: 'Aturan Alokasi Berurutan (Diameter & Jarak Maks)',
    maxDiameter: 'Diameter Maks (mm)',
    maxDistance: 'Jarak Maks (m)',
    addRule: 'Tambah Aturan',
    executeAllocation: 'Jalankan Alokasi',
    allocatedCount: 'Titik Pelanggan Teralokasi',
    disconnectedNote: 'Catatan: Menghapus pipa hanya memutuskan sambungan titik pelanggan, tidak menghapus titik pelanggan.',
  },
  simulation: {
    running: 'Menjalankan mesin EPANET 2.2 WASM...',
    completed: 'Simulasi EPANET 2.2 WASM selesai.',
    aborted: 'Simulasi dihentikan oleh pengguna.',
    failed: 'Simulasi gagal diselesaikan.',
    engineLabel: 'EPANET 2.2 WebAssembly (OWA Resmi)',
    settingsTitle: 'Pengaturan Simulasi EPANET 2.2',
    tabTimes: 'Waktu (Times)',
    tabDemand: 'Model Demand (DDA / PDA)',
    tabHydraulics: 'Hidrolika',
    tabQuality: 'Kualitas Air',
    tabEnergy: 'Energi',
    demandModel: 'Model Permintaan',
    ddaLabel: 'DDA — Demand Driven Analysis',
    pdaLabel: 'PDA — Pressure Driven Analysis',
    reportTitle: 'Laporan Simulasi & Diagnostik EPANET 2.2',
    summarySection: 'Ringkasan Kinerja Jaringan',
    diagnosticsSection: 'Diagnostik & Penjelasan Error',
    rawReportSection: 'Laporan Teks Resmi EPANET (.rpt)',
    noWarnings: 'Seluruh langkah waktu konvergen sempurna tanpa peringatan hidrolika.',
    errors: {
      noNetworkTitle: 'Jaringan Masih Kosong',
      noNetworkMsg: 'Belum ada node atau link untuk disimulasikan.',
      noNetworkFix: 'Tambahkan minimal 1 Reservoir/Tangki dan 1 Junction yang dihubungkan oleh Pipa.',
      noSourceTitle: 'Tidak Ada Sumber Tekanan (Reservoir / Tangki)',
      noSourceMsg: 'EPANET memerlukan minimal satu Reservoir atau Tangki sebagai referensi tinggi tekan (Head).',
      noSourceFix: 'Tambahkan elemen Reservoir atau Tangki lalu sambungkan ke jaringan.',
      negativePressureTitle: 'Tekanan Negatif Terdeteksi',
      negativePressureMsg: 'Sebagian junction mengalami tekanan di bawah 0 sehingga suplai air tidak realistis pada mode DDA.',
      negativePressureFix: 'Periksa elevasi junction, tingkatkan head pompa/reservoir, perbesar diameter pipa hulu, atau aktifkan mode PDA.',
      disconnectedTitle: 'Node / Sub-Jaringan Terputus dari Sumber',
      disconnectedMsg: 'Satu atau lebih node tidak memiliki jalur aktif menuju Reservoir atau Tangki.',
      disconnectedFix: 'Buka katup/pipa tertutup atau sambungkan node terisolasi melalui menu Tinjauan Jaringan.',
      unbalancedTitle: 'Sistem Hidrolika Tidak Konvergen (Unbalanced)',
      unbalancedMsg: 'Iterasi solver EPANET 2.2 mencapai batas tanpa menemukan keseimbangan head/debit.',
      unbalancedFix: 'Periksa pipa/katup tertutup yang saling bertentangan, kurva pompa tidak valid, atau naikkan batas Trials.',
      pumpHeadTitle: 'Pompa Tidak Mampu Memenuhi Head / Melebihi Kapasitas',
      pumpHeadMsg: 'Pompa beroperasi pada titik shutoff (debit nol) atau melebihi aliran maksimum kurva.',
      pumpHeadFix: 'Periksa arah sambungan pompa (From → To) dan pastikan head desain kurva melebihi beda elevasi.',
      invalidCurveTitle: 'Definisi Kurva Tidak Valid',
      invalidCurveMsg: 'Kurva pompa atau volume tidak memenuhi syarat monotonik EPANET 2.2.',
      invalidCurveFix: 'Buka Data Operasional → Curves dan pastikan debit menaik dengan head menurun.',
      genericWarnTitle: 'Peringatan Simulasi EPANET',
      genericWarnFix: 'Periksa rincian laporan .rpt dan lakukan validasi lewat Tinjauan Jaringan.',
    },
  },
  bottomPanel: {
    tables: 'Tabel Data',
    hglProfile: 'Profil HGL',
    timeSeries: 'Grafik Waktu',
    fireFlow: 'Aliran Kebakaran (Fire Flow)',
    criticality: 'Kekritisan Katup',
    calibration: 'Kalibrasi & Sensor',
    scripts: 'Skrip Otomasi',
    scenarios: 'Perbandingan Skenario',
    selectInMap: 'Pilih di Peta',
    bulkEditHint: 'Klik baris atau pilih di peta untuk penyuntingan cepat',
    sensorUploadTitle: 'Impor Data Sensor (.csv / .json / .zip)',
    hglTerrainLabel: 'Profil Elevasi Tanah (DEM)',
  },
  georef: {
    title: 'Georeferensi Model EPANET (.inp)',
    subtitle: 'Sejajarkan koordinat model skematik / lokal ke peta nyata Indonesia menggunakan geser/skala/rotasi manual atau titik kontrol.',
    modeManual: 'Manual (Geser · Skala · Rotasi)',
    modeSinglePoint: 'Titik Kontrol Tunggal (1 Titik + Skala)',
    modeDualPoint: 'Dua Titik Kontrol (2 Titik Presisi)',
    applyTransform: 'Terapkan Georeferensi ke Peta',
  },
  errorBoundary: {
    title: 'Pemulihan Sesi Indopanet',
    defaultMessage: 'Terjadi kesalahan pada aplikasi Indopanet.',
    reloadApp: 'Muat Ulang Aplikasi',
    resetAutosave: 'Reset Autosave & Muat Ulang',
  },
  loadingScreen: {
    ariaLabel: 'Memuat Indopanet',
    logoAlt: 'Logo Indopanet',
  },
  helpChrome: {
    ariaLabel: 'help.indopanet — Panduan Praktis Pengguna',
    title: 'help.indopanet — Buku Pegangan Praktis Indopanet',
    pwaMode: 'Mode Aplikasi (PWA)',
    webMode: 'Edisi Web / PWA (AI Agent Aktif)',
    subtitle: 'Panduan langkah-demi-langkah lengkap dari nol untuk seluruh menu, tombol, pilihan dropdown, dan studi kasus.',
    tocButton: 'Daftar Isi',
    closeAria: 'Tutup bantuan',
    searchPlaceholder: 'Cari fitur, tombol, dropdown...',
    clearSearchAria: 'Hapus kata kunci pencarian',
    navAria: 'Navigasi Modul help.indopanet',
    tocItem: '00 · Daftar Isi & Peta Fitur',
    noResults: 'Tidak ada modul atau input yang cocok dengan',
    tocEyebrow: 'Peta Lengkap Sistem · help.indopanet',
    tocHeading: 'Daftar Isi 11 Modul Kerja Indopanet',
    tocIntro: 'Mulai dari sini jika baru pertama kali memakai Indopanet. Setiap modul dipecah menjadi empat bagian praktis: fungsi nyata di pekerjaan lapangan, langkah klik berurutan lengkap dengan penunjuk visual di gambar, bedah semua input dan opsi dropdown, serta cara cepat membereskan masalah yang sering muncul.',
    showingCountPrefix: 'Menampilkan',
    showingCountSuffix: 'modul yang cocok dengan kata kunci',
    moduleBadge: 'MODUL',
    moduleBadgePlural: 'MODUL',
    openGuide: 'Buka Panduan',
    stepsCount: 'langkah panduan',
    slidesCount: 'slide visual',
    entriesCount: 'entri input & tombol',
    menuPathLabel: 'Letak Menu:',
    part1Title: '1. Fungsi Nyata Fitur',
    whenToOpen: 'Kapan Harus Dibuka',
    problemSolved: 'Masalah yang Diselesaikan',
    finalResult: 'Hasil Akhir yang Didapat',
    part2Title: '2. Langkah Pemakaian (Step-by-Step + Carousel Visual)',
    clickActionLabel: 'Aksi Klik / Isi:',
    systemResponseLabel: 'Respons Sistem:',
    part3Title: '3. Bedah Tuntas Semua Inputan, Pilihan & Tombol',
    part3Subtitle: 'Seluruh kolom, dropdown, checkbox, dan tombol aksi beserta contoh angka nyata dan efek langsungnya ke sistem.',
    entriesSuffix: 'entri',
    colName: 'Nama Input / Tombol',
    colTypeStatus: 'Jenis & Status',
    colExampleEffect: 'Contoh Pengisian, Efek Nyata & Perbandingan Opsi',
    realExampleLabel: 'Contoh Nyata:',
    systemEffectLabel: 'Efek ke Sistem:',
    optionsCompareLabel: 'Perbandingan Setiap Opsi Dropdown / Pilihan:',
    meaningBehaviorLabel: 'Arti & Efek:',
    whenToChooseLabel: 'Kapan dipilih:',
    part4Title: '4. Kesalahan Umum Pemula & Solusinya (Troubleshooting)',
    whyHappensLabel: 'Kenapa Terjadi:',
    quickFixLabel: 'Solusi Cepat:',
    fieldTipsTitle: 'Catatan Praktis Lapangan',
    backToToc: 'Kembali ke Daftar Isi',
    backToFullToc: 'Kembali ke Daftar Isi Lengkap',
    hideMarkers: 'Sembunyikan Kotak',
    showMarkers: 'Tampilkan Kotak',
    closeZoomAria: 'Tutup perbesaran',
    prevSlideAria: 'Slide sebelumnya',
    nextSlideAria: 'Slide berikutnya',
    zoomSlideAria: 'Perbesar slide screenshot',
    toggleModulesLabel: 'Daftar Modul',
    downloadPdfBtn: 'Unduh Panduan PDF',
    downloadingPdf: 'Menyusun PDF',
    pdfReadyToast: 'Panduan lengkap PDF (100+ halaman) berhasil diunduh.',
    pdfErrorToast: 'Gagal membuat berkas PDF. Silakan coba ulangi.',
  },
  aiAgent: {
    ariaLabel: 'Indopanet AI Agent (Khusus Web)',
    title: 'Indopanet AI Agent',
    strictScopeLabel: 'Cakupan Khusus Indopanet',
    localCoreBadge: 'indopanet-local-core (100% Lokal)',
    activeProviderPrefix: 'Penyedia Aktif',
    configBtnTitle: 'Pengaturan Penyedia AI Gratis & API Key Lokal',
    configPanelTitle: 'Penyedia AI Gratis (100% Lokal di Browser)',
    configPanelDesc: 'Router AI gratis berpindah otomatis bila kuota habis/error. Kosongkan semua untuk mode offline lokal.',
    localKeyGuide: 'Panduan: Asisten menggunakan router otomatis (/api/agent/chat) untuk Gemini, Groq, dan OpenRouter dengan cadangan inti lokal (indopanet-local-core) tanpa panel kunci API di browser.',
    preferredProviderLabel: 'Prioritas Penyedia Utama',
    providerAuto: 'Otomatis (Gemini → Groq → OpenRouter → Kustom)',
    providerGemini: 'Google Gemini (Free Tier)',
    providerGroq: 'Groq Cloud (Llama 3.3 Gratis)',
    providerOpenRouter: 'OpenRouter (Model Gratis)',
    providerCustom: 'Endpoint OpenAI-Kompatibel Kustom',
    geminiKeyLabel: 'Gemini API Key (opsional)',
    groqKeyLabel: 'Groq API Key (opsional)',
    openRouterKeyLabel: 'OpenRouter API Key (opsional)',
    customEndpointLabel: 'Endpoint Kustom (opsional)',
    customModelLabel: 'Nama Model Kustom',
    customKeyLabel: 'API Key Kustom (opsional)',
    saveConfigBtn: 'Simpan Konfigurasi Lokal',
    clearConfigBtn: 'Reset Key',
    savedNotice: 'Konfigurasi lokal tersimpan & aktif.',
    statusProcessing: 'Memproses permintaan...',
    statusAutoSwitch: 'Beralih ke model cadangan gratis...',
    errorNonJsonHtml: 'Provider {provider} mengembalikan halaman HTML alih-alih JSON (HTTP {status}). Dialihkan ke cadangan.',
    errorNonJsonType: 'Provider {provider} mengembalikan Content-Type non-JSON ({contentType}, HTTP {status}).',
    errorEmptyJson: 'Provider {provider} mengembalikan respons JSON kosong (HTTP {status}).',
    errorInvalidJson: 'Respons JSON dari {provider} tidak valid (HTTP {status}).',
    errorAllFailed: 'Semua penyedia AI gratis gagal merespons.',
    errorRequestFailed: 'Permintaan gagal',
    requestCanceled: 'Permintaan dibatalkan.',
    clearChat: 'Bersihkan percakapan',
    closeAgent: 'Tutup AI Agent',
    welcomeTitle: 'Asisten Hidrolika & GIS Indopanet',
    welcomeDesc: 'Tanyakan apa saja seputar fitur & keunggulan Indopanet (bertenaga US EPA EPANET 2.2 WebAssembly), atau perintahkan saya membuat jaringan di peta, mengubah atribut pipa/node, menjalankan simulasi, atur Demand Scenarios, audit topologi, atur DEM/UTM/simbologi, hingga ekspor berkas.',
    suggestedCommands: 'Contoh perintah cepat',
    quickPrompt1: 'Buat jaringan gravitasi sederhana (1 reservoir + 3 junction) lalu simulasikan',
    quickPrompt2: 'Analisis masalah tekanan & kecepatan di jaringan saya saat ini',
    quickPrompt3: 'Jelaskan fitur lengkap dan keunggulan Indopanet',
    quickPrompt4: 'Jalankan Tinjauan Jaringan dan tampilkan label tekanan di peta',
    executedTools: 'Aksi dijalankan',
    inputAria: 'Perintah untuk Indopanet AI Agent',
    inputPlaceholder: 'Tanya fitur Indopanet atau perintahkan aksi jaringan...',
    sendLabel: 'Kirim',
    sendAria: 'Kirim ke AI Agent',
    stopAria: 'Hentikan permintaan',
    feedbackHelpful: 'Membantu',
    feedbackRetry: 'Kurang puas · Cari alternatif',
    feedbackSavedThanks: 'Terima kasih!',
    feedbackRetryingPrompt: 'Jawaban sebelumnya kurang sesuai. Tolong cari alternatif lain dengan memeriksa semua fitur dan tool Indopanet.',
  },
  mascot: {
    name: 'Maskot Indopanet',
    widgetTitle: 'Maskot Tetesan Air Indopanet (Klik untuk ganti tips)',
    widgetAria: 'Maskot Indopanet',
    statusWorking: 'Memproses',
    statusReady: 'Berhasil',
    statusAlert: 'Kendala',
    statusSad: 'Evaluasi Ulang',
    statusIdleTag: 'Tips',
    loadingDefault: 'Menyusun jalur jalan & menghitung hidrolika EPANET 2.2...',
    successDefault: 'Selesai! Jaringan, vertex tikungan & hasil simulasi siap dicek di peta.',
    errorDefault: 'Permintaan terkendala. Silakan coba ulangi atau cek detail di atas.',
    sadDefault: 'Maaf jawabanku belum pas. Aku sedang mencari alternatif lain dari semua tool Indopanet...',
    idleTip1: 'Siap bantu model pipa ikut jalan (vertices), DEM/UTM & simulasi EPANET 2.2.',
    idleTip2: 'Tips: Coba "Buat jaringan gravitasi sederhana (1 reservoir + 3 junction) lalu simulasikan".',
    idleTip3: 'Tips: Tanyakan analisis tekanan, kecepatan, atau panduan fitur help.indopanet.',
    idleTip4: 'Halo! AI Agent memakai router otomatis /api/agent/chat dengan cadangan inti lokal tanpa perlu memasukkan API key di browser.',
  },
};

export const EN_TRANSLATIONS: TranslationSchema = {
  appName: 'Indopanet',
  tagline: 'Indonesian Water Distribution Network Hydraulics & Water Quality Modeling',
  copyright: 'Copyright © ZeecDev (MIT Open Source License)',
  common: {
    save: 'Save',
    saveAs: 'Save as...',
    cancel: 'Cancel',
    close: 'Close',
    apply: 'Apply',
    add: 'Add',
    delete: 'Delete',
    edit: 'Edit',
    duplicate: 'Duplicate',
    reset: 'Reset',
    search: 'Search',
    run: 'Run',
    stop: 'Stop',
    export: 'Export',
    import: 'Import',
    yes: 'Yes',
    no: 'No',
    enabled: 'Enabled',
    disabled: 'Disabled',
    active: 'Active',
    inactive: 'Inactive',
    open: 'Open',
    closed: 'Closed',
    cv: 'Check Valve (CV)',
    none: 'None',
    back: 'Back',
    next: 'Next',
    finish: 'Finish',
    preview: 'Preview',
    loading: 'Loading...',
    all: 'All',
    selectedOnly: 'Selected Assets Only',
    noData: 'No data available',
    confirmDelete: 'Delete selected items?',
  },
  menu: {
    file: 'File',
    newProject: 'New project',
    newEmptyProject: 'Empty project',
    newFromGis: 'From GIS data',
    newFromInp: 'From EPANET INP',
    openProject: 'Open',
    saveLocal: 'Save',
    saveAs: 'Save as...',
    importGroup: 'Import',
    importCustomerPoints: 'Customer points',
    importZones: 'Zones',
    importSensorData: 'Sensor data',
    exportGroup: 'Export',
    exportInp: 'EPANET INP',
    exportScenarioAsProject: 'Scenario as project',
    exportAssetData: 'Asset data (GeoJSON / SHP)',
    exportSimResults: 'Simulation results (CSV / XLSX)',
    recentFiles: 'Recent',
    localDrafts: 'Local Project Manager',
    georeferenceInp: 'Georeference Model (.inp)',
    installPwaApp: 'Install App (PWA)',
    language: 'Language: English',
    aboutLicense: 'About & License (© ZeecDev)',
  },
  toolbar: {
    undo: 'Undo (Ctrl+Z)',
    redo: 'Redo (Ctrl+Y)',
    operationalData: 'Operational Data',
    patterns: 'Patterns',
    curves: 'Curves',
    pumpLibrary: 'Pump Library',
    controls: 'Controls',
    pipeLibrary: 'Pipe Library',
    customAttributes: 'Custom Attributes',
    allocateCustomers: 'Allocate customer points',
    tablesAndCharts: 'Tables & Charts',
    elevationSources: 'Elevation Sources (DEM)',
    simulate: 'Simulate',
    stopSimulation: 'Stop Simulation',
    simSettings: 'Simulation Settings',
    simReport: 'Simulation Report',
    searchAssetShortcut: 'Search Asset (Ctrl+K)',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
  },
  mapTools: {
    select: 'Select (Esc)',
    selectArea: 'Select Area',
    selectAreaRect: 'Rectangle Select',
    selectAreaPolygon: 'Polygon Select',
    selectAreaFreehand: 'Freehand Select',
    trace: 'Network Trace',
    traceBoundary: 'Boundary Trace (DMA)',
    traceUpstream: 'Upstream Trace',
    traceDownstream: 'Downstream Trace',
    junction: 'Junction',
    reservoir: 'Reservoir',
    tank: 'Tank',
    pipe: 'Pipe',
    pump: 'Pump',
    valve: 'Valve',
    junctionTip: 'Place a demand/connection junction node (2)',
    reservoirTip: 'Place a fixed-head water source reservoir (3)',
    tankTip: 'Place an elevated storage tank with water levels (4)',
    pipeTip: 'Draw a distribution pipe link between nodes (5)',
    pumpTip: 'Insert a booster pump link between nodes (6)',
    valveTip: 'Insert a PRV/PSV/FCV/TCV control valve link (7)',
    customerPoint: 'Customer Point',
    surveyPolyline: 'Measure Distance / Elevation',
    citySearchPlaceholder: 'Search Location / Region',
    citySearchNoResult: 'Location not found in Indonesia',
    cursorElevation: 'DEM Elevation',
    elevationSourceDem: 'Terrain DEM',
    elevationSourceUser: 'User DEM',
    elevationUnavailable: 'N/A',
    autoElevation: 'Auto-Elevation',
    autoSplitTip: 'Hold Shift to disable pipe auto-split',
    chainedDrawTip: 'Hold Ctrl for continuous chained drawing',
  },
  leftPanel: {
    collections: 'Collections',
    networkReview: 'Network Review',
    modelChecks: 'Model Checks',
    scenarios: 'Scenarios',
    selectionSets: 'Selection Sets',
    bookmarks: 'Map Bookmarks',
    zones: 'Zones',
    addBookmark: 'Save Current View',
    saveSelectionSet: 'Save Current Selection',
    orphanAssets: 'Orphan Assets',
    proximityChecks: 'Proximity Checks',
    crossingPipes: 'Crossing Pipes',
    connectivityTrace: 'Connectivity Trace',
    modelAttributes: 'Model Attributes',
    runReview: 'Run Network Review',
    noIssuesFound: 'No issues found in this category.',
  },
  rightPanel: {
    assetTab: 'Asset',
    mapTab: 'Map',
    noAssetSelected: 'Click an asset on the map (Junction, Pipe, Tank, Pump, Valve, or Customer Point) to inspect and edit its properties.',
    multiAssetTitle: 'Multiple Assets Selected',
    bulkEditTitle: 'Bulk Edit Selected Assets',
    activeTopology: 'Active Topology',
    activeTopologyDesc: 'Include this element in the EPANET 2.2 simulation run',
    modelAttributes: 'Model Attributes',
    demands: 'Demands',
    demandCategories: 'Demand Categories',
    addDemandCategory: 'Add Demand Category',
    head: 'Head',
    energy: 'Energy & Efficiency',
    waterQuality: 'Water Quality',
    initialQuality: 'Initial Quality',
    chemicalSource: 'Chemical Source',
    sourceType: 'Source Type',
    sourceStrength: 'Source Strength',
    sourcePattern: 'Source Pattern',
    leakage: 'Pipe Leakage',
    leakArea: 'Leak Area (mm²/100m)',
    leakExpansion: 'Leak Expansion (mm²/m)',
    tankModel: 'Tank Geometry & Mixing',
    canOverflow: 'Can overflow',
    mixingModel: 'Mixing Model',
    pumpCurveSection: 'Pump Definition & Curve',
    pumpType: 'Pump Type',
    pumpCurve1Point: '1-Point Design Curve',
    pumpCurve3Point: '3-Point Curve (Shutoff, Design, Max)',
    pumpConstantPower: 'Constant Power',
    pumpCustomCurve: 'Custom Pump Curve',
    simResults: 'Simulation Results',
    customAttributesSection: 'Custom Attributes',
    actionsSection: 'Actions',
    reverseLink: 'Reverse',
    redrawPipe: 'Redraw',
    splitPipe: 'Split Pipe',
    connectReconnect: 'Connect / Reconnect',
    disconnect: 'Disconnect',
    mergeJunctions: 'Merge Junctions',
    zoomTo: 'Zoom to',
    pinAsset: 'Pin',
    openGraph: 'Graph',
    deleteAsset: 'Delete',
    symbology: 'Symbology',
    theme: 'Theme',
    nodeSymbology: 'Node Symbology',
    linkSymbology: 'Link Symbology',
    zoneSymbology: 'Zone Symbology',
    colorBy: 'Color by',
    rangeMode: 'Range',
    ramp: 'Ramp',
    classesCount: 'Classes',
    paletteMode: 'Palette Mode',
    paletteContinuous: 'Continuous',
    paletteDiverging: 'Diverging',
    reverseColors: 'Reverse colors',
    sizeMode: 'Size',
    labelBy: 'Label by',
    layers: 'Layers',
    basemap: 'Basemap',
    showBasemap: 'Show Basemap',
    showCustomerPoints: 'Show Customer Points',
    showZones: 'Show Zone Polygons',
    showFlowArrows: 'Show Flow Arrows',
    userDemTitle: 'Custom User DEM (.asc / .xyz / .csv)',
    uploadUserDem: 'Upload DEM File',
    demOffset: 'Elevation Offset',
    demUnit: 'DEM Unit',
  },
  classification: {
    pretty: 'Pretty Breaks',
    quantile: 'Equal Count (Quantiles)',
    equal: 'Equal Intervals',
    jenks: 'Natural Breaks (Jenks)',
    manual: 'Manual Breaks',
    continuous: 'Continuous',
  },
  operational: {
    patternsTitle: 'Time Patterns',
    patternsDesc: 'Configure time multipliers per Pattern Timestep for demand, reservoir head, pump speed, energy tariff, and chemical sources.',
    patternCategory: 'Pattern Category',
    catDemand: 'Demand',
    catReservoir: 'Reservoir Head',
    catPump: 'Pump Speed',
    catEnergy: 'Energy Price',
    catSource: 'Water Quality Source',
    curvesTitle: 'Hydraulic Curves',
    curvesDesc: 'Manage Pump Head-Flow, Efficiency, Tank Volume, and Valve Headloss curves.',
    invalidCurveBanner: 'Invalid curve: pump curves must have strictly increasing flows and strictly decreasing heads.',
    pumpLibTitle: 'Pump Library',
    pumpLibDesc: 'Reusable pump definitions ready to assign across the network.',
    controlsTitle: 'Operational Controls & Rules',
    controlsBanner: 'Ensure node/link IDs match EPANET 2.2 syntax. Use Simple Controls for threshold triggers or Rule-Based Controls for multi-condition IF/AND/THEN/ELSE logic.',
    simpleControls: 'Simple Controls',
    ruleControls: 'Rule-Based Controls',
    pipeLibTitle: 'Pipe Library',
    pipeLibDesc: 'Standard pipe materials, diameters, installation years, roughness, and leakage presets linked to pipes.',
    customAttrsTitle: 'Custom Attributes',
    customAttrsDesc: 'Define additional text or numeric attributes (nullable) for specific asset types.',
  },
  customerPoints: {
    noneFoundTitle: 'No Customer Points Found',
    noneFoundDesc: 'There are currently no customer points in this project. Import customer points from GeoJSON, Shapefile, DXF, or CSV before allocating them to pipes and junctions.',
    importNow: 'Import Customer Points',
    wizardTitle: 'Customer Points Import Wizard',
    stepFile: '1. Select File (GeoJSON / SHP / DXF / CSV)',
    stepMapping: '2. Map Fields & Coordinates',
    stepDemands: '3. Configure Demands (l/d) & Patterns',
    allocationTitle: 'Allocate Customer Points',
    scopeTitle: 'Target Pipe Scope',
    rulesTitle: 'Sequential Allocation Rules (Max Diameter & Distance)',
    maxDiameter: 'Max Diameter (mm)',
    maxDistance: 'Max Distance (m)',
    addRule: 'Add Rule',
    executeAllocation: 'Run Allocation',
    allocatedCount: 'Allocated Customer Points',
    disconnectedNote: 'Note: Deleting a pipe only disconnects allocated customer points instead of deleting them.',
  },
  simulation: {
    running: 'Running official EPANET 2.2 WASM engine...',
    completed: 'EPANET 2.2 WASM simulation completed.',
    aborted: 'Simulation stopped by user.',
    failed: 'Simulation failed.',
    engineLabel: 'EPANET 2.2 WebAssembly (Official OWA)',
    settingsTitle: 'EPANET 2.2 Simulation Settings',
    tabTimes: 'Times',
    tabDemand: 'Demand Model (DDA / PDA)',
    tabHydraulics: 'Hydraulics',
    tabQuality: 'Water Quality',
    tabEnergy: 'Energy',
    demandModel: 'Demand Model',
    ddaLabel: 'DDA — Demand Driven Analysis',
    pdaLabel: 'PDA — Pressure Driven Analysis',
    reportTitle: 'EPANET 2.2 Simulation Report & Diagnostics',
    summarySection: 'Network Performance Summary',
    diagnosticsSection: 'Diagnostics & Error Explanations',
    rawReportSection: 'Official EPANET Text Report (.rpt)',
    noWarnings: 'All simulation timesteps converged cleanly with zero hydraulic warnings.',
    errors: {
      noNetworkTitle: 'Network Is Empty',
      noNetworkMsg: 'No nodes or links are present to simulate.',
      noNetworkFix: 'Add at least 1 Reservoir/Tank and 1 Junction connected by a Pipe.',
      noSourceTitle: 'Missing Head Source (Reservoir / Tank)',
      noSourceMsg: 'EPANET requires at least one Reservoir or Tank to establish hydraulic grade.',
      noSourceFix: 'Place a Reservoir or Tank and connect it to the distribution network.',
      negativePressureTitle: 'Negative Pressures Detected',
      negativePressureMsg: 'Some junctions dropped below zero pressure under Demand Driven Analysis.',
      negativePressureFix: 'Check node elevations, increase pump/reservoir head, upsize upstream mains, or switch to PDA mode.',
      disconnectedTitle: 'Disconnected Node / Sub-Network',
      disconnectedMsg: 'One or more nodes cannot reach any active Reservoir or Tank.',
      disconnectedFix: 'Open closed valves/pipes or bridge isolated nodes identified in Network Review.',
      unbalancedTitle: 'Hydraulic System Unbalanced',
      unbalancedMsg: 'The EPANET 2.2 solver reached maximum trials without converging.',
      unbalancedFix: 'Resolve conflicting closed valves, verify pump curves, or increase max trials in Simulation Settings.',
      pumpHeadTitle: 'Pump Cannot Deliver Head / Exceeded Curve',
      pumpHeadMsg: 'A pump is dead-heading at zero flow or operating past maximum curve flow.',
      pumpHeadFix: 'Verify pump orientation (From → To) and ensure shutoff head exceeds static lift.',
      invalidCurveTitle: 'Invalid Hydraulic Curve',
      invalidCurveMsg: 'A pump or volume curve violates EPANET monotonic curve constraints.',
      invalidCurveFix: 'Open Operational Data → Curves and verify flows increase while heads decrease.',
      genericWarnTitle: 'EPANET Simulation Warning',
      genericWarnFix: 'Inspect the raw .rpt details and run Network Review.',
    },
  },
  bottomPanel: {
    tables: 'Data Tables',
    hglProfile: 'HGL Profile',
    timeSeries: 'Time Series',
    fireFlow: 'Fire Flow',
    criticality: 'Valve Criticality',
    calibration: 'Calibration & Sensors',
    scripts: 'Scripts',
    scenarios: 'Scenarios',
    selectInMap: 'Select in Map',
    bulkEditHint: 'Click any row or select assets in map for bulk editing',
    sensorUploadTitle: 'Import Sensor Data (.csv / .json / .zip)',
    hglTerrainLabel: 'Ground Elevation Profile (DEM)',
  },
  georef: {
    title: 'Georeference EPANET Model (.inp)',
    subtitle: 'Align schematic or projected network coordinates to real Indonesian geography via manual transform or control points.',
    modeManual: 'Manual (Pan · Scale · Rotate)',
    modeSinglePoint: 'Single Control Point',
    modeDualPoint: 'Dual Control Points',
    applyTransform: 'Apply Georeference to Map',
  },
  errorBoundary: {
    title: 'Indopanet Session Recovery',
    defaultMessage: 'An unexpected error occurred in Indopanet.',
    reloadApp: 'Reload Application',
    resetAutosave: 'Reset Autosave & Reload',
  },
  loadingScreen: {
    ariaLabel: 'Loading Indopanet',
    logoAlt: 'Indopanet Logo',
  },
  helpChrome: {
    ariaLabel: 'help.indopanet — Practical User Guide',
    title: 'help.indopanet — Practical Indopanet Handbook',
    pwaMode: 'Installed App (PWA)',
    webMode: 'Web / PWA Edition (AI Agent Active)',
    subtitle: 'Hands-on Indopanet handbook (Indonesian edition content) covering every menu, button, dropdown option, and workflow.',
    tocButton: 'Contents',
    closeAria: 'Close help',
    searchPlaceholder: 'Search features, buttons, dropdowns...',
    clearSearchAria: 'Clear search keyword',
    navAria: 'help.indopanet Module Navigation',
    tocItem: '00 · Contents & Feature Map',
    noResults: 'No modules or controls match',
    tocEyebrow: 'Complete System Map · help.indopanet',
    tocHeading: 'Table of Contents — 11 Indopanet Modules',
    tocIntro: 'Start here if you are new to Indopanet. Each module is divided into four practical sections: real-world purpose, step-by-step click instructions with annotated visual slides, complete breakdown of every input and dropdown option, and quick troubleshooting.',
    showingCountPrefix: 'Showing',
    showingCountSuffix: 'module(s) matching',
    moduleBadge: 'MODULE',
    moduleBadgePlural: 'MODULES',
    openGuide: 'Open Guide',
    stepsCount: 'guide steps',
    slidesCount: 'visual slides',
    entriesCount: 'inputs & controls',
    menuPathLabel: 'Menu Location:',
    part1Title: '1. Practical Function',
    whenToOpen: 'When to Open',
    problemSolved: 'Problem Solved',
    finalResult: 'Final Result',
    part2Title: '2. Step-by-Step Workflow & Visual Carousel',
    clickActionLabel: 'Click / Input Action:',
    systemResponseLabel: 'System Response:',
    part3Title: '3. Complete Input, Dropdown & Button Reference',
    part3Subtitle: 'All fields, dropdowns, checkboxes, and action buttons with realistic examples and direct system behavior.',
    entriesSuffix: 'entries',
    colName: 'Input / Button Name',
    colTypeStatus: 'Type & Status',
    colExampleEffect: 'Realistic Example, System Effect & Option Comparison',
    realExampleLabel: 'Realistic Example:',
    systemEffectLabel: 'System Effect:',
    optionsCompareLabel: 'Comparison of Dropdown / Choice Options:',
    meaningBehaviorLabel: 'Meaning & Effect:',
    whenToChooseLabel: 'When to choose:',
    part4Title: '4. Common Beginner Mistakes & Troubleshooting',
    whyHappensLabel: 'Why It Happens:',
    quickFixLabel: 'Quick Fix:',
    fieldTipsTitle: 'Practical Field Notes',
    backToToc: 'Back to Contents',
    backToFullToc: 'Back to Full Contents',
    hideMarkers: 'Hide Markers',
    showMarkers: 'Show Markers',
    closeZoomAria: 'Close zoom',
    prevSlideAria: 'Previous slide',
    nextSlideAria: 'Next slide',
    zoomSlideAria: 'Zoom screenshot slide',
    toggleModulesLabel: 'Modules',
    downloadPdfBtn: 'Download PDF Guide',
    downloadingPdf: 'Building PDF',
    pdfReadyToast: 'Complete PDF handbook (100+ pages) downloaded successfully.',
    pdfErrorToast: 'Failed to generate PDF handbook. Please try again.',
  },
  aiAgent: {
    ariaLabel: 'Indopanet AI Agent (Web Only)',
    title: 'Indopanet AI Agent',
    strictScopeLabel: 'Strict Indopanet Scope',
    localCoreBadge: 'indopanet-local-core (100% Local)',
    activeProviderPrefix: 'Active Provider',
    configBtnTitle: 'Free AI Provider & Local API Key Settings',
    configPanelTitle: 'Free AI Providers (100% Browser-Local)',
    configPanelDesc: 'Free AI router switches automatically on rate limits or errors. Leave empty for zero-key local mode.',
    localKeyGuide: 'Guide: The assistant uses an automatic router (/api/agent/chat) across Gemini, Groq, and OpenRouter with local core fallback (indopanet-local-core) and no browser API key panel.',
    preferredProviderLabel: 'Preferred Primary Provider',
    providerAuto: 'Auto (Gemini → Groq → OpenRouter → Custom)',
    providerGemini: 'Google Gemini (Free Tier)',
    providerGroq: 'Groq Cloud (Free Llama 3.3)',
    providerOpenRouter: 'OpenRouter (Free Models)',
    providerCustom: 'Custom OpenAI-Compatible Endpoint',
    geminiKeyLabel: 'Gemini API Key (optional)',
    groqKeyLabel: 'Groq API Key (optional)',
    openRouterKeyLabel: 'OpenRouter API Key (optional)',
    customEndpointLabel: 'Custom Endpoint (optional)',
    customModelLabel: 'Custom Model Name',
    customKeyLabel: 'Custom API Key (optional)',
    saveConfigBtn: 'Save Local Config',
    clearConfigBtn: 'Reset Keys',
    savedNotice: 'Local provider configuration saved & active.',
    statusProcessing: 'Processing request...',
    statusAutoSwitch: 'Switching to backup free model...',
    errorNonJsonHtml: 'Provider {provider} returned an HTML page instead of JSON (HTTP {status}). Switching to fallback.',
    errorNonJsonType: 'Provider {provider} returned non-JSON Content-Type ({contentType}, HTTP {status}).',
    errorEmptyJson: 'Provider {provider} returned an empty JSON body (HTTP {status}).',
    errorInvalidJson: 'Invalid JSON response from {provider} (HTTP {status}).',
    errorAllFailed: 'All configured free AI providers failed to respond.',
    errorRequestFailed: 'Request failed',
    requestCanceled: 'Request canceled.',
    clearChat: 'Clear chat',
    closeAgent: 'Close AI Agent',
    welcomeTitle: 'Indopanet Hydraulic & GIS Assistant',
    welcomeDesc: 'Ask me anything about Indopanet features and strengths (powered by US EPA EPANET 2.2 WebAssembly), or ask me to build networks on the map, edit pipe/node attributes, run simulations, switch Demand Scenarios, audit topology, configure Indonesian DEM/UTM/symbology, and export files.',
    suggestedCommands: 'Suggested commands',
    quickPrompt1: 'Build a simple gravity network (1 reservoir + 3 junctions) and run simulation',
    quickPrompt2: 'Analyze current network pressure & velocity issues',
    quickPrompt3: 'Explain Indopanet’s main features and advantages',
    quickPrompt4: 'Run Network Review and show pressure labels on map',
    executedTools: 'Executed tools',
    inputAria: 'Ask Indopanet AI Agent',
    inputPlaceholder: 'Ask about Indopanet features or command network tools...',
    sendLabel: 'Send',
    sendAria: 'Send to AI Agent',
    stopAria: 'Stop request',
    feedbackHelpful: 'Helpful',
    feedbackRetry: 'Not satisfied · Find alternative',
    feedbackSavedThanks: 'Thanks!',
    feedbackRetryingPrompt: 'The previous answer was not helpful enough. Please find an alternative approach by checking all Indopanet features and tools.',
  },
  mascot: {
    name: 'Indopanet Hydro-Bot',
    widgetTitle: 'Indopanet Water-Drop Mascot (Click for next tip)',
    widgetAria: 'Indopanet Mascot',
    statusWorking: 'Working',
    statusReady: 'Ready',
    statusAlert: 'Alert',
    statusSad: 'Rethinking',
    statusIdleTag: 'Tips',
    loadingDefault: 'Tracing road corridors & solving EPANET 2.2 hydraulics...',
    successDefault: 'Done! Network, road vertices & simulation results are ready on the map.',
    errorDefault: 'Could not complete that step. Retry or check details above.',
    sadDefault: 'Sorry that missed the mark. Checking all Indopanet tools for a better alternative...',
    idleTip1: 'Ready to model road-aligned pipes, DEM/UTM (46N–54S) & EPANET 2.2 runs.',
    idleTip2: 'Tip: Try "Build a simple gravity network (1 reservoir + 3 junctions) and run simulation".',
    idleTip3: 'Tip: Ask me to analyze pressures, velocities, or explain help.indopanet tools.',
    idleTip4: 'Hi! AI Agent uses the automatic /api/agent/chat router with local core fallback—no browser API key required.',
  },
};

export function getTranslations(lang: Language): TranslationSchema {
  return lang === 'en' ? EN_TRANSLATIONS : ID_TRANSLATIONS;
}
